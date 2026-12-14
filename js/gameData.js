export const UNIT_CLASSES = {
  militia: {
    id: 'militia',
    name: 'อาสาสมัคร',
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
    name: 'ทหารราบโล่',
    upgradeCost: 6,
    squadSize: [8, 9, 10],
    hp: [80, 105, 130],
    dmg: [16, 21, 26],
    speed: 2.45,
    range: 0.78,
    shieldBlock: 0.85,
    knockback: 1.0,
    skill: { id: 'plunge', name: 'พุ่งกระแทก', cooldown: 14, desc: 'กระโดดพุ่งกระแทกศัตรูกระเด็น' }
  },
  archer: {
    id: 'archer',
    name: 'พลธนู',
    upgradeCost: 6,
    squadSize: [7, 8, 9],
    hp: [42, 54, 66],
    dmg: [15, 20, 26],
    speed: 2.35,
    range: 7.4,
    shieldBlock: 0.05,
    knockback: 0.55,
    skill: { id: 'volley', name: 'ฝนธนู', cooldown: 14, desc: 'ระดมยิงฝนธนูใส่พื้นที่เป้าหมาย' }
  },
  pikemen: {
    id: 'pikemen',
    name: 'พลหอกยาว',
    upgradeCost: 6,
    squadSize: [8, 9, 10],
    hp: [68, 86, 104],
    dmg: [24, 32, 42],
    speed: 1.95,
    range: 1.65,
    shieldBlock: 0.05,
    knockback: 2.2,
    skill: { id: 'charge', name: 'แทงทะลวง', cooldown: 15, desc: 'พุ่งแทงหอกทะลวงแนวไวกิ้ง' }
  }
};

export const VIKING_TYPES = {
  raider: {
    id: 'raider',
    name: 'ไวกิ้งนักปล้น',
    hp: 46,
    dmg: 11,
    speed: 1.85,
    range: 0.7,
    shieldBlock: 0.05,
    scale: 1.0,
    color: '#1e293b'
  },
  shield: {
    id: 'shield',
    name: 'ไวกิ้งโล่',
    hp: 76,
    dmg: 13,
    speed: 1.65,
    range: 0.75,
    shieldBlock: 0.82,
    scale: 1.04,
    color: '#111827'
  },
  archer: {
    id: 'archer',
    name: 'พลธนูไวกิ้ง',
    hp: 38,
    dmg: 12,
    speed: 1.75,
    range: 6.4,
    shieldBlock: 0.0,
    scale: 0.96,
    color: '#27272a'
  },
  brute: {
    id: 'brute',
    name: 'ยักษ์ไวกิ้ง',
    hp: 155,
    dmg: 26,
    speed: 1.25,
    range: 0.95,
    shieldBlock: 0.2,
    knockback: 2.5,
    scale: 1.38,
    color: '#0f172a'
  }
};

export const TRAITS = [
  { id: 'iron_skin', name: 'ผิวเหล็ก', desc: 'ลดดาเมจที่ได้รับ 20%' },
  { id: 'heavy_weapons', name: 'อาวุธหนัก', desc: 'แรงกระแทกศัตรูกระเด็น +60%' },
  { id: 'fleet_foot', name: 'ฝีเท้าไว', desc: 'เดินไวขึ้น +25%' },
  { id: 'popular', name: 'ขวัญใจชาวบ้าน', desc: 'เพิ่มจำนวนทหารในหน่วย +2 นาย' }
];

export const ISLAND_NAMES = [
  'เกาะนอร์ดฮาฟน์', 'อ่าวสกาเกอร์รัก', 'ผาคัลดอร์', 'ฟยอร์ดเหมันต์', 'เกาะซอลวิก',
  'ศิลาทมิฬ', 'เกาะน้ำค้างแข็ง', 'แหลมมังกร', 'อ่าววาฬเงิน', 'เกาะพายุคลั่ง', 'ปราการวัลฮัลลา'
];

export const COMMANDER_COLORS = ['#3b82f6', '#eab308', '#10b981', '#a855f7', '#f97316', '#ec4899'];

export const BIOMES = [
  { id: 'temperate', grass: 0x6c9652, cliff: 0x57636b, sand: 0xdecb9f, sea: 0x1a364a, sky: 0x264156 },
  { id: 'autumn', grass: 0xb27b42, cliff: 0x59575c, sand: 0xd8c198, sea: 0x1a2f40, sky: 0x383e4f },
  { id: 'winter', grass: 0xdce7ef, cliff: 0x4b5563, sand: 0xbcc7cf, sea: 0x152838, sky: 0x243849 }
];
