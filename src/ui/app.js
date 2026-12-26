// Bootstrap: wire up controls, generate puzzle, render, play/collapse modes,
// Game Configuration menu, and navigable/linkable URL state.

import { generatePuzzle } from '../generator.js';
import { renderGrid, resizeGrid, gridToPNG, gridToText } from './render.js';
import { readConfig, wireFileUpload, wireConfigPersistence } from './controls.js';
import { loadExternalWordList } from '../grid/wordlist.js';
import {
  initPlay,
  stopPlay,
  togglePausePlay,
  resumePlaySilently,
  isPlayPaused,
  isPlayFinished,
} from './playMode.js';
import {
  initCollapse,
  stopCollapse,
  togglePauseCollapse,
  resumeCollapseSilently,
  isCollapsePaused,
} from './collapseMode.js';
import { getBestRecord, formatBestTime } from './bestScores.js';
import { AudioManager } from '../audio/audioManager.js';
import { initThemePicker } from './themePicker.js';
import {
  populatePresetSelect,
  applyPreset,
  DEFAULT_PRESET,
  getPresetLanguage,
  pickRandomPreset,
  presetReferenceUrl,
  presetWordsUrl,
} from './presets.js';
import { makeRng } from '../util/rng.js';
import { loadReferenceFromUrl, loadWordsFromUrl } from './remoteText.js';
import { wireSidebarResize } from './sidebarResize.js';
import {
  applyConfigFromUrl,
  hasUrlConfig,
  persistConfigToUrl,
  getModeFromUrl,
  getLanguageFromUrl,
  getDifficultyFromUrl,
} from './urlState.js';
import { initMultiplayer, isMultiplayerActive } from './multiplayer.js';
import { createDifficultySync, DEFAULT_DIFFICULTY } from '../difficultySync.js';
import { getDifficultyConfig, applyDifficultyToControls } from '../difficultyConfig.js';

let lastGrid = null;
let lastPlacement = null;
let lastModel = null;
let lastReverseModel = null;
let activeMode = 'play';
let configOpen = false;
let configDirty = false;
let welcomeOpen = false;
let welcomeChangedConfig = false;
let pendingPresetSwitch = Promise.resolve();
let helpOpen = false;
let lastFocusBeforeHelp = null;
let audio = null;
let audioTick = null;
let difficultySync = null;
let appInitialized = false;
let gameStartedAt = 0;

const FONT_ONLY_IDS = new Set(['cfg-fontscale', 'cfg-fontfamily']);
const MARKOV_CONTROL_IDS = [
  'cfg-order',
  'cfg-lattice',
  'cfg-combiner',
  'cfg-sampling',
  'cfg-no-backwards',
];

function isClassicActive(root) {
  return !!(root.querySelector('#cfg-classic') || {}).checked;
}

function getActiveLanguage(root) {
  return (root.querySelector('#cfg-language') || {}).value === 'math' ? 'math' : 'words';
}

function getActiveDifficulty(root) {
  const el = root.querySelector('#cfg-difficulty');
  if (el && el.value) return getDifficultyConfig(el.value);
  return getDifficultyConfig(difficultySync ? difficultySync.get() : DEFAULT_DIFFICULTY);
}

async function switchLanguagePreset(root, targetLang) {
  const lang = targetLang === 'math' ? 'math' : 'words';
  const langEl = root.querySelector('#cfg-language');
  if (langEl) langEl.value = lang;
  const presetEl = root.querySelector('#cfg-preset');
  if (presetEl && getPresetLanguage(presetEl.value) !== lang) {
    const nextPreset = pickRandomPreset({ language: lang });
    presetEl.value = nextPreset;
    const p = applyPreset(root, nextPreset);
    pendingPresetSwitch = p;
    await p;
  }
}

