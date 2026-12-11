// Multiplayer adapter for Wordsearch (Communal Hunt & Collapse Race).
// Connects Wordsearch UI/engine to window.CognotikMultiplayer (/js/multiplayer.js).
// Zero network activity in single-player when no ?room= is active.

import { applyRemoteClaim, setPlayStatus, getPlayProgress } from './playMode.js';

const DEFAULT_COLLAPSE_DURATION_MS = 180000;

let active = false;
let rootRef = null;
let hooksRef = null;

// Room state
let roomId = null;
let mode = 'communal'; // 'communal' | 'collapse_race'
let hostId = null;
let myUid = null;
let roomSettings = null;
let currentRoundId = 1;
let currentSeed = '';
let roundEndsAt = 0;
let players = [];
let connected = false;
let roomClosedReason = '';
let matchComplete = null; // { winnerName, isTie, standings }
let qrExpanded = false;
let qrUserToggled = false;
let copyFeedbackTimer = null;
let copyFeedbackActive = false;

// Seat & score tracking
const seatByUid = new Map();
const scoresByUid = new Map();

// FIFO serialization queue so async applyRoomConfig / round:start never race with replayed events
let eventChain = Promise.resolve();

// Collapse score broadcast throttle
let lastCollapseSendTs = 0;
let collapseSendTimer = null;
let pendingCollapsePayload = null;

function esc(str) {
  return String(str ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function generateRoundSeed() {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    const num =
      ((bytes[0] << 24) >>> 0) + ((bytes[1] << 16) >>> 0) + ((bytes[2] << 8) >>> 0) + bytes[3];
    return String(num);
  }
  return String(Math.floor(Math.random() * 1e9));
}

function enqueue(fn) {
  eventChain = eventChain
    .then(() => fn())
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[wordsearch:mp] event error:', err);
    });
  return eventChain;
}

function syncSeats(playerList) {
  const used = new Set(seatByUid.values());
  for (const p of playerList) {
    if (!p || !p.uid) continue;
    if (seatByUid.has(p.uid)) continue;
    if (typeof p.seat === 'number' && p.seat >= 0 && !used.has(p.seat % 8)) {
      seatByUid.set(p.uid, p.seat % 8);
      used.add(p.seat % 8);
    } else {
      let assigned = 0;
      while (used.has(assigned) && assigned < 8) assigned += 1;
      seatByUid.set(p.uid, assigned % 8);
      used.add(assigned % 8);
    }
  }
}

function getSeatIndex(uid) {
  if (!uid) return 0;
  if (!seatByUid.has(uid)) {
    syncSeats([{ uid }]);
  }
  return seatByUid.get(uid) ?? 0;
}

function getPlayerName(uid) {
  const p = players.find((pl) => pl.uid === uid);
  return (p && p.name) || 'Player';
}

function ensureScoreEntry(uid) {
  if (!scoresByUid.has(uid)) {
    scoresByUid.set(uid, {
      uid,
      score: 0,
      targets: 0,
      bonus: 0,
      wordsCleared: 0,
      lastSeq: 0,
      lastWord: '',
      finished: false,
    });
  }
  return scoresByUid.get(uid);
}

function resetRoundScores() {
  scoresByUid.clear();
  for (const p of players) {
    if (p && p.uid) ensureScoreEntry(p.uid);
  }
}

function computeStandings() {
  const uids = new Set(players.map((p) => p.uid));
  for (const uid of scoresByUid.keys()) uids.add(uid);

  const rows = [];
  for (const uid of uids) {
    const p = players.find((pl) => pl.uid === uid);
    const s = ensureScoreEntry(uid);
    rows.push({
      uid,
      name: (p && p.name) || 'Player',
      connected: p ? Boolean(p.connected) : false,
      seatIndex: getSeatIndex(uid),
      score: s.score,
      targets: s.targets,
      bonus: s.bonus,
      wordsCleared: s.wordsCleared,
      lastSeq: s.lastSeq,
      finished: s.finished,
    });
  }

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.targets !== a.targets) return b.targets - a.targets;
    if (a.lastSeq !== b.lastSeq) return (a.lastSeq || Infinity) - (b.lastSeq || Infinity);
    return a.seatIndex - b.seatIndex;
  });
  return rows;
}

function isHost() {
  return Boolean(myUid && hostId && myUid === hostId);
}

