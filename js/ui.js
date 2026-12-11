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
    this.elGamesCount = document.getElementById('hud-games-count');

    this.elSalesTicker = document.getElementById('sales-ticker');
    this.elSalesList = document.getElementById('sales-ticker-list');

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
    this.elGamesCount.textContent = state.history.length;

    if (state.activeProject) {
      const p = state.activeProject;
      this.elProjectPill.classList.remove('hidden');
      this.elProjectTitle.textContent = `🎮 ${p.title}`;
      const phaseText =
        p.progress < 35 ? 'Phase 1/3 • Core' : p.progress < 75 ? 'Phase 2/3 • Art' : 'Phase 3/3 • Polish';
      this.elProjectPhase.textContent = phaseText;
      this.elProjectProgress.style.width = `${Math.min(100, Math.round(p.progress))}%`;
      this.elPtsCode.textContent = p.points.code;
      this.elPtsArt.textContent = p.points.art;
      this.elPtsDesign.textContent = p.points.design;
      this.elPtsBugs.textContent = p.bugs;
      this.btnCreateGame.disabled = true;
    } else {
      this.elProjectPill.classList.add('hidden');
      this.btnCreateGame.disabled = false;
    }

    if (state.onSaleGames.length > 0) {
      this.elSalesTicker.classList.remove('hidden');
      this.elSalesList.innerHTML = state.onSaleGames
        .map(
          (g) => `
          <div class="ticker-item">
            <div class="ticker-row">
              <span>${this._esc(g.title)}</span>
              <span>⭐ ${g.avgScore}</span>
            </div>
            <div class="ticker-sub">ขายแล้ว ${g.totalUnits.toLocaleString()} ชุด • $${g.totalRevenue.toLocaleString()}</div>
          </div>`
        )
        .join('');
    } else {
      this.elSalesTicker.classList.add('hidden');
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

  openReleaseModal(report) {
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
      `🚀 วางขายเกม: ${report.title}`,
      `
      <div class="review-score-box">
        <div style="font-size:12px; color:var(--text-muted); font-weight:700;">คะแนนรีวิวเฉลี่ย</div>
        <div class="review-score-big">${report.avgScore} / 10</div>
        <div style="font-size:12px;">
          ${report.hasSynergy ? '✨ คอมโบเข้ากัน! ' : ''}
          ${report.matchesTrend ? '🔥 ตรงเทรนด์! ' : ''}
          ⭐ แฟนคลับ +${report.fanGain.toLocaleString()} • 🔬 +${report.rpGain || 10} RP
          ${report.avgScore >= 7.5 ? ' • 🏆 ได้ถ้วยรางวัล 3D!' : ''}
        </div>
      </div>
      <div class="card-list">${reviewsHtml}</div>`
    );
  }

  openHistoryModal(state) {
    if (state.history.length === 0) {
      this.openModal('🏆 ประวัติเกมที่วางขาย', '<p style="text-align:center; color:var(--text-muted);">ยังไม่มีเกมที่วางขาย ลองกดสร้างเกมแรกดูเลย!</p>');
      return;
    }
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
    this.openModal('🏆 ประวัติเกมที่วางขาย', `<div class="card-list">${html}</div>`);
  }

  _esc(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