function updateClassicUi(root) {
  const classic = isClassicActive(root);
  const lang = getActiveLanguage(root);
  const isMath = lang === 'math';
  const modeVal =
    (root.querySelector('#cfg-mode') || {}).value === 'collapse' ? 'collapse' : 'play';

  // HUD badges and 1-click Classic / Mathsearch toggles
  const playBadge = root.querySelector('#classic-badge');
  const collapseBadge = root.querySelector('#collapse-classic-badge');
  if (playBadge) playBadge.hidden = !classic;
  if (collapseBadge) collapseBadge.hidden = !classic;

  const mathBadge = root.querySelector('#math-badge');
  const collapseMathBadge = root.querySelector('#collapse-math-badge');
  if (mathBadge) mathBadge.hidden = !isMath;
  if (collapseMathBadge) collapseMathBadge.hidden = !isMath;

  const diffCfg = getActiveDifficulty(root);
  const showDiffBadge = diffCfg.id !== DEFAULT_DIFFICULTY;
  for (const badgeId of ['#difficulty-badge', '#collapse-difficulty-badge']) {
    const badge = root.querySelector(badgeId);
    if (badge) {
      badge.hidden = !showDiffBadge;
      badge.textContent = diffCfg.shortLabel;
      badge.title = `${diffCfg.label} — ${diffCfg.description}`;
    }
  }
  const diffHint = root.querySelector('#cfg-difficulty-hint');
  if (diffHint) {
    const dirSummary = diffCfg.includeBackwards
      ? 'all directions'
      : diffCfg.allowDiagonals
        ? 'forward + diagonals'
        : 'horizontal & vertical';
    diffHint.textContent = `${diffCfg.label}: ${diffCfg.width}×${diffCfg.height} grid · ${dirSummary} · Markov order ${diffCfg.order}`;
  }
  const welcomeDiffEl = root.querySelector('#welcome-difficulty');
  if (welcomeDiffEl && welcomeDiffEl.value !== diffCfg.id) {
    welcomeDiffEl.value = diffCfg.id;
  }

  const toggleBtn = root.querySelector('#btn-toggle-classic');
  if (toggleBtn) {
    toggleBtn.classList.toggle('active', classic);
    toggleBtn.setAttribute('aria-pressed', String(classic));
    toggleBtn.textContent = classic ? 'Classic: On' : 'Classic Mode';
  }

  const mathToggleBtn = root.querySelector('#btn-toggle-math');
  if (mathToggleBtn) {
    mathToggleBtn.classList.toggle('active', isMath);
    mathToggleBtn.setAttribute('aria-pressed', String(isMath));
    mathToggleBtn.textContent = isMath ? 'Math: On' : 'Mathsearch';
  }

  // Adaptive Play / Collapse copy for Words vs Mathsearch
  const playInstr = root.querySelector('#play-instructions');
  if (playInstr) {
    playInstr.textContent = isMath
      ? 'Click the first symbol, then the last symbol of an equation.'
      : 'Click the first letter, then the last letter of a word.';
  }
  const bonusTitle = root.querySelector('#play-bonus-title');
  if (bonusTitle) {
    bonusTitle.textContent = isMath ? 'Bonus equations found:' : 'Bonus words found:';
  }
  const collapseRules = root.querySelector('#collapse-rules');
  if (collapseRules) {
    collapseRules.textContent = isMath
      ? 'Find ANY true arithmetic equation (e.g. 6×7=42, 14+9=23) hidden in the grid, or a run of 3+ identical or consecutive digits (e.g. 777, 123). Matched tiles clear, tiles above drop down, and new symbols fill in from the top.'
      : 'Find ANY real word (3+ letters) hidden in the grid, or a run of 3+ identical letters (e.g. AAA) or consecutive letters (e.g. XYZ). Matched tiles are removed, the tiles above drop down, and new letters fill in from the top.';
  }
  const collapseInstr = root.querySelector('#collapse-instructions');
  if (collapseInstr) {
    collapseInstr.textContent = isMath
      ? 'Click the first symbol, then the last symbol of an equation.'
      : 'Click the first letter, then the last letter of a word.';
  }

  // Config hints & Markov control dimming
  const hint = root.querySelector('#cfg-classic-hint');
  if (hint) hint.hidden = !classic;
  const mathHint = root.querySelector('#cfg-math-hint');
  if (mathHint) mathHint.hidden = !isMath;
  for (const id of MARKOV_CONTROL_IDS) {
    const el = root.querySelector(`#${id}`);
    if (el) {
      el.disabled = classic;
      const lbl = el.closest('label') || root.querySelector(`label[for="${id}"]`);
      if (lbl) lbl.classList.toggle('cfg-disabled', classic);
    }
  }

  // Welcome segmented controls & description
  const welcomeTitle = root.querySelector('#welcome-title');
  if (welcomeTitle) welcomeTitle.textContent = isMath ? 'Mathsearch' : 'Wordsearch';
  const sigBtn = root.querySelector('#btn-welcome-signature');
  const clsBtn = root.querySelector('#btn-welcome-classic');
  if (sigBtn) {
    sigBtn.classList.toggle('active', !classic);
    sigBtn.setAttribute('aria-pressed', String(!classic));
  }
  if (clsBtn) {
    clsBtn.classList.toggle('active', classic);
    clsBtn.setAttribute('aria-pressed', String(classic));
  }
  const wordsLangBtn = root.querySelector('#btn-welcome-words');
  const mathLangBtn = root.querySelector('#btn-welcome-math');
  if (wordsLangBtn) {
    wordsLangBtn.classList.toggle('active', !isMath);
    wordsLangBtn.setAttribute('aria-pressed', String(!isMath));
  }
  if (mathLangBtn) {
    mathLangBtn.classList.toggle('active', isMath);
    mathLangBtn.setAttribute('aria-pressed', String(isMath));
  }
  const desc = root.querySelector('#welcome-variant-desc');
  if (desc) {
    if (isMath) {
      desc.textContent = classic
        ? 'Classic math grid · Uniform-random digits & operators · 8 directions'
        : 'Markov-camouflaged arithmetic equations · Plausible false-equation decoys';
    } else {
      desc.textContent = classic
        ? 'Classic square grid · Uniform-random letter filler · 8 directions'
        : 'Markov-camouflaged letter filler · Custom lattice & presets';
    }
  }

  const playModeBtn = root.querySelector('#btn-welcome-playmode');
  const collapseModeBtn = root.querySelector('#btn-welcome-collapse');
  if (playModeBtn) {
    playModeBtn.textContent = isMath ? 'Mathsearch' : 'Wordsearch';
    playModeBtn.classList.toggle('active', modeVal === 'play');
    playModeBtn.setAttribute('aria-pressed', String(modeVal === 'play'));
  }
  if (collapseModeBtn) {
    collapseModeBtn.classList.toggle('active', modeVal === 'collapse');
    collapseModeBtn.setAttribute('aria-pressed', String(modeVal === 'collapse'));
  }

  // Personal best strip on Welcome Overlay (isolated by Signature vs Classic, Words vs Math, Play vs Collapse, Difficulty)
  const bestEl = root.querySelector('#welcome-best');
  if (bestEl) {
    const rec = getBestRecord(classic, modeVal, lang, diffCfg.id);
    const variantLabel = classic ? 'Classic' : 'Signature';
    const langPrefix = isMath ? 'Math ' : '';
    const diffSuffix = diffCfg.id !== DEFAULT_DIFFICULTY ? ` (${diffCfg.shortLabel})` : '';
    if (modeVal === 'collapse') {
      bestEl.textContent =
        rec && rec.bestScore
          ? `${variantLabel} ${langPrefix}Collapse${diffSuffix} Best: ${rec.bestScore} pts`
          : `${variantLabel} ${langPrefix}Collapse${diffSuffix} · No best yet`;
    } else {
      const gameName = isMath ? 'Mathsearch' : 'Wordsearch';
      bestEl.textContent =
        rec && rec.bestTimeMs
          ? `${variantLabel} ${gameName}${diffSuffix} Best: ${formatBestTime(rec.bestTimeMs)}`
          : `${variantLabel} ${gameName}${diffSuffix} · No best time yet`;
    }
  }
}

function setWelcomeOpen(root, open) {
  const overlay = root.querySelector('#welcome-overlay');
  welcomeOpen = !!open;
  if (overlay) overlay.hidden = !welcomeOpen;
  if (welcomeOpen) {
    welcomeChangedConfig = false;
    updateClassicUi(root);
    const playBtn = root.querySelector('#btn-welcome-play');
    if (playBtn) setTimeout(() => playBtn.focus(), 0);
  }
}

