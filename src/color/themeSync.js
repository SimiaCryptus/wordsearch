/**
 * Standalone-safe Cognotik Theme Sync helper.
 * Copy into `games/<game>/src/color/themeSync.js` (zero external dependencies).
 *
 * Bridges a game's ThemeCAD manifest (`themes.js`) with the site-wide
 * `cognotik:theme` storage key, `cognotik:themechange` event bus, and
 * `<cognotik-game-bar>` without breaking standalone/offline hosting.
 */

const SITE_STORAGE_KEY = 'cognotik:theme';

const CANONICAL_IDS = new Set([
  'mainMenu',
  'newGame',
  'hardcoreMode',
  'synthwave',
  'hydroZone',
  'jungleBiome',
  'questLog',
  'powerUp',
  'saveRoom',
  'voidRunner',
  'finalBoss',
  'lavaLevel',
  'rainbowRoad',
]);

const ALIASES = {
  dark: 'mainMenu',
  slate: 'mainMenu',
  midnight: 'mainMenu',
  cosmic: 'mainMenu',
  light: 'newGame',
  paper: 'newGame',
  ivory: 'newGame',
  classic: 'newGame',
  highContrast: 'hardcoreMode',
  contrast: 'hardcoreMode',
  blueprint: 'hydroZone',
  aegean: 'hydroZone',
  nile: 'hydroZone',
  forest: 'jungleBiome',
  emeraldCavern: 'jungleBiome',
  amazonia: 'jungleBiome',
  terracotta: 'questLog',
  ochrePaper: 'questLog',
  matcha: 'powerUp',
  solarpunk: 'powerUp',
  neon: 'synthwave',
  vaporwave: 'synthwave',
  amberCrt: 'lavaLevel',
  rosewood: 'finalBoss',
  crimsonForge: 'lavaLevel',
  solstice: 'lavaLevel',
  sakura: 'rainbowRoad',
  saveRoom: 'hydroZone',
  voidRunner: 'mainMenu',
  finalBoss: 'synthwave',
  lavaLevel: 'synthwave',
  rainbowRoad: 'questLog',
};

const LIGHT_IDS = new Set([
  'newGame',
  'questLog',
  'powerUp',
  'rainbowRoad',
  'light',
  'paper',
  'ivory',
  'classic',
  'terracotta',
  'ochrePaper',
  'matcha',
  'solarpunk',
  'sakura',
]);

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

/**
 * Create a theme synchronizer for a game.
 *
 * @param {object} options
 * @param {string} options.gameId - Unique game id (e.g. 'wordsearch')
 * @param {Array<{id: string, colorScheme?: string}>} options.themes - ThemeCAD themes array
 * @param {(themeId: string, meta: {choice: string, scheme: string, source: string}) => void} options.onApply
 * @param {string[]} [options.legacyStorageKeys] - Old private localStorage keys to migrate once
 */
