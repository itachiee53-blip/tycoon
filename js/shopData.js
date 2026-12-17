/**
 * Shop Catalog & Persistent Player Loadout / Economy
 * - Unmodified Kenney Blocky Characters 2.0 (GLB + Native Textures)
 * - Standalone Blender Modular Armor Sets fitted over Kenney characters
 * - 3D Low-Poly Weapons with Realistic SFX
 */

export const SAVE_STORAGE_KEY = 'zombie_word_shooter_save_v2';

export const SHOP_CHARACTERS = [
  { id: 'char_b', name: 'นักสู้ฮู้ดแดง',     price: 0,    glb: 'assets/models/characters/character-b.glb', thumb: 'assets/ui/thumbs/char_b.png', color: '#e63946', desc: 'ตัวละครเริ่มต้น คล่องแคล่วพร้อมลุย' },
  { id: 'char_c', name: 'เกมเมอร์เสื้อเขียว',  price: 250,  glb: 'assets/models/characters/character-c.glb', thumb: 'assets/ui/thumbs/char_c.png', color: '#52b788', desc: 'หนุ่มเกมเมอร์ลายจอย เอาตัวรอดเก่ง' },
  { id: 'char_e', name: 'สาวสตรีทเสื้อม่วง',   price: 300,  glb: 'assets/models/characters/character-e.glb', thumb: 'assets/ui/thumbs/char_e.png', color: '#9d4edd', desc: 'สาวแกร่งสายลุยประจำย่านชานเมือง' },
  { id: 'char_f', name: 'สาวลุคมินต์',        price: 300,  glb: 'assets/models/characters/character-f.glb', thumb: 'assets/ui/thumbs/char_f.png', color: '#4ecdc4', desc: 'ปราดเปรียว เคลื่อนไหวเร็ว' },
  { id: 'char_m', name: 'หนุ่มนักสำรวจ',      price: 350,  glb: 'assets/models/characters/character-m.glb', thumb: 'assets/ui/thumbs/char_m.png', color: '#40916c', desc: 'นักเดินป่าผู้ชำนาญการเอาตัวรอด' },
  { id: 'char_k', name: 'ช่างสนามเสื้อแดง',   price: 400,  glb: 'assets/models/characters/character-k.glb', thumb: 'assets/ui/thumbs/char_k.png', color: '#e76f51', desc: 'ช่างซ่อมบำรุงและสร้างป้อมปืน' },
  { id: 'char_a', name: 'หนุ่มผ้ากันเปื้อนส้ม', price: 400,  glb: 'assets/models/characters/character-a.glb', thumb: 'assets/ui/thumbs/char_a.png', color: '#f4a261', desc: 'พ่อครัวใจถึง จับปืนสู้ซอมบี้' },
  { id: 'char_j', name: 'ตำรวจเมืองร้าง',     price: 450,  glb: 'assets/models/characters/character-j.glb', thumb: 'assets/ui/thumbs/char_j.png', color: '#1d3557', desc: 'เจ้าหน้าที่ตำรวจผู้ปกป้องด่านหน้า' },
  { id: 'char_i', name: 'คุณหมอสนาม',         price: 450,  glb: 'assets/models/characters/character-i.glb', thumb: 'assets/ui/thumbs/char_i.png', color: '#caf0f8', desc: 'แพทย์สนามชุดกาวน์พร้อมชุดปฐมพยาบาล' },
  { id: 'char_p', name: 'กัปตันตาเดียว',      price: 550,  glb: 'assets/models/characters/character-p.glb', thumb: 'assets/ui/thumbs/char_p.png', color: '#3a86ff', desc: 'โจรสลัดสุดเก๋า ผ้าคาดตาสุดเท่' },
  { id: 'char_q', name: 'สายลับชุดสูทดำ',     price: 750,  glb: 'assets/models/characters/character-q.glb', thumb: 'assets/ui/thumbs/char_q.png', color: '#2b2d42', desc: 'เอเจนต์สูทดำเนคไทแดง มาดนิ่ง' },
  { id: 'char_r', name: 'นินจาเงาดำ',        price: 950,  glb: 'assets/models/characters/character-r.glb', thumb: 'assets/ui/thumbs/char_r.png', color: '#343a40', desc: 'นินจาลับ รวดเร็วและแม่นยำ' },
  { id: 'char_d', name: 'หุ่นทดสอบนิรภัย',    price: 1100, glb: 'assets/models/characters/character-d.glb', thumb: 'assets/ui/thumbs/char_d.png', color: '#ffb703', desc: 'หุ่นทดสอบเหลือง-ดำ ถึกทนสุดปั่น' },
  { id: 'char_g', name: 'ไซเบอร์บอทแดง',     price: 1400, glb: 'assets/models/characters/character-g.glb', thumb: 'assets/ui/thumbs/char_g.png', color: '#ef233c', desc: 'หุ่นยนต์รบแกนพลังงานสีแดง' },
  { id: 'char_h', name: 'ไซเบอร์บอทม่วง',    price: 1400, glb: 'assets/models/characters/character-h.glb', thumb: 'assets/ui/thumbs/char_h.png', color: '#7209b7', desc: 'หุ่นยนต์รบเทคโนโลยีล้ำยุค' },
];