function setHelpOpen(root, open) {
  const modal = root.querySelector('#help-modal');
  if (!modal) return;
  if (open === helpOpen) return;
  helpOpen = !!open;
  modal.hidden = !helpOpen;
  if (helpOpen) {
    lastFocusBeforeHelp = document.activeElement;
    const closeBtn = root.querySelector('#btn-help-close');
    if (closeBtn) closeBtn.focus();
  } else if (lastFocusBeforeHelp && typeof lastFocusBeforeHelp.focus === 'function') {
    lastFocusBeforeHelp.focus();
    lastFocusBeforeHelp = null;
  }
}

async function dismissWelcomeAndPlay(root) {
  if (!welcomeOpen) return;
  await pendingPresetSwitch;
  setWelcomeOpen(root, false);
  if (audio && !audio.unlocked) {
    audio.unlockAndStartMusic();
  }
  if (audio) audio.sfx.playUiClick();
  if (welcomeChangedConfig) {
    welcomeChangedConfig = false;
    startGame(root, { push: false, forceNewSeed: false });
  } else if (activeMode === 'collapse') {
    resumeCollapseSilently();
  } else {
    resumePlaySilently();
  }
}

function shouldBypassWelcome(urlParams) {
  const auto = urlParams.get('autostart');
  if (auto === '1' || auto === 'true') return true;
  if (urlParams.has('room') && urlParams.get('room').trim()) return true;
  if (urlParams.has('seed') && urlParams.get('seed').trim()) return true;
  return false;
}

function generateSeed() {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
      .join('')
      .slice(0, 7);
  }
  return Math.random().toString(36).slice(2, 9);
}

function ensureSeed(root, { forceNew = false } = {}) {
  const seedEl = root.querySelector('#cfg-seed');
  if (!seedEl) return;
  if (forceNew || !seedEl.value.trim()) {
    seedEl.value = generateSeed();
  }
}

