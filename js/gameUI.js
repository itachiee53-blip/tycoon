import { ALL_VOCAB_WORDS } from './vocabData.js';
import {
  SHOP_CHARACTERS,
  SHOP_ARMORS,
  SHOP_WEAPONS,
  loadPlayerSave,
  persistPlayerSave,
} from './shopData.js';
import { ZombieBattleScene, BIOMES } from './gameScene.js';
import { audioManager } from './audioManager.js';

export class GameController {
  constructor({ onExitToTitle, onOpenShopFromGame, speakWord, showToast }) {
    this.onExitToTitle = onExitToTitle;
    this.onOpenShopFromGame = onOpenShopFromGame;
    this.speakWord = speakWord;
    this.showToast = showToast;

    this.scene = new ZombieBattleScene(document.getElementById('game-stage'));
    this.isOpen = false;
    this.state = 'idle'; // 'playing' | 'paused' | 'upgrade' | 'gameover'

    // Wave & Economy state
    this.wave = 1;
    this.maxHp = 100;
    this.hp = 100;
    this.combo = 0;
    this.kills = 0;
    this.waveEarnedCoins = 0;

    // Base upgrades (reset per run, bought with earned coins)
    this.base = {
      barricadeLv: 1,
      alliesLv: 0,
      turretLv: 0,
    };

    // Wave spawning queue
    this._spawnQueue = [];
    this._spawnTimer = 0;
    this._zIdSeq = 1;
    this._allyFireTimer = 1.8;
    this._turretFireTimer = 1.5;

    // Vocab & Weapon state
    this.targetZombieId = null;
    this.currentChoices = [];
    this.ammo = 12;
    this.reloading = false;
    this.shotLockUntil = 0;
    this.missedWords = new Set();
    this.seenWordCount = 0;
    this.hintUnlocked = false;
    this._labelEls = new Map();

    // Cached DOM refs
    this.elScreen = document.getElementById('game-screen');
    this.elLabels = document.getElementById('game-zombie-labels');
    this.elVocabBar = document.getElementById('game-vocab-choices');
    this.elOverlay = document.getElementById('game-modal-overlay');
    this.elOverlayBody = document.getElementById('game-modal-body');

    this._bindHudEvents();
  }

  _bindHudEvents() {
    document.getElementById('btn-game-pause').addEventListener('click', () => {
      audioManager.playUiClick();
      if (this.state === 'playing') this._openPauseOverlay();
      else if (this.state === 'paused') this._resumeFromOverlay();
    });

    document.getElementById('btn-game-reload').addEventListener('click', () => {
      this._triggerReload();
    });

    document.getElementById('btn-game-speak-target').addEventListener('click', () => {
      const target = this._getTargetZombie();
      if (target?.wordObj) this.speakWord(target.wordObj.speak);
    });
  }

  async startNewRun() {
    this.save = loadPlayerSave();
    const armor = this._getArmor();
    const weapon = this._getWeapon();

    this.isOpen = true;
    this.state = 'playing';
    this.wave = 1;
    this.combo = 0;
    this.kills = 0;
    this.waveEarnedCoins = 0;
    this.base = { barricadeLv: 1, alliesLv: 0, turretLv: 0 };
    this.maxHp = 100 + (armor?.hpBonus || 0);
    this.hp = this.maxHp;
    this.ammo = weapon.mag;
    this.reloading = false;
    this.missedWords.clear();

    this.elScreen.classList.remove('hidden');
    this.elOverlay.classList.add('hidden');
    audioManager.setScreen('game');
    audioManager.playUiOpen();

    await this.scene.ensureLoaded(weapon.glb);
    await this.scene.setPlayerWeapon(weapon);
    this.scene.syncBaseUpgrades(this.base);
    this.scene.setActive(true);

    this._startWave(1);
  }

  async refreshEquippedLoadout() {
    if (!this.isOpen) return;
    this.save = loadPlayerSave();
    const armor = this._getArmor();
    const weapon = this._getWeapon();
    const oldMax = this.maxHp;
    this.maxHp = 100 + (armor?.hpBonus || 0) + (this.base.barricadeLv - 1) * 50;
    if (this.maxHp > oldMax) this.hp += (this.maxHp - oldMax);
    this.ammo = weapon.mag;
    this.reloading = false;
    await this.scene.setPlayerWeapon(weapon);
    this._updateHud();
  }

