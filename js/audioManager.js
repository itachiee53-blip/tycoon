/**
 * Game Audio Manager
 * - Realistic gunshots & reload (preloaded / pooled)
 * - Crisp Kenney UI OGG button clicks & purchases
 * - Gentle Start-Screen BGM ONLY (soft fade-in so it never startles the player)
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
      bgmVolume: 35, // 0..100, scaled to max 0.22 so Title BGM is always gentle
      sfxVolume: 75, // 0..100
    };
    this._screen = 'title';
    this._unlocked = false;

    // Web Audio API context for crisp overlapping gunshots + UI
    this._ctx = null;
    this._buffers = new Map();
    this._loadingStarted = false;

    // Title-only BGM HTMLAudioElement (gentle loop + fade)
    this._titleBgm = new Audio('assets/audio/bgm_title.mp3');
    this._titleBgm.loop = true;
    this._titleBgm.preload = 'auto';
    this._titleBgm.volume = 0;
    this._fadeRaf = null;
    this._rackTimer = null;

    this._bindUnlock();
  }

  _bindUnlock() {
    const onFirstGesture = () => {
      if (this._unlocked) return;
      this._unlocked = true;
      this._ensureCtx();
      this._preloadAll();
      if (this._screen === 'title' && this._settings.bgm) {
        this._startTitleBgmSoft();
      }
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };
    window.addEventListener('pointerdown', onFirstGesture, true);
    window.addEventListener('keydown', onFirstGesture, true);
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
      if (this._settings.bgm && this._unlocked) {
        this._startTitleBgmSoft();
      } else {
        this._fadeTitleBgmTo(0, 350, !this._settings.bgm);
      }
    }
  }

  /**
   * Controls which screen is active.
   * Per user request: Start-Screen BGM plays ONLY on 'title' (not inside 'shop' or gameplay).
   */
  setScreen(screen) {
    this._screen = screen;
    if (screen === 'title') {
      if (this._settings.bgm && this._unlocked) {
        this._startTitleBgmSoft();
      }
    } else {
      // Smoothly pause & fade out when entering Shop or Game
      this._fadeTitleBgmTo(0, 380, true);
    }
  }

  tryStartTitleMusic() {
    if (this._screen !== 'title' || !this._settings.bgm) return;
    this._ensureCtx();
    this._preloadAll();
    this._startTitleBgmSoft();
  }

  _targetBgmVol() {
    // Soft cap at 0.22 max so music is warm & atmospheric without startling anyone
    const slider = Math.max(0, Math.min(100, this._settings.bgmVolume ?? 35)) / 100;
    return Number((0.22 * slider).toFixed(4));
  }

  _startTitleBgmSoft() {
    if (!this._settings.bgm || this._screen !== 'title') return;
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
          this._fadeTitleBgmTo(target, 1600, false);
        }).catch(() => {
          // Browser blocked pre-gesture autoplay; _bindUnlock handles first click seamlessly
        });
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
    if (!this._settings.sfx) return;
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

    // Immediate fallback if decoded buffer isn't cached yet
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
        this._playBufferOrTag('gun_sniper', 0.80, 0.82); // Deeper heavy sniper crack
        break;
      case 'pistol':
      default:
        this._playBufferOrTag('gun_pistol', 0.66, jitter);
        break;
    }
  }
}

export const audioManager = new GameAudioManager();
