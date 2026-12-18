/**
 * True SM-2 Spaced Repetition Algorithm (SuperMemo 2)
 * Computes real easeFactor, intervalDays, nextReviewAt, and live memory retention %
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

/**
 * quality:
 *  1 = Again (Forgot -> review in 10 min)
 *  3 = Hard  (Review in 1 day)
 *  4 = Good  (Standard SM-2 step: 1d -> 6d -> interval * ease)
 *  5 = Easy  (Bonus interval * 1.3)
 */
export function computeSM2(prev, quality, now = Date.now()) {
  const rec = {
    reps: prev?.reps || 0,
    interval: prev?.interval || 0, // days
    ease: prev?.ease || 2.5,
    correct: prev?.correct || 0,
    wrong: prev?.wrong || 0,
    lastSeen: now,
    nextReviewAt: now,
    status: prev?.status || 'new',
  };

  if (quality < 3) {
    rec.reps = 0;
    rec.interval = 0;
    rec.wrong += 1;
    rec.ease = Math.max(1.3, Number((rec.ease - 0.2).toFixed(2)));
    rec.nextReviewAt = now + 10 * MIN_MS;
    rec.status = 'learning';
    return rec;
  }

  rec.correct += 1;
  rec.reps += 1;

  if (quality === 3) {
    rec.interval = rec.reps <= 1 ? 1 : Math.max(1, Math.round(rec.interval * 1.2));
    rec.ease = Math.max(1.3, Number((rec.ease - 0.14).toFixed(2)));
  } else if (quality === 4) {
    if (rec.reps === 1) rec.interval = 1;
    else if (rec.reps === 2) rec.interval = 6;
    else rec.interval = Math.round(rec.interval * rec.ease);
  } else {
    // Easy (5)
    if (rec.reps === 1) rec.interval = 3;
    else if (rec.reps === 2) rec.interval = 8;
    else rec.interval = Math.round(rec.interval * rec.ease * 1.3);
    rec.ease = Math.min(3.0, Number((rec.ease + 0.12).toFixed(2)));
  }

  rec.nextReviewAt = now + rec.interval * DAY_MS;
  rec.status = rec.interval >= 6 ? 'mastered' : 'learning';
  return rec;
}

export function previewIntervals(prev) {
  const now = Date.now();
  const fmt = (ms) => {
    const mins = Math.round(ms / MIN_MS);
    if (mins < 60) return `${mins} นาที`;
    const days = Math.round(ms / DAY_MS);
    return `${Math.max(1, days)} วัน`;
  };
  return {
    again: fmt(computeSM2(prev, 1, now).nextReviewAt - now),
    hard: fmt(computeSM2(prev, 3, now).nextReviewAt - now),
    good: fmt(computeSM2(prev, 4, now).nextReviewAt - now),
    easy: fmt(computeSM2(prev, 5, now).nextReviewAt - now),
  };
}

export function isWordDue(rec, now = Date.now()) {
  if (!rec || rec.status === 'new') return false;
  return (rec.nextReviewAt || 0) <= now;
}

/**
 * Estimates current memory strength (0..100%) using exponential decay from interval
 */
export function getMemoryRetention(rec, now = Date.now()) {
  if (!rec || rec.status === 'new') return 0;
  if (rec.interval <= 0) return 25;
  const elapsedDays = Math.max(0, (now - (rec.lastSeen || now)) / DAY_MS);
  const stability = Math.max(1, rec.interval * 1.15);
  const retention = Math.exp(-elapsedDays / stability);
  return Math.max(10, Math.min(100, Math.round(retention * 100)));
}
