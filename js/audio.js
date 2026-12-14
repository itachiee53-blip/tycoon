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
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    return this.muted;
  }

  toggleVoice() {
    this.voiceOn = !this.voiceOn;
    return this.voiceOn;
  }

  speakWord(word) {
    if (this.muted || !this.voiceOn || !word || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-US';
      u.rate = 0.92;
      u.pitch = 1.0;
      u.volume = 0.95;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  tone(freq, dur = 0.1, type = 'triangle', vol = 0.08, endFreq = null, delay = 0) {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  noise(dur = 0.1, vol = 0.08, cutoff = 1400, delay = 0) {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  shoot(weaponId = 'pistol') {
    if (weaponId === 'shotgun') {
      this.noise(0.18, 0.16, 950);
      this.tone(170, 0.16, 'square', 0.1, 48);
    } else if (weaponId === 'rifle') {
      this.noise(0.08, 0.1, 2200);
      this.tone(420, 0.075, 'sawtooth', 0.075, 130);
    } else if (weaponId === 'sniper') {
      this.noise(0.22, 0.17, 2800);
      this.tone(680, 0.19, 'sawtooth', 0.11, 75);
    } else if (weaponId === 'plasma') {
      this.tone(880, 0.1, 'sawtooth', 0.08, 220);
      this.tone(440, 0.11, 'sine', 0.07, 150);
    } else {
      this.noise(0.075, 0.09, 1800);
      this.tone(520, 0.08, 'triangle', 0.085, 145);
    }
  }

  reload() {
    this.tone(320, 0.05, 'square', 0.045, 220, 0);
    this.tone(480, 0.06, 'triangle', 0.05, 620, 0.18);
  }

  emptyClick() {
    this.tone(780, 0.03, 'square', 0.04, 420);
  }

  ricochet() {
    this.tone(1350, 0.09, 'sine', 0.055, 580);
  }

  hitCorrect(isBullseye = false) {
    this.tone(660, 0.07, 'sine', 0.08, 740, 0);
    this.tone(990, 0.11, 'sine', 0.085, isBullseye ? 1320 : 1080, 0.05);
  }

  headshot() {
    this.noise(0.07, 0.08, 2500);
    this.tone(1180, 0.11, 'triangle', 0.09, 1560);
  }

  hitWrong() {
    this.tone(185, 0.16, 'sawtooth', 0.09, 110, 0);
    this.tone(140, 0.18, 'sawtooth', 0.09, 85, 0.08);
  }

  explosion() {
    this.noise(0.45, 0.22, 680);
    this.tone(120, 0.4, 'sawtooth', 0.14, 32);
  }

  hurt() {
    this.noise(0.14, 0.12, 600);
    this.tone(150, 0.16, 'square', 0.095, 65);
  }

  bossSiren() {
    this.tone(340, 0.38, 'sawtooth', 0.09, 620, 0);
    this.tone(620, 0.38, 'sawtooth', 0.09, 340, 0.38);
    this.tone(340, 0.42, 'sawtooth', 0.095, 660, 0.78);
  }

  waveClear() {
    this.tone(523, 0.1, 'triangle', 0.08, null, 0);
    this.tone(659, 0.1, 'triangle', 0.08, null, 0.09);
    this.tone(784, 0.14, 'triangle', 0.09, null, 0.18);
    this.tone(1046, 0.22, 'sine', 0.095, null, 0.28);
  }
}

export const sfx = new ShooterAudio();
