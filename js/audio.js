/**
 * Flagship Tactile Audio Engine
 * - Real NovelKeys Cream mechanical switch samples (4 key variations + enter + back)
 * - Real tactile UI clicks, switches, paper card flip, chime, and completion bell
 * - Native Web Speech API (en-US / en-GB, normal & slow 0.7x)
 */

const AUDIO_FILES = {
  mech1:    'assets/audio/mech_key1.wav',
  mech2:    'assets/audio/mech_key2.wav',
  mech3:    'assets/audio/mech_key3.wav',
  mech4:    'assets/audio/mech_key4.wav',
  mechEnt:  'assets/audio/mech_enter.wav',
  mechBack: 'assets/audio/mech_back.wav',
  tap:      'assets/audio/ui_tap.ogg',
  sw:       'assets/audio/ui_switch.ogg',
  pop:      'assets/audio/ui_pop.ogg',
  flip:     'assets/audio/ui_flip.ogg',
  ok:       'assets/audio/ui_success.ogg',
  err:      'assets/audio/ui_error.ogg',
  done:     'assets/audio/ui_complete.ogg',
};

const MECH_KEYS = ['mech1', 'mech2', 'mech3', 'mech4'];

class AppAudio {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.preloading = false;
    this.enabled = true;
    this.accent = 'en-US';
    this.rate = 0.92;
    this._lastMechIdx = -1;

    const unlock = () => {
      this._ensureCtx();
      this._preloadAll();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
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

  async _preloadAll() {
    if (this.preloading) return;
    this.preloading = true;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    await Promise.all(
      Object.entries(AUDIO_FILES).map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await ctx.decodeAudioData(arr);
          this.buffers.set(key, buf);
        } catch {}
      })
    );
  }

  _play(key, gain = 0.6, rate = 1.0, lowpassHz = 0) {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    this._preloadAll();
    const buf = this.buffers.get(key);

    if (ctx && buf) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        const g = ctx.createGain();
        g.gain.value = gain;

        if (lowpassHz > 0) {
          // Gentle warm low-pass filter makes mechanical keys even creamier & softer!
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.value = lowpassHz;
          src.connect(flt);
          flt.connect(g);
        } else {
          src.connect(g);
        }
        g.connect(ctx.destination);
        src.start(0);
        return;
      } catch {}
    }

    const url = AUDIO_FILES[key];
    if (url) {
      try {
        const a = new Audio(url);
        a.volume = Math.min(1, gain);
        a.playbackRate = rate;
        a.play().catch(() => {});
      } catch {}
    }
  }

  // Creamy, lubed NovelKeys Cream mechanical switch sound (never repetitive!)
  playMechKey() {
    let idx = Math.floor(Math.random() * MECH_KEYS.length);
    if (idx === this._lastMechIdx) idx = (idx + 1) % MECH_KEYS.length;
    this._lastMechIdx = idx;
    const pitch = 0.94 + Math.random() * 0.10;
    this._play(MECH_KEYS[idx], 0.72, pitch, 4200);
  }

  playMechEnter() {
    this._play('mechEnt', 0.78, 0.96, 3800);
  }

  playMechError() {
    this._play('mechBack', 0.55, 0.85, 2200);
  }

  // Studio Material Design organic UI SFX (natural 1.0x pitch, gentle volume)
  playTap()      { this._play('tap',  0.42, 1.0); }
  playSwitch()   { this._play('sw',   0.40, 1.0); }
  playPop()      { this._play('pop',  0.44, 1.0); }
  playFlip()     { this._play('flip', 0.42, 1.0); }
  playSuccess()  { this._play('ok',   0.46, 1.0); }
  playError()    { this._play('err',  0.40, 1.0); }
  playComplete() { this._play('done', 0.48, 1.0); }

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
}

export const appAudio = new AppAudio();

export function unlockAudio() {
  appAudio._ensureCtx();
  appAudio._preloadAll();
}

export const sfx = {
  tap(on = true)       { if (on) appAudio.playTap(); },
  tab(on = true)       { if (on) appAudio.playSwitch(); },
  pop(on = true)       { if (on) appAudio.playPop(); },
  flip(on = true)      { if (on) appAudio.playFlip(); },
  success(on = true)   { if (on) appAudio.playSuccess(); },
  error(on = true)     { if (on) appAudio.playError(); },
  complete(on = true)  { if (on) appAudio.playComplete(); },
  mechKey(on = true)   { if (on) appAudio.playMechKey(); },
  mechEnter(on = true) { if (on) appAudio.playMechEnter(); },
  mechBack(on = true)  { if (on) appAudio.playMechError(); },
};
