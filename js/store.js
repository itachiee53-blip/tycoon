/**
 * Persistent Learning State with True SM-2 SRS + Personal Custom Deck
 */

import { computeSM2, isWordDue, getMemoryRetention } from './srs.js';

const STORE_KEY = 'lexi_vocab_app_v2';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDefaultState() {
  return {
    isPro: false,
    theme: 'light',
    accent: 'en-US',
    speechRate: 0.92,
    soundEnabled: true,
    dailyGoal: 15,
    xp: 0,
    streakDays: 1,
    lastStudyDate: todayKey(),
    todayCount: 0,
    totalCorrect: 0,
    totalAttempts: 0,
    bestSpeedScore: 0,
    hearts: 5,
    selectedLevel: 'A1',
    progress: {}, // wordId -> SM-2 record
    bookmarks: [],
    customWords: [], // User's own imported / added words
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const state = { ...createDefaultState(), ...parsed };

    const today = todayKey();
    if (state.lastStudyDate !== today) {
      const prev = new Date(state.lastStudyDate);
      const curr = new Date(today);
      const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
      if (diffDays === 1 && state.todayCount > 0) state.streakDays = (state.streakDays || 0) + 1;
      else if (diffDays > 1) state.streakDays = state.todayCount > 0 ? 1 : 0;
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

/**
 * Records a review using SM-2 quality (1=Again, 3=Hard, 4=Good, 5=Easy)
 */
export function recordSM2Result(state, wordId, quality) {
  const prev = state.progress[wordId];
  const next = computeSM2(prev, quality, Date.now());
  state.progress[wordId] = next;

  const isCorrect = quality >= 3;
  if (isCorrect) {
    state.xp += quality === 5 ? 15 : 10;
    state.totalCorrect += 1;
  } else if (!state.isPro) {
    state.hearts = Math.max(0, state.hearts - 1);
  }
  state.totalAttempts += 1;
  state.todayCount += 1;
  state.lastStudyDate = todayKey();
  if (state.streakDays === 0) state.streakDays = 1;
  saveState(state);
  return next;
}

export function addCustomWord(state, { en, th, reading = '', exEn = '', pos = 'n.' }) {
  const cleanEn = (en || '').trim();
  const cleanTh = (th || '').trim();
  if (!cleanEn || !cleanTh) return null;

  const item = {
    id: `CUSTOM_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    level: 'CUSTOM',
    en: cleanEn,
    speak: cleanEn,
    ipa: '',
    reading: reading.trim() || '-',
    pos,
    th: cleanTh,
    exEn: exEn.trim(),
    exTh: '',
    topic: 'ส่วนตัว',
  };
  state.customWords.unshift(item);
  saveState(state);
  return item;
}

export function removeCustomWord(state, id) {
  state.customWords = state.customWords.filter((w) => w.id !== id);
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
  let due = 0;
  let retentionSum = 0;
  let seen = 0;
  const now = Date.now();

  for (const w of words) {
    const rec = state.progress[w.id];
    if (rec) {
      seen++;
      retentionSum += getMemoryRetention(rec, now);
      if (rec.status === 'mastered') mastered++;
      if (isWordDue(rec, now)) due++;
    }
  }
  return {
    total: words.length,
    mastered,
    due,
    avgRetention: seen > 0 ? Math.round(retentionSum / seen) : 0,
    pct: words.length ? Math.round((mastered / words.length) * 100) : 0,
  };
}
