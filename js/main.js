import { VOCAB_PACKS, WEAPONS } from './vocabData.js';
import { sfx } from './audio.js';
import { BunkerScene3D } from './scene3d.js';
import { BunkerWordGame } from './game.js';

const TUTORIAL_STEPS = [
  {
    title: 'อ่านโจทย์ศัพท์อังกฤษบนหัวซอมบี้',
    desc: 'ซอมบี้จะเดินออกมาจากป่าพร้อมคำศัพท์ภาษาอังกฤษ กดปุ่ม "ฟังเสียง" ด้านบนหรือปุ่ม Space เพื่อฟังสำเนียงอ่านได้ทันที'
  },
  {
    title: 'เล็งยิงป้ายตัวเลือก A / B / C ที่แปลถูก',
    desc: 'หันเป้าเล็งไปที่แผ่นป้ายคำแปลภาษาไทยที่ถูกต้องบนตัวซอมบี้แล้วกดยิง! (ยิงถูกได้คอมโบและเหรียญ / ยิงผิดซอมบี้จะคลั่งวิ่งเร็วขึ้น)'
  },
  {
    title: 'เกราะแตกแล้วเล็งยิงหัว (Headshot x2.5!)',
    desc: 'ซอมบี้ตัวใหญ่หรือบอสที่เลือดยังเหลือ เมื่อป้ายคำศัพท์แตกแล้วหัวจะมีวงแหวนสีแดง เล็งยิงซ้ำที่หัวเพื่อทำดาเมจคูณ 2.5!'
  },
  {
    title: 'คลังแสง ปืนสไนเปอร์ และบอสทุก 5 เวฟ',
    desc: 'นำเหรียญไปเปิด "คลังแสง" เพื่อซื้อลูกซอง ไรเฟิล สไนเปอร์ ระเบิด EMP และเตรียมขัดจังหวะท่าไม้ตายบอสใหญ่ทุกๆ 5 เวฟ!'
  }
];

const $ = (id) => document.getElementById(id);

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

async function requestLandscapeFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
      return;
    }
  } catch {}
  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch {}
}

// === INITIALIZE ENGINE & GAME ===
const stageEl = $('game-stage');
const scene3d = new BunkerScene3D(stageEl);

let selectedPackId = 'basic';
let selectedArmoryWeaponId = 'pistol';
let vocabModalPack = 'basic';
let vocabModalPage = 0;
let vocabRevealAll = false;
let tutorialIdx = 0;
let tutorialSeen = false;
let activeModalType = null;

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

const uiHooks = {
  onHudUpdate: () => renderHud(),
  onFrameHudSync: () => syncFrameHud(),
  onWeaponChanged: () => syncScopeAndReticle(),
  onGameOver: () => openGameOverModal(),
  toast: (msg) => showToast(msg),
  showWaveBanner: (main, sub, isBoss) => showWaveBanner(main, sub, isBoss),
  flashHitmarker: (isCrit) => flashHitmarker(isCrit),
  flashBunkerDamage: () => flashDamageVignette(),
  spawnFloatText: (worldPos, text, color) => spawnFloatText(worldPos, text, color)
};

const game = new BunkerWordGame(scene3d, uiHooks);
selectedPackId = game.packId;

// === PRELOAD ALL KENNEY 3D MODELS ===
scene3d.preloadAll((ratio) => {
  const pct = Math.round(ratio * 100);
  $('load-bar-fill').style.width = `${pct}%`;
  $('load-pct-txt').textContent = `${pct}%`;
}).then(() => {
  $('loading-overlay').classList.add('hidden');
  renderPackCards();
  updateTitleVocabCount();
  refreshIcons();
});

// === TITLE SCREEN SETUP ===
function renderPackCards() {
  const wrap = $('pack-choices');
  wrap.innerHTML = '';
  Object.values(VOCAB_PACKS).forEach((pack) => {
    const btn = document.createElement('button');
    btn.className = `pack-card ${pack.id === selectedPackId ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="pack-card-top">
        <span class="pack-card-name">${pack.name}</span>
        <span class="pack-badge">${pack.badge}</span>
      </div>
      <div class="pack-card-desc">${pack.desc}</div>
    `;
    btn.addEventListener('click', () => {
      selectedPackId = pack.id;
      renderPackCards();
    });
    wrap.appendChild(btn);
  });
}

function updateTitleVocabCount() {
  $('title-vocab-count').textContent = game.learnedWords.size;
}