function summarizeWinner(standings) {
  if (!standings || !standings.length)
    return { winnerName: 'Everyone', isTie: true, standings: [] };
  const top = standings[0];
  const tied = standings.filter((r) => r.score === top.score && r.targets === top.targets);
  if (tied.length > 1) {
    return {
      winnerName: tied.map((t) => t.name).join(' & '),
      isTie: true,
      topScore: top.score,
      standings,
    };
  }
  return {
    winnerName: top.name,
    isTie: false,
    topScore: top.score,
    standings,
  };
}

function flushCollapseScore() {
  if (!pendingCollapsePayload || !window.CognotikMultiplayer) return;
  const payload = pendingCollapsePayload;
  pendingCollapsePayload = null;
  lastCollapseSendTs = Date.now();
  window.CognotikMultiplayer.send('collapse:score', payload);
}

function sendCollapseScoreThrottled(payload) {
  pendingCollapsePayload = payload;
  const now = Date.now();
  const elapsed = now - lastCollapseSendTs;
  if (elapsed >= 1000) {
    if (collapseSendTimer) {
      clearTimeout(collapseSendTimer);
      collapseSendTimer = null;
    }
    flushCollapseScore();
  } else if (!collapseSendTimer) {
    collapseSendTimer = setTimeout(() => {
      collapseSendTimer = null;
      flushCollapseScore();
    }, 1000 - elapsed);
  }
}

function renderBanner() {
  if (!rootRef) return;
  const banner = rootRef.querySelector('#mp-banner');
  if (!banner) return;

  if (!active || !roomId) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }

  banner.hidden = false;
  const mp = window.CognotikMultiplayer;
  const mpState = mp ? mp.getState() : { connected: false, shareUrl: window.location.href };
  const isConn = Boolean(connected || mpState.connected);
  const connectedPlayers = players.filter((p) => p.connected);
  const waitingForPlayers = connectedPlayers.length < 2;
  const showQr = qrUserToggled ? qrExpanded : waitingForPlayers;
  const shareUrl = mpState.shareUrl || window.location.href;
  const qrSvg =
    showQr && mp && typeof mp.renderQrSvg === 'function' ? mp.renderQrSvg(shareUrl, 128) : '';

  const modeLabel = mode === 'collapse_race' ? 'Collapse Race' : 'Communal Hunt';
  const progress = mode === 'communal' ? getPlayProgress() : null;
  const standings = computeStandings();

  const statusTag = roomClosedReason
    ? `<span class="mp-tag mp-tag-warn">Closed</span>`
    : isConn
      ? `<span class="mp-tag mp-tag-ok">Live</span>`
      : `<span class="mp-tag mp-tag-warn">Reconnecting…</span>`;

  const rowsHtml = standings
    .map((row) => {
      const youTag = row.uid === myUid ? ' <span class="mp-you">(you)</span>' : '';
      const hostTag = row.uid === hostId ? ' <span class="mp-host-badge">Host</span>' : '';
      const countLabel =
        mode === 'collapse_race'
          ? `${row.wordsCleared}w${row.finished ? ' ✓' : ''}`
          : `${row.targets + row.bonus}w`;
      return `
        <li class="mp-row${row.connected ? '' : ' mp-row-off'}" data-seat="${row.seatIndex}">
          <span class="mp-seat-dot" data-seat="${row.seatIndex}"></span>
          <span class="mp-player-name">${esc(row.name)}${youTag}${hostTag}</span>
          <span class="mp-player-score">${row.score} pts <small>(${countLabel})</small></span>
        </li>
      `;
    })
    .join('');

  let winnerHtml = '';
  if (matchComplete) {
    const headline = matchComplete.isTie
      ? `🤝 Tie: ${esc(matchComplete.winnerName)} (${matchComplete.topScore ?? 0} pts)`
      : `🏆 Winner: ${esc(matchComplete.winnerName)} (${matchComplete.topScore ?? 0} pts)`;
    winnerHtml = `<div class="mp-winner-banner">${headline}</div>`;
  }

  const qrHtml = showQr
    ? `
      <div class="mp-qr-box">
        ${qrSvg ? `<div class="mp-qr-svg">${qrSvg}</div>` : ''}
        <div class="mp-qr-meta">
          <p class="mp-qr-caption">
            ${waitingForPlayers ? 'Waiting for players — scan or share link to join (no login needed).' : 'Invite more players to this room:'}
          </p>
          <button type="button" class="secondary small-btn" data-mp-action="copy">
            ${copyFeedbackActive ? 'Copied!' : 'Copy Invite Link'}
          </button>
        </div>
      </div>
    `
    : '';

  const hostRoundBtn = isHost()
    ? `<button type="button" class="small-btn" data-mp-action="next-round">${matchComplete ? 'Rematch / Next Round' : 'New Round'}</button>`
    : '';

  banner.innerHTML = `
    <div class="mp-header">
      <div class="mp-title-group">
        <strong class="mp-mode-title">${esc(modeLabel)}</strong>
        <span class="mp-round-pill">R${currentRoundId}</span>
        ${progress && progress.totalCount ? `<span class="mp-progress-pill">${progress.foundCount}/${progress.totalCount}</span>` : ''}
        ${statusTag}
      </div>
      <div class="mp-header-btns">
        <button type="button" class="secondary small-btn" data-mp-action="toggle-qr" aria-expanded="${String(showQr)}">
          ${showQr ? 'Hide QR' : 'Invite'}
        </button>
        <button type="button" class="secondary small-btn mp-leave-btn" data-mp-action="leave">Leave</button>
      </div>
    </div>
    ${qrHtml}
    ${winnerHtml}
    <ul class="mp-leaderboard">
      ${rowsHtml || '<li class="mp-row mp-row-off">Connecting to room…</li>'}
    </ul>
    ${hostRoundBtn ? `<div class="mp-footer-actions">${hostRoundBtn}</div>` : ''}
  `;

  banner.querySelectorAll('[data-mp-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.getAttribute('data-mp-action');
      if (action === 'toggle-qr') {
        qrUserToggled = true;
        qrExpanded = !showQr;
        renderBanner();
      } else if (action === 'copy') {
        const url = mp ? mp.getShareUrl() : window.location.href;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
          } else {
            window.prompt('Copy invite link:', url);
          }
          copyFeedbackActive = true;
          renderBanner();
          if (copyFeedbackTimer) clearTimeout(copyFeedbackTimer);
          copyFeedbackTimer = setTimeout(() => {
            copyFeedbackActive = false;
            renderBanner();
          }, 1600);
        } catch {
          window.prompt('Copy invite link:', url);
        }
      } else if (action === 'leave') {
        if (mp) mp.leaveRoom();
      } else if (action === 'next-round') {
        startHostNextRound();
      }
    });
  });
}

