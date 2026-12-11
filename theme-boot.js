(() => {
  try {
    const supported = new Set([
      'mainMenu',
      'newGame',
      'hardcoreMode',
      'synthwave',
      'hydroZone',
      'jungleBiome',
      'questLog',
      'powerUp',
    ]);
    const aliases = {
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
      amberCrt: 'synthwave',
      rosewood: 'synthwave',
      crimsonForge: 'synthwave',
      solstice: 'synthwave',
      sakura: 'questLog',
      saveRoom: 'hydroZone',
      voidRunner: 'mainMenu',
      finalBoss: 'synthwave',
      lavaLevel: 'synthwave',
      rainbowRoad: 'questLog',
    };
    const lightSet = new Set([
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

    const urlTheme = new URLSearchParams(window.location.search).get('theme');
    const override = localStorage.getItem('cognotik:theme:game:wordsearch');
    const siteChoice = localStorage.getItem('cognotik:theme');
    const legacyChoice = !siteChoice ? localStorage.getItem('wordsearch-theme') : null;
    const choice =
      urlTheme ||
      (override && supported.has(override) ? override : null) ||
      siteChoice ||
      legacyChoice ||
      'auto';

    const dark = !window.matchMedia || matchMedia('(prefers-color-scheme: dark)').matches;
    let resolved = choice === 'auto' ? (dark ? 'mainMenu' : 'newGame') : choice;
    if (!supported.has(resolved)) {
      resolved = aliases[resolved] || (lightSet.has(resolved) ? 'newGame' : 'mainMenu');
    }

    const scheme = lightSet.has(resolved) ? 'light' : 'dark';
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.dataset.themeChoice = choice;
    root.dataset.themeScheme = scheme;
    root.style.colorScheme = scheme;
  } catch (_) {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'mainMenu');
    root.dataset.themeScheme = 'dark';
    root.style.colorScheme = 'dark';
  }
})();