$('btn-lock-landscape').addEventListener('click', () => {
  requestLandscapeFullscreen();
  $('rotate-overlay').classList.add('dismissed');
});
$('btn-dismiss-rotate').addEventListener('click', () => {
  $('rotate-overlay').classList.add('dismissed');
});

$('btn-title-full').addEventListener('click', requestLandscapeFullscreen);
$('btn-game-full').addEventListener('click', requestLandscapeFullscreen);

$('btn-title-sound').addEventListener('click', () => {
  const muted = sfx.toggleMute();
  $('btn-title-sound').innerHTML = `<i data-lucide="${muted ? 'volume-x' : 'volume-2'}"></i>`;
  refreshIcons();
  showToast(muted ? 'ปิดเสียงเกมแล้ว' : 'เปิดเสียงเกมแล้ว');
});

$('btn-title-voice').addEventListener('click', () => {
  const on = sfx.toggleVoice();
  $('btn-title-voice').style.opacity = on ? '1' : '0.45';
  showToast(on ? 'เปิดเสียงอ่านภาษาอังกฤษ (TTS)' : 'ปิดเสียงอ่านภาษาอังกฤษ');
});

$('btn-start-game').addEventListener('click', () => {
  startGameplay();
});

$('btn-open-vocab').addEventListener('click', () => {
  openVocabModal(selectedPackId);
});

$('btn-open-howto').addEventListener('click', () => {
  openHowToModal();
});

function startGameplay() {
  $('title-screen').classList.add('hidden');
  $('game-hud').classList.remove('hidden');
  $('fps-footer').classList.remove('hidden');
  $('fps-reticle').classList.remove('hidden');

  if (!isTouchDevice) {
    $('pointer-hint').classList.remove('hidden');
  }

  closeModal();
  game.startNewGame(selectedPackId);
  renderWeaponSlots();
  renderHud();

  if (!tutorialSeen) {
    tutorialIdx = 0;
    showTutorialStep();
  }
}

