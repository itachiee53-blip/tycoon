import { VOCAB_PACKS, WEAPONS, BASE_DEFENSES } from './vocabData.js';
import { sfx } from './audio.js';
import { BunkerScene3D } from './scene3d.js';
import { BunkerWordGame } from './game.js';

const TUTORIAL_STEPS = [
  {
    title: 'ยิงตัวและหัวซอมบี้ได้อิสระทุกตัว!',
    desc: 'ไม่มีป้าย A/B/C บังแล้ว! หันกล้องเล็งยิงตัวซอมบี้หรือเล็งหัว (Headshot แรง x2.4!) ได้ทุกตัวทันที เมื่อยิงตายจะขึ้นคำแปลและเสียงอ่านให้จำเองอัตโนมัติ'
  },
  {
    title: 'ล่า "คำศัพท์ค่าหัว x3" + ตัวช่วยมือใหม่',
    desc: 'ดูคำแปลค่าหัวด้านบน ถ้ายิงซอมบี้ตัวที่ถือคำอังกฤษตรงกันจะได้เหรียญ x3 และสายฟ้าฟาดชิ่ง! (คนไม่เก่งอังกฤษกดปุ่มประกายดาวเพื่อเปิดคำแปลไทยบนหัวซอมบี้ได้เลย)'
  },
  {
    title: 'สร้างป้อมปืน รั้วไฟฟ้า กับดัก & ซื้อปืนเทพ',
    desc: 'กดปุ่มสีเหลือง "ฐานทัพ & อาวุธ" เพื่อสร้างป้อมปืนกลอัตโนมัติ รั้วสายฟ้าช็อต ทุ่นระเบิด ทหารซุ่มยิงบนหอคอย และซื้อปืนใหม่รับมือคืนพระจันทร์สีเลือด!'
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
let shopActiveTab = 'base'; // 'base' | 'weapons'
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
$('chk-title-assist').checked = game.beginnerAssist;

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

// === TITLE SCREEN ===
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

$('chk-title-assist').addEventListener('change', (e) => {
  if (game.beginnerAssist !== e.target.checked) {
    game.toggleBeginnerAssist();
  }
});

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

$('btn-start-game').addEventListener('click', () => startGameplay());
$('btn-open-vocab').addEventListener('click', () => openVocabModal(selectedPackId));
$('btn-open-howto').addEventListener('click', () => openHowToModal());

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

function returnToHomeScreen() {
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
  $('chk-title-assist').checked = game.beginnerAssist;
  updateTitleVocabCount();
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
    btn.innerHTML = `<span>${w.slot}</span><span class="w-name">${w.name}</span>`;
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
  $('hud-wave').textContent = game.wave;

  const remain = game.waveQueue.length + game.zombies.length;
  $('hud-remain').textContent = `${remain} ตัว`;

  const stats = game.getWeaponStats();
  $('hud-ammo').textContent = game.ammoMap[game.currentWeaponId];
  $('hud-ammo-max').textContent = stats.magSize;
  $('hud-grenades').textContent = game.grenades;

  if (game.bountyWord) {
    $('bounty-bar').classList.remove('hidden');
    $('bounty-thai-txt').textContent = game.bountyWord.th;
    $('bounty-pos-txt').textContent = game.bountyWord.pos;
  } else {
    $('bounty-bar').classList.add('hidden');
  }

  $('btn-assist-toggle').classList.toggle('active', game.beginnerAssist);
  renderWeaponSlots();
}

function syncFrameHud() {
  if (game.reloadTimer > 0) {
    $('reload-ring').classList.remove('hidden');
    $('reload-ring').textContent = `กำลังรีโหลด... ${game.reloadTimer.toFixed(1)}s`;
  } else {
    $('reload-ring').classList.add('hidden');
  }

  // Kenney Crosshair dynamic color highlight on zombie head vs body
  const ch = $('crosshair-img');
  const hov = scene3d.hoveredMesh;
  ch.classList.remove('on-body', 'on-head');
  if (hov && hov.userData) {
    if (hov.userData.hitType === 'head') ch.classList.add('on-head');
    else if (hov.userData.hitType === 'body') ch.classList.add('on-body');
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
  $('crosshair-img').src =
    stats.id === 'shotgun'
      ? 'assets/ui/kenney/crosshair026.png'
      : 'assets/ui/kenney/crosshair010.png';
  renderWeaponSlots();
}

function flashHitmarker(isCrit = false) {
  const hm = $('hitmarker-img');
  hm.classList.toggle('crit', !!isCrit);
  hm.classList.add('show');
  clearTimeout(hm._t);
  hm._t = setTimeout(() => hm.classList.remove('show'), 105);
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
  $('tut-step-txt').textContent = `สอนเล่น ${tutorialIdx + 1}/${TUTORIAL_STEPS.length}`;
  $('tut-title').textContent = step.title;
  $('tut-desc').textContent = step.desc;
  $('btn-tut-next').innerHTML =
    tutorialIdx === TUTORIAL_STEPS.length - 1
      ? 'ลุยเลย! <i data-lucide="check" class="ic-xs"></i>'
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
$('btn-bounty-speak').addEventListener('click', () => game.revealBountyHintNow());
$('btn-assist-toggle').addEventListener('click', () => {
  const on = game.toggleBeginnerAssist();
  showToast(on ? 'เปิดโหมดมือใหม่: แสดงคำแปลไทยบนหัวซอมบี้' : 'ปิดคำแปลบนหัวซอมบี้ (โหมดท้าทายความจำ)');
});
$('btn-open-shop').addEventListener('click', () => openCommandCenterModal('base'));
$('btn-game-vocab').addEventListener('click', () => openVocabModal(game.packId));
$('btn-game-light').addEventListener('click', () => {
  const on = scene3d.toggleFlashlight();
  $('btn-game-light').style.opacity = on ? '1' : '0.5';
  showToast(on ? 'เปิดไฟฉายติดปืนแล้ว' : 'ปิดไฟฉายติดปืนแล้ว');
});
$('btn-game-pause').addEventListener('click', () => openPauseModal());

// Bottom Kenney Round Action Cluster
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
  game.throwFragGrenade();
});

// === DESKTOP POINTER LOCK + MOBILE MULTI-TOUCH AIM & SHOOT ===
const keysDown = new Set();

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === stageEl;
  if (!isTouchDevice && game.running && !game.paused) {
    $('pointer-hint').classList.toggle('hidden', locked);
  }
});