function startHostNextRound() {
  if (!active || !isHost() || !window.CognotikMultiplayer) return;
  const nextRoundId = currentRoundId + 1;
  const nextSeed = generateRoundSeed();
  const durationMs =
    (roomSettings && Number(roomSettings.durationMs)) || DEFAULT_COLLAPSE_DURATION_MS;
  window.CognotikMultiplayer.send(
    'round:start',
    { roundId: nextRoundId, seed: nextSeed, durationMs },
    { claimKey: `round:${nextRoundId}` }
  );
}

async function launchRound({ seed, roundId, durationMs, roundStartTs }) {
  currentRoundId = roundId;
  currentSeed = String(seed);
  matchComplete = null;
  resetRoundScores();

  const effectiveDuration = Number(durationMs) || DEFAULT_COLLAPSE_DURATION_MS;
  roundEndsAt = mode === 'collapse_race' ? (roundStartTs || Date.now()) + effectiveDuration : 0;

  if (!hooksRef) return;

  await hooksRef.startMultiplayerRound(rootRef, {
    settings: roomSettings || {},
    seed: currentSeed,
    mpMode: mode,
    roundId: currentRoundId,
    durationMs: effectiveDuration,
    roundEndsAt,
    onLocalClaim: ({ kind, word, cells, points }) => {
      if (!window.CognotikMultiplayer) return;
      const upper = String(word || '').toUpperCase();
      const claimKey = currentRoundId === 1 ? `word:${upper}` : `word:r${currentRoundId}:${upper}`;
      const start = cells[0];
      const end = cells[cells.length - 1];
      window.CognotikMultiplayer.send(
        'word:claim',
        {
          roundId: currentRoundId,
          kind,
          word: upper,
          cells: [
            [start.x, start.y],
            [end.x, end.y],
          ],
          points,
        },
        { claimKey }
      );
    },
    onAllFound: ({ replayed }) => {
      const standings = computeStandings();
      matchComplete = summarizeWinner(standings);
      const summary = matchComplete.isTie
        ? `🎉 Board cleared! Tie: ${matchComplete.winnerName} (${matchComplete.topScore} pts)`
        : `🎉 Board cleared! Winner: ${matchComplete.winnerName} (${matchComplete.topScore} pts)`;
      setPlayStatus(rootRef, summary, { win: true });
      if (!replayed && isHost() && window.CognotikMultiplayer) {
        window.CognotikMultiplayer.send(
          'match:complete',
          {
            roundId: currentRoundId,
            standings: standings.map((s) => ({
              uid: s.uid,
              name: s.name,
              score: s.score,
              targets: s.targets,
            })),
          },
          { claimKey: `r${currentRoundId}:done` }
        );
      }
      renderBanner();
    },
    onCollapseClear: ({ score, wordsCleared, lastWord }) => {
      if (myUid) {
        const entry = ensureScoreEntry(myUid);
        entry.score = score;
        entry.wordsCleared = wordsCleared;
        entry.lastWord = lastWord;
        renderBanner();
      }
      sendCollapseScoreThrottled({
        roundId: currentRoundId,
        score,
        wordsCleared,
        lastWord,
      });
    },
    onCollapseFinish: ({ score, wordsCleared }) => {
      if (myUid) {
        const entry = ensureScoreEntry(myUid);
        entry.score = score;
        entry.wordsCleared = wordsCleared;
        entry.finished = true;
      }
      if (window.CognotikMultiplayer) {
        window.CognotikMultiplayer.send(
          'collapse:finish',
          { roundId: currentRoundId, score, wordsCleared },
          { claimKey: `r${currentRoundId}:fin:${myUid || 'anon'}` }
        );
      }
      const standings = computeStandings();
      matchComplete = summarizeWinner(standings);
      renderBanner();
    },
  });

  renderBanner();
}