// === HUD & RETICLE UPDATES ===
function renderWeaponSlots() {
  const wrap = $('weapon-slots');
  wrap.innerHTML = '';
  WEAPONS.forEach((w) => {
    const owned = game.ownedWeapons.has(w.id);
    const active = game.currentWeaponId === w.id;
    const btn = document.createElement('button');
    btn.className = `w-slot ${active ? 'active' : ''} ${owned ? '' : 'locked'}`;
    btn.innerHTML = `<span class="slot-num">[${w.slot}]</span> <span class="w-name">${w.name}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.selectWeapon(w.id);
    });
    wrap.appendChild(btn);
  });
}

function renderHud() {
  const hpPct = Math.max(0, Math.round((game.hp / game.maxHp) * 100));
  $('hud-hp-bar').style.width = `${hpPct}%`;
  $('hud-hp-text').textContent = `${game.hp}/${game.maxHp}`;
  $('hud-coins').textContent = game.coins;
  $('hud-combo').textContent = `x${game.combo}`;
  $('hud-wave').textContent = game.wave;

  const remain = game.waveQueue.length + game.zombies.length;
  $('hud-remain').textContent = `${remain} ตัว`;

  const stats = game.getWeaponStats();
  $('hud-ammo').textContent = game.ammoMap[game.currentWeaponId];
  $('hud-ammo-max').textContent = stats.magSize;
  $('hud-grenades').textContent = game.grenades;

  if (game.focusedWord) {
    $('focus-word-bar').classList.remove('hidden');
    $('focus-en-word').textContent = game.focusedWord.en.toUpperCase();
    $('focus-pos').textContent = game.focusedWord.pos;
  } else {
    $('focus-word-bar').classList.add('hidden');
  }

  renderWeaponSlots();
}

function syncFrameHud() {
  // Reload indicator pill
  if (game.reloadTimer > 0) {
    $('reload-ring').classList.remove('hidden');
    $('reload-ring').textContent = `กำลังรีโหลด... ${game.reloadTimer.toFixed(1)}s`;
  } else {
    $('reload-ring').classList.add('hidden');
  }

  // Dynamic crosshair target feedback
  const ch = $('crosshair');
  const hov = scene3d.hoveredMesh;
  ch.classList.remove('on-plate', 'on-head');
  if (hov && hov.userData) {
    if (hov.userData.hitType === 'plate') ch.classList.add('on-plate');
    else if (hov.userData.hitType === 'head') ch.classList.add('on-head');
  }

  // Boss Top HP & Special Attack Cast Bar
  const boss = game.zombies.find((z) => z.isBoss && !z.dying);
  if (boss) {
    $('boss-hud').classList.remove('hidden');
    $('boss-name-txt').textContent = boss.name;
    $('boss-hp-txt').textContent = `${boss.hp} / ${boss.maxHp}`;
    $('boss-hp-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    if (boss.bossCasting) {
      $('boss-cast-wrap').classList.remove('hidden');
      const pct = Math.min(100, (boss.bossCastElapsed / boss.bossCastDuration) * 100);
      $('boss-cast-fill').style.width = `${pct}%`;
    } else {
      $('boss-cast-wrap').classList.add('hidden');
    }
  } else {
    $('boss-hud').classList.add('hidden');
  }
}

function syncScopeAndReticle() {
  const stats = game.getWeaponStats();
  const showSniper = scene3d.isAds && stats.sniperScope;
  $('sniper-overlay').classList.toggle('hidden', !showSniper);
  $('btn-act-ads').classList.toggle('active', scene3d.isAds);
  renderWeaponSlots();
}

function flashHitmarker(isCrit = false) {
  const hm = $('hitmarker');
  hm.classList.toggle('crit', !!isCrit);
  hm.classList.add('show');
  clearTimeout(hm._t);
  hm._t = setTimeout(() => hm.classList.remove('show'), 110);
}

function flashDamageVignette() {
  const v = $('damage-vignette');
  v.style.opacity = '1';
  clearTimeout(v._t);
  v._t = setTimeout(() => {
    v.style.opacity = '0';
  }, 240);
}

function spawnFloatText(worldPos, text, color = '#ffffff') {
  const pt = scene3d.projectToScreen(worldPos);
  if (!pt) return;
  const el = document.createElement('div');
  el.className = 'float-pop';
  el.style.left = `${pt.x}px`;
  el.style.top = `${pt.y}px`;
  el.style.color = color;
  el.style.borderColor = color;
  el.textContent = text;
  $('world-overlay').appendChild(el);
  setTimeout(() => el.remove(), 1050);
}

function showWaveBanner(main, sub, isBoss = false) {
  const b = $('wave-banner');
  b.classList.toggle('boss', !!isBoss);
  $('wave-banner-main').textContent = main;
  $('wave-banner-sub').textContent = sub;
  b.classList.remove('hidden');
  clearTimeout(b._t);
  b._t = setTimeout(() => b.classList.add('hidden'), 2400);
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  $('toast-container').appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

// === TUTORIAL COACH ===
function showTutorialStep() {
  const step = TUTORIAL_STEPS[tutorialIdx];
  if (!step) {
    $('tutorial-box').classList.add('hidden');
    tutorialSeen = true;
    return;
  }
  $('tutorial-box').classList.remove('hidden');
  $('tut-step-txt').textContent = `ฝึกสอน ${tutorialIdx + 1}/${TUTORIAL_STEPS.length}`;
  $('tut-title').textContent = step.title;
  $('tut-desc').textContent = step.desc;
  $('btn-tut-next').innerHTML =
    tutorialIdx === TUTORIAL_STEPS.length - 1
      ? 'เริ่มลุยเลย! <i data-lucide="check" class="ic-xs"></i>'
      : 'ถัดไป <i data-lucide="arrow-right" class="ic-xs"></i>';
  refreshIcons();
}

$('btn-tut-next').addEventListener('click', () => {
  tutorialIdx++;
  showTutorialStep();
});
$('btn-tut-skip').addEventListener('click', () => {
  tutorialSeen = true;
  $('tutorial-box').classList.add('hidden');
});

// === HUD ACTION BUTTONS ===
$('btn-speak-focus').addEventListener('click', () => game.speakFocusedWord());
$('btn-open-shop').addEventListener('click', () => openArmoryModal());
$('btn-game-vocab').addEventListener('click', () => openVocabModal(game.packId));
$('btn-game-pause').addEventListener('click', () => openPauseModal());
$('btn-game-home').addEventListener('click', () => {
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch {}
  }
  game.stopToHome();
  closeModal();
  $('game-hud').classList.add('hidden');
  $('fps-footer').classList.add('hidden');
  $('fps-reticle').classList.add('hidden');
  $('pointer-hint').classList.add('hidden');
  $('tutorial-box').classList.add('hidden');
  $('sniper-overlay').classList.add('hidden');
  $('title-screen').classList.remove('hidden');
  updateTitleVocabCount();
});

// Bottom Action Cluster (Touch + Mouse hold support)
const fireBtn = $('btn-act-fire');
fireBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  game.isTriggerHeld = true;
  game.shootAtNdc(0, 0, false);
});
window.addEventListener('pointerup', () => {
  game.isTriggerHeld = false;
});

$('btn-act-ads').addEventListener('click', (e) => {
  e.stopPropagation();
  if (game.reloadTimer > 0) return;
  scene3d.setAds(!scene3d.isAds);
  syncScopeAndReticle();
});

$('btn-act-reload').addEventListener('click', (e) => {
  e.stopPropagation();
  game.startReload();
});

$('btn-act-grenade').addEventListener('click', (e) => {
  e.stopPropagation();
  game.throwEmpGrenade();
});

// === DESKTOP POINTER LOCK + TOUCH / DRAG / TAP-PLATE HYBRID AIMING ===
const keysDown = new Set();

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === stageEl;
  if (!isTouchDevice && game.running && !game.paused) {
    $('pointer-hint').classList.toggle('hidden', locked);
  }
});

// Mouse move in Pointer Lock
document.addEventListener('mousemove', (e) => {
  if (!game.running || game.paused) return;
  if (document.pointerLockElement === stageEl) {
    const sens = scene3d.isAds ? 0.0011 : 0.0021;
    scene3d.rotateAim(-e.movementX * sens, -e.movementY * sens);
  }
});

// Stage Pointer / Touch Aim & Shoot
let activeAimPointerId = null;
let dragStartX = 0;
let dragStartY = 0;
let lastAimX = 0;
let lastAimY = 0;
let pointerMovedDist = 0;
let pointerDownTime = 0;

stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

stageEl.addEventListener('mousedown', (e) => {
  if (!game.running || game.paused) return;
  if (e.button === 2) {
    // Right-click toggles ADS / Sniper Scope
    if (game.reloadTimer <= 0) {
      scene3d.setAds(!scene3d.isAds);
      syncScopeAndReticle();
    }
    return;
  }
  if (document.pointerLockElement === stageEl && e.button === 0) {
    game.isTriggerHeld = true;
    game.shootAtNdc(0, 0, false);
  }
});

stageEl.addEventListener('pointerdown', (e) => {
  if (!game.running || game.paused) return;
  if (document.pointerLockElement === stageEl) return;
  if (e.button === 2) return;

  // On desktop mouse click when not pointer-locked: lock pointer (and also fire if clicked directly on a 3D plate!)
  if (e.pointerType === 'mouse' && stageEl.requestPointerLock) {
    const ndcX = (e.clientX / window.innerWidth) * 2 - 1;
    const ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
    const check = scene3d.raycastFromNdc(ndcX, ndcY, 0);
    if (check.hit) {
      game.shootAtNdc(ndcX, ndcY, true);
    }
    try { stageEl.requestPointerLock(); } catch {}
    return;
  }

  // Touch / Pen / Unlocked Drag Aiming
  if (activeAimPointerId === null) {
    activeAimPointerId = e.pointerId;
    dragStartX = lastAimX = e.clientX;
    dragStartY = lastAimY = e.clientY;
    pointerMovedDist = 0;
    pointerDownTime = performance.now();
  }
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activeAimPointerId || !game.running || game.paused) return;
  const dx = e.clientX - lastAimX;
  const dy = e.clientY - lastAimY;
  lastAimX = e.clientX;
  lastAimY = e.clientY;
  pointerMovedDist += Math.hypot(dx, dy);

  const sens = scene3d.isAds ? 0.0022 : 0.0042;
  scene3d.rotateAim(-dx * sens, -dy * sens);
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId !== activeAimPointerId) return;
  const elapsed = performance.now() - pointerDownTime;
  activeAimPointerId = null;

  // Quick tap directly on a 3D A/B/C plate on touch screen -> snap gun & shoot!
  if (game.running && !game.paused && pointerMovedDist < 14 && elapsed < 240) {
    const ndcX = (e.clientX / window.innerWidth) * 2 - 1;
    const ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
    const check = scene3d.raycastFromNdc(ndcX, ndcY, 0);
    if (check.hit) {
      game.shootAtNdc(ndcX, ndcY, true);
    }
  }
});

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  keysDown.add(e.code);

  if (e.code === 'Escape' && activeModalType && activeModalType !== 'gameover') {
    closeModal();
    return;
  }
  if (!game.running) return;

  if (e.code === 'KeyB') {
    if (activeModalType === 'armory') closeModal();
    else openArmoryModal();
    return;
  }
  if (e.code === 'KeyV') {
    if (activeModalType === 'vocab') closeModal();
    else openVocabModal(game.packId);
    return;
  }
  if (e.code === 'KeyP') {
    if (activeModalType === 'pause') closeModal();
    else openPauseModal();
    return;
  }

  if (game.paused) return;

  if (e.code === 'Digit1') game.selectWeapon('pistol');
  else if (e.code === 'Digit2') game.selectWeapon('shotgun');
  else if (e.code === 'Digit3') game.selectWeapon('rifle');
  else if (e.code === 'Digit4') game.selectWeapon('sniper');
  else if (e.code === 'Digit5') game.selectWeapon('plasma');
  else if (e.code === 'KeyR') game.startReload();
  else if (e.code === 'KeyG') game.throwEmpGrenade();
  else if (e.code === 'Space') {
    e.preventDefault();
    game.speakFocusedWord();
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

// Mouse wheel weapon switch
window.addEventListener('wheel', (e) => {
  if (!game.running || game.paused) return;
  const ownedList = WEAPONS.filter((w) => game.ownedWeapons.has(w.id));
  if (ownedList.length <= 1) return;
  const idx = ownedList.findIndex((w) => w.id === game.currentWeaponId);
  const next = (idx + (e.deltaY > 0 ? 1 : -1) + ownedList.length) % ownedList.length;
  game.selectWeapon(ownedList[next].id);
});

// === WIDE NO-SCROLL MODALS ===
function openModalShell(type, title, subtitle = '', allowClose = true) {
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch {}
  }
  activeModalType = type;
  if (game.running) game.setPaused(true);
  $('modal-title').textContent = title;
  $('modal-subtitle').textContent = subtitle;
  $('modal-close').classList.toggle('hidden', !allowClose);
  $('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  activeModalType = null;
  $('modal-backdrop').classList.add('hidden');
  if (game.running && game.hp > 0) {
    game.setPaused(false);
  }
  updateTitleVocabCount();
}

$('modal-close').addEventListener('click', closeModal);

// 1. ARMORY & UPGRADE SHOP MODAL (2-Column No-Scroll Layout)
function openArmoryModal() {
  selectedArmoryWeaponId = game.currentWeaponId;
  renderArmoryModal();
}

function renderArmoryModal() {
  openModalShell('armory', 'คลังแสงและอัปเกรดบังเกอร์', `เหรียญที่มี: ${game.coins} เหรียญ`);
  const stats = game.getWeaponStats(selectedArmoryWeaponId);
  const owned = game.ownedWeapons.has(selectedArmoryWeaponId);
  const equipped = game.currentWeaponId === selectedArmoryWeaponId;

  const dmgCost = 110 + stats.dmgLv * 85;
  const magCost = 110 + stats.magLv * 85;
  const armorCost = 150 * game.bunkerArmorLv;

  $('modal-body').innerHTML = `
    <div class="armory-layout">
      <div class="armory-list">
        ${WEAPONS.map((w) => {
          const isOwned = game.ownedWeapons.has(w.id);
          const isEq = game.currentWeaponId === w.id;
          return `
            <button class="armory-tab ${w.id === selectedArmoryWeaponId ? 'selected' : ''}" data-wid="${w.id}">
              <div>
                <div class="armory-tab-name">[${w.slot}] ${w.name}</div>
                <div class="armory-tab-sub">${w.enName}</div>
              </div>
              <span class="status-chip ${isOwned ? '' : 'cost'}">
                ${isEq ? 'ถืออยู่' : isOwned ? 'มีแล้ว' : `${w.cost} เหรียญ`}
              </span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="armory-detail">
        <div class="detail-head">
          <div>
            <h4>${stats.name} <span class="pos-tag">${stats.auto ? 'ยิงรัวอัตโนมัติ' : stats.sniperScope ? 'ลำกล้องซูมไกล' : 'กึ่งอัตโนมัติ'}</span></h4>
            <p>${stats.desc}</p>
          </div>
          <div>
            ${
              equipped
                ? `<button class="btn sm" disabled>กำลังใช้งาน</button>`
                : owned
                ? `<button class="btn primary sm" id="arm-btn-equip">ติดตั้งปืนนี้</button>`
                : `<button class="btn success sm" id="arm-btn-buy" ${game.coins < stats.cost ? 'disabled' : ''}>ซื้อปืน (${stats.cost} เหรียญ)</button>`
            }
          </div>
        </div>

        <div class="stat-pills">
          <div class="stat-box"><span>พลังทำลายต่อครั้ง</span><b>${stats.dmg}${stats.pellets > 1 ? ` (${stats.pellets} เม็ด)` : ''}</b></div>
          <div class="stat-box"><span>ความจุแม็กกาซีน</span><b>${stats.magSize} นัด</b></div>
          <div class="stat-box"><span>เวลาบรรจุกระสุน</span><b>${stats.reloadTime} วินาที</b></div>
        </div>

        <div class="upgrade-row">
          <div class="upg-card">
            <div class="upg-info">
              <b>อัปเกรดลำกล้องปืน (Lv.${stats.dmgLv}/5)</b>
              <span>พลังโจมตี +26% ต่อระดับ</span>
            </div>
            <button class="btn primary sm" id="arm-upg-dmg" ${!owned || stats.dmgLv >= 5 || game.coins < dmgCost ? 'disabled' : ''}>
              ${stats.dmgLv >= 5 ? 'เต็ม MAX' : `${dmgCost} เหรียญ`}
            </button>
          </div>
          <div class="upg-card">
            <div class="upg-info">
              <b>อัปเกรดแม็กกาซีนไว (Lv.${stats.magLv}/5)</b>
              <span>กระสุน +25% & รีโหลดไวขึ้น</span>
            </div>
            <button class="btn primary sm" id="arm-upg-mag" ${!owned || stats.magLv >= 5 || game.coins < magCost ? 'disabled' : ''}>
              ${stats.magLv >= 5 ? 'เต็ม MAX' : `${magCost} เหรียญ`}
            </button>
          </div>
        </div>

        <div class="supply-strip">
          <button class="supply-btn" id="sup-grenade" ${game.coins < 85 ? 'disabled' : ''}>
            <span>ระเบิด EMP +1 (มี ${game.grenades})</span>
            <span class="gold">85 เหรียญ</span>
          </button>
          <button class="supply-btn" id="sup-repair" ${game.hp >= game.maxHp || game.coins < 75 ? 'disabled' : ''}>
            <span>ซ่อมบังเกอร์ +45 HP</span>
            <span class="gold">75 เหรียญ</span>
          </button>
          <button class="supply-btn" id="sup-armor" ${game.bunkerArmorLv >= 5 || game.coins < armorCost ? 'disabled' : ''}>
            <span>เสริมเหล็ก Lv.${game.bunkerArmorLv}/5 (+30 HP)</span>
            <span class="gold">${game.bunkerArmorLv >= 5 ? 'MAX' : `${armorCost} เหรียญ`}</span>
          </button>
        </div>
      </div>
    </div>
    <div class="armory-footer">
      <button class="btn primary" id="arm-resume">กลับเข้าสู่สนามรบ</button>
    </div>
  `;

  $('modal-body').querySelectorAll('.armory-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      selectedArmoryWeaponId = tab.dataset.wid;
      renderArmoryModal();
    });
  });

  const btnBuy = $('arm-btn-buy');
  if (btnBuy) {
    btnBuy.addEventListener('click', () => {
      game.buyOrEquipWeapon(selectedArmoryWeaponId);
      renderArmoryModal();
    });
  }
  const btnEquip = $('arm-btn-equip');
  if (btnEquip) {
    btnEquip.addEventListener('click', () => {
      game.selectWeapon(selectedArmoryWeaponId);
      renderArmoryModal();
    });
  }

  $('arm-upg-dmg').addEventListener('click', () => {
    if (game.upgradeWeaponStat(selectedArmoryWeaponId, 'dmg')) renderArmoryModal();
  });
  $('arm-upg-mag').addEventListener('click', () => {
    if (game.upgradeWeaponStat(selectedArmoryWeaponId, 'mag')) renderArmoryModal();
  });
  $('sup-grenade').addEventListener('click', () => {
    if (game.buySupply('grenade')) renderArmoryModal();
  });
  $('sup-repair').addEventListener('click', () => {
    if (game.buySupply('repair')) renderArmoryModal();
  });
  $('sup-armor').addEventListener('click', () => {
    if (game.buySupply('armor')) renderArmoryModal();
  });
  $('arm-resume').addEventListener('click', closeModal);
  refreshIcons();
}

// 2. VOCABULARY NOTEBOOK MODAL (Paged 3x3 Grid — Zero Vertical Scrolling!)
function openVocabModal(packId = 'basic') {
  vocabModalPack = VOCAB_PACKS[packId] ? packId : 'basic';
  vocabModalPage = 0;
  renderVocabModal();
}

function renderVocabModal() {
  const pack = VOCAB_PACKS[vocabModalPack];
  const unlockedInPack = pack.words.filter((w) => game.learnedWords.has(w.en)).length;
  openModalShell(
    'vocab',
    'สมุดสะสมคำศัพท์ภาษาอังกฤษ',
    `หมวด${pack.name}: สะสมแล้ว ${unlockedInPack} / ${pack.words.length} คำ`
  );

  const perPage = 9;
  const totalPages = Math.ceil(pack.words.length / perPage);
  vocabModalPage = Math.max(0, Math.min(totalPages - 1, vocabModalPage));
  const slice = pack.words.slice(vocabModalPage * perPage, (vocabModalPage + 1) * perPage);

  $('modal-body').innerHTML = `
    <div class="vocab-toolbar">
      <div class="vocab-tabs">
        ${Object.values(VOCAB_PACKS)
          .map(
            (p) =>
              `<button class="v-tab ${p.id === vocabModalPack ? 'active' : ''}" data-pid="${p.id}">${p.name}</button>`
          )
          .join('')}
      </div>
      <button class="btn ghost sm" id="btn-toggle-reveal">
        ${vocabRevealAll ? 'แสดงเฉพาะคำที่ยิงผ่านแล้ว' : 'เปิดดูคำแปลทั้งหมดเพื่อทบทวน'}
      </button>
    </div>

    <div class="vocab-grid">
      ${slice
        .map((w) => {
          const unlocked = game.learnedWords.has(w.en);
          const showMeaning = unlocked || vocabRevealAll;
          return `
            <div class="vocab-item ${unlocked ? 'unlocked' : ''}">
              <div>
                <div class="vocab-en">${w.en} <span class="pos-tag">${w.pos}</span></div>
                <div class="vocab-th">${showMeaning ? w.th : '??? (ยิงป้ายคำศัพท์นี้เพื่อปลดล็อก)'}</div>
              </div>
              <button class="btn-icon vocab-speak" data-word="${w.en}" title="ฟังเสียงอ่าน">
                <i data-lucide="volume-2"></i>
              </button>
            </div>
          `;
        })
        .join('')}
    </div>

    <div class="vocab-pager">
      <button class="btn sm" id="v-prev" ${vocabModalPage === 0 ? 'disabled' : ''}>ก่อนหน้า</button>
      <span>หน้า ${vocabModalPage + 1} / ${totalPages} (กดไอคอนลำโพงเพื่อฝึกฟังเสียงอ่าน)</span>
      <button class="btn sm" id="v-next" ${vocabModalPage >= totalPages - 1 ? 'disabled' : ''}>ถัดไป</button>
    </div>
  `;

  $('modal-body').querySelectorAll('.v-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      vocabModalPack = btn.dataset.pid;
      vocabModalPage = 0;
      renderVocabModal();
    });
  });

  $('modal-body').querySelectorAll('.vocab-speak').forEach((btn) => {
    btn.addEventListener('click', () => sfx.speakWord(btn.dataset.word));
  });

  $('btn-toggle-reveal').addEventListener('click', () => {
    vocabRevealAll = !vocabRevealAll;
    renderVocabModal();
  });
  $('v-prev').addEventListener('click', () => {
    vocabModalPage--;
    renderVocabModal();
  });
  $('v-next').addEventListener('click', () => {
    vocabModalPage++;
    renderVocabModal();
  });

  refreshIcons();
}

