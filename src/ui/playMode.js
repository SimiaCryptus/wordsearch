// Play mode: solve the generated wordsearch with timer + selection.

import { renderInteractiveGrid, cellAt } from './render.js';
import { latticeDirections, step } from '../grid/directions.js';
import { getExternalWordList, cleanWordList } from '../grid/wordlist.js';
import { getBestRecord, recordPlayTime, formatBestTime } from './bestScores.js';
import { matchEquationSelection, MIN_EQUATION_LEN } from '../math/arithmeticLanguage.js';

let state = null;

const MIN_BONUS_LEN = 4;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function updateBestDisplay(root) {
  const el = root.querySelector('#play-best');
  if (!el || !state) return;
  const rec = getBestRecord(state.classicMode, 'play', state.language, state.difficulty);
  el.textContent = rec && rec.bestTimeMs ? formatBestTime(rec.bestTimeMs) : '--:--';
}

function key(x, y) {
  return `${x},${y}`;
}

function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function elapsed() {
  if (!state) return 0;
  // accumulatedMs holds time banked before the current running segment.
  if (state.paused) return state.accumulatedMs;
  return state.accumulatedMs + (Date.now() - state.segmentStart);
}

function updateTimer(root) {
  if (!state) return;
  const el = root.querySelector('#play-timer');
  if (el) el.textContent = formatTime(elapsed());
}

function finderInitials(name) {
  const clean = String(name || 'P').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function scoreForWord(kind, word) {
  if (kind === 'bonus') return 5;
  return 10 + (word.length >= 7 ? word.length : 0);
}

function updateWordList(root) {
  const list = root.querySelector('#play-words');
  if (!list || !state) return;
  list.innerHTML = '';
  for (const p of state.placements) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = p.word.toUpperCase();
    li.appendChild(label);
    if (state.found.has(p.word)) {
      li.classList.add('found');
      const owner = state.owners && state.owners.get(p.word);
      if (owner !== null && owner !== undefined) {
        li.dataset.seat = String(owner.seatIndex);
        const badge = document.createElement('span');
        badge.className = 'mp-finder-badge';
        badge.textContent = finderInitials(owner.finderName);
        badge.title = `Found by ${owner.finderName}`;
        li.appendChild(badge);
      }
    }
    list.appendChild(li);
  }
}

function updateBonusList(root) {
  const wrap = root.querySelector('#play-bonus-wrap');
  const list = root.querySelector('#play-bonus');
  if (!list || !state) return;
  list.innerHTML = '';
  if (state.bonus.size === 0) {
    if (wrap) wrap.hidden = true;
    return;
  }
  if (wrap) wrap.hidden = false;
  for (const w of state.bonus) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = w.toUpperCase();
    li.appendChild(label);
    li.classList.add('found', 'bonus');
    const owner = state.bonusOwners && state.bonusOwners.get(w);
    if (owner !== null && owner !== undefined) {
      li.dataset.seat = String(owner.seatIndex);
      const badge = document.createElement('span');
      badge.className = 'mp-finder-badge';
      badge.textContent = finderInitials(owner.finderName);
      badge.title = `Found by ${owner.finderName}`;
      li.appendChild(badge);
    }
    list.appendChild(li);
  }
}

function lineCells(a, b) {
  // Returns the straight-line set of cells from a to b along a valid lattice
  // direction, else null. For hex/triangular lattices the per-step offsets
  // depend on row parity, so we walk each direction using the lattice-aware
  // `step()` helper rather than assuming constant dx/dy.
  const lattice = (state && state.lattice) || 'square';
  if (a.x === b.x && a.y === b.y) return [{ x: a.x, y: a.y }];
  // Maximum possible run length on this grid.
  const maxLen = Math.max(state.grid.width, state.grid.height);
  // Direction names available on this lattice (row parity doesn't change the
  // set of names, only the vectors, so any row works for enumeration).
  const dirs = latticeDirections(lattice, a.y, { includeBackwards: true });
  for (const dir of dirs) {
    const cells = [{ x: a.x, y: a.y }];
    let cx = a.x;
    let cy = a.y;
    for (let i = 0; i < maxLen; i++) {
      const next = step(lattice, cx, cy, dir.name, 1);
      if (!next) break;
      cx = next.x;
      cy = next.y;
      if (!state.grid.inBounds(cx, cy)) break;
      cells.push({ x: cx, y: cy });
      if (cx === b.x && cy === b.y) return cells;
    }
  }
  return null;
}

function readSelection(cells) {
  return cells.map((c) => state.grid.get(c.x, c.y) || '').join('');
}