function downloadDataURL(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function generateCurrentPuzzle(root, { renderPreview = false } = {}) {
  const cfg = readConfig(root);
  const status = root.querySelector('#status');
  try {
    const { grid, placement, model, reverseModel } = generatePuzzle(cfg);
    lastGrid = grid;
    lastPlacement = placement;
    lastModel = model;
    lastReverseModel = reverseModel;
    if (renderPreview) {
      renderGrid(root.querySelector('#grid'), grid, {
        debug: cfg.debug,
        lattice: cfg.lattice,
        fontScale: cfg.fontScale,
        fontFamily: cfg.fontFamily,
      });
    }
    if (status) {
      const noun = cfg.language === 'math' ? 'equation(s)' : 'word(s)';
      const failed = placement.failed.length
        ? ` (couldn't place: ${placement.failed.join(', ')})`
        : '';
      status.textContent = `Placed ${placement.placed.length} ${noun}${failed}.`;
    }
    return cfg;
  } catch (err) {
    if (status) status.textContent = `Error: ${err.message}`;

    console.error(err);
    return null;
  }
}

function updatePanelsVisibility(root) {
  const playPanel = root.querySelector('#panel-play');
  const collapsePanel = root.querySelector('#panel-collapse');
  const configPanel = root.querySelector('#panel-config');
  const configBtn = root.querySelector('#btn-config');

  if (configPanel) configPanel.hidden = !configOpen;
  if (playPanel) playPanel.hidden = configOpen || activeMode !== 'play';
  if (collapsePanel) collapsePanel.hidden = configOpen || activeMode !== 'collapse';
  if (configBtn) {
    configBtn.classList.toggle('active', configOpen);
    configBtn.setAttribute('aria-expanded', String(configOpen));
  }
}

function startGame(root, { push = false, forceNewSeed = false, startPaused = false } = {}) {
  stopPlay();
  stopCollapse();
  ensureSeed(root, { forceNew: forceNewSeed });

  const cfg = generateCurrentPuzzle(root, { renderPreview: false });
  if (!cfg) return;

  activeMode = cfg.mode === 'collapse' ? 'collapse' : 'play';
  gameStartedAt = Date.now();
  configOpen = false;
  configDirty = false;
  updatePanelsVisibility(root);
  updateClassicUi(root);
  persistConfigToUrl(root, { push });

  if (activeMode === 'collapse') {
    initCollapse(root, lastGrid, {
      ...cfg,
      model: lastModel,
      reverseModel: lastReverseModel,
      audio,
      startPaused,
    });
  } else {
    initPlay(root, lastGrid, lastPlacement, { ...cfg, audio, startPaused });
  }
  if (audio) {
    audio.setTelemetry({
      mode: activeMode,
      configOpen: false,
      paused: startPaused,
      progress: 0,
      streak: 0,
      cascadeBoost: 0,
    });
  }
}

function setConfigOpen(root, open) {
  if (open === configOpen) return;
  configOpen = open;
  if (!open) {
    // Closing config: if puzzle-affecting settings changed (or user previewed),
    // start a fresh game with the new configuration. Otherwise keep playing.
    const cfgMode = (root.querySelector('#cfg-mode') || {}).value || 'play';
    if (configDirty || cfgMode !== activeMode) {
      startGame(root, { push: true });
      return;
    }
  }
  updatePanelsVisibility(root);
  if (audio) {
    audio.setTelemetry({ configOpen });
  }
}

async function syncFromUrl(root, { isInitial = false } = {}) {
  const urlParams = new URLSearchParams(window.location.search);
  const presetEl = root.querySelector('#cfg-preset');
  const langEl = root.querySelector('#cfg-language');
  const urlLang = getLanguageFromUrl(urlParams);
  const urlPreset = urlParams.has('preset') && urlParams.get('preset');
  const urlSeed = (urlParams.get('seed') || '').trim();
  const presetRng = urlSeed ? makeRng(`preset:${urlSeed}`) : Math.random;
  const chosenPreset = urlPreset || pickRandomPreset({ language: urlLang || null, rng: presetRng });
  const resolvedLang = urlLang || getPresetLanguage(chosenPreset);

  if (langEl) langEl.value = resolvedLang;
  if (presetEl) {
    presetEl.value = chosenPreset;
    await applyPreset(root, presetEl.value || DEFAULT_PRESET);
  }

  // Apply calibrated difficulty defaults before any individual URL overrides.
  const urlDiff = getDifficultyFromUrl(urlParams);
  const activeDiffId = urlDiff || (difficultySync ? difficultySync.get() : DEFAULT_DIFFICULTY);
  applyDifficultyToControls(root, activeDiffId);

  // Apply URL overrides on top of preset & difficulty defaults.
  const classicEl = root.querySelector('#cfg-classic');
  if (classicEl) classicEl.checked = false;
  if (hasUrlConfig(urlParams) || urlParams.get('mode') === 'classic' || urlLang || urlDiff) {
    applyConfigFromUrl(root, urlParams);
  }

  // Ensure #cfg-mode is valid.
  const modeEl = root.querySelector('#cfg-mode');
  if (modeEl) {
    const urlMode = getModeFromUrl(urlParams);
    modeEl.value = urlMode || 'play';
  }

  // If custom reference/words URLs were supplied in the URL (differing from
  // the preset we already fetched), load them now.
  const refUrlEl = root.querySelector('#cfg-reftext-url');
  const expectedRefUrl = presetReferenceUrl(chosenPreset);
  if (refUrlEl && refUrlEl.value.trim() && refUrlEl.value.trim() !== expectedRefUrl) {
    await loadReferenceFromUrl(root, refUrlEl.value.trim());
  }

  const wordsUrlEl = root.querySelector('#cfg-words-url');
  const expectedWordsUrl = presetWordsUrl(chosenPreset);
  if (wordsUrlEl && wordsUrlEl.value.trim() && wordsUrlEl.value.trim() !== expectedWordsUrl) {
    await loadWordsFromUrl(root, wordsUrlEl.value.trim());
  }

  const wordlistEl = root.querySelector('#cfg-wordlist-url');
  const wlUrl = (wordlistEl && wordlistEl.value && wordlistEl.value.trim()) || 'wordlist.txt';
  await loadExternalWordList(wlUrl);

  const showWelcome = isInitial && !shouldBypassWelcome(urlParams);
  startGame(root, { push: false, startPaused: showWelcome });
  if (showWelcome) {
    setWelcomeOpen(root, true);
  } else {
    setWelcomeOpen(root, false);
  }
}

export async function initApp(root = document) {
  wireFileUpload(root);
  wireSidebarResize(root);

  // Initialize site-wide 11-level difficulty sync (cognotik:difficulty + ?difficulty= + game bar).
  if (difficultySync) difficultySync.destroy();
  difficultySync = createDifficultySync({
    onApply(info, { source }) {
      applyDifficultyToControls(root, info.id);
      updateClassicUi(root);
      if (!appInitialized || source === 'boot' || source === 'url') return;
      if (source === 'bar' || source === 'storage') {
        persistConfigToUrl(root);
        if (isMultiplayerActive()) return;
        if (welcomeOpen) {
          welcomeChangedConfig = true;
        } else if (configOpen) {
          configDirty = true;
          stopPlay();
          stopCollapse();
          generateCurrentPuzzle(root, { renderPreview: true });
        } else {
          startGame(root, { push: false, forceNewSeed: true });
        }
      }
    },
  });

  const cfgDiffEl = root.querySelector('#cfg-difficulty');
  if (cfgDiffEl) {
    difficultySync.populateSelect(cfgDiffEl);
    cfgDiffEl.addEventListener('change', () => {
      const nextId = cfgDiffEl.value;
      difficultySync.set(nextId);
      applyDifficultyToControls(root, nextId);
      updateClassicUi(root);
      configDirty = true;
      persistConfigToUrl(root);
      if (audio) audio.sfx.playUiClick();
      if (configOpen) {
        stopPlay();
        stopCollapse();
        generateCurrentPuzzle(root, { renderPreview: true });
      }
    });
  }

  const welcomeDiffEl = root.querySelector('#welcome-difficulty');
  if (welcomeDiffEl) {
    difficultySync.populateSelect(welcomeDiffEl);
    welcomeDiffEl.addEventListener('change', () => {
      const nextId = welcomeDiffEl.value;
      difficultySync.set(nextId);
      applyDifficultyToControls(root, nextId);
      welcomeChangedConfig = true;
      persistConfigToUrl(root);
      updateClassicUi(root);
      if (audio) audio.sfx.playUiClick();
    });
  }

  // Initialize extensible ThemeCAD swatch picker (persists selection in localStorage).
  initThemePicker({
    dropdownEl: root.querySelector('#theme-dropdown'),
    listEl: root.querySelector('#theme-list'),
    onSelect: () => {
      if (audio) audio.sfx.playUiClick();
    },
  });

  // Initialize Tartlet adaptive audio (preloads soundtrack; Web Audio unlocks on first gesture).
  const muteBtn = root.querySelector('#btn-mute');
  const syncMuteButton = (muted) => {
    if (!muteBtn) return;
    muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    muteBtn.setAttribute('aria-pressed', String(Boolean(muted)));
  };

  const tartletPlayer = root.querySelector('#soundtrack-player');
  audio = new AudioManager(tartletPlayer, {
    onAudioPrefsChange: (prefs) => syncMuteButton(prefs.muted),
  });
  syncMuteButton(audio.muted);
  audio.loadSoundtrack('./audio/soundtrack.tartlet');
  if (typeof window !== 'undefined') {
    window.__game = { audio, difficultySync };
    // Standardized read-only playtest observation adapter (visible DOM grid & word list only; no cheating)
    window.__cognotikPlaytest = Object.freeze({
      version: 1,
      gameId: 'wordsearch',
      getConfig() {
        const diffCfg = getActiveDifficulty(root);
        const seedEl = root.querySelector('#cfg-seed');
        const seed = (seedEl && seedEl.value ? seedEl.value.trim() : '') || undefined;
        const params = new URLSearchParams();
        if (diffCfg.id && diffCfg.id !== DEFAULT_DIFFICULTY) params.set('difficulty', diffCfg.id);
        if (seed) params.set('seed', seed);
        const lang = getActiveLanguage(root);
        if (lang) params.set('lang', lang);
        const qs = params.toString();
        return {
          difficultyId: diffCfg.id,
          levelOrMode: `${activeMode}-${lang}`,
          seed,
          params: {
            width: diffCfg.width,
            height: diffCfg.height,
            wordCount: diffCfg.wordCount,
            order: diffCfg.order,
            allowDiagonals: diffCfg.allowDiagonals,
            includeBackwards: diffCfg.includeBackwards,
            sampling: diffCfg.sampling,
          },
          shareUrl: qs ? `../../index.html?${qs}` : '../../index.html',
        };
      },
      getPhase() {
        if (welcomeOpen) return 'title';
        if (activeMode === 'play') {
          if (isPlayFinished()) return 'won';
          if (isPlayPaused()) return 'paused';
        } else if (isCollapsePaused()) {
          return 'paused';
        }
        return 'playing';
      },
      getMetrics() {
        const items = Array.from(root.querySelectorAll('#play-words li'));
        const total = items.length;
        const found = items.filter((li) => li.classList.contains('found')).length;
        return {
          score: found * 100,
          elapsedMs: gameStartedAt > 0 ? Math.max(0, Date.now() - gameStartedAt) : 0,
          moves: found,
          progress: total > 0 ? found / total : 0,
          mistakes: 0,
          custom: {
            foundWords: found,
            totalWords: total,
            mode: activeMode,
          },
        };
      },
      getVisibleState() {
        const rows = Array.from(root.querySelectorAll('#grid table.ws-grid-play tr'));
        const grid = rows.map((tr) =>
          Array.from(tr.querySelectorAll('td')).map((td) =>
            (td.textContent || '').trim().toLowerCase()
          )
        );
        const targetWords = Array.from(root.querySelectorAll('#play-words li')).map((li) => {
          const span = li.querySelector('span');
          return {
            word: (span ? span.textContent : li.textContent || '').trim().toLowerCase(),
            found: li.classList.contains('found'),
          };
        });
        const diffCfg = getActiveDifficulty(root);
        return {
          ready: grid.length > 0 && grid[0].length > 0 && targetWords.length > 0,
          height: grid.length,
          width: grid.length > 0 ? grid[0].length : 0,
          grid,
          targetWords,
          allowDiagonals: Boolean(diffCfg.allowDiagonals),
          includeBackwards: Boolean(diffCfg.includeBackwards),
        };
      },
    });
  }
  if (audioTick) clearInterval(audioTick);
  audioTick = setInterval(() => {
    if (audio) audio.update(0.2);
  }, 200);

  const unlockAudioOnGesture = () => {
    if (audio && !audio.unlocked) {
      audio.unlockAndStartMusic();
    }
  };
  const gridHost = root.querySelector('#grid');
  if (gridHost) {
    gridHost.addEventListener('pointerdown', unlockAudioOnGesture);
  }

  if (muteBtn) {
    muteBtn.addEventListener('click', async () => {
      if (!audio) return;
      const muted = audio.toggleMute();
      syncMuteButton(muted);
      if (!muted && !audio.unlocked) {
        await audio.unlockAndStartMusic();
      }
      if (!muted) audio.sfx.playUiClick();
    });
  }

  const audioDrawerBtn = root.querySelector('#btn-audio-drawer');
  const audioDrawer = root.querySelector('#audio-drawer');
  if (audioDrawerBtn && audioDrawer) {
    audioDrawerBtn.addEventListener('click', () => {
      unlockAudioOnGesture();
      const willOpen = audioDrawer.hidden;
      audioDrawer.hidden = !willOpen;
      audioDrawerBtn.classList.toggle('active', willOpen);
      audioDrawerBtn.setAttribute('aria-expanded', String(willOpen));
      if (audio) audio.sfx.playUiClick();
    });
  }

  const wordlistUrl = () => {
    const el = root.querySelector('#cfg-wordlist-url');
    const v = el && el.value && el.value.trim();
    return v || 'wordlist.txt';
  };

  // Populate preset dropdown.
  const presetEl = root.querySelector('#cfg-preset');
  if (presetEl) {
    populatePresetSelect(presetEl);
    presetEl.addEventListener('change', async () => {
      const presetLang = getPresetLanguage(presetEl.value);
      const langEl = root.querySelector('#cfg-language');
      if (langEl) langEl.value = presetLang;
      await applyPreset(root, presetEl.value);
      updateClassicUi(root);
      configDirty = true;
      persistConfigToUrl(root);
      if (configOpen) {
        stopPlay();
        stopCollapse();
        generateCurrentPuzzle(root, { renderPreview: true });
      }
    });
  }

  const langEl = root.querySelector('#cfg-language');
  if (langEl) {
    langEl.addEventListener('change', async () => {
      await switchLanguagePreset(root, langEl.value);
      updateClassicUi(root);
      configDirty = true;
      persistConfigToUrl(root);
      if (configOpen) {
        stopPlay();
        stopCollapse();
        generateCurrentPuzzle(root, { renderPreview: true });
      }
    });
  }

  // Wire explicit "Load" buttons for configurable URLs.
  const loadRefBtn = root.querySelector('#btn-load-reftext-url');
  if (loadRefBtn) {
    loadRefBtn.addEventListener('click', async () => {
      const el = root.querySelector('#cfg-reftext-url');
      if (el && el.value) {
        await loadReferenceFromUrl(root, el.value.trim());
        configDirty = true;
        persistConfigToUrl(root);
        if (configOpen) {
          stopPlay();
          stopCollapse();
          generateCurrentPuzzle(root, { renderPreview: true });
        }
      }
    });
  }

  const loadWordsBtn = root.querySelector('#btn-load-words-url');
  if (loadWordsBtn) {
    loadWordsBtn.addEventListener('click', async () => {
      const el = root.querySelector('#cfg-words-url');
      if (el && el.value) {
        await loadWordsFromUrl(root, el.value.trim());
        configDirty = true;
        persistConfigToUrl(root);
        if (configOpen) {
          stopPlay();
          stopCollapse();
          generateCurrentPuzzle(root, { renderPreview: true });
        }
      }
    });
  }

  const loadWordlistBtn = root.querySelector('#btn-load-wordlist-url');
  if (loadWordlistBtn) {
    loadWordlistBtn.addEventListener('click', async () => {
      await loadExternalWordList(wordlistUrl(), { force: true });
      configDirty = true;
      persistConfigToUrl(root);
      if (configOpen) {
        stopPlay();
        stopCollapse();
        generateCurrentPuzzle(root, { renderPreview: true });
      }
    });
  }

  // Persist config changes to URL and mark config dirty when puzzle settings change.
  wireConfigPersistence(root, (changedId) => {
    if (changedId === 'cfg-classic' || changedId === 'cfg-mode' || changedId === 'cfg-language') {
      updateClassicUi(root);
    }
    if (FONT_ONLY_IDS.has(changedId)) return;
    configDirty = true;
    if (configOpen && changedId === 'cfg-debug' && lastGrid) {
      const cfg = readConfig(root);
      renderGrid(root.querySelector('#grid'), lastGrid, {
        debug: cfg.debug,
        lattice: cfg.lattice,
        fontScale: cfg.fontScale,
        fontFamily: cfg.fontFamily,
      });
    }
  });

  // 1-click Mathsearch toggle in Play HUD.
  const toggleMathBtn = root.querySelector('#btn-toggle-math');
  if (toggleMathBtn) {
    toggleMathBtn.addEventListener('click', async () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      const nextLang = getActiveLanguage(root) === 'math' ? 'words' : 'math';
      await switchLanguagePreset(root, nextLang);
      updateClassicUi(root);
      startGame(root, { push: true, forceNewSeed: true });
    });
  }

  // 1-click Classic Mode toggle in Play HUD.
  const toggleClassicBtn = root.querySelector('#btn-toggle-classic');
  if (toggleClassicBtn) {
    toggleClassicBtn.addEventListener('click', () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      const classicEl = root.querySelector('#cfg-classic');
      if (classicEl) {
        classicEl.checked = !classicEl.checked;
        updateClassicUi(root);
        startGame(root, { push: true, forceNewSeed: true });
      }
    });
  }

  // Welcome Overlay controls.
  const setWelcomeClassic = (classic) => {
    const classicEl = root.querySelector('#cfg-classic');
    if (classicEl && classicEl.checked !== classic) {
      classicEl.checked = classic;
      welcomeChangedConfig = true;
      persistConfigToUrl(root);
      updateClassicUi(root);
    }
    if (audio) audio.sfx.playUiClick();
  };
  const welcomeSigBtn = root.querySelector('#btn-welcome-signature');
  if (welcomeSigBtn) welcomeSigBtn.addEventListener('click', () => setWelcomeClassic(false));
  const welcomeClsBtn = root.querySelector('#btn-welcome-classic');
  if (welcomeClsBtn) welcomeClsBtn.addEventListener('click', () => setWelcomeClassic(true));

  const setWelcomeLanguage = async (lang) => {
    const current = getActiveLanguage(root);
    if (current !== lang) {
      await switchLanguagePreset(root, lang);
      welcomeChangedConfig = true;
      persistConfigToUrl(root);
      updateClassicUi(root);
    }
    if (audio) audio.sfx.playUiClick();
  };
  const welcomeWordsBtn = root.querySelector('#btn-welcome-words');
  if (welcomeWordsBtn) welcomeWordsBtn.addEventListener('click', () => setWelcomeLanguage('words'));
  const welcomeMathBtn = root.querySelector('#btn-welcome-math');
  if (welcomeMathBtn) welcomeMathBtn.addEventListener('click', () => setWelcomeLanguage('math'));

  const setWelcomeMode = (mode) => {
    const modeEl = root.querySelector('#cfg-mode');
    if (modeEl && modeEl.value !== mode) {
      modeEl.value = mode;
      welcomeChangedConfig = true;
      persistConfigToUrl(root);
      updateClassicUi(root);
    }
    if (audio) audio.sfx.playUiClick();
  };
  const welcomePlayModeBtn = root.querySelector('#btn-welcome-playmode');
  if (welcomePlayModeBtn)
    welcomePlayModeBtn.addEventListener('click', () => setWelcomeMode('play'));
  const welcomeCollapseBtn = root.querySelector('#btn-welcome-collapse');
  if (welcomeCollapseBtn) {
    welcomeCollapseBtn.addEventListener('click', () => setWelcomeMode('collapse'));
  }

  const welcomePlayBtn = root.querySelector('#btn-welcome-play');
  if (welcomePlayBtn) {
    welcomePlayBtn.addEventListener('click', () => dismissWelcomeAndPlay(root));
  }
  const welcomeHelpBtn = root.querySelector('#btn-welcome-help');
  if (welcomeHelpBtn) {
    welcomeHelpBtn.addEventListener('click', () => {
      if (audio) audio.sfx.playUiClick();
      setHelpOpen(root, true);
    });
  }
  const welcomeConfigBtn = root.querySelector('#btn-welcome-config');
  if (welcomeConfigBtn) {
    welcomeConfigBtn.addEventListener('click', () => {
      if (audio) audio.sfx.playUiClick();
      setWelcomeOpen(root, false);
      setConfigOpen(root, true);
    });
  }

  // Help & Keyboard Shortcuts modal controls.
  const helpBtn = root.querySelector('#btn-help');
  if (helpBtn) {
    helpBtn.addEventListener('click', () => {
      if (audio) audio.sfx.playUiClick();
      setHelpOpen(root, !helpOpen);
    });
  }
  const helpCloseBtn = root.querySelector('#btn-help-close');
  if (helpCloseBtn) {
    helpCloseBtn.addEventListener('click', () => {
      if (audio) audio.sfx.playUiClick();
      setHelpOpen(root, false);
    });
  }
  const helpModal = root.querySelector('#help-modal');
  if (helpModal) {
    helpModal.addEventListener('click', (e) => {
      if (e.target === helpModal) setHelpOpen(root, false);
    });
  }

  // Canonical keyboard shortcuts: Escape, ?, P, M, Enter/Space on Welcome.
  window.addEventListener('keydown', (e) => {
    // Never swallow browser/OS shortcuts (Ctrl/Cmd/Alt) or Alt+G (<cognotik-game-bar>).
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const active = document.activeElement;
    const isTyping =
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable);

    if (e.key === 'Escape') {
      if (isTyping && active && typeof active.blur === 'function') {
        active.blur();
      }
      if (helpOpen) {
        e.preventDefault();
        setHelpOpen(root, false);
        return;
      }
      if (welcomeOpen) {
        e.preventDefault();
        dismissWelcomeAndPlay(root);
        return;
      }
      const themeDropdown = root.querySelector('#theme-dropdown');
      if (themeDropdown && themeDropdown.open) {
        e.preventDefault();
        themeDropdown.open = false;
        return;
      }
      if (audioDrawer && !audioDrawer.hidden) {
        e.preventDefault();
        audioDrawer.hidden = true;
        if (audioDrawerBtn) {
          audioDrawerBtn.classList.remove('active');
          audioDrawerBtn.setAttribute('aria-expanded', 'false');
        }
        return;
      }
      if (configOpen) {
        e.preventDefault();
        setConfigOpen(root, false);
        return;
      }
      // Otherwise toggle Pause in active gameplay (disabled in multiplayer).
      if (isMultiplayerActive()) return;
      e.preventDefault();
      if (activeMode === 'collapse') {
        togglePauseCollapse();
      } else {
        togglePausePlay();
      }
      return;
    }

    if (isTyping) return;

    if (e.key === '?' || e.key === 'F1') {
      e.preventDefault();
      setHelpOpen(root, !helpOpen);
      return;
    }

    if (welcomeOpen && !helpOpen && (e.key === 'Enter' || e.key === ' ')) {
      if (!active || active === document.body || active.id === 'btn-welcome-play') {
        e.preventDefault();
        dismissWelcomeAndPlay(root);
      }
      return;
    }

    if (helpOpen || welcomeOpen || configOpen) return;

    if (e.key === 'p' || e.key === 'P') {
      if (isMultiplayerActive()) return;
      e.preventDefault();
      if (activeMode === 'collapse') {
        togglePauseCollapse();
      } else {
        togglePausePlay();
      }
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      if (audio) {
        const muted = audio.toggleMute();
        syncMuteButton(muted);
      }
    }
  });

  // Auto-pause live timer when switching tabs or backgrounding the window (single-player only).
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (welcomeOpen || configOpen || isMultiplayerActive()) return;
    if (activeMode === 'collapse') {
      if (!isCollapsePaused()) togglePauseCollapse();
    } else {
      if (!isPlayPaused() && !isPlayFinished()) togglePausePlay();
    }
  });

  // Configuration menu controls.
  const configBtn = root.querySelector('#btn-config');
  if (configBtn) {
    configBtn.addEventListener('click', () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      setConfigOpen(root, !configOpen);
    });
  }
  const configCloseBtn = root.querySelector('#btn-config-close');
  if (configCloseBtn) {
    configCloseBtn.addEventListener('click', () => {
      if (audio) audio.sfx.playUiClick();
      setConfigOpen(root, false);
    });
  }
  const applyPlayBtn = root.querySelector('#btn-apply-play');
  if (applyPlayBtn) {
    applyPlayBtn.addEventListener('click', () => {
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      startGame(root, { push: true });
    });
  }
  const regenBtn = root.querySelector('#btn-regen');
  if (regenBtn) {
    regenBtn.addEventListener('click', () => {
      stopPlay();
      stopCollapse();
      ensureSeed(root, { forceNew: false });
      generateCurrentPuzzle(root, { renderPreview: true });
      persistConfigToUrl(root);
      configDirty = true;
    });
  }

  // Share link button.
  const shareBtn = root.querySelector('#btn-share');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      persistConfigToUrl(root);
      const url = window.location.href;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
        } else {
          const ta = document.createElement('textarea');
          ta.value = url;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        const orig = shareBtn.textContent;
        shareBtn.textContent = 'Copied!';
        setTimeout(() => {
          shareBtn.textContent = orig;
        }, 1500);
      } catch {
        // Fallback: select/prompt
        window.prompt('Copy this game link:', url);
      }
    });
  }

  // Play-mode controls.
  const pNew = root.querySelector('#btn-play-new');
  if (pNew) {
    pNew.addEventListener('click', () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      startGame(root, { push: true, forceNewSeed: true });
    });
  }
  const pPause = root.querySelector('#btn-play-pause');
  if (pPause) {
    pPause.addEventListener('click', () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      const paused = togglePausePlay();
      pPause.textContent = paused ? 'Resume' : 'Pause';
    });
  }

  // Collapse-mode controls.
  const cNew = root.querySelector('#btn-collapse-new');
  if (cNew) {
    cNew.addEventListener('click', () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      startGame(root, { push: true, forceNewSeed: true });
    });
  }
  const cPause = root.querySelector('#btn-collapse-pause');
  if (cPause) {
    cPause.addEventListener('click', () => {
      if (isMultiplayerActive()) return;
      unlockAudioOnGesture();
      const paused = togglePauseCollapse();
      cPause.textContent = paused ? 'Resume' : 'Pause';
    });
  }

  const pngBtn = root.querySelector('#btn-png');
  if (pngBtn) {
    pngBtn.addEventListener('click', () => {
      if (lastGrid) {
        const cfg = readConfig(root);
        downloadDataURL(
          gridToPNG(lastGrid, 32, {
            fontScale: cfg.fontScale,
            fontFamily: cfg.fontFamily,
          }),
          'wordsearch.png'
        );
      }
    });
  }

  const txtBtn = root.querySelector('#btn-txt');
  if (txtBtn) {
    txtBtn.addEventListener('click', () => {
      if (!lastGrid) return;
      const blob = new Blob([gridToText(lastGrid)], { type: 'text/plain' });
      downloadDataURL(URL.createObjectURL(blob), 'wordsearch.txt');
    });
  }

  // Browser Back/Forward navigation between game configurations.
  window.addEventListener('popstate', () => {
    syncFromUrl(root, { isInitial: false });
  });

  // Re-fit the grid when the viewport changes size (debounced) without wiping game state.
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!lastGrid) return;
      const cfg = readConfig(root);
      const container = root.querySelector('#grid');
      if (
        !resizeGrid(container, lastGrid, { fontScale: cfg.fontScale, fontFamily: cfg.fontFamily })
      ) {
        renderGrid(container, lastGrid, {
          debug: cfg.debug,
          lattice: cfg.lattice,
          fontScale: cfg.fontScale,
          fontFamily: cfg.fontFamily,
        });
      }
    }, 150);
  });

  // Load initial state from URL (or defaults) and show Welcome Overlay (unless bypassed).
  await syncFromUrl(root, { isInitial: true });
  appInitialized = true;

  // Register online multiplayer adapter (zero network activity unless ?room= or user opens panel).
  initMultiplayer(root, {
    getShareableSettings: (docRoot, mpMode) => {
      const val = (id, def) => {
        const el = docRoot.querySelector(`#${id}`);
        return el ? el.value : def;
      };
      const chk = (id, def = false) => {
        const el = docRoot.querySelector(`#${id}`);
        return el ? Boolean(el.checked) : def;
      };
      const orderRaw = parseInt(val('cfg-order', '3'), 10);
      return {
        difficulty: val('cfg-difficulty', DEFAULT_DIFFICULTY) || DEFAULT_DIFFICULTY,
        mode: mpMode === 'collapse_race' ? 'collapse' : 'play',
        lang: val('cfg-language', 'words') === 'math' ? 'math' : 'words',
        classic: chk('cfg-classic', false),
        preset: val('cfg-preset', DEFAULT_PRESET) || DEFAULT_PRESET,
        w: parseInt(val('cfg-width', '15'), 10) || 15,
        h: parseInt(val('cfg-height', '15'), 10) || 15,
        order: Number.isFinite(orderRaw) ? orderRaw : 3,
        lattice: val('cfg-lattice', 'square') || 'square',
        combiner: val('cfg-combiner', 'vote') || 'vote',
        sampling: val('cfg-sampling', 'weighted') || 'weighted',
        wordcount: parseInt(val('cfg-wordcount', '0'), 10) || 0,
        maxadj: parseInt(val('cfg-max-adjacency', '1'), 10) || 1,
        nobackwards: chk('cfg-no-backwards', true),
        noavoidwords: chk('cfg-no-avoid-words', false),
        wordlisturl: val('cfg-wordlist-url', 'wordlist.txt') || 'wordlist.txt',
        durationMs: 180000,
      };
    },

    startMultiplayerRound: async (docRoot, opts) => {
      const s = opts.settings || {};
      const mpMode = opts.mpMode === 'collapse_race' ? 'collapse_race' : 'communal';
      const targetMode = mpMode === 'collapse_race' ? 'collapse' : 'play';

      setWelcomeOpen(docRoot, false);
      configOpen = false;
      configDirty = false;

      const setVal = (id, v) => {
        const el = docRoot.querySelector(`#${id}`);
        if (el && v !== null && v !== undefined) el.value = String(v);
      };
      const setChk = (id, v) => {
        const el = docRoot.querySelector(`#${id}`);
        if (el && v !== null && v !== undefined) el.checked = Boolean(v);
      };

      const mpPresetRng = makeRng(`preset:${String(opts.seed || '1')}`);
      const chosenPreset =
        s.preset || pickRandomPreset({ language: s.lang || null, rng: mpPresetRng });
      setVal('cfg-language', s.lang || getPresetLanguage(chosenPreset));
      setVal('cfg-preset', chosenPreset);
      await applyPreset(docRoot, chosenPreset);

      if (s.difficulty !== undefined && s.difficulty !== null) {
        applyDifficultyToControls(docRoot, s.difficulty);
      }
      setVal('cfg-mode', targetMode);
      setChk('cfg-classic', Boolean(s.classic));
      if (s.w !== undefined && s.w !== null) setVal('cfg-width', s.w);
      if (s.h !== undefined && s.h !== null) setVal('cfg-height', s.h);
      if (s.order !== undefined && s.order !== null) setVal('cfg-order', s.order);
      if (s.lattice !== undefined && s.lattice !== null) setVal('cfg-lattice', s.lattice);
      if (s.combiner !== undefined && s.combiner !== null) setVal('cfg-combiner', s.combiner);
      if (s.sampling !== undefined && s.sampling !== null) setVal('cfg-sampling', s.sampling);
      if (s.wordcount !== undefined && s.wordcount !== null) setVal('cfg-wordcount', s.wordcount);
      if (s.maxadj !== undefined && s.maxadj !== null) setVal('cfg-max-adjacency', s.maxadj);
      if (s.nobackwards !== undefined && s.nobackwards !== null)
        setChk('cfg-no-backwards', s.nobackwards);
      if (s.noavoidwords !== undefined && s.noavoidwords !== null)
        setChk('cfg-no-avoid-words', s.noavoidwords);
      if (s.wordlisturl !== undefined && s.wordlisturl !== null)
        setVal('cfg-wordlist-url', s.wordlisturl);
      setVal('cfg-seed', String(opts.seed || '1'));

      const wlUrl = (s.wordlisturl && String(s.wordlisturl).trim()) || 'wordlist.txt';
      await loadExternalWordList(wlUrl);

      stopPlay();
      stopCollapse();

      const cfg = generateCurrentPuzzle(docRoot, { renderPreview: false });
      if (!cfg) return;

      activeMode = targetMode;
      updatePanelsVisibility(docRoot);
      updateClassicUi(docRoot);

      if (activeMode === 'collapse') {
        initCollapse(docRoot, lastGrid, {
          ...cfg,
          model: lastModel,
          reverseModel: lastReverseModel,
          audio,
          startPaused: false,
          multiplayer: {
            active: true,
            durationMs: opts.durationMs,
            roundEndsAt: opts.roundEndsAt,
            onClear: opts.onCollapseClear,
            onFinish: opts.onCollapseFinish,
          },
        });
      } else {
        initPlay(docRoot, lastGrid, lastPlacement, {
          ...cfg,
          audio,
          startPaused: false,
          multiplayer: {
            active: true,
            onLocalClaim: opts.onLocalClaim,
            onAllFound: opts.onAllFound,
          },
        });
      }

      if (audio) {
        audio.setTelemetry({
          mode: activeMode,
          configOpen: false,
          paused: false,
          progress: 0,
          streak: 0,
          cascadeBoost: 0,
        });
      }
    },

    setMultiplayerUiLocked: (docRoot, locked) => {
      const ids = [
        'btn-play-pause',
        'btn-collapse-pause',
        'btn-play-new',
        'btn-collapse-new',
        'btn-config',
        'btn-toggle-classic',
        'btn-toggle-math',
        'cfg-difficulty',
        'welcome-difficulty',
      ];
      for (const id of ids) {
        const el = docRoot.querySelector(`#${id}`);
        if (!el) continue;
        el.disabled = Boolean(locked);
        if (locked) {
          if (!el.dataset.origTitle) el.dataset.origTitle = el.title || '';
          el.title = 'Leave multiplayer room to use this control';
        } else if (el.dataset.origTitle !== undefined) {
          el.title = el.dataset.origTitle;
        }
      }
    },

    onLeaveMultiplayer: (docRoot) => {
      startGame(docRoot, { push: false, forceNewSeed: true });
    },
  });
}
