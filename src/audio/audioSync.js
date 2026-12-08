/**
 * Standalone-safe Cognotik Site-Wide Audio Sync helper.
 * Copy into `games/<game>/src/audio/audioSync.js` (zero external dependencies).
 *
 * Bridges any game's Web Audio / Tartlet audio engine with the site-wide
 * `cognotik:audio` localStorage key, `cognotik:audiochange` event bus, and
 * `<cognotik-game-bar>` without breaking standalone/offline hosting.
 */

const AUDIO_STORAGE_KEY = 'cognotik:audio';

const DEFAULT_PREFS = Object.freeze({
  muted: false,
  musicMuted: false,
  sfxMuted: false,
  volume: 1,
});

function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1, Math.max(0, Math.round(n * 100) / 100));
}

function normalize(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  return {
    muted: Boolean(raw.muted),
    musicMuted: Boolean(raw.musicMuted),
    sfxMuted: Boolean(raw.sfxMuted),
    volume: raw.volume === undefined ? 1 : clampVolume(raw.volume),
  };
}

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

function readStored() {
  const raw = safeGet(AUDIO_STORAGE_KEY);
  if (!raw) return null;
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Create an audio preferences synchronizer for a game.
 *
 * @param {object} options
 * @param {(prefs: {muted: boolean, musicMuted: boolean, sfxMuted: boolean, volume: number}, meta: {source: string}) => void} options.onApply
 * @param {string[]} [options.legacyStorageKeys] - Optional old private localStorage keys to migrate once
 */
export function createAudioSync({ onApply, legacyStorageKeys = [] } = {}) {
  function migrateLegacy() {
    if (safeGet(AUDIO_STORAGE_KEY)) return;
    for (const oldKey of legacyStorageKeys) {
      const raw = safeGet(oldKey);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const migrated = normalize({
            muted: parsed.muted ?? parsed.mute ?? false,
            musicMuted: parsed.musicMuted ?? false,
            sfxMuted: parsed.sfxMuted ?? false,
            volume: parsed.volume ?? 1,
          });
          safeSet(AUDIO_STORAGE_KEY, JSON.stringify(migrated));
          safeRemove(oldKey);
          break;
        }
      } catch {
        if (raw === '1' || raw === 'true') {
          safeSet(AUDIO_STORAGE_KEY, JSON.stringify({ ...DEFAULT_PREFS, muted: true }));
          safeRemove(oldKey);
          break;
        }
      }
    }
  }

  function readInitial() {
    const base = readStored() || { ...DEFAULT_PREFS };
    try {
      const params = new URLSearchParams(window.location.search);
      const muteParam = params.get('mute');
      const soundParam = params.get('sound');
      if (
        muteParam === '1' ||
        muteParam === 'true' ||
        soundParam === '0' ||
        soundParam === 'false'
      ) {
        return { ...base, muted: true };
      }
      if (
        muteParam === '0' ||
        muteParam === 'false' ||
        soundParam === '1' ||
        soundParam === 'true'
      ) {
        return { ...base, muted: false };
      }
    } catch {
      /* ignore */
    }
    return base;
  }

  migrateLegacy();
  let current = readInitial();

  function apply(nextPrefs, { persist = false, source = 'game', emit = true } = {}) {
    current = normalize(nextPrefs);
    document.documentElement.dataset.cognotikMuted = current.muted ? '1' : '0';

    if (persist) {
      safeSet(AUDIO_STORAGE_KEY, JSON.stringify(current));
    }

    if (typeof onApply === 'function') {
      onApply({ ...current }, { source });
    }

    if (emit) {
      document.dispatchEvent(
        new CustomEvent('cognotik:audiochange', {
          detail: { ...current, source },
        })
      );
      document.dispatchEvent(
        new CustomEvent('cognotik:settingschange', {
          detail: { section: 'audio', value: { ...current }, source },
        })
      );
    }

    return { ...current };
  }

  const onAudioEvent = (ev) => {
    const detail = ev && ev.detail;
    if (!detail || detail.source === 'game') return;
    apply(detail, { persist: false, source: detail.source || 'bar', emit: false });
  };
  document.addEventListener('cognotik:audiochange', onAudioEvent);

  const onStorage = (ev) => {
    if (ev.key !== AUDIO_STORAGE_KEY) return;
    const next = readStored() || { ...DEFAULT_PREFS };
    apply(next, { persist: false, source: 'storage', emit: false });
  };
  window.addEventListener('storage', onStorage);

  apply(current, { persist: false, source: 'boot', emit: false });

  return {
    get: () => ({ ...current }),
    isMuted: () => Boolean(current.muted),
    isMusicMuted: () => Boolean(current.muted || current.musicMuted),
    isSfxMuted: () => Boolean(current.muted || current.sfxMuted),
    getVolume: () => current.volume,
    set: (patch) =>
      apply({ ...current, ...(patch || {}) }, { persist: true, source: 'game', emit: true }),
    toggleMute: () =>
      apply({ ...current, muted: !current.muted }, { persist: true, source: 'game', emit: true }),
    destroy: () => {
      document.removeEventListener('cognotik:audiochange', onAudioEvent);
      window.removeEventListener('storage', onStorage);
    },
  };
}