function clearSelectionClasses() {
  for (const td of state.table.querySelectorAll('td.selecting')) {
    td.classList.remove('selecting');
  }
}
function flashWrong(cells) {
  for (const c of cells) {
    const td = cellAt(state.table, c.x, c.y);
    if (td) {
      td.classList.add('wrong-flash');
      setTimeout(() => td.classList.remove('wrong-flash'), 400);
    }
  }
}
function launchConfetti(root) {
  if (prefersReducedMotion()) return;
  const host = root.querySelector('#grid') || document.body;
  const cs = getComputedStyle(document.documentElement);
  const tokenVars = [
    '--color-brand',
    '--color-accent',
    '--color-bonus',
    '--color-success',
    '--color-warning',
    '--color-danger',
  ];
  const colors = tokenVars.map((v) => cs.getPropertyValue(v).trim()).filter(Boolean);
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  for (let i = 0; i < 80; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = colors[Math.floor(Math.random() * colors.length)];
    bit.style.animationDelay = `${Math.random() * 0.4}s`;
    bit.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
    bit.style.transform = `rotate(${Math.random() * 360}deg)`;
    layer.appendChild(bit);
  }
  host.appendChild(layer);
  setTimeout(() => layer.remove(), 3200);
}

function markFound(cells, cls = 'found-cell', seatIndex = null) {
  for (const c of cells) {
    const td = cellAt(state.table, c.x, c.y);
    if (td) {
      td.classList.add(cls);
      if (seatIndex !== null && seatIndex !== undefined) {
        td.dataset.seat = String(seatIndex);
      }
    }
  }
}
/**
 * Show or hide an anti-cheating overlay that obscures the grid while the
 * game is paused, so players can't study the board with the clock stopped.
 * @param {Document|HTMLElement} root
 * @param {boolean} show
 */
function setPauseOverlay(root, show) {
  const container = root.querySelector('#grid');
  if (!container) return;
  let overlay = container.querySelector('.pause-overlay');
  if (show) {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'pause-overlay';
      overlay.innerHTML =
        '<div class="pause-overlay-inner">' +
        '<span class="pause-icon">⏸</span>' +
        '<strong>Paused</strong>' +
        '<span class="pause-sub">Press Resume to keep playing</span>' +
        '</div>';
      container.appendChild(overlay);
    }
    overlay.hidden = false;
  } else if (overlay) {
    overlay.remove();
  }
}

/**
 * Does the candidate selection lie INLINE and OVERLAPPING with one of the
 * placed target words? Bonus words are only granted when they do NOT sit
 * along the same line as (and sharing cells with) an expected placement.
 *
 * A selection is considered "inline overlapping" with a placement when the
 * placement's cell set is a contiguous subset of the selection's cells (or
 * vice versa) — i.e. they run along the same straight line and share cells.
 * Merely crossing a target word at a single intersection point is allowed.
 * @param {Array<{x:number,y:number}>} cells
 */
function overlapsPlacement(cells) {
  const sel = new Set(cells.map((c) => key(c.x, c.y)));
  for (const p of state.placements) {
    const coords = p.coords || [];
    if (!coords.length) continue;
    // Count how many of the placement's cells are part of the selection.
    let shared = 0;
    for (const c of coords) {
      if (sel.has(key(c.x, c.y))) shared += 1;
    }
    // If the selection shares more than a single cell with a placed word,
    // it's running inline/along that word — disallow the bonus. A lone
    // crossing (one shared cell) is fine.
    if (shared > 1) return true;
  }
  return false;
}

function checkMatchCandidate(cells) {
  const word = readSelection(cells);
  const rev = [...word].reverse().join('');
  // First, check the expected target words.
  for (const p of state.placements) {
    if (state.found.has(p.word)) continue;
    if (p.word === word || p.word === rev) {
      return { kind: 'target', word: p.word, points: scoreForWord('target', p.word) };
    }
  }
  // Otherwise, check for a bonus find (real dictionary word in Words mode,
  // or any valid true arithmetic equation in Math mode). Grant a bonus only
  // when the selection does NOT lie inline/overlapping with an expected
  // placement (so players can't re-claim inline cells of an existing target).
  // A single crossing intersection is allowed.
  if (state.language === 'math') {
    if (
      word.length >= MIN_EQUATION_LEN &&
      cells.length >= MIN_EQUATION_LEN &&
      !overlapsPlacement(cells)
    ) {
      const eqMatch = matchEquationSelection(word);
      if (eqMatch && !state.bonus.has(eqMatch.equation) && !state.found.has(eqMatch.equation)) {
        return {
          kind: 'bonus',
          word: eqMatch.equation,
          points: scoreForWord('bonus', eqMatch.equation),
        };
      }
    }
    return null;
  }
  if (word.length >= MIN_BONUS_LEN && cells.length >= MIN_BONUS_LEN && !overlapsPlacement(cells)) {
    const candidate = state.dict.has(word) ? word : state.dict.has(rev) ? rev : null;
    if (candidate && !state.bonus.has(candidate)) {
      return { kind: 'bonus', word: candidate, points: scoreForWord('bonus', candidate) };
    }
  }
  return null;
}

