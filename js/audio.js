class CozyAudio {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  _ensureCtx() {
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
    return this.muted;
  }

  playTone(freq, duration = 0.09, type = 'sine', gainVal = 0.08) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  click() {
    this.playTone(540, 0.05, 'triangle', 0.06);
  }

  bubble(type) {
    if (type === 'bug') {
      this.playTone(220, 0.1, 'sawtooth', 0.035);
    } else if (type === 'fix') {
      this.playTone(680, 0.08, 'sine', 0.05);
    } else {
      const freq = type === 'code' ? 580 : type === 'art' ? 660 : 740;
      this.playTone(freq, 0.07, 'sine', 0.04);
    }
  }

  cash() {
    this.playTone(660, 0.08, 'triangle', 0.07);
    setTimeout(() => this.playTone(880, 0.12, 'triangle', 0.07), 70);
  }

  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.08), i * 95);
    });
  }
}

export const sfx = new CozyAudio();
