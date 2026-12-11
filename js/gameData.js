export const GENRES = [
  { id: 'puzzle', name: 'Puzzle', icon: '🧩', starter: true, ideal: { code: 0.35, art: 0.25, design: 0.40 } },
  { id: 'sim', name: 'Simulation', icon: '🏡', starter: true, ideal: { code: 0.40, art: 0.20, design: 0.40 } },
  { id: 'action', name: 'Action', icon: '⚔️', starter: false, ideal: { code: 0.45, art: 0.35, design: 0.20 } },
  { id: 'rpg', name: 'RPG', icon: '🧙', starter: false, ideal: { code: 0.30, art: 0.30, design: 0.40 } },
  { id: 'strategy', name: 'Strategy', icon: '♟️', starter: false, ideal: { code: 0.45, art: 0.20, design: 0.35 } },
  { id: 'openworld', name: 'Open World', icon: '🌍', starter: false, ideal: { code: 0.35, art: 0.40, design: 0.25 } }
];

export const THEMES = [
  { id: 'life', name: 'Cozy Life', icon: '☕', starter: true, synergy: ['sim', 'puzzle'] },
  { id: 'fantasy', name: 'Fantasy', icon: '🐉', starter: true, synergy: ['rpg', 'strategy', 'openworld'] },
  { id: 'scifi', name: 'Sci-Fi', icon: '🚀', starter: false, synergy: ['action', 'strategy', 'sim'] },
  { id: 'cyberpunk', name: 'Cyberpunk', icon: '🌆', starter: false, synergy: ['action', 'rpg', 'openworld'] },
  { id: 'horror', name: 'Horror', icon: '👻', starter: false, synergy: ['action', 'puzzle'] },
  { id: 'mecha', name: 'Mecha', icon: '🤖', starter: false, synergy: ['action', 'strategy'] }
];

export const PLATFORMS = [
  { id: 'mobile', name: 'Mobile', icon: '📱', starter: true, devCost: 3000, reach: 1.0 },
  { id: 'pc', name: 'PC Steam', icon: '💻', starter: false, devCost: 6000, reach: 1.35 },
  { id: 'console', name: 'Console', icon: '🎮', starter: false, devCost: 11000, reach: 1.75 },
  { id: 'vr', name: 'VR Headset', icon: '🥽', starter: false, devCost: 16000, reach: 2.2 }
];

export const ENGINES = [
  { level: 1, name: 'Engine v1: Indie 2D', mult: 1.0, scoreBonus: 0 },
  { level: 2, name: 'Engine v2: Cozy 3D', mult: 1.3, scoreBonus: 0.6 },
  { level: 3, name: 'Engine v3: Ray-Traced AAA', mult: 1.65, scoreBonus: 1.2 },
  { level: 4, name: 'Engine v4: Next-Gen AI', mult: 2.1, scoreBonus: 1.8 }
];

export const RESEARCH_ITEMS = [
  { id: 'plat_pc', type: 'platform', target: 'pc', name: 'ปลดล็อก PC Steam', icon: '💻', rpCost: 15, cashCost: 4000, desc: 'ขยายตลาดสู่ PC ยอดขายสูงขึ้น 35%' },
  { id: 'gen_action', type: 'genre', target: 'action', name: 'แนวเกม Action', icon: '⚔️', rpCost: 12, cashCost: 2500, desc: 'สร้างเกมแอ็กชันสุดมันส์' },
  { id: 'gen_rpg', type: 'genre', target: 'rpg', name: 'แนวเกม RPG', icon: '🧙', rpCost: 18, cashCost: 3500, desc: 'สร้างเกม RPG เนื้อเรื่องเข้มข้น' },
  { id: 'thm_scifi', type: 'theme', target: 'scifi', name: 'ธีม Sci-Fi', icon: '🚀', rpCost: 14, cashCost: 2500, desc: 'เข้าคู่ได้ดีกับ Action / Sim / Strategy' },
  { id: 'eng_2', type: 'engine', target: 2, name: 'Engine v2: Cozy 3D', icon: '🧊', rpCost: 25, cashCost: 12000, desc: 'เพิ่มความเร็วพัฒนา +30% และโบนัสคะแนนรีวิว' },
  { id: 'gen_strategy', type: 'genre', target: 'strategy', name: 'แนวเกม Strategy', icon: '♟️', rpCost: 22, cashCost: 4500, desc: 'สร้างเกมวางแผนกลยุทธ์ระดับโปร' },
  { id: 'thm_cyber', type: 'theme', target: 'cyberpunk', name: 'ธีม Cyberpunk', icon: '🌆', rpCost: 24, cashCost: 5000, desc: 'ธีมโลกอนาคตสุดฮิต' },
  { id: 'plat_console', type: 'platform', target: 'console', name: 'ปลดล็อก Console', icon: '🎮', rpCost: 35, cashCost: 15000, desc: 'ตลาดคอนโซล ยอดขายพุ่ง 1.75x' },
  { id: 'gen_openworld', type: 'genre', target: 'openworld', name: 'แนว Open World', icon: '🌍', rpCost: 45, cashCost: 20000, desc: 'เกมโลกเปิดขนาดยักษ์' },
  { id: 'eng_3', type: 'engine', target: 3, name: 'Engine v3: Ray-Traced AAA', icon: '✨', rpCost: 55, cashCost: 38000, desc: 'ภาพสวยระดับ AAA โบนัสคะแนนรีวิว +1.2' },
  { id: 'plat_vr', type: 'platform', target: 'vr', name: 'ปลดล็อก VR Headset', icon: '🥽', rpCost: 65, cashCost: 45000, desc: 'แพลตฟอร์มยุคใหม่ ยอดขาย 2.2x' },
  { id: 'eng_4', type: 'engine', target: 4, name: 'Engine v4: Next-Gen AI', icon: '🌟', rpCost: 90, cashCost: 75000, desc: 'เอนจินขั้นสุดยอด เร็ว 2.1x + โบนัสคะแนน +1.8' }
];