// 3. HOW-TO-PLAY & PAUSE MODALS
function openHowToModal() {
  openModalShell('howto', 'วิธีเล่น BUNKER WORD OPS 3D', 'คู่มือพลปืนป้องกันค่ายทหาร');
  $('modal-body').innerHTML = `
    <div class="upgrade-row" style="margin-bottom:10px">
      <div class="upg-card">
        <div class="upg-info">
          <b>1. เล็งยิงแผ่นป้าย A / B / C ที่แปลถูก</b>
          <span>ดูคำศัพท์อังกฤษด้านบนซอมบี้ แล้วยิงป้ายคำแปลไทยที่ตรงกันเพื่อทำดาเมจและทำลายเกราะ</span>
        </div>
      </div>
      <div class="upg-card">
        <div class="upg-info">
          <b>2. ยิงซ้ำที่หัวซอมบี้ (Headshot x2.5)</b>
          <span>เมื่อป้ายแตกแล้ว ซอมบี้ที่ยังไม่ตายจะเปิดจุดอ่อนสีแดงที่หัว ยิงซ้ำเพื่อทำดาเมจรุนแรง 2.5 เท่า!</span>
        </div>
      </div>
      <div class="upg-card">
        <div class="upg-info">
          <b>3. การควบคุมบนคอมพิวเตอร์ (PC)</b>
          <span>คลิกฉากเพื่อล็อกเมาส์หันปืน · คลิกซ้ายยิง · คลิกขวาซูม · R รีโหลด · G ระเบิด · 1–5 สลับปืน · Space ฟังเสียง</span>
        </div>
      </div>
      <div class="upg-card">
        <div class="upg-info">
          <b>4. การควบคุมบนมือถือแนวนอน</b>
          <span>ลากหน้าจอเพื่อหันกล้องเล็ง แล้วกดปุ่ม "ยิง!" ขวาล่าง (หรือแตะที่แผ่นป้าย A/B/C บนตัวซอมบี้โดยตรงก็ได้!)</span>
        </div>
      </div>
    </div>
    <div class="armory-footer">
      <button class="btn primary" id="howto-close-btn">เข้าใจแล้ว พร้อมลุย!</button>
    </div>
  `;
  $('howto-close-btn').addEventListener('click', closeModal);
}

