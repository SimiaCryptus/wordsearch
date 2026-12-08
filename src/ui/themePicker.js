import { themes, defaultTheme, applyTheme, getTheme } from '../../themes.js';
import { createThemeSync } from '../color/themeSync.js';

function syncThemeColorMeta(themeId) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const t = getTheme(themeId) || getTheme(defaultTheme);
  if (t && t.swatches && t.swatches.brand) {
    meta.setAttribute('content', t.swatches.brand);
  }
}

/**
 * Initialize the extensible ThemeCAD swatch theme picker from `themes.js`,
 * synchronized with Cognotik's site-wide `cognotik:theme` storage and
 * `cognotik:themechange` event bus (standalone-safe).
 */
export function initThemePicker({ dropdownEl, listEl, onSelect } = {}) {
  const updateActiveOption = (themeId) => {
    if (!listEl) return;
    for (const el of listEl.querySelectorAll('.theme-option')) {
      el.classList.toggle('active', el.dataset.themeId === themeId);
    }
  };

  const sync = createThemeSync({
    gameId: 'wordsearch',
    themes,
    legacyStorageKeys: ['wordsearch-theme'],
    onApply: (themeId, { source }) => {
      applyTheme(themeId);
      syncThemeColorMeta(themeId);
      updateActiveOption(themeId);
      if (source === 'game') {
        onSelect?.(themeId);
      }
    },
  });

  const activeId = sync.getTheme();

  if (!listEl) return activeId;

  listEl.innerHTML = '';
  for (const t of themes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-option';
    btn.dataset.themeId = t.id;
    if (t.id === activeId) btn.classList.add('active');

    const chips = document.createElement('span');
    chips.className = 'theme-chips';
    for (const key of ['canvas', 'brand', 'accent']) {
      const dot = document.createElement('i');
      dot.style.background = t.swatches[key];
      chips.append(dot);
    }

    const label = document.createElement('span');
    label.textContent = t.label;
    btn.append(chips, label);

    btn.addEventListener('click', () => {
      sync.select(t.id);
      if (dropdownEl) dropdownEl.open = false;
    });

    listEl.append(btn);
  }

  // Close dropdown when clicking outside
  if (dropdownEl) {
    document.addEventListener('click', (e) => {
      if (dropdownEl.open && !dropdownEl.contains(e.target)) {
        dropdownEl.open = false;
      }
    });
  }

  return activeId;
}
