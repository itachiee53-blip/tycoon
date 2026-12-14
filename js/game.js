import * as THREE from 'three';
import { sfx } from './audio.js';
import { VOCAB_PACKS, WEAPONS } from './vocabData.js';

export class ZombieWordGame3D {
  constructor(scene3d, overlayEl, callbacks) {
    this.scene3d = scene3d;
    this.overlayEl = overlayEl;
    this.callbacks = callbacks;

    this.active = false;
    this.paused = false;
    this.packId = 'starter';
    this.mode = 'click';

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
    this.tracers = [];
    this.targetWord = null;
    this.waveRemaining = 0;
    this.spawnTimer = 0;
    this.learnedWords = new Map();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._bindInput();
  }

  _bindInput() {
    const dom = this.scene3d.renderer.domElement;

    dom.addEventListener('pointermove', (e) => {
      if (!this.active || this.paused) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.scene3d.camera);
      const pt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, pt)) {
        this.scene3d.soldierPivot.rotation.y = Math.atan2(pt.x, pt.z);
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      if (!this.active || this.paused || this.mode !== 'click') return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.scene3d.camera);

      const hitboxes = this.zombies.map((z) => z.entity.hitbox);
      const hits = this.raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) {
        const zId = hits[0].object.userData.zombieId;
        const z = this.zombies.find((item) => item.id === zId);
        if (z) this.shootZombie(z);
      } else {
        const pt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.groundPlane, pt)) {
          this.scene3d.soldierPivot.rotation.y = Math.atan2(pt.x, pt.z);
          sfx.shoot(this.weaponId);
          this.tracers.push(this.scene3d.spawnTracer(pt, 0x38bdf8));
        }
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
    this.scene3d.setWeaponModel('pistol');

    this.zombies = [];
    this.tracers = [];
    this.scene3d.clearZombies();

    this._startWave(1);
    this.callbacks.onHUDUpdate?.(this);
  }

  stop() {
    this.active = false;
    this.zombies = [];
    this.scene3d.clearZombies();
  }

  _getPackWords() {
    return (VOCAB_PACKS[this.packId] || VOCAB_PACKS.starter).words;
  }

  _startWave(waveNum) {
    this.wave = waveNum;
    this.waveRemaining = 5 + waveNum * 2;
    this.spawnTimer = 0.4;
    this.zombies = [];
    this.scene3d.clearZombies();
    this._spawnZombie(true);
    this._pickNextTargetWord();
    this.callbacks.onHUDUpdate?.(this);
  }

  _pickNextTargetWord() {
    if (this.zombies.length === 0) return;
    const z = this.zombies[Math.floor(Math.random() * this.zombies.length)];
    this.targetWord = z.word;
    this.callbacks.onTargetWord?.(this.targetWord);
  }

  _spawnZombie(forceTarget = false) {
    const words = this._getPackWords();
    const used = new Set(this.zombies.map((z) => z.word.en));
    const pool = words.filter((w) => !used.has(w.en));
    const word =
      forceTarget && this.targetWord
        ? this.targetWord
        : (pool.length ? pool : words)[Math.floor(Math.random() * (pool.length ? pool.length : words.length))];

    const angle = Math.random() * Math.PI * 2;
    const dist = 12.5 + Math.random() * 2.5;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    const isRunner = this.wave >= 2 && Math.random() < 0.25;
    const isTank = this.wave >= 3 && Math.random() < 0.18;
    const speed = (isRunner ? 2.1 : isTank ? 0.95 : 1.35) + this.wave * 0.08;
    const maxHp = isTank ? 200 : isRunner ? 80 : 100;

    const zData = {
      id: Math.random().toString(36).slice(2),
      x,
      z,
      hp: maxHp,
      maxHp,
      speed,
      kind: isTank ? 'tank' : isRunner ? 'runner' : 'normal',
      word,
      entity: null
    };

    zData.entity = this.scene3d.spawnZombieEntity(zData);
    // Allow clicking the floating word pill directly to shoot that 3D zombie!
    zData.entity.labelEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.active && !this.paused && this.mode === 'click') {
        this.shootZombie(zData);
      }
    });

    this.zombies.push(zData);
  }

  shootZombie(z) {
    if (!this.active || this.paused) return;
    const weapon = WEAPONS.find((w) => w.id === this.weaponId) || WEAPONS[0];
    this.scene3d.soldierPivot.rotation.y = Math.atan2(z.x, z.z);
    sfx.shoot(weapon.id);

    const tracer = this.scene3d.spawnTracer(new THREE.Vector3(z.x, 0, z.z), weapon.color);
    this.tracers.push(tracer);

    const isMatch = (this.targetWord && z.word.en === this.targetWord.en) || this.mode === 'type';
    if (isMatch) {
      z.hp -= weapon.dmg + this.dmgBonus;
      sfx.hitCorrect();
      sfx.speakWord(z.word.en);
      this._recordLearned(z.word);
      this.scene3d.spawnBurst(z.x, z.z, 0x22c55e, 14);

      if (z.hp <= 0) {
        this.scene3d.removeZombieEntity(z.entity);
        this.zombies = this.zombies.filter((item) => item.id !== z.id);
        const coinGain = 15 + this.combo * 3;
        this.coins += coinGain;
        this.score += 100 * this.combo;
        this.combo = Math.min(10, this.combo + 1);
        this.bombCharge = Math.min(100, this.bombCharge + 20);
        this._spawnFloatingText(z.x, 2.2, z.z, `✓ ${z.word.en} +$${coinGain}`, '#4ade80');

        if (this.zombies.length === 0 && this.waveRemaining > 0) {
          this.waveRemaining -= 1;
          this._spawnZombie(false);
        }
        this._pickNextTargetWord();
      }
    } else {
      sfx.hitWrong();
      this.combo = 1;
      z.speed *= 1.15;
      this.scene3d.spawnBurst(z.x, z.z, 0xef4444, 8);
      this._spawnFloatingText(z.x, 2.2, z.z, `✗ ผิดตัว! (${z.word.th})`, '#f87171');
    }

    this.callbacks.onHUDUpdate?.(this);
  }

  handleTypedWord(text) {
    if (!this.active || this.paused) return false;
    const clean = text.trim().toLowerCase();
    if (!clean) return false;
    const match = this.zombies.find((z) => z.word.en.toLowerCase() === clean);
    if (!match) return false;
    this.shootZombie(match);
    return true;
  }

  triggerWordBomb() {
    if (!this.active || this.bombCharge < 100) return;
    this.bombCharge = 0;
    sfx.explosion();
    this.scene3d.shake = 0.55;
    this.scene3d.spawnBurst(0, 0, 0xf97316, 36);

    for (const z of this.zombies) {
      this._recordLearned(z.word);
      this.scene3d.spawnBurst(z.x, z.z, 0x22c55e, 12);
      this.scene3d.removeZombieEntity(z.entity);
      this.coins += 12;
      this.score += 50;
    }
    this.zombies = [];
    this.waveRemaining = 0;
    this._spawnFloatingText(0, 2.5, 0, 'WORD BOMB! ล้างบางซอมบี้!', '#facc15');
    this.callbacks.onHUDUpdate?.(this);
  }

  _recordLearned(word) {
    const prev = this.learnedWords.get(word.en) || { ...word, hits: 0 };
    prev.hits += 1;
    this.learnedWords.set(word.en, prev);
    this.callbacks.onVocabLearned?.(Array.from(this.learnedWords.values()));
  }

  _spawnFloatingText(x, y, z, text, color) {
    const p = this.scene3d.projectToScreen(x, y, z);
    if (!p.visible) return;
    const el = document.createElement('div');
    el.className = 'float-feedback';
    el.textContent = text;
    el.style.color = color;
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    this.overlayEl.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  update(dt) {
    if (this.active && !this.paused) {
      if (this.waveRemaining > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.zombies.length < 5 + this.wave) {
          this.waveRemaining -= 1;
          this._spawnZombie(false);
          if (!this.targetWord || !this.zombies.some((z) => z.word.en === this.targetWord.en)) {
            this._pickNextTargetWord();
          }
          this.spawnTimer = Math.max(1.0, 2.6 - this.wave * 0.2);
        }
      } else if (this.zombies.length === 0) {
        this.paused = true;
        this.callbacks.onWaveClear?.(this);
      }

      // Move 3D zombies & update projected word pills
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        const dist = Math.hypot(z.x, z.z);
        if (dist < 1.35) {
          sfx.hurt();
          this.scene3d.shake = 0.4;
          this.hp = Math.max(0, this.hp - 18);
          this.combo = 1;
          this.scene3d.spawnBurst(z.x, z.z, 0xef4444, 14);
          this.scene3d.removeZombieEntity(z.entity);
          this.zombies.splice(i, 1);

          if (this.zombies.length > 0 && (!this.targetWord || !this.zombies.some((zb) => zb.word.en === this.targetWord.en))) {
            this._pickNextTargetWord();
          }
          this.callbacks.onHUDUpdate?.(this);
          if (this.hp <= 0) {
            this.active = false;
            this.callbacks.onGameOver?.(this);
            break;
          }
        } else {
          const vx = (-z.x / dist) * z.speed;
          const vz = (-z.z / dist) * z.speed;
          z.x += vx * dt;
          z.z += vz * dt;
          z.entity.holder.position.set(z.x, 0, z.z);
          z.entity.holder.rotation.y = Math.atan2(-z.x, -z.z);

          const scr = this.scene3d.projectToScreen(z.x, z.kind === 'tank' ? 2.8 : 2.35, z.z);
          if (scr.visible) {
            z.entity.labelEl.style.display = 'block';
            z.entity.labelEl.style.left = `${scr.x}px`;
            z.entity.labelEl.style.top = `${scr.y}px`;
          } else {
            z.entity.labelEl.style.display = 'none';
          }
        }
      }

      // Update tracers
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        const tr = this.tracers[i];
        const step = tr.speed * dt;
        tr.pos.addScaledVector(tr.dir, step);
        tr.distLeft -= step;
        tr.mesh.position.copy(tr.pos);
        if (tr.distLeft <= 0) {
          this.scene3d.fxGroup.remove(tr.mesh);
          this.tracers.splice(i, 1);
        }
      }
    }

    this.scene3d.update(this.paused ? 0 : dt);
  }
}
