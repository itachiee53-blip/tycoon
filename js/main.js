import { sfx } from './audio.js';
import { defaultAppearance, randomAppearance } from './charAppearance.js';
import { CharacterCreator3D, renderCreatorControls } from './charCreator.js';
import { HIRE_CANDIDATES } from './gameData.js';
import { OfficeScene3D } from './scene3d.js';
import {
  applyMidDevChoice,
  applyOrbClick,
  checkMilestones,
  createInitialState,
  formatDate,
  getOfficeCapacity,
  getTrophyCount,
  giveCoffeeToStaff,
  hasSavedGame,
  loadState,
  patchOnSaleGame,
  publishActiveProject,
  resetSave,
  runContract,
  saveState,
  startNewGameProject,
  stepWeek,
  trainStaff,
  unlockResearch
} from './simulation.js';
import { GameUI } from './ui.js';

const canvasContainer = document.getElementById('canvas-container');
const bubbleContainer = document.getElementById('floating-bubbles');
const rotateOverlay = document.getElementById('rotate-overlay');
const titleScreen = document.getElementById('title-screen');
const creatorScreen = document.getElementById('creator-screen');
const hudTop = document.getElementById('hud-top');
const hudBottom = document.getElementById('hud-bottom');

let state = loadState();
let speed = 1;
let selectedStaffIdx = -1;
let gameStarted = false;

const ui = new GameUI();
const scene3d = new OfficeScene3D(canvasContainer, bubbleContainer, {
  onSelectStaff: (idx) => {
    selectedStaffIdx = idx;
    if (idx >= 0) sfx.click();
    ui.renderHUD(state, selectedStaffIdx);
  },
  onClickOrb: (kind, staffIdx) => {
    applyOrbClick(state, kind);
    sfx.cash();
    scene3d.spawnBubble(staffIdx, kind === 'idea' ? '+5 Design +2 RP!' : 'Bug Squashed!', 'fix');
    syncSceneAndHUD();
  }
});

function syncSceneAndHUD() {
  scene3d.setDeveloping(Boolean(state.activeProject));
  scene3d.setStaffTiredFlags(state.staff);
  ui.renderHUD(state, selectedStaffIdx);
}

// Mobile Landscape Fullscreen Helper
async function enterLandscapeFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
    rotateOverlay.classList.add('dismissed');
  } catch {
    rotateOverlay.classList.add('dismissed');
    ui.showToast('📱 กรุณาหมุนมือถือเป็นแนวนอนได้เลยครับ');
  }
}

document.getElementById('btn-lock-landscape')?.addEventListener('click', enterLandscapeFullscreen);
document.getElementById('btn-fullscreen')?.addEventListener('click', enterLandscapeFullscreen);
document.getElementById('btn-dismiss-rotate')?.addEventListener('click', () => {
  rotateOverlay.classList.add('dismissed');
});

scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
syncSceneAndHUD();

// === MAIN TITLE SCREEN & LIVE 3D CHARACTER CREATOR ===
const creator3d = new CharacterCreator3D(document.getElementById('creator-canvas'));
const creatorControlsEl = document.getElementById('creator-controls');
let creatorDraft = { ...defaultAppearance(), founderName: 'บอส (Founder)', studioName: 'Cozy Pixel Studio' };

function refreshTitleScreen() {
  const hasSave = hasSavedGame();
  const btnCont = document.getElementById('btn-title-continue');
  const saveInfo = document.getElementById('title-save-info');
  btnCont.disabled = !hasSave;
  if (hasSave) {
    const saved = loadState();
    saveInfo.textContent = `${saved.studioName} • ${formatDate(saved.week)} • $${saved.cash.toLocaleString()}`;
  } else {
    saveInfo.textContent = 'ยังไม่มีข้อมูลเซฟ';
  }
  if (window.lucide) window.lucide.createIcons();
}

function enterGamePlay() {
  gameStarted = true;
  titleScreen.classList.add('hidden');
  creatorScreen.classList.add('hidden');
  creator3d.stop();
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
  syncSceneAndHUD();
}

function openCharacterCreator() {
  titleScreen.classList.add('hidden');
  creatorScreen.classList.remove('hidden');
  const redraw = () => {
    renderCreatorControls(creatorControlsEl, creatorDraft, (partial) => {
      sfx.click();
      creatorDraft.founderName = document.getElementById('cr-founder-name')?.value || creatorDraft.founderName;
      creatorDraft.studioName = document.getElementById('cr-studio-name')?.value || creatorDraft.studioName;
      creatorDraft = { ...creatorDraft, ...partial };
      creator3d.setConfig(creatorDraft);
      redraw();
    });
  };
  creator3d.setConfig(creatorDraft);
  redraw();
  creator3d.start();
  if (window.lucide) window.lucide.createIcons();
}

