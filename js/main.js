import { sfx } from './audio.js';
import { ZombieWordGame3D } from './game.js';
import { ArenaScene3D } from './scene3d.js';
import { VOCAB_PACKS, WEAPONS } from './vocabData.js';

const VOCAB_SAVE_KEY = 'zombie_word_hunter_3d_vocab_v1';

const titleScreen = document.getElementById('title-screen');
const gameHud = document.getElementById('game-hud');
const typingBar = document.getElementById('typing-bar');
const typingInput = document.getElementById('typing-input');
const rotateOverlay = document.getElementById('rotate-overlay');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const toastContainer = document.getElementById('toast-container');

// Tutorial
const tutBox = document.getElementById('tutorial-box');
const tutStepTxt = document.getElementById('tut-step-txt');
const tutTitle = document.getElementById('tut-title');
const tutDesc = document.getElementById('tut-desc');
const btnTutNext = document.getElementById('btn-tut-next');

const TUT_STEPS = [
  { title: '1. ดูคำแปลภาษาไทยด้านบน', desc: 'สังเกตคำแปลภาษาไทยที่กรอบสีทองด้านบน หรือกดปุ่มลำโพงเพื่อฟังเสียงอ่านภาษาอังกฤษ' },
  { title: '2. ยิงซอมบี้ 3D ที่มีคำตรงกัน!', desc: 'แตะ/คลิกที่ตัวซอมบี้ 3D หรือป้ายคำศัพท์ภาษาอังกฤษที่ตรงกับคำแปลด้านบน' },
  { title: '3. ระเบิดคลื่นเสียง & อัปเกรดปืน 3D', desc: 'ยิงถูกต่อเนื่องเพื่อชาร์จระเบิดล้างหน้าจอ และนำเหรียญทองไปซื้อปืนใหม่หลังจบเวฟ!' }
];

let tutActive = false;
let tutIdx = 0;

function showTut(idx) {
  if (!tutActive) return;
  if (idx >= TUT_STEPS.length) {
    tutActive = false;
    tutBox.classList.add('hidden');
    return;
  }
  tutIdx = idx;
  tutStepTxt.textContent = `สอนเล่น ${idx + 1}/${TUT_STEPS.length}`;
  tutTitle.textContent = TUT_STEPS[idx].title;
  tutDesc.textContent = TUT_STEPS[idx].desc;
  btnTutNext.textContent = idx === TUT_STEPS.length - 1 ? 'ลุยเลย!' : 'ถัดไป';
  tutBox.classList.remove('hidden');
}

document.getElementById('btn-tut-skip').addEventListener('click', () => {
  tutActive = false;
  tutBox.classList.add('hidden');
});
btnTutNext.addEventListener('click', () => showTut(tutIdx + 1));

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
    showToast('กรุณาหมุนมือถือเป็นแนวนอนเพื่อภาพเต็มตาครับ');
  }
}

document.getElementById('btn-lock-landscape')?.addEventListener('click', enterLandscapeFullscreen);
document.getElementById('btn-dismiss-rotate')?.addEventListener('click', () => rotateOverlay.classList.add('dismissed'));
document.getElementById('btn-title-full')?.addEventListener('click', enterLandscapeFullscreen);

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function openModal(title, html) {
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBackdrop.classList.remove('hidden');
  refreshIcons();
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
}

document.getElementById('modal-close').addEventListener('click', closeModal);

let savedVocab = [];
try {
  savedVocab = JSON.parse(localStorage.getItem(VOCAB_SAVE_KEY) || '[]');
} catch {}
document.getElementById('title-vocab-count').textContent = savedVocab.length;

let selectedPack = 'starter';
let selectedMode = 'click';

const packContainer = document.getElementById('pack-choices');
packContainer.innerHTML = Object.values(VOCAB_PACKS)
  .map(
    (p) => `<button class="pill-btn pack-opt ${p.id === selectedPack ? 'selected' : ''}" data-pack="${p.id}">${p.name}</button>`
  )
  .join('');

packContainer.querySelectorAll('.pack-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedPack = btn.dataset.pack;
    packContainer.querySelectorAll('.pack-opt').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
  });
});

document.querySelectorAll('#mode-choices .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedMode = btn.dataset.mode;
    document.querySelectorAll('#mode-choices .pill-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
  });
});

// Initialize 3D Scene & Game Controller
const scene3d = new ArenaScene3D(document.getElementById('game-stage'), document.getElementById('world-overlay'));

