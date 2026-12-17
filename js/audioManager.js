/**
 * Game Audio Manager
 * - Realistic gunshots & reload
 * - Crisp Kenney UI OGG clicks
 * - Gentle Start-Screen BGM ONLY (stops immediately when leaving/hiding tab or closing browser!)
 */

const SFX_PATHS = {
  ui_click:         'assets/audio/ui_click.ogg',
  ui_confirm:       'assets/audio/ui_confirm.ogg',
  ui_select:        'assets/audio/ui_select.ogg',
  ui_switch:        'assets/audio/ui_switch.ogg',
  ui_open:          'assets/audio/ui_open.ogg',
  gun_pistol:       'assets/audio/gun_pistol.mp3',
  gun_smg:          'assets/audio/gun_smg.mp3',
  gun_shotgun:      'assets/audio/gun_shotgun.mp3',
  gun_shotgun_rack: 'assets/audio/gun_shotgun_rack.mp3',
  gun_rifle:        'assets/audio/gun_rifle.mp3',
  gun_sniper:       'assets/audio/gun_sniper.mp3',
  gun_reload:       'assets/audio/gun_reload.mp3',
};

class GameAudioManager {
  constructor() {
    this._settings = {
      sfx: true,
      bgm: true,
      bgmVolume: 35,
      sfxVolume: 75,
    };
    this._screen = 'title';
    this._unlocked = false;

    this._ctx = null;
    this._buffers = new Map();
    this._loadingStarted = false;

    this._titleBgm = new Audio('assets/audio/bgm_title.mp3');
    this._titleBgm.loop = true;
    this._titleBgm.preload = 'auto';
    this._titleBgm.volume = 0;
    this._fadeRaf = null;
    this._rackTimer = null;

    this._bindUnlock();
    this._bindLifecycleStop();
  }

  _bindUnlock() {
    const onFirstGesture = () => {
      if (this._unlocked) return;
      this._unlocked = true;
      this._ensureCtx();
      this._preloadAll();
      if (this._canPlayTitleMusic()) {
        this._startTitleBgmSoft();
      }
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };
    window.addEventListener('pointerdown', onFirstGesture, true);
    window.addEventListener('keydown', onFirstGesture, true);
  }