document.getElementById('btn-title-new').addEventListener('click', () => {
  sfx.click();
  openCharacterCreator();
});

document.getElementById('btn-title-continue').addEventListener('click', () => {
  if (!hasSavedGame()) return;
  sfx.click();
  state = loadState();
  enterGamePlay();
  ui.showToast(`ยินดีต้อนรับกลับสู่ ${state.studioName}!`);
});

document.getElementById('btn-title-settings').addEventListener('click', () => {
  sfx.click();
  ui.openMenuModal(
    { muted: sfx.muted, gamesCount: state.history.length },
    {
      onCharts: () => ui.openTopChartsModal(state),
      onHistory: () => ui.openHistoryModal(state),
      onMute: () => {
        sfx.toggleMute();
        ui.closeModal();
        ui.showToast(sfx.muted ? 'ปิดเสียงแล้ว' : 'เปิดเสียงแล้ว');
      },
      onFullscreen: () => {
        ui.closeModal();
        enterLandscapeFullscreen();
      },
      onReset: () => {
        if (confirm('ต้องการล้างข้อมูลเซฟทั้งหมดใช่ไหม?')) {
          state = resetSave();
          ui.closeModal();
          refreshTitleScreen();
          ui.showToast('ล้างเซฟเรียบร้อย');
        }
      }
    }
  );
});

document.getElementById('btn-creator-random').addEventListener('click', () => {
  sfx.click();
  const rnd = creator3d.randomize();
  creatorDraft.founderName = document.getElementById('cr-founder-name')?.value || creatorDraft.founderName;
  creatorDraft.studioName = document.getElementById('cr-studio-name')?.value || creatorDraft.studioName;
  creatorDraft = { ...creatorDraft, ...rnd };
  renderCreatorControls(creatorControlsEl, creatorDraft, (partial) => {
    sfx.click();
    creatorDraft = { ...creatorDraft, ...partial };
    creator3d.setConfig(creatorDraft);
  });
});

document.getElementById('btn-creator-back').addEventListener('click', () => {
  sfx.click();
  creator3d.stop();
  creatorScreen.classList.add('hidden');
  titleScreen.classList.remove('hidden');
  refreshTitleScreen();
});

document.getElementById('btn-creator-start').addEventListener('click', () => {
  sfx.fanfare();
  const founderName = document.getElementById('cr-founder-name')?.value.trim() || 'บอส (Founder)';
  const studioName = document.getElementById('cr-studio-name')?.value.trim() || 'Cozy Pixel Studio';
  state = createInitialState({
    founderName,
    studioName,
    appearance: {
      skin: creatorDraft.skin,
      hairStyle: creatorDraft.hairStyle,
      hairColor: creatorDraft.hairColor,
      glasses: creatorDraft.glasses,
      outfitStyle: creatorDraft.outfitStyle,
      outfitColor: creatorDraft.outfitColor,
      pantsColor: creatorDraft.pantsColor
    }
  });
  saveState(state);
  enterGamePlay();
  ui.showToast(`เปิดบริษัท ${studioName} เรียบร้อย!`);
});

refreshTitleScreen();

// Speed Controls
document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sfx.click();
    speed = Number(btn.dataset.speed);
    document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Quick 90-degree Camera Rotate
document.getElementById('btn-rotate-cam')?.addEventListener('click', () => {
  sfx.click();
  scene3d.rotateCameraQuick();
});

// Compact Menu Modal (Top Charts, History, Sound, Fullscreen, Reset)
document.getElementById('btn-menu').addEventListener('click', () => {
  sfx.click();
  ui.openMenuModal(
    { muted: sfx.muted, gamesCount: state.history.length },
    {
      onCharts: () => ui.openTopChartsModal(state),
      onHistory: () => ui.openHistoryModal(state),
      onMute: () => {
        sfx.toggleMute();
        ui.closeModal();
        ui.showToast(sfx.muted ? '🔇 ปิดเสียงแล้ว' : '🔊 เปิดเสียงแล้ว');
      },
      onFullscreen: () => {
        ui.closeModal();
        enterLandscapeFullscreen();
      },
      onReset: () => {
        if (confirm('ต้องการรีเซ็ตเซฟและเริ่มบริษัทใหม่ทั้งหมดใช่ไหม?')) {
          state = resetSave();
          selectedStaffIdx = -1;
          scene3d.setSelectedStaff(-1);
          scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
          ui.closeModal();
          syncSceneAndHUD();
          ui.showToast('🔄 เริ่มเกมใหม่เรียบร้อย');
        }
      }
    }
  );
});