export const SHOP_ARMORS = [
  { id: 'none',       name: 'ไม่สวมเกราะ',      price: 0,    hpBonus: 0,   glb: null,                                        thumb: 'assets/ui/thumbs/armor_none.png',       badge: 'คล่องตัว 100%',  desc: 'โชว์ตัวละครเดิมเต็มตัว ไม่มีน้ำหนักถ่วง' },
  { id: 'scout',      name: 'เกราะลาดตระเวน',    price: 400,  hpBonus: 35,  glb: 'assets/models/armor/armor_scout.glb',       thumb: 'assets/ui/thumbs/armor_scout.png',      badge: '+35 HP เกราะ',  desc: 'หมวกแก๊ปทหาร + เสื้อเกราะสนาม + เป้หลัง' },
  { id: 'tactical',   name: 'เกราะ SWAT ยุทธวิธี', price: 750,  hpBonus: 80,  glb: 'assets/models/armor/armor_tactical.glb',    thumb: 'assets/ui/thumbs/armor_tactical.png',   badge: '+80 HP เกราะ',  desc: 'หมวกนิรภัย + แว่นกันกระสุน + เกราะเคฟลาร์' },
  { id: 'juggernaut', name: 'เกราะหนักแนวหน้า',  price: 1300, hpBonus: 150, glb: 'assets/models/armor/armor_juggernaut.glb',  thumb: 'assets/ui/thumbs/armor_juggernaut.png', badge: '+150 HP เกราะ', desc: 'หมวกเกราะปราบจลาจล + เกราะไหล่ไทเทเนียม' },
  { id: 'cyber',      name: 'เกราะไซเบอร์เอ็กโซ', price: 1900, hpBonus: 240, glb: 'assets/models/armor/armor_cyber.glb',       thumb: 'assets/ui/thumbs/armor_cyber.png',      badge: '+240 HP เกราะ', desc: 'หมวกจอ HUD นีออน + แกนพลังงาน + ไอพ่น' },
];

export const SHOP_WEAPONS = [
  {
    id: 'pistol',
    name: 'ปืนพก 9mm ยุทธวิธี',
    price: 0,
    glb: 'assets/models/weapons/gun_pistol.glb',
    thumb: 'assets/ui/thumbs/weapon_pistol.png',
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
    thumb: 'assets/ui/thumbs/weapon_smg.png',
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
    thumb: 'assets/ui/thumbs/weapon_shotgun.png',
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
    thumb: 'assets/ui/thumbs/weapon_rifle.png',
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
    thumb: 'assets/ui/thumbs/weapon_sniper.png',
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
    equippedChar: 'char_b',
    equippedArmor: 'none',
    equippedWeapon: 'pistol',
    ownedChars: ['char_b'],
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
      equippedChar: SHOP_CHARACTERS.some(c => c.id === parsed.equippedChar) ? parsed.equippedChar : def.equippedChar,
      equippedArmor: SHOP_ARMORS.some(a => a.id === parsed.equippedArmor) ? parsed.equippedArmor : def.equippedArmor,
      equippedWeapon: SHOP_WEAPONS.some(w => w.id === parsed.equippedWeapon) ? parsed.equippedWeapon : def.equippedWeapon,
      ownedChars: Array.isArray(parsed.ownedChars) ? [...new Set(['char_b', ...parsed.ownedChars])] : def.ownedChars,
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
