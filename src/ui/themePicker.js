import { themes, defaultTheme, applyTheme, getTheme } from '../../themes.js';

const STORAGE_KEY = 'wordsearch-theme';

function syncThemeColorMeta(themeId) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const t = getTheme(themeId) || getTheme(defaultTheme);
  if (t && t.swatches && t.swatches.brand) {
    meta.setAttribute('content', t.swatches.brand);
  }
}

/**
 * Initialize the extensible ThemeCAD swatch theme picker from `themes.js`.
 * Adding a new theme to `theme.themecad.js` and running `npm run solve:theme`
 * automatically surfaces it in this picker with zero JS edits.
 */
export function initThemePicker({ dropdownEl, listEl, onSelect } = {}) {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    saved = null;
  }
  const activeId = themes.some((t) => t.id === saved) ? saved : defaultTheme;
  applyTheme(activeId);
  syncThemeColorMeta(activeId);
  onSelect?.(activeId);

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
      try {
        localStorage.setItem(STORAGE_KEY, t.id);
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      applyTheme(t.id);
      syncThemeColorMeta(t.id);
      onSelect?.(t.id);
      for (const el of listEl.querySelectorAll('.theme-option')) {
        el.classList.toggle('active', el.dataset.themeId === t.id);
      }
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
