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
    stage: 'dev', // 'dev' -> 'qa'
    progress: 0,
    points: { code: 0, art: 0, design: 0 },
    bugs: 0,
    totalCost: platform.devCost
  };
  saveState(state);
  return { ok: true };
}

export function publishActiveProject(state, marketingTier = 'none') {
  if (!state.activeProject) return null;
  const mkt =
    marketingTier === 'big'
      ? { cost: 8000, mult: 1.45, label: 'แคมเปญใหญ่' }
      : marketingTier === 'indie'
      ? { cost: 2500, mult: 1.2, label: 'โปรโมตอินดี้' }
      : { cost: 0, mult: 1.0, label: 'ปากต่อปาก' };

  if (state.cash < mkt.cost) {
    return { ok: false, reason: `เงินไม่พอสำหรับงบการตลาด ($${mkt.cost.toLocaleString()})` };
  }
  state.cash -= mkt.cost;
  const engine = ENGINES.find((e) => e.level === state.engineLevel) || ENGINES[0];
  const report = finalizeGameRelease(state, engine, mkt);
  saveState(state);
  return { ok: true, report };
}

export function patchOnSaleGame(state, idx) {
  const game = state.onSaleGames[idx];
  if (!game || game.patched) return { ok: false, reason: 'เกมนี้ออก Patch ไปแล้ว' };
  const cost = 1500;
  if (state.cash < cost) return { ok: false, reason: 'เงินไม่พอออก Patch ($1,500)' };
  state.cash -= cost;
  game.patched = true;
  game.bugsLeft = 0;
  game.baseWeeklyUnits = Math.round(game.baseWeeklyUnits * 1.35);
  state.fans += 45;
  saveState(state);
  return { ok: true, game };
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
    if (proj.stage === 'qa') {
      // QA Bug-fixing phase: team actively fixes remaining bugs until player chooses to Release!
      state.staff.forEach((member, idx) => {
        if (proj.bugs > 0) {
          proj.bugs = Math.max(0, proj.bugs - 1);
          callbacks.onBubble?.(idx, 'Fixed!', 'fix');
        } else {
          callbacks.onBubble?.(idx, '✨ Ready!', 'design');
        }
      });
    } else {
      const avgEnergyFactor =
        state.staff.reduce((sum, m) => sum + Math.max(0.5, (m.energy ?? 100) / 100), 0) / state.staff.length;
      const progressGain = (6.0 + state.staff.length * 1.7) * avgEnergyFactor;
      proj.progress = Math.min(100, proj.progress + progressGain);

      const wCode = proj.alloc.code / 100;
      const wArt = proj.alloc.art / 100;
      const wDesign = proj.alloc.design / 100;

      state.staff.forEach((member, idx) => {
        member.energy = Math.max(20, (member.energy ?? 100) - (state.officeTier >= 2 ? 2.4 : 3.5));
        const eff = Math.max(0.55, member.energy / 100) * engine.mult;
        const cGain = Math.max(1, Math.round(member.code * (0.7 + wCode) * eff));
        const aGain = Math.max(1, Math.round(member.art * (0.7 + wArt) * eff));
        const dGain = Math.max(1, Math.round(member.design * (0.7 + wDesign) * eff));

        proj.points.code += cGain;
        proj.points.art += aGain;
        proj.points.design += dGain;

        if (Math.random() < 0.28) state.rp += 1;

        const roll = Math.random();
        if (roll < 0.34) {
          callbacks.onBubble?.(idx, `+${cGain} Code`, 'code');
        } else if (roll < 0.66) {
          callbacks.onBubble?.(idx, `+${aGain} Art`, 'art');
        } else if (roll < 0.88) {
          callbacks.onBubble?.(idx, `+${dGain} Design`, 'design');
        } else {
          proj.bugs += 1;
          callbacks.onBubble?.(idx, 'Bug!', 'bug');
        }
      });

      if (proj.progress >= 100) {
        proj.stage = 'qa';
        callbacks.onQAReady?.(proj);
      }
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

  // Annual Cozy Game Awards at the end of every Year (week 48, 96, ...)
  if (state.week % 48 === 0 && state.history.length > 0) {
    const year = state.week / 48;
    const yearGames = state.history.filter((g) => g.releasedWeek > state.week - 48 && g.releasedWeek <= state.week);
    const best = yearGames.sort((a, b) => b.avgScore - a.avgScore)[0];
    if (best && best.avgScore >= 7.8) {
      const prizeCash = 15000 * year;
      const prizeFans = 350 * year;
      state.cash += prizeCash;
      state.fans += prizeFans;
      state.rp += 25;
      callbacks.onAward?.({ year, bestGame: best, prizeCash, prizeFans });
    }
  }

  state.studioLevel = 1 + Math.floor(state.fans / 600);
  checkMilestones(state, callbacks.onToast);
  saveState(state);
}

function clampScore(v) {
  return Number(Math.max(1.5, Math.min(9.9, v)).toFixed(1));
}

function finalizeGameRelease(state, engine, marketing = { mult: 1.0, label: 'ปากต่อปาก' }) {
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

  const hasSynergy = theme.synergy.includes(genre.id);
  const matchesTrend = state.trend && (state.trend.genreId === genre.id || state.trend.themeId === theme.id);
  const scaleRef = 32 + state.staff.length * 14;

  // 4 Realistic Cause-and-Effect Pillars
  const codeRatioFit = Math.max(0, 1 - Math.abs(actual.code - genre.ideal.code) * 2.2);
  const artRatioFit = Math.max(0, 1 - Math.abs(actual.art - genre.ideal.art) * 2.2);
  const designRatioFit = Math.max(0, 1 - Math.abs(actual.design - genre.ideal.design) * 2.2);

  const enginePenalty = (platform.id === 'console' || platform.id === 'vr') && state.engineLevel < 2 ? 1.5 : 0;

  const gameplayScore = clampScore(4.2 + codeRatioFit * 3.0 + Math.min(2.2, proj.points.code / scaleRef * 1.4) + engine.scoreBonus * 0.4);
  const graphicsScore = clampScore(4.0 + artRatioFit * 2.8 + Math.min(2.4, proj.points.art / scaleRef * 1.5) + engine.scoreBonus * 0.9 - enginePenalty);
  const storyScore = clampScore(4.1 + designRatioFit * 2.8 + Math.min(2.0, proj.points.design / scaleRef * 1.4) + (hasSynergy ? 1.1 : -0.4));
  const polishScore = clampScore(9.4 - proj.bugs * 0.95);

  // Cause-and-effect specific critic reviews (never random!)
  const gameplayComment =
    actual.code < genre.ideal.code - 0.12
      ? `เกมแนว ${genre.name} ควรทุ่มเวลาให้ระบบ Code/Gameplay มากกว่านี้ ตอนนี้การควบคุมยังแข็งๆ อยู่`
      : gameplayScore >= 8
      ? `ระบบการเล่นของแนว ${genre.name} ลื่นไหล สนุกติดมือมาก!`
      : `ระบบการเล่นอยู่ในเกณฑ์ใช้ได้ แต่ยังเพิ่มความลึกได้อีก`;

  const graphicsComment =
    enginePenalty > 0
      ? `กราฟิกจาก ${engine.name} ดูล้าสมัยไปหน่อยสำหรับแพลตฟอร์ม ${platform.name} ควรวิจัย Engine ใหม่`
      : actual.art < genre.ideal.art - 0.12
      ? `งานภาพยังดูเรียบเกินไปเพราะลงสัดส่วน Art น้อยไปนิด`
      : graphicsScore >= 8
      ? `งานภาพสวยงามมีเอกลักษณ์และเข้ากับธีม ${theme.name} สุดๆ!`
      : `งานภาพน่ารักสะอาดตาตามมาตรฐานเกมอินดี้`;

  const storyComment =
    !hasSynergy
      ? `ธีม ${theme.name} กับแนว ${genre.name} ดูไม่ค่อยเข้ากันเท่าไหร่ เลยขาดเสน่ห์ไปนิด`
      : actual.design < genre.ideal.design - 0.12
      ? `ธีม ${theme.name} เข้ากับ ${genre.name} ดีนะ แต่ลงเวลาให้ Story/Design น้อยไปหน่อย`
      : `การจับคู่ ${theme.name} + ${genre.name} ลงตัวมาก เนื้อเรื่องและด่านออกแบบมาดีเยี่ยม!`;

  const polishComment =
    proj.bugs === 0
      ? `ประทับใจมาก! เกมลื่นไหลไร้บั๊กตั้งแต่วันแรกที่วางขาย (0 Bugs)`
      : proj.bugs <= 2
      ? `พบบั๊กเล็กน้อย ${proj.bugs} จุด แต่โดยรวมเล่นได้ราบรื่นดี`
      : `เสียดายที่รีบปล่อยขายทั้งที่ยังมีบั๊กเหลือถึง ${proj.bugs} จุด แนะนำให้รีบออก Patch แก้ด่วน!`;

  const reviews = [
    { critic: 'PixelWeekly (Gameplay)', score: gameplayScore, quote: gameplayComment },
    { critic: 'ArtFrame (Graphics)', score: graphicsScore, quote: graphicsComment },
    { critic: 'StoryCraft (Design)', score: storyScore, quote: storyComment },
    { critic: 'TechCheck (QA/Polish)', score: polishScore, quote: polishComment }
  ];

  const avgScore = Number(((gameplayScore + graphicsScore + storyScore + polishScore) / 4).toFixed(1));
  const trendMult = matchesTrend ? 1.25 : 1.0;
  const sequelMult = proj.isSequel ? 1.2 : 1.0;
  const baseWeeklyUnits = Math.round(
    (130 + state.fans * 1.9) * (avgScore / 5) * platform.reach * trendMult * sequelMult * marketing.mult
  );
  const fanGain = Math.round(avgScore * 45 + (avgScore >= 8 ? 240 : 0));
  const rpGain = Math.round(6 + avgScore * 1.6);

  state.fans += fanGain;
  state.rp += rpGain;

  const released = {
    title: proj.title,
    genre: genre.name,
    theme: theme.name,
    platform: platform.name,
    avgScore,
    pillars: { gameplayScore, graphicsScore, storyScore, polishScore },
    reviews,
    hasSynergy,
    matchesTrend,
    isSequel: proj.isSequel,
    marketingLabel: marketing.label,
    bugsLeft: proj.bugs,
    patched: proj.bugs === 0,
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
