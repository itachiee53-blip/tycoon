import { CRITICS, GENRES, OFFICE_TIERS, PLATFORMS, THEMES } from './gameData.js';

const SAVE_KEY = 'cozy_tycoon_3d_save_v1';

export function createInitialState() {
  return {
    studioName: 'Cozy Pixel Studio',
    cash: 50000,
    fans: 120,
    week: 1, // 1..48 per year
    officeTier: 1,
    staff: [
      { id: 'founder', name: 'คุณ (Founder)', role: 'Founder', salary: 0, code: 2, art: 2, design: 2, shirtColor: '#f08a38' }
    ],
    activeProject: null,
    onSaleGames: [],
    history: []
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return { ...createInitialState(), ...parsed };
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetSave() {
  localStorage.removeItem(SAVE_KEY);
  return createInitialState();
}

export function formatDate(totalWeeks) {
  const zeroBased = totalWeeks - 1;
  const year = Math.floor(zeroBased / 48) + 1;
  const month = Math.floor((zeroBased % 48) / 4) + 1;
  const week = (zeroBased % 4) + 1;
  return `ปี ${year} • เดือน ${month} • สัปดาห์ ${week}`;
}

export function getOfficeCapacity(tier) {
  return (OFFICE_TIERS.find((o) => o.tier === tier) || OFFICE_TIERS[0]).capacity;
}

export function startNewGameProject(state, { title, genreId, themeId, platformId, alloc }) {
  const platform = PLATFORMS.find((p) => p.id === platformId) || PLATFORMS[0];
  if (state.cash < platform.devCost) {
    return { ok: false, reason: 'เงินทุนไม่พอสำหรับค่าพัฒนาแพลตฟอร์มนี้' };
  }

  state.cash -= platform.devCost;
  state.activeProject = {
    title: title.trim() || 'Untitled Cozy Game',
    genreId,
    themeId,
    platformId,
    alloc, // { code, art, design } summing to ~100
    progress: 0, // 0..100
    points: { code: 0, art: 0, design: 0 },
    bugs: 0,
    totalCost: platform.devCost
  };
  saveState(state);
  return { ok: true };
}

export function stepWeek(state, callbacks = {}) {
  state.week += 1;

  // Monthly salary deduction every 4 weeks
  if (state.week % 4 === 1 && state.week > 1) {
    const totalSalary = state.staff.reduce((sum, s) => sum + (s.salary || 0), 0);
    if (totalSalary > 0) {
      state.cash -= totalSalary;
      callbacks.onToast?.(`💸 จ่ายเงินเดือนทีมงาน -$${totalSalary.toLocaleString()}`);
    }
  }

  // Active Game Development
  if (state.activeProject) {
    const proj = state.activeProject;
    const progressGain = 5.5 + state.staff.length * 1.6;
    proj.progress = Math.min(100, proj.progress + progressGain);

    const wCode = proj.alloc.code / 100;
    const wArt = proj.alloc.art / 100;
    const wDesign = proj.alloc.design / 100;

    state.staff.forEach((member, idx) => {
      const cGain = Math.max(1, Math.round(member.code * (0.7 + wCode)));
      const aGain = Math.max(1, Math.round(member.art * (0.7 + wArt)));
      const dGain = Math.max(1, Math.round(member.design * (0.7 + wDesign)));

      proj.points.code += cGain;
      proj.points.art += aGain;
      proj.points.design += dGain;

      // Spawn 3D floating bubble
      const roll = Math.random();
      if (roll < 0.34) {
        callbacks.onBubble?.(idx, `+${cGain} Code`, 'code');
      } else if (roll < 0.66) {
        callbacks.onBubble?.(idx, `+${aGain} Art`, 'art');
      } else if (roll < 0.90) {
        callbacks.onBubble?.(idx, `+${dGain} Design`, 'design');
      } else if (proj.progress < 75) {
        proj.bugs += 1;
        callbacks.onBubble?.(idx, 'Bug!', 'bug');
      } else if (proj.bugs > 0) {
        proj.bugs = Math.max(0, proj.bugs - 1);
        callbacks.onBubble?.(idx, 'Fixed!', 'fix');
      }
    });

    // In Phase 3 (progress >= 75), team actively squashes bugs
    if (proj.progress >= 75 && proj.bugs > 0) {
      proj.bugs = Math.max(0, proj.bugs - state.staff.length);
    }

    if (proj.progress >= 100) {
      const releaseReport = finalizeGameRelease(state);
      callbacks.onRelease?.(releaseReport);
    }
  }

  // Active Sales Tick
  for (let i = state.onSaleGames.length - 1; i >= 0; i--) {
    const game = state.onSaleGames[i];
    const weeklySales = Math.round(game.baseWeeklyUnits * Math.pow(0.76, game.weeksOnMarket));
    const revenue = weeklySales * game.pricePerUnit;
    game.totalUnits += weeklySales;
    game.totalRevenue += revenue;
    game.weeksOnMarket += 1;
    state.cash += revenue;

    if (game.weeksOnMarket >= 8 || weeklySales < 15) {
      state.onSaleGames.splice(i, 1);
    }
  }

  saveState(state);
}

function finalizeGameRelease(state) {
  const proj = state.activeProject;
  const genre = GENRES.find((g) => g.id === proj.genreId) || GENRES[0];
  const theme = THEMES.find((t) => t.id === proj.themeId) || THEMES[0];
  const platform = PLATFORMS.find((p) => p.id === proj.platformId) || PLATFORMS[0];

  const totalPts = Math.max(1, proj.points.code + proj.points.art + proj.points.design);
  const actual = {
    code: proj.points.code / totalPts,
    art: proj.points.art / totalPts,
    design: proj.points.design / totalPts
  };

  // Alignment score with genre ideal (0..1)
  const diff =
    Math.abs(actual.code - genre.ideal.code) +
    Math.abs(actual.art - genre.ideal.art) +
    Math.abs(actual.design - genre.ideal.design);
  const alignScore = Math.max(0, 1 - diff / 1.2);

  const hasSynergy = theme.synergy.includes(genre.id);
  const qualityFactor = Math.min(1, totalPts / (90 + state.staff.length * 35));
  const bugPenalty = Math.min(2.5, proj.bugs * 0.25);

  let rawScore = 4.2 + alignScore * 2.8 + qualityFactor * 2.2 + (hasSynergy ? 1.1 : 0) - bugPenalty;
  rawScore = Math.max(1.5, Math.min(9.9, rawScore));

  const reviews = CRITICS.map((c) => {
    const jitter = (Math.random() - 0.5) * 1.2;
    const score = Math.max(1, Math.min(10, Number((rawScore + jitter).toFixed(1))));
    const quote = score >= 7.5 ? c.quoteGood : score >= 5.5 ? c.quoteMid : c.quoteBad;
    return { critic: c.name, score, quote };
  });

  const avgScore = Number((reviews.reduce((s, r) => s + r.score, 0) / reviews.length).toFixed(1));
  const baseWeeklyUnits = Math.round((120 + state.fans * 1.8) * (avgScore / 5) * platform.reach);
  const fanGain = Math.round(avgScore * 45 + (avgScore >= 8 ? 220 : 0));

  state.fans += fanGain;

  const released = {
    title: proj.title,
    genre: genre.name,
    theme: theme.name,
    platform: platform.name,
    avgScore,
    reviews,
    hasSynergy,
    bugsLeft: proj.bugs,
    fanGain,
    pricePerUnit: 18,
    baseWeeklyUnits,
    weeksOnMarket: 0,
    totalUnits: 0,
    totalRevenue: 0,
    releasedWeek: state.week
  };

  state.onSaleGames.push(released);
  state.history.unshift(released);
  state.activeProject = null;

  return released;
}
