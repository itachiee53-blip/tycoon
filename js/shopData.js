/**
 * Shop Catalog & Persistent Player Loadout / Economy
 * Modular Skins, Blender Armor Sets, and Weapons for Kenney Blocky Characters
 */

export const SAVE_STORAGE_KEY = 'zombie_word_shooter_save_v1';

export const SHOP_SKINS = [
  { id: 'hoodie_red',    name: 'ฮู้ดแดงนักสู้',     price: 0,    file: 'assets/textures/skins/skin_hoodie_red.png',    color: '#e63946', desc: 'ชุดเริ่มต้น สไตล์นักสู้เอาตัวรอด' },
  { id: 'gamer_green',   name: 'เกมเมอร์สายลุย',     price: 250,  file: 'assets/textures/skins/skin_gamer_green.png',   color: '#52b788', desc: 'เสื้อยืดเกมเมอร์คู่ใจ ลุยได้ทุกเวฟ' },
  { id: 'mint_casual',   name: 'ลุคชิลล์มินต์',     price: 250,  file: 'assets/textures/skins/skin_mint_casual.png',   color: '#4ecdc4', desc: 'คล่องตัว เบาสบาย เหมาะกับการวิ่งหลบ' },
  { id: 'street_purple', name: 'สตรีทม่วงเท่',       price: 300,  file: 'assets/textures/skins/skin_street_purple.png', color: '#9d4edd', desc: 'ชุดแฟชั่นสตรีทเอาตัวรอดในเมืองร้าง' },
  { id: 'mechanic',      name: 'ช่างสนามแนวหน้า',    price: 400,  file: 'assets/textures/skins/skin_mechanic.png',      color: '#e76f51', desc: 'ชุดช่างซ่อมฐานป้อมปืนสุดแกร่ง' },
  { id: 'doctor',        name: 'แพทย์สนาม',          price: 450,  file: 'assets/textures/skins/skin_doctor.png',        color: '#caf0f8', desc: 'ชุดกาวน์แพทย์ช่วยชีวิตผู้รอดชีวิต' },
  { id: 'police',        name: 'ตำรวจปราบจลาจล',    price: 600,  file: 'assets/textures/skins/skin_police.png',        color: '#1d3557', desc: 'เครื่องแบบตำรวจประจำเมืองร้าง' },
  { id: 'agent',         name: 'สายลับชุดสูท',       price: 800,  file: 'assets/textures/skins/skin_agent.png',         color: '#2b2d42', desc: 'สูทดำเนคไทแดง มาดนิ่งสังหารคม' },
  { id: 'ninja',         name: 'นินจาเงาดำ',        price: 1000, file: 'assets/textures/skins/skin_ninja.png',         color: '#343a40', desc: 'ชุดนินจาลับ หลบไวปานเงา' },
  { id: 'dummy',         name: 'หุ่นทดสอบนิรภัย',    price: 1200, file: 'assets/textures/skins/skin_dummy.png',         color: '#f4a261', desc: 'หุ่นทดสอบแรงกระแทกสุดปั่น' },
  { id: 'cyber_red',     name: 'ไซเบอร์บอทแดง',     price: 1500, file: 'assets/textures/skins/skin_cyber_red.png',     color: '#ef233c', desc: 'ชุดเกราะจักรกลพลังงานแดง' },
  { id: 'cyber_purple',  name: 'ไซเบอร์บอทม่วง',    price: 1500, file: 'assets/textures/skins/skin_cyber_purple.png',  color: '#7209b7', desc: 'ชุดเกราะจักรกลอนาคตสีม่วง' },
];

export const SHOP_ARMORS = [
  { id: 'none',       name: 'ไม่สวมเกราะ',      price: 0,    hpBonus: 0,   prefix: null,                badge: 'คล่องตัว 100%',   desc: 'โชว์ชุดตัวละครเต็มตัว ไม่มีน้ำหนักถ่วง' },
  { id: 'scout',      name: 'เกราะลาดตระเวน',    price: 400,  hpBonus: 35,  prefix: 'Armor_scout_',      badge: '+35 HP เกราะ',   desc: 'หมวกแก๊ปทหาร + เวสต์สนาม + เป้สัมภาระ' },
  { id: 'tactical',   name: 'เกราะ SWAT ยุทธวิธี', price: 750,  hpBonus: 80,  prefix: 'Armor_tactical_',   badge: '+80 HP เกราะ',   desc: 'หมวกนิรภัย + แว่นกันกระสุน + เกราะเคฟลาร์' },
  { id: 'juggernaut', name: 'เกราะหนักแนวหน้า',  price: 1300, hpBonus: 150, prefix: 'Armor_juggernaut_', badge: '+150 HP เกราะ',  desc: 'หมวกเกราะปราบจลาจล + เกราะไหล่ไทเทเนียม' },
  { id: 'cyber',      name: 'เกราะไซเบอร์เอ็กโซ', price: 1900, hpBonus: 240, prefix: 'Armor_cyber_',      badge: '+240 HP เกราะ',  desc: 'หมวก HUD นีออน + แกนพลังงาน + ไอพ่นหลัง' },
];

