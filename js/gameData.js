export const GENRES = [
  { id: 'action', name: 'Action', icon: '⚔️', desc: 'เน้นความมันส์และระบบต่อสู้', ideal: { code: 0.45, art: 0.35, design: 0.20 } },
  { id: 'rpg', name: 'RPG', icon: '🧙', desc: 'เนื้อเรื่องเข้มข้น พัฒนาตัวละคร', ideal: { code: 0.30, art: 0.30, design: 0.40 } },
  { id: 'sim', name: 'Simulation', icon: '🏡', desc: 'จำลองชีวิต/บริหาร ระบบลึก', ideal: { code: 0.40, art: 0.20, design: 0.40 } },
  { id: 'puzzle', name: 'Puzzle', icon: '🧩', desc: 'ลับสมอง เล่นเพลินทุกวัย', ideal: { code: 0.35, art: 0.25, design: 0.40 } },
  { id: 'strategy', name: 'Strategy', icon: '♟️', desc: 'วางแผนกลยุทธ์และจัดการทรัพยากร', ideal: { code: 0.45, art: 0.20, design: 0.35 } }
];

export const THEMES = [
  { id: 'fantasy', name: 'Fantasy', icon: '🐉', synergy: ['rpg', 'strategy'] },
  { id: 'scifi', name: 'Sci-Fi', icon: '🚀', synergy: ['action', 'strategy', 'sim'] },
  { id: 'cyberpunk', name: 'Cyberpunk', icon: '🌆', synergy: ['action', 'rpg'] },
  { id: 'life', name: 'Cozy Life', icon: '☕', synergy: ['sim', 'puzzle'] },
  { id: 'horror', name: 'Horror', icon: '👻', synergy: ['action', 'puzzle'] }
];

export const PLATFORMS = [
  { id: 'mobile', name: 'Mobile', icon: '📱', devCost: 3500, reach: 1.15 },
  { id: 'pc', name: 'PC Steam', icon: '💻', devCost: 5000, reach: 1.05 },
  { id: 'console', name: 'Console', icon: '🎮', devCost: 9000, reach: 1.4 }
];

export const OFFICE_TIERS = [
  { tier: 1, name: 'Cozy Starter Room', capacity: 2, upgradeCost: 0, perks: 'โต๊ะ 2 ตัว • มุมกาแฟเริ่มต้น' },
  { tier: 2, name: 'Indie Cozy Studio', capacity: 4, upgradeCost: 35000, perks: 'โต๊ะ 4 ตัว • โซฟาพักผ่อนฟื้นพลังงานไวขึ้น' },
  { tier: 3, name: 'AAA Creative Floor', capacity: 6, upgradeCost: 95000, perks: 'โต๊ะ 6 ตัว • ขยายสตูดิโอเต็มรูปแบบ' }
];

export const HIRE_CANDIDATES = [
  { id: 'prog1', name: 'ต้น', role: 'Programmer', avatar: '🧑‍💻', hireCost: 8000, salary: 1200, code: 3, art: 1, design: 1, level: 1, energy: 100, shirtColor: '#3b82f6' },
  { id: 'art1', name: 'มายด์', role: '3D Artist', avatar: '👩‍🎨', hireCost: 8500, salary: 1250, code: 1, art: 3, design: 1, level: 1, energy: 100, shirtColor: '#ec4899' },
  { id: 'des1', name: 'เจมส์', role: 'Game Designer', avatar: '🧠', hireCost: 9000, salary: 1300, code: 1, art: 1, design: 3, level: 1, energy: 100, shirtColor: '#10b981' },
  { id: 'prog2', name: 'นนท์', role: 'Senior Dev', avatar: '⚡', hireCost: 18000, salary: 2200, code: 5, art: 1, design: 2, level: 2, energy: 100, shirtColor: '#6366f1' },
  { id: 'art2', name: 'ฟ้า', role: 'Lead Artist', avatar: '✨', hireCost: 18500, salary: 2200, code: 1, art: 5, design: 2, level: 2, energy: 100, shirtColor: '#f43f5e' }
];

export const CONTRACTS = [
  { id: 'c1', title: 'ทำ UI เมนูให้เกมอินดี้', icon: '🎨', reward: 4500, energyCost: 15, desc: 'งานด่วนรับเงินทันที ใช้พลังงานทีมเล็กน้อย' },
  { id: 'c2', title: 'ช่วยแก้บั๊กฟิสิกส์ 3D', icon: '🛠️', reward: 7500, energyCost: 22, desc: 'งานแก้บั๊กเฉพาะทาง ได้เงินดีและได้แฟนคลับ +15' },
  { id: 'c3', title: 'ออกแบบด่าน Demo งานเกม', icon: '🗺️', reward: 11000, energyCost: 30, desc: 'งานใหญ่ค่าตอบแทนสูง เหมาะกับทีมที่พร้อมลุย' }
];

export const CRITICS = [
  { name: 'PixelWeekly', quoteGood: 'ระบบเกมลื่นไหลและมีเสน่ห์มาก!', quoteMid: 'เล่นเพลินดี แต่ยังปรับปรุงบั๊กได้อีก', quoteBad: 'ยังไม่ค่อยลงตัวในหลายจุด' },
  { name: 'CozyGamerTH', quoteGood: 'งานภาพน่ารัก อบอุ่น เล่นได้ทั้งวัน!', quoteMid: 'ไอเดียดี น่าติดตามผลงานต่อไป', quoteBad: 'ขาดความแปลกใหม่ไปหน่อย' },
  { name: 'IndieRadar', quoteGood: 'เกมอินดี้คุณภาพเยี่ยมแห่งปี!', quoteMid: 'สมดุลเกมพอใช้ได้ คุ้มค่าราคา', quoteBad: 'บั๊กค่อนข้างเยอะในวันเปิดตัว' },
  { name: 'MetaPlay', quoteGood: 'ห้ามพลาดสำหรับสายนี้!', quoteMid: 'สนุกตามมาตรฐาน แต่ยังไม่ว้าว', quoteBad: 'ควรใช้เวลาพัฒนาเพิ่มอีกนิด' }
];