const game = new ZombieWordGame3D(scene3d, document.getElementById('world-overlay'), {
  onHUDUpdate: (g) => {
    document.getElementById('hud-hp-text').textContent = g.hp;
    document.getElementById('hud-hp-bar').style.width = `${Math.round((g.hp / g.maxHp) * 100)}%`;
    document.getElementById('hud-coins').textContent = g.coins;
    document.getElementById('hud-combo').textContent = `x${g.combo}`;
    document.getElementById('hud-wave').textContent = g.wave;
    document.getElementById('hud-bomb-pct').textContent = g.bombCharge;
    document.getElementById('btn-word-bomb').disabled = g.bombCharge < 100;
  },
  onTargetWord: (w) => {
    document.getElementById('target-thai-word').textContent = w.th;
    document.getElementById('target-pos').textContent = w.pos;
  },
  onVocabLearned: (list) => {
    const map = new Map(savedVocab.map((x) => [x.en, x]));
    list.forEach((item) => map.set(item.en, item));
    savedVocab = Array.from(map.values());
    localStorage.setItem(VOCAB_SAVE_KEY, JSON.stringify(savedVocab));
    document.getElementById('title-vocab-count').textContent = savedVocab.length;
  },
  onWaveClear: (g) => openArmoryModal(g),
  onGameOver: (g) => openGameOverModal(g)
});

function openArmoryModal(g) {
  const wCards = WEAPONS.map((w) => {
    const owned = g.ownedWeapons.has(w.id);
    const equipped = g.weaponId === w.id;
    return `
      <div class="shop-item">
        <div>
          <h4>${w.name}</h4>
          <p>${w.desc} (พลังยิง ${w.dmg})</p>
        </div>
        <button class="btn sm ${equipped ? 'primary' : ''} w-buy-btn" data-id="${w.id}" ${!owned && g.coins < w.cost ? 'disabled' : ''}>
          ${equipped ? 'ใช้อยู่ ✓' : owned ? 'สวมใส่' : `ซื้อ ${w.cost} เหรียญ`}
        </button>
      </div>`;
  }).join('');

  openModal(
    `จบเวฟที่ ${g.wave} — คลังอาวุธ 3D (คุณมี ${g.coins} เหรียญ)`,
    `
    <div class="grid-2" style="margin-bottom:12px;">
      ${wCards}
      <div class="shop-item">
        <div><h4>ชุดปฐมพยาบาล (+40 HP)</h4><p>ฟื้นฟูเลือดตัวละครของคุณ</p></div>
        <button class="btn sm" id="btn-buy-heal" ${g.coins < 60 || g.hp >= g.maxHp ? 'disabled' : ''}>60 เหรียญ</button>
      </div>
      <div class="shop-item">
        <div><h4>กระสุนเจาะเกราะ (+25 DMG)</h4><p>เพิ่มความแรงปืนทุกชนิดถาวร</p></div>
        <button class="btn sm" id="btn-buy-dmg" ${g.coins < 100 ? 'disabled' : ''}>100 เหรียญ</button>
      </div>
    </div>
    <button class="btn primary lg" id="btn-next-wave" style="width:100%;">ลุยเวฟที่ ${g.wave + 1} ต่อ!</button>
    `
  );

  modalBody.querySelectorAll('.w-buy-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = WEAPONS.find((x) => x.id === btn.dataset.id);
      if (!w) return;
      if (!g.ownedWeapons.has(w.id)) {
        if (g.coins < w.cost) return;
        g.coins -= w.cost;
        g.ownedWeapons.add(w.id);
      }
      g.weaponId = w.id;
      scene3d.setWeaponModel(w.id);
      g.callbacks.onHUDUpdate?.(g);
      openArmoryModal(g);
    });
  });

  document.getElementById('btn-buy-heal')?.addEventListener('click', () => {
    if (g.coins < 60) return;
    g.coins -= 60;
    g.hp = Math.min(g.maxHp, g.hp + 40);
    g.callbacks.onHUDUpdate?.(g);
    openArmoryModal(g);
  });

  document.getElementById('btn-buy-dmg')?.addEventListener('click', () => {
    if (g.coins < 100) return;
    g.coins -= 100;
    g.dmgBonus += 25;
    g.callbacks.onHUDUpdate?.(g);
    openArmoryModal(g);
  });

  document.getElementById('btn-next-wave').addEventListener('click', () => {
    closeModal();
    g.paused = false;
    g._startWave(g.wave + 1);
  });
}

