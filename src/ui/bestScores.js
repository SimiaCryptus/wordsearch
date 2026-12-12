// Persistent personal bests isolated by (variant: signature|classic, mode: play|collapse).

const STORAGE_KEY = 'cognotik:wordsearch:bests';

function readStore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function bestBucketKey(
  classicMode,
  mode = 'play',
  language = 'words',
  difficulty = 'grade-10'
) {
  const variant = classicMode ? 'classic' : 'signature';
  const safeMode = mode === 'collapse' ? 'collapse' : 'play';
  const base = language === 'math' ? `${variant}:math:${safeMode}` : `${variant}:${safeMode}`;
  return difficulty && difficulty !== 'grade-10' ? `${base}:${difficulty}` : base;
}

export function formatBestTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '--:--';
  const s = Math.floor(ms / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function getBestRecord(
  classicMode,
  mode = 'play',
  language = 'words',
  difficulty = 'grade-10'
) {
  const store = readStore();
  return store[bestBucketKey(classicMode, mode, language, difficulty)] || null;
}

/**
 * Record a completed Play mode solve time. Returns `{ isNewBest, bestTimeMs }`.
 */
export function recordPlayTime(classicMode, timeMs, language = 'words', difficulty = 'grade-10') {
  if (!Number.isFinite(timeMs) || timeMs <= 0) return { isNewBest: false, bestTimeMs: null };
  const store = readStore();
  const bucket = bestBucketKey(classicMode, 'play', language, difficulty);
  const prev = store[bucket] || {};
  const prevBest = Number.isFinite(prev.bestTimeMs) ? prev.bestTimeMs : Infinity;
  const isNewBest = timeMs < prevBest;
  const bestTimeMs = isNewBest ? timeMs : prevBest;
  store[bucket] = {
    bestTimeMs,
    solves: (prev.solves || 0) + 1,
    updatedAt: Date.now(),
  };
  writeStore(store);
  return { isNewBest, bestTimeMs };
}

/**
 * Record a Collapse mode score. Returns `{ isNewBest, bestScore }`.
 */
export function recordCollapseScore(
  classicMode,
  score,
  language = 'words',
  difficulty = 'grade-10'
) {
  if (!Number.isFinite(score) || score <= 0) return { isNewBest: false, bestScore: 0 };
  const store = readStore();
  const bucket = bestBucketKey(classicMode, 'collapse', language, difficulty);
  const prev = store[bucket] || {};
  const prevBest = Number.isFinite(prev.bestScore) ? prev.bestScore : 0;
  const isNewBest = score > prevBest;
  const bestScore = isNewBest ? score : prevBest;
  if (isNewBest) {
    store[bucket] = {
      bestScore,
      updatedAt: Date.now(),
    };
    writeStore(store);
  }
  return { isNewBest, bestScore };
}
