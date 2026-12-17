import {
  SHOP_SKINS,
  SHOP_ARMORS,
  SHOP_WEAPONS,
  loadPlayerSave,
  persistPlayerSave,
} from './shopData.js';
import { ShopShowcase3D } from './shopScene.js';
import { audioManager } from './audioManager.js';

const PAGE_SIZE = 6;

export class ShopController {
  constructor({ onCoinsChange, showToast }) {
    this.save = loadPlayerSave();
    this.onCoinsChange = onCoinsChange;
    this.showToast = showToast;
    this.isOpen = false;
    this.tab = 'skins'; // 'skins' | 'armors' | 'weapons'
    this.page = 0;

    // Preview state follows live selection even before buying!
    this.selectedId = this.save.equippedSkin;
    this.previewLoadout = {
      skinId: this.save.equippedSkin,
      armorId: this.save.equippedArmor,
      weaponId: this.save.equippedWeapon,
    };

    this.showcase = new ShopShowcase3D(document.getElementById('shop-3d-stage'));
    this.elScreen = document.getElementById('shop-screen');
    this.elCoinsText = document.getElementById('shop-coins-text');
    this.elGrid = document.getElementById('shop-grid');
    this.elPager = document.getElementById('shop-pager');
    this.elPageLabel = document.getElementById('shop-page-label');
    this.elArmorBadge = document.getElementById('shop-armor-badge');
    this.elSelName = document.getElementById('shop-sel-name');
    this.elSelStat = document.getElementById('shop-sel-stat');
    this.elSelDesc = document.getElementById('shop-sel-desc');
    this.elActionBtn = document.getElementById('btn-shop-action');

    this._bindEvents();
    this._syncCoinsDisplay();
  }

