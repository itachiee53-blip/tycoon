// Built-in Vocabulary transcribed from "Super Easy อังกฤษ - ไทย 6,000 คำ" (Pages 31–33)
export const BOOK_VOCAB_GROUPS = [
  {
    id: 'all',
    name: 'ทั้งหมด (หน้า 31–33)',
    get words() {
      return [...VOCAB_P31, ...VOCAB_P32, ...VOCAB_P33];
    }
  },
  { id: 'p31', name: 'หน้า 31 (A)', words: [] },
  { id: 'p32', name: 'หน้า 32 (A)', words: [] },
  { id: 'p33', name: 'หน้า 33 (A)', words: [] }
];

const VOCAB_P31 = [
  { en: 'a, A', speak: 'A', reading: 'เอ', pos: 'n.', th: 'ตัวอักษรอังกฤษตัวที่ 1' },
  { en: 'a.m.', speak: 'A M', reading: 'เอ.เอ็ม. (แอนทีเมริเดียม)', pos: 'adv.', th: 'เวลาตั้งแต่เที่ยงคืนถึงเที่ยงวัน' },
  { en: 'abbey', speak: 'abbey', reading: 'แอบบีย์', pos: 'n.', th: 'วัด, โบสถ์' },
  { en: 'abbot', speak: 'abbot', reading: 'แอบบอท', pos: 'n.', th: 'เจ้าอาวาส' },
  { en: 'abduct', speak: 'abduct', reading: 'แอบดัคท์', pos: 'v.', th: 'ลักพาตัว' },
  { en: 'abet', speak: 'abet', reading: 'อะเบท', pos: 'v.', th: 'ยุยง, เป่าหู' },
  { en: 'ability', speak: 'ability', reading: 'อะบิลิที', pos: 'n.', th: 'ความสามารถ' },
  { en: 'able', speak: 'able', reading: 'เอเบิล', pos: 'adj.', th: 'สามารถ' },
  { en: 'aboard', speak: 'aboard', reading: 'อะบอร์ด', pos: 'adj./adv.', th: 'บนรถ, บนเรือ' },
  { en: 'abolish', speak: 'abolish', reading: 'อะบอลิช', pos: 'v.', th: 'ยกเลิก' },
  { en: 'about', speak: 'about', reading: 'อะเบาท์', pos: 'prep.', th: 'เกี่ยวกับ' },
  { en: 'above', speak: 'above', reading: 'อะเบิฟ', pos: 'prep.', th: 'เหนือ, ด้านบน' },
  { en: 'abrasion', speak: 'abrasion', reading: 'อะเบรเชิน', pos: 'n.', th: 'แผลถลอก' },
  { en: 'abrasive paper', speak: 'abrasive paper', reading: 'อะเบรซิฟ เพเพอร์', pos: 'n.', th: 'กระดาษทราย' },
  { en: 'absence', speak: 'absence', reading: 'แอบเซินซ์', pos: 'n.', th: 'การไม่มา' },
  { en: 'absent', speak: 'absent', reading: 'แอบเซินท์', pos: 'adj.', th: 'ขาด (เรียน, งาน)' },
  { en: 'absentee', speak: 'absentee', reading: 'แอบเซินที', pos: 'n.', th: 'ผู้ที่ไม่มา' },
  { en: 'absolute', speak: 'absolute', reading: 'แอบโซลูท', pos: 'adj.', th: 'เด็ดขาด, สมบูรณ์' }
];

const VOCAB_P32 = [
  { en: 'absolutely', speak: 'absolutely', reading: 'แอบโซลูทลี', pos: 'adv.', th: 'อย่างเด็ดขาด, โดยสมบูรณ์' },
  { en: 'absorb', speak: 'absorb', reading: 'แอบซอร์บ', pos: 'v.', th: 'ดูดซับ' },
  { en: 'abstract', speak: 'abstract', reading: 'แอบสแทรคท์', pos: 'n.', th: 'นามธรรม' },
  { en: 'abuse', speak: 'abuse', reading: 'อะบิวส์', pos: 'v.', th: 'ละเมิด, คุกคาม' },
  { en: 'academic', speak: 'academic', reading: 'อะแคเดมิค', pos: 'adj.', th: 'เชิงวิชาการ' },
  { en: 'academy', speak: 'academy', reading: 'อะแคเดมี', pos: 'n.', th: 'สถาบันการศึกษา' },
  { en: 'accelerate', speak: 'accelerate', reading: 'แอคเซเลอเรท', pos: 'v.', th: 'เร่งความเร็ว' },
  { en: 'accelerator', speak: 'accelerator', reading: 'แอคเซเลอเรเทอร์', pos: 'n.', th: 'คันเร่ง' },
  { en: 'accent', speak: 'accent', reading: 'แอคเซินท์', pos: 'n.', th: 'สำเนียง' },
  { en: 'accept', speak: 'accept', reading: 'แอคเซพท์', pos: 'v.', th: 'ยอมรับ' },
  { en: 'acceptable', speak: 'acceptable', reading: 'แอคเซพทะเบิล', pos: 'adj.', th: 'ที่ยอมรับได้' },
  { en: 'access', speak: 'access', reading: 'แอคเซส', pos: 'v.', th: 'เข้าถึง' },
  { en: 'accident', speak: 'accident', reading: 'แอคซิเดินท์', pos: 'n.', th: 'อุบัติเหตุ' },
  { en: 'accompany', speak: 'accompany', reading: 'อะคอมพะนี', pos: 'v.', th: 'ไปด้วยกัน' },
  { en: 'accomplish', speak: 'accomplish', reading: 'อะคอมพลิช', pos: 'v.', th: 'ทำให้สำเร็จ' },
  { en: 'accord', speak: 'accord', reading: 'แอคคอร์ด', pos: 'v.', th: 'สอดคล้อง' },
  { en: 'accordion', speak: 'accordion', reading: 'แอคคอร์เดียน', pos: 'n.', th: 'หีบเพลง' },
  { en: 'account', speak: 'account', reading: 'แอคเคาน์ท', pos: 'n.', th: 'บัญชี' },
  { en: 'account name', speak: 'account name', reading: 'แอคเคาน์ท เนม', pos: 'n.', th: 'ชื่อบัญชี' },
  { en: 'account number', speak: 'account number', reading: 'แอคเคาน์ท นัมเบอร์', pos: 'n.', th: 'เลขที่บัญชี' }
];