function isAlreadyClaimedSelection(cells) {
  const word = readSelection(cells);
  const rev = [...word].reverse().join('');
  return (
    state.found.has(word) || state.found.has(rev) || state.bonus.has(word) || state.bonus.has(rev)
  );
}

function tryMatch(cells) {
  const cand = checkMatchCandidate(cells);
  if (!cand) return null;
  if (cand.kind === 'target') {
    state.found.add(cand.word);
    markFound(cells);
    return { type: 'target', word: cand.word };
  }
  state.bonus.add(cand.word);
  markFound(cells, 'bonus-cell');
  return { type: 'bonus', word: cand.word };
}

function finishIfDone(root) {
  if (state.found.size === state.placements.length && state.placements.length) {
    clearInterval(state.tick);
    state.finished = true;
    const finalMs = elapsed();
    const { isNewBest } = recordPlayTime(
      state.classicMode,
      finalMs,
      state.language,
      state.difficulty
    );
    updateBestDisplay(root);
    const status = root.querySelector('#play-status');
    if (status) {
      const bonusNote = state.bonus.size ? ` (+${state.bonus.size} bonus)` : '';
      const bestNote = isNewBest ? ' · New Best!' : '';
      status.textContent = `🎉 Solved in ${formatTime(finalMs)}${bonusNote}${bestNote} 🎉`;
      status.classList.add('win');
    }
    launchConfetti(root);
    if (state.audio) {
      state.audio.sfx.playVictory();
      state.audio.setTelemetry({ progress: 1, cascadeBoost: 0.8 });
    }
  }
}