export const OFFICE_TIERS = [
  { tier: 1, name: 'Cozy Starter Room', capacity: 2, upgradeCost: 0, perks: 'โต๊ะ 2 ตัว • จุดเริ่มต้นสตูดิโออินดี้' },
  { tier: 2, name: 'Indie Cozy Studio', capacity: 4, upgradeCost: 32000, perks: 'โต๊ะ 4 ตัว • โซฟาพักผ่อนฟื้นพลังงานไวขึ้น' },
  { tier: 3, name: 'Dream Creative Loft', capacity: 6, upgradeCost: 85000, perks: 'โต๊ะ 6 ตัว • ตู้เกม Arcade เพิ่มความสุขทีมงาน' },
  { tier: 4, name: 'AAA Sky Penthouse', capacity: 8, upgradeCost: 190000, perks: 'โต๊ะ 8 ตัว • สตูดิโอระดับโลกเต็มรูปแบบ' }
];

export const STAFF_TRAITS = [
  { id: 'bug_hunter', name: 'Bug Hunter', desc: 'ลดโอกาสเกิดบั๊ก 50%' },
  { id: 'fast_coder', name: 'Fast Coder', desc: 'แต้ม Code +25%' },
  { id: 'visual_genius', name: 'Visual Genius', desc: 'แต้ม Art +25%' },
  { id: 'coffee_lover', name: 'Coffee Lover', desc: 'ดื่มกาแฟฟื้นพลังงาน +70%' },
  { id: 'perfectionist', name: 'Perfectionist', desc: 'โบนัสคะแนนรีวิว +0.35' }
];

export const RIVAL_STUDIOS = [
  { studio: 'NekoSoft', titles: ['Meow Cafe Online', 'Cat Kingdom', 'Neko Drift'], baseScore: 7.4 },
  { studio: 'PixelForge', titles: ['Dungeon Spark', 'Iron Guild', 'Blade Legacy'], baseScore: 8.1 },
  { studio: 'Nova Interactive', titles: ['Starlight Odyssey', 'Orbital Frontier', 'Nebula Zero'], baseScore: 8.6 },
  { studio: 'Sunbeam Games', titles: ['Sunny Valley', 'Garden Tales', 'Cozy Harbor'], baseScore: 7.8 },
  { studio: 'KuroByte', titles: ['Neon Runner X', 'Cyber Protocol', 'Shadow Grid'], baseScore: 8.4 }
];

