import { TitleCityDiorama } from './titleScene.js';
import { CustomVocabStore } from './vocabStore.js';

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

// === SETTINGS STATE ===
let settings = {
  sound: true,
  tts: true,
  ttsRate: 0.92,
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
    u.rate = settings.ttsRate || 0.92;
    window.speechSynthesis.speak(u);
  } catch {}
}

// Subtle WebAudio UI click chime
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

// === INIT DIORAMA & CUSTOM VOCAB STORE ===
const vocabStore = new CustomVocabStore();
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
    updateCornerDeckChip();
    refreshIcons();
  });

function updateCornerDeckChip() {
  const deck = vocabStore.getActiveDeck();
  $('corner-deck-text').textContent = `${deck.name}: ${deck.words.length} คำ`;
}

// Subtle pointer parallax on the 3D street diorama
window.addEventListener('pointermove', (e) => {
  const nx = (e.clientX / window.innerWidth) * 2 - 1;
  const ny = -((e.clientY / window.innerHeight) * 2 - 1);
  diorama.setPointerParallax(nx, ny);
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
let vocabPage = 0;
let bulkMode = false;

function openModal(title, subtitle) {
  $('modal-title').textContent = title;
  $('modal-subtitle').textContent = subtitle;
  $('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  $('modal-backdrop').classList.add('hidden');
  updateCornerDeckChip();
}

$('modal-close').addEventListener('click', () => {
  playClickSound();
  closeModal();
});

// === BUTTON 1: START GAME (Step 1 Check / Preview) ===
$('btn-play').addEventListener('click', () => {
  playClickSound();
  const deck = vocabStore.getActiveDeck();
  openModal(
    'เตรียมพร้อมเข้าสู่สมรภูมิ (ขั้นตอนที่ 1: หน้าเริ่มเกม)',
    `ชุดคำศัพท์ที่เลือก: ${deck.name} (${deck.words.length} คำ)`
  );

  $('modal-body').innerHTML = `
    <div class="setting-card" style="margin-bottom:12px">
      <div>
        <h4>${deck.words.length > 0 ? `พร้อมลุยด้วยคำศัพท์ "${deck.name}" (${deck.words.length} คำ)` : 'ยังไม่มีคำศัพท์ในสมุดของคุณ'}</h4>
        <p>${
          deck.words.length > 0
            ? 'ตอนนี้เราเพิ่งสร้าง "หน้าเริ่มเกม 3D" เสร็จตามขั้นตอนแรก หากถูกใจหน้าเริ่มเกมแล้ว บอกผมเพื่อสร้างฉากเล่นเกมยิงซอมบี้อัปเกรดฐานในขั้นต่อไปได้เลยครับ!'
            : 'แนะนำให้กดปุ่ม "คลังคำศัพท์" เพื่อเพิ่มคำศัพท์จากหนังสือ 6,000 คำของคุณก่อน หรือบอกผมเพื่อสร้างฉากเล่นเกมในขั้นตอนต่อไปได้เลยครับ!'
        }</p>
      </div>
    </div>
    <div class="modal-footer">
      <button class="k-btn blue sm" id="play-go-vocab"><i data-lucide="book-open" class="ic-xs"></i> ไปเพิ่มคำศัพท์ในคลัง</button>
      <button class="k-btn green sm" id="play-ok-close">ตกลง</button>
    </div>
  `;
  $('play-go-vocab').addEventListener('click', () => {
    playClickSound();
    openVocabManager();
  });
  $('play-ok-close').addEventListener('click', () => {
    playClickSound();
    closeModal();
  });
  refreshIcons();
});

// === BUTTON 2: CUSTOM VOCABULARY MANAGER (Add your own words from 6,000-word book) ===
$('btn-vocab').addEventListener('click', () => {
  playClickSound();
  openVocabManager();
});
$('corner-deck-chip').addEventListener('click', () => {
  playClickSound();
  openVocabManager();
});

function openVocabManager() {
  const decks = vocabStore.getDecks();
  const active = vocabStore.getActiveDeck();
  const perPage = 6;
  const totalPages = Math.max(1, Math.ceil(active.words.length / perPage));
  vocabPage = Math.max(0, Math.min(totalPages - 1, vocabPage));
  const slice = active.words.slice(vocabPage * perPage, (vocabPage + 1) * perPage);

  openModal(
    'คลังคำศัพท์ของฉัน (เพิ่มคำจากหนังสือเอง)',
    `ชุดที่กำลังเลือก: ${active.name} · มี ${active.words.length} คำ`
  );

  $('modal-body').innerHTML = `
    <div class="vocab-manager-grid">
      <!-- Left: Custom Decks -->
      <div class="deck-col">
        <div class="col-head"><i data-lucide="folder" class="ic-xs"></i> ชุดคำศัพท์ของคุณ</div>
        <div class="input-row">
          <input id="inp-new-deck" class="text-input" type="text" placeholder="ตั้งชื่อชุดใหม่ (เช่น บทที่ 1)..." />
          <button class="k-btn green sm" id="btn-create-deck">สร้าง</button>
        </div>
        <div class="deck-list">
          ${decks
            .map(
              (d) => `
              <div class="deck-item ${d.id === active.id ? 'active' : ''}" data-did="${d.id}">
                <div>
                  <div style="font-weight:700">${d.name}</div>
                  <div class="deck-meta">${d.words.length} คำศัพท์</div>
                </div>
                ${
                  decks.length > 1
                    ? `<button class="del-mini" data-del-deck="${d.id}" title="ลบชุดนี้">✕</button>`
                    : ''
                }
              </div>
            `
            )
            .join('')}
        </div>
      </div>

      <!-- Right: Add Word Form + Word Grid -->
      <div class="words-col">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="col-head"><i data-lucide="plus-circle" class="ic-xs"></i> เพิ่มคำศัพท์ใน "${active.name}"</div>
          <button class="k-btn grey sm" id="btn-toggle-bulk">${bulkMode ? 'สลับเป็นเพิ่มทีละคำ' : 'พิมพ์เพิ่มทีละหลายคำรวดเดียว'}</button>
        </div>

        ${
          bulkMode
            ? `
            <div>
              <textarea id="inp-bulk-words" class="bulk-area" placeholder="พิมพ์บรรทัดละ 1 คำ เช่น:&#10;Apple = แอปเปิ้ล = แอพเพิล&#10;Brave = กล้าหาญ"></textarea>
              <div style="margin-top:6px;display:flex;justify-content:flex-end">
                <button class="k-btn green sm" id="btn-bulk-add">นำเข้าทั้งหมด</button>
              </div>
            </div>
          `
            : `
            <div class="add-word-form">
              <input id="inp-en" class="text-input" type="text" placeholder="คำอังกฤษ (เช่น Brave)" />
              <input id="inp-th" class="text-input" type="text" placeholder="คำแปลไทย (เช่น กล้าหาญ)" />
              <input id="inp-read" class="text-input" type="text" placeholder="คำอ่าน (ถ้ามี)" />
              <button class="k-btn green sm" id="btn-add-word">เพิ่มคำ</button>
            </div>
          `
        }

        <div class="word-cards-grid">
          ${
            slice.length === 0
              ? `<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--muted);font-size:0.86rem">
                   ยังไม่มีคำศัพท์ในชุดนี้ — ลองพิมพ์คำจากหนังสือ 6,000 คำของคุณด้านบนเพื่อเริ่มสะสมได้เลย!
                 </div>`
              : slice
                  .map(
                    (w) => `
                <div class="word-pill">
                  <div>
                    <div class="word-en">${w.en}</div>
                    <div class="word-th">${w.th}</div>
                    ${w.reading ? `<div class="word-read">(${w.reading})</div>` : ''}
                  </div>
                  <div class="word-actions">
                    <button class="icon-mini btn-say" data-word="${w.en}" title="ฟังเสียงอ่าน">
                      <i data-lucide="volume-2"></i>
                    </button>
                    <button class="icon-mini btn-rm-word" data-wid="${w.id}" title="ลบคำนี้">
                      <i data-lucide="trash-2"></i>
                    </button>
                  </div>
                </div>
              `
                  )
                  .join('')
          }
        </div>

        <div class="pager-row">
          <button class="k-btn grey sm" id="v-prev" ${vocabPage === 0 ? 'disabled' : ''}>ก่อนหน้า</button>
          <span>หน้า ${vocabPage + 1} / ${totalPages}</span>
          <button class="k-btn grey sm" id="v-next" ${vocabPage >= totalPages - 1 ? 'disabled' : ''}>ถัดไป</button>
        </div>
      </div>
    </div>
  `;

  $('btn-create-deck').addEventListener('click', () => {
    const val = $('inp-new-deck').value;
    if (!val.trim()) {
      showToast('กรุณาตั้งชื่อชุดคำศัพท์ก่อน');
      return;
    }
    vocabStore.createDeck(val);
    vocabPage = 0;
    playClickSound();
    openVocabManager();
  });

  $('modal-body').querySelectorAll('.deck-item').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.dataset.delDeck) return;
      vocabStore.setActiveDeck(el.dataset.did);
      vocabPage = 0;
      playClickSound();
      openVocabManager();
    });
  });

  $('modal-body').querySelectorAll('[data-del-deck]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      vocabStore.deleteDeck(btn.dataset.delDeck);
      vocabPage = 0;
      playClickSound();
      openVocabManager();
    });
  });

  $('btn-toggle-bulk').addEventListener('click', () => {
    bulkMode = !bulkMode;
    playClickSound();
    openVocabManager();
  });

  if (bulkMode) {
    $('btn-bulk-add').addEventListener('click', () => {
      const n = vocabStore.bulkAddLines(active.id, $('inp-bulk-words').value);
      playClickSound();
      if (n > 0) {
        showToast(`เพิ่มสำเร็จ ${n} คำ!`);
        vocabPage = 0;
        openVocabManager();
      } else {
        showToast('รูปแบบไม่ถูกต้อง ใช้เครื่องหมาย = คั่นระหว่างคำอังกฤษกับไทย');
      }
    });
  } else {
    $('btn-add-word').addEventListener('click', () => {
      const res = vocabStore.addWord(
        active.id,
        $('inp-en').value,
        $('inp-th').value,
        $('inp-read').value
      );
      playClickSound();
      if (!res.ok) {
        showToast(res.reason);
      } else {
        showToast('บันทึกคำศัพท์เรียบร้อย!');
        vocabPage = 0;
        openVocabManager();
      }
    });
  }

  $('modal-body').querySelectorAll('.btn-say').forEach((b) => {
    b.addEventListener('click', () => speakWord(b.dataset.word));
  });

  $('modal-body').querySelectorAll('.btn-rm-word').forEach((b) => {
    b.addEventListener('click', () => {
      vocabStore.removeWord(active.id, b.dataset.wid);
      playClickSound();
      openVocabManager();
    });
  });

  $('v-prev').addEventListener('click', () => {
    vocabPage--;
    openVocabManager();
  });
  $('v-next').addEventListener('click', () => {
    vocabPage++;
    openVocabManager();
  });

  updateCornerDeckChip();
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
          <p>เปิด/ปิดเสียงปุ่ม เสียงปืน และเสียงเอฟเฟกต์</p>
        </div>
        <button class="k-btn ${settings.sound ? 'green' : 'grey'} sm" id="set-sound">
          ${settings.sound ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>

      <div class="setting-card">
        <div>
          <h4>เสียงอ่านภาษาอังกฤษอัตโนมัติ</h4>
          <p>ออกเสียงอ่านสำเนียงเจ้าของภาษาช่วยจำคำศัพท์</p>
        </div>
        <button class="k-btn ${settings.tts ? 'green' : 'grey'} sm" id="set-tts">
          ${settings.tts ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>

      <div class="setting-card">
        <div>
          <h4>ความเร็วเสียงอ่านศัพท์</h4>
          <p>ปรับให้ช้าลงได้สำหรับผู้เริ่มต้นฝึกฟัง</p>
        </div>
        <button class="k-btn blue sm" id="set-rate">
          ${settings.ttsRate <= 0.78 ? 'ช้า (0.75x)' : settings.ttsRate >= 1.05 ? 'เร็ว (1.1x)' : 'ปกติ (0.9x)'}
        </button>
      </div>

      <div class="setting-card">
        <div>
          <h4>คุณภาพเงา 3D (Shadows)</h4>
          <p>ปิดเงาได้หากเล่นบนมือถือสเปกประหยัดเพื่อให้ลื่นขึ้น</p>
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
    settings.ttsRate = settings.ttsRate <= 0.78 ? 0.92 : settings.ttsRate < 1.05 ? 1.1 : 0.75;
    saveSettings();
    speakWord('Vocabulary');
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
