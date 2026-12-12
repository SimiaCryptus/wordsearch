/**
 * Standalone-safe Cognotik Site-Wide Difficulty Sync helper.
 * Copy into `games/<game>/src/difficultySync.js` (zero external dependencies).
 *
 * Bridges any game's difficulty presets/parameters with the site-wide
 * `cognotik:difficulty` localStorage key, `cognotik:difficultychange` event bus,
 * `?difficulty=` URL overrides, and `<cognotik-game-bar>` without breaking
 * standalone/offline hosting.
 */

export const DIFFICULTY_STORAGE_KEY = 'cognotik:difficulty';
export const DEFAULT_DIFFICULTY = 'grade-10';

export const DIFFICULTY_LEVELS = Object.freeze([
  Object.freeze({
    id: 'grade-3',
    label: 'Grade 3',
    shortLabel: 'G3',
    rank: 3,
    index: 0,
    grade: 3,
    tier: 'grade',
    norm: 0.0,
    ageRange: '8–9',
    description: 'Elementary foundations',
  }),
  Object.freeze({
    id: 'grade-4',
    label: 'Grade 4',
    shortLabel: 'G4',
    rank: 4,
    index: 1,
    grade: 4,
    tier: 'grade',
    norm: 0.1,
    ageRange: '9–10',
    description: 'Upper elementary',
  }),
  Object.freeze({
    id: 'grade-5',
    label: 'Grade 5',
    shortLabel: 'G5',
    rank: 5,
    index: 2,
    grade: 5,
    tier: 'grade',
    norm: 0.2,
    ageRange: '10–11',
    description: 'Late elementary',
  }),
  Object.freeze({
    id: 'grade-6',
    label: 'Grade 6',
    shortLabel: 'G6',
    rank: 6,
    index: 3,
    grade: 6,
    tier: 'grade',
    norm: 0.3,
    ageRange: '11–12',
    description: 'Early middle school',
  }),
  Object.freeze({
    id: 'grade-7',
    label: 'Grade 7',
    shortLabel: 'G7',
    rank: 7,
    index: 4,
    grade: 7,
    tier: 'grade',
    norm: 0.4,
    ageRange: '12–13',
    description: 'Middle school',
  }),
  Object.freeze({
    id: 'grade-8',
    label: 'Grade 8',
    shortLabel: 'G8',
    rank: 8,
    index: 5,
    grade: 8,
    tier: 'grade',
    norm: 0.5,
    ageRange: '13–14',
    description: 'Pre-high school',
  }),
  Object.freeze({
    id: 'grade-9',
    label: 'Grade 9',
    shortLabel: 'G9',
    rank: 9,
    index: 6,
    grade: 9,
    tier: 'grade',
    norm: 0.6,
    ageRange: '14–15',
    description: 'Early high school',
  }),
  Object.freeze({
    id: 'grade-10',
    label: 'Grade 10 (Normal)',
    shortLabel: 'Normal',
    rank: 10,
    index: 7,
    grade: 10,
    tier: 'grade',
    norm: 0.7,
    ageRange: '15–16',
    description: 'Standard difficulty',
  }),
  Object.freeze({
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    rank: 11,
    index: 8,
    grade: null,
    tier: 'challenge',
    norm: 0.8,
    ageRange: null,
    description: 'Above-grade challenge',
  }),
  Object.freeze({
    id: 'very-hard',
    label: 'Very Hard',
    shortLabel: 'V. Hard',
    rank: 12,
    index: 9,
    grade: null,
    tier: 'challenge',
    norm: 0.9,
    ageRange: null,
    description: 'Expert challenge',
  }),
  Object.freeze({
    id: 'insane',
    label: 'Insane',
    shortLabel: 'Insane',
    rank: 13,
    index: 10,
    grade: null,
    tier: 'challenge',
    norm: 1.0,
    ageRange: null,
    description: 'Maximum intensity',
  }),
]);

const BY_ID = new Map(DIFFICULTY_LEVELS.map((l) => [l.id, l]));
const BY_RANK = new Map(DIFFICULTY_LEVELS.map((l) => [l.rank, l]));