export const MID_DEV_CHOICES = {
  phase2: {
    title: 'เข้าสู่ Phase 2: เลือกจุดเด่นหลักของเกม!',
    desc: 'ทีมงานพร้อมใส่ฟีเจอร์พิเศษลงในตัวเกม เลือก 1 แนวทางเพื่อสร้างเอกลักษณ์:',
    options: [
      { id: 'coop', label: 'ระบบ Co-op เล่นกับเพื่อน', desc: 'Code +14 • ยอดขาย +12% (เพิ่มบั๊ก +2)', apply: (p) => { p.points.code += 14; p.bugs += 2; p.hypeMult = (p.hypeMult || 1) * 1.12; } },
      { id: 'cel', label: 'งานภาพ Stylized 3D สุดละมุน', desc: 'Art +16 • คะแนนภาพพุ่ง', apply: (p) => { p.points.art += 16; } },
      { id: 'story', label: 'เควสต์ลับ & เนื้อเรื่องตัวละคร', desc: 'Design +16 • แฟนคลับชอบมาก', apply: (p) => { p.points.design += 16; } }
    ]
  },
  phase3: {
    title: 'เข้าสู่ Phase 3: เก็บงานโค้งสุดท้าย!',
    desc: 'ใกล้เสร็จสมบูรณ์แล้ว จะเน้นเก็บรายละเอียดด้านไหนก่อนเข้าช่วง QA?',
    options: [
      { id: 'ost', label: 'เพลงประกอบ Orchestra ($1,500)', desc: 'Design +10 • Art +8 • ยอดขาย +10%', cost: 1500, apply: (p) => { p.points.design += 10; p.points.art += 8; p.hypeMult = (p.hypeMult || 1) * 1.1; } },
      { id: 'photo', label: 'เพิ่มโหมด Photo Mode', desc: 'Art +12 • แฟนคลับแชร์ต่อเยอะ', apply: (p) => { p.points.art += 12; p.hypeMult = (p.hypeMult || 1) * 1.08; } },
      { id: 'qa_push', label: 'ระดมทีมแก้บั๊กล่วงหน้า', desc: 'ลดบั๊กทันที -4 จุด (ฟรี)', apply: (p) => { p.bugs = Math.max(0, p.bugs - 4); } }
    ]
  }
};

export const HIRE_CANDIDATES = [
  { id: 'prog1', name: 'ต้น', role: 'Programmer', trait: 'fast_coder', hireCost: 7500, salary: 1100, code: 3, art: 1, design: 1, level: 1, energy: 100, shirtColor: '#3b82f6' },
  { id: 'art1', name: 'มายด์', role: '3D Artist', trait: 'visual_genius', hireCost: 8000, salary: 1150, code: 1, art: 3, design: 1, level: 1, energy: 100, shirtColor: '#ec4899' },
  { id: 'des1', name: 'เจมส์', role: 'Game Designer', trait: 'bug_hunter', hireCost: 8500, salary: 1200, code: 1, art: 1, design: 3, level: 1, energy: 100, shirtColor: '#10b981' },
  { id: 'prog2', name: 'นนท์', role: 'Senior Dev', trait: 'bug_hunter', hireCost: 18000, salary: 2100, code: 5, art: 1, design: 2, level: 2, energy: 100, shirtColor: '#6366f1' },
  { id: 'art2', name: 'ฟ้า', role: 'Lead Artist', trait: 'perfectionist', hireCost: 18500, salary: 2100, code: 1, art: 5, design: 2, level: 2, energy: 100, shirtColor: '#f43f5e' },
  { id: 'des2', name: 'พีท', role: 'Creative Director', trait: 'coffee_lover', hireCost: 26000, salary: 2900, code: 2, art: 3, design: 6, level: 3, energy: 100, shirtColor: '#8b5cf6' }
];

export const CONTRACTS = [
  { id: 'c1', title: 'ทำ UI เมนูให้เกมอินดี้', icon: '🎨', reward: 4500, rpReward: 4, energyCost: 14, desc: 'งานด่วนรับเงิน +4 RP ใช้พลังงานเล็กน้อย' },
  { id: 'c2', title: 'ช่วยแก้บั๊กฟิสิกส์ 3D', icon: '🛠️', reward: 7500, rpReward: 8, energyCost: 22, desc: 'งานเฉพาะทาง ได้เงินดี +8 RP และแฟนคลับ +20' },
  { id: 'c3', title: 'ออกแบบด่าน Demo งานเกม', icon: '🗺️', reward: 12000, rpReward: 12, energyCost: 28, desc: 'งานใหญ่ค่าตอบแทนสูง +12 RP' }
];

export const MILESTONES = [
  { id: 'm1', title: 'ปล่อยเกมแรกของสตูดิโอ', check: (s) => s.history.length >= 1, cash: 5000, rp: 15 },
  { id: 'm2', title: 'จ้างพนักงานคนที่ 2 เข้าร่วมทีม', check: (s) => s.staff.length >= 2, cash: 4000, rp: 15 },
  { id: 'm3', title: 'วิจัยปลดล็อกเทคโนโลยีแรกในศูนย์วิจัย', check: (s) => s.unlockedResearch.length >= 1, cash: 6000, rp: 20 },
  { id: 'm4', title: 'สร้างเกมที่ได้คะแนนรีวิว 7.5 ขึ้นไป', check: (s) => s.history.some((g) => g.avgScore >= 7.5), cash: 10000, rp: 25 },
  { id: 'm5', title: 'อัปเกรดเป็น Indie Cozy Studio (Tier 2)', check: (s) => s.officeTier >= 2, cash: 15000, rp: 30 },
  { id: 'm6', title: 'สะสมแฟนคลับครบ 1,500 คน', check: (s) => s.fans >= 1500, cash: 20000, rp: 35 },
  { id: 'm7', title: 'สร้างเกมระดับ Hit (คะแนน 8.5+)', check: (s) => s.history.some((g) => g.avgScore >= 8.5), cash: 35000, rp: 50 },
  { id: 'm8', title: 'อัปเกรดเป็น Dream Creative Loft (Tier 3)', check: (s) => s.officeTier >= 3, cash: 50000, rp: 60 }
];

