import * as THREE from 'three';
import { VOCAB_PACKS, WEAPONS, BASE_DEFENSES, ZOMBIE_ARCHETYPES } from './vocabData.js';
import { sfx } from './audio.js';

const STORAGE_KEY = 'bunker_word_ops_save_v2';

export class BunkerWordGame {
  constructor(scene3d, uiHooks) {
    this.scene3d = scene3d;
    this.ui = uiHooks;

    this.packId = 'basic';
    this.beginnerAssist = false; // Toggleable anytime: shows Thai translation on zombie tags!
    this.running = false;
    this.paused = false;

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
        if (typeof parsed.beginnerAssist === 'boolean') {
          this.beginnerAssist = parsed.beginnerAssist;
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
          lastPack: this.packId,
          beginnerAssist: this.beginnerAssist
        })
      );
    } catch {}
  }

  toggleBeginnerAssist() {
    this.beginnerAssist = !this.beginnerAssist;
    this._saveProgress();
    this._refreshAllZombieWordTags();
    this.ui.onHudUpdate();
    return this.beginnerAssist;
  }

  resetMatchState() {
    this.hp = 120;
    this.maxHp = 120;
    this.bunkerArmorLv = 1;
    this.coins = 150;
    this.combo = 1;
    this.bestCombo = 1;
    this.kills = 0;
    this.bountiesClaimed = 0;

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

    // 3D Upgradeable Base Defense Systems
    this.baseLevels = {
      turret: 0,
      fence: 0,
      mines: 0,
      guards: 0
    };
    this.turretCooldown = 0;
    this.turretShotIdx = 0;
    this.fenceTickTimer = 0;
    this.guardCooldown = 0;
    this.guardShotIdx = 0;
    this.activeMines = [];
    this.nextMineId = 1;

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

    // Word Bounty State
    this.bountyWord = null;
    this.bountyWaitTimer = 0;
    this.bountyHintRevealed = false;
  }

  getWeaponStats(weaponId = this.currentWeaponId) {
    const base = WEAPONS.find((w) => w.id === weaponId) || WEAPONS[0];
    const upg = this.weaponUpgrades[base.id] || { dmgLv: 1, magLv: 1 };
    const dmg = Math.round(base.dmg * (1 + (upg.dmgLv - 1) * 0.25));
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

  getDefenseUpgradeCost(defId) {
    const spec = BASE_DEFENSES.find((d) => d.id === defId);
    if (!spec) return 9999;
    const lv = this.baseLevels[defId] || 0;
    return spec.baseCost + lv * spec.costStep;
  }

  startNewGame(packId) {
    if (VOCAB_PACKS[packId]) {
      this.packId = packId;
      this._saveProgress();
    }
    this.scene3d.clearAllZombies();
    this.resetMatchState();
    this.scene3d.syncBaseDefenses(this.baseLevels);
    this.scene3d.syncLandminesVisual(this.activeMines);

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
    this.activeMines = [];
    this.scene3d.syncLandminesVisual([]);
  }

  setPaused(flag) {
    this.paused = flag;
    if (flag) this.isTriggerHeld = false;
  }

  // ========= WAVE, WEATHER, MINES & BOUNTY GENERATION =========
  _pickRandomWord() {
    const pack = VOCAB_PACKS[this.packId] || VOCAB_PACKS.basic;
    const activeEns = new Set(this.zombies.map((z) => z.word.en));
    const pool = pack.words.filter((w) => !activeEns.has(w.en));
    const src = pool.length > 0 ? pool : pack.words;
    return src[Math.floor(Math.random() * src.length)];
  }

  _startWave(waveNum) {
    this.wave = waveNum;
    this.waveQueue = [];
    this.scene3d.setWeatherByWave(waveNum);
    this._replenishWaveLandmines();

    const isBossWave = waveNum % 5 === 0;
    const weatherName =
      waveNum % 5 === 0
        ? 'คืนพระจันทร์สีเลือด (บอส!)'
        : waveNum % 5 >= 3
        ? 'ค่ำคืนหมอกป่าลงจัด'
        : 'พลบค่ำหมอกสีคราม';

    if (isBossWave) {
      this.waveQueue.push('boss');
      const escorts = Math.min(6, 3 + Math.floor(waveNum / 5));
      for (let i = 0; i < escorts; i++) {
        this.waveQueue.push(i % 2 === 0 ? 'runner' : 'mutant');
      }
      sfx.bossSiren();
      this.ui.showWaveBanner(`เวฟบอสที่ ${waveNum}`, weatherName, true);
    } else {
      const total = 6 + Math.min(14, Math.floor(waveNum * 1.7));
      for (let i = 0; i < total; i++) {
        if (waveNum >= 4 && i % 5 === 4) this.waveQueue.push('brute');
        else if (waveNum >= 3 && i % 4 === 2) this.waveQueue.push('mutant');
        else if (waveNum >= 2 && i % 3 === 1) this.waveQueue.push('runner');
        else this.waveQueue.push('walker');
      }
      this.ui.showWaveBanner(`เวฟที่ ${waveNum}`, weatherName, false);
    }

    this.spawnTimer = 0.45;
    this.ui.onHudUpdate();
  }

  _replenishWaveLandmines() {
    const lv = this.baseLevels.mines;
    if (lv <= 0) {
      this.activeMines = [];
      this.scene3d.syncLandminesVisual([]);
      return;
    }
    const desiredCount = 2 + lv; // Lv.1=3, Lv.2=4, Lv.3=5, Lv.4=6, Lv.5=7 mines!
    this.activeMines = [];
    for (let i = 0; i < desiredCount; i++) {
      const spreadX = ((i + 0.5) / desiredCount - 0.5) * 9.2 + (Math.random() - 0.5) * 0.6;
      const z = 1.6 - (i % 2) * 2.8 - Math.random() * 1.2;
      this.activeMines.push({
        id: this.nextMineId++,
        x: THREE.MathUtils.clamp(spreadX, -4.8, 4.8),
        z
      });
    }
    this.scene3d.syncLandminesVisual(this.activeMines);
  }

  _spawnNextZombie() {
    if (this.waveQueue.length === 0) return;
    const archKey = this.waveQueue.shift();
    const arch = ZOMBIE_ARCHETYPES[archKey] || ZOMBIE_ARCHETYPES.walker;

    const lanes = arch.isBoss ? [0] : [-5.4, -2.7, 0, 2.7, 5.4];
    let bestLane = lanes[Math.floor(Math.random() * lanes.length)];
    let bestDist = -1;
    lanes.forEach((lx) => {
      let nearest = 999;
      this.zombies.forEach((z) => {
        if (!z.dying) nearest = Math.min(nearest, Math.hypot(z.x - lx, z.z - -24));
      });
      if (nearest > bestDist) {
        bestDist = nearest;
        bestLane = lx;
      }
    });

    const waveScale = 1 + (this.wave - 1) * 0.16;
    const maxHp = Math.round(92 * arch.hpMult * waveScale);
    const word = this._pickRandomWord();

    const z = {
      id: this.nextZombieId++,
      archetype: archKey,
      isBoss: !!arch.isBoss,
      name: arch.name,
      x: bestLane + (arch.isBoss ? 0 : (Math.random() - 0.5) * 0.7),
      z: arch.isBoss ? -23.5 : -24.5 - Math.random() * 2.8,
      hp: maxHp,
      maxHp,
      speed: arch.speed * (1 + Math.min(0.45, (this.wave - 1) * 0.025)),
      dmg: arch.dmg,
      reward: arch.reward,
      word,
      stunTimer: 0,
      electricSlowTimer: 0,
      atBunker: false,
      attackTimer: 0,
      bossSkillCooldown: 8.0,
      bossCasting: false,
      bossCastElapsed: 0,
      bossCastDuration: 5.2,
      bossInterruptDmgTaken: 0,
      bossInterruptThreshold: Math.round(maxHp * 0.14),
      dying: false
    };

    this.zombies.push(z);

    if (!this.bountyWord) {
      this._assignBountyWord(z.word);
    }

    const isBounty = this.bountyWord && z.word.en === this.bountyWord.en;
    const showCrown = this.beginnerAssist || this.bountyHintRevealed;
    this.scene3d.spawnZombieVisual(z, isBounty && showCrown, this.beginnerAssist);
    this.ui.onHudUpdate();
  }

  _assignBountyWord(wordObj) {
    this.bountyWord = wordObj;
    this.bountyWaitTimer = 0;
    this.bountyHintRevealed = false;
    this._refreshAllZombieWordTags();
    this.ui.onHudUpdate();
  }

  _ensureActiveBounty() {
    const alive = this.zombies.filter((z) => !z.dying);
    if (alive.length === 0) {
      this.bountyWord = null;
      return;
    }
    const stillPresent =
      this.bountyWord && alive.some((z) => z.word.en === this.bountyWord.en);
    if (!stillPresent) {
      // Pick one of the active zombies on field as the new Bounty Target!
      const pick = alive[Math.floor(Math.random() * alive.length)];
      this._assignBountyWord(pick.word);
    }
  }

  _refreshAllZombieWordTags() {
    const showCrown = this.beginnerAssist || this.bountyHintRevealed;
    this.zombies.forEach((z) => {
      if (z.dying) return;
      const isBounty = this.bountyWord && z.word.en === this.bountyWord.en;
      this.scene3d.updateZombieWordTag(
        z.id,
        z.word,
        isBounty && showCrown,
        this.beginnerAssist
      );
    });
  }

  revealBountyHintNow() {
    if (!this.bountyWord) return;
    this.bountyHintRevealed = true;
    this._refreshAllZombieWordTags();
    sfx.speakWord(this.bountyWord.en);
  }

  speakBountyWord() {
    if (this.bountyWord) {
      sfx.speakWord(this.bountyWord.en);
    }
  }

  // ========= WEAPONS & DIRECT BODY/HEAD SHOOTING =========
  selectWeapon(weaponId) {
    if (!this.ownedWeapons.has(weaponId)) {
      const w = WEAPONS.find((item) => item.id === weaponId);
      if (w) this.ui.toast(`ยังไม่ได้ปลดล็อก ${w.name} (กดปุ่ม "ฐานทัพ & อาวุธ" เพื่อซื้อ)`);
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
    const spread = this.scene3d.isAds ? stats.spread * 0.32 : stats.spread;
    const tracePoints = [];
    const perZombieHits = new Map();
    let firstHitPoint = null;

    for (let i = 0; i < pellets; i++) {
      const res = this.scene3d.raycastFromNdc(ndcX, ndcY, i === 0 ? 0 : spread * 2.2);
      tracePoints.push(res.point);
      if (res.hit && res.data) {
        if (!firstHitPoint) firstHitPoint = res.point;
        const entry = perZombieHits.get(res.data.zombieId) || {
          zombieId: res.data.zombieId,
          headCount: 0,
          bodyCount: 0,
          point: res.point
        };
        if (res.data.hitType === 'head') entry.headCount++;
        else entry.bodyCount++;
        perZombieHits.set(res.data.zombieId, entry);
      }
    }

    if (snapCamera && firstHitPoint) {
      this.scene3d.snapAimTowardWorldPoint(firstHitPoint);
    }

    this.scene3d.fireWeaponVisual(stats, tracePoints);

    // Apply direct bullet damage to every zombie hit!
    perZombieHits.forEach((hitInfo) => {
      const z = this.zombies.find((item) => item.id === hitInfo.zombieId && !item.dying);
      if (!z) return;

      const isHead = hitInfo.headCount > 0;
      const totalDmg = Math.round(
        stats.dmg * (hitInfo.headCount * 2.4 + hitInfo.bodyCount * 1.0)
      );

      if (isHead) {
        sfx.headshot();
        this.scene3d.spawnShatterFX(hitInfo.point, 0xf43f5e, 10);
        this.ui.spawnFloatText(hitInfo.point, `HEADSHOT! -${totalDmg}`, '#fb7185');
      } else {
        sfx.bodyHit();
        this.scene3d.spawnShatterFX(hitInfo.point, 0xfacc15, 6);
        this.ui.spawnFloatText(hitInfo.point, `-${totalDmg}`, '#fde047');
      }

      this.scene3d.flashZombieHit(z.id, isHead);
      this.ui.flashHitmarker(isHead);

      // Physical knockback on shotgun / sniper hits!
      if (!z.isBoss && (stats.id === 'shotgun' || stats.id === 'sniper' || isHead)) {
        const push = stats.id === 'shotgun' ? 0.75 : stats.id === 'sniper' ? 0.95 : 0.22;
        z.z = Math.max(-25, z.z - push);
      }

      // Plasma splash damage to neighboring zombies
      if (stats.splashRadius) {
        this.zombies.forEach((other) => {
          if (other.id !== z.id && !other.dying) {
            if (Math.hypot(other.x - z.x, other.z - z.z) <= stats.splashRadius) {
              this._damageZombie(other, Math.round(totalDmg * 0.42), 'player');
            }
          }
        });
      }

      this._damageZombie(z, totalDmg, 'player', hitInfo.point);
    });

    if (this.ammoMap[this.currentWeaponId] <= 0) {
      setTimeout(() => {
        if (this.ammoMap[this.currentWeaponId] <= 0) this.startReload();
      }, 150);
    }

    this.ui.onHudUpdate();
  }

  _damageZombie(z, dmg, source = 'player', hitPoint = null) {
    if (z.dying) return false;
    z.hp -= dmg;

    // Boss special attack interrupt check (shoot the boss while casting to blow up its barrel!)
    if (z.isBoss && z.bossCasting) {
      z.bossInterruptDmgTaken += dmg;
      if (z.bossInterruptDmgTaken >= z.bossInterruptThreshold) {
        z.bossCasting = false;
        z.bossSkillCooldown = 9.0;
        z.stunTimer = 3.0;
        const bonusBlast = Math.round(z.maxHp * 0.12);
        z.hp -= bonusBlast;
        this.scene3d.setBossCastingVisual(z.id, false);
        const bossPos = new THREE.Vector3(z.x, 2.2, z.z);
        this.scene3d.spawnExplosionShockwave(bossPos, 4.2, 0xf97316);
        sfx.explosion();
        this.ui.spawnFloatText(bossPos, `ระเบิดถังคามือบอส! -${bonusBlast}`, '#fde047');
      }
    }

    if (z.hp <= 0) {
      z.hp = 0;
      z.dying = true;
      this.kills++;

      const deathPos = hitPoint || new THREE.Vector3(z.x, 1.5, z.z);
      const isBountyMatch = this.bountyWord && z.word.en === this.bountyWord.en;

      // Record & speak vocabulary word so player learns effortlessly!
      this._recordWordLearned(z.word.en);
      if (source === 'player' || isBountyMatch) {
        sfx.speakWord(z.word.en);
      }

      if (isBountyMatch) {
        // WORD BOUNTY JACKPOT: 3x Coins + Chain Lightning Strike + Bunker Shield Heal!
        this.bountiesClaimed++;
        this.combo = Math.min(15, this.combo + 1);
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        const jackpotCoins = Math.round(z.reward * 3 * (1 + (this.combo - 1) * 0.1));
        this.coins += jackpotCoins;
        this.hp = Math.min(this.maxHp, this.hp + 6);

        sfx.bountyJackpot();
        this.ui.spawnFloatText(
          deathPos.clone().add(new THREE.Vector3(0, 0.35, 0)),
          `★ ค่าหัว x3! ${z.word.en} = ${z.word.th} (+${jackpotCoins} เหรียญ)`,
          '#fde047'
        );

        this._triggerBountyChainLightning(z);
      } else {
        const coinGain = Math.round(z.reward * (1 + (this.combo - 1) * 0.06));
        this.coins += coinGain;
        this.ui.spawnFloatText(
          deathPos,
          `${z.word.en} = ${z.word.th} (+${coinGain})`,
          '#7dd3fc'
        );
      }

      this.scene3d.killAndRemoveZombie(z.id);
      const idx = this.zombies.indexOf(z);
      if (idx !== -1) this.zombies.splice(idx, 1);

      this._ensureActiveBounty();
      this.ui.onHudUpdate();
      return true;
    }

    return false;
  }

  _triggerBountyChainLightning(originZombie) {
    const fromPt = new THREE.Vector3(originZombie.x, 1.3, originZombie.z);
    const candidates = this.zombies
      .filter((other) => !other.dying && other.id !== originZombie.id)
      .sort(
        (a, b) =>
          Math.hypot(a.x - originZombie.x, a.z - originZombie.z) -
          Math.hypot(b.x - originZombie.x, b.z - originZombie.z)
      )
      .slice(0, 3);

    let prevPt = fromPt;
    candidates.forEach((target) => {
      const toPt = new THREE.Vector3(target.x, 1.3, target.z);
      this.scene3d.spawnLightningArc(prevPt, toPt, 0xfde047, 0.24);
      this.scene3d.spawnShatterFX(toPt, 0x38bdf8, 8);
      target.stunTimer = Math.max(target.stunTimer, 1.4);
      this._damageZombie(target, 95 + this.wave * 10, 'lightning', toPt);
      prevPt = toPt;
    });
  }

  _recordWordLearned(enWord) {
    if (!this.learnedWords.has(enWord)) {
      this.learnedWords.add(enWord);
      this._saveProgress();
    }
  }

  throwFragGrenade() {
    if (!this.running || this.paused) return;
    if (this.grenades <= 0) {
      this.ui.toast('ระเบิดหมด! ซื้อเพิ่มได้ในหน้า ฐานทัพ & อาวุธ');
      return;
    }
    this.grenades--;
    this.ui.onHudUpdate();

    this.scene3d.throwGrenade3D((blastCenter) => {
      sfx.explosion();
      const snapshot = [...this.zombies];
      snapshot.forEach((z) => {
        if (z.dying) return;
        const dist = Math.hypot(z.x - blastCenter.x, z.z - blastCenter.z);
        if (dist <= 6.6) {
          z.stunTimer = Math.max(z.stunTimer, 2.0);
          this._damageZombie(z, 260, 'player');
        }
      });
    });
  }

  // ========= SHOP: WEAPONS, UPGRADES & 3D BASE DEFENSES =========
  buyOrEquipWeapon(weaponId) {
    const w = WEAPONS.find((item) => item.id === weaponId);
    if (!w) return false;
    if (this.ownedWeapons.has(weaponId)) {
      this.selectWeapon(weaponId);
      return true;
    }
    if (this.coins < w.cost) {
      this.ui.toast('เหรียญไม่พอซื้อปืนกระบอกนี้!');
      return false;
    }
    this.coins -= w.cost;
    this.ownedWeapons.add(weaponId);
    this.ammoMap[weaponId] = this.getWeaponStats(weaponId).magSize;
    this.selectWeapon(weaponId);
    sfx.bountyJackpot();
    this.ui.toast(`ปลดล็อก ${w.name} แล้ว!`);
    return true;
  }

  upgradeWeaponStat(weaponId, type) {
    if (!this.ownedWeapons.has(weaponId)) return false;
    const upg = this.weaponUpgrades[weaponId];
    const lv = type === 'dmg' ? upg.dmgLv : upg.magLv;
    if (lv >= 5) return false;
    const cost = 100 + lv * 80;
    if (this.coins < cost) {
      this.ui.toast('เหรียญไม่พออัปเกรด!');
      return false;
    }
    this.coins -= cost;
    if (type === 'dmg') upg.dmgLv++;
    else {
      upg.magLv++;
      this.ammoMap[weaponId] = this.getWeaponStats(weaponId).magSize;
    }
    sfx.headshot();
    this.ui.onHudUpdate();
    return true;
  }

  upgradeBaseDefense(defId) {
    const spec = BASE_DEFENSES.find((d) => d.id === defId);
    if (!spec) return false;
    const curLv = this.baseLevels[defId] || 0;
    if (curLv >= spec.maxLv) return false;
    const cost = this.getDefenseUpgradeCost(defId);
    if (this.coins < cost) {
      this.ui.toast('เหรียญไม่พอสร้าง/อัปเกรดฐานทัพ!');
      return false;
    }

    this.coins -= cost;
    this.baseLevels[defId] = curLv + 1;
    this.scene3d.syncBaseDefenses(this.baseLevels);
    if (defId === 'mines') {
      this._replenishWaveLandmines();
    }
    sfx.bountyJackpot();
    this.ui.toast(`อัปเกรด ${spec.name} เป็น Lv.${this.baseLevels[defId]}!`);
    this.ui.onHudUpdate();
    return true;
  }

  buySupply(kind) {
    if (kind === 'grenade') {
      if (this.coins < 80) return false;
      this.coins -= 80;
      this.grenades++;
      sfx.headshot();
    } else if (kind === 'repair') {
      if (this.hp >= this.maxHp || this.coins < 70) return false;
      this.coins -= 70;
      this.hp = Math.min(this.maxHp, this.hp + 50);
      sfx.headshot();
    } else if (kind === 'armor') {
      if (this.bunkerArmorLv >= 5) return false;
      const cost = 140 * this.bunkerArmorLv;
      if (this.coins < cost) return false;
      this.coins -= cost;
      this.bunkerArmorLv++;
      this.maxHp += 35;
      this.hp = Math.min(this.maxHp, this.hp + 35);
      sfx.bountyJackpot();
    }
    this.ui.onHudUpdate();
    return true;
  }

  // ========= AUTOMATED 3D BASE DEFENSES TICK =========
  _updateBaseDefenses(dt) {
    if (this.zombies.length === 0) return;

    // 1. 3D AUTO-TURRETS
    const tLv = this.baseLevels.turret;
    if (tLv > 0) {
      this.turretCooldown -= dt;
      if (this.turretCooldown <= 0) {
        const interval = Math.max(0.28, 0.74 - tLv * 0.09);
        this.turretCooldown = interval;
        const target = this._getClosestZombieToBase(22);
        if (target) {
          const hitPt = new THREE.Vector3(target.x, 1.15, target.z);
          this.scene3d.fireTurretVisual(this.turretShotIdx++, hitPt);
          this.scene3d.flashZombieHit(target.id, false);
          sfx.turretPop();
          const dmg = 18 + tLv * 11;
          this._damageZombie(target, dmg, 'turret', hitPt);
        }
      }
    }

    // 2. 3D ELECTRIC SHOCK FENCE (z between 2.4 and 6.2)
    const fLv = this.baseLevels.fence;
    if (fLv > 0) {
      this.fenceTickTimer -= dt;
      const doZap = this.fenceTickTimer <= 0;
      if (doZap) this.fenceTickTimer = 0.62;

      let zappedAny = false;
      const snapshot = [...this.zombies];
      snapshot.forEach((z) => {
        if (z.dying) return;
        if (z.z >= 2.3) {
          z.electricSlowTimer = 0.25;
          if (doZap) {
            zappedAny = true;
            const pylonOrigin = new THREE.Vector3(
              THREE.MathUtils.clamp(Math.round(z.x / 2.4) * 2.4, -4.8, 4.8),
              1.02,
              5.55
            );
            const zPt = new THREE.Vector3(z.x, 1.1, z.z);
            this.scene3d.spawnLightningArc(pylonOrigin, zPt, 0x38bdf8, 0.16);
            this._damageZombie(z, 12 + fLv * 9, 'fence', zPt);
          }
        }
      });
      if (zappedAny) sfx.electricZap();
    }

    // 3. 3D PROXIMITY LANDMINES
    if (this.activeMines.length > 0) {
      let mineTriggered = false;
      for (let mIdx = this.activeMines.length - 1; mIdx >= 0; mIdx--) {
        const mine = this.activeMines[mIdx];
        const triggerer = this.zombies.find(
          (z) => !z.dying && Math.hypot(z.x - mine.x, z.z - mine.z) <= 1.25
        );
        if (triggerer) {
          mineTriggered = true;
          this.activeMines.splice(mIdx, 1);
          const center = new THREE.Vector3(mine.x, 0.2, mine.z);
          this.scene3d.spawnExplosionShockwave(center, 4.2, 0xf97316);
          sfx.explosion();
          const blastDmg = 135 + this.baseLevels.mines * 45;
          const snapshot = [...this.zombies];
          snapshot.forEach((z) => {
            if (!z.dying && Math.hypot(z.x - mine.x, z.z - mine.z) <= 4.0) {
              if (!z.isBoss) z.z = Math.max(-24, z.z - 1.2);
              this._damageZombie(z, blastDmg, 'mine', center);
            }
          });
        }
      }
      if (mineTriggered) {
        this.scene3d.syncLandminesVisual(this.activeMines);
      }
    }

    // 4. WATCHTOWER SNIPER SOLDIERS
    const gLv = this.baseLevels.guards;
    if (gLv > 0) {
      this.guardCooldown -= dt;
      if (this.guardCooldown <= 0) {
        this.guardCooldown = Math.max(0.95, 2.3 - gLv * 0.28);
        const target = this._getClosestZombieToBase(26);
        if (target) {
          const hitPt = new THREE.Vector3(target.x, 1.35, target.z);
          this.scene3d.fireGuardSniperVisual(this.guardShotIdx++, hitPt);
          this.scene3d.flashZombieHit(target.id, true);
          const sDmg = 46 + gLv * 26;
          this.ui.spawnFloatText(hitPt, `พลซุ่มยิง -${sDmg}`, '#93c5fd');
          this._damageZombie(target, sDmg, 'guard', hitPt);
        }
      }
    }
  }

  _getClosestZombieToBase(maxRangeZ = 25) {
    let best = null;
    let maxZ = -999;
    this.zombies.forEach((z) => {
      if (!z.dying && z.z > -maxRangeZ && z.z > maxZ) {
        maxZ = z.z;
        best = z;
      }
    });
    return best;
  }

  // ========= MAIN FRAME UPDATE =========
  update(dt) {
    if (!this.running || this.paused) return;

    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.ammoMap[this.currentWeaponId] = this.getWeaponStats().magSize;
        this.ui.onWeaponChanged();
        this.ui.onHudUpdate();
      }
    }

    // Hold-to-fire for automatic weapons (and rapid tap comfort)
    if (this.isTriggerHeld && this.fireCooldown <= 0 && this.reloadTimer <= 0) {
      const stats = this.getWeaponStats();
      if (stats.auto) {
        this.shootAtNdc(0, 0, false);
      }
    }

    // Automatic Beginner-Friendly Bounty Radar Pulse after 6 seconds so nobody ever gets stuck!
    if (this.bountyWord && !this.bountyHintRevealed && !this.beginnerAssist) {
      this.bountyWaitTimer += dt;
      if (this.bountyWaitTimer >= 6.0) {
        this.bountyHintRevealed = true;
        this._refreshAllZombieWordTags();
      }
    }

    // Wave Spawning
    const hasBossAlive = this.zombies.some((z) => z.isBoss && !z.dying);
    const maxOnField = hasBossAlive ? 4 : Math.min(7, 3 + Math.floor(this.wave / 2));

    if (this.waveQueue.length > 0 && this.zombies.length < maxOnField) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnNextZombie();
        this.spawnTimer = Math.max(1.0, 2.1 - this.wave * 0.07);
      }
    }

    // Automated 3D Base Defenses
    this._updateBaseDefenses(dt);

    // Wave Clear Check
    if (this.waveQueue.length === 0 && this.zombies.length === 0) {
      if (this.betweenWaveTimer <= 0) {
        const bonus = 55 + this.wave * 18;
        this.coins += bonus;
        sfx.waveClear();
        this.ammoMap[this.currentWeaponId] = this.getWeaponStats().magSize;
        this.reloadTimer = 0;
        this.scene3d.cancelReloadAnim();
        this.ui.toast(`ผ่านเวฟที่ ${this.wave}! รับโบนัส +${bonus} เหรียญ`);
        this.betweenWaveTimer = 2.4;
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

    // Update Zombies & Funnel Close Zombies Cleanly Into Bunker Sightline!
    const bunkerLineZ = 5.95;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.dying) continue;

      if (z.stunTimer > 0) z.stunTimer = Math.max(0, z.stunTimer - dt);
      if (z.electricSlowTimer > 0) z.electricSlowTimer = Math.max(0, z.electricSlowTimer - dt);

      // Boss Special Explosive Barrel Cast (interrupt by shooting the Boss!)
      if (z.isBoss) {
        if (z.bossCasting) {
          z.bossCastElapsed += dt;
          if (z.bossCastElapsed >= z.bossCastDuration) {
            z.bossCasting = false;
            z.bossSkillCooldown = 8.5;
            this.scene3d.launchBossProjectile(z.id, () => {
              this._damageBunker(24);
            });
          }
        } else if (z.stunTimer <= 0 && z.z > -18) {
          z.bossSkillCooldown -= dt;
          if (z.bossSkillCooldown <= 0) {
            z.bossCasting = true;
            z.bossCastElapsed = 0;
            z.bossInterruptDmgTaken = 0;
            sfx.bossSiren();
            this.scene3d.setBossCastingVisual(z.id, true);
          }
        }
      }

      if (z.z < bunkerLineZ) {
        if (z.stunTimer <= 0 && !z.bossCasting) {
          const slowMult = z.electricSlowTimer > 0 ? Math.max(0.38, 0.58 - this.baseLevels.fence * 0.04) : 1.0;
          z.z = Math.min(bunkerLineZ, z.z + z.speed * slowMult * dt);

          // Gently funnel lateral zombies toward central bunker gate (|x| <= 4.3) so they never hide in side corners!
          if (Math.abs(z.x) > 4.3 && z.z > -2) {
            z.x = THREE.MathUtils.lerp(z.x, Math.sign(z.x) * 4.1, dt * 1.2);
          }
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

    this._ensureActiveBounty();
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
