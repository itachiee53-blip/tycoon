class NordicAudio {
  constructor() {
    this.muted = false;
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

  tone(freq, dur = 0.12, type = 'triangle', vol = 0.08, endFreq = null) {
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

  horn() {
    // Deep Nordic War Horn
    this.tone(110, 0.85, 'sawtooth', 0.06, 98);
    this.tone(165, 0.85, 'triangle', 0.05, 147);
  }

  order() {
    this.tone(240, 0.09, 'triangle', 0.07, 320);
  }

  clash() {
    this.tone(420 + Math.random() * 240, 0.06, 'square', 0.03, 180);
  }

  bow() {
    this.tone(320, 0.07, 'sine', 0.04, 160);
  }

  splash() {
    this.tone(180, 0.16, 'sine', 0.06, 70);
  }

  coin() {
    this.tone(780, 0.08, 'sine', 0.06);
    setTimeout(() => this.tone(1040, 0.14, 'sine', 0.06), 70);
  }

  victory() {
    [220, 277, 330, 440].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.08), i * 110));
  }
}

export const sfx = new NordicAudio();