  exitToTitle() {
    this.isOpen = false;
    this.state = 'idle';
    this.scene.clearAllZombies();
    this._clearAllLabels();
    this.scene.setActive(false);
    this.elScreen.classList.add('hidden');
    this.elOverlay.classList.add('hidden');
    if (this.onExitToTitle) this.onExitToTitle();
  }

  _getArmor() {
    return SHOP_ARMORS.find((a) => a.id === this.save.equippedArmor) || SHOP_ARMORS[0];
  }

  _getWeapon() {
    return SHOP_WEAPONS.find((w) => w.id === this.save.equippedWeapon) || SHOP_WEAPONS[0];
  }

  _getCharacter() {
    return SHOP_CHARACTERS.find((c) => c.id === this.save.equippedChar) || SHOP_CHARACTERS[0];
  }

  _startWave(waveNum) {
    this.wave = waveNum;
    this.state = 'playing';
    this.waveEarnedCoins = 0;
    this.elOverlay.classList.add('hidden');
    this.scene.clearAllZombies();
    this._clearAllLabels();

    // Rotate 4 distinct visual biomes every 2 waves so stages feel fresh!
    const biomeIdx = Math.floor((waveNum - 1) / 2) % BIOMES.length;
    const biome = this.scene.setBiome(biomeIdx);

    // Pick wave modifier flavor for variety!
    const isBossWave = waveNum % 3 === 0;
    const isRushWave = !isBossWave && waveNum >= 2 && waveNum % 2 === 0;
    const waveModeLabel = isBossWave
      ? 'บอสบุก!'
      : isRushWave
        ? 'ซอมบี้วิ่งไว!'
        : 'ป้องกันด่าน';

    document.getElementById('game-zone-pill').textContent = `${biome.name} · ${waveModeLabel}`;

    // Build wave spawn queue (scales smoothly; coins stay balanced!)
    const totalCount = Math.min(18, 4 + Math.floor(waveNum * 1.6));
    const queue = [];
    const baseHp = 26 + (waveNum - 1) * 9;
    const baseSpeed = Math.min(1.85, 0.72 + (waveNum - 1) * 0.08);

    for (let i = 0; i < totalCount; i++) {
      let type = i % 2 === 0 ? 'normal' : 'worker';
      let hp = baseHp;
      let speed = baseSpeed;

      if (isRushWave && i % 2 === 1) {
        type = 'sprinter';
        hp = Math.round(baseHp * 0.85);
        speed = baseSpeed * 1.48;
      } else if (waveNum >= 2 && i === Math.floor(totalCount * 0.65)) {
        type = 'tank';
        hp = Math.round(baseHp * 2.2);
        speed = baseSpeed * 0.74;
      }

      if (isBossWave && i === totalCount - 1) {
        type = 'boss';
        hp = Math.round(baseHp * 4.2);
        speed = baseSpeed * 0.62;
      }

      queue.push({
        type,
        maxHp: hp,
        speed,
        laneX: (Math.random() - 0.5) * 6.8,
        spawnZ: -21 - Math.random() * 6,
      });
    }

    this._spawnQueue = queue;
    this._spawnNextFromQueue();
    this._spawnTimer = 1.6;
    this._updateHud();
    this.showToast(`เวฟ ${waveNum}: ${biome.name}`);
  }

  _pickNextVocabWord() {
    // Prioritize missed words 35% of the time so player masters weak vocabulary!
    if (this.missedWords.size > 0 && Math.random() < 0.35) {
      const arr = [...this.missedWords];
      const enKey = arr[Math.floor(Math.random() * arr.length)];
      const found = ALL_VOCAB_WORDS.find((w) => w.en === enKey);
      if (found) return found;
    }
    const idx = Math.floor(Math.random() * ALL_VOCAB_WORDS.length);
    return ALL_VOCAB_WORDS[idx];
  }

