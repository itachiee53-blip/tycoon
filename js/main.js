import { sfx } from './audio.js';
import { HIRE_CANDIDATES } from './gameData.js';
import { OfficeScene3D } from './scene3d.js';
import {
  getOfficeCapacity,
  getTrophyCount,
  giveCoffeeToStaff,
  loadState,
  resetSave,
  runContract,
  saveState,
  startNewGameProject,
  stepWeek,
  trainStaff
} from './simulation.js';
import { GameUI } from './ui.js';

const canvasContainer = document.getElementById('canvas-container');
const bubbleContainer = document.getElementById('floating-bubbles');

let state = loadState();
let speed = 1;
let selectedStaffIdx = -1;

const ui = new GameUI();
const scene3d = new OfficeScene3D(canvasContainer, bubbleContainer, {
  onSelectStaff: (idx) => {
    selectedStaffIdx = idx;
    if (idx >= 0) sfx.click();
    ui.renderHUD(state, selectedStaffIdx);
  }
});

function syncSceneAndHUD() {
  scene3d.setDeveloping(Boolean(state.activeProject));
  ui.renderHUD(state, selectedStaffIdx);
}

scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
syncSceneAndHUD();

if (state.week === 1 && state.history.length === 0 && !state.activeProject) {
  ui.openStudioNameModal(state.studioName, (newName) => {
    sfx.fanfare();
    state.studioName = newName;
    saveState(state);
    syncSceneAndHUD();
    ui.showToast(`🎉 ยินดีต้อนรับสู่ ${newName}!`);
  });
}

// Speed Controls
document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sfx.click();
    speed = Number(btn.dataset.speed);
    document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Audio Mute Toggle
const btnMute = document.getElementById('btn-mute');
btnMute.addEventListener('click', () => {
  const muted = sfx.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

// Reset Save
document.getElementById('btn-reset-save').addEventListener('click', () => {
  if (confirm('ต้องการรีเซ็ตเซฟและเริ่มบริษัทใหม่ทั้งหมดใช่ไหม?')) {
    state = resetSave();
    selectedStaffIdx = -1;
    scene3d.setSelectedStaff(-1);
    scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
    syncSceneAndHUD();
    ui.showToast('🔄 เริ่มเกมใหม่เรียบร้อย');
  }
});

// Studio Name Click
document.getElementById('btn-studio-badge').addEventListener('click', () => {
  sfx.click();
  ui.openStudioNameModal(state.studioName, (newName) => {
    state.studioName = newName;
    saveState(state);
    syncSceneAndHUD();
  });
});

// Inspector Actions
document.getElementById('insp-close').addEventListener('click', () => {
  selectedStaffIdx = -1;
  scene3d.setSelectedStaff(-1);
  ui.renderHUD(state, -1);
});

document.getElementById('btn-give-coffee').addEventListener('click', () => {
  if (selectedStaffIdx < 0) return;
  const res = giveCoffeeToStaff(state, selectedStaffIdx);
  if (!res.ok) {
    ui.showToast(`❌ ${res.reason}`);
    return;
  }
  sfx.cash();
  scene3d.spawnBubble(selectedStaffIdx, '☕ +45% Energy', 'fix');
  syncSceneAndHUD();
});

document.getElementById('btn-train-staff').addEventListener('click', () => {
  if (selectedStaffIdx < 0) return;
  const res = trainStaff(state, selectedStaffIdx);
  if (!res.ok) {
    ui.showToast(`❌ ${res.reason}`);
    return;
  }
  sfx.fanfare();
  scene3d.spawnBubble(selectedStaffIdx, `⬆️ Lv.${res.member.level}!`, 'design');
  ui.showToast(`🎓 ${res.member.name} อัปเลเวลเป็น Lv.${res.member.level} แล้ว!`);
  syncSceneAndHUD();
});

// Bottom Dock Actions
document.getElementById('btn-create-game').addEventListener('click', () => {
  sfx.click();
  ui.openCreateGameModal(state, (payload) => {
    const res = startNewGameProject(state, payload);
    if (!res.ok) {
      ui.showToast(`❌ ${res.reason}`);
      return;
    }
    sfx.cash();
    ui.closeModal();
    syncSceneAndHUD();
    ui.showToast(`🛠️ เริ่มพัฒนาเกม "${state.activeProject.title}" แล้ว!`);
  });
});

document.getElementById('btn-contracts').addEventListener('click', () => {
  sfx.click();
  ui.openContractsModal((contract) => {
    const res = runContract(state, contract);
    if (!res.ok) {
      ui.showToast(`❌ ${res.reason}`);
      return;
    }
    sfx.cash();
    ui.closeModal();
    syncSceneAndHUD();
    ui.showToast(`💼 ปิดงาน "${contract.title}" รับเงิน +$${contract.reward.toLocaleString()}!`);
  });
});

document.getElementById('btn-hire-staff').addEventListener('click', () => {
  sfx.click();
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
      sfx.fanfare();
      state.cash -= cand.hireCost;
      state.staff.push({ ...cand });
      saveState(state);
      scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
      syncSceneAndHUD();
      ui.showToast(`👋 ${cand.name} เข้าร่วมทีมแล้ว!`);
      openModal();
    });
  openModal();
});

document.getElementById('btn-upgrade-office').addEventListener('click', () => {
  sfx.click();
  ui.openUpgradeModal(state, (nextTier) => {
    if (state.cash < nextTier.upgradeCost) {
      ui.showToast('❌ เงินทุนไม่พออัปเกรดออฟฟิศ');
      return;
    }
    sfx.fanfare();
    state.cash -= nextTier.upgradeCost;
    state.officeTier = nextTier.tier;
    saveState(state);
    scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
    syncSceneAndHUD();
    ui.closeModal();
    ui.showToast(`🏢 อัปเกรดเป็น ${nextTier.name} แล้ว!`);
  });
});

document.getElementById('btn-history').addEventListener('click', () => {
  sfx.click();
  ui.openHistoryModal(state);
});

// Main Simulation Loop
let tickAccumulator = 0;
let lastTime = performance.now();

function gameLoop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  if (speed > 0) {
    tickAccumulator += dt * speed;
    const weekDuration = 1.4;
    if (tickAccumulator >= weekDuration) {
      tickAccumulator -= weekDuration;
      stepWeek(state, {
        onBubble: (staffIdx, text, type) => {
          scene3d.spawnBubble(staffIdx, text, type);
          sfx.bubble(type);
        },
        onToast: (msg) => ui.showToast(msg),
        onRelease: (report) => {
          sfx.fanfare();
          if (report.avgScore >= 7.5) {
            scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
          }
          ui.openReleaseModal(report);
        }
      });
      syncSceneAndHUD();
    }
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
