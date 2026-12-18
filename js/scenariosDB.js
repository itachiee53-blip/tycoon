/**
 * Real-Life Interactive Dialogue Scenarios (Speaking & Context Practice)
 */

export const DIALOGUE_SCENARIOS = [
  {
    id: 'cafe',
    title: 'ร้านกาแฟ',
    enTitle: 'Ordering Coffee',
    icon: 'coffee',
    level: 'A1',
    pro: false,
    turns: [
      {
        npc: 'Hi there! What can I get for you today?',
        npcTh: 'สวัสดีครับ วันนี้รับอะไรดีครับ',
        promptTh: 'สั่งลาเต้เย็นหวานน้อย 1 แก้ว',
        answer: 'Could I have an iced latte with less sugar, please?',
        keywords: ['iced latte', 'less sugar', 'please'],
        choices: [
          'Could I have an iced latte with less sugar, please?',
          'Where is the nearest subway station?',
          'I would like to check out of my room.',
        ],
      },
      {
        npc: 'Sure! Would you like that for here or to go?',
        npcTh: 'ได้เลยครับ ทานที่นี่หรือกลับบ้านครับ',
        promptTh: 'บอกว่ารับกลับบ้านและจ่ายด้วยบัตร',
        answer: 'To go, please. Can I pay by card?',
        keywords: ['to go', 'pay', 'card'],
        choices: [
          'To go, please. Can I pay by card?',
          'I need to reschedule my appointment.',
          'The weather is quite warm today.',
        ],
      },
    ],
  },
  {
    id: 'airport',
    title: 'สนามบิน',
    enTitle: 'Airport & Hotel',
    icon: 'plane',
    level: 'A2',
    pro: false,
    turns: [
      {
        npc: 'Welcome! May I see your passport and boarding pass?',
        npcTh: 'ยินดีต้อนรับครับ ขอดูพาสปอร์ตและบอร์ดดิ้งพาสหน่อยครับ',
        promptTh: 'ยื่นให้พร้อมถามว่าขึ้นเครื่องที่เกตไหน',
        answer: 'Here you go. Which gate is my flight boarding at?',
        keywords: ['here you go', 'gate', 'flight'],
        choices: [
          'Here you go. Which gate is my flight boarding at?',
          'Can I see the dessert menu, please?',
          'I work in software engineering.',
        ],
      },
      {
        npc: 'Your flight leaves from Gate 14B in forty minutes.',
        npcTh: 'เที่ยวบินออกที่เกต 14B ในอีก 40 นาทีครับ',
        promptTh: 'ขอบคุณและถามว่าต้องเดินไปทางไหน',
        answer: 'Thank you so much. Could you tell me which way to walk?',
        keywords: ['thank you', 'which way'],
        choices: [
          'Thank you so much. Could you tell me which way to walk?',
          'Do you have this jacket in a larger size?',
          'Let us finalize the budget tomorrow.',
        ],
      },
    ],
  },
  {
    id: 'interview',
    title: 'สัมภาษณ์งาน',
    enTitle: 'Job Interview',
    icon: 'briefcase',
    level: 'B1',
    pro: false,
    turns: [
      {
        npc: 'Tell me briefly about your biggest strength at work.',
        npcTh: 'ช่วยเล่าจุดแข็งในการทำงานของคุณสั้น ๆ หน่อยครับ',
        promptTh: 'บอกว่าคุณแก้ปัญหาเก่งและทำงานเป็นทีมได้ดี',
        answer: 'I am a fast learner and collaborate well with my team.',
        keywords: ['fast learner', 'collaborate', 'team'],
        choices: [
          'I am a fast learner and collaborate well with my team.',
          'I would like a window seat if possible.',
          'Could you bring me the bill, please?',
        ],
      },
      {
        npc: 'Why are you interested in joining our company?',
        npcTh: 'ทำไมคุณถึงสนใจร่วมงานกับบริษัทเราครับ',
        promptTh: 'บอกว่าชื่นชมผลิตภัณฑ์และอยากช่วยพัฒนาให้เติบโต',
        answer: 'I admire your products and want to contribute to your growth.',
        keywords: ['admire', 'contribute', 'growth'],
        choices: [
          'I admire your products and want to contribute to your growth.',
          'My luggage did not arrive on the belt.',
          'I prefer tea over coffee in the morning.',
        ],
      },
    ],
  },
  {
    id: 'meeting',
    title: 'ประชุมงาน',
    enTitle: 'Business Sync',
    icon: 'users',
    level: 'B2',
    pro: true,
    turns: [
      {
        npc: 'Do you think we can launch the new feature by Friday?',
        npcTh: 'คุณคิดว่าเราเปิดตัวฟีเจอร์ใหม่ทันวันศุกร์ไหม',
        promptTh: 'บอกว่าถ้าจัดลำดับความสำคัญดี ก็น่าจะทันตามกำหนด',
        answer: 'If we prioritize the core tasks, that timeline is feasible.',
        keywords: ['prioritize', 'timeline', 'feasible'],
        choices: [
          'If we prioritize the core tasks, that timeline is feasible.',
          'Can I have a glass of cold water?',
          'Turn left at the next traffic light.',
        ],
      },
      {
        npc: 'Great. Could you send a summary after this call?',
        npcTh: 'เยี่ยมเลย ช่วยส่งสรุปหลังจบสายนี้ได้ไหม',
        promptTh: 'ตอบรับว่าจะส่งอีเมลสรุปพร้อมแผนถัดไปทันที',
        answer: 'Certainly. I will share a concise recap with our next steps.',
        keywords: ['certainly', 'concise', 'next steps'],
        choices: [
          'Certainly. I will share a concise recap with our next steps.',
          'Where can I exchange Thai baht for dollars?',
          'I forgot my umbrella at the hotel.',
        ],
      },
    ],
  },
];
