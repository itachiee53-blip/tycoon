import { GENRES, HIRE_CANDIDATES, OFFICE_TIERS, PLATFORMS, THEMES } from './gameData.js';
import { formatDate, getOfficeCapacity } from './simulation.js';

export class GameUI {
  constructor() {
    this.elStudioName = document.getElementById('hud-studio-name');
    this.elCash = document.getElementById('hud-cash');
    this.elFans = document.getElementById('hud-fans');
    this.elDate = document.getElementById('hud-date');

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

  renderHUD(state) {
    this.elStudioName.textContent = state.studioName;
    this.elCash.textContent = `$${state.cash.toLocaleString()}`;
    this.elFans.textContent = state.fans.toLocaleString();
    this.elDate.textContent = formatDate(state.week);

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
        <button type="submit" class="btn-small" style="width:100%; padding:11px;">เริ่มเปิดบริษัทเลย! 🚀</button>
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
    const genreOpts = GENRES.map((g) => `<option value="${g.id}">${g.name}</option>`).join('');
    const themeOpts = THEMES.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
    const platOpts = PLATFORMS.map(
      (p) => `<option value="${p.id}">${p.name} ($${p.devCost.toLocaleString()})</option>`
    ).join('');

    this.openModal(
      '🎮 สร้างเกมใหม่',
      `
      <form id="form-create-game">
        <div class="form-group">
          <label for="game-title">ชื่อเกม</label>
          <input id="game-title" class="form-input" type="text" maxlength="32" placeholder="เช่น Cozy Quest 3D" required />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label for="game-genre">แนวเกม (Genre)</label>
            <select id="game-genre" class="form-select">${genreOpts}</select>
          </div>
          <div class="form-group">
            <label for="game-theme">ธีม (Theme)</label>
            <select id="game-theme" class="form-select">${themeOpts}</select>
          </div>
        </div>
        <div class="form-group">
          <label for="game-platform">แพลตฟอร์ม (Platform)</label>
          <select id="game-platform" class="form-select">${platOpts}</select>
        </div>
        <div class="form-group">
          <label>จัดสรรเวลาทีมพัฒนา (ปรับสัดส่วนตามแนวเกม)</label>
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
        <button type="submit" class="btn-small" style="width:100%; padding:11px;">เริ่มพัฒนาเกม! 🛠️</button>
      </form>
      `
    );

    ['code', 'art', 'design'].forEach((k) => {
      const sl = document.getElementById(`sl-${k}`);
      const lbl = document.getElementById(`val-${k}`);
      sl.addEventListener('input', () => {
        lbl.textContent = `${sl.value}%`;
      });
    });

    document.getElementById('form-create-game').addEventListener('submit', (e) => {
      e.preventDefault();
      const c = Number(document.getElementById('sl-code').value);
      const a = Number(document.getElementById('sl-art').value);
      const d = Number(document.getElementById('sl-design').value);
      const total = c + a + d;

      onSubmit({
        title: document.getElementById('game-title').value,
        genreId: document.getElementById('game-genre').value,
        themeId: document.getElementById('game-theme').value,
        platformId: document.getElementById('game-platform').value,
        alloc: {
          code: Math.round((c / total) * 100),
          art: Math.round((a / total) * 100),
          design: Math.round((d / total) * 100)
        }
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
            <h4>${this._esc(cand.name)}</h4>
            <p>💻 Code ${cand.code} • 🎨 Art ${cand.art} • 📝 Design ${cand.design} • เงินเดือน $${cand.salary.toLocaleString()}/ด.</p>
          </div>
          <button class="btn-small hire-btn" data-id="${cand.id}" ${disabled ? 'disabled' : ''}>${btnText}</button>
        </div>
      `;
    }).join('');

    this.openModal(
      `👥 จ้างพนักงาน (${state.staff.length}/${cap} โต๊ะ)`,
      `<div class="card-list">${listHtml}</div>`
    );

    this.modalBody.querySelectorAll('.hire-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        onHire(btn.dataset.id);
      });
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
            <p>รองรับพนักงานได้สูงสุด ${current.capacity} คน</p>
          </div>
          <span class="phase-tag">ใช้งานอยู่</span>
        </div>
        ${
          next
            ? `
          <div class="item-card">
            <div>
              <h4>ถัดไป: ${next.name}</h4>
              <p>ขยายห้อง 3D + เพิ่มความจุเป็น ${next.capacity} โต๊ะ</p>
            </div>
            <button class="btn-small" id="btn-do-upgrade" ${state.cash < next.upgradeCost ? 'disabled' : ''}>
              อัปเกรด $${next.upgradeCost.toLocaleString()}
            </button>
          </div>`
            : `<p style="text-align:center; color:var(--text-muted); padding:10px;">🎉 คุณอัปเกรดออฟฟิศถึงระดับสูงสุดแล้ว!</p>`
        }
      </div>
    `;

    this.openModal('🏢 อัปเกรดออฟฟิศ 3D', html);
    const btn = document.getElementById('btn-do-upgrade');
    if (btn && next) {
      btn.addEventListener('click', () => onUpgrade(next));
    }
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
          <strong style="font-size:18px; color:var(--accent-hover);">${r.score}/10</strong>
        </div>`
      )
      .join('');

    this.openModal(
      `🚀 วางขายเกม: ${report.title}`,
      `
      <div class="review-score-box">
        <div style="font-size:13px; color:var(--text-muted); font-weight:700;">คะแนนรีวิวเฉลี่ย</div>
        <div class="review-score-big">${report.avgScore} / 10</div>
        <div style="font-size:13px;">
          ${report.hasSynergy ? '✨ คอมโบแนวเกม + ธีมเข้ากันสุดๆ! ' : ''}
          ⭐ แฟนคลับเพิ่มขึ้น +${report.fanGain.toLocaleString()}
        </div>
      </div>
      <div class="card-list">${reviewsHtml}</div>
      `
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
