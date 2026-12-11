import { CRITICS, GENRES, OFFICE_TIERS, PLATFORMS, THEMES } from './gameData.js';

const SAVE_KEY = 'cozy_tycoon_3d_save_v2';

function pickRandomTrend() {
  const g = GENRES[Math.floor(Math.random() * GENRES.length)];
  const t = THEMES.find((th) => th.synergy.includes(g.id)) || THEMES[0];
  return { genreId: g.id, themeId: t.id, label: `${t.icon} ${t.name} + ${g.icon} ${g.name}` };
}

export function createInitialState() {
  return {
    studioName: 'Cozy Pixel Studio',
    studioLevel: 1,
    cash: 50000,
    fans: 120,
    week: 1,
    officeTier: 1,
    trend: pickRandomTrend(),
    staff: [
      {
        id: 'founder',
        name: 'คุณ (Founder)',
        role: 'Founder',
        avatar: '⭐',
        salary: 0,
        code: 2,
        art: 2,
        design: 2,
        level: 1,
        energy: 100,
        shirtColor: '#f08a38'
      }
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
    const merged = { ...createInitialState(), ...parsed };
    merged.staff = merged.staff.map((s) => ({ energy: 100, level: 1, avatar: '🧑‍💻', ...s }));
    if (!merged.trend) merged.trend = pickRandomTrend();
    return merged;
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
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
  return `Y${year} • M${month} • W${week}`;
}

export function getOfficeCapacity(tier) {
  return (OFFICE_TIERS.find((o) => o.tier === tier) || OFFICE_TIERS[0]).capacity;
}

export function getTrophyCount(state) {
  return state.history.filter((g) => g.avgScore >= 7.5).length;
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
    alloc,
    progress: 0,
    points: { code: 0, art: 0, design: 0 },
    bugs: 0,
    totalCost: platform.devCost
  };
  saveState(state);
  return { ok: true };
}

export function giveCoffeeToStaff(state, idx) {
  const member = state.staff[idx];
  if (!member) return { ok: false };
  const cost = 500;
  if (state.cash < cost) return { ok: false, reason: 'เงินไม่พอซื้อกาแฟ ($500)' };
  state.cash -= cost;
  member.energy = Math.min(100, (member.energy ?? 100) + 45);
  saveState(state);
  return { ok: true, member };
}

export function trainStaff(state, idx) {
  const member = state.staff[idx];
  if (!member) return { ok: false };
  const cost = 3500 * (member.level || 1);
  if (state.cash < cost) return { ok: false, reason: `เงินไม่พอฝึกอบรม ($${cost.toLocaleString()})` };
  state.cash -= cost;
  member.level = (member.level || 1) + 1;
  member.code += 1;
  member.art += 1;
  member.design += 1;
  saveState(state);
  return { ok: true, member };
}

export function runContract(state, contract) {
  const avgEnergy = state.staff.reduce((s, m) => s + (m.energy ?? 100), 0) / state.staff.length;
  if (avgEnergy < contract.energyCost) {
    return { ok: false, reason: 'พลังงานทีมไม่พอ ลองเลี้ยงกาแฟหรือพักก่อนนะ!' };
  }
  state.staff.forEach((m) => {
    m.energy = Math.max(10, (m.energy ?? 100) - contract.energyCost);
  });
  state.cash += contract.reward;
  if (contract.id === 'c2') state.fans += 15;
  saveState(state);
  return { ok: true };
}

export function stepWeek(state, callbacks = {}) {
  state.week += 1;

  // Rotate market trend every 10 weeks
  if (state.week % 10 === 1 && state.week > 1) {
    state.trend = pickRandomTrend();
    callbacks.onToast?.(`🔥 เทรนด์ตลาดใหม่: ${state.trend.label}`);
  }

  // Monthly salary every 4 weeks
  if (state.week % 4 === 1 && state.week > 1) {
    const totalSalary = state.staff.reduce((sum, s) => sum + (s.salary || 0), 0);
    if (totalSalary > 0) {
      state.cash -= totalSalary;
      callbacks.onToast?.(`💸 จ่ายเงินเดือนทีมงาน -$${totalSalary.toLocaleString()}`);
    }
  }

  // Staff energy recovery when idle, gentle drain when developing
  if (state.activeProject) {
    const proj = state.activeProject;
    const avgEnergyFactor =
      state.staff.reduce((sum, m) => sum + Math.max(0.5, (m.energy ?? 100) / 100), 0) / state.staff.length;
    const progressGain = (5.5 + state.staff.length * 1.6) * avgEnergyFactor;
    proj.progress = Math.min(100, proj.progress + progressGain);

    const wCode = proj.alloc.code / 100;
    const wArt = proj.alloc.art / 100;
    const wDesign = proj.alloc.design / 100;

    state.staff.forEach((member, idx) => {
      member.energy = Math.max(20, (member.energy ?? 100) - (state.officeTier >= 2 ? 2.5 : 4));
      const eff = Math.max(0.55, member.energy / 100);
      const cGain = Math.max(1, Math.round(member.code * (0.7 + wCode) * eff));
      const aGain = Math.max(1, Math.round(member.art * (0.7 + wArt) * eff));
      const dGain = Math.max(1, Math.round(member.design * (0.7 + wDesign) * eff));

      proj.points.code += cGain;
      proj.points.art += aGain;
      proj.points.design += dGain;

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

    if (proj.progress >= 75 && proj.bugs > 0) {
      proj.bugs = Math.max(0, proj.bugs - state.staff.length);
    }

    if (proj.progress >= 100) {
      const releaseReport = finalizeGameRelease(state);
      callbacks.onRelease?.(releaseReport);
    }
  } else {
    state.staff.forEach((m) => {
      m.energy = Math.min(100, (m.energy ?? 100) + (state.officeTier >= 2 ? 12 : 8));
    });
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

  // Studio Level progression
  state.studioLevel = 1 + Math.floor(state.fans / 600);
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

  const diff =
    Math.abs(actual.code - genre.ideal.code) +
    Math.abs(actual.art - genre.ideal.art) +
    Math.abs(actual.design - genre.ideal.design);
  const alignScore = Math.max(0, 1 - diff / 1.2);

  const hasSynergy = theme.synergy.includes(genre.id);
  const matchesTrend = state.trend && (state.trend.genreId === genre.id || state.trend.themeId === theme.id);
  const qualityFactor = Math.min(1, totalPts / (90 + state.staff.length * 35));
  const bugPenalty = Math.min(2.5, proj.bugs * 0.25);

  let rawScore = 4.3 + alignScore * 2.8 + qualityFactor * 2.2 + (hasSynergy ? 1.1 : 0) - bugPenalty;
  rawScore = Math.max(1.5, Math.min(9.9, rawScore));

  const reviews = CRITICS.map((c) => {
    const jitter = (Math.random() - 0.5) * 1.1;
    const score = Math.max(1, Math.min(10, Number((rawScore + jitter).toFixed(1))));
    const quote = score >= 7.5 ? c.quoteGood : score >= 5.5 ? c.quoteMid : c.quoteBad;
    return { critic: c.name, score, quote };
  });

  const avgScore = Number((reviews.reduce((s, r) => s + r.score, 0) / reviews.length).toFixed(1));
  const trendMult = matchesTrend ? 1.25 : 1.0;
  const baseWeeklyUnits = Math.round((130 + state.fans * 1.85) * (avgScore / 5) * platform.reach * trendMult);
  const fanGain = Math.round(avgScore * 45 + (avgScore >= 8 ? 240 : 0));

  state.fans += fanGain;

  const released = {
    title: proj.title,
    genre: genre.name,
    theme: theme.name,
    platform: platform.name,
    avgScore,
    reviews,
    hasSynergy,
    matchesTrend,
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
