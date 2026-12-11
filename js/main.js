import { HIRE_CANDIDATES } from './gameData.js';
import { OfficeScene3D } from './scene3d.js';
import {
  getOfficeCapacity,
  loadState,
  resetSave,
  saveState,
  startNewGameProject,
  stepWeek
} from './simulation.js';
import { GameUI } from './ui.js';

const canvasContainer = document.getElementById('canvas-container');
const bubbleContainer = document.getElementById('floating-bubbles');

let state = loadState();
let speed = 1; // 0, 1, 2, 4

const scene3d = new OfficeScene3D(canvasContainer, bubbleContainer);
const ui = new GameUI();

function syncSceneAndHUD() {
  scene3d.setDeveloping(Boolean(state.activeProject));
  ui.renderHUD(state);
}

scene3d.rebuildOffice(state.officeTier, state.staff);
syncSceneAndHUD();

// First launch studio naming prompt
if (state.week === 1 && state.history.length === 0 && !state.activeProject) {
  ui.openStudioNameModal(state.studioName, (newName) => {
    state.studioName = newName;
    saveState(state);
    syncSceneAndHUD();
    ui.showToast(`🎉 ยินดีต้อนรับสู่ ${newName}!`);
  });
}

// Speed Controls
document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    speed = Number(btn.dataset.speed);
    document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Reset Save
document.getElementById('btn-reset-save').addEventListener('click', () => {
  if (confirm('ต้องการรีเซ็ตเซฟและเริ่มบริษัทใหม่ทั้งหมดใช่ไหม?')) {
    state = resetSave();
    scene3d.rebuildOffice(state.officeTier, state.staff);
    syncSceneAndHUD();
    ui.showToast('🔄 เริ่มเกมใหม่เรียบร้อย');
  }
});

// Studio badge click to rename
document.querySelector('.studio-badge').addEventListener('click', () => {
  ui.openStudioNameModal(state.studioName, (newName) => {
    state.studioName = newName;
    saveState(state);
    syncSceneAndHUD();
  });
});

// Bottom Action Buttons
document.getElementById('btn-create-game').addEventListener('click', () => {
  ui.openCreateGameModal(state, (payload) => {
    const res = startNewGameProject(state, payload);
    if (!res.ok) {
      ui.showToast(`❌ ${res.reason}`);
      return;
    }
    ui.closeModal();
    syncSceneAndHUD();
    ui.showToast(`🛠️ เริ่มพัฒนาเกม "${state.activeProject.title}" แล้ว!`);
  });
});

document.getElementById('btn-hire-staff').addEventListener('click', () => {
  const openModal = () =>
    ui.openHireModal(state, (candId) => {
      const cand = HIRE_CANDIDATES.find((c) => c.id === candId);
      if (!cand) return;
      const cap = getOfficeCapacity(state.officeTier);
      if (state.staff.length >= cap) {
        ui.showToast('❌ โต๊ะทำงานเต็มแล้ว อัปเกรดออฟฟิศก่อนนะ!');
        return;
      }
      if (state.cash < cand.hireCost) {
        ui.showToast('❌ เงินทุนไม่พอจ้างพนักงานคนนี้');
        return;
      }
      state.cash -= cand.hireCost;
      state.staff.push({ ...cand });
      saveState(state);
      scene3d.rebuildOffice(state.officeTier, state.staff);
      syncSceneAndHUD();
      ui.showToast(`👋 ${cand.name} เข้าร่วมทีมแล้ว!`);
      openModal();
    });
  openModal();
});

document.getElementById('btn-upgrade-office').addEventListener('click', () => {
  ui.openUpgradeModal(state, (nextTier) => {
    if (state.cash < nextTier.upgradeCost) {
      ui.showToast('❌ เงินทุนไม่พออัปเกรดออฟฟิศ');
      return;
    }
    state.cash -= nextTier.upgradeCost;
    state.officeTier = nextTier.tier;
    saveState(state);
    scene3d.rebuildOffice(state.officeTier, state.staff);
    syncSceneAndHUD();
    ui.closeModal();
    ui.showToast(`🏢 อัปเกรดเป็น ${nextTier.name} แล้ว!`);
  });
});

document.getElementById('btn-history').addEventListener('click', () => {
  ui.openHistoryModal(state);
});

// Simulation Loop
let tickAccumulator = 0;
let lastTime = performance.now();

function gameLoop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  if (speed > 0) {
    tickAccumulator += dt * speed;
    const weekDuration = 1.4; // 1.4s per week at 1x
    if (tickAccumulator >= weekDuration) {
      tickAccumulator -= weekDuration;
      stepWeek(state, {
        onBubble: (staffIdx, text, type) => scene3d.spawnBubble(staffIdx, text, type),
        onToast: (msg) => ui.showToast(msg),
        onRelease: (report) => {
          ui.openReleaseModal(report);
        }
      });
      syncSceneAndHUD();
    }
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