// Publish QA-ready game
document.getElementById('btn-open-publish').addEventListener('click', () => {
  sfx.click();
  ui.openPublishModal(state, (mktTier) => {
    const res = publishActiveProject(state, mktTier);
    if (!res?.ok) {
      ui.showToast(`❌ ${res?.reason || 'ไม่สามารถวางขายได้'}`);
      return;
    }
    sfx.fanfare();
    checkMilestones(state, (m) => ui.showToast(m));
    if (res.report.avgScore >= 7.5) {
      scene3d.triggerConfetti();
      scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
    }
    ui.openReleaseModal(res.report);
    syncSceneAndHUD();
  });
});

// Post-launch Patch button delegation on Sales Ticker
document.getElementById('sales-ticker-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.patch-btn');
  if (!btn) return;
  const res = patchOnSaleGame(state, Number(btn.dataset.idx));
  if (!res.ok) {
    ui.showToast(`❌ ${res.reason}`);
    return;
  }
  sfx.fanfare();
  ui.showToast(`🩹 ออก Patch ให้ "${res.game.title}" แล้ว! ยอดขาย +35% & แฟนคลับ +45`);
  syncSceneAndHUD();
});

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
  scene3d.sendStaffForCoffee(selectedStaffIdx);
  scene3d.spawnBubble(selectedStaffIdx, `+${res.gain || 45}% Energy`, 'fix');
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

// Dock Actions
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

document.getElementById('btn-research').addEventListener('click', () => {
  sfx.click();
  const openLab = () =>
    ui.openResearchModal(state, (item) => {
      const res = unlockResearch(state, item);
      if (!res.ok) {
        ui.showToast(`❌ ${res.reason}`);
        return;
      }
      sfx.fanfare();
      checkMilestones(state, (m) => ui.showToast(m));
      syncSceneAndHUD();
      ui.showToast(`🔬 วิจัยสำเร็จ: ${item.name}!`);
      openLab();
    });
  openLab();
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
    ui.showToast(`💼 ปิดงาน "${contract.title}" รับ +$${contract.reward.toLocaleString()} & +${contract.rpReward} RP!`);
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
      state.staff.push({ ...cand, appearance: randomAppearance() });
      checkMilestones(state, (m) => ui.showToast(m));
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
    checkMilestones(state, (m) => ui.showToast(m));
    saveState(state);
    scene3d.triggerConfetti();
    scene3d.rebuildOffice(state.officeTier, state.staff, getTrophyCount(state));
    syncSceneAndHUD();
    ui.closeModal();
    ui.showToast(`🏢 อัปเกรดเป็น ${nextTier.name} แล้ว!`);
  });
});

// Main Simulation Loop
let tickAccumulator = 0;
let lastTime = performance.now();

function gameLoop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  if (gameStarted && speed > 0 && !ui.isModalOpen()) {
    tickAccumulator += dt * speed;
    const weekDuration = 1.4;
    if (tickAccumulator >= weekDuration) {
      tickAccumulator -= weekDuration;
      stepWeek(state, {
        onBubble: (staffIdx, text, type, interactive) => {
          scene3d.spawnBubble(staffIdx, text, type, interactive);
          sfx.bubble(type);
        },
        onToast: (msg) => ui.showToast(msg),
        onMidDevChoice: (choiceSet) => {
          if (ui.isModalOpen()) return;
          sfx.click();
          ui.openMidDevModal(choiceSet, state, (opt) => {
            const res = applyMidDevChoice(state, opt);
            if (!res.ok) {
              ui.showToast(res.reason);
              return;
            }
            sfx.fanfare();
            ui.closeModal();
            ui.showToast(`เพิ่มฟีเจอร์: ${opt.label}`);
            syncSceneAndHUD();
          });
        },
        onEvent: (ev) => {
          if (ui.isModalOpen()) return;
          sfx.click();
          ui.openEventModal(ev, (choiceIdx) => {
            const msg = ev.choices[choiceIdx].effect(state);
            saveState(state);
            ui.closeModal();
            sfx.cash();
            ui.showToast(msg);
            syncSceneAndHUD();
          });
        },
        onQAReady: (proj) => {
          sfx.fanfare();
          ui.showToast(`🔧 "${proj.title}" พัฒนาเสร็จแล้ว! รอแก้บั๊กหรือกด "วางขายเกมเลย!" ได้เลย`);
        },
        onAward: (award) => {
          sfx.fanfare();
          scene3d.triggerConfetti();
          ui.openAwardModal(award);
        }
      });
      syncSceneAndHUD();
    }
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
