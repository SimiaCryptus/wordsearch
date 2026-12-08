// Bootstrap: wire up controls, generate puzzle, render, play/collapse modes,
// Game Configuration menu, and navigable/linkable URL state.

import { generatePuzzle } from '../generator.js';
import { renderGrid, gridToPNG, gridToText } from './render.js';
import { readConfig, wireFileUpload, wireConfigPersistence } from './controls.js';
import { loadExternalWordList } from '../grid/wordlist.js';
import { initPlay, stopPlay, togglePausePlay } from './playMode.js';
import { initCollapse, stopCollapse, togglePauseCollapse } from './collapseMode.js';
import { AudioManager } from '../audio/audioManager.js';
import { initThemePicker } from './themePicker.js';
import {
  populatePresetSelect,
  applyPreset,
  DEFAULT_PRESET,
  presetReferenceUrl,
  presetWordsUrl,
} from './presets.js';
import { loadReferenceFromUrl, loadWordsFromUrl } from './remoteText.js';
import { wireSidebarResize } from './sidebarResize.js';
import {
  applyConfigFromUrl,
  hasUrlConfig,
  persistConfigToUrl,
  getModeFromUrl,
} from './urlState.js';

let lastGrid = null;
let lastPlacement = null;
let lastModel = null;
let lastReverseModel = null;
let activeMode = 'play';
let configOpen = false;
let configDirty = false;
let audio = null;
let audioTick = null;

const FONT_ONLY_IDS = new Set(['cfg-fontscale', 'cfg-fontfamily']);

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
      const failed = placement.failed.length
        ? ` (couldn't place: ${placement.failed.join(', ')})`
        : '';
      status.textContent = `Placed ${placement.placed.length} word(s)${failed}.`;
    }
    return cfg;
  } catch (err) {
    if (status) status.textContent = `Error: ${err.message}`;
    // eslint-disable-next-line no-console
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

function startGame(root, { push = false, forceNewSeed = false } = {}) {
  stopPlay();
  stopCollapse();
  ensureSeed(root, { forceNew: forceNewSeed });

  const cfg = generateCurrentPuzzle(root, { renderPreview: false });
  if (!cfg) return;

  activeMode = cfg.mode === 'collapse' ? 'collapse' : 'play';
  configOpen = false;
  configDirty = false;
  updatePanelsVisibility(root);
  persistConfigToUrl(root, { push });

  if (activeMode === 'collapse') {
    initCollapse(root, lastGrid, {
      ...cfg,
      model: lastModel,
      reverseModel: lastReverseModel,
      audio,
    });
  } else {
    initPlay(root, lastGrid, lastPlacement, { ...cfg, audio });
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

async function syncFromUrl(root) {
  const urlParams = new URLSearchParams(window.location.search);
  const presetEl = root.querySelector('#cfg-preset');
  const chosenPreset =
    (urlParams.has('preset') && urlParams.get('preset')) || DEFAULT_PRESET;

  if (presetEl) {
    presetEl.value = chosenPreset;
    await applyPreset(root, presetEl.value || DEFAULT_PRESET);
  }

  // Apply URL overrides on top of preset defaults.
  if (hasUrlConfig(urlParams)) {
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

  startGame(root, { push: false });
}

export async function initApp(root = document) {
  wireFileUpload(root);
  wireSidebarResize(root);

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
    window.__game = { audio };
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
      await applyPreset(root, presetEl.value);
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

  // Configuration menu controls.
  const configBtn = root.querySelector('#btn-config');
  if (configBtn) {
    configBtn.addEventListener('click', () => {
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
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      startGame(root, { push: true, forceNewSeed: true });
    });
  }
  const pPause = root.querySelector('#btn-play-pause');
  if (pPause) {
    pPause.addEventListener('click', () => {
      unlockAudioOnGesture();
      const paused = togglePausePlay();
      pPause.textContent = paused ? 'Resume' : 'Pause';
    });
  }

  // Collapse-mode controls.
  const cNew = root.querySelector('#btn-collapse-new');
  if (cNew) {
    cNew.addEventListener('click', () => {
      unlockAudioOnGesture();
      if (audio) audio.sfx.playUiClick();
      startGame(root, { push: true, forceNewSeed: true });
    });
  }
  const cPause = root.querySelector('#btn-collapse-pause');
  if (cPause) {
    cPause.addEventListener('click', () => {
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
    syncFromUrl(root);
  });

  // Re-fit the grid when the viewport changes size (debounced).
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!lastGrid) return;
      const cfg = readConfig(root);
      if (configOpen && configDirty) {
        renderGrid(root.querySelector('#grid'), lastGrid, {
          debug: cfg.debug,
          lattice: cfg.lattice,
          fontScale: cfg.fontScale,
          fontFamily: cfg.fontFamily,
        });
      } else if (activeMode === 'play' && lastPlacement) {
        initPlay(root, lastGrid, lastPlacement, { ...cfg, audio });
      } else if (activeMode === 'collapse') {
        initCollapse(root, lastGrid, {
          ...cfg,
          model: lastModel,
          reverseModel: lastReverseModel,
          audio,
        });
      }
    }, 150);
  });

  // Load initial state from URL (or defaults) and immediately start playing!
  await syncFromUrl(root);
}