export const SHOP_WEAPONS = [
  {
    id: 'pistol',
    name: 'ปืนพก 9mm ยุทธวิธี',
    price: 0,
    glb: 'assets/models/weapons/gun_pistol.glb',
    sfx: 'gun_pistol',
    pose: 'holding-right',
    shootPose: 'holding-right-shoot',
    damage: 28,
    rpm: 280,
    mag: 12,
    rangeLabel: 'กลาง',
    desc: 'แม่นยำ รีโหลดไว พกพาสะดวก'
  },
  {
    id: 'smg',
    name: 'ปืนกลมือ SMG',
    price: 500,
    glb: 'assets/models/weapons/gun_smg.glb',
    sfx: 'gun_smg',
    pose: 'holding-right',
    shootPose: 'holding-right-shoot',
    damage: 18,
    rpm: 680,
    mag: 32,
    rangeLabel: 'ใกล้-กลาง',
    desc: 'รัวกระสุนเร็วมาก จัดการฝูงซอมบี้ประชิด'
  },
  {
    id: 'shotgun',
    name: 'ลูกซองดรัมจู่โจม',
    price: 900,
    glb: 'assets/models/weapons/gun_shotgun.glb',
    sfx: 'gun_shotgun',
    pose: 'holding-both',
    shootPose: 'holding-both-shoot',
    damage: 78,
    rpm: 95,
    mag: 8,
    rangeLabel: 'ระยะประชิด',
    desc: 'พลังทำลายล้างสูง กระจายลูกปรายแรงจัด'
  },
  {
    id: 'rifle',
    name: 'ไรเฟิลจู่โจม Carbine',
    price: 1250,
    glb: 'assets/models/weapons/gun_rifle.glb',
    sfx: 'gun_rifle',
    pose: 'holding-both',
    shootPose: 'holding-both-shoot',
    damage: 36,
    rpm: 480,
    mag: 30,
    rangeLabel: 'ไกล',
    desc: 'สมดุลทุกสถานการณ์ ยิงรัวแรงและแม่น'
  },
  {
    id: 'sniper',
    name: 'สไนเปอร์ Marksman',
    price: 1800,
    glb: 'assets/models/weapons/gun_sniper.glb',
    sfx: 'gun_sniper',
    pose: 'holding-both',
    shootPose: 'holding-both-shoot',
    damage: 135,
    rpm: 60,
    mag: 6,
    rangeLabel: 'ไกลมาก',
    desc: 'เจาะเกราะทะลุทะลวง นัดเดียวจอดระดับบอส'
  },
];

export function createDefaultSave() {
  return {
    coins: 1500,
    equippedSkin: 'hoodie_red',
    equippedArmor: 'none',
    equippedWeapon: 'pistol',
    ownedSkins: ['hoodie_red'],
    ownedArmors: ['none'],
    ownedWeapons: ['pistol'],
  };
}

export function loadPlayerSave() {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    const def = createDefaultSave();
    return {
      coins: typeof parsed.coins === 'number' ? Math.max(0, Math.round(parsed.coins)) : def.coins,
      equippedSkin: SHOP_SKINS.some(s => s.id === parsed.equippedSkin) ? parsed.equippedSkin : def.equippedSkin,
      equippedArmor: SHOP_ARMORS.some(a => a.id === parsed.equippedArmor) ? parsed.equippedArmor : def.equippedArmor,
      equippedWeapon: SHOP_WEAPONS.some(w => w.id === parsed.equippedWeapon) ? parsed.equippedWeapon : def.equippedWeapon,
      ownedSkins: Array.isArray(parsed.ownedSkins) ? [...new Set(['hoodie_red', ...parsed.ownedSkins])] : def.ownedSkins,
      ownedArmors: Array.isArray(parsed.ownedArmors) ? [...new Set(['none', ...parsed.ownedArmors])] : def.ownedArmors,
      ownedWeapons: Array.isArray(parsed.ownedWeapons) ? [...new Set(['pistol', ...parsed.ownedWeapons])] : def.ownedWeapons,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistPlayerSave(save) {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {}
}