  _bindLifecycleStop() {
    const stopNow = () => {
      this._pauseTitleBgmImmediate();
      if (this._ctx && this._ctx.state === 'running') {
        this._ctx.suspend().catch(() => {});
      }
    };

    const resumeIfBack = () => {
      if (document.visibilityState === 'visible' && document.hasFocus()) {
        if (this._ctx && this._ctx.state === 'suspended') {
          this._ctx.resume().catch(() => {});
        }
        if (this._unlocked && this._canPlayTitleMusic()) {
          this._startTitleBgmSoft();
        }
      } else {
        stopNow();
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden || document.visibilityState !== 'visible') stopNow();
      else resumeIfBack();
    });
    window.addEventListener('pagehide', stopNow);
    window.addEventListener('beforeunload', stopNow);
    window.addEventListener('blur', stopNow);
    window.addEventListener('focus', resumeIfBack);
  }

  _canPlayTitleMusic() {
    return (
      this._screen === 'title' &&
      this._settings.bgm &&
      !document.hidden &&
      document.visibilityState === 'visible'
    );
  }

  _pauseTitleBgmImmediate() {
    if (this._fadeRaf) {
      cancelAnimationFrame(this._fadeRaf);
      this._fadeRaf = null;
    }
    this._titleBgm.volume = 0;
    if (!this._titleBgm.paused) {
      try { this._titleBgm.pause(); } catch {}
    }
  }

  _ensureCtx() {
    if (!this._ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this._ctx = new Ctx();
    }
    if (this._ctx && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  async _preloadAll() {
    if (this._loadingStarted) return;
    this._loadingStarted = true;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    await Promise.all(
      Object.entries(SFX_PATHS).map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await ctx.decodeAudioData(arr);
          this._buffers.set(key, buf);
        } catch {}
      })
    );
  }

  applySettings(settings) {
    if (!settings) return;
    if (typeof settings.sfx === 'boolean') this._settings.sfx = settings.sfx;
    if (typeof settings.bgm === 'boolean') this._settings.bgm = settings.bgm;
    if (typeof settings.bgmVolume === 'number') this._settings.bgmVolume = settings.bgmVolume;
    if (typeof settings.sfxVolume === 'number') this._settings.sfxVolume = settings.sfxVolume;

    if (this._screen === 'title') {
      if (this._canPlayTitleMusic() && this._unlocked) {
        this._startTitleBgmSoft();
      } else {
        this._fadeTitleBgmTo(0, 300, true);
      }
    }
  }

  setScreen(screen) {
    this._screen = screen;
    if (screen === 'title') {
      if (this._canPlayTitleMusic() && this._unlocked) {
        this._startTitleBgmSoft();
      }
    } else {
      this._fadeTitleBgmTo(0, 320, true);
    }
  }

  tryStartTitleMusic() {
    if (!this._canPlayTitleMusic()) return;
    this._ensureCtx();
    this._preloadAll();
    this._startTitleBgmSoft();
  }

  _targetBgmVol() {
    const slider = Math.max(0, Math.min(100, this._settings.bgmVolume ?? 35)) / 100;
    return Number((0.22 * slider).toFixed(4));
  }

  _startTitleBgmSoft() {
    if (!this._canPlayTitleMusic()) return;
    const target = this._targetBgmVol();
    if (target <= 0.001) {
      this._fadeTitleBgmTo(0, 250, true);
      return;
    }

    if (this._titleBgm.paused) {
      this._titleBgm.volume = 0;
      const p = this._titleBgm.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this._unlocked = true;
          if (this._canPlayTitleMusic()) {
            this._fadeTitleBgmTo(target, 1600, false);
          } else {
            this._pauseTitleBgmImmediate();
          }
        }).catch(() => {});
      }
    } else {
      this._fadeTitleBgmTo(target, 600, false);
    }
  }

  _fadeTitleBgmTo(targetVol, durationMs, pauseAtZero) {
    if (this._fadeRaf) {
      cancelAnimationFrame(this._fadeRaf);
      this._fadeRaf = null;
    }
    const startVol = this._titleBgm.volume;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / Math.max(1, durationMs));
      const eased = 1 - Math.pow(1 - t, 2);
      this._titleBgm.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));
      if (t < 1) {
        this._fadeRaf = requestAnimationFrame(step);
      } else {
        this._fadeRaf = null;
        if (pauseAtZero && targetVol <= 0.001 && !this._titleBgm.paused) {
          this._titleBgm.pause();
        }
      }
    };
    this._fadeRaf = requestAnimationFrame(step);
  }

  _playBufferOrTag(key, gain = 0.7, rate = 1.0) {
    if (!this._settings.sfx || document.hidden) return;
    const masterSfx = Math.max(0, Math.min(100, this._settings.sfxVolume ?? 75)) / 100;
    const finalGain = Math.max(0, Math.min(1, gain * masterSfx));
    if (finalGain <= 0.001) return;

    const ctx = this._ensureCtx();
    this._preloadAll();
    const buf = this._buffers.get(key);
    if (ctx && buf) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        const g = ctx.createGain();
        g.gain.value = finalGain;
        src.connect(g);
        g.connect(ctx.destination);
        src.start(0);
        return;
      } catch {}
    }

    const url = SFX_PATHS[key];
    if (url) {
      try {
        const a = new Audio(url);
        a.volume = finalGain;
        a.playbackRate = rate;
        a.play().catch(() => {});
      } catch {}
    }
  }

  playUiClick()   { this._playBufferOrTag('ui_click',   0.52, 1.0); }
  playUiSelect()  { this._playBufferOrTag('ui_select',  0.55, 1.0); }
  playUiSwitch()  { this._playBufferOrTag('ui_switch',  0.50, 1.0); }
  playUiOpen()    { this._playBufferOrTag('ui_open',    0.55, 1.0); }
  playUiConfirm() { this._playBufferOrTag('ui_confirm', 0.62, 1.0); }
  playReload()    { this._playBufferOrTag('gun_reload', 0.68, 1.0); }

  playSupportShot(kind = 'pistol') {
    if (kind === 'turret') {
      this._playBufferOrTag('gun_smg', 0.25, 1.15);
    } else {
      this._playBufferOrTag('gun_pistol', 0.26, 1.04 + Math.random() * 0.06);
    }
  }

  playWrongAnswer() {
    if (!this._settings.sfx || document.hidden) return;
    try {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {}
  }

  playGunshot(weaponId = 'pistol') {
    const jitter = 0.96 + Math.random() * 0.08;
    clearTimeout(this._rackTimer);

    switch (weaponId) {
      case 'smg':
        this._playBufferOrTag('gun_smg', 0.62, jitter);
        break;
      case 'shotgun':
        this._playBufferOrTag('gun_shotgun', 0.72, 0.95 + Math.random() * 0.05);
        this._rackTimer = setTimeout(() => {
          this._playBufferOrTag('gun_shotgun_rack', 0.60, 1.0);
        }, 280);
        break;
      case 'rifle':
        this._playBufferOrTag('gun_rifle', 0.68, jitter);
        break;
      case 'sniper':
        this._playBufferOrTag('gun_sniper', 0.80, 0.82);
        break;
      case 'pistol':
      default:
        this._playBufferOrTag('gun_pistol', 0.66, jitter);
        break;
    }
  }
}

export const audioManager = new GameAudioManager();
