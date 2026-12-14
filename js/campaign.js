import { COMMANDER_COLORS, ISLAND_NAMES, TRAITS, UNIT_CLASSES } from './gameData.js';

const SAVE_KEY = 'bad_north_web_save_v1';

const COMMANDER_NAMES = ['บียอร์น', 'แอสทริด', 'ไลฟ์', 'เฟรยา', 'ทอร์สเทน', 'ซิกริด', 'ฮารัลด์'];

export function hasCampaignSave() {
  return Boolean(localStorage.getItem(SAVE_KEY));
}

export function loadCampaign() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCampaign(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {}
}

export function createNewCampaign() {
  const islands = [
    { id: 'i0', col: 0, x: 130, y: 270, name: ISLAND_NAMES[0], seed: 101, houses: 3, biomeIdx: 0, waves: 3, difficulty: 1, enemyTypes: ['raider'], rewardCommander: false, cleared: false, conquered: false, next: ['i1', 'i2'] },
    { id: 'i1', col: 1, x: 310, y: 155, name: ISLAND_NAMES[1], seed: 204, houses: 3, biomeIdx: 0, waves: 3, difficulty: 1, enemyTypes: ['raider', 'shield'], rewardCommander: true, cleared: false, conquered: false, next: ['i3', 'i4'] },
    { id: 'i2', col: 1, x: 325, y: 385, name: ISLAND_NAMES[2], seed: 309, houses: 4, biomeIdx: 1, waves: 4, difficulty: 2, enemyTypes: ['raider', 'archer'], rewardCommander: false, cleared: false, conquered: false, next: ['i4', 'i5'] },
    { id: 'i3', col: 2, x: 530, y: 120, name: ISLAND_NAMES[3], seed: 415, houses: 4, biomeIdx: 1, waves: 4, difficulty: 2, enemyTypes: ['shield', 'archer'], rewardCommander: false, cleared: false, conquered: false, next: ['i6'] },
    { id: 'i4', col: 2, x: 545, y: 275, name: ISLAND_NAMES[4], seed: 522, houses: 4, biomeIdx: 0, waves: 4, difficulty: 2, enemyTypes: ['raider', 'shield', 'archer'], rewardCommander: true, cleared: false, conquered: false, next: ['i6', 'i7'] },
    { id: 'i5', col: 2, x: 535, y: 430, name: ISLAND_NAMES[5], seed: 633, houses: 5, biomeIdx: 2, waves: 4, difficulty: 3, enemyTypes: ['shield', 'brute'], rewardCommander: false, cleared: false, conquered: false, next: ['i7'] },
    { id: 'i6', col: 3, x: 760, y: 185, name: ISLAND_NAMES[6], seed: 744, houses: 5, biomeIdx: 2, waves: 5, difficulty: 3, enemyTypes: ['shield', 'archer', 'brute'], rewardCommander: false, cleared: false, conquered: false, next: ['i8'] },
    { id: 'i7', col: 3, x: 765, y: 365, name: ISLAND_NAMES[7], seed: 855, houses: 5, biomeIdx: 2, waves: 5, difficulty: 3, enemyTypes: ['raider', 'archer', 'brute'], rewardCommander: true, cleared: false, conquered: false, next: ['i8'] },
    { id: 'i8', col: 4, x: 965, y: 270, name: ISLAND_NAMES[10], seed: 999, houses: 6, biomeIdx: 2, waves: 5, difficulty: 4, enemyTypes: ['shield', 'archer', 'brute'], rewardCommander: false, isFinal: true, cleared: false, conquered: false, next: [] }
  ];

  const state = {
    turn: 1,
    invasionCol: -1, // Vikings conquer columns <= invasionCol
    islands,
    commanders: [
      {
        id: 'cmd_0',
        name: COMMANDER_NAMES[0],
        unitClass: 'infantry',
        level: 1,
        gold: 4,
        color: COMMANDER_COLORS[0],
        trait: TRAITS[0].id,
        fatigued: false,
        alive: true
      },
      {
        id: 'cmd_1',
        name: COMMANDER_NAMES[1],
        unitClass: 'archer',
        level: 1,
        gold: 4,
        color: COMMANDER_COLORS[1],
        trait: TRAITS[2].id,
        fatigued: false,
        alive: true
      },
      {
        id: 'cmd_2',
        name: COMMANDER_NAMES[2],
        unitClass: 'militia',
        level: 1,
        gold: 6,
        color: COMMANDER_COLORS[2],
        trait: TRAITS[1].id,
        fatigued: false,
        alive: true
      }
    ]
  };
  saveCampaign(state);
  return state;
}

export function isIslandReachable(state, island) {
  if (island.cleared || island.conquered) return false;
  if (island.col === 0) return true;
  // Reachable if any previous island pointing to this one has been cleared (or if col <= turn)
  return state.islands.some((prev) => prev.cleared && prev.next.includes(island.id));
}

export function recruitNewCommander(state) {
  const idx = state.commanders.length;
  const cmd = {
    id: `cmd_${idx}`,
    name: COMMANDER_NAMES[idx % COMMANDER_NAMES.length],
    unitClass: 'militia',
    level: 1,
    gold: 6,
    color: COMMANDER_COLORS[idx % COMMANDER_COLORS.length],
    trait: TRAITS[idx % TRAITS.length].id,
    fatigued: false,
    alive: true
  };
  state.commanders.push(cmd);
  saveCampaign(state);
  return cmd;
}

export function endCampaignTurn(state) {
  state.turn += 1;
  state.invasionCol = Math.min(3, state.turn - 3);
  state.islands.forEach((isl) => {
    if (isl.col <= state.invasionCol && !isl.cleared) {
      isl.conquered = true;
    }
  });
  state.commanders.forEach((c) => {
    if (c.alive) c.fatigued = false;
  });
  saveCampaign(state);
}

export function promoteCommander(state, cmdId, newClass) {
  const cmd = state.commanders.find((c) => c.id === cmdId);
  const cls = UNIT_CLASSES[newClass];
  if (!cmd || !cls || cmd.unitClass !== 'militia') return { ok: false };
  const cost = cls.upgradeCost || 6;
  if (cmd.gold < cost) return { ok: false, reason: `ต้องการ ${cost} เหรียญทอง` };
  cmd.gold -= cost;
  cmd.unitClass = newClass;
  saveCampaign(state);
  return { ok: true };
}

export function levelUpCommander(state, cmdId) {
  const cmd = state.commanders.find((c) => c.id === cmdId);
  if (!cmd || cmd.level >= 3) return { ok: false };
  const cost = cmd.level === 1 ? 8 : 12;
  if (cmd.gold < cost) return { ok: false, reason: `ต้องการ ${cost} เหรียญทอง` };
  cmd.gold -= cost;
  cmd.level += 1;
  saveCampaign(state);
  return { ok: true };
}