function openVocabModal() {
  if (game.active && !game.paused) game.paused = true;
  const listHtml = savedVocab.length
    ? savedVocab
        .map(
          (w) => `
          <div class="vocab-card">
            <div>
              <div class="vocab-en">${w.en} <span style="font-size:11px; color:var(--muted);">(${w.pos})</span></div>
              <div class="vocab-th">${w.th} • ยิงถูก ${w.hits} ครั้ง</div>
            </div>
            <button class="btn-speak vocab-speak" data-word="${w.en}"><i data-lucide="volume-2" class="ic-xs"></i></button>
          </div>`
        )
        .join('')
    : '<p style="color:var(--muted); text-align:center; padding:16px;">ยังไม่มีคำศัพท์ที่บันทึกไว้ ลองเล่นและยิงซอมบี้ให้ถูกคำศัพท์ดูนะครับ!</p>';

  openModal(`สมุดคำศัพท์ภาษาอังกฤษ (${savedVocab.length} คำ)`, `<div class="grid-2">${listHtml}</div>`);
  modalBody.querySelectorAll('.vocab-speak').forEach((btn) => {
    btn.addEventListener('click', () => sfx.speakWord(btn.dataset.word));
  });
}

function openGameOverModal(g) {
  openModal(
    'เกมจบแล้ว — สรุปผลการเรียนรู้',
    `
    <div class="shop-item" style="flex-direction:column; text-align:center; margin-bottom:12px;">
      <h4>คุณรอดชีวิตได้ถึงเวฟที่ ${g.wave}</h4>
      <p>คะแนนรวม: <b>${g.score.toLocaleString()}</b> • คำศัพท์ที่เรียนรู้แล้ว: <b>${savedVocab.length} คำ</b></p>
    </div>
    <div style="display:flex; gap:10px;">
      <button class="btn" id="btn-over-vocab" style="flex:1;">ทบทวนคำศัพท์</button>
      <button class="btn primary" id="btn-over-retry" style="flex:1;">เล่นใหม่อีกครั้ง</button>
    </div>
    `
  );
  document.getElementById('btn-over-vocab').addEventListener('click', openVocabModal);
  document.getElementById('btn-over-retry').addEventListener('click', () => {
    closeModal();
    game.startNewGame(selectedPack, selectedMode);
  });
}

document.getElementById('btn-start-game').addEventListener('click', () => {
  titleScreen.classList.add('hidden');
  gameHud.classList.remove('hidden');
  typingBar.classList.toggle('hidden', selectedMode !== 'type');
  game.startNewGame(selectedPack, selectedMode);
  if (selectedMode === 'type') typingInput.focus();
  tutActive = true;
  showTut(0);
  refreshIcons();
});

document.getElementById('btn-speak-target').addEventListener('click', () => {
  if (game.targetWord) sfx.speakWord(game.targetWord.en);
});

document.getElementById('btn-word-bomb').addEventListener('click', () => game.triggerWordBomb());
document.getElementById('btn-open-vocab').addEventListener('click', openVocabModal);
document.getElementById('btn-game-vocab').addEventListener('click', openVocabModal);

document.getElementById('btn-title-sound').addEventListener('click', (e) => {
  const m = sfx.toggleMute();
  e.currentTarget.innerHTML = `<i data-lucide="${m ? 'volume-x' : 'volume-2'}"></i>`;
  refreshIcons();
});

document.getElementById('btn-game-pause').addEventListener('click', (e) => {
  game.paused = !game.paused;
  e.currentTarget.innerHTML = `<i data-lucide="${game.paused ? 'play' : 'pause'}"></i>`;
  refreshIcons();
});

document.getElementById('btn-game-home').addEventListener('click', () => {
  game.stop();
  tutBox.classList.add('hidden');
  gameHud.classList.add('hidden');
  typingBar.classList.add('hidden');
  titleScreen.classList.remove('hidden');
  refreshIcons();
});

typingInput.addEventListener('input', () => {
  if (game.handleTypedWord(typingInput.value)) typingInput.value = '';
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && game.active && selectedMode === 'click') {
    e.preventDefault();
    game.triggerWordBomb();
  }
});

let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  game.update(dt);
  requestAnimationFrame(loop);
}

refreshIcons();
requestAnimationFrame(loop);
