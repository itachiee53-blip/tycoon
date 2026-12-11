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
import { formatDate, getCurrentMilestone, getOfficeCapacity } from './simulation.js';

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
    this.elInspAvatar = document.getElementById('insp-avatar');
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
    if (state.trend) this.elTrendText.textContent = state.trend.label;

    const goal = getCurrentMilestone(state);
    if (goal) {
      this.elGoalPill.classList.remove('hidden');
      this.elGoalText.textContent = `เป้าหมาย: ${goal.title}`;
    } else {
      this.elGoalPill.classList.add('hidden');
    }

    const cap = getOfficeCapacity(state.officeTier);
    this.elStaffCount.textContent = state.staff.length;
    this.elStaffCap.textContent = cap;

    // Progressive UI Disclosure: start with 1 clear button, unlock more naturally!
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
      this.elProjectTitle.textContent = `🎮 ${p.title}`;
      const isQA = p.stage === 'qa';
      const phaseText = isQA
        ? p.bugs > 0
          ? `🔧 QA แก้บั๊ก (${p.bugs})`
          : '✅ พร้อมวางขาย!'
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
              <span>⭐ ${g.avgScore}</span>
            </div>
            <div class="ticker-sub">ขายแล้ว ${g.totalUnits.toLocaleString()} ชุด • $${g.totalRevenue.toLocaleString()}</div>
            ${
              g.bugsLeft > 0 && !g.patched
                ? `<button class="btn-small patch-btn" data-idx="${idx}" style="margin-top:5px; width:100%; padding:4px 6px; font-size:11px; background:#0ea5e9;">🩹 ออก Patch แก้บั๊ก ($1.5k)</button>`
                : ''
            }
          </div>`
        )
        .join('');
      if (this._lastSalesHtml !== nextHtml) {
        this._lastSalesHtml = nextHtml;
        this.elSalesList.innerHTML = nextHtml;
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
    this.elInspAvatar.textContent = m.avatar || '🧑‍💻';
    this.elInspName.textContent = m.name;
    this.elInspRole.textContent = `${m.role} • Lv.${m.level || 1}`;
    const en = Math.round(m.energy ?? 100);
    this.elInspEnergyText.textContent = `${en}%`;
    this.elInspEnergyBar.style.width = `${en}%`;
    this.elInspCode.textContent = m.code;
    this.elInspArt.textContent = m.art;
    this.elInspDesign.textContent = m.design;
    const trainCost = 3500 * (m.level || 1);
    this.btnTrainStaff.textContent = `⬆️ อัปเกรด $${(trainCost / 1000).toFixed(1)}k`;
  }

  openModal(title, html) {
    this.modalTitle.textContent = title;
    this.modalBody.innerHTML = html;
    this.modalBackdrop.classList.remove('hidden');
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
      '🏠 ตั้งชื่อบริษัทสร้างเกมของคุณ',
      `
      <form id="form-studio-name">
        <div class="form-group">
          <label for="input-studio-name">ชื่อสตูดิโอ</label>
          <input id="input-studio-name" class="form-input" type="text" maxlength="28" value="${this._esc(currentName)}" required />
        </div>
        <button type="submit" class="btn-small" style="width:100%; padding:11px; font-size:14px;">เริ่มเปิดบริษัทเลย! 🚀</button>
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
          <span class="choice-icon">${unlocked ? g.icon : '🔒'}</span>
          <span class="choice-name">${g.name}</span>
          ${unlocked ? '' : '<span class="choice-sub">วิจัยก่อน</span>'}
        </button>`;
    }).join('');

    const themeCards = THEMES.map((t) => {
      const unlocked = state.unlockedThemes.includes(t.id);
      return `
        <button type="button" class="choice-card theme-opt ${t.id === selectedTheme ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-id="${t.id}" ${unlocked ? '' : 'disabled'}>
          <span class="choice-icon">${unlocked ? t.icon : '🔒'}</span>
          <span class="choice-name">${t.name}</span>
          ${unlocked ? '' : '<span class="choice-sub">วิจัยก่อน</span>'}
        </button>`;
    }).join('');

    const platCards = PLATFORMS.map((p) => {
      const unlocked = state.unlockedPlatforms.includes(p.id);
      return `
        <button type="button" class="choice-card plat-opt ${p.id === selectedPlatform ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-id="${p.id}" ${unlocked ? '' : 'disabled'}>
          <span class="choice-icon">${unlocked ? p.icon : '🔒'}</span>
          <span class="choice-name">${p.name}</span>
          <span class="choice-sub">${unlocked ? '$' + p.devCost.toLocaleString() : 'วิจัยก่อน'}</span>
        </button>`;
    }).join('');

    const sequelHtml =
      hitGames.length > 0
        ? `<div class="form-group">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" id="chk-sequel" />
              <span>✨ สร้างเป็นภาคต่อของเกมฮิต (${this._esc(hitGames[0].title)} 2) — เพิ่มยอดขาย +20%</span>
            </label>
          </div>`
        : '';

    this.openModal(
      `🎮 ออกแบบเกมใหม่ (${engine.name})`,
      `
      <form id="form-create-game">
        <div class="form-group">
          <label for="game-title">ชื่อเกม</label>
          <input id="game-title" class="form-input" type="text" maxlength="32" placeholder="เช่น Cozy Island 3D" required />
        </div>
        ${sequelHtml}
        <div class="form-group">
          <label>แนวเกม (ปลดล็อกเพิ่มได้ใน 🔬 วิจัย)</label>
          <div class="choice-grid">${genreCards}</div>
        </div>
        <div class="form-group">
          <label>ธีมเกม</label>
          <div class="choice-grid">${themeCards}</div>
        </div>
        <div id="synergy-preview" class="synergy-banner">💡 เลือกแนวและธีมที่เข้ากันเพื่อรับโบนัสคะแนนรีวิว</div>
        <div class="form-group">
          <label>แพลตฟอร์ม</label>
          <div class="choice-grid" style="grid-template-columns: repeat(4, 1fr);">${platCards}</div>
        </div>
        <div class="form-group">
          <label>สัดส่วนเวลาพัฒนาทีม</label>
          <div class="slider-row">
            <div class="slider-label"><span>💻 Gameplay / Code</span><span id="val-code">40%</span></div>
            <input id="sl-code" type="range" min="10" max="70" value="40" />
          </div>
          <div class="slider-row">
            <div class="slider-label"><span>🎨 Graphics / Art</span><span id="val-art">30%</span></div>
            <input id="sl-art" type="range" min="10" max="70" value="30" />
          </div>
          <div class="slider-row">
            <div class="slider-label"><span>📝 Story / Design</span><span id="val-design">30%</span></div>
            <input id="sl-design" type="range" min="10" max="70" value="30" />
          </div>
        </div>
        <button type="submit" class="btn-small" style="width:100%; padding:11px; font-size:14px;">เริ่มพัฒนาเกม! 🛠️</button>
      </form>
      `
    );

    const chkSequel = document.getElementById('chk-sequel');
    if (chkSequel && hitGames.length > 0) {
      chkSequel.addEventListener('change', () => {
        if (chkSequel.checked) {
          document.getElementById('game-title').value = `${hitGames[0].title} 2`;
        }
      });
    }

    const updateSynergyBanner = () => {
      const th = THEMES.find((t) => t.id === selectedTheme);
      const isSynergy = th && th.synergy.includes(selectedGenre);
      const isTrend = state.trend && (state.trend.genreId === selectedGenre || state.trend.themeId === selectedTheme);
      const el = document.getElementById('synergy-preview');
      if (isSynergy && isTrend) {
        el.className = 'synergy-banner good';
        el.textContent = '🔥 สุดยอดคอมโบ! แนว+ธีมเข้ากัน และตรงเทรนด์ตลาด (+25% ยอดขาย)';
      } else if (isSynergy) {
        el.className = 'synergy-banner good';
        el.textContent = '✨ คอมโบเข้ากันดีมาก! มีโอกาสได้คะแนนรีวิวสูง';
      } else if (isTrend) {
        el.className = 'synergy-banner good';
        el.textContent = '🔥 ตรงเทรนด์ตลาดตอนนี้! รับโบนัสยอดขาย +25%';
      } else {
        el.className = 'synergy-banner';
        el.textContent = '💡 คอมโบปกติ — ลองจับคู่ให้ตรงเทรนด์เพื่อยอดขายพุ่งขึ้น';
      }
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

  openResearchModal(state, onUnlock) {
    const html = RESEARCH_ITEMS.map((item) => {
      const done = state.unlockedResearch.includes(item.id);
      const canBuy = !done && state.rp >= item.rpCost && state.cash >= item.cashCost;
      return `
        <div class="item-card">
          <div>
            <h4>${item.icon} ${item.name}</h4>
            <p>${item.desc}</p>
          </div>
          <button class="btn-small research res-btn" data-id="${item.id}" ${done || !canBuy ? 'disabled' : ''}>
            ${done ? 'ปลดล็อกแล้ว ✓' : `${item.rpCost} RP • $${(item.cashCost / 1000).toFixed(1)}k`}
          </button>
        </div>`;
    }).join('');
    this.openModal(`🔬 ศูนย์วิจัย & พัฒนา (คุณมี ${state.rp} RP)`, `<div class="card-list">${html}</div>`);
    this.modalBody.querySelectorAll('.res-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = RESEARCH_ITEMS.find((i) => i.id === btn.dataset.id);
        if (item) onUnlock(item);
      });
    });
  }

  openEventModal(event, onChoose) {
    const btns = event.choices
      .map(
        (ch, idx) =>
          `<button class="btn-small ev-choice-btn" data-idx="${idx}" style="width:100%; padding:10px; font-size:13px;">${ch.label}</button>`
      )
      .join('');
    this.openModal(
      event.title,
      `<p style="font-size:13px; color:var(--text-muted); margin-bottom:14px; line-height:1.55;">${event.desc}</p>
       <div class="card-list">${btns}</div>`
    );
    this.modalBody.querySelectorAll('.ev-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => onChoose(Number(btn.dataset.idx)));
    });
  }

  openContractsModal(onTakeContract) {
    const html = CONTRACTS.map(
      (c) => `
      <div class="item-card">
        <div>
          <h4>${c.icon} ${c.title}</h4>
          <p>${c.desc} (ใช้พลังงาน -${c.energyCost}%)</p>
        </div>
        <button class="btn-small contract-btn" data-id="${c.id}">+$${c.reward.toLocaleString()}</button>
      </div>`
    ).join('');
    this.openModal('💼 รับงานนอก (ได้เงิน + แต้มวิจัย RP)', `<div class="card-list">${html}</div>`);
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
    const listHtml = HIRE_CANDIDATES.map((cand) => {
      const alreadyHired = state.staff.some((s) => s.id === cand.id);
      const cantAfford = state.cash < cand.hireCost;
      const disabled = alreadyHired || isFull || cantAfford;
      const btnText = alreadyHired ? 'จ้างแล้ว' : isFull ? 'ออฟฟิศเต็ม' : `จ้าง $${cand.hireCost.toLocaleString()}`;
      return `
        <div class="item-card">
          <div>
            <h4>${cand.avatar} ${this._esc(cand.name)} (${cand.role})</h4>
            <p>💻 ${cand.code} • 🎨 ${cand.art} • 📝 ${cand.design} • เงินเดือน $${cand.salary.toLocaleString()}/ด.</p>
          </div>
          <button class="btn-small hire-btn" data-id="${cand.id}" ${disabled ? 'disabled' : ''}>${btnText}</button>
        </div>`;
    }).join('');

    this.openModal(`👥 จ้างทีมงาน (${state.staff.length}/${cap} โต๊ะ)`, `<div class="card-list">${listHtml}</div>`);
    this.modalBody.querySelectorAll('.hire-btn').forEach((btn) => {
      btn.addEventListener('click', () => onHire(btn.dataset.id));
    });
  }

  openUpgradeModal(state, onUpgrade) {
    const current = OFFICE_TIERS.find((o) => o.tier === state.officeTier) || OFFICE_TIERS[0];
    const next = OFFICE_TIERS.find((o) => o.tier === state.officeTier + 1);
    const html = `
      <div class="card-list">
        <div class="item-card">
          <div>
            <h4>ปัจจุบัน: ${current.name}</h4>
            <p>${current.perks}</p>
          </div>
          <span class="phase-tag">ใช้งานอยู่</span>
        </div>
        ${
          next
            ? `
          <div class="item-card">
            <div>
              <h4>ถัดไป: ${next.name}</h4>
              <p>${next.perks}</p>
            </div>
            <button class="btn-small" id="btn-do-upgrade" ${state.cash < next.upgradeCost ? 'disabled' : ''}>
              อัปเกรด $${next.upgradeCost.toLocaleString()}
            </button>
          </div>`
            : `<p style="text-align:center; color:var(--text-muted); padding:10px;">🎉 คุณอัปเกรดสตูดิโอถึงระดับสูงสุดแล้ว!</p>`
        }
      </div>`;
    this.openModal('🏢 อัปเกรดออฟฟิศ 3D', html);
    const btn = document.getElementById('btn-do-upgrade');
    if (btn && next) btn.addEventListener('click', () => onUpgrade(next));
  }

  openPublishModal(state, onPublish) {
    const proj = state.activeProject;
    if (!proj) return;
    const bugWarn =
      proj.bugs > 0
        ? `<div class="synergy-banner" style="background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;">⚠️ ตอนนี้ยังมีบั๊กเหลือ <b>${proj.bugs} จุด</b> — ถ้ารีบปล่อยคะแนน QA จะโดนหัก (หรือปิดหน้านี้เพื่อรอทีมแก้ให้หมดก่อน)</div>`
        : `<div class="synergy-banner good">✅ บั๊กทั้งหมดถูกแก้เรียบร้อยแล้ว (0 Bugs) พร้อมปล่อยขาย!</div>`;

    this.openModal(
      `🚀 เตรียมวางขาย: ${proj.title}`,
      `
      ${bugWarn}
      <p style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">เลือกแผนการตลาดก่อนเปิดขายจริง:</p>
      <div class="card-list">
        <div class="item-card">
          <div><h4>📣 ปากต่อปาก (ฟรี)</h4><p>ไม่เสียค่าใช้จ่าย ยอดขายตามฐานแฟนคลับและคะแนนรีวิว</p></div>
          <button class="btn-small pub-btn" data-mkt="none">วางขายเลย</button>
        </div>
        <div class="item-card">
          <div><h4>📱 โปรโมตอินดี้ ($2,500)</h4><p>ยิงโฆษณาโซเชียล เพิ่มยอดขายเปิดตัว +20%</p></div>
          <button class="btn-small pub-btn" data-mkt="indie" ${state.cash < 2500 ? 'disabled' : ''}>ใช้ $2.5k</button>
        </div>
        <div class="item-card">
          <div><h4>🎬 แคมเปญใหญ่ ($8,000)</h4><p>จ้างสตรีมเมอร์ + เทรลเลอร์จัดเต็ม เพิ่มยอดขาย +45%</p></div>
          <button class="btn-small pub-btn" data-mkt="big" ${state.cash < 8000 ? 'disabled' : ''}>ใช้ $8k</button>
        </div>
      </div>`
    );
    this.modalBody.querySelectorAll('.pub-btn').forEach((btn) => {
      btn.addEventListener('click', () => onPublish(btn.dataset.mkt));
    });
  }

  openMenuModal({ muted, gamesCount }, handlers) {
    this.openModal(
      '☰ เมนูสตูดิโอ',
      `
      <div class="card-list">
        <button class="item-card" id="menu-history" style="cursor:pointer; width:100%; text-align:left;">
          <div><h4>🏆 ประวัติเกมที่วางขาย (${gamesCount} เกม)</h4><p>ดูคะแนนรีวิวและยอดขายย้อนหลังทั้งหมด</p></div>
          <span>➔</span>
        </button>
        <button class="item-card" id="menu-mute" style="cursor:pointer; width:100%; text-align:left;">
          <div><h4>${muted ? '🔇 เปิดเสียงเอฟเฟกต์' : '🔊 ปิดเสียงเอฟเฟกต์'}</h4><p>สลับเสียงประกอบในเกม</p></div>
          <span>➔</span>
        </button>
        <button class="item-card" id="menu-fullscreen" style="cursor:pointer; width:100%; text-align:left;">
          <div><h4>📺 เต็มจอแนวนอน (Fullscreen)</h4><p>เหมาะสำหรับเล่นบนมือถือแนวนอน</p></div>
          <span>➔</span>
        </button>
        <button class="item-card" id="menu-reset" style="cursor:pointer; width:100%; text-align:left;">
          <div><h4 style="color:var(--red);">🔄 รีเซ็ตเซฟและเริ่มใหม่</h4><p>ล้างข้อมูลสตูดิโอทั้งหมด</p></div>
          <span>➔</span>
        </button>
      </div>`
    );
    document.getElementById('menu-history').addEventListener('click', handlers.onHistory);
    document.getElementById('menu-mute').addEventListener('click', handlers.onMute);
    document.getElementById('menu-fullscreen').addEventListener('click', handlers.onFullscreen);
    document.getElementById('menu-reset').addEventListener('click', handlers.onReset);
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
          <strong style="font-size:17px; color:var(--accent-hover);">${r.score}/10</strong>
        </div>`
      )
      .join('');

    this.openModal(
      `🚀 ผลวิจารณ์เกม: ${report.title}`,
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
          ⭐ แฟนคลับ +${report.fanGain.toLocaleString()} • 🔬 +${report.rpGain || 10} RP
          ${report.avgScore >= 7.5 ? ' • 🏆 ได้ถ้วยรางวัล 3D!' : ''}
        </div>
      </div>
      <div class="card-list">${reviewsHtml}</div>`
    );
  }

  openAwardModal(award) {
    this.openModal(
      `🏆 รางวัลเกมยอดเยี่ยมประจำปีที่ ${award.year}!`,
      `
      <div class="review-score-box" style="background:linear-gradient(135deg,#fef3c7,#fde68a);">
        <div style="font-size:36px;">🏆✨</div>
        <h3 style="margin:6px 0;">"${this._esc(award.bestGame.title)}" คว้ารางวัล Game of the Year!</h3>
        <p style="font-size:13px; color:var(--text-main);">คะแนนเฉลี่ย ⭐ ${award.bestGame.avgScore}/10</p>
        <p style="font-size:12px; margin-top:8px; font-weight:700; color:#15803d;">
          💰 เงินรางวัล +$${award.prizeCash.toLocaleString()} • ⭐ แฟนคลับ +${award.prizeFans.toLocaleString()} • 🔬 +25 RP
        </p>
      </div>`
    );
  }

  openHistoryModal(state) {
    if (state.history.length === 0) {
      this.openModal('🏆 ประวัติเกมที่วางขาย', '<p style="text-align:center; color:var(--text-muted);">ยังไม่มีเกมที่วางขาย ลองกดสร้างเกมแรกดูเลย!</p>');
      return;
    }

    // Mini SVG Score Chart (last 6 games)
    const recent = state.history.slice(0, 6).reverse();
    const bars = recent
      .map((g, i) => {
        const h = Math.max(12, Math.round((g.avgScore / 10) * 64));
        const x = 14 + i * 54;
        return `<rect x="${x}" y="${74 - h}" width="32" height="${h}" rx="6" fill="#f0842c" />
                <text x="${x + 16}" y="${69 - h}" text-anchor="middle" font-size="10" font-weight="700" fill="#3b2818">${g.avgScore}</text>
                <text x="${x + 16}" y="88" text-anchor="middle" font-size="9" fill="#7c6450">#${i + 1}</text>`;
      })
      .join('');
    const chartSvg = `<svg viewBox="0 0 340 94" style="width:100%; height:92px; background:#fff; border-radius:12px; border:1px solid rgba(189,154,114,0.3); margin-bottom:10px;">${bars}</svg>`;

    const html = state.history
      .map(
        (g) => `
        <div class="item-card">
          <div>
            <h4>${this._esc(g.title)} (${g.genre} / ${g.theme})</h4>
            <p>${g.platform} • ขายได้ ${g.totalUnits.toLocaleString()} ชุด • รายได้ $${g.totalRevenue.toLocaleString()}</p>
          </div>
          <strong style="color:var(--accent-hover);">⭐ ${g.avgScore}</strong>
        </div>`
      )
      .join('');
    this.openModal('🏆 ประวัติเกมและกราฟคะแนนรีวิว', `${chartSvg}<div class="card-list">${html}</div>`);
  }

  _esc(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
