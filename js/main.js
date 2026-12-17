import { TitleCityDiorama } from './titleScene.js';
import { BOOK_VOCAB_GROUPS, ALL_VOCAB_WORDS } from './vocabData.js';

const SETTINGS_KEY = 'zombie_word_shooter_settings_v1';
const $ = (id) => document.getElementById(id);

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

async function toggleFullscreenLandscape() {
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

// Block unintended swipe-scrolling on mobile browsers completely
document.addEventListener(
  'touchmove',
  (e) => {
    e.preventDefault();
  },
  { passive: false }
);

// === SETTINGS STATE ===
let settings = {
  sound: true,
  tts: true,
  ttsRate: 0.9,
  shadows: true
};
try {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (raw) settings = { ...settings, ...JSON.parse(raw) };
} catch {}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}

function speakWord(word) {
  if (!settings.tts || !word || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = settings.ttsRate || 0.9;
    window.speechSynthesis.speak(u);
  } catch {}
}

let audioCtx = null;
function playClickSound() {
  if (!settings.sound) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {}
}

// === INIT DIORAMA (LOCKED CAMERA, ELEVATED DIAGONAL VIEW) ===
const diorama = new TitleCityDiorama($('title-stage'));
diorama.setShadowQuality(settings.shadows);

diorama
  .loadAll((ratio) => {
    const pct = Math.round(ratio * 100);
    $('load-bar-fill').style.width = `${pct}%`;
    $('load-pct-txt').textContent = `${pct}%`;
  })
  .then(() => {
    $('loading-overlay').classList.add('hidden');
    $('corner-deck-text').textContent = `คลังคำศัพท์ในเกม: ${ALL_VOCAB_WORDS.length} คำ`;
    refreshIcons();
  });

// === ROTATE & FULLSCREEN ===
$('btn-lock-landscape').addEventListener('click', () => {
  playClickSound();
  toggleFullscreenLandscape();
  $('rotate-overlay').classList.add('dismissed');
});
$('btn-dismiss-rotate').addEventListener('click', () => {
  playClickSound();
  $('rotate-overlay').classList.add('dismissed');
});
$('btn-fullscreen').addEventListener('click', () => {
  playClickSound();
  toggleFullscreenLandscape();
});

// === MODAL HELPERS ===
let vocabGroupId = 'all';
let vocabPage = 0;

function openModal(title, subtitle) {
  $('modal-title').textContent = title;
  $('modal-subtitle').textContent = subtitle;
  $('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  $('modal-backdrop').classList.add('hidden');
}

$('modal-close').addEventListener('click', () => {
  playClickSound();
  closeModal();
});

// === BUTTON 1: START GAME (Step 1 Notice) ===
$('btn-play').addEventListener('click', () => {
  playClickSound();
  openModal(
    'หน้าเริ่มเกมพร้อมแล้ว! (ขั้นตอนที่ 1)',
    `คำศัพท์ในเกมตอนนี้: ${ALL_VOCAB_WORDS.length} คำ (จากหนังสือหน้า 31–33)`
  );
  $('modal-body').innerHTML = `
    <div class="setting-card" style="margin-bottom:10px">
      <div>
        <h4>คลังคำศัพท์ทั้ง ${ALL_VOCAB_WORDS.length} คำพร้อมใช้งานบนทุกเครื่องแล้ว</h4>
        <p>ตอนนี้เราสร้าง "หน้าเริ่มเกม 3D" เสร็จเรียบร้อย หากคุณดูมุมกล้องและปุ่มหน้าเริ่มเกมแล้วถูกใจ บอกผมได้เลย เพื่อเริ่มสร้างฉากเล่นเกมยิงซอมบี้อัปเกรดฐานในขั้นตอนที่ 2 ครับ!</p>
      </div>
    </div>
    <div class="modal-footer">
      <button class="k-btn blue sm" id="play-go-vocab"><i data-lucide="book-open" class="ic-xs"></i> ดูคำศัพท์ทั้ง ${ALL_VOCAB_WORDS.length} คำ</button>
      <button class="k-btn green sm" id="play-ok-close">ตกลง</button>
    </div>
  `;
  $('play-go-vocab').addEventListener('click', () => {
    playClickSound();
    openVocabViewer();
  });
  $('play-ok-close').addEventListener('click', () => {
    playClickSound();
    closeModal();
  });
  refreshIcons();
});

// === BUTTON 2: BUILT-IN VOCABULARY BOOK VIEWER (Zero Scroll on Mobile Landscape!) ===
$('btn-vocab').addEventListener('click', () => {
  playClickSound();
  openVocabViewer();
});
$('corner-deck-chip').addEventListener('click', () => {
  playClickSound();
  openVocabViewer();
});

function openVocabViewer() {
  const group = BOOK_VOCAB_GROUPS.find((g) => g.id === vocabGroupId) || BOOK_VOCAB_GROUPS[0];
  const words = group.words;
  const perPage = window.innerHeight <= 500 ? 6 : 9;
  const totalPages = Math.max(1, Math.ceil(words.length / perPage));
  vocabPage = Math.max(0, Math.min(totalPages - 1, vocabPage));
  const slice = words.slice(vocabPage * perPage, (vocabPage + 1) * perPage);

  openModal(
    'คลังคำศัพท์ในเกม (จากหนังสือหน้า 31–33)',
    `${group.name} · รวม ${words.length} คำ (กดปุ่มลำโพงเพื่อฟังเสียงอ่านภาษาอังกฤษ)`
  );

  $('modal-body').innerHTML = `
    <div class="vocab-toolbar">
      <div class="vocab-tabs">
        ${BOOK_VOCAB_GROUPS.map(
          (g) =>
            `<button class="v-tab ${g.id === vocabGroupId ? 'active' : ''}" data-gid="${g.id}">${g.name} (${g.words.length})</button>`
        ).join('')}
      </div>
    </div>

    <div class="vocab-grid">
      ${slice
        .map(
          (w) => `
          <div class="word-card">
            <div>
              <div class="word-en-row">
                <span class="word-en">${w.en}</span>
                <span class="word-pos">${w.pos}</span>
              </div>
              <div class="word-read">อ่านว่า: ${w.reading}</div>
              <div class="word-th">แปล: ${w.th}</div>
            </div>
            <button class="k-sq blue btn-say" data-speak="${w.speak}" title="ฟังเสียงอ่านภาษาอังกฤษ">
              <i data-lucide="volume-2"></i>
            </button>
          </div>
        `
        )
        .join('')}
    </div>

    <div class="pager-row">
      <button class="k-btn grey sm" id="v-prev" ${vocabPage === 0 ? 'disabled' : ''}>ก่อนหน้า</button>
      <span>หน้า ${vocabPage + 1} / ${totalPages}</span>
      <button class="k-btn grey sm" id="v-next" ${vocabPage >= totalPages - 1 ? 'disabled' : ''}>ถัดไป</button>
    </div>
  `;

  $('modal-body').querySelectorAll('.v-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      vocabGroupId = btn.dataset.gid;
      vocabPage = 0;
      playClickSound();
      openVocabViewer();
    });
  });

  $('modal-body').querySelectorAll('.btn-say').forEach((btn) => {
    btn.addEventListener('click', () => speakWord(btn.dataset.speak));
  });

  $('v-prev').addEventListener('click', () => {
    vocabPage--;
    playClickSound();
    openVocabViewer();
  });
  $('v-next').addEventListener('click', () => {
    vocabPage++;
    playClickSound();
    openVocabViewer();
  });

  refreshIcons();
}