  _bindEvents() {
    document.getElementById('btn-shop-back').addEventListener('click', () => {
      audioManager.playUiClick();
      this.close();
    });

    document.querySelectorAll('.s-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playUiSwitch();
        this.switchTab(btn.dataset.tab);
      });
    });

    document.getElementById('shop-prev-page').addEventListener('click', () => {
      audioManager.playUiClick();
      if (this.page > 0) {
        this.page--;
        this._renderGrid();
      }
    });

    document.getElementById('shop-next-page').addEventListener('click', () => {
      audioManager.playUiClick();
      const totalPages = Math.max(1, Math.ceil(this._getItems().length / PAGE_SIZE));
      if (this.page < totalPages - 1) {
        this.page++;
        this._renderGrid();
      }
    });

    document.getElementById('btn-test-fire').addEventListener('click', () => {
      const wep = SHOP_WEAPONS.find((w) => w.id === this.previewLoadout.weaponId) || SHOP_WEAPONS[0];
      audioManager.playGunshot(wep.id);
      this.showcase.triggerTestFire(wep);
    });

    this.elActionBtn.addEventListener('click', () => this._handleBuyOrEquip());
  }

  async open() {
    this.isOpen = true;
    // Revert any unbought preview back to currently equipped loadout
    this.previewLoadout = {
      skinId: this.save.equippedSkin,
      armorId: this.save.equippedArmor,
      weaponId: this.save.equippedWeapon,
    };
    this.elScreen.classList.remove('hidden');
    audioManager.setScreen('shop');
    audioManager.playUiOpen();

    await this.showcase.init(this._resolveRenderLoadout());
    this.showcase.setActive(true);
    this.switchTab(this.tab);
    this._syncCoinsDisplay();
    this._syncSummaryBar();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.showcase.setActive(false);
    this.elScreen.classList.add('hidden');
    audioManager.setScreen('title');
  }

  switchTab(tab) {
    this.tab = tab;
    this.page = 0;
    document.querySelectorAll('.s-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (tab === 'skins') this.selectedId = this.previewLoadout.skinId;
    if (tab === 'armors') this.selectedId = this.previewLoadout.armorId;
    if (tab === 'weapons') this.selectedId = this.previewLoadout.weaponId;
    this._renderGrid();
    this._renderActionBar();
  }

  _getItems() {
    if (this.tab === 'skins') return SHOP_SKINS;
    if (this.tab === 'armors') return SHOP_ARMORS;
    return SHOP_WEAPONS;
  }

  _isOwned(id) {
    if (this.tab === 'skins') return this.save.ownedSkins.includes(id);
    if (this.tab === 'armors') return this.save.ownedArmors.includes(id);
    return this.save.ownedWeapons.includes(id);
  }

  _isEquipped(id) {
    if (this.tab === 'skins') return this.save.equippedSkin === id;
    if (this.tab === 'armors') return this.save.equippedArmor === id;
    return this.save.equippedWeapon === id;
  }

  _resolveRenderLoadout() {
    const skin = SHOP_SKINS.find((s) => s.id === this.previewLoadout.skinId) || SHOP_SKINS[0];
    const armor = SHOP_ARMORS.find((a) => a.id === this.previewLoadout.armorId) || SHOP_ARMORS[0];
    const weapon = SHOP_WEAPONS.find((w) => w.id === this.previewLoadout.weaponId) || SHOP_WEAPONS[0];
    return { skinFile: skin.file, armorPrefix: armor.prefix, weapon };
  }

  _selectItem(item) {
    this.selectedId = item.id;
    audioManager.playUiSelect();

    if (this.tab === 'skins') {
      this.previewLoadout.skinId = item.id;
      this.showcase.applySkin(item.file);
    } else if (this.tab === 'armors') {
      this.previewLoadout.armorId = item.id;
      this.showcase.applyArmor(item.prefix);
      this.showcase.playPose('emote-yes', 0.1, true);
    } else if (this.tab === 'weapons') {
      this.previewLoadout.weaponId = item.id;
      this.showcase.applyWeapon(item);
      // Play quick mechanical sound & equip automatically if already owned
    }

    // Auto-equip immediately if the player already owns this item!
    if (this._isOwned(item.id) && !this._isEquipped(item.id)) {
      if (this.tab === 'skins') this.save.equippedSkin = item.id;
      if (this.tab === 'armors') this.save.equippedArmor = item.id;
      if (this.tab === 'weapons') this.save.equippedWeapon = item.id;
      persistPlayerSave(this.save);
    }

    this._renderGrid();
    this._renderActionBar();
    this._syncSummaryBar();
  }

  _handleBuyOrEquip() {
    const items = this._getItems();
    const item = items.find((i) => i.id === this.selectedId) || items[0];
    if (!item) return;

    if (this._isOwned(item.id)) {
      if (this.tab === 'skins') this.save.equippedSkin = item.id;
      if (this.tab === 'armors') this.save.equippedArmor = item.id;
      if (this.tab === 'weapons') this.save.equippedWeapon = item.id;
      persistPlayerSave(this.save);
      audioManager.playUiConfirm();
      this.showToast(`สวมใส่ "${item.name}" แล้ว`);
      this._renderGrid();
      this._renderActionBar();
      this._syncSummaryBar();
      return;
    }

    if (this.save.coins < item.price) {
      audioManager.playUiClick();
      this.showToast(`เหรียญไม่พอ (ต้องการ ${item.price.toLocaleString()} เหรียญ)`);
      return;
    }

    this.save.coins -= item.price;
    if (this.tab === 'skins') {
      this.save.ownedSkins.push(item.id);
      this.save.equippedSkin = item.id;
    } else if (this.tab === 'armors') {
      this.save.ownedArmors.push(item.id);
      this.save.equippedArmor = item.id;
    } else {
      this.save.ownedWeapons.push(item.id);
      this.save.equippedWeapon = item.id;
    }

    persistPlayerSave(this.save);
    this._syncCoinsDisplay();
    this._syncSummaryBar();
    audioManager.playUiConfirm();
    if (this.tab === 'weapons') {
      setTimeout(() => audioManager.playReload(), 160);
    }
    this.showcase.playPose('emote-yes', 0.1, true);
    this.showToast(`ซื้อและสวมใส่ "${item.name}" สำเร็จ!`);
    this._renderGrid();
    this._renderActionBar();
  }

  _syncCoinsDisplay() {
    this.elCoinsText.textContent = `${this.save.coins.toLocaleString()} เหรียญ`;
    if (this.onCoinsChange) this.onCoinsChange(this.save.coins);
  }

  _syncSummaryBar() {
    const skin = SHOP_SKINS.find((s) => s.id === this.previewLoadout.skinId) || SHOP_SKINS[0];
    const armor = SHOP_ARMORS.find((a) => a.id === this.previewLoadout.armorId) || SHOP_ARMORS[0];
    const weapon = SHOP_WEAPONS.find((w) => w.id === this.previewLoadout.weaponId) || SHOP_WEAPONS[0];
    document.getElementById('sum-skin').textContent = skin.name;
    document.getElementById('sum-armor').textContent = armor.name;
    document.getElementById('sum-weapon').textContent = weapon.name;
    this.elArmorBadge.innerHTML = `<i data-lucide="shield" class="ic-xs"></i><span>+${armor.hpBonus} HP เกราะ</span>`;
    if (window.lucide) window.lucide.createIcons();
  }

  _renderGrid() {
    const items = this._getItems();
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    this.page = Math.min(this.page, totalPages - 1);

    this.elPager.classList.toggle('hidden', totalPages <= 1);
    this.elPageLabel.textContent = `${this.page + 1} / ${totalPages}`;
    document.getElementById('shop-prev-page').disabled = this.page <= 0;
    document.getElementById('shop-next-page').disabled = this.page >= totalPages - 1;

    const slice = items.slice(this.page * PAGE_SIZE, (this.page + 1) * PAGE_SIZE);
    this.elGrid.innerHTML = slice.map((item) => {
      const owned = this._isOwned(item.id);
      const equipped = this._isEquipped(item.id);
      const selected = this.selectedId === item.id;

      let tagHtml = `<span class="shop-card-tag tag-price">${item.price.toLocaleString()}</span>`;
      if (equipped) tagHtml = `<span class="shop-card-tag tag-equipped">สวมใส่อยู่</span>`;
      else if (owned) tagHtml = `<span class="shop-card-tag tag-owned">มีแล้ว</span>`;

      const iconName = this.tab === 'skins' ? 'user' : this.tab === 'armors' ? 'shield' : 'crosshair';
      const swatchStyle = item.color ? `background:${item.color}` : 'background:rgba(56,189,248,0.22)';
      const subText = this.tab === 'weapons'
        ? `DMG ${item.damage} · ${item.rpm} RPM`
        : this.tab === 'armors'
          ? item.badge
          : item.desc;

      return `
        <button class="shop-card ${selected ? 'selected' : ''} ${equipped ? 'equipped' : ''}" data-id="${item.id}">
          <div class="shop-card-top">
            <span class="shop-swatch" style="${swatchStyle}"><i data-lucide="${iconName}" class="ic-xs"></i></span>
            ${tagHtml}
          </div>
          <div class="shop-card-title">${item.name}</div>
          <div class="shop-card-sub">${subText}</div>
        </button>
      `;
    }).join('');

    this.elGrid.querySelectorAll('.shop-card').forEach((card) => {
      card.addEventListener('click', () => {
        const it = items.find((i) => i.id === card.dataset.id);
        if (it) this._selectItem(it);
      });
    });

    if (window.lucide) window.lucide.createIcons();
  }

  _renderActionBar() {
    const items = this._getItems();
    const item = items.find((i) => i.id === this.selectedId) || items[0];
    if (!item) return;

    this.elSelName.textContent = item.name;
    this.elSelDesc.textContent = item.desc;

    if (this.tab === 'weapons') {
      this.elSelStat.textContent = `พลังโจมตี ${item.damage} · แม็กกาซีน ${item.mag} · ระยะ${item.rangeLabel}`;
    } else if (this.tab === 'armors') {
      this.elSelStat.textContent = item.badge;
    } else {
      this.elSelStat.textContent = 'ชุดตัวละคร Kenney 3D';
    }

    const owned = this._isOwned(item.id);
    const equipped = this._isEquipped(item.id);

    this.elActionBtn.classList.remove('green', 'yellow', 'grey');
    if (equipped) {
      this.elActionBtn.classList.add('grey');
      this.elActionBtn.disabled = true;
      this.elActionBtn.innerHTML = `<i data-lucide="check" class="ic-sm"></i><span>กำลังสวมใส่อยู่</span>`;
    } else if (owned) {
      this.elActionBtn.classList.add('green');
      this.elActionBtn.disabled = false;
      this.elActionBtn.innerHTML = `<i data-lucide="check-circle" class="ic-sm"></i><span>สวมใส่ทันที</span>`;
    } else {
      this.elActionBtn.classList.add('yellow');
      this.elActionBtn.disabled = false;
      this.elActionBtn.innerHTML = `<i data-lucide="shopping-bag" class="ic-sm"></i><span>ซื้อ · ${item.price.toLocaleString()} เหรียญ</span>`;
    }

    if (window.lucide) window.lucide.createIcons();
  }

  resize() {
    if (this.isOpen) this.showcase.resize();
  }

  update(dt) {
    if (this.isOpen) this.showcase.update(dt);
  }
}