const VOCAB_P33 = [
  { en: 'accountant', speak: 'accountant', reading: 'แอคเคาน์เทินท์', pos: 'n.', th: 'นักบัญชี' },
  { en: 'accuracy', speak: 'accuracy', reading: 'แอคคิวเรซี', pos: 'n.', th: 'ความถูกต้อง' },
  { en: 'accurate', speak: 'accurate', reading: 'แอคคิวเรท', pos: 'adj.', th: 'ถูกต้อง' },
  { en: 'accuse', speak: 'accuse', reading: 'อะคิวส์', pos: 'v.', th: 'กล่าวโทษ' },
  { en: 'accustom', speak: 'accustom', reading: 'อะคัสเทิม', pos: 'v.', th: 'คุ้นเคย, เคยชิน' },
  { en: 'ache', speak: 'ache', reading: 'เอค', pos: 'n.', th: 'อาการปวด' },
  { en: 'achieve', speak: 'achieve', reading: 'อะชีฟ', pos: 'v.', th: 'บรรลุ' },
  { en: 'achievement', speak: 'achievement', reading: 'อะชีฟเมินท์', pos: 'n.', th: 'ความสำเร็จ' },
  { en: 'acid', speak: 'acid', reading: 'แอซิด', pos: 'n.', th: 'กรด' },
  { en: 'acknowledge', speak: 'acknowledge', reading: 'อิคนอลิจ', pos: 'v.', th: 'ยอมรับ, รับรู้' },
  { en: 'acne', speak: 'acne', reading: 'แอคนี', pos: 'n.', th: 'สิว' },
  { en: 'acoustic', speak: 'acoustic', reading: 'อะคูสติค', pos: 'adj.', th: 'เกี่ยวกับเสียง' },
  { en: 'acoustic guitar', speak: 'acoustic guitar', reading: 'อะคูสติค กีทาร์', pos: 'n.', th: 'กีตาร์โปร่ง' },
  { en: 'acquire', speak: 'acquire', reading: 'แอคไควร์', pos: 'v.', th: 'ได้มา, ได้รับ' },
  { en: 'acrobat', speak: 'acrobat', reading: 'อะโครแบท', pos: 'n.', th: 'นักกายกรรม' },
  { en: 'across', speak: 'across', reading: 'อะครอส', pos: 'prep.', th: 'ตรงข้าม' },
  { en: 'act', speak: 'act', reading: 'แอคท์', pos: 'v.', th: 'แสดง, กระทำ' },
  { en: 'action', speak: 'action', reading: 'แอคเชิน', pos: 'n.', th: 'การกระทำ' },
  { en: 'activate', speak: 'activate', reading: 'แอคทิเวท', pos: 'v.', th: 'เปิดใช้งาน' },
  { en: 'active', speak: 'active', reading: 'แอคทิฟ', pos: 'adj.', th: 'กระตือรือร้น' },
  { en: 'actively', speak: 'actively', reading: 'แอคทิฟลี', pos: 'adv.', th: 'อย่างกระฉับกระเฉง' },
  { en: 'activity', speak: 'activity', reading: 'แอคทิวิที', pos: 'n.', th: 'กิจกรรม' }
];

BOOK_VOCAB_GROUPS[1].words = VOCAB_P31;
BOOK_VOCAB_GROUPS[2].words = VOCAB_P32;
BOOK_VOCAB_GROUPS[3].words = VOCAB_P33;

export const ALL_VOCAB_WORDS = [...VOCAB_P31, ...VOCAB_P32, ...VOCAB_P33];
