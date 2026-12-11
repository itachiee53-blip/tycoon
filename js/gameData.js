export const GENRES = [
  { id: 'action', name: 'Action', ideal: { code: 0.45, art: 0.35, design: 0.20 } },
  { id: 'rpg', name: 'RPG', ideal: { code: 0.30, art: 0.30, design: 0.40 } },
  { id: 'sim', name: 'Simulation', ideal: { code: 0.40, art: 0.20, design: 0.40 } },
  { id: 'puzzle', name: 'Puzzle', ideal: { code: 0.35, art: 0.25, design: 0.40 } },
  { id: 'strategy', name: 'Strategy', ideal: { code: 0.45, art: 0.20, design: 0.35 } }
];

export const THEMES = [
  { id: 'fantasy', name: 'Fantasy', synergy: ['rpg', 'strategy'] },
  { id: 'scifi', name: 'Sci-Fi', synergy: ['action', 'strategy', 'sim'] },
  { id: 'cyberpunk', name: 'Cyberpunk', synergy: ['action', 'rpg'] },
  { id: 'life', name: 'Cozy Life', synergy: ['sim', 'puzzle'] },
  { id: 'horror', name: 'Horror', synergy: ['action', 'puzzle'] }
];

export const PLATFORMS = [
  { id: 'pc', name: 'PC (Steam)', devCost: 5000, reach: 1.0 },
  { id: 'mobile', name: 'Mobile (iOS/Android)', devCost: 3500, reach: 1.15 },
  { id: 'console', name: 'Console', devCost: 9000, reach: 1.35 }
];

export const OFFICE_TIERS = [
  { tier: 1, name: 'Garage / ห้องเช่าเริ่มต้น', capacity: 2, upgradeCost: 0 },
  { tier: 2, name: 'Indie Cozy Studio', capacity: 4, upgradeCost: 35000 },
  { tier: 3, name: 'AAA Creative Floor', capacity: 6, upgradeCost: 95000 }
];

export const HIRE_CANDIDATES = [
  { id: 'prog1', name: 'ต้น (Programmer)', role: 'Programmer', hireCost: 8000, salary: 1200, code: 3, art: 1, design: 1, shirtColor: '#3b82f6' },
  { id: 'art1', name: 'มายด์ (3D Artist)', role: 'Artist', hireCost: 8500, salary: 1250, code: 1, art: 3, design: 1, shirtColor: '#ec4899' },
  { id: 'des1', name: 'เจมส์ (Game Designer)', role: 'Designer', hireCost: 9000, salary: 1300, code: 1, art: 1, design: 3, shirtColor: '#10b981' },
  { id: 'prog2', name: 'นนท์ (Senior Dev)', role: 'Senior Programmer', hireCost: 18000, salary: 2200, code: 5, art: 1, design: 2, shirtColor: '#6366f1' },
  { id: 'art2', name: 'ฟ้า (Lead Artist)', role: 'Lead Artist', hireCost: 18500, salary: 2200, code: 1, art: 5, design: 2, shirtColor: '#f43f5e' }
];

export const CRITICS = [
  { name: 'PixelWeekly', quoteGood: 'ระบบเกมลื่นไหลและมีเสน่ห์มาก!', quoteMid: 'เล่นเพลินดี แต่ยังปรับปรุงบั๊กได้อีก', quoteBad: 'ยังไม่ค่อยลงตัวในหลายจุด' },
  { name: 'CozyGamerTH', quoteGood: 'งานภาพน่ารัก อบอุ่น เล่นได้ทั้งวัน!', quoteMid: 'ไอเดียดี น่าติดตามผลงานต่อไป', quoteBad: 'ขาดความแปลกใหม่ไปหน่อย' },
  { name: 'IndieRadar', quoteGood: 'เกมอินดี้คุณภาพเยี่ยมแห่งปี!', quoteMid: 'สมดุลเกมพอใช้ได้ คุ้มค่าราคา', quoteBad: 'บั๊กค่อนข้างเยอะในวันเปิดตัว' },
  { name: 'MetaPlay', quoteGood: 'ห้ามพลาดสำหรับสายนี้!', quoteMid: 'สนุกตามมาตรฐาน แต่ยังไม่ว้าว', quoteBad: 'ควรใช้เวลาพัฒนาเพิ่มอีกนิด' }
];