function handleEvent(ev) {
  if (!active || !ev || !ev.type) return;
  const p = ev.payload || {};
  const replayed = Boolean(ev.replayed);

  if (ev.type === 'round:start') {
    const nextRound = Number(p.roundId) || currentRoundId + 1;
    if (nextRound <= currentRoundId && p.seed && String(p.seed) === currentSeed) return;
    return launchRound({
      seed: String(p.seed || generateRoundSeed()),
      roundId: nextRound,
      durationMs: p.durationMs || (roomSettings && roomSettings.durationMs),
      roundStartTs: ev.ts || Date.now(),
    });
  }

  if (ev.type === 'word:claim') {
    if (p.roundId && Number(p.roundId) !== currentRoundId) return;
    const senderUid = ev.senderId || 'unknown';
    const seatIndex = getSeatIndex(senderUid);
    const finderName = getPlayerName(senderUid);
    const kind = p.kind === 'bonus' ? 'bonus' : 'target';
    const word = String(p.word || '').toLowerCase();
    const defaultPts = kind === 'bonus' ? 5 : 10 + (word.length >= 7 ? word.length : 0);
    const points = Number.isFinite(p.points) ? p.points : defaultPts;

    const applied = applyRemoteClaim(rootRef, {
      word,
      kind,
      cells: p.cells,
      senderId: senderUid,
      seatIndex,
      finderName,
      points,
      replayed,
      isSelf: Boolean(myUid && senderUid === myUid),
    });

    if (applied) {
      const entry = ensureScoreEntry(senderUid);
      entry.score += points;
      if (kind === 'bonus') entry.bonus += 1;
      else entry.targets += 1;
      if (typeof ev.seq === 'number') entry.lastSeq = ev.seq;
      renderBanner();
    }
    return;
  }

  if (ev.type === 'collapse:score') {
    if (p.roundId && Number(p.roundId) !== currentRoundId) return;
    const senderUid = ev.senderId || 'unknown';
    const entry = ensureScoreEntry(senderUid);
    entry.score = Number(p.score) || 0;
    entry.wordsCleared = Number(p.wordsCleared) || 0;
    entry.lastWord = String(p.lastWord || '');
    if (typeof ev.seq === 'number') entry.lastSeq = ev.seq;
    renderBanner();
    return;
  }

  if (ev.type === 'collapse:finish') {
    if (p.roundId && Number(p.roundId) !== currentRoundId) return;
    const senderUid = ev.senderId || 'unknown';
    const entry = ensureScoreEntry(senderUid);
    entry.score = Number(p.score) || entry.score;
    entry.wordsCleared = Number(p.wordsCleared) || entry.wordsCleared;
    entry.finished = true;
    const standings = computeStandings();
    const connectedPlayers = standings.filter((s) => s.connected);
    if (connectedPlayers.length > 0 && connectedPlayers.every((s) => s.finished)) {
      matchComplete = summarizeWinner(standings);
    }
    renderBanner();
    return;
  }

  if (ev.type === 'match:complete') {
    if (p.roundId && Number(p.roundId) !== currentRoundId) return;
    const standings = computeStandings();
    matchComplete = summarizeWinner(standings);
    const summary = matchComplete.isTie
      ? `🎉 Board cleared! Tie: ${matchComplete.winnerName} (${matchComplete.topScore} pts)`
      : `🎉 Board cleared! Winner: ${matchComplete.winnerName} (${matchComplete.topScore} pts)`;
    setPlayStatus(rootRef, summary, { win: true });
    renderBanner();
  }
}

