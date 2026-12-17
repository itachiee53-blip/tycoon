// Player-owned Custom Vocabulary Store (persisted in localStorage)
const STORE_KEY = 'zombie_word_shooter_custom_vocab_v1';

export class CustomVocabStore {
  constructor() {
    this.data = this._load();
  }

  _defaultData() {
    return {
      activeDeckId: 'deck-1',
      decks: [
        {
          id: 'deck-1',
          name: 'สมุดคำศัพท์ของฉัน (ชุดที่ 1)',
          words: []
        }
      ]
    };
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.decks) && parsed.decks.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return this._defaultData();
  }

  _save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  getDecks() {
    return this.data.decks;
  }

  getActiveDeck() {
    return (
      this.data.decks.find((d) => d.id === this.data.activeDeckId) ||
      this.data.decks[0]
    );
  }

  setActiveDeck(deckId) {
    if (this.data.decks.some((d) => d.id === deckId)) {
      this.data.activeDeckId = deckId;
      this._save();
    }
  }

  createDeck(name) {
    const clean = (name || '').trim();
    if (!clean) return null;
    const deck = {
      id: `deck-${Date.now()}`,
      name: clean,
      words: []
    };
    this.data.decks.push(deck);
    this.data.activeDeckId = deck.id;
    this._save();
    return deck;
  }

  deleteDeck(deckId) {
    if (this.data.decks.length <= 1) return false;
    this.data.decks = this.data.decks.filter((d) => d.id !== deckId);
    if (this.data.activeDeckId === deckId) {
      this.data.activeDeckId = this.data.decks[0].id;
    }
    this._save();
    return true;
  }

  addWord(deckId, en, th, reading = '') {
    const deck = this.data.decks.find((d) => d.id === deckId);
    if (!deck) return { ok: false, reason: 'ไม่พบชุดคำศัพท์' };
    const cleanEn = (en || '').trim();
    const cleanTh = (th || '').trim();
    const cleanRead = (reading || '').trim();
    if (!cleanEn || !cleanTh) {
      return { ok: false, reason: 'กรุณากรอกทั้งคำศัพท์ภาษาอังกฤษและคำแปลภาษาไทย' };
    }
    if (deck.words.some((w) => w.en.toLowerCase() === cleanEn.toLowerCase())) {
      return { ok: false, reason: `มีคำว่า "${cleanEn}" อยู่ในชุดนี้แล้ว` };
    }
    deck.words.unshift({
      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      en: cleanEn,
      th: cleanTh,
      reading: cleanRead
    });
    this._save();
    return { ok: true };
  }

  // Bulk import lines like: "apple = แอปเปิ้ล" or "brave = กล้าหาญ = เบรฟ"
  bulkAddLines(deckId, text) {
    const deck = this.data.decks.find((d) => d.id === deckId);
    if (!deck) return 0;
    const lines = (text || '').split(/\r?\n/);
    let added = 0;
    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const parts = trimmed.split(/\s*[=,|/\t]\s*/);
      if (parts.length >= 2) {
        const res = this.addWord(deckId, parts[0], parts[1], parts[2] || '');
        if (res.ok) added++;
      }
    });
    return added;
  }

  removeWord(deckId, wordId) {
    const deck = this.data.decks.find((d) => d.id === deckId);
    if (!deck) return;
    deck.words = deck.words.filter((w) => w.id !== wordId);
    this._save();
  }
}