document.addEventListener('mousemove', (e) => {
  if (!game.running || game.paused) return;
  if (document.pointerLockElement === stageEl) {
    const sens = scene3d.isAds ? 0.0012 : 0.0024;
    scene3d.rotateAim(-e.movementX * sens, -e.movementY * sens);
  }
});

let activeAimPointerId = null;
let lastAimX = 0;
let lastAimY = 0;
let pointerMovedDist = 0;
let pointerDownTime = 0;

stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

stageEl.addEventListener('mousedown', (e) => {
  if (!game.running || game.paused) return;
  if (e.button === 2) {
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

  if (activeAimPointerId === null) {
    activeAimPointerId = e.pointerId;
    lastAimX = e.clientX;
    lastAimY = e.clientY;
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

  const sens = scene3d.isAds ? 0.0026 : 0.0048;
  scene3d.rotateAim(-dx * sens, -dy * sens);
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId !== activeAimPointerId) return;
  const elapsed = performance.now() - pointerDownTime;
  activeAimPointerId = null;

  // Quick tap directly on a zombie on touchscreen -> snap aim & fire!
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
    if (activeModalType === 'command') closeModal();
    else openCommandCenterModal('base');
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
  else if (e.code === 'KeyG') game.throwFragGrenade();
  else if (e.code === 'KeyF') {
    const on = scene3d.toggleFlashlight();
    $('btn-game-light').style.opacity = on ? '1' : '0.5';
  } else if (e.code === 'KeyH') {
    game.toggleBeginnerAssist();
  } else if (e.code === 'Space') {
    e.preventDefault();
    game.revealBountyHintNow();
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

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

// 1. DUAL-TAB COMMAND CENTER: 3D BASE DEFENSES & FPS WEAPONS
function openCommandCenterModal(defaultTab = 'base') {
  shopActiveTab = defaultTab;
  selectedArmoryWeaponId = game.currentWeaponId;
  renderCommandCenterModal();
}

function renderCommandCenterModal() {
  openModalShell('command', 'ศูนย์บัญชาการฐานทัพ & คลังอาวุธ', `เหรียญทองที่มี: ${game.coins} เหรียญ`);
  const armorCost = 140 * game.bunkerArmorLv;

  const topTabsHtml = `
    <div class="cmd-tabs">
      <button class="k-btn ${shopActiveTab === 'base' ? 'yellow' : 'grey'} sm" id="tab-cmd-base">
        <i data-lucide="shield" class="ic-xs"></i> สร้าง & อัปเกรดฐานทัพ 3D
      </button>
      <button class="k-btn ${shopActiveTab === 'weapons' ? 'blue' : 'grey'} sm" id="tab-cmd-weapons">
        <i data-lucide="crosshair" class="ic-xs"></i> ซื้อ & อัปเกรดปืน FPS (5 กระบอก)
      </button>
    </div>
  `;

  const supplyStripHtml = `
    <div class="supply-strip">
      <button class="supply-btn" id="sup-grenade" ${game.coins < 80 ? 'disabled' : ''}>
        <span>ระเบิดสังหาร +1 (มี ${game.grenades})</span>
        <span class="gold">80 เหรียญ</span>
      </button>
      <button class="supply-btn" id="sup-repair" ${game.hp >= game.maxHp || game.coins < 70 ? 'disabled' : ''}>
        <span>ซ่อมฐานทัพ +50 HP (${game.hp}/${game.maxHp})</span>
        <span class="gold">70 เหรียญ</span>
      </button>
      <button class="supply-btn" id="sup-armor" ${game.bunkerArmorLv >= 5 || game.coins < armorCost ? 'disabled' : ''}>
        <span>เสริมเกราะฐาน Lv.${game.bunkerArmorLv}/5 (+35 Max HP)</span>
        <span class="gold">${game.bunkerArmorLv >= 5 ? 'MAX' : `${armorCost} เหรียญ`}</span>
      </button>
    </div>
    <div class="armory-footer">
      <button class="k-btn green sm" id="cmd-resume">กลับไปลุยต่อ!</button>
    </div>
  `;

  if (shopActiveTab === 'base') {
    $('modal-body').innerHTML = `
      ${topTabsHtml}
      <div class="base-grid">
        ${BASE_DEFENSES.map((def) => {
          const lv = game.baseLevels[def.id] || 0;
          const cost = game.getDefenseUpgradeCost(def.id);
          const pips = Array.from({ length: def.maxLv }, (_, i) => `<span class="lv-pip ${i < lv ? 'on' : ''}"></span>`).join('');
          return `
            <div class="def-card">
              <div class="def-info">
                <h4>
                  <i data-lucide="${def.icon}" class="ic-xs cyan"></i>
                  ${def.name}
                  <span class="lv-pips">${pips}</span>
                </h4>
                <p>${def.desc}</p>
              </div>
              <button class="k-btn green sm btn-upg-def" data-did="${def.id}" ${lv >= def.maxLv || game.coins < cost ? 'disabled' : ''}>
                ${lv >= def.maxLv ? 'เต็ม MAX' : lv === 0 ? `สร้าง (${cost})` : `อัป Lv.${lv + 1} (${cost})`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
      ${supplyStripHtml}
    `;

    $('modal-body').querySelectorAll('.btn-upg-def').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (game.upgradeBaseDefense(btn.dataset.did)) {
          renderCommandCenterModal();
        }
      });
    });
  } else {
    const stats = game.getWeaponStats(selectedArmoryWeaponId);
    const owned = game.ownedWeapons.has(selectedArmoryWeaponId);
    const equipped = game.currentWeaponId === selectedArmoryWeaponId;
    const dmgCost = 100 + stats.dmgLv * 80;
    const magCost = 100 + stats.magLv * 80;

    $('modal-body').innerHTML = `
      ${topTabsHtml}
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
              <h4>${stats.name} <span class="pos-tag">${stats.auto ? 'กดค้างยิงรัว' : stats.sniperScope ? 'ลำกล้องซูมไกล' : 'แม่นยำสูง'}</span></h4>
              <p>${stats.desc}</p>
            </div>
            <div>
              ${
                equipped
                  ? `<button class="k-btn grey sm" disabled>ถือใช้งานอยู่</button>`
                  : owned
                  ? `<button class="k-btn blue sm" id="arm-btn-equip">เลือกถือปืนนี้</button>`
                  : `<button class="k-btn green sm" id="arm-btn-buy" ${game.coins < stats.cost ? 'disabled' : ''}>ซื้อ (${stats.cost} เหรียญ)</button>`
              }
            </div>
          </div>

          <div class="stat-pills">
            <div class="stat-box"><span>พลังยิงต่อเม็ด</span><b>${stats.dmg}${stats.pellets > 1 ? ` x${stats.pellets}` : ''}</b></div>
            <div class="stat-box"><span>ยิงหัว (Headshot)</span><b>${Math.round(stats.dmg * 2.4)} ดาเมจ</b></div>
            <div class="stat-box"><span>แม็กกาซีน / รีโหลด</span><b>${stats.magSize} นัด / ${stats.reloadTime}s</b></div>
          </div>

          <div class="upgrade-row">
            <div class="upg-card">
              <div class="upg-info">
                <b>อัปเกรดกระสุนแรง (Lv.${stats.dmgLv}/5)</b>
                <span>พลังโจมตี +25% ต่อระดับ</span>
              </div>
              <button class="k-btn blue sm" id="arm-upg-dmg" ${!owned || stats.dmgLv >= 5 || game.coins < dmgCost ? 'disabled' : ''}>
                ${stats.dmgLv >= 5 ? 'MAX' : `${dmgCost} เหรียญ`}
              </button>
            </div>
            <div class="upg-card">
              <div class="upg-info">
                <b>อัปเกรดแม็กกาซีนไว (Lv.${stats.magLv}/5)</b>
                <span>กระสุน +25% & รีโหลดไวขึ้น</span>
              </div>
              <button class="k-btn blue sm" id="arm-upg-mag" ${!owned || stats.magLv >= 5 || game.coins < magCost ? 'disabled' : ''}>
                ${stats.magLv >= 5 ? 'MAX' : `${magCost} เหรียญ`}
              </button>
            </div>
          </div>
        </div>
      </div>
      ${supplyStripHtml}
    `;

    $('modal-body').querySelectorAll('.armory-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        selectedArmoryWeaponId = tab.dataset.wid;
        renderCommandCenterModal();
      });
    });

    const btnBuy = $('arm-btn-buy');
    if (btnBuy) {
      btnBuy.addEventListener('click', () => {
        game.buyOrEquipWeapon(selectedArmoryWeaponId);
        renderCommandCenterModal();
      });
    }
    const btnEquip = $('arm-btn-equip');
    if (btnEquip) {
      btnEquip.addEventListener('click', () => {
        game.selectWeapon(selectedArmoryWeaponId);
        renderCommandCenterModal();
      });
    }
    $('arm-upg-dmg').addEventListener('click', () => {
      if (game.upgradeWeaponStat(selectedArmoryWeaponId, 'dmg')) renderCommandCenterModal();
    });
    $('arm-upg-mag').addEventListener('click', () => {
      if (game.upgradeWeaponStat(selectedArmoryWeaponId, 'mag')) renderCommandCenterModal();
    });
  }

  $('tab-cmd-base').addEventListener('click', () => {
    shopActiveTab = 'base';
    renderCommandCenterModal();
  });
  $('tab-cmd-weapons').addEventListener('click', () => {
    shopActiveTab = 'weapons';
    renderCommandCenterModal();
  });

  $('sup-grenade').addEventListener('click', () => {
    if (game.buySupply('grenade')) renderCommandCenterModal();
  });
  $('sup-repair').addEventListener('click', () => {
    if (game.buySupply('repair')) renderCommandCenterModal();
  });
  $('sup-armor').addEventListener('click', () => {
    if (game.buySupply('armor')) renderCommandCenterModal();
  });
  $('cmd-resume').addEventListener('click', closeModal);

  refreshIcons();
}

// 2. VOCABULARY NOTEBOOK MODAL (Paged 3x3 Grid)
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
      <button class="k-btn grey sm" id="btn-toggle-reveal">
        ${vocabRevealAll ? 'ซ่อนคำที่ยังไม่เจอ' : 'เปิดดูคำแปลทั้งหมด'}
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
                <div class="vocab-th">${showMeaning ? w.th : '??? (กำจัดซอมบี้คำนี้เพื่อปลดล็อก)'}</div>
              </div>
              <button class="k-sq blue vocab-speak" data-word="${w.en}" title="ฟังเสียงอ่าน">
                <i data-lucide="volume-2"></i>
              </button>
            </div>
          `;
        })
        .join('')}
    </div>

    <div class="vocab-pager">
      <button class="k-btn grey sm" id="v-prev" ${vocabModalPage === 0 ? 'disabled' : ''}>ก่อนหน้า</button>
      <span>หน้า ${vocabModalPage + 1} / ${totalPages}</span>
      <button class="k-btn grey sm" id="v-next" ${vocabModalPage >= totalPages - 1 ? 'disabled' : ''}>ถัดไป</button>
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

// 3. HOW-TO-PLAY, PAUSE & GAME OVER MODALS
function openHowToModal() {
  openModalShell('howto', 'วิธีเล่น BUNKER WORD OPS 3D', 'คนไม่เก่งอังกฤษก็เล่นมันส์และเก่งศัพท์ขึ้นทุกเวฟ!');
  $('modal-body').innerHTML = `
    <div class="base-grid" style="margin-bottom:10px">
      <div class="def-card">
        <div class="def-info">
          <h4>1. ยิงตัวและหัวซอมบี้ได้เลย 100%</h4>
          <p>ซอมบี้ทุกตัวยิงเข้าทันที (เล็งหัว Headshot แรง x2.4!) ตอนซอมบี้ตายจะบอกคำแปลพร้อมเสียงอ่านให้จำง่ายๆ</p>
        </div>
      </div>
      <div class="def-card">
        <div class="def-info">
          <h4>2. ล่า "คำค่าหัว x3" + โหมดมือใหม่</h4>
          <p>ยิงซอมบี้ตัวที่ตรงคำแปลค่าหัวด้านบน รับเหรียญ x3 + สายฟ้าชิ่ง! มือใหม่เปิด "ตัวช่วยแปล" เพื่อดูคำแปลบนหัวซอมบี้ได้ตลอด</p>
        </div>
      </div>
      <div class="def-card">
        <div class="def-info">
          <h4>3. สร้างฐานทัพ 3D อัตโนมัติ</h4>
          <p>นำเหรียญไปสร้างป้อมปืนกลคู่ รั้วสายฟ้าช็อต ทุ่นระเบิด และอัปเกรดพลซุ่มยิงบนหอคอยให้ช่วยสาดกระสุนคุ้มกันฐาน</p>
        </div>
      </div>
      <div class="def-card">
        <div class="def-info">
          <h4>4. สภาพอากาศ & คืนพระจันทร์สีเลือด</h4>
          <p>บรรยากาศเปลี่ยนจากพลบค่ำ -> หมอกมืดเปิดไฟฉาย -> คืนพระจันทร์สีเลือดพร้อมบอสยักษ์ทุกๆ 5 เวฟ!</p>
        </div>
      </div>
    </div>
    <div class="armory-footer">
      <button class="k-btn green sm" id="howto-close-btn">เข้าใจแล้ว พร้อมลุย!</button>
    </div>
  `;
  $('howto-close-btn').addEventListener('click', closeModal);
}

function openPauseModal() {
  openModalShell('pause', 'พักการรบ / ตั้งค่า', `เวฟที่ ${game.wave} · เหรียญ ${game.coins}`);
  $('modal-body').innerHTML = `
    <div class="stat-pills" style="margin-bottom:12px">
      <div class="stat-box"><span>กำจัดซอมบี้แล้ว</span><b>${game.kills} ตัว</b></div>
      <div class="stat-box"><span>ล่าค่าหัวคำศัพท์สำเร็จ</span><b>${game.bountiesClaimed} ครั้ง</b></div>
      <div class="stat-box"><span>คอมโบสูงสุด</span><b>x${game.bestCombo}</b></div>
    </div>
    <div class="armory-footer" style="justify-content:space-between;flex-wrap:wrap">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="k-btn grey sm" id="pause-sound-btn">${sfx.muted ? 'เปิดเสียงเกม' : 'ปิดเสียงเกม'}</button>
        <button class="k-btn grey sm" id="pause-tut-btn">ดูคำแนะนำสอนเล่น</button>
        <button class="k-btn red sm" id="pause-home-btn">กลับหน้าแรก</button>
      </div>
      <button class="k-btn green sm" id="pause-resume-btn">กลับไปเล่นต่อ</button>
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
  $('pause-home-btn').addEventListener('click', returnToHomeScreen);
  $('pause-resume-btn').addEventListener('click', closeModal);
}

function openGameOverModal() {
  openModalShell('gameover', 'ฐานทัพพ่ายแพ้! สรุปผลการรบ', `ยืนหยัดถึงเวฟที่ ${game.wave}`, false);
  $('modal-body').innerHTML = `
    <div class="stat-pills" style="margin-bottom:14px">
      <div class="stat-box"><span>เวฟที่ไปถึง</span><b>เวฟ ${game.wave}</b></div>
      <div class="stat-box"><span>ซอมบี้ที่กำจัด</span><b>${game.kills} ตัว</b></div>
      <div class="stat-box"><span>ล่าค่าหัวคำศัพท์</span><b>${game.bountiesClaimed} ครั้ง</b></div>
    </div>
    <div class="armory-footer">
      <button class="k-btn grey sm" id="go-home-btn">กลับหน้าหลัก</button>
      <button class="k-btn blue sm" id="go-vocab-btn">เปิดสมุดคำศัพท์</button>
      <button class="k-btn green sm" id="go-retry-btn">ตั้งป้อมสู้อีกครั้ง!</button>
    </div>
  `;
  $('go-home-btn').addEventListener('click', returnToHomeScreen);
  $('go-vocab-btn').addEventListener('click', () => openVocabModal(game.packId));
  $('go-retry-btn').addEventListener('click', () => startGameplay());
}

// === MAIN ANIMATION LOOP ===
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (game.running && !game.paused) {
    const keySpeed = (scene3d.isAds ? 0.7 : 1.45) * dt;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) scene3d.rotateAim(keySpeed, 0);
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) scene3d.rotateAim(-keySpeed, 0);
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) scene3d.rotateAim(0, keySpeed * 0.75);
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) scene3d.rotateAim(0, -keySpeed * 0.75);
  }

  game.update(dt);
  scene3d.update(dt);
}
requestAnimationFrame(animate);