function openPauseModal() {
  openModalShell('pause', 'พักการรบชั่วคราว', `เวฟที่ ${game.wave} · เหรียญ ${game.coins}`);
  $('modal-body').innerHTML = `
    <div class="stat-pills" style="margin-bottom:12px">
      <div class="stat-box"><span>ซอมบี้ที่กำจัดแล้ว</span><b>${game.kills} ตัว</b></div>
      <div class="stat-box"><span>ตอบศัพท์ถูกในรอบนี้</span><b>${game.wordsSolvedThisRun} คำ</b></div>
      <div class="stat-box"><span>คอมโบสูงสุด</span><b>x${game.bestCombo}</b></div>
    </div>
    <div class="armory-footer" style="justify-content:space-between">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" id="pause-sound-btn">${sfx.muted ? 'เปิดเสียงเกม' : 'ปิดเสียงเกม'}</button>
        <button class="btn" id="pause-tut-btn">เปิดคำแนะนำสอนเล่น</button>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn primary" id="pause-resume-btn">เล่นต่อ</button>
      </div>
    </div>
  `;
  $('pause-sound-btn').addEventListener('click', () => {
    sfx.toggleMute();
    openPauseModal();
  });
  $('pause-tut-btn').addEventListener('click', () => {
    closeModal();
    tutorialSeen = false;
    tutorialIdx = 0;
    showTutorialStep();
  });
  $('pause-resume-btn').addEventListener('click', closeModal);
}

