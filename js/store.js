/**
 * Persistent Learning State & Spaced Repetition (SRS) Store
 */

const STORE_KEY = 'lexi_vocab_app_v1';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDefaultState() {
  return {
    isPro: false,
    theme: 'light', // 'light' | 'dark'
    accent: 'en-US', // 'en-US' | 'en-GB'
    speechRate: 0.92,
    soundEnabled: true,
    dailyGoal: 10,
    xp: 0,
    streakDays: 1,
    lastStudyDate: todayKey(),
    todayCount: 0,
    totalCorrect: 0,
    totalAttempts: 0,
    hearts: 5,
    selectedLevel: 'A1',
    // wordId -> { status: 'new' | 'learning' | 'mastered', correct: number, wrong: number, lastSeen: number }
    progress: {},
    bookmarks: [],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const state = { ...createDefaultState(), ...parsed };

    // Handle day rollover for daily goal & streak
    const today = todayKey();
    if (state.lastStudyDate !== today) {
      const prev = new Date(state.lastStudyDate);
      const curr = new Date(today);
      const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
      if (diffDays === 1 && state.todayCount > 0) {
        state.streakDays = (state.streakDays || 0) + 1;
      } else if (diffDays > 1) {
        state.streakDays = state.todayCount > 0 ? 1 : 0;
      }
      state.todayCount = 0;
      state.hearts = 5;
      state.lastStudyDate = today;
    }
    return state;
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {}
}

export function recordWordResult(state, wordId, isCorrect) {
  const cur = state.progress[wordId] || { status: 'new', correct: 0, wrong: 0, lastSeen: 0 };
  if (isCorrect) {
    cur.correct += 1;
    cur.status = cur.correct >= 2 ? 'mastered' : 'learning';
    state.xp += 10;
    state.totalCorrect += 1;
  } else {
    cur.wrong += 1;
    cur.status = 'learning';
    if (!state.isPro) {
      state.hearts = Math.max(0, state.hearts - 1);
    }
  }
  cur.lastSeen = Date.now();
  state.progress[wordId] = cur;
  state.totalAttempts += 1;
  state.todayCount += 1;
  state.lastStudyDate = todayKey();
  if (state.streakDays === 0) state.streakDays = 1;
  saveState(state);
}

export function toggleBookmark(state, wordId) {
  const idx = state.bookmarks.indexOf(wordId);
  if (idx >= 0) state.bookmarks.splice(idx, 1);
  else state.bookmarks.push(wordId);
  saveState(state);
  return idx < 0;
}

export function getLevelStats(state, words) {
  let mastered = 0;
  let learning = 0;
  for (const w of words) {
    const p = state.progress[w.id];
    if (p?.status === 'mastered') mastered++;
    else if (p?.status === 'learning') learning++;
  }
  return {
    total: words.length,
    mastered,
    learning,
    pct: words.length ? Math.round((mastered / words.length) * 100) : 0,
  };
}
