import {
  CONTRACTS,
  ENGINES,
  GENRES,
  HIRE_CANDIDATES,
  OFFICE_TIERS,
  PLATFORMS,
  RESEARCH_ITEMS,
  THEMES
} from './gameData.js';
import { formatDate, getCurrentMilestone, getGlobalTopCharts, getOfficeCapacity, getTraitInfo } from './simulation.js';

const GENRE_ICONS = {
  puzzle: 'puzzle',
  sim: 'home',
  action: 'swords',
  rpg: 'wand-2',
  strategy: 'compass',
  openworld: 'globe'
};

const THEME_ICONS = {
  life: 'coffee',
  fantasy: 'sparkles',
  scifi: 'rocket',
  cyberpunk: 'cpu',
  horror: 'ghost',
  mecha: 'bot'
};

const PLAT_ICONS = {
  mobile: 'smartphone',
  pc: 'monitor',
  console: 'gamepad-2',
  vr: 'glasses'
};

function ic(name, cls = '') {
  return `<i data-lucide="${name}" class="${cls}"></i>`;
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

export class GameUI {
  constructor() {
    this.elStudioName = document.getElementById('hud-studio-name');
    this.elLevel = document.getElementById('hud-level');
    this.elCash = document.getElementById('hud-cash');
    this.elFans = document.getElementById('hud-fans');
    this.elRP = document.getElementById('hud-rp');
    this.elDate = document.getElementById('hud-date');
    this.elTrendText = document.getElementById('hud-trend-text');
    this.elGoalPill = document.getElementById('hud-goal-pill');
    this.elGoalText = document.getElementById('hud-goal-text');

    this.elProjectPill = document.getElementById('hud-project-pill');
    this.elProjectTitle = document.getElementById('hud-project-title');
    this.elProjectPhase = document.getElementById('hud-project-phase');
    this.elProjectProgress = document.getElementById('hud-project-progress');
    this.elPtsCode = document.getElementById('hud-pts-code');
    this.elPtsArt = document.getElementById('hud-pts-art');
    this.elPtsDesign = document.getElementById('hud-pts-design');
    this.elPtsBugs = document.getElementById('hud-pts-bugs');

    this.elStaffCount = document.getElementById('hud-staff-count');
    this.elStaffCap = document.getElementById('hud-staff-cap');

    this.elSalesTicker = document.getElementById('sales-ticker');
    this.elSalesList = document.getElementById('sales-ticker-list');
    this.btnOpenPublish = document.getElementById('btn-open-publish');
    this.lblCreateGame = document.getElementById('lbl-create-game');
    this.btnHire = document.getElementById('btn-hire-staff');
    this.btnResearch = document.getElementById('btn-research');
    this.btnContracts = document.getElementById('btn-contracts');
    this.btnUpgrade = document.getElementById('btn-upgrade-office');

    this.elInspector = document.getElementById('staff-inspector');
    this.elInspName = document.getElementById('insp-name');
    this.elInspRole = document.getElementById('insp-role');
    this.elInspEnergyText = document.getElementById('insp-energy-text');
    this.elInspEnergyBar = document.getElementById('insp-energy-bar');
    this.elInspCode = document.getElementById('insp-code');
    this.elInspArt = document.getElementById('insp-art');
    this.elInspDesign = document.getElementById('insp-design');
    this.btnTrainStaff = document.getElementById('btn-train-staff');

    this.btnCreateGame = document.getElementById('btn-create-game');
    this.modalBackdrop = document.getElementById('modal-backdrop');
    this.modalTitle = document.getElementById('modal-title');
    this.modalBody = document.getElementById('modal-body');
    this.modalClose = document.getElementById('modal-close');
    this.toastContainer = document.getElementById('toast-container');

    this.modalClose.addEventListener('click', () => this.closeModal());
    this.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.modalBackdrop) this.closeModal();
    });

    refreshIcons();
  }

  isModalOpen() {
    return !this.modalBackdrop.classList.contains('hidden');
  }

  renderHUD(state, selectedStaffIdx = -1) {
    this.elStudioName.textContent = state.studioName;
    this.elLevel.textContent = `Lv.${state.studioLevel || 1}`;
    this.elCash.textContent = `$${state.cash.toLocaleString()}`;
    this.elFans.textContent = state.fans.toLocaleString();
    this.elRP.textContent = `${state.rp || 0} RP`;
    this.elDate.textContent = formatDate(state.week);
    if (state.trend) {
      const g = GENRES.find((x) => x.id === state.trend.genreId);
      const t = THEMES.find((x) => x.id === state.trend.themeId);
      this.elTrendText.textContent = g && t ? `${t.name} + ${g.name}` : state.trend.label;
    }

    const goal = getCurrentMilestone(state);
    if (goal) {
      this.elGoalPill.classList.remove('hidden');
      this.elGoalText.textContent = goal.title;
    } else {
      this.elGoalPill.classList.add('hidden');
    }

    const cap = getOfficeCapacity(state.officeTier);
    this.elStaffCount.textContent = state.staff.length;
    this.elStaffCap.textContent = cap;

    // Progressive UI Disclosure
    const hasFirstGame = state.history.length >= 1;
    this.lblCreateGame.textContent = hasFirstGame ? 'สร้างเกมใหม่' : 'สร้างเกมแรกของคุณ';
    this.btnCreateGame.classList.toggle('pulse-cta', !hasFirstGame && !state.activeProject);
    this.btnHire.classList.toggle('hidden', !hasFirstGame && state.staff.length < 2);
    this.btnContracts.classList.toggle('hidden', !hasFirstGame && state.cash > 8000);
    this.btnResearch.classList.toggle('hidden', !hasFirstGame && (state.rp || 0) < 15);
    this.btnUpgrade.classList.toggle('hidden', state.staff.length < 2 && state.officeTier === 1);

    if (state.activeProject) {
      const p = state.activeProject;
      this.elProjectPill.classList.remove('hidden');
      this.elProjectTitle.textContent = p.title;
      const isQA = p.stage === 'qa';
      const phaseText = isQA
        ? p.bugs > 0
          ? `QA แก้บั๊ก (${p.bugs})`
          : 'พร้อมวางขาย!'
        : p.progress < 35
        ? 'Phase 1/3 • Core'
        : p.progress < 75
        ? 'Phase 2/3 • Art'
        : 'Phase 3/3 • Polish';
      this.elProjectPhase.textContent = phaseText;
      this.elProjectProgress.style.width = `${Math.min(100, Math.round(p.progress))}%`;
      this.elPtsCode.textContent = p.points.code;
      this.elPtsArt.textContent = p.points.art;
      this.elPtsDesign.textContent = p.points.design;
      this.elPtsBugs.textContent = p.bugs;
      this.btnOpenPublish.classList.toggle('hidden', !isQA);
      this.btnCreateGame.disabled = true;
    } else {
      this.elProjectPill.classList.add('hidden');
      this.btnOpenPublish.classList.add('hidden');
      this.btnCreateGame.disabled = false;
    }

    if (state.onSaleGames.length > 0) {
      this.elSalesTicker.classList.remove('hidden');
      const nextHtml = state.onSaleGames
        .map(
          (g, idx) => `
          <div class="ticker-item">
            <div class="ticker-row">
              <span>${this._esc(g.title)}</span>
              <span style="color:#d97706;">★ ${g.avgScore}</span>
            </div>
            <div class="ticker-sub">ขายแล้ว ${g.totalUnits.toLocaleString()} ชุด • $${g.totalRevenue.toLocaleString()}</div>
            ${
              g.bugsLeft > 0 && !g.patched
                ? `<button class="game-btn patch patch-btn" data-idx="${idx}" style="margin-top:5px; width:100%;">${ic('wrench', 'ic-xs')} ออก Patch แก้บั๊ก ($1.5k)</button>`
                : ''
            }
          </div>`
        )
        .join('');
      if (this._lastSalesHtml !== nextHtml) {
        this._lastSalesHtml = nextHtml;
        this.elSalesList.innerHTML = nextHtml;
        refreshIcons();
      }
    } else {
      this.elSalesTicker.classList.add('hidden');
      this._lastSalesHtml = '';
    }

    this.renderInspector(state, selectedStaffIdx);
  }

  renderInspector(state, idx) {
    const m = state.staff[idx];
    if (!m) {
      this.elInspector.classList.add('hidden');
      return;
    }
    this.elInspector.classList.remove('hidden');
    this.elInspName.textContent = m.name;
    const trait = getTraitInfo(m.trait);
    this.elInspRole.textContent = `${m.role} • Lv.${m.level || 1} • ${trait.name}`;
    const en = Math.round(m.energy ?? 100);
    this.elInspEnergyText.textContent = `${en}%`;
    this.elInspEnergyBar.style.width = `${en}%`;
    this.elInspCode.textContent = m.code;
    this.elInspArt.textContent = m.art;
    this.elInspDesign.textContent = m.design;
    const trainCost = 3500 * (m.level || 1);
    this.btnTrainStaff.innerHTML = `${ic('arrow-up-circle', 'ic-xs')} อัปเกรด $${(trainCost / 1000).toFixed(1)}k`;
    refreshIcons();
  }

  openModal(titleHtml, bodyHtml) {
    this.modalTitle.innerHTML = titleHtml;
    this.modalBody.innerHTML = bodyHtml;
    this.modalBackdrop.classList.remove('hidden');
    refreshIcons();
  }

  closeModal() {
    this.modalBackdrop.classList.add('hidden');
  }

  showToast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    this.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  openStudioNameModal(currentName, onSave) {
    this.openModal(
      `${ic('building-2', 'orange')} ตั้งชื่อบริษัทสร้างเกมของคุณ`,
      `
      <form id="form-studio-name" style="max-width:420px; margin:0 auto;">
        <div class="form-group">
          <label for="input-studio-name">ชื่อสตูดิโอ</label>
          <input id="input-studio-name" class="form-input" type="text" maxlength="28" value="${this._esc(currentName)}" required />
        </div>
        <button type="submit" class="game-btn" style="width:100%; padding:11px; font-size:14px;">
          ${ic('rocket')} เริ่มเปิดบริษัทเลย!
        </button>
      </form>
      `
    );
    document.getElementById('form-studio-name').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('input-studio-name').value.trim();
      if (val) onSave(val);
      this.closeModal();
    });
  }

  // Wide 2-Column No-Scroll Create Game Modal!
  openCreateGameModal(state, onSubmit) {
    let selectedGenre = state.unlockedGenres[0] || 'puzzle';
    let selectedTheme = state.unlockedThemes[0] || 'life';
    let selectedPlatform = state.unlockedPlatforms[0] || 'mobile';
    const engine = ENGINES.find((e) => e.level === state.engineLevel) || ENGINES[0];
    const hitGames = state.history.filter((g) => g.avgScore >= 7.0);

    const genreCards = GENRES.map((g) => {
      const unlocked = state.unlockedGenres.includes(g.id);
      return `
        <button type="button" class="choice-card genre-opt ${g.id === selectedGenre ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-id="${g.id}" ${unlocked ? '' : 'disabled'}>
          ${ic(unlocked ? GENRE_ICONS[g.id] || 'gamepad-2' : 'lock', unlocked ? 'orange' : 'muted')}
          <span class="choice-name">${g.name}</span>
        </button>`;
    }).join('');

    const themeCards = THEMES.map((t) => {
      const unlocked = state.unlockedThemes.includes(t.id);
      return `
        <button type="button" class="choice-card theme-opt ${t.id === selectedTheme ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-id="${t.id}" ${unlocked ? '' : 'disabled'}>
          ${ic(unlocked ? THEME_ICONS[t.id] || 'sparkles' : 'lock', unlocked ? 'purple' : 'muted')}
          <span class="choice-name">${t.name}</span>
        </button>`;
    }).join('');

    const platCards = PLATFORMS.map((p) => {
      const unlocked = state.unlockedPlatforms.includes(p.id);
      return `
        <button type="button" class="choice-card plat-opt ${p.id === selectedPlatform ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-id="${p.id}" ${unlocked ? '' : 'disabled'}>
          ${ic(unlocked ? PLAT_ICONS[p.id] || 'monitor' : 'lock', unlocked ? 'blue' : 'muted')}
          <span class="choice-name">${p.name}</span>
          <span class="choice-sub">${unlocked ? '$' + (p.devCost / 1000).toFixed(0) + 'k' : 'ล็อก'}</span>
        </button>`;
    }).join('');

    const sequelHtml =
      hitGames.length > 0
        ? `<label style="display:flex; align-items:center; gap:6px; font-size:11px; margin-bottom:8px; cursor:pointer; color:var(--accent-dark); font-weight:700;">
            <input type="checkbox" id="chk-sequel" />
            <span>สร้างเป็นภาคต่อ (${this._esc(hitGames[0].title)} 2) +20% ยอดขาย</span>
          </label>`
        : '';

    this.openModal(
      `${ic('gamepad-2', 'orange')} ออกแบบเกมใหม่ <span class="phase-tag">${engine.name}</span>`,
      `
      <form id="form-create-game" class="modal-2col">
        <div>
          <div class="form-group">
            <label for="game-title">ชื่อเกม</label>
            <input id="game-title" class="form-input" type="text" maxlength="32" placeholder="เช่น Cozy Island 3D" required />
          </div>
          ${sequelHtml}
          <div class="form-group">
            <label>แนวเกม (Genre)</label>
            <div class="choice-grid">${genreCards}</div>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>ธีมเกม (Theme)</label>
            <div class="choice-grid">${themeCards}</div>
          </div>
        </div>

        <div>
          <div id="synergy-preview" class="synergy-banner"></div>
          <div class="form-group">
            <label>แพลตฟอร์ม (Platform)</label>
            <div class="choice-grid" style="grid-template-columns: repeat(2, 1fr);">${platCards}</div>
          </div>
          <div class="form-group">
            <label>สัดส่วนเวลาพัฒนาทีม</label>
            <div class="slider-row">
              <div class="slider-label"><span>${ic('code-2', 'ic-xs blue')} Gameplay / Code</span><span id="val-code">40%</span></div>
              <input id="sl-code" type="range" min="10" max="70" value="40" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>${ic('palette', 'ic-xs pink')} Graphics / Art</span><span id="val-art">30%</span></div>
              <input id="sl-art" type="range" min="10" max="70" value="30" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>${ic('book-open', 'ic-xs emerald')} Story / Design</span><span id="val-design">30%</span></div>
              <input id="sl-design" type="range" min="10" max="70" value="30" />
            </div>
          </div>
          <button type="submit" class="game-btn" style="width:100%; padding:11px; font-size:14px;">
            ${ic('wrench')} เริ่มพัฒนาเกม!
          </button>
        </div>
      </form>
      `
    );

    const chkSequel = document.getElementById('chk-sequel');
    if (chkSequel && hitGames.length > 0) {
      chkSequel.addEventListener('change', () => {
        if (chkSequel.checked) document.getElementById('game-title').value = `${hitGames[0].title} 2`;
      });
    }

    const updateSynergyBanner = () => {
      const th = THEMES.find((t) => t.id === selectedTheme);
      const isSynergy = th && th.synergy.includes(selectedGenre);
      const isTrend = state.trend && (state.trend.genreId === selectedGenre || state.trend.themeId === selectedTheme);
      const el = document.getElementById('synergy-preview');
      if (isSynergy && isTrend) {
        el.className = 'synergy-banner good';
        el.innerHTML = `${ic('flame', 'ic-xs orange')} สุดยอดคอมโบ! เข้ากันดีและตรงเทรนด์ (+25% ยอดขาย)`;
      } else if (isSynergy) {
        el.className = 'synergy-banner good';
        el.innerHTML = `${ic('sparkles', 'ic-xs emerald')} คอมโบเข้ากันดีมาก มีโอกาสได้คะแนนรีวิวสูง`;
      } else if (isTrend) {
        el.className = 'synergy-banner good';
        el.innerHTML = `${ic('flame', 'ic-xs orange')} ตรงเทรนด์ตลาดตอนนี้ รับโบนัสยอดขาย +25%`;
      } else {
        el.className = 'synergy-banner';
        el.innerHTML = `${ic('info', 'ic-xs muted')} คอมโบปกติ — ลองจับคู่ให้ตรงเทรนด์เพื่อยอดขายพุ่ง`;
      }
      refreshIcons();
    };
    updateSynergyBanner();

    this.modalBody.querySelectorAll('.genre-opt:not(.locked)').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedGenre = btn.dataset.id;
        this.modalBody.querySelectorAll('.genre-opt').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        updateSynergyBanner();
      });
    });

    this.modalBody.querySelectorAll('.theme-opt:not(.locked)').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTheme = btn.dataset.id;
        this.modalBody.querySelectorAll('.theme-opt').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        updateSynergyBanner();
      });
    });

    this.modalBody.querySelectorAll('.plat-opt:not(.locked)').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedPlatform = btn.dataset.id;
        this.modalBody.querySelectorAll('.plat-opt').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    ['code', 'art', 'design'].forEach((k) => {
      const sl = document.getElementById(`sl-${k}`);
      const lbl = document.getElementById(`val-${k}`);
      sl.addEventListener('input', () => (lbl.textContent = `${sl.value}%`));
    });

    document.getElementById('form-create-game').addEventListener('submit', (e) => {
      e.preventDefault();
      const c = Number(document.getElementById('sl-code').value);
      const a = Number(document.getElementById('sl-art').value);
      const d = Number(document.getElementById('sl-design').value);
      const total = c + a + d;
      onSubmit({
        title: document.getElementById('game-title').value,
        genreId: selectedGenre,
        themeId: selectedTheme,
        platformId: selectedPlatform,
        isSequel: Boolean(chkSequel?.checked),
        alloc: {
          code: Math.round((c / total) * 100),
          art: Math.round((a / total) * 100),
          design: Math.round((d / total) * 100)
        }
      });
    });
  }

  // Tabbed 2-Column No-Scroll Research Lab!
  openResearchModal(state, onUnlock, activeTab = 'tech') {
    const filtered = RESEARCH_ITEMS.filter((it) =>
      activeTab === 'tech' ? it.type === 'platform' || it.type === 'engine' : it.type === 'genre' || it.type === 'theme'
    );
    const cards = filtered
      .map((item) => {
        const done = state.unlockedResearch.includes(item.id);
        const canBuy = !done && state.rp >= item.rpCost && state.cash >= item.cashCost;
        const iconName =
          item.type === 'engine' ? 'cpu' : item.type === 'platform' ? 'monitor' : item.type === 'genre' ? 'gamepad-2' : 'sparkles';
        return `
          <div class="item-card">
            <div>
              <h4>${ic(iconName, 'purple')} ${item.name}</h4>
              <p>${item.desc}</p>
            </div>
            <button class="game-btn research res-btn" data-id="${item.id}" ${done || !canBuy ? 'disabled' : ''}>
              ${done ? `${ic('check', 'ic-xs')} แล้ว` : `${item.rpCost} RP • $${(item.cashCost / 1000).toFixed(1)}k`}
            </button>
          </div>`;
      })
      .join('');

    this.openModal(
      `${ic('flask-conical', 'purple')} ศูนย์วิจัย <span class="phase-tag">${state.rp} RP</span>`,
      `
      <div class="tab-bar">
        <button class="tab-btn ${activeTab === 'tech' ? 'active' : ''}" data-tab="tech">แพลตฟอร์ม & Engine</button>
        <button class="tab-btn ${activeTab === 'content' ? 'active' : ''}" data-tab="content">แนวเกม & ธีม</button>
      </div>
      <div class="card-grid-2">${cards}</div>
      `
    );

    this.modalBody.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.openResearchModal(state, onUnlock, btn.dataset.tab));
    });
    this.modalBody.querySelectorAll('.res-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = RESEARCH_ITEMS.find((i) => i.id === btn.dataset.id);
        if (item) onUnlock(item);
      });
    });
  }

  openPublishModal(state, onPublish) {
    const proj = state.activeProject;
    if (!proj) return;
    const bugWarn =
      proj.bugs > 0
        ? `<div class="synergy-banner" style="background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;">${ic('alert-triangle', 'ic-xs red')} ยังมีบั๊กเหลือ <b>${proj.bugs} จุด</b> — ถ้ารีบปล่อยคะแนน QA จะโดนหัก (หรือปิดเพื่อรอแก้ก่อน)</div>`
        : `<div class="synergy-banner good">${ic('check-circle-2', 'ic-xs emerald')} บั๊กทั้งหมดถูกแก้เรียบร้อยแล้ว (0 Bugs) พร้อมวางขาย!</div>`;

    this.openModal(
      `${ic('rocket', 'emerald')} เตรียมวางขาย: ${this._esc(proj.title)}`,
      `
      ${bugWarn}
      <div class="card-grid-2" style="grid-template-columns: repeat(3, 1fr);">
        <div class="item-card" style="flex-direction:column; align-items:stretch; text-align:center;">
          <div><h4 style="justify-content:center;">${ic('megaphone', 'muted')} ปากต่อปาก</h4><p>ฟรี • ยอดขายตามรีวิว</p></div>
          <button class="game-btn success pub-btn" data-mkt="none">วางขายเลย</button>
        </div>
        <div class="item-card" style="flex-direction:column; align-items:stretch; text-align:center;">
          <div><h4 style="justify-content:center;">${ic('share-2', 'blue')} โปรโมตอินดี้</h4><p>ยอดขายเปิดตัว +20%</p></div>
          <button class="game-btn pub-btn" data-mkt="indie" ${state.cash < 2500 ? 'disabled' : ''}>ใช้ $2,500</button>
        </div>
        <div class="item-card" style="flex-direction:column; align-items:stretch; text-align:center;">
          <div><h4 style="justify-content:center;">${ic('tv', 'purple')} แคมเปญใหญ่</h4><p>ยอดขายเปิดตัว +45%</p></div>
          <button class="game-btn research pub-btn" data-mkt="big" ${state.cash < 8000 ? 'disabled' : ''}>ใช้ $8,000</button>
        </div>
      </div>`
    );
    this.modalBody.querySelectorAll('.pub-btn').forEach((btn) => {
      btn.addEventListener('click', () => onPublish(btn.dataset.mkt));
    });
  }

  openMenuModal({ muted, gamesCount }, handlers) {
    this.openModal(
      `${ic('menu', 'orange')} เมนูสตูดิโอ`,
      `
      <div class="card-grid-2">
        <button class="item-card" id="menu-charts" style="cursor:pointer; text-align:left;">
          <div><h4>${ic('award', 'orange')} อันดับตลาดโลก (Top Charts)</h4><p>เทียบผลงานของคุณกับค่ายคู่แข่ง</p></div>
          ${ic('chevron-right', 'muted')}
        </button>
        <button class="item-card" id="menu-history" style="cursor:pointer; text-align:left;">
          <div><h4>${ic('trophy', 'amber')} ประวัติเกม (${gamesCount})</h4><p>กราฟคะแนนและยอดขายย้อนหลัง</p></div>
          ${ic('chevron-right', 'muted')}
        </button>
        <button class="item-card" id="menu-mute" style="cursor:pointer; text-align:left;">
          <div><h4>${ic(muted ? 'volume-x' : 'volume-2', 'blue')} ${muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}</h4><p>สลับเสียงประกอบในเกม</p></div>
          ${ic('chevron-right', 'muted')}
        </button>
        <button class="item-card" id="menu-fullscreen" style="cursor:pointer; text-align:left;">
          <div><h4>${ic('maximize-2', 'emerald')} เต็มจอแนวนอน</h4><p>เหมาะสำหรับเล่นบนมือถือ</p></div>
          ${ic('chevron-right', 'muted')}
        </button>
        <button class="item-card" id="menu-reset" style="cursor:pointer; text-align:left; grid-column: 1 / -1;">
          <div><h4 style="color:var(--red);">${ic('rotate-ccw', 'red')} รีเซ็ตเซฟใหม่</h4><p>ล้างข้อมูลสตูดิโอทั้งหมด</p></div>
          ${ic('chevron-right', 'muted')}
        </button>
      </div>`
    );
    document.getElementById('menu-charts').addEventListener('click', handlers.onCharts);
    document.getElementById('menu-history').addEventListener('click', handlers.onHistory);
    document.getElementById('menu-mute').addEventListener('click', handlers.onMute);
    document.getElementById('menu-fullscreen').addEventListener('click', handlers.onFullscreen);
    document.getElementById('menu-reset').addEventListener('click', handlers.onReset);
  }

  openTopChartsModal(state) {
    const rows = getGlobalTopCharts(state)
      .map(
        (g, idx) => `
        <div class="item-card ${g.isPlayer ? 'player-row' : ''}">
          <div style="display:flex; align-items:center; gap:9px;">
            <span class="rank-badge ${idx === 0 ? 'top1' : ''}">#${idx + 1}</span>
            <div>
              <h4>${this._esc(g.title)} ${g.isPlayer ? '<span class="phase-tag">ของคุณ</span>' : ''}</h4>
              <p>${this._esc(g.studio)} • ขายได้ ${g.units.toLocaleString()} ชุด</p>
            </div>
          </div>
          <strong style="color:var(--accent-dark);">★ ${g.score}</strong>
        </div>`
      )
      .join('');
    this.openModal(`${ic('award', 'orange')} อันดับเกมยอดนิยมระดับโลก (Top 6)`, `<div class="card-grid-2">${rows}</div>`);
  }

  openMidDevModal(choiceSet, state, onPick) {
    const cards = choiceSet.options
      .map(
        (opt, idx) => `
        <div class="item-card" style="flex-direction:column; align-items:stretch;">
          <div>
            <h4>${ic('sparkles', 'orange')} ${opt.label}</h4>
            <p>${opt.desc}</p>
          </div>
          <button class="game-btn mid-opt-btn" data-idx="${idx}" ${opt.cost && state.cash < opt.cost ? 'disabled' : ''}>
            เลือกแนวทางนี้
          </button>
        </div>`
      )
      .join('');
    this.openModal(
      `${ic('zap', 'orange')} ${choiceSet.title}`,
      `<p style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">${choiceSet.desc}</p>
       <div class="card-grid-2" style="grid-template-columns:repeat(3,1fr);">${cards}</div>`
    );
    this.modalBody.querySelectorAll('.mid-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => onPick(choiceSet.options[Number(btn.dataset.idx)]));
    });
  }

  openEventModal(event, onChoose) {
    const btns = event.choices
      .map(
        (ch, idx) =>
          `<button class="game-btn ev-choice-btn" data-idx="${idx}" style="width:100%; padding:10px; font-size:13px;">${ch.label}</button>`
      )
      .join('');
    this.openModal(
      `${ic('sparkles', 'orange')} ${event.title}`,
      `<p style="font-size:13px; color:var(--text-muted); margin-bottom:14px; line-height:1.55;">${event.desc}</p>
       <div class="card-grid-2">${btns}</div>`
    );
    this.modalBody.querySelectorAll('.ev-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => onChoose(Number(btn.dataset.idx)));
    });
  }

  openContractsModal(onTakeContract) {
    const html = CONTRACTS.map(
      (c) => `
      <div class="item-card" style="flex-direction:column; align-items:stretch;">
        <div>
          <h4>${ic('briefcase', 'orange')} ${c.title}</h4>
          <p>${c.desc} (ใช้พลังงาน -${c.energyCost}%)</p>
        </div>
        <button class="game-btn success contract-btn" data-id="${c.id}">รับ +$${c.reward.toLocaleString()}</button>
      </div>`
    ).join('');
    this.openModal(`${ic('briefcase', 'orange')} รับงานนอก (ได้เงิน + RP)`, `<div class="card-grid-2" style="grid-template-columns:repeat(3,1fr);">${html}</div>`);
    this.modalBody.querySelectorAll('.contract-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const contract = CONTRACTS.find((c) => c.id === btn.dataset.id);
        if (contract) onTakeContract(contract);
      });
    });
  }

  openHireModal(state, onHire) {
    const cap = getOfficeCapacity(state.officeTier);
    const isFull = state.staff.length >= cap;
    const listHtml = HIRE_CANDIDATES.slice(0, 6)
      .map((cand) => {
        const alreadyHired = state.staff.some((s) => s.id === cand.id);
        const cantAfford = state.cash < cand.hireCost;
        const disabled = alreadyHired || isFull || cantAfford;
        const btnText = alreadyHired ? 'จ้างแล้ว' : isFull ? 'เต็ม' : `$${(cand.hireCost / 1000).toFixed(1)}k`;
        const trait = getTraitInfo(cand.trait);
        return `
          <div class="item-card">
            <div>
              <h4>${ic('user', 'blue')} ${this._esc(cand.name)} <span class="phase-tag">${cand.role}</span></h4>
              <p>Code ${cand.code} • Art ${cand.art} • Design ${cand.design} • <b>${trait.name}</b></p>
            </div>
            <button class="game-btn hire-btn" data-id="${cand.id}" ${disabled ? 'disabled' : ''}>${btnText}</button>
          </div>`;
      })
      .join('');

    this.openModal(`${ic('users', 'orange')} จ้างทีมงาน (${state.staff.length}/${cap} โต๊ะ)`, `<div class="card-grid-2">${listHtml}</div>`);
    this.modalBody.querySelectorAll('.hire-btn').forEach((btn) => {
      btn.addEventListener('click', () => onHire(btn.dataset.id));
    });
  }

  openUpgradeModal(state, onUpgrade) {
    const current = OFFICE_TIERS.find((o) => o.tier === state.officeTier) || OFFICE_TIERS[0];
    const next = OFFICE_TIERS.find((o) => o.tier === state.officeTier + 1);
    const html = `
      <div class="card-grid-2">
        <div class="item-card">
          <div>
            <h4>${ic('building-2', 'muted')} ปัจจุบัน: ${current.name}</h4>
            <p>${current.perks}</p>
          </div>
          <span class="phase-tag">ใช้งานอยู่</span>
        </div>
        ${
          next
            ? `
          <div class="item-card">
            <div>
              <h4>${ic('sparkles', 'orange')} ถัดไป: ${next.name}</h4>
              <p>${next.perks}</p>
            </div>
            <button class="game-btn success" id="btn-do-upgrade" ${state.cash < next.upgradeCost ? 'disabled' : ''}>
              $${(next.upgradeCost / 1000).toFixed(0)}k
            </button>
          </div>`
            : `<div class="item-card"><p>อัปเกรดสตูดิโอถึงระดับสูงสุดแล้ว!</p></div>`
        }
      </div>`;
    this.openModal(`${ic('building-2', 'orange')} อัปเกรดออฟฟิศ 3D`, html);
    const btn = document.getElementById('btn-do-upgrade');
    if (btn && next) btn.addEventListener('click', () => onUpgrade(next));
  }

  openAwardModal(award) {
    this.openModal(
      `${ic('trophy', 'amber')} รางวัลเกมยอดเยี่ยมประจำปีที่ ${award.year}!`,
      `
      <div class="review-score-box" style="background:linear-gradient(135deg,#fef3c7,#fde68a);">
        <h3 style="margin:6px 0;">"${this._esc(award.bestGame.title)}" คว้ารางวัล Game of the Year!</h3>
        <p style="font-size:13px;">คะแนนเฉลี่ย ★ ${award.bestGame.avgScore}/10</p>
        <p style="font-size:12px; margin-top:8px; font-weight:700; color:#15803d;">
          เงินรางวัล +$${award.prizeCash.toLocaleString()} • แฟนคลับ +${award.prizeFans.toLocaleString()} • +25 RP
        </p>
      </div>`
    );
  }

  openReleaseModal(report) {
    const p = report.pillars || {
      gameplayScore: report.avgScore,
      graphicsScore: report.avgScore,
      storyScore: report.avgScore,
      polishScore: report.avgScore
    };
    const reviewsHtml = report.reviews
      .map(
        (r) => `
        <div class="item-card">
          <div>
            <h4>${r.critic}</h4>
            <p>"${r.quote}"</p>
          </div>
          <strong style="font-size:16px; color:var(--accent-dark);">${r.score}/10</strong>
        </div>`
      )
      .join('');

    this.openModal(
      `${ic('star', 'amber')} ผลวิจารณ์เกม: ${this._esc(report.title)}`,
      `
      <div class="review-score-box">
        <div style="font-size:12px; color:var(--text-muted); font-weight:700;">คะแนนรีวิวเฉลี่ย (${report.marketingLabel || 'เปิดตัว'})</div>
        <div class="review-score-big">${report.avgScore} / 10</div>
        <div class="pillar-grid">
          <div class="pillar-box"><span>Gameplay</span><strong>${p.gameplayScore}</strong></div>
          <div class="pillar-box"><span>Graphics</span><strong>${p.graphicsScore}</strong></div>
          <div class="pillar-box"><span>Design</span><strong>${p.storyScore}</strong></div>
          <div class="pillar-box"><span>QA/Polish</span><strong>${p.polishScore}</strong></div>
        </div>
        <div style="font-size:12px;">
          แฟนคลับ +${report.fanGain.toLocaleString()} • +${report.rpGain || 10} RP ${report.avgScore >= 7.5 ? '• ได้ถ้วยรางวัล 3D!' : ''}
        </div>
      </div>
      <div class="card-grid-2">${reviewsHtml}</div>`
    );
  }

  openHistoryModal(state) {
    if (state.history.length === 0) {
      this.openModal(`${ic('trophy', 'amber')} ประวัติเกมที่วางขาย`, '<p style="text-align:center; color:var(--text-muted);">ยังไม่มีเกมที่วางขาย ลองกดสร้างเกมแรกดูเลย!</p>');
      return;
    }

    const recent = state.history.slice(0, 6).reverse();
    const bars = recent
      .map((g, i) => {
        const h = Math.max(12, Math.round((g.avgScore / 10) * 60));
        const x = 14 + i * 54;
        return `<rect x="${x}" y="${70 - h}" width="32" height="${h}" rx="6" fill="#f08224" />
                <text x="${x + 16}" y="${65 - h}" text-anchor="middle" font-size="10" font-weight="700" fill="#352315">${g.avgScore}</text>
                <text x="${x + 16}" y="84" text-anchor="middle" font-size="9" fill="#7a624e">#${i + 1}</text>`;
      })
      .join('');
    const chartSvg = `<svg viewBox="0 0 340 90" style="width:100%; height:84px; background:#fff; border-radius:12px; border:1px solid rgba(189,154,114,0.3); margin-bottom:10px;">${bars}</svg>`;

    const html = state.history
      .slice(0, 6)
      .map(
        (g) => `
        <div class="item-card">
          <div>
            <h4>${this._esc(g.title)} (${g.genre})</h4>
            <p>${g.platform} • ${g.totalUnits.toLocaleString()} ชุด • $${g.totalRevenue.toLocaleString()}</p>
          </div>
          <strong style="color:var(--accent-dark);">★ ${g.avgScore}</strong>
        </div>`
      )
      .join('');
    this.openModal(`${ic('trophy', 'amber')} ประวัติเกมและกราฟคะแนน`, `${chartSvg}<div class="card-grid-2">${html}</div>`);
  }

  _esc(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
