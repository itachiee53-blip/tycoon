import {
  CRITICS,
  ENGINES,
  GENRES,
  MILESTONES,
  OFFICE_TIERS,
  PLATFORMS,
  RANDOM_EVENTS,
  THEMES
} from './gameData.js';

const SAVE_KEY = 'cozy_tycoon_3d_save_v3';

function pickRandomTrend(state) {
  const unlockedGenres = GENRES.filter((g) => g.starter || state?.unlockedGenres?.includes(g.id));
  const unlockedThemes = THEMES.filter((t) => t.starter || state?.unlockedThemes?.includes(t.id));
  const g = unlockedGenres[Math.floor(Math.random() * unlockedGenres.length)] || GENRES[0];
  const t = unlockedThemes.find((th) => th.synergy.includes(g.id)) || unlockedThemes[0] || THEMES[0];
  return { genreId: g.id, themeId: t.id, label: `${t.icon} ${t.name} + ${g.icon} ${g.name}` };
}

export function createInitialState() {
  const base = {
    studioName: 'Cozy Pixel Studio',
    studioLevel: 1,
    cash: 28000,
    fans: 80,
    rp: 10, // Research Points
    week: 1,
    officeTier: 1,
    engineLevel: 1,
    unlockedGenres: GENRES.filter((g) => g.starter).map((g) => g.id),
    unlockedThemes: THEMES.filter((t) => t.starter).map((t) => t.id),
    unlockedPlatforms: PLATFORMS.filter((p) => p.starter).map((p) => p.id),
    unlockedResearch: [],
    completedMilestones: [],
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
  base.trend = pickRandomTrend(base);
  return base;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const merged = { ...createInitialState(), ...parsed };
    merged.staff = merged.staff.map((s) => ({ energy: 100, level: 1, avatar: '🧑‍💻', ...s }));
    if (!merged.trend) merged.trend = pickRandomTrend(merged);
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

export function getCurrentMilestone(state) {
  return MILESTONES.find((m) => !state.completedMilestones.includes(m.id)) || null;
}

export function checkMilestones(state, onToast) {
  let changed = false;
  MILESTONES.forEach((m) => {
    if (!state.completedMilestones.includes(m.id) && m.check(state)) {
      state.completedMilestones.push(m.id);
      state.cash += m.cash;
      state.rp += m.rp;
      changed = true;
      onToast?.(`🎯 สำเร็จภารกิจ: ${m.title} (+$${m.cash.toLocaleString()}, +${m.rp} RP)`);
    }
  });
  if (changed) saveState(state);
  return changed;
}

export function unlockResearch(state, item) {
  if (state.unlockedResearch.includes(item.id)) return { ok: false, reason: 'วิจัยรายการนี้ไปแล้ว' };
  if (state.rp < item.rpCost) return { ok: false, reason: `แต้มวิจัยไม่พอ (ต้องการ ${item.rpCost} RP)` };
  if (state.cash < item.cashCost) return { ok: false, reason: `เงินทุนไม่พอ ($${item.cashCost.toLocaleString()})` };

  state.rp -= item.rpCost;
  state.cash -= item.cashCost;
  state.unlockedResearch.push(item.id);

  if (item.type === 'genre' && !state.unlockedGenres.includes(item.target)) {
    state.unlockedGenres.push(item.target);
  } else if (item.type === 'theme' && !state.unlockedThemes.includes(item.target)) {
    state.unlockedThemes.push(item.target);
  } else if (item.type === 'platform' && !state.unlockedPlatforms.includes(item.target)) {
    state.unlockedPlatforms.push(item.target);
  } else if (item.type === 'engine') {
    state.engineLevel = Math.max(state.engineLevel, item.target);
  }

  saveState(state);
  return { ok: true };
}

export function startNewGameProject(state, { title, genreId, themeId, platformId, alloc, isSequel = false }) {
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
    isSequel,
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
  state.rp += contract.rpReward || 4;
  if (contract.id === 'c2') state.fans += 20;
  saveState(state);
  return { ok: true };
}

export function stepWeek(state, callbacks = {}) {
  state.week += 1;

  if (state.week % 10 === 1 && state.week > 1) {
    state.trend = pickRandomTrend(state);
    callbacks.onToast?.(`🔥 เทรนด์ตลาดใหม่: ${state.trend.label}`);
  }

  // Random interactive studio event every 14 weeks (when no modal blocks)
  if (state.week % 14 === 6 && state.week > 6) {
    const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    callbacks.onEvent?.(ev);
  }

  if (state.week % 4 === 1 && state.week > 1) {
    const totalSalary = state.staff.reduce((sum, s) => sum + (s.salary || 0), 0);
    if (totalSalary > 0) {
      state.cash -= totalSalary;
      callbacks.onToast?.(`💸 จ่ายเงินเดือนทีมงาน -$${totalSalary.toLocaleString()}`);
    }
  }

  const engine = ENGINES.find((e) => e.level === state.engineLevel) || ENGINES[0];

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
      member.energy = Math.max(20, (member.energy ?? 100) - (state.officeTier >= 2 ? 2.5 : 3.8));
      const eff = Math.max(0.55, member.energy / 100) * engine.mult;
      const cGain = Math.max(1, Math.round(member.code * (0.7 + wCode) * eff));
      const aGain = Math.max(1, Math.round(member.art * (0.7 + wArt) * eff));
      const dGain = Math.max(1, Math.round(member.design * (0.7 + wDesign) * eff));

      proj.points.code += cGain;
      proj.points.art += aGain;
      proj.points.design += dGain;

      // Passive Research Points earned during dev
      if (Math.random() < 0.25) state.rp += 1;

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
      const releaseReport = finalizeGameRelease(state, engine);
      callbacks.onRelease?.(releaseReport);
    }
  } else {
    state.staff.forEach((m) => {
      m.energy = Math.min(100, (m.energy ?? 100) + (state.officeTier >= 2 ? 12 : 8));
    });
  }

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

  state.studioLevel = 1 + Math.floor(state.fans / 600);
  checkMilestones(state, callbacks.onToast);
  saveState(state);
}

