import * as THREE from 'three';
import { VOCAB_PACKS, WEAPONS, ZOMBIE_ARCHETYPES } from './vocabData.js';
import { sfx } from './audio.js';

const STORAGE_KEY = 'bunker_word_ops_save_v1';

export class BunkerWordGame {
  constructor(scene3d, uiHooks) {
    this.scene3d = scene3d;
    this.ui = uiHooks;

    this.packId = 'basic';
    this.running = false;
    this.paused = false;

    // Persistent unlocked vocabulary across sessions
    this.learnedWords = new Set();
    this._loadProgress();

    this.resetMatchState();
  }

  _loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.learned)) {
          parsed.learned.forEach((w) => this.learnedWords.add(w));
        }
        if (parsed.lastPack && VOCAB_PACKS[parsed.lastPack]) {
          this.packId = parsed.lastPack;
        }
      }
    } catch {}
  }

  _saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          learned: Array.from(this.learnedWords),
          lastPack: this.packId
        })
      );
    } catch {}
  }

  resetMatchState() {
    this.hp = 100;
    this.maxHp = 100;
    this.bunkerArmorLv = 1;
    this.coins = 120;
    this.combo = 1;
    this.bestCombo = 1;
    this.score = 0;
    this.kills = 0;
    this.wordsSolvedThisRun = 0;

    this.wave = 1;
    this.waveQueue = [];
    this.spawnTimer = 0;
    this.betweenWaveTimer = 0;

    this.grenades = 2;
    this.ownedWeapons = new Set(['pistol']);
    this.weaponUpgrades = {};
    WEAPONS.forEach((w) => {
      this.weaponUpgrades[w.id] = { dmgLv: 1, magLv: 1 };
    });

    this.currentWeaponId = 'pistol';
    this.ammoMap = {};
    WEAPONS.forEach((w) => {
      this.ammoMap[w.id] = this.getWeaponStats(w.id).magSize;
    });

    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.isTriggerHeld = false;

    this.zombies = [];
    this.nextZombieId = 1;
    this.focusedWord = null;
  }

  getWeaponStats(weaponId = this.currentWeaponId) {
    const base = WEAPONS.find((w) => w.id === weaponId) || WEAPONS[0];
    const upg = this.weaponUpgrades[base.id] || { dmgLv: 1, magLv: 1 };
    const dmg = Math.round(base.dmg * (1 + (upg.dmgLv - 1) * 0.26));
    const magSize = Math.round(base.magSize * (1 + (upg.magLv - 1) * 0.25));
    const reloadTime = +(base.reloadTime * Math.pow(0.9, upg.magLv - 1)).toFixed(2);
    return {
      ...base,
      dmg,
      magSize,
      reloadTime,
      dmgLv: upg.dmgLv,
      magLv: upg.magLv
    };
  }

  startNewGame(packId) {
    if (VOCAB_PACKS[packId]) {
      this.packId = packId;
      this._saveProgress();
    }
    this.scene3d.clearAllZombies();
    this.resetMatchState();
    this.running = true;
    this.paused = false;

    this.scene3d.setAds(false);
    this.scene3d.equipWeaponModel('pistol');
    this._startWave(1);
    this.ui.onHudUpdate();
  }

  stopToHome() {
    this.running = false;
    this.paused = false;
    this.isTriggerHeld = false;
    this.scene3d.setAds(false);
    this.scene3d.clearAllZombies();
  }

  setPaused(flag) {
    this.paused = flag;
    if (flag) {
      this.isTriggerHeld = false;
    }
  }

  // ========= WAVE & QUIZ GENERATION =========
  _makeQuiz() {
    const pack = VOCAB_PACKS[this.packId] || VOCAB_PACKS.basic;
    const activeEns = new Set(this.zombies.filter((z) => z.quiz).map((z) => z.quiz.word.en));
    const pool = pack.words.filter((w) => !activeEns.has(w.en));
    const source = pool.length > 0 ? pool : pack.words;
    const word = source[Math.floor(Math.random() * source.length)];

    // Pick 2 distinct Thai distractors
    const distractors = pack.words
      .filter((w) => w.en !== word.en && w.th !== word.th)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);

    const choices = [
      { th: word.th, isCorrect: true },
      ...distractors.map((d) => ({ th: d.th, isCorrect: false }))
    ].sort(() => Math.random() - 0.5);

    return { word, choices };
  }

  _startWave(waveNum) {
    this.wave = waveNum;
    this.waveQueue = [];
    const isBossWave = waveNum % 5 === 0;

    if (isBossWave) {
      // Boss Wave every 5 waves!
      this.waveQueue.push('boss');
      const escorts = Math.min(4, 1 + Math.floor(waveNum / 5));
      for (let i = 0; i < escorts; i++) {
        this.waveQueue.push(i % 2 === 0 ? 'runner' : 'mutant');
      }
      sfx.bossSiren();
      this.ui.showWaveBanner(`เวฟบอสที่ ${waveNum}`, 'ระวัง! บอสไททันกลายพันธุ์ปรากฏตัว!', true);
    } else {
      const total = 4 + Math.min(10, Math.floor(waveNum * 1.4));
      for (let i = 0; i < total; i++) {
        if (waveNum >= 4 && i % 4 === 3) this.waveQueue.push('brute');
        else if (waveNum >= 3 && i % 3 === 2) this.waveQueue.push('mutant');
        else if (waveNum >= 2 && i % 2 === 1) this.waveQueue.push('runner');
        else this.waveQueue.push('walker');
      }
      this.ui.showWaveBanner(`เวฟที่ ${waveNum}`, VOCAB_PACKS[this.packId].name, false);
    }

    this.spawnTimer = 0.6;
    this.ui.onHudUpdate();
  }

  _spawnNextZombie() {
    if (this.waveQueue.length === 0) return;
    const archKey = this.waveQueue.shift();
    const arch = ZOMBIE_ARCHETYPES[archKey] || ZOMBIE_ARCHETYPES.walker;

    // Pick a lane least crowded near spawn zone so 3D A/B/C plates stay clean and separated
    const lanes = arch.isBoss ? [0] : [-6.6, -3.3, 0, 3.3, 6.6];
    let bestLane = lanes[Math.floor(Math.random() * lanes.length)];
    let bestDist = -1;
    lanes.forEach((lx) => {
      let nearest = 999;
      this.zombies.forEach((z) => {
        if (!z.dying) {
          nearest = Math.min(nearest, Math.hypot(z.x - lx, z.z - -24.5));
        }
      });
      if (nearest > bestDist) {
        bestDist = nearest;
        bestLane = lx;
      }
    });

    const waveScale = 1 + (this.wave - 1) * 0.16;
    const maxHp = Math.round(95 * arch.hpMult * waveScale);
    const quiz = this._makeQuiz();

    const z = {
      id: this.nextZombieId++,
      archetype: archKey,
      isBoss: !!arch.isBoss,
      name: arch.name,
      x: bestLane + (arch.isBoss ? 0 : (Math.random() - 0.5) * 0.6),
      z: arch.isBoss ? -23.5 : -24.5 - Math.random() * 2.5,
      hp: maxHp,
      maxHp,
      speed: arch.speed * (1 + Math.min(0.45, (this.wave - 1) * 0.025)),
      dmg: arch.dmg,
      reward: arch.reward,
      quiz,
      shieldBroken: false,
      vulnerableTimer: 0,
      enragedTimer: 0,
      stunTimer: 0,
      atBunker: false,
      attackTimer: 0,
      bossSkillCooldown: 7.5,
      bossCasting: false,
      bossCastElapsed: 0,
      bossCastDuration: 6.0,
      dying: false
    };

    this.zombies.push(z);
    this.scene3d.spawnZombieVisual(z);

    if (!this.focusedWord) {
      this.focusedWord = z.quiz.word;
    }
    this.ui.onHudUpdate();
  }

  // ========= WEAPON SWITCHING, RELOAD, SHOOTING & GRENADES =========
  selectWeapon(weaponId) {
    if (!this.ownedWeapons.has(weaponId)) {
      const w = WEAPONS.find((item) => item.id === weaponId);
      if (w) this.ui.toast(`ยังไม่ได้ปลดล็อก ${w.name} (เปิดคลังแสงเพื่อซื้อ)`);
      return false;
    }
    if (this.currentWeaponId === weaponId) return true;
    this.currentWeaponId = weaponId;
    this.reloadTimer = 0;
    this.scene3d.cancelReloadAnim();
    this.scene3d.setAds(false);
    this.scene3d.equipWeaponModel(weaponId);
    this.ui.onWeaponChanged();
    this.ui.onHudUpdate();
    return true;
  }

  startReload() {
    if (!this.running || this.paused || this.reloadTimer > 0) return;
    const stats = this.getWeaponStats();
    if (this.ammoMap[this.currentWeaponId] >= stats.magSize) return;

    this.reloadTimer = stats.reloadTime;
    this.scene3d.setAds(false);
    this.scene3d.triggerReloadAnim(stats.reloadTime);
    sfx.reload();
    this.ui.onWeaponChanged();
    this.ui.onHudUpdate();
  }

  shootAtNdc(ndcX = 0, ndcY = 0, snapCamera = false) {
    if (!this.running || this.paused) return;
    if (this.reloadTimer > 0 || this.fireCooldown > 0) return;

    const stats = this.getWeaponStats();
    const curAmmo = this.ammoMap[this.currentWeaponId];
    if (curAmmo <= 0) {
      sfx.emptyClick();
      this.startReload();
      return;
    }

    this.ammoMap[this.currentWeaponId] = curAmmo - 1;
    this.fireCooldown = stats.fireRate;
    sfx.shoot(stats.id);

    const pellets = stats.pellets || 1;
    const spread = this.scene3d.isAds ? stats.spread * 0.3 : stats.spread;
    const tracePoints = [];

    // Collect hits across pellets (for shotgun, aggregate damage cleanly onto hit target)
    let primaryHit = null;
    let pelletHitCount = 0;

    for (let i = 0; i < pellets; i++) {
      const res = this.scene3d.raycastFromNdc(ndcX, ndcY, i === 0 ? 0 : spread * 2.2);
      tracePoints.push(res.point);
      if (res.hit) {
        pelletHitCount++;
        if (!primaryHit || (res.data.hitType === 'plate' && primaryHit.data.hitType !== 'plate')) {
          primaryHit = res;
        }
      }
    }

    if (snapCamera && primaryHit) {
      this.scene3d.snapAimTowardWorldPoint(primaryHit.point);
    }

    this.scene3d.fireWeaponVisual(stats, tracePoints);

    if (primaryHit) {
      const pelletFactor = pellets > 1 ? 0.55 + 0.45 * (pelletHitCount / pellets) : 1.0;
      this._resolveBulletHit(primaryHit, stats, pelletFactor);
    }

    if (this.ammoMap[this.currentWeaponId] <= 0) {
      setTimeout(() => {
        if (this.ammoMap[this.currentWeaponId] <= 0) this.startReload();
      }, 160);
    }

    this.ui.onHudUpdate();
  }

  _resolveBulletHit(hitRes, weaponStats, pelletFactor = 1) {
    const { data, point, isBullseye } = hitRes;
    const z = this.zombies.find((item) => item.id === data.zombieId && !item.dying);
    if (!z) return;

    // Focus pronunciation helper on this zombie
    if (z.quiz && z.quiz.word) {
      this.focusedWord = z.quiz.word;
    }

    // CASE 1: Shooting one of the 3D A / B / C Answer Plates
    if (data.hitType === 'plate') {
      if (data.isCorrect) {
        const solvedWord = z.quiz ? z.quiz.word : null;
        sfx.hitCorrect(isBullseye);
        if (solvedWord) {
          sfx.speakWord(solvedWord.en);
          this._recordWordLearned(solvedWord.en);
        }

        this.wordsSolvedThisRun++;
        this.combo = Math.min(12, this.combo + 1);
        this.bestCombo = Math.max(this.bestCombo, this.combo);

        let dmg = Math.round(weaponStats.dmg * pelletFactor * (isBullseye ? 1.3 : 1.0));

        // Interrupting Boss Special Attack deals massive bonus explosion damage!
        if (z.isBoss && z.bossCasting) {
          z.bossCasting = false;
          z.bossSkillCooldown = 8.5;
          this.scene3d.setBossCastingVisual(z.id, false);
          dmg = Math.round(dmg * 1.85);
          z.stunTimer = 3.2;
          sfx.explosion();
          this.scene3d.spawnShatterFX(point, 0xfacc15, 22);
          this.ui.spawnFloatText(point, `ขัดจังหวะท่าบอสสำเร็จ! -${dmg}`, '#fde047');
        } else {
          this.scene3d.spawnShatterFX(point, 0x22c55e, 16);
          const tag = isBullseye ? 'เข้าเป้ากลางป้าย!' : 'แปลถูกต้อง!';
          const wordNote = solvedWord ? `${solvedWord.en} = ${solvedWord.th}` : '';
          this.ui.spawnFloatText(point, `${tag} -${dmg} (${wordNote})`, '#4ade80');
        }

        this.ui.flashHitmarker(isBullseye);

        // Shotgun knockback
        if (weaponStats.id === 'shotgun' && !z.isBoss) {
          z.z = Math.max(-25, z.z - 1.15);
        }

        // Plasma LMG shockwave splash to nearby zombies
        if (weaponStats.splashRadius) {
          this.zombies.forEach((other) => {
            if (other.id !== z.id && !other.dying) {
              const d = Math.hypot(other.x - z.x, other.z - z.z);
              if (d <= weaponStats.splashRadius) {
                this._applyDamageToZombie(other, Math.round(dmg * 0.45));
              }
            }
          });
        }

        const killed = this._applyDamageToZombie(z, dmg);
        if (!killed) {
          // Shield breaks! Expose glowing red Headshot Weak-Point!
          z.shieldBroken = true;
          z.quiz = null;
          this.scene3d.setZombieShieldBroken(z.id, true);
          if (z.isBoss) {
            z.vulnerableTimer = 4.5;
          }
          this.ui.spawnFloatText(
            point.clone().add(new THREE.Vector3(0, 0.45, 0)),
            'เกราะแตก! เล็งยิงหัว x2.5!',
            '#f87171'
          );
        }
      } else {
        // WRONG A/B/C Plate!
        sfx.hitWrong();
        this.combo = 1;
        z.enragedTimer = 2.4;
        this.scene3d.removeSinglePlate(z.id, data.choiceIndex, 0xef4444);
        this.ui.spawnFloatText(point, `ป้าย [${data.letter}] ผิด! ซอมบี้พุ่งไวขึ้น!`, '#f87171');
      }
      return;
    }

    // CASE 2: Shooting Head or Body
    if (!z.shieldBroken) {
      sfx.ricochet();
      this.scene3d.spawnShatterFX(point, 0x38bdf8, 5);
      this.ui.spawnFloatText(point, 'ติดเกราะคำศัพท์! ยิงป้าย A / B / C ที่แปลถูกก่อน', '#7dd3fc');
      return;
    }

    // Shield is broken -> Direct Headshot (2.5x) or Body shot (1.0x)!
    const isHead = data.hitType === 'head';
    const mult = isHead ? 2.5 : 1.0;
    const dmg = Math.round(weaponStats.dmg * pelletFactor * mult);

    if (isHead) {
      sfx.headshot();
      this.scene3d.spawnShatterFX(point, 0xef4444, 10);
      this.ui.spawnFloatText(point, `HEADSHOT! -${dmg}`, '#fb7185');
    } else {
      this.scene3d.spawnShatterFX(point, 0xfacc15, 6);
      this.ui.spawnFloatText(point, `-${dmg}`, '#facc15');
    }
    this.ui.flashHitmarker(isHead);
    this._applyDamageToZombie(z, dmg);
  }

  _applyDamageToZombie(z, dmg) {
    z.hp -= dmg;
    if (z.hp <= 0) {
      z.hp = 0;
      z.dying = true;
      this.kills++;
      const coinGain = Math.round(z.reward * (1 + (this.combo - 1) * 0.12));
      this.coins += coinGain;
      this.score += coinGain * 10;
      this.scene3d.killAndRemoveZombie(z.id);

      const idx = this.zombies.indexOf(z);
      if (idx !== -1) this.zombies.splice(idx, 1);

      // Update focused word to next nearest zombie with an active quiz
      const nextZ = this._findNearestQuizZombie();
      this.focusedWord = nextZ ? nextZ.quiz.word : null;
      this.ui.onHudUpdate();
      return true;
    }
    return false;
  }

  _recordWordLearned(enWord) {
    if (!this.learnedWords.has(enWord)) {
      this.learnedWords.add(enWord);
      this._saveProgress();
    }
  }

  throwEmpGrenade() {
    if (!this.running || this.paused) return;
    if (this.grenades <= 0) {
      this.ui.toast('ระเบิด EMP หมด! ซื้อเพิ่มได้ในคลังแสง');
      return;
    }
    this.grenades--;
    this.ui.onHudUpdate();

    this.scene3d.throwGrenade3D((blastCenter) => {
      sfx.explosion();
      const targets = [...this.zombies];
      let hitAny = false;
      targets.forEach((z) => {
        if (z.dying) return;
        const dist = Math.hypot(z.x - blastCenter.x, z.z - blastCenter.z);
        if (dist <= 6.8) {
          hitAny = true;
          if (z.quiz && z.quiz.word) {
            this._recordWordLearned(z.quiz.word.en);
          }
          if (z.bossCasting) {
            z.bossCasting = false;
            this.scene3d.setBossCastingVisual(z.id, false);
          }
          z.shieldBroken = true;
          z.quiz = null;
          z.stunTimer = 2.6;
          if (z.isBoss) z.vulnerableTimer = 5.0;
          this.scene3d.setZombieShieldBroken(z.id, true);
          this._applyDamageToZombie(z, 260);
        }
      });
      if (hitAny) {
        this.ui.spawnFloatText(
          blastCenter.clone().add(new THREE.Vector3(0, 1.4, 0)),
          'EMP ระเบิดเกราะคำศัพท์!',
          '#38bdf8'
        );
      }
    });
  }

  speakFocusedWord() {
    const z = this._findNearestQuizZombie();
    const wordObj = z ? z.quiz.word : this.focusedWord;
    if (wordObj) {
      sfx.speakWord(wordObj.en);
    }
  }

  _findNearestQuizZombie() {
    let best = null;
    let maxZ = -999;
    this.zombies.forEach((z) => {
      if (!z.dying && z.quiz && z.z > maxZ) {
        maxZ = z.z;
        best = z;
      }
    });
    return best;
  }

  // ========= SHOP & UPGRADES =========
  buyOrEquipWeapon(weaponId) {
    const w = WEAPONS.find((item) => item.id === weaponId);
    if (!w) return false;
    if (this.ownedWeapons.has(weaponId)) {
      this.selectWeapon(weaponId);
      return true;
    }
    if (this.coins < w.cost) {
      this.ui.toast('เหรียญไม่พอซื้ออาวุธนี้!');
      return false;
    }
    this.coins -= w.cost;
    this.ownedWeapons.add(weaponId);
    this.ammoMap[weaponId] = this.getWeaponStats(weaponId).magSize;
    this.selectWeapon(weaponId);
    sfx.hitCorrect(true);
    this.ui.toast(`ปลดล็อก ${w.name} เรียบร้อย!`);
    return true;
  }

  upgradeWeaponStat(weaponId, type) {
    if (!this.ownedWeapons.has(weaponId)) return false;
    const upg = this.weaponUpgrades[weaponId];
    const lv = type === 'dmg' ? upg.dmgLv : upg.magLv;
    if (lv >= 5) return false;
    const cost = 110 + lv * 85;
    if (this.coins < cost) {
      this.ui.toast('เหรียญไม่พอสำหรับอัปเกรด!');
      return false;
    }
    this.coins -= cost;
    if (type === 'dmg') upg.dmgLv++;
    else {
      upg.magLv++;
      this.ammoMap[weaponId] = this.getWeaponStats(weaponId).magSize;
    }
    sfx.hitCorrect(false);
    this.ui.onHudUpdate();
    return true;
  }

  buySupply(kind) {
    if (kind === 'grenade') {
      if (this.coins < 85) {
        this.ui.toast('เหรียญไม่พอซื้อระเบิด EMP!');
        return false;
      }
      this.coins -= 85;
      this.grenades++;
      sfx.hitCorrect(false);
    } else if (kind === 'repair') {
      if (this.hp >= this.maxHp || this.coins < 75) return false;
      this.coins -= 75;
      this.hp = Math.min(this.maxHp, this.hp + 45);
      sfx.hitCorrect(false);
    } else if (kind === 'armor') {
      if (this.bunkerArmorLv >= 5) return false;
      const cost = 150 * this.bunkerArmorLv;
      if (this.coins < cost) return false;
      this.coins -= cost;
      this.bunkerArmorLv++;
      this.maxHp += 30;
      this.hp = Math.min(this.maxHp, this.hp + 30);
      sfx.hitCorrect(true);
    }
    this.ui.onHudUpdate();
    return true;
  }

  // ========= MAIN FRAME UPDATE =========
  update(dt) {
    if (!this.running || this.paused) return;

    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const stats = this.getWeaponStats();
        this.ammoMap[this.currentWeaponId] = stats.magSize;
        this.ui.onWeaponChanged();
        this.ui.onHudUpdate();
      }
    }

    // Auto-fire while trigger held for automatic blasters
    if (this.isTriggerHeld && this.fireCooldown <= 0 && this.reloadTimer <= 0) {
      const stats = this.getWeaponStats();
      if (stats.auto) {
        this.shootAtNdc(0, 0, false);
      }
    }

    // Wave Spawning (keep battlefield readable: max 4 simultaneous zombies, or 3 during Boss)
    const hasBossAlive = this.zombies.some((z) => z.isBoss && !z.dying);
    const maxOnField = hasBossAlive ? 3 : Math.min(5, 2 + Math.floor(this.wave / 2));

    if (this.waveQueue.length > 0 && this.zombies.length < maxOnField) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnNextZombie();
        this.spawnTimer = Math.max(1.35, 2.5 - this.wave * 0.08);
      }
    }

    // Wave Clear Check
    if (this.waveQueue.length === 0 && this.zombies.length === 0) {
      if (this.betweenWaveTimer <= 0) {
        const bonus = 45 + this.wave * 15;
        this.coins += bonus;
        sfx.waveClear();
        this.ammoMap[this.currentWeaponId] = this.getWeaponStats().magSize;
        this.reloadTimer = 0;
        this.scene3d.cancelReloadAnim();
        this.ui.toast(`เคลียร์เวฟที่ ${this.wave}! โบนัส +${bonus} เหรียญ`);
        this.betweenWaveTimer = 2.5;
        this.ui.onHudUpdate();
      } else {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.betweenWaveTimer = 0;
          this._startWave(this.wave + 1);
        }
      }
      return;
    }

    // Update Zombies
    const bunkerLineZ = 6.25;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.dying) continue;

      if (z.enragedTimer > 0) z.enragedTimer = Math.max(0, z.enragedTimer - dt);
      if (z.stunTimer > 0) z.stunTimer = Math.max(0, z.stunTimer - dt);

      // Boss shield regeneration & Special Explosive Barrel Attack
      if (z.isBoss) {
        if (z.shieldBroken) {
          z.vulnerableTimer -= dt;
          if (z.vulnerableTimer <= 0) {
            z.shieldBroken = false;
            z.quiz = this._makeQuiz();
            this.focusedWord = z.quiz.word;
            this.scene3d.setZombieShieldBroken(z.id, false);
            this.scene3d.rebuildZombieQuizPlates(z.id, z.quiz, false);
          }
        } else if (z.bossCasting) {
          z.bossCastElapsed += dt;
          if (z.bossCastElapsed >= z.bossCastDuration) {
            // Boss hurls explosive barrel at player's bunker!
            z.bossCasting = false;
            z.bossSkillCooldown = 8.5;
            z.quiz = this._makeQuiz();
            this.scene3d.rebuildZombieQuizPlates(z.id, z.quiz, false);
            this.scene3d.launchBossProjectile(z.id, () => {
              this._damageBunker(24);
            });
          }
        } else if (z.stunTimer <= 0 && z.z > -18) {
          z.bossSkillCooldown -= dt;
          if (z.bossSkillCooldown <= 0) {
            z.bossCasting = true;
            z.bossCastElapsed = 0;
            z.quiz = this._makeQuiz();
            this.focusedWord = z.quiz.word;
            sfx.bossSiren();
            this.scene3d.setBossCastingVisual(z.id, true);
            this.scene3d.rebuildZombieQuizPlates(z.id, z.quiz, true);
          }
        }
      }

      // Movement toward Bunker
      if (z.z < bunkerLineZ) {
        if (z.stunTimer <= 0 && !z.bossCasting) {
          const speedMult = z.enragedTimer > 0 ? 1.48 : 1.0;
          z.z = Math.min(bunkerLineZ, z.z + z.speed * speedMult * dt);
        }
        z.atBunker = false;
      } else {
        z.atBunker = true;
        if (z.stunTimer <= 0 && !z.bossCasting) {
          z.attackTimer += dt;
          if (z.attackTimer >= 1.45) {
            z.attackTimer = 0;
            this._damageBunker(z.dmg);
          }
        }
      }

      this.scene3d.syncZombieState(z);
    }

    // Keep HUD focused word synced to whatever zombie player is aiming near or closest zombie
    const hovered = this.scene3d.hoveredMesh;
    if (hovered && hovered.userData && hovered.userData.zombieId) {
      const hz = this.zombies.find((item) => item.id === hovered.userData.zombieId);
      if (hz && hz.quiz && hz.quiz.word && this.focusedWord !== hz.quiz.word) {
        this.focusedWord = hz.quiz.word;
        this.ui.onHudUpdate();
      }
    } else if (!this.focusedWord) {
      const nz = this._findNearestQuizZombie();
      if (nz) {
        this.focusedWord = nz.quiz.word;
        this.ui.onHudUpdate();
      }
    }

    this.ui.onFrameHudSync();
  }

  _damageBunker(amount) {
    if (!this.running) return;
    this.hp = Math.max(0, this.hp - amount);
    this.combo = 1;
    sfx.hurt();
    this.scene3d.addShake(0.16);
    this.ui.flashBunkerDamage();
    this.ui.onHudUpdate();

    if (this.hp <= 0) {
      this.running = false;
      this.isTriggerHeld = false;
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch {}
      }
      this.ui.onGameOver();
    }
  }
}