export function isMultiplayerActive() {
  return active;
}

export function initMultiplayer(root, hooks) {
  rootRef = root;
  hooksRef = hooks;

  if (typeof window === 'undefined' || !window.CognotikMultiplayer) return;

  window.CognotikMultiplayer.registerGame({
    gameId: 'wordsearch',
    modes: [
      { id: 'communal', label: 'Communal Hunt', minPlayers: 2, maxPlayers: 8, turnMode: false },
      {
        id: 'collapse_race',
        label: 'Collapse Race (3m)',
        minPlayers: 2,
        maxPlayers: 8,
        turnMode: false,
      },
    ],

    getSettings: (modeId) => {
      if (!hooksRef || typeof hooksRef.getShareableSettings !== 'function') return {};
      return hooksRef.getShareableSettings(rootRef, modeId);
    },

    applyRoomConfig: (cfg) => {
      active = true;
      roomId = cfg.roomId;
      mode = cfg.mode === 'collapse_race' ? 'collapse_race' : 'communal';
      hostId = cfg.hostId || null;
      myUid = cfg.myUid || null;
      roomSettings = cfg.settings || {};
      players = Array.isArray(cfg.players) ? cfg.players.slice() : [];
      connected = true;
      roomClosedReason = '';
      qrUserToggled = false;
      qrExpanded = false;
      seatByUid.clear();
      syncSeats(players);

      if (hooksRef && typeof hooksRef.setMultiplayerUiLocked === 'function') {
        hooksRef.setMultiplayerUiLocked(rootRef, true);
      }

      renderBanner();

      enqueue(() =>
        launchRound({
          seed: String(cfg.seed ?? '1'),
          roundId: 1,
          durationMs: roomSettings.durationMs || DEFAULT_COLLAPSE_DURATION_MS,
          roundStartTs: Date.now(),
        })
      );
    },

    onEvent: (ev) => {
      enqueue(() => handleEvent(ev));
    },

    onPresence: ({ players: nextPlayers }) => {
      if (Array.isArray(nextPlayers)) {
        players = nextPlayers.slice();
        syncSeats(players);
        for (const p of players) {
          if (p && p.uid) ensureScoreEntry(p.uid);
        }
      }
      connected = true;
      renderBanner();
    },

    onReplayEnd: () => {
      enqueue(() => {
        renderBanner();
      });
    },

    onDisconnect: () => {
      connected = false;
      renderBanner();
    },

    onRoomClosed: (payload) => {
      connected = false;
      roomClosedReason = (payload && payload.reason) || 'ended';
      renderBanner();
    },

    onError: (err) => {
      if (!err) return;
      if (err.code === 'already_claimed') {
        setPlayStatus(rootRef, 'Another player claimed that word a split-second earlier!');
      } else if (err.code) {
        setPlayStatus(rootRef, `Multiplayer notice: ${String(err.code).replace(/_/g, ' ')}`);
      }
    },

    onLeave: () => {
      active = false;
      roomId = null;
      hostId = null;
      myUid = null;
      roomSettings = null;
      players = [];
      connected = false;
      roomClosedReason = '';
      matchComplete = null;
      seatByUid.clear();
      scoresByUid.clear();
      if (collapseSendTimer) {
        clearTimeout(collapseSendTimer);
        collapseSendTimer = null;
      }
      pendingCollapsePayload = null;
      renderBanner();
      if (hooksRef && typeof hooksRef.setMultiplayerUiLocked === 'function') {
        hooksRef.setMultiplayerUiLocked(rootRef, false);
      }
      if (hooksRef && typeof hooksRef.onLeaveMultiplayer === 'function') {
        hooksRef.onLeaveMultiplayer(rootRef);
      }
    },
  });
}