export function initPlay(root, grid, placement, cfg = {}) {
  if (state && state.tick) clearInterval(state.tick);
  const container = root.querySelector('#grid');
  for (const c of container.querySelectorAll('.confetti-layer')) c.remove();
  // Remove any leftover pause overlay from a previous game.
  setPauseOverlay(root, false);
  const prevStatus = root.querySelector('#play-status');
  if (prevStatus) {
    prevStatus.classList.remove('win');
    prevStatus.textContent = '';
  }
  // Reset the pause button label.
  const pauseBtn = root.querySelector('#btn-play-pause');
  if (pauseBtn) pauseBtn.textContent = 'Pause';

  const table = renderInteractiveGrid(container, grid, {
    lattice: grid.lattice || 'square',
    fontScale: cfg.fontScale,
    fontFamily: cfg.fontFamily,
  });

  const language = cfg.language || grid.language || 'words';
  // Build the bonus dictionary: external wordlist + the target words
  // themselves (so reversed/alternate finds of targets aren't mis-flagged).
  const dictWords =
    language === 'math'
      ? []
      : cleanWordList([...getExternalWordList(), ...(placement.placed || []).map((p) => p.word)]);
  const dict = new Set(dictWords.filter((w) => w.length >= MIN_BONUS_LEN));

  state = {
    grid,
    table,
    lattice: grid.lattice || 'square',
    language,
    difficulty: cfg.difficulty || 'grade-10',
    classicMode: !!cfg.classicMode,
    placements: placement.placed.slice(),
    found: new Set(),
    bonus: new Set(),
    owners: new Map(),
    bonusOwners: new Map(),
    mp: cfg.multiplayer && cfg.multiplayer.active ? cfg.multiplayer : null,
    dict,
    anchor: null,
    tick: null,
    paused: !!cfg.startPaused,
    finished: false,
    accumulatedMs: 0,
    segmentStart: Date.now(),
    audio: cfg.audio || null,
    streak: 0,
  };

  state.tick = setInterval(() => updateTimer(root), 250);
  updateTimer(root);
  updateBestDisplay(root);
  updateWordList(root);
  updateBonusList(root);

  const onCell = (td) => {
    if (state.paused || state.finished) return;
    if (state.audio && !state.audio.unlocked) {
      state.audio.unlockAndStartMusic();
    }
    const x = parseInt(td.dataset.x, 10);
    const y = parseInt(td.dataset.y, 10);
    const xNorm = state.grid.width > 1 ? x / (state.grid.width - 1) : 0.5;
    if (!state.anchor) {
      state.anchor = { x, y };
      clearSelectionClasses();
      td.classList.add('selecting');
      if (state.audio) state.audio.sfx.playSelect({ xNorm });
      return;
    }
    const cells = lineCells(state.anchor, { x, y });
    state.anchor = null;
    clearSelectionClasses();
    if (!cells) {
      if (state.audio) state.audio.sfx.playWrong();
      return;
    }
    const status = root.querySelector('#play-status');
    if (state.mp && state.mp.active) {
      const cand = checkMatchCandidate(cells);
      if (cand) {
        if (typeof state.mp.onLocalClaim === 'function') {
          state.mp.onLocalClaim({
            kind: cand.kind,
            word: cand.word,
            cells,
            points: cand.points,
          });
        }
      } else {
        if (status) {
          const noun = state.language === 'math' ? 'equation' : 'word';
          status.textContent = isAlreadyClaimedSelection(cells)
            ? `Already claimed — find another ${noun}!`
            : 'Not quite — keep looking!';
        }
        state.streak = 0;
        if (state.audio) {
          state.audio.sfx.playWrong();
          state.audio.setTelemetry({ streak: 0 });
        }
        flashWrong(cells);
      }
      return;
    }
    const matched = tryMatch(cells);
    if (matched && matched.type === 'target') {
      if (status) status.textContent = `✨ Found ${matched.word.toUpperCase()}!`;
      state.streak += 1;
      if (state.audio) {
        const progress = state.placements.length ? state.found.size / state.placements.length : 0;
        state.audio.sfx.playWordFound({
          combo: state.streak,
          wordLength: matched.word.length,
          xNorm,
        });
        state.audio.setTelemetry({ progress, streak: state.streak, cascadeBoost: 0.35 });
      }
    } else if (matched && matched.type === 'bonus') {
      const noun = state.language === 'math' ? 'equation' : 'word';
      if (status) status.textContent = `🌟 Bonus ${noun}: ${matched.word.toUpperCase()}!`;
      state.streak += 1;
      if (state.audio) {
        state.audio.sfx.playBonusWord();
        state.audio.setTelemetry({ streak: state.streak, cascadeBoost: 0.55 });
      }
    } else {
      if (status) status.textContent = `Not quite — keep looking!`;
      state.streak = 0;
      if (state.audio) {
        state.audio.sfx.playWrong();
        state.audio.setTelemetry({ streak: 0 });
      }
      flashWrong(cells);
    }
    updateWordList(root);
    updateBonusList(root);
    finishIfDone(root);
  };

  table.addEventListener('click', (e) => {
    const td = e.target.closest('td');
    if (td) onCell(td);
  });
}

/**
 * Toggle pause state for the active game. Pausing banks the elapsed time and
 * stops the ticking clock; resuming restarts the segment timer.
 * @returns {boolean} the new paused state
 */
export function togglePausePlay() {
  if (!state || state.finished) return false;
  const root = (state.table && state.table.ownerDocument) || document;
  if (state.paused) {
    // Resume.
    state.paused = false;
    state.segmentStart = Date.now();
    state.anchor = null;
    setPauseOverlay(root, false);
  } else {
    // Pause: bank elapsed time.
    state.accumulatedMs += Date.now() - state.segmentStart;
    state.paused = true;
    state.anchor = null;
    if (state.table) {
      for (const td of state.table.querySelectorAll('td.selecting')) {
        td.classList.remove('selecting');
      }
    }
    setPauseOverlay(root, true);
  }
  const pauseBtn = root.querySelector('#btn-play-pause');
  if (pauseBtn) pauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
  if (state.audio) {
    state.audio.sfx.playPause(state.paused);
    state.audio.setTelemetry({ paused: state.paused });
  }
  return state.paused;
}

export function resumePlaySilently() {
  if (!state || state.finished || !state.paused) return;
  state.paused = false;
  state.segmentStart = Date.now();
  const root = (state.table && state.table.ownerDocument) || document;
  setPauseOverlay(root, false);
  const pauseBtn = root.querySelector('#btn-play-pause');
  if (pauseBtn) pauseBtn.textContent = 'Pause';
  if (state.audio) {
    state.audio.setTelemetry({ paused: false });
  }
}

export function isPlayPaused() {
  return !!(state && state.paused);
}

export function isPlayFinished() {
  return !!(state && state.finished);
}

export function stopPlay() {
  if (state && state.table) {
    const root = state.table.ownerDocument || document;
    setPauseOverlay(root, false);
  }
  if (state && state.tick) clearInterval(state.tick);
  state = null;
}