// === BUTTON 3: SETTINGS ===
$('btn-settings').addEventListener('click', () => {
  playClickSound();
  openSettingsModal();
});

function openSettingsModal() {
  openModal('ตั้งค่าเกม', 'ปรับแต่งเสียงอ่าน กราฟิก 3D และหน้าจอ');
  $('modal-body').innerHTML = `
    <div class="settings-grid">
      <div class="setting-card">
        <div>
          <h4>เสียงเอฟเฟกต์ในเกม</h4>
          <p>เปิด/ปิดเสียงปุ่มและเสียงเอฟเฟกต์</p>
        </div>
        <button class="k-btn ${settings.sound ? 'green' : 'grey'} sm" id="set-sound">
          ${settings.sound ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>

      <div class="setting-card">
        <div>
          <h4>เสียงอ่านภาษาอังกฤษอัตโนมัติ</h4>
          <p>ออกเสียงอ่านคำศัพท์ภาษาอังกฤษช่วยจำ</p>
        </div>
        <button class="k-btn ${settings.tts ? 'green' : 'grey'} sm" id="set-tts">
          ${settings.tts ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>

      <div class="setting-card">
        <div>
          <h4>ความเร็วเสียงอ่านศัพท์</h4>
          <p>ปรับให้ช้าลงได้สำหรับฝึกฟัง</p>
        </div>
        <button class="k-btn blue sm" id="set-rate">
          ${settings.ttsRate <= 0.78 ? 'ช้า (0.75x)' : settings.ttsRate >= 1.05 ? 'เร็ว (1.1x)' : 'ปกติ (0.9x)'}
        </button>
      </div>

      <div class="setting-card">
        <div>
          <h4>คุณภาพเงา 3D (Shadows)</h4>
          <p>ปิดเงาได้หากเล่นบนมือถือสเปกประหยัด</p>
        </div>
        <button class="k-btn ${settings.shadows ? 'green' : 'grey'} sm" id="set-shadows">
          ${settings.shadows ? 'คมชัดสูง' : 'ประหยัดเครื่อง'}
        </button>
      </div>
    </div>
    <div class="modal-footer">
      <button class="k-btn blue sm" id="set-full"><i data-lucide="maximize-2" class="ic-xs"></i> สลับเต็มจอแนวนอน</button>
      <button class="k-btn green sm" id="set-close">บันทึกและปิด</button>
    </div>
  `;

  $('set-sound').addEventListener('click', () => {
    settings.sound = !settings.sound;
    saveSettings();
    playClickSound();
    openSettingsModal();
  });
  $('set-tts').addEventListener('click', () => {
    settings.tts = !settings.tts;
    saveSettings();
    if (settings.tts) speakWord('Zombie Shooter');
    openSettingsModal();
  });
  $('set-rate').addEventListener('click', () => {
    settings.ttsRate = settings.ttsRate <= 0.78 ? 0.9 : settings.ttsRate < 1.05 ? 1.1 : 0.75;
    saveSettings();
    speakWord('Accuracy');
    openSettingsModal();
  });
  $('set-shadows').addEventListener('click', () => {
    settings.shadows = !settings.shadows;
    diorama.setShadowQuality(settings.shadows);
    saveSettings();
    playClickSound();
    openSettingsModal();
  });
  $('set-full').addEventListener('click', toggleFullscreenLandscape);
  $('set-close').addEventListener('click', () => {
    playClickSound();
    closeModal();
  });
  refreshIcons();
}

// === ANIMATION LOOP ===
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  diorama.update(dt);
}
requestAnimationFrame(animate);