const ALIASES = Object.freeze({
  3: 'grade-3',
  g3: 'grade-3',
  grade3: 'grade-3',
  grade_3: 'grade-3',
  beginner: 'grade-3',
  novice: 'grade-3',
  'very-easy': 'grade-3',
  veryeasy: 'grade-3',
  4: 'grade-4',
  g4: 'grade-4',
  grade4: 'grade-4',
  grade_4: 'grade-4',
  5: 'grade-5',
  g5: 'grade-5',
  grade5: 'grade-5',
  grade_5: 'grade-5',
  6: 'grade-6',
  g6: 'grade-6',
  grade6: 'grade-6',
  grade_6: 'grade-6',
  easy: 'grade-6',
  7: 'grade-7',
  g7: 'grade-7',
  grade7: 'grade-7',
  grade_7: 'grade-7',
  8: 'grade-8',
  g8: 'grade-8',
  grade8: 'grade-8',
  grade_8: 'grade-8',
  casual: 'grade-8',
  9: 'grade-9',
  g9: 'grade-9',
  grade9: 'grade-9',
  grade_9: 'grade-9',
  10: 'grade-10',
  g10: 'grade-10',
  grade10: 'grade-10',
  grade_10: 'grade-10',
  normal: 'grade-10',
  medium: 'grade-10',
  standard: 'grade-10',
  default: 'grade-10',
  11: 'hard',
  challenging: 'hard',
  tough: 'hard',
  12: 'very-hard',
  veryhard: 'very-hard',
  very_hard: 'very-hard',
  'very hard': 'very-hard',
  expert: 'very-hard',
  brutal: 'very-hard',
  13: 'insane',
  extreme: 'insane',
  nightmare: 'insane',
  master: 'insane',
  impossible: 'insane',
});

export function normalizeDifficulty(raw) {
  if (raw && typeof raw === 'object') {
    raw = raw.id ?? raw.level ?? raw.difficulty ?? raw.rank;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const clamped = Math.min(13, Math.max(3, Math.round(raw)));
    return (BY_RANK.get(clamped) || BY_ID.get(DEFAULT_DIFFICULTY)).id;
  }
  if (typeof raw !== 'string') return DEFAULT_DIFFICULTY;
  const key = raw.trim().toLowerCase();
  if (!key) return DEFAULT_DIFFICULTY;
  if (BY_ID.has(key)) return key;
  if (Object.prototype.hasOwnProperty.call(ALIASES, key)) {
    return ALIASES[key];
  }
  return DEFAULT_DIFFICULTY;
}

export function describeDifficulty(raw) {
  return { ...BY_ID.get(normalizeDifficulty(raw)) };
}

/**
 * Piecewise-linear interpolation anchored at Grade 3 (lowVal),
 * Grade 10 / Normal (normalVal), and Insane (insaneVal).
 */
export function interpolateDifficulty(lowVal, normalVal, insaneVal, levelOrId) {
  const info = describeDifficulty(levelOrId);
  if (info.rank <= 10) {
    const t = (info.rank - 3) / 7;
    return lowVal + (normalVal - lowVal) * t;
  }
  const t = (info.rank - 10) / 3;
  return normalVal + (insaneVal - normalVal) * t;
}

/**
 * Pick the exact or nearest defined tier from a sparse map keyed by
 * canonical difficulty IDs (or aliases).
 */
export function pickDifficultyTier(tierMap, levelOrId) {
  if (!tierMap || typeof tierMap !== 'object') return undefined;
  const info = describeDifficulty(levelOrId);
  if (Object.prototype.hasOwnProperty.call(tierMap, info.id)) {
    return tierMap[info.id];
  }
  let bestKey = null;
  let bestDist = Infinity;
  for (const key of Object.keys(tierMap)) {
    const candidate = describeDifficulty(key);
    const dist = Math.abs(candidate.rank - info.rank);
    if (dist < bestDist) {
      bestDist = dist;
      bestKey = key;
    }
  }
  return bestKey !== null ? tierMap[bestKey] : undefined;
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
  const raw = safeGet(DIFFICULTY_STORAGE_KEY);
  if (!raw) return null;
  try {
    if (raw.trim().startsWith('{')) {
      return normalizeDifficulty(JSON.parse(raw));
    }
    return normalizeDifficulty(raw);
  } catch {
    return null;
  }
}

/**
 * Create a difficulty synchronizer for a game.
 *
 * @param {object} [options]
 * @param {(info: object, meta: {source: string}) => void} [options.onApply]
 * @param {string[]} [options.legacyStorageKeys] - Old private localStorage keys to migrate once
 * @param {Record<string, string>} [options.legacyValueMap] - Optional game-specific value->canonical map
 */