function finalizeGameRelease(state, engine) {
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
  const qualityFactor = Math.min(1, totalPts / (85 + state.staff.length * 32));
  const bugPenalty = Math.min(2.4, proj.bugs * 0.25);

  let rawScore =
    4.0 +
    alignScore * 2.5 +
    qualityFactor * 2.1 +
    engine.scoreBonus +
    (hasSynergy ? 1.0 : 0) +
    (proj.isSequel ? 0.45 : 0) -
    bugPenalty;
  rawScore = Math.max(1.5, Math.min(9.9, rawScore));

  const reviews = CRITICS.map((c) => {
    const jitter = (Math.random() - 0.5) * 1.0;
    const score = Math.max(1, Math.min(10, Number((rawScore + jitter).toFixed(1))));
    const quote = score >= 7.5 ? c.quoteGood : score >= 5.5 ? c.quoteMid : c.quoteBad;
    return { critic: c.name, score, quote };
  });

  const avgScore = Number((reviews.reduce((s, r) => s + r.score, 0) / reviews.length).toFixed(1));
  const trendMult = matchesTrend ? 1.25 : 1.0;
  const sequelMult = proj.isSequel ? 1.2 : 1.0;
  const baseWeeklyUnits = Math.round((130 + state.fans * 1.9) * (avgScore / 5) * platform.reach * trendMult * sequelMult);
  const fanGain = Math.round(avgScore * 45 + (avgScore >= 8 ? 250 : 0));
  const rpGain = Math.round(6 + avgScore * 1.6);

  state.fans += fanGain;
  state.rp += rpGain;

  const released = {
    title: proj.title,
    genre: genre.name,
    theme: theme.name,
    platform: platform.name,
    avgScore,
    reviews,
    hasSynergy,
    matchesTrend,
    isSequel: proj.isSequel,
    bugsLeft: proj.bugs,
    fanGain,
    rpGain,
    pricePerUnit: 18 + (state.engineLevel - 1) * 4,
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
