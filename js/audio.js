/**
 * Minimalist Audio & English Speech Engine
 * - Native Web Speech API (en-US / en-GB, normal or slow 0.7x)
 * - Ultra-subtle tactile WebAudio micro-chimes
 */

class AppAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.accent = 'en-US';
    this.rate = 0.92;
  }

  configure({ soundEnabled, accent, speechRate }) {
    if (typeof soundEnabled === 'boolean') this.enabled = soundEnabled;
    if (accent) this.accent = accent;
    if (typeof speechRate === 'number') this.rate = speechRate;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  speak(text, slow = false) {
    if (!text || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = this.accent || 'en-US';
      u.rate = slow ? 0.66 : (this.rate || 0.92);
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find((v) => v.lang === u.lang) || voices.find((v) => v.lang.startsWith('en'));
      if (match) u.voice = match;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  _tone(freq, dur, type = 'sine', vol = 0.05, delay = 0) {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {}
  }

  playTap() {
    this._tone(520, 0.045, 'sine', 0.025);
  }

  playFlip() {
    this._tone(420, 0.05, 'triangle', 0.03);
  }

  playSuccess() {
    this._tone(587.33, 0.11, 'sine', 0.05, 0);
    this._tone(880, 0.16, 'sine', 0.055, 0.08);
  }

  playError() {
    this._tone(220, 0.12, 'triangle', 0.045, 0);
    this._tone(185, 0.16, 'triangle', 0.04, 0.09);
  }

  playComplete() {
    this._tone(523.25, 0.12, 'sine', 0.05, 0);
    this._tone(659.25, 0.12, 'sine', 0.05, 0.09);
    this._tone(783.99, 0.14, 'sine', 0.055, 0.18);
    this._tone(1046.5, 0.25, 'sine', 0.06, 0.28);
  }
}

export const appAudio = new AppAudio();