export function createDifficultySync({
  onApply,
  legacyStorageKeys = [],
  legacyValueMap = {},
} = {}) {
  function mapValue(raw) {
    if (typeof raw === 'string') {
      const k = raw.trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(legacyValueMap, k)) {
        return normalizeDifficulty(legacyValueMap[k]);
      }
    }
    return normalizeDifficulty(raw);
  }

  function migrateLegacy() {
    if (safeGet(DIFFICULTY_STORAGE_KEY)) return;
    for (const oldKey of legacyStorageKeys) {
      const raw = safeGet(oldKey);
      if (!raw) continue;
      let candidate = raw;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          candidate = parsed.difficulty ?? parsed.level ?? parsed.id ?? raw;
        }
      } catch {
        /* plain string */
      }
      safeSet(DIFFICULTY_STORAGE_KEY, mapValue(candidate));
      safeRemove(oldKey);
      break;
    }
  }

  function readInitial() {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlVal = params.get('difficulty') || params.get('diff');
      if (urlVal) return { id: mapValue(urlVal), source: 'url' };
    } catch {
      /* ignore */
    }
    return { id: readStored() || DEFAULT_DIFFICULTY, source: 'boot' };
  }

  migrateLegacy();
  const initial = readInitial();
  let currentId = initial.id;

  function apply(levelOrId, { persist = false, source = 'game', emit = true } = {}) {
    currentId = mapValue(levelOrId);
    const info = describeDifficulty(currentId);
    document.documentElement.dataset.cognotikDifficulty = info.id;

    if (persist) {
      safeSet(DIFFICULTY_STORAGE_KEY, info.id);
    }

    if (typeof onApply === 'function') {
      onApply(info, { source });
    }

    if (emit) {
      document.dispatchEvent(
        new CustomEvent('cognotik:difficultychange', {
          detail: { ...info, source },
        })
      );
      document.dispatchEvent(
        new CustomEvent('cognotik:settingschange', {
          detail: { section: 'difficulty', value: info, source },
        })
      );
    }

    return info;
  }

  const onDifficultyEvent = (ev) => {
    const detail = ev && ev.detail;
    if (!detail || detail.source === 'game') return;
    apply(detail, { persist: false, source: detail.source || 'bar', emit: false });
  };
  document.addEventListener('cognotik:difficultychange', onDifficultyEvent);

  const onStorage = (ev) => {
    if (ev.key !== DIFFICULTY_STORAGE_KEY) return;
    const next = readStored() || DEFAULT_DIFFICULTY;
    apply(next, { persist: false, source: 'storage', emit: false });
  };
  window.addEventListener('storage', onStorage);

  apply(currentId, { persist: false, source: initial.source, emit: false });

  return {
    LEVELS: DIFFICULTY_LEVELS,
    DEFAULT: DEFAULT_DIFFICULTY,
    get: () => currentId,
    getInfo: () => describeDifficulty(currentId),
    set: (levelOrId) => apply(levelOrId, { persist: true, source: 'game', emit: true }),
    interpolate: (lowVal, normalVal, insaneVal) =>
      interpolateDifficulty(lowVal, normalVal, insaneVal, currentId),
    pickTier: (tierMap) => pickDifficultyTier(tierMap, currentId),
    populateSelect(selectEl) {
      if (!selectEl) return;
      selectEl.innerHTML = '';
      const gradeGroup = document.createElement('optgroup');
      gradeGroup.label = 'US Grade Levels (3–10)';
      const challengeGroup = document.createElement('optgroup');
      challengeGroup.label = 'Challenge Levels';
      for (const lvl of DIFFICULTY_LEVELS) {
        const opt = document.createElement('option');
        opt.value = lvl.id;
        opt.textContent = lvl.label;
        if (lvl.tier === 'grade') gradeGroup.appendChild(opt);
        else challengeGroup.appendChild(opt);
      }
      selectEl.append(gradeGroup, challengeGroup);
      selectEl.value = currentId;
    },
    destroy: () => {
      document.removeEventListener('cognotik:difficultychange', onDifficultyEvent);
      window.removeEventListener('storage', onStorage);
    },
  };
}