  _spawnNextFromQueue() {
    if (this._spawnQueue.length === 0) return;
    const spec = this._spawnQueue.shift();
    const wordObj = this._pickNextVocabWord();
    const zObj = this.scene.spawnZombie({
      id: `z_${this._zIdSeq++}`,
      ...spec,
      wordObj,
    });
    if (!zObj) return;

    // Create screen-projected HTML label for zombie's Thai meaning & HP
    const el = document.createElement('button');
    el.className = `z-label ${zObj.type === 'boss' ? 'boss' : zObj.type === 'tank' ? 'tank' : ''}`;
    el.innerHTML = `
      <span class="z-th">${wordObj.th}</span>
      <span class="z-hp-track"><span class="z-hp-fill" style="width:100%"></span></span>
    `;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this._focusZombie(zObj.id);
    });
    this.elLabels.appendChild(el);
    this._labelEls.set(zObj.id, el);

    if (!this.targetZombieId) {
      this._focusZombie(zObj.id);
    }
  }

  _getTargetZombie() {
    const list = this.scene.activeZombies;
    if (list.length === 0) return null;
    let t = list.find((z) => z.id === this.targetZombieId);
    if (!t) {
      // Pick closest threatening zombie (highest z)
      t = [...list].sort((a, b) => b.root.position.z - a.root.position.z)[0];
      this.targetZombieId = t.id;
      this.hintUnlocked = false;
      this._buildChoicesForTarget(t);
    }
    return t;
  }

  _focusZombie(id) {
    const z = this.scene.activeZombies.find((item) => item.id === id);
    if (!z) return;
    this.targetZombieId = id;
    this.hintUnlocked = false;
    this._buildChoicesForTarget(z);
    this._renderTargetBanner(z);
  }

  _buildChoicesForTarget(zObj) {
    const correct = zObj.wordObj;
    const pool = ALL_VOCAB_WORDS.filter((w) => w.en !== correct.en);
    const distractors = [];
    while (distractors.length < 3 && pool.length > 0) {
      const i = Math.floor(Math.random() * pool.length);
      distractors.push(pool.splice(i, 1)[0]);
    }
    const choices = [correct, ...distractors];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    this.currentChoices = choices;
    this._renderChoiceButtons();
    this._renderTargetBanner(zObj);
  }

  _renderTargetBanner(zObj) {
    const elBanner = document.getElementById('game-target-meaning');
    if (!zObj) {
      elBanner.textContent = 'กำลังรอซอมบี้...';
      return;
    }
    const typeTag = zObj.type === 'boss' ? '[บอส] ' : zObj.type === 'tank' ? '[เกราะ] ' : zObj.type === 'sprinter' ? '[วิ่งไว] ' : '';
    elBanner.textContent = `${typeTag}${zObj.wordObj.th}`;
  }

  _renderChoiceButtons() {
    this.elVocabBar.innerHTML = this.currentChoices
      .map(
        (w, idx) => `
      <button class="vocab-choice-btn" data-idx="${idx}" data-en="${w.en}">
        <span class="vc-en">${w.en}</span>
        <span class="vc-read">${w.reading}</span>
      </button>
    `
      )
      .join('');

    this.elVocabBar.querySelectorAll('.vocab-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => this._handleVocabAnswer(btn.dataset.en, btn));
    });
  }

  _handleVocabAnswer(chosenEn, btnEl) {
    if (this.state !== 'playing') return;
    const now = performance.now();
    if (now < this.shotLockUntil) return;

    if (this.reloading) {
      this.showToast('กำลังรีโหลดกระสุน...');
      return;
    }
    if (this.ammo <= 0) {
      this._triggerReload();
      return;
    }

    const target = this._getTargetZombie();
    if (!target) return;

    const correctWord = target.wordObj;
    if (chosenEn === correctWord.en) {
      // CORRECT! Shoot directly with equipped FPS gun!
      const weapon = this._getWeapon();
      this.ammo = Math.max(0, this.ammo - 1);
      this.combo++;
      this.missedWords.delete(correctWord.en);

      audioManager.playGunshot(weapon.id);
      this.scene.aimAndShootAt(target, false, false);
      // Speak ONLY the correctly answered English word cleanly right after shot!
      const spokenText = correctWord.speak;
      setTimeout(() => {
        if (this.isOpen) this.speakWord(spokenText);
      }, 115);

      const mult = Math.min(1.6, 1 + (this.combo - 1) * 0.08);
      const dmg = Math.round(weapon.damage * mult);
      this._damageZombie(target, dmg, true);

      if (this.ammo <= 0) {
        setTimeout(() => {
          if (this.isOpen && this.state === 'playing' && this.ammo <= 0) this._triggerReload();
        }, 220);
      }
      this._updateHud();
    } else {
      // WRONG CHOICE: play dull buzz ONLY (NEVER speak English word on wrong tap!)
      this.combo = 0;
      this.missedWords.add(correctWord.en);
      this.shotLockUntil = now + 450;
      audioManager.playWrongAnswer();
      btnEl.classList.add('wrong');
      setTimeout(() => btnEl.classList.remove('wrong'), 420);

      this.showToast(`ยังไม่ตรง! กดคำอังกฤษที่แปลว่า "${correctWord.th}"`);
      this._updateHud();
    }
  }

  _damageZombie(zObj, dmg, fromPlayer) {
    zObj.hp -= dmg;
    if (zObj.hp <= 0) {
      this.kills++;
      // Balanced coin reward (not too easy!)
      const reward =
        zObj.type === 'boss'
          ? 55
          : zObj.type === 'tank'
            ? 20
            : zObj.type === 'sprinter'
              ? 12
              : 9;
      this.save.coins += reward;
      this.waveEarnedCoins += reward;
      persistPlayerSave(this.save);

      this.scene.removeZombie(zObj);
      this._removeLabel(zObj.id);

      if (this.targetZombieId === zObj.id) {
        this.targetZombieId = null;
        const nextT = this._getTargetZombie();
        if (!nextT) this._renderTargetBanner(null);
      }
      this._checkWaveCleared();
    } else {
      // Zombie survived shot (Armored Tank / Boss): update HP bar & rotate to a fresh vocab word on player hits!
      const el = this._labelEls.get(zObj.id);
      if (el) {
        const fill = el.querySelector('.z-hp-fill');
        if (fill) fill.style.width = `${Math.max(0, (zObj.hp / zObj.maxHp) * 100)}%`;
      }
      if (fromPlayer) {
        zObj.wordObj = this._pickNextVocabWord();
        if (el) {
          const th = el.querySelector('.z-th');
          if (th) th.textContent = zObj.wordObj.th;
        }
        if (zObj.id === this.targetZombieId) {
          this._buildChoicesForTarget(zObj);
        }
      }
    }
  }

  _triggerReload() {
    if (this.reloading || this.state !== 'playing') return;
    const weapon = this._getWeapon();
    if (this.ammo >= weapon.mag) return;
    this.reloading = true;
    audioManager.playReload();
    this._updateHud();
    setTimeout(() => {
      this.ammo = weapon.mag;
      this.reloading = false;
      this._updateHud();
    }, 950);
  }

  _checkWaveCleared() {
    if (this.state !== 'playing') return;
    if (this._spawnQueue.length === 0 && this.scene.activeZombies.length === 0) {
      const clearBonus = 25 + this.wave * 8;
      this.save.coins += clearBonus;
      this.waveEarnedCoins += clearBonus;
      persistPlayerSave(this.save);
      audioManager.playUiConfirm();
      this._openUpgradeOverlay();
    }
  }

  _removeLabel(id) {
    const el = this._labelEls.get(id);
    if (el) el.remove();
    this._labelEls.delete(id);
  }

  _clearAllLabels() {
    this._labelEls.forEach((el) => el.remove());
    this._labelEls.clear();
  }

  _updateHud() {
    const weapon = this._getWeapon();
    const armor = this._getArmor();
    const hpPct = Math.max(0, Math.min(100, Math.round((this.hp / this.maxHp) * 100)));

    document.getElementById('hud-hp-fill').style.width = `${hpPct}%`;
    document.getElementById('hud-hp-text').textContent = `${Math.max(0, Math.round(this.hp))} / ${this.maxHp}`;
    document.getElementById('hud-wave-text').textContent = `เวฟ ${this.wave}`;
    document.getElementById('hud-coins-text').textContent = `${this.save.coins.toLocaleString()}`;
    document.getElementById('hud-combo-text').textContent = this.combo > 1 ? `คอมโบ x${this.combo}` : `สังหาร ${this.kills}`;
    document.getElementById('hud-ammo-text').textContent = this.reloading
      ? 'กำลังรีโหลด...'
      : `${weapon.name} · ${this.ammo}/${weapon.mag}`;
    document.getElementById('hud-armor-name').textContent = armor.hpBonus > 0 ? `+${armor.hpBonus} เกราะ` : 'ไม่มีเกราะ';
  }

  _openUpgradeOverlay() {
    this.state = 'upgrade';
    this.elOverlay.classList.remove('hidden');

    const bCost = 70 + this.base.barricadeLv * 55;
    const aCost = this.base.alliesLv === 0 ? 180 : 320;
    const tCost = 220 + this.base.turretLv * 170;
    const nextBiome = BIOMES[Math.floor(this.wave / 2) % BIOMES.length];

    this.elOverlayBody.innerHTML = `
      <div class="up-header">
        <div>
          <h3>ผ่านเวฟ ${this.wave} สำเร็จ! (+${this.waveEarnedCoins} เหรียญ)</h3>
          <p class="up-sub">ด่านถัดไป: ${nextBiome.name} · เหรียญคงเหลือ: <strong>${this.save.coins.toLocaleString()}</strong></p>
        </div>
        <button class="wood-btn gold" id="up-open-shop">
          <i data-lucide="shopping-bag" class="ic-xs"></i> ร้านค้าปืน & เกราะ
        </button>
      </div>

      <div class="up-grid">
        <div class="up-card">
          <div class="up-card-top">
            <strong>แนวบังเกอร์ Lv.${this.base.barricadeLv}</strong>
            <span class="up-badge">HP ${Math.round(this.hp)}/${this.maxHp}</span>
          </div>
          <p>ซ่อมฐานเต็ม + เพิ่ม HP สูงสุดอีก +50 (Lv.2+ เสริมแผงเหล็ก)</p>
          <button class="wood-btn green" id="up-buy-barricade">
            อัปเกรด (${bCost} เหรียญ)
          </button>
        </div>

        <div class="up-card">
          <div class="up-card-top">
            <strong>เพื่อนร่วมทีม Lv.${this.base.alliesLv}/2</strong>
            <span class="up-badge">${this.base.alliesLv === 0 ? 'ยังไม่มี' : this.base.alliesLv === 1 ? 'ตำรวจ 1 คน' : 'ตำรวจ + นินจา'}</span>
          </div>
          <p>จ้างตำรวจและนินจามายืนช่วยยิงสกัดซอมบี้ข้างฐานของคุณ</p>
          <button class="wood-btn ${this.base.alliesLv >= 2 ? 'green' : 'gold'}" id="up-buy-ally" ${this.base.alliesLv >= 2 ? 'disabled' : ''}>
            ${this.base.alliesLv >= 2 ? 'ครบทีมแล้ว' : `จ้างทีม (${aCost} เหรียญ)`}
          </button>
        </div>

        <div class="up-card">
          <div class="up-card-top">
            <strong>ป้อมปืนอัตโนมัติ Lv.${this.base.turretLv}/3</strong>
            <span class="up-badge">${this.base.turretLv === 0 ? 'ยังไม่ติดตั้ง' : `ยิงแรง Lv.${this.base.turretLv}`}</span>
          </div>
          <p>ติดตั้งป้อมปืนคู่บนฐาน หันยิงซอมบี้อัตโนมัติต่อเนื่อง</p>
          <button class="wood-btn ${this.base.turretLv >= 3 ? 'green' : 'gold'}" id="up-buy-turret" ${this.base.turretLv >= 3 ? 'disabled' : ''}>
            ${this.base.turretLv >= 3 ? 'ระดับสูงสุดแล้ว' : `ติดตั้ง/อัปเกรด (${tCost} เหรียญ)`}
          </button>
        </div>
      </div>

      <div class="up-footer">
        <button class="wood-btn red" id="up-quit-title">ออกสู่หน้าหลัก</button>
        <button class="wood-btn green action" id="up-next-wave">ลุยเวฟ ${this.wave + 1} ต่อเลย!</button>
      </div>
    `;

    document.getElementById('up-buy-barricade').addEventListener('click', () => {
      if (this.save.coins < bCost) {
        audioManager.playUiClick();
        return this.showToast('เหรียญไม่พอ');
      }
      this.save.coins -= bCost;
      this.base.barricadeLv++;
      this.maxHp += 50;
      this.hp = this.maxHp;
      persistPlayerSave(this.save);
      audioManager.playUiConfirm();
      this.scene.syncBaseUpgrades(this.base);
      this._updateHud();
      this._openUpgradeOverlay();
    });

    const allyBtn = document.getElementById('up-buy-ally');
    if (allyBtn && !allyBtn.disabled) {
      allyBtn.addEventListener('click', () => {
        if (this.save.coins < aCost) {
          audioManager.playUiClick();
          return this.showToast('เหรียญไม่พอ');
        }
        this.save.coins -= aCost;
        this.base.alliesLv++;
        persistPlayerSave(this.save);
        audioManager.playUiConfirm();
        this.scene.syncBaseUpgrades(this.base);
        this._updateHud();
        this._openUpgradeOverlay();
      });
    }

    const turretBtn = document.getElementById('up-buy-turret');
    if (turretBtn && !turretBtn.disabled) {
      turretBtn.addEventListener('click', () => {
        if (this.save.coins < tCost) {
          audioManager.playUiClick();
          return this.showToast('เหรียญไม่พอ');
        }
        this.save.coins -= tCost;
        this.base.turretLv++;
        persistPlayerSave(this.save);
        audioManager.playUiConfirm();
        this.scene.syncBaseUpgrades(this.base);
        this._updateHud();
        this._openUpgradeOverlay();
      });
    }

    document.getElementById('up-open-shop').addEventListener('click', () => {
      audioManager.playUiClick();
      if (this.onOpenShopFromGame) this.onOpenShopFromGame();
    });

    document.getElementById('up-quit-title').addEventListener('click', () => {
      audioManager.playUiClick();
      this.exitToTitle();
    });

    document.getElementById('up-next-wave').addEventListener('click', () => {
      audioManager.playUiConfirm();
      this._startWave(this.wave + 1);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  _openPauseOverlay() {
    this.state = 'paused';
    this.elOverlay.classList.remove('hidden');
    this.elOverlayBody.innerHTML = `
      <div class="up-header">
        <div>
          <h3>หยุดเกมชั่วคราว (เวฟ ${this.wave})</h3>
          <p class="up-sub">กดเลือกคำภาษาอังกฤษ 4 ตัวเลือกด้านล่างให้ตรงกับคำแปลบนหัวซอมบี้ — ปืนจะล็อกเป้าและยิงอัตโนมัติ!</p>
        </div>
      </div>
      <div class="up-footer">
        <button class="wood-btn red" id="pause-exit">กลับหน้าหลัก</button>
        <button class="wood-btn gold" id="pause-shop">เปิดร้านค้า</button>
        <button class="wood-btn green action" id="pause-resume">เล่นต่อ</button>
      </div>
    `;
    document.getElementById('pause-resume').addEventListener('click', () => {
      audioManager.playUiClick();
      this._resumeFromOverlay();
    });
    document.getElementById('pause-shop').addEventListener('click', () => {
      audioManager.playUiClick();
      if (this.onOpenShopFromGame) this.onOpenShopFromGame();
    });
    document.getElementById('pause-exit').addEventListener('click', () => {
      audioManager.playUiClick();
      this.exitToTitle();
    });
  }

  _resumeFromOverlay() {
    this.state = 'playing';
    this.elOverlay.classList.add('hidden');
  }

  _openGameOverOverlay() {
    this.state = 'gameover';
    this.elOverlay.classList.remove('hidden');
    const char = this._getCharacter();
    this.elOverlayBody.innerHTML = `
      <div class="up-header">
        <div>
          <h3>แนวป้องกันแตกแล้ว! (จบที่เวฟ ${this.wave})</h3>
          <p class="up-sub">ตัวละคร: ${char.name} · กำจัดซอมบี้ได้ ${this.kills} ตัว · เหรียญสะสม: ${this.save.coins.toLocaleString()}</p>
        </div>
      </div>
      <div class="up-footer">
        <button class="wood-btn red" id="over-exit">กลับหน้าหลัก</button>
        <button class="wood-btn gold" id="over-shop">ไปร้านค้า</button>
        <button class="wood-btn green action" id="over-retry">เริ่มเล่นเวฟ 1 ใหม่</button>
      </div>
    `;
    document.getElementById('over-retry').addEventListener('click', () => {
      audioManager.playUiConfirm();
      this.startNewRun();
    });
    document.getElementById('over-shop').addEventListener('click', () => {
      audioManager.playUiClick();
      this.exitToTitle();
      if (this.onOpenShopFromGame) this.onOpenShopFromGame(true);
    });
    document.getElementById('over-exit').addEventListener('click', () => {
      audioManager.playUiClick();
      this.exitToTitle();
    });
  }

  update(dt) {
    if (!this.isOpen) return;
    this.scene.update(dt);
    if (this.state !== 'playing') return;

    // 1. Spawn queued zombies smoothly (max 4 live at once so screen stays crisp & readable!)
    if (this._spawnQueue.length > 0) {
      this._spawnTimer -= dt;
      if (this._spawnTimer <= 0 && this.scene.activeZombies.length < 4) {
        this._spawnNextFromQueue();
        this._spawnTimer = Math.max(1.3, 2.5 - this.wave * 0.12);
      }
    }

    // 2. Move zombies with REAL Box3 obstacle steering & barricade stop (ZERO wall/car clipping!)
    const reticle = document.getElementById('game-lock-reticle');
    let targetProj = null;
    const placedBoxes = [];

    for (let i = 0; i < this.scene.activeZombies.length; i++) {
      const z = this.scene.activeZombies[i];
      const atBarricade = this.scene.stepZombieMovement(z, dt);

      if (atBarricade) {
        z.attackCooldown -= dt;
        if (z.attackCooldown <= 0) {
          z.attackCooldown = 1.5;
          const hitDmg = z.type === 'boss' ? 18 : z.type === 'tank' ? 12 : 8;
          this.hp = Math.max(0, this.hp - hitDmg);
          this._updateHud();
          if (this.hp <= 0) {
            if (reticle) reticle.style.opacity = '0';
            this._openGameOverOverlay();
            return;
          }
        }
      }

      // Project label onto 2D viewport & de-overlap nearby Thai badges!
      const el = this._labelEls.get(z.id);
      if (el) {
        const proj = this.scene.getZombieScreenPos(z);
        if (!proj) {
          el.style.display = 'none';
        } else {
          el.style.display = 'flex';
          const cx = Math.max(68, Math.min(window.innerWidth - 68, proj.x));
          let cy = Math.max(62, Math.min(window.innerHeight - 140, proj.y));
          for (const prev of placedBoxes) {
            if (Math.abs(cx - prev.x) < 96 && Math.abs(cy - prev.y) < 34) {
              cy = Math.max(58, prev.y - 36);
            }
          }
          placedBoxes.push({ x: cx, y: cy });
          el.style.transform = `translate(-50%, -100%) translate(${cx}px, ${cy}px)`;
          const isTarget = z.id === this.targetZombieId;
          el.classList.toggle('targeted', isTarget);
          if (isTarget) targetProj = proj;
        }
      }
    }

    if (reticle) {
      if (targetProj) {
        reticle.style.opacity = '1';
        reticle.style.transform = `translate(-50%, -50%) translate(${targetProj.chestX}px, ${targetProj.chestY}px)`;
      } else {
        reticle.style.opacity = '0';
      }
    }

    // 3. Allied NPCs & Auto Turret automatic support fire
    if (this.base.alliesLv > 0 && this.scene.activeZombies.length > 0) {
      this._allyFireTimer -= dt;
      if (this._allyFireTimer <= 0) {
        this._allyFireTimer = this.base.alliesLv >= 2 ? 1.35 : 2.1;
        const front = [...this.scene.activeZombies].sort((a, b) => b.root.position.z - a.root.position.z)[0];
        if (front) {
          this.scene.aimAndShootAt(front, true, false);
          audioManager.playSupportShot('pistol');
          this._damageZombie(front, 12 + this.base.alliesLv * 6, false);
        }
      }
    }

    if (this.base.turretLv > 0 && this.scene.activeZombies.length > 0) {
      this._turretFireTimer -= dt;
      if (this._turretFireTimer <= 0) {
        this._turretFireTimer = Math.max(0.65, 1.5 - this.base.turretLv * 0.25);
        const front = [...this.scene.activeZombies].sort((a, b) => b.root.position.z - a.root.position.z)[0];
        if (front) {
          this.scene.aimAndShootAt(front, false, true);
          audioManager.playSupportShot('turret');
          this._damageZombie(front, 14 + this.base.turretLv * 8, false);
        }
      }
    }
  }
}
