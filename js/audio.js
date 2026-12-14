class ShooterAudio {
  constructor() {
    this.muted = false;
    this.voiceOn = true;
    this.ctx = null;
  }

  _ctx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  speakWord(word) {
    if (this.muted || !this.voiceOn || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-US';
      u.rate = 0.95;
      u.volume = 0.9;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  tone(freq, dur = 0.1, type = 'triangle', vol = 0.08, endFreq = null) {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  shoot(weaponId = 'pistol') {
    if (weaponId === 'laser') this.tone(920, 0.11, 'sawtooth', 0.07, 260);
    else if (weaponId === 'plasma') this.tone(440, 0.16, 'sine', 0.09, 120);
    else if (weaponId === 'shotgun') this.tone(180, 0.14, 'square', 0.09, 60);
    else this.tone(520, 0.08, 'triangle', 0.08, 160);
  }

  hitCorrect() {
    this.tone(660, 0.07, 'sine', 0.07);
    setTimeout(() => this.tone(990, 0.1, 'sine', 0.07), 55);
  }

  hitWrong() {
    this.tone(160, 0.18, 'sawtooth', 0.08, 90);
  }

  explosion() {
    this.tone(130, 0.35, 'sawtooth', 0.11, 40);
  }

  hurt() {
    this.tone(140, 0.15, 'square', 0.08, 75);
  }
}

export const sfx = new ShooterAudio();