/**
 * Apply an authoritative multiplayer word claim received from the server.
 * @param {Document|HTMLElement} root
 * @param {{ word: string, kind?: 'target'|'bonus', cells?: Array, senderId?: string, seatIndex?: number, finderName?: string, points?: number, replayed?: boolean, isSelf?: boolean }} claim
 * @returns {boolean} true if applied, false if duplicate/invalid
 */
export function applyRemoteClaim(root, claim) {
  if (!state || !claim || !claim.word) return false;
  const word = String(claim.word).toLowerCase();
  const kind = claim.kind === 'bonus' ? 'bonus' : 'target';
  const seatIndex = Number.isFinite(claim.seatIndex) ? claim.seatIndex % 8 : 0;
  const finderName = claim.finderName || 'Player';
  const points = Number.isFinite(claim.points) ? claim.points : scoreForWord(kind, word);
  const replayed = Boolean(claim.replayed);
  const isSelf = Boolean(claim.isSelf);

  let resolvedCells = null;
  if (Array.isArray(claim.cells) && claim.cells.length >= 2) {
    const parsePt = (pt) =>
      Array.isArray(pt)
        ? { x: Number(pt[0]), y: Number(pt[1]) }
        : { x: Number(pt.x), y: Number(pt.y) };
    const start = parsePt(claim.cells[0]);
    const end = parsePt(claim.cells[claim.cells.length - 1]);
    if (
      Number.isFinite(start.x) &&
      Number.isFinite(start.y) &&
      Number.isFinite(end.x) &&
      Number.isFinite(end.y)
    ) {
      resolvedCells = lineCells(start, end);
    }
  }

  if (kind === 'target') {
    const placement = state.placements.find((p) => p.word === word);
    if (!placement || state.found.has(word)) return false;
    if (!resolvedCells && Array.isArray(placement.coords)) {
      resolvedCells = placement.coords;
    }
    state.found.add(word);
    state.owners.set(word, { seatIndex, finderName, senderId: claim.senderId || '', points });
    if (resolvedCells) markFound(resolvedCells, 'found-cell', seatIndex);
  } else {
    if (state.bonus.has(word)) return false;
    state.bonus.add(word);
    state.bonusOwners.set(word, { seatIndex, finderName, senderId: claim.senderId || '', points });
    if (resolvedCells) markFound(resolvedCells, 'bonus-cell', seatIndex);
  }

  updateWordList(root);
  updateBonusList(root);

  if (!replayed) {
    const status = root.querySelector('#play-status');
    if (status) {
      status.classList.remove('win');
      const who = isSelf ? 'You' : finderName;
      status.textContent =
        kind === 'bonus'
          ? `🌟 ${who} found bonus ${word.toUpperCase()} (+${points} pts)!`
          : `✨ ${who} found ${word.toUpperCase()} (+${points} pts)!`;
    }
    if (state.audio) {
      const progress = state.placements.length ? state.found.size / state.placements.length : 0;
      if (isSelf) {
        state.streak += 1;
        if (kind === 'bonus') {
          state.audio.sfx.playBonusWord();
          state.audio.setTelemetry({ progress, streak: state.streak, cascadeBoost: 0.55 });
        } else {
          state.audio.sfx.playWordFound({
            combo: state.streak,
            wordLength: word.length,
            xNorm: 0.5,
          });
          state.audio.setTelemetry({ progress, streak: state.streak, cascadeBoost: 0.35 });
        }
      } else {
        state.audio.sfx.playSelect({ xNorm: 0.5 });
        state.audio.setTelemetry({ progress });
      }
    }
  }

  if (
    state.found.size === state.placements.length &&
    state.placements.length > 0 &&
    !state.finished
  ) {
    clearInterval(state.tick);
    state.finished = true;
    if (!replayed) {
      launchConfetti(root);
      if (state.audio) {
        state.audio.sfx.playVictory();
        state.audio.setTelemetry({ progress: 1, cascadeBoost: 0.8 });
      }
    }
    if (state.mp && typeof state.mp.onAllFound === 'function') {
      state.mp.onAllFound({ elapsedMs: elapsed(), replayed });
    }
  }

  return true;
}

export function setPlayStatus(root, text, { win = false } = {}) {
  const status = root.querySelector('#play-status');
  if (!status) return;
  status.textContent = text;
  status.classList.toggle('win', Boolean(win));
}

export function getPlayProgress() {
  if (!state) return { foundCount: 0, totalCount: 0, finished: false };
  return {
    foundCount: state.found.size,
    totalCount: state.placements.length,
    finished: Boolean(state.finished),
  };
}