function openGameOverModal() {
  openModalShell('gameover', 'บังเกอร์ถูกตีแตก! สรุปผลการรบ', `ไปถึงเวฟที่ ${game.wave}`, false);
  $('modal-body').innerHTML = `
    <div class="stat-pills" style="margin-bottom:14px">
      <div class="stat-box"><span>เวฟที่ไปถึง</span><b>เวฟ ${game.wave}</b></div>
      <div class="stat-box"><span>กำจัดซอมบี้</span><b>${game.kills} ตัว</b></div>
      <div class="stat-box"><span>ตอบคำศัพท์ถูกต้อง</span><b>${game.wordsSolvedThisRun} คำ</b></div>
    </div>
    <div class="armory-footer">
      <button class="btn" id="go-vocab-btn">เปิดสมุดทบทวนคำศัพท์</button>
      <button class="btn primary" id="go-retry-btn">เริ่มตั้งป้อมสู้อีกครั้ง!</button>
    </div>
  `;
  $('go-vocab-btn').addEventListener('click', () => openVocabModal(game.packId));
  $('go-retry-btn').addEventListener('click', () => startGameplay());
}

// === MAIN ANIMATION LOOP ===
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Keyboard panning backup (A/D or Left/Right/Up/Down arrows)
  if (game.running && !game.paused) {
    const keySpeed = (scene3d.isAds ? 0.65 : 1.25) * dt;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) scene3d.rotateAim(keySpeed, 0);
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) scene3d.rotateAim(-keySpeed, 0);
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) scene3d.rotateAim(0, keySpeed * 0.7);
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) scene3d.rotateAim(0, -keySpeed * 0.7);
  }

  game.update(dt);
  scene3d.update(dt);
}
requestAnimationFrame(animate);