export const RANDOM_EVENTS = [
  {
    id: 'ev_streamer',
    title: '🎥 สตรีมเมอร์ดังสนใจสตูดิโอของคุณ!',
    desc: 'สตรีมเมอร์สายเกมอินดี้ชวนส่งโค้ดเกมไปลองเล่นออกสตรีมสด คุณจะทำยังไงดี?',
    choices: [
      { label: 'ส่งโค้ด + สปอนเซอร์ ($3,000)', effect: (s) => { if (s.cash >= 3000) { s.cash -= 3000; s.fans += 260; return '🔥 กระแสแรงมาก! แฟนคลับพุ่ง +260 คน'; } s.fans += 80; return 'เงินไม่พอสปอนเซอร์ แต่สตรีมเมอร์ก็ช่วยแชร์ให้ (+80 แฟนคลับ)'; } },
      { label: 'ส่งโค้ดให้ฟรีๆ (ไม่เสียเงิน)', effect: (s) => { s.fans += 110; s.rp += 8; return '✨ ได้แฟนคลับเพิ่ม +110 คน และ +8 RP'; } }
    ]
  },
  {
    id: 'ev_gamejam',
    title: '🏆 งาน Cozy Game Jam ประจำปี!',
    desc: 'ทีมงานอยากลองเข้าร่วม Game Jam 48 ชั่วโมงเพื่อฝึกฝีมือและเก็บไอเดียใหม่ๆ',
    choices: [
      { label: 'ส่งทีมลุยเลย! (ใช้พลังงาน -15%)', effect: (s) => { s.staff.forEach((m) => (m.energy = Math.max(20, m.energy - 15))); s.rp += 22; s.fans += 90; return '💡 ได้ไอเดียเพียบ! +22 RP และ +90 แฟนคลับ'; } },
      { label: 'พักผ่อนเอาแรงดีกว่า', effect: (s) => { s.staff.forEach((m) => (m.energy = Math.min(100, m.energy + 30))); return '☕ ทีมงานสดชื่นขึ้น +30% พลังงาน!'; } }
    ]
  },
  {
    id: 'ev_investor',
    title: '💼 กองทุนเกมอินดี้เสนอทุนสนับสนุน!',
    desc: 'ผู้จัดงานเกมเห็นแววสตูดิโอของคุณ เลยเสนอทุนช่วยพัฒนาเกมให้เลือก 2 แบบ',
    choices: [
      { label: 'รับเงินทุนสด +$8,000', effect: (s) => { s.cash += 8000; return '💰 ได้รับทุนสนับสนุน +$8,000!'; } },
      { label: 'ขอรับเป็นคอร์สวิจัย +25 RP', effect: (s) => { s.rp += 25; return '🔬 ได้รับแต้มวิจัย +25 RP!'; } }
    ]
  }
];

export const CRITICS = [
  { name: 'PixelWeekly', quoteGood: 'ระบบเกมลื่นไหลและมีเสน่ห์มาก!', quoteMid: 'เล่นเพลินดี แต่ยังปรับปรุงบั๊กได้อีก', quoteBad: 'ยังไม่ค่อยลงตัวในหลายจุด' },
  { name: 'CozyGamerTH', quoteGood: 'งานภาพน่ารัก อบอุ่น เล่นได้ทั้งวัน!', quoteMid: 'ไอเดียดี น่าติดตามผลงานต่อไป', quoteBad: 'ขาดความแปลกใหม่ไปหน่อย' },
  { name: 'IndieRadar', quoteGood: 'เกมอินดี้คุณภาพเยี่ยมแห่งปี!', quoteMid: 'สมดุลเกมพอใช้ได้ คุ้มค่าราคา', quoteBad: 'บั๊กค่อนข้างเยอะในวันเปิดตัว' },
  { name: 'MetaPlay', quoteGood: 'ห้ามพลาดสำหรับสายนี้!', quoteMid: 'สนุกตามมาตรฐาน แต่ยังไม่ว้าว', quoteBad: 'ควรใช้เวลาพัฒนาเพิ่มอีกนิด' }
];