export function createThemeSync({ gameId, themes, onApply, legacyStorageKeys = [] }) {
  const byId = new Map(themes.map((t) => [t.id, t]));
  const overrideKey = `cognotik:theme:game:${gameId}`;
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  const defaultDark =
    byId.get('mainMenu')?.id ||
    themes.find((t) => (t.colorScheme || 'dark') === 'dark')?.id ||
    themes[0]?.id;
  const defaultLight =
    byId.get('newGame')?.id || themes.find((t) => t.colorScheme === 'light')?.id || defaultDark;

  function prefersDark() {
    return darkQuery ? darkQuery.matches : true;
  }

  function isLight(id) {
    const entry = byId.get(id);
    if (entry && entry.colorScheme) return entry.colorScheme === 'light';
    return LIGHT_IDS.has(id);
  }

  /** Resolve any choice ('auto', canonical ID, or legacy alias) to a supported local theme ID. */
  function resolveLocalTheme(choice) {
    let candidate = choice;
    if (!candidate || candidate === 'auto') {
      candidate = prefersDark() ? 'mainMenu' : 'newGame';
    }
    if (byId.has(candidate)) return candidate;

    // Follow alias chain (up to 3 hops to guard against cycles).
    let hop = candidate;
    for (let i = 0; i < 3; i++) {
      const next = ALIASES[hop];
      if (!next) break;
      if (byId.has(next)) return next;
      hop = next;
    }

    // Never flip polarity unexpectedly.
    return isLight(candidate) ? defaultLight : defaultDark;
  }

  /** One-time migration from legacy private game keys when cognotik:theme is absent. */
  function migrateLegacy() {
    if (safeGet(SITE_STORAGE_KEY)) return;
    for (const oldKey of legacyStorageKeys) {
      const oldVal = safeGet(oldKey);
      if (!oldVal) continue;
      const mapped = CANONICAL_IDS.has(oldVal) ? oldVal : ALIASES[oldVal];
      if (mapped && CANONICAL_IDS.has(mapped)) {
        safeSet(SITE_STORAGE_KEY, mapped);
      } else if (byId.has(oldVal)) {
        safeSet(overrideKey, oldVal);
      }
      safeRemove(oldKey);
      break;
    }
  }

  function readInitialChoice() {
    // Support cross-origin ?theme=<id> handoff (e.g. external subdomains).
    const urlTheme = new URLSearchParams(window.location.search).get('theme');
    if (urlTheme) return urlTheme;
    const override = safeGet(overrideKey);
    if (override && byId.has(override)) return override;
    return safeGet(SITE_STORAGE_KEY) || 'auto';
  }

  let currentChoice = 'auto';
  let currentTheme = defaultDark;

  function apply(choice, { persist = false, source = 'game', emit = true } = {}) {
    currentChoice = choice || 'auto';
    currentTheme = resolveLocalTheme(currentChoice);
    const scheme = isLight(currentTheme) ? 'light' : 'dark';

    const root = document.documentElement;
    root.setAttribute('data-theme', currentTheme);
    root.dataset.themeChoice = currentChoice;
    root.dataset.themeScheme = scheme;

    if (persist) {
      if (currentChoice === 'auto' || CANONICAL_IDS.has(currentChoice)) {
        safeSet(SITE_STORAGE_KEY, currentChoice);
        safeRemove(overrideKey);
      } else {
        // Tier C game-specific signature theme: keep as per-game override.
        safeSet(overrideKey, currentChoice);
      }
    }

    onApply(currentTheme, { choice: currentChoice, scheme, source });

    if (emit) {
      document.dispatchEvent(
        new CustomEvent('cognotik:themechange', {
          detail: { choice: currentChoice, theme: currentTheme, scheme, source },
        })
      );
    }
    return currentTheme;
  }

  // Listen for changes from <cognotik-game-bar> or other same-document controllers.
  const onThemeEvent = (ev) => {
    const detail = ev.detail || {};
    if (detail.source === 'game') return;
    const nextChoice = detail.choice || detail.theme || 'auto';
    if (nextChoice === 'auto' || CANONICAL_IDS.has(nextChoice)) {
      safeRemove(overrideKey);
    }
    apply(nextChoice, { persist: false, source: detail.source || 'bar', emit: false });
  };
  document.addEventListener('cognotik:themechange', onThemeEvent);

  // Sync across browser tabs.
  const onStorage = (ev) => {
    if (ev.key === SITE_STORAGE_KEY && ev.newValue) {
      safeRemove(overrideKey);
      apply(ev.newValue, { persist: false, source: 'storage', emit: false });
    }
  };
  window.addEventListener('storage', onStorage);

  // React to OS color-scheme switches when set to 'auto'.
  const onSchemeChange = () => {
    if (currentChoice === 'auto') {
      apply('auto', { persist: false, source: 'system', emit: true });
    }
  };
  if (darkQuery) {
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSchemeChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSchemeChange);
  }

  migrateLegacy();
  apply(readInitialChoice(), { persist: false, source: 'boot', emit: false });

  return {
    select: (id) => apply(id, { persist: true, source: 'game', emit: true }),
    getChoice: () => currentChoice,
    getTheme: () => currentTheme,
    destroy: () => {
      document.removeEventListener('cognotik:themechange', onThemeEvent);
      window.removeEventListener('storage', onStorage);
      if (darkQuery) {
        if (darkQuery.removeEventListener) darkQuery.removeEventListener('change', onSchemeChange);
        else if (darkQuery.removeListener) darkQuery.removeListener(onSchemeChange);
      }
    },
  };
}
