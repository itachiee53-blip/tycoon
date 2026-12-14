import { sfx } from './audio.js';
import { VOCAB_PACKS, WEAPONS } from './vocabData.js';

export class ZombieWordGame {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.active = false;
    this.paused = false;
    this.packId = 'starter';
    this.mode = 'click'; // 'click' | 'type'

    this.hp = 100;
    this.maxHp = 100;
    this.coins = 0;
    this.score = 0;
    this.combo = 1;
    this.wave = 1;
    this.bombCharge = 0;
    this.weaponId = 'pistol';
    this.ownedWeapons = new Set(['pistol']);
    this.dmgBonus = 0;

    this.zombies = [];
    this.bullets = [];
    this.particles = [];
    this.floatingTexts = [];

    this.targetWord = null;
    this.playerAngle = 0;
    this.aimX = 0;
    this.aimY = 0;
    this.shake = 0;
    this.muzzleFlash = 0;

    this.waveRemaining = 0;
    this.spawnTimer = 0;
    this.learnedWords = new Map(); // en -> { en, th, pos, hits }

    this._resize();
    this._bindEvents();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.px = this.w * 0.5;
    this.py = this.h * 0.54;
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());

    this.canvas.addEventListener('pointermove', (e) => {
      this.aimX = e.clientX;
      this.aimY = e.clientY;
      this.playerAngle = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || this.paused) return;
      this.aimX = e.clientX;
      this.aimY = e.clientY;
      this.playerAngle = Math.atan2(this.aimY - this.py, this.aimX - this.px);
      if (this.mode === 'click') {
        this._handleClickShot(e.clientX, e.clientY);
      }
    });
  }

  startNewGame(packId, mode) {
    this.packId = packId;
    this.mode = mode;
    this.active = true;
    this.paused = false;
    this.hp = 100;
    this.maxHp = 100;
    this.coins = 0;
    this.score = 0;
    this.combo = 1;
    this.wave = 1;
    this.bombCharge = 25;
    this.weaponId = 'pistol';
    this.ownedWeapons = new Set(['pistol']);
    this.dmgBonus = 0;

    this.zombies = [];
    this.bullets = [];
    this.particles = [];
    this.floatingTexts = [];

    this._startWave(1);
    this.callbacks.onHUDUpdate?.(this);
  }

  stop() {
    this.active = false;
  }

  _getPackWords() {
    return (VOCAB_PACKS[this.packId] || VOCAB_PACKS.starter).words;
  }

  _startWave(waveNum) {
    this.wave = waveNum;
    this.waveRemaining = 5 + waveNum * 2;
    this.spawnTimer = 0.6;
    this.zombies = [];
    this._spawnZombie(true);
    this._pickNextTargetWord();
    this.callbacks.onHUDUpdate?.(this);
  }

  _pickNextTargetWord() {
    if (this.zombies.length === 0) return;
    // Pick a word currently carried by one of the alive zombies!
    const z = this.zombies[Math.floor(Math.random() * this.zombies.length)];
    this.targetWord = z.word;
    this.callbacks.onTargetWord?.(this.targetWord);
  }

  _spawnZombie(forceTargetMatch = false) {
    const words = this._getPackWords();
    // Avoid duplicate words on screen when possible
    const used = new Set(this.zombies.map((z) => z.word.en));
    const pool = words.filter((w) => !used.has(w.en));
    const word =
      forceTargetMatch && this.targetWord
        ? this.targetWord
        : (pool.length ? pool : words)[Math.floor(Math.random() * (pool.length ? pool.length : words.length))];

    // Spawn from left/right/top/bottom edges (biased toward sides in landscape!)
    const side = Math.floor(Math.random() * 4);
    let x, y;
    if (side === 0) { x = -36; y = 90 + Math.random() * (this.h - 140); }
    else if (side === 1) { x = this.w + 36; y = 90 + Math.random() * (this.h - 140); }
    else if (side === 2) { x = 60 + Math.random() * (this.w - 120); y = 75; }
    else { x = 60 + Math.random() * (this.w - 120); y = this.h + 36; }

    const isRunner = this.wave >= 2 && Math.random() < 0.25;
    const isTank = this.wave >= 3 && Math.random() < 0.18;

    const speed = (isRunner ? 56 : isTank ? 24 : 36) + this.wave * 2.5;
    const maxHp = isTank ? 200 : isRunner ? 80 : 100;

    this.zombies.push({
      id: Math.random().toString(36).slice(2),
      x,
      y,
      r: isTank ? 24 : 18,
      hp: maxHp,
      maxHp,
      speed,
      kind: isTank ? 'tank' : isRunner ? 'runner' : 'normal',
      word,
      wobble: Math.random() * Math.PI * 2,
      hitFlash: 0
    });
  }

  _handleClickShot(cx, cy) {
    // Check if player clicked on or near a zombie (generous hit radius for mobile!)
    let hitZombie = null;
    let bestDist = 56;
    for (const z of this.zombies) {
      const d = Math.hypot(z.x - cx, z.y - cy);
      if (d < bestDist) {
        bestDist = d;
        hitZombie = z;
      }
    }

    this._fireBulletToward(cx, cy, hitZombie);
  }

  handleTypedWord(text) {
    if (!this.active || this.paused) return false;
    const clean = text.trim().toLowerCase();
    if (!clean) return false;
    const match = this.zombies.find((z) => z.word.en.toLowerCase() === clean);
    if (!match) return false;

    this.playerAngle = Math.atan2(match.y - this.py, match.x - this.px);
    this._fireBulletToward(match.x, match.y, match);
    return true;
  }

  _fireBulletToward(tx, ty, targetZombie) {
    const weapon = WEAPONS.find((w) => w.id === this.weaponId) || WEAPONS[0];
    sfx.shoot(weapon.id);
    this.muzzleFlash = 0.1;
    this.shake = Math.max(this.shake, 3);

    const ang = Math.atan2(ty - this.py, tx - this.px);
    const speed = weapon.id === 'laser' ? 1400 : 920;

    this.bullets.push({
      x: this.px + Math.cos(ang) * 26,
      y: this.py + Math.sin(ang) * 26,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      color: weapon.color,
      dmg: weapon.dmg + this.dmgBonus,
      targetId: targetZombie ? targetZombie.id : null,
      life: 1.2
    });
  }

  triggerWordBomb() {
    if (!this.active || this.bombCharge < 100) return;
    this.bombCharge = 0;
    sfx.explosion();
    this.shake = 14;
    this._spawnParticles(this.px, this.py, '#f97316', 40, 380);

    for (const z of this.zombies) {
      this._recordLearned(z.word);
      this._spawnParticles(z.x, z.y, '#22c55e', 12, 180);
      this.coins += 12;
      this.score += 50;
    }
    this.zombies = [];
    this.waveRemaining = 0;
    this.floatingTexts.push({ x: this.px, y: this.py - 40, text: 'WORD BOMB! ล้างบาง!', color: '#facc15', life: 1.2 });
    this.callbacks.onHUDUpdate?.(this);
  }

  _recordLearned(word) {
    const prev = this.learnedWords.get(word.en) || { ...word, hits: 0 };
    prev.hits += 1;
    this.learnedWords.set(word.en, prev);
    this.callbacks.onVocabLearned?.(Array.from(this.learnedWords.values()));
  }

  _onBulletHitZombie(b, z) {
    const isTarget = (this.targetWord && z.word.en === this.targetWord.en) || this.mode === 'type';
    if (isTarget) {
      z.hp -= b.dmg;
      z.hitFlash = 0.15;
      sfx.hitCorrect();
      sfx.speakWord(z.word.en);
      this._recordLearned(z.word);
      this._spawnParticles(z.x, z.y, '#22c55e', 14, 190);

      if (z.hp <= 0) {
        this.zombies = this.zombies.filter((item) => item.id !== z.id);
        const coinGain = 15 + this.combo * 3;
        this.coins += coinGain;
        this.score += 100 * this.combo;
        this.combo = Math.min(10, this.combo + 1);
        this.bombCharge = Math.min(100, this.bombCharge + 20);
        this.floatingTexts.push({ x: z.x, y: z.y - 18, text: `✓ ${z.word.en} +$${coinGain}`, color: '#4ade80', life: 1.1 });

        if (this.zombies.length === 0 && this.waveRemaining > 0) {
          this.waveRemaining -= 1;
          this._spawnZombie(false);
        }
        this._pickNextTargetWord();
      }
    } else {
      // Wrong zombie shot!
      sfx.hitWrong();
      this.combo = 1;
      z.speed *= 1.15;
      z.hitFlash = 0.15;
      this._spawnParticles(z.x, z.y, '#ef4444', 8, 120);
      this.floatingTexts.push({ x: z.x, y: z.y - 18, text: `✗ ผิดตัว! (${z.word.th})`, color: '#f87171', life: 1.1 });
    }
    this.callbacks.onHUDUpdate?.(this);
  }

  _spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.8) * speed;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, r: 2 + Math.random() * 3, life: 0.45 });
    }
  }

  update(dt) {
    if (!this.active || this.paused) {
      this.render();
      return;
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - 22 * dt);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);

    // Spawn zombies
    if (this.waveRemaining > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.zombies.length < 5 + this.wave) {
        this.waveRemaining -= 1;
        this._spawnZombie(false);
        if (!this.targetWord || !this.zombies.some((z) => z.word.en === this.targetWord.en)) {
          this._pickNextTargetWord();
        }
        this.spawnTimer = Math.max(0.95, 2.5 - this.wave * 0.22);
      }
    } else if (this.zombies.length === 0) {
      // Wave Cleared!
      this.paused = true;
      this.callbacks.onWaveClear?.(this);
      return;
    }

    // Move Zombies toward player
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      z.wobble += dt * 7;
      if (z.hitFlash > 0) z.hitFlash -= dt;

      const dx = this.px - z.x;
      const dy = this.py - z.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30 + z.r) {
        // Zombie reached Survivor!
        sfx.hurt();
        this.shake = 10;
        this.hp = Math.max(0, this.hp - 18);
        this.combo = 1;
        this._spawnParticles(z.x, z.y, '#ef4444', 14, 180);
        this.zombies.splice(i, 1);
        if (this.zombies.length > 0 && (!this.targetWord || !this.zombies.some((zb) => zb.word.en === this.targetWord.en))) {
          this._pickNextTargetWord();
        }
        this.callbacks.onHUDUpdate?.(this);
        if (this.hp <= 0) {
          this.active = false;
          this.callbacks.onGameOver?.(this);
          return;
        }
      } else {
        z.x += (dx / dist) * z.speed * dt;
        z.y += (dy / dist) * z.speed * dt;
      }
    }

    // Update Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let hit = false;
      for (const z of this.zombies) {
        if (b.targetId && z.id !== b.targetId) continue;
        if (Math.hypot(z.x - b.x, z.y - b.y) < z.r + 14) {
          this._onBulletHitZombie(b, z);
          hit = true;
          break;
        }
      }
      if (hit || b.life <= 0) this.bullets.splice(i, 1);
    }

    // Update Particles & Floating Texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 32 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.render();
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // Dark Neon Asphalt Grid Background
    ctx.fillStyle = '#0d1520';
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x < this.w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.h); ctx.stroke();
    }
    for (let y = 0; y < this.h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.w, y); ctx.stroke();
    }

    // Defense Perimeter Circle around Survivor
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(this.px, this.py, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Aim Laser Sight
    if (this.active && !this.paused) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.px, this.py);
      ctx.lineTo(this.px + Math.cos(this.playerAngle) * 320, this.py + Math.sin(this.playerAngle) * 320);
      ctx.stroke();
    }

    // Draw Survivor (Center)
    ctx.save();
    ctx.translate(this.px, this.py);
    ctx.rotate(this.playerAngle);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Gun barrel
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(10, -4, 20, 8);
    if (this.muzzleFlash > 0) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(34, 0, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Draw Zombies + Crisp English Word Pills
    for (const z of this.zombies) {
      const ang = Math.atan2(this.py - z.y, this.px - z.x);
      ctx.save();
      ctx.translate(z.x, z.y + Math.sin(z.wobble) * 2.5);
      ctx.rotate(ang);
      // Arms reaching out
      ctx.fillStyle = z.hitFlash > 0 ? '#fff' : z.kind === 'tank' ? '#7f1d1d' : z.kind === 'runner' ? '#b45309' : '#3f6212';
      ctx.fillRect(6, -z.r * 0.75, 14, 5);
      ctx.fillRect(6, z.r * 0.75 - 5, 14, 5);
      // Zombie body
      ctx.beginPath();
      ctx.arc(0, 0, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Glowing red zombie eyes
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(z.r * 0.45, -5, 2.5, 0, Math.PI * 2);
      ctx.arc(z.r * 0.45, 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Floating English Word Badge above Zombie!
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      const tw = ctx.measureText(z.word.en).width;
      const bw = tw + 18;
      const bh = 24;
      const bx = z.x - bw / 2;
      const by = z.y - z.r - 32;

      ctx.fillStyle = 'rgba(15, 23, 36, 0.92)';
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.word.en, z.x, by + bh / 2 + 1);
    }

    // Bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Texts
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = '700 14px "Noto Sans Thai", sans-serif';
      ctx.fillStyle = ft.color;
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
