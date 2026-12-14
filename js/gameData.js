export const UNIT_CLASSES = {
  militia: {
    id: 'militia',
    name: 'Militia',
    thName: 'อาสาสมัคร',
    squadSize: [7, 8, 9],
    hp: [52, 65, 78],
    dmg: [11, 14, 17],
    speed: 2.35,
    range: 0.7,
    shieldBlock: 0.15,
    knockback: 0.6,
    skill: null
  },
  infantry: {
    id: 'infantry',
    name: 'Infantry',
    thName: 'ทหารราบโล่',
    upgradeCost: 6,
    squadSize: [8, 9, 10],
    hp: [80, 105, 130],
    dmg: [16, 21, 26],
    speed: 2.45,
    range: 0.78,
    shieldBlock: 0.85,
    knockback: 1.0,
    skill: { id: 'plunge', name: 'PLUNGE', cooldown: 14, desc: 'กระโดดพุ่งกระแทกศัตรูกระเด็น' }
  },
  archer: {
    id: 'archer',
    name: 'Archers',
    thName: 'พลธนู',
    upgradeCost: 6,
    squadSize: [7, 8, 9],
    hp: [42, 54, 66],
    dmg: [15, 20, 26],
    speed: 2.35,
    range: 7.4,
    shieldBlock: 0.05,
    knockback: 0.55,
    skill: { id: 'volley', name: 'VOLLEY', cooldown: 14, desc: 'ระดมยิงฝนธนูใส่พื้นที่เป้าหมาย' }
  },
  pikemen: {
    id: 'pikemen',
    name: 'Pikemen',
    thName: 'พลหอกยาว',
    upgradeCost: 6,
    squadSize: [8, 9, 10],
    hp: [68, 86, 104],
    dmg: [24, 32, 42],
    speed: 1.95,
    range: 1.65,
    shieldBlock: 0.05,
    knockback: 2.2,
    skill: { id: 'charge', name: 'PIKE CHARGE', cooldown: 15, desc: 'พุ่งแทงหอกทะลวงแนวไวกิ้ง' }
  }
};

export const VIKING_TYPES = {
  raider: {
    id: 'raider',
    name: 'Raider',
    hp: 46,
    dmg: 11,
    speed: 1.85,
    range: 0.7,
    shieldBlock: 0.05,
    scale: 1.0,
    color: '#1e293b',
    accent: '#991b1b'
  },
  shield: {
    id: 'shield',
    name: 'Shield Viking',
    hp: 76,
    dmg: 13,
    speed: 1.65,
    range: 0.75,
    shieldBlock: 0.82,
    scale: 1.04,
    color: '#111827',
    accent: '#dc2626'
  },
  archer: {
    id: 'archer',
    name: 'Viking Archer',
    hp: 38,
    dmg: 12,
    speed: 1.75,
    range: 6.4,
    shieldBlock: 0.0,
    scale: 0.96,
    color: '#27272a',
    accent: '#b91c1c'
  },
  brute: {
    id: 'brute',
    name: 'Viking Brute',
    hp: 155,
    dmg: 26,
    speed: 1.25,
    range: 0.95,
    shieldBlock: 0.2,
    knockback: 2.5,
    scale: 1.38,
    color: '#0f172a',
    accent: '#7f1d1d'
  }
};

export const TRAITS = [
  { id: 'iron_skin', name: 'Iron Skin', desc: 'ลดดาเมจที่ได้รับ 20%' },
  { id: 'heavy_weapons', name: 'Heavy Weapons', desc: 'แรงกระแทกศัตรูกระเด็น +60%' },
  { id: 'fleet_foot', name: 'Fleet of Foot', desc: 'เดินไวขึ้น +25%' },
  { id: 'popular', name: 'Popular', desc: 'เพิ่มจำนวนทหารในหน่วย +2 นาย' }
];

export const ITEMS = [
  { id: 'bomb', name: 'Bomb', desc: 'โยนระเบิดเคลียร์ไวกิ้งเป็นกลุ่ม', cost: 7 },
  { id: 'warhammer', name: 'Warhammer', desc: 'ทุบพื้นส่งคลื่นกระแทกไวกิ้งตกทะเล', cost: 7 }
];

export const ISLAND_NAMES = [
  'NORDHAVN', 'SKAGERRAK', 'KALDOR', 'VINTERFJORD', 'SOLVIK',
  'GRIMSTONE', 'FROSTHOLM', 'DRAKKEN', 'HVALVIK', 'STORMNESS', 'VALHALLA GATE'
];

export const COMMANDER_COLORS = ['#3b82f6', '#eab308', '#10b981', '#a855f7', '#f97316', '#ec4899'];

export const BIOMES = [
  { id: 'temperate', grass: 0x6f9453, cliff: 0x5d676d, sand: 0xd9c79e, sea: 0x1e384b, sky: 0x263f52 },
  { id: 'autumn', grass: 0xa67841, cliff: 0x5a585c, sand: 0xd5be96, sea: 0x1d3140, sky: 0x353b4a },
  { id: 'winter', grass: 0xd9e4ec, cliff: 0x4b5563, sand: 0xbac4cc, sea: 0x172a3a, sky: 0x253847 }
];
