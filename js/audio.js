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
      this.noise(0.19, 0.16, 950);
      this.tone(165, 0.16, 'square', 0.1, 48);
    } else if (weaponId === 'rifle') {
      this.noise(0.075, 0.095, 2200);
      this.tone(410, 0.07, 'sawtooth', 0.07, 130);
    } else if (weaponId === 'sniper') {
      this.noise(0.22, 0.17, 2900);
      this.tone(690, 0.19, 'sawtooth', 0.11, 72);
    } else if (weaponId === 'plasma') {
      this.tone(860, 0.095, 'sawtooth', 0.075, 210);
      this.tone(420, 0.1, 'sine', 0.065, 140);
    } else {
      this.noise(0.07, 0.09, 1800);
      this.tone(520, 0.075, 'triangle', 0.08, 145);
    }
  }

  turretPop() {
    this.noise(0.045, 0.04, 1700);
    this.tone(620, 0.045, 'square', 0.032, 220);
  }

  electricZap() {
    this.noise(0.06, 0.045, 3400);
    this.tone(1240, 0.06, 'sawtooth', 0.04, 480);
  }

  bountyJackpot() {
    this.noise(0.16, 0.1, 2600);
    this.tone(587, 0.08, 'triangle', 0.09, null, 0);
    this.tone(880, 0.09, 'triangle', 0.095, null, 0.06);
    this.tone(1174, 0.16, 'sine', 0.1, 1396, 0.12);
  }

  reload() {
    this.tone(320, 0.05, 'square', 0.045, 220, 0);
    this.tone(490, 0.06, 'triangle', 0.05, 640, 0.18);
  }

  emptyClick() {
    this.tone(780, 0.03, 'square', 0.04, 420);
  }

  bodyHit() {
    this.noise(0.045, 0.055, 1200);
    this.tone(240, 0.045, 'triangle', 0.05, 120);
  }

  headshot() {
    this.noise(0.07, 0.085, 2600);
    this.tone(1180, 0.1, 'triangle', 0.09, 1580);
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
    this.tone(320, 0.36, 'sawtooth', 0.09, 590, 0);
    this.tone(590, 0.36, 'sawtooth', 0.09, 320, 0.36);
    this.tone(320, 0.42, 'sawtooth', 0.095, 640, 0.74);
  }

  waveClear() {
    this.tone(523, 0.1, 'triangle', 0.08, null, 0);
    this.tone(659, 0.1, 'triangle', 0.08, null, 0.09);
    this.tone(784, 0.14, 'triangle', 0.09, null, 0.18);
    this.tone(1046, 0.22, 'sine', 0.095, null, 0.28);
  }
}

export const sfx = new ShooterAudio();
