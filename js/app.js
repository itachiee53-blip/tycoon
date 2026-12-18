import { CEFR_LEVELS, BUILTIN_WORDS, getAllWords, getWordsByLevel } from './vocabDB.js';
import { DIALOGUE_SCENARIOS } from './scenariosDB.js';
import { previewIntervals, isWordDue, getMemoryRetention } from './srs.js';
import { scorePronunciation, isSpeechRecognitionSupported, listenOnce } from './speech.js';
import {
  loadState,
  saveState,
  createDefaultState,
  recordSM2Result,
  addCustomWord,
  removeCustomWord,
  toggleBookmark,
  getLevelStats,
} from './store.js';
import { appAudio } from './audio.js';

const $ = (id) => document.getElementById(id);

let state = loadState();
let activeTab = 'learn';
let libraryFilter = 'ALL';
let libraryQuery = '';
let toastTimer = null;
let session = null;

function applyThemeAndAudio() {
  document.documentElement.dataset.theme = state.theme || 'light';
  appAudio.configure({
    soundEnabled: state.soundEnabled,
    accent: state.accent,
    speechRate: state.speechRate,
  });
}

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2100);
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function getAllActiveWords() {
  return getAllWords(state.customWords);
}

function getDueWords() {
  const now = Date.now();
  return getAllActiveWords().filter((w) => isWordDue(state.progress[w.id], now));
}

function syncHeaderAndNav() {
  $('hdr-streak').textContent = state.streakDays || 0;
  $('hdr-hearts').textContent = state.isPro ? '∞' : state.hearts;

  const proBtn = $('hdr-pro-btn');
  proBtn.classList.toggle('active', state.isPro);
  $('hdr-pro-label').textContent = state.isPro ? 'PRO' : 'Pro';

  $('rail-pro-status').textContent = state.isPro ? 'Lexi Pro' : 'อัปเกรด Pro';
  $('rail-pro-desc').textContent = state.isPro ? 'เปิดครบ A1–C2' : 'ปลดล็อก B2–C2';

  const dueCount = getDueWords().length;
  ['rail-review-badge', 'mob-review-badge'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.textContent = dueCount;
    el.classList.toggle('hidden', dueCount === 0);
  });

  const titles = {
    learn: 'เรียนรู้',
    library: 'คลังคำศัพท์',
    review: 'ทบทวน',
    profile: 'โปรไฟล์',
  };
  $('top-view-title').textContent = titles[activeTab] || 'Lexi';

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });
}

// =========================================================================
// TAB 1: LEARN HOME (Minimalist, Proportional, Zero Fluff)
// =========================================================================
function renderLearnTab() {
  const root = $('view-root');
  const lvl = CEFR_LEVELS.find((l) => l.id === state.selectedLevel) || CEFR_LEVELS[0];
  const lvlWords = getWordsByLevel(lvl.id, state.customWords);
  const lvlStats = getLevelStats(state, lvlWords);
  const dueTotal = getDueWords().length;

  const pctGoal = Math.min(100, Math.round((state.todayCount / state.dailyGoal) * 100));
  const circ = 2 * Math.PI * 26;
  const dashOffset = circ * (1 - pctGoal / 100);

  // Deterministic Word of the Day from curated CEFR words
  const ceWords = BUILTIN_WORDS.filter((w) => w.exEn);
  const daySeed = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  const wotd = ceWords[daySeed % ceWords.length] || BUILTIN_WORDS[0];

  root.innerHTML = `
    <div class="bento-top">
      <section class="card goal-card">
        <svg class="hero-art" viewBox="0 0 120 92" fill="none" aria-hidden="true">
          <path d="M12 72C28 60 44 60 60 72V22C44 10 28 10 12 22V72Z" stroke="#fffdf9" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M108 72C92 60 76 60 60 72V22C76 10 92 10 108 22V72Z" stroke="#fffdf9" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="60" cy="12" r="6" fill="#f5c26b"/>
        </svg>
        <div class="goal-left">
          <div class="ring-wrap">
            <svg viewBox="0 0 68 68">
              <circle class="ring-bg" cx="34" cy="34" r="26"></circle>
              <circle class="ring-fg" cx="34" cy="34" r="26"
                stroke-dasharray="${circ.toFixed(1)}"
                stroke-dashoffset="${dashOffset.toFixed(1)}"></circle>
            </svg>
            <div class="ring-val">${pctGoal}%</div>
          </div>
          <div class="goal-info">
            <h1>วันนี้ ${state.todayCount} / ${state.dailyGoal} คำ</h1>
            <p>${dueTotal > 0 ? `รอทวน SM-2: ${dueTotal} คำ` : `${lvl.code} · ${lvl.thaiTitle}`}</p>
          </div>
        </div>
        <button class="btn-hero-cta" id="btn-quick-start">
          <i data-lucide="play"></i>
          <span>${dueTotal > 0 ? 'ทบทวนเลย' : 'เริ่มฝึก'}</span>
        </button>
      </section>

      <section class="wotd-card">
        <div class="wotd-top">
          <span class="wotd-eyebrow">คำศัพท์วันนี้ · ${wotd.level}</span>
          <button class="icon-btn" id="btn-wotd-say" title="ฟังเสียง" style="width:34px;height:34px">
            <i data-lucide="volume-2"></i>
          </button>
        </div>
        <div>
          <div class="wotd-word">${wotd.en}</div>
          <div class="wotd-th">${wotd.th}</div>
          <div class="wotd-meta">${wotd.ipa ? `${wotd.ipa} · ` : ''}${wotd.reading}</div>
        </div>
      </section>
    </div>

    <section>
      <div class="section-head">
        <h2>หลักสูตร</h2>
        <span>${lvlStats.mastered}/${lvlStats.total} คำ${lvlStats.avgRetention ? ` · ความจำ ${lvlStats.avgRetention}%` : ''}</span>
      </div>

      <div class="level-pills" role="tablist">
        ${CEFR_LEVELS.map((item) => {
          const locked = item.pro && !state.isPro;
          const active = item.id === lvl.id;
          const label = item.code === 'MY' ? 'หนังสือ' : item.code;
          return `
            <button class="lvl-pill ${active ? 'active' : ''}" data-level="${item.id}">
              <span>${label}</span>
              ${locked ? '<i data-lucide="lock"></i>' : ''}
            </button>
          `;
        }).join('')}
      </div>

      <div class="card active-level-card" style="margin-top:10px">
        <div class="level-badge" style="background:${lvl.bgSoft}; color:${lvl.accent}">
          ${lvl.code}
        </div>
        <div class="level-info">
          <div class="level-top-row">
            <strong>${lvl.thaiTitle}</strong>
            <span class="level-en-sub">${lvl.title}</span>
          </div>
          <div class="level-prog-row">
            <div class="mini-track">
              <div class="mini-fill" style="width:${lvlStats.pct}%; background:${lvl.accent}"></div>
            </div>
            <span class="level-prog-txt">${lvlStats.pct}%</span>
          </div>
        </div>
        ${
          lvl.id === 'CUSTOM'
            ? `<button class="btn-secondary" id="btn-home-add-word"><i data-lucide="plus"></i> เพิ่ม</button>`
            : ''
        }
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>โหมดฝึก</h2>
        <span>${lvl.code}</span>
      </div>
      <div class="modes-grid">
        <button class="mode-card m-typing" data-mode="typing">
          <div class="mode-icon"><i data-lucide="keyboard"></i></div>
          <div class="mode-title">พิมพ์ตามคำ</div>
        </button>

        <button class="mode-card m-speak" data-mode="speak">
          <div class="mode-icon"><i data-lucide="mic"></i></div>
          <div class="mode-title">ฝึกพูด (ไมค์)</div>
        </button>

        <button class="mode-card m-cloze" data-mode="cloze">
          <div class="mode-icon"><i data-lucide="text-cursor-input"></i></div>
          <div class="mode-title">เติมประโยค</div>
        </button>

        <button class="mode-card m-flash" data-mode="flashcard">
          <div class="mode-icon"><i data-lucide="layers"></i></div>
          <div class="mode-title">แฟลชการ์ด</div>
        </button>

        <button class="mode-card m-listen" data-mode="listen">
          <div class="mode-icon"><i data-lucide="headphones"></i></div>
          <div class="mode-title">ฝึกฟัง</div>
        </button>

        <button class="mode-card m-speed" data-mode="speed">
          <div class="mode-icon"><i data-lucide="zap"></i></div>
          <div class="mode-title">สปีด 60 วิ</div>
        </button>
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>บทสนทนาจริง</h2>
        <span>จำลองสถานการณ์</span>
      </div>
      <div class="scenario-strip">
        ${DIALOGUE_SCENARIOS.map((sc) => {
          const locked = sc.pro && !state.isPro;
          return `
            <button class="scenario-card" data-scenario="${sc.id}">
              <div class="sc-banner sc-${sc.id}">
                <div class="sc-icon-wrap"><i data-lucide="${sc.icon}"></i></div>
                ${locked ? '<span class="pro-pill">PRO</span>' : `<span style="font-size:0.72rem;font-weight:800">${sc.level}</span>`}
              </div>
              <div class="sc-body">
                <strong>${sc.title}</strong>
                <span>${sc.enTitle}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  `;

  $('btn-quick-start').addEventListener('click', () => {
    appAudio.playTap();
    const due = getDueWords();
    if (due.length > 0) startSession('flashcard', null, due);
    else startSession('typing', state.selectedLevel);
  });

  $('btn-wotd-say').addEventListener('click', () => {
    appAudio.playPop();
    appAudio.speak(wotd.speak, false);
  });

  const addBtn = $('btn-home-add-word');
  if (addBtn) addBtn.addEventListener('click', openImportModal);

  root.querySelectorAll('.lvl-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playSwitch();
      const lvlId = btn.dataset.level;
      const target = CEFR_LEVELS.find((l) => l.id === lvlId);
      if (target?.pro && !state.isPro) {
        openProModal();
        return;
      }
      state.selectedLevel = lvlId;
      saveState(state);
      renderLearnTab();
    });
  });

  root.querySelectorAll('.mode-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playTap();
      const words = getWordsByLevel(state.selectedLevel, state.customWords);
      if (words.length === 0) {
        showToast('ยังไม่มีคำศัพท์ในคลังนี้ — กดเพิ่มคำก่อน');
        openImportModal();
        return;
      }
      startSession(btn.dataset.mode, state.selectedLevel);
    });
  });

  root.querySelectorAll('.scenario-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playTap();
      const sc = DIALOGUE_SCENARIOS.find((s) => s.id === btn.dataset.scenario);
      if (!sc) return;
      if (sc.pro && !state.isPro) {
        openProModal();
        return;
      }
      startRoleplaySession(sc);
    });
  });

  refreshIcons();
}

// =========================================================================
// TAB 2: DICTIONARY / LIBRARY + PERSONAL WORD IMPORTER
// =========================================================================
function renderLibraryTab() {
  const root = $('view-root');
  const all = getAllActiveWords();
  const q = libraryQuery.trim().toLowerCase();

  const list = all.filter((w) => {
    if (libraryFilter === 'SAVED') return state.bookmarks.includes(w.id);
    if (libraryFilter !== 'ALL' && w.level !== libraryFilter) return false;
    if (!q) return true;
    return (
      w.en.toLowerCase().includes(q) ||
      w.th.toLowerCase().includes(q) ||
      w.reading.toLowerCase().includes(q)
    );
  });

  const filters = [
    { id: 'ALL', label: `ทั้งหมด (${all.length})` },
    ...CEFR_LEVELS.map((l) => ({ id: l.id, label: l.code === 'MY' ? 'หนังสือ' : l.code })),
    { id: 'SAVED', label: `บันทึก (${state.bookmarks.length})` },
  ];

  root.innerHTML = `
    <div style="display:flex;gap:8px">
      <div class="search-box" style="flex:1">
        <i data-lucide="search"></i>
        <input type="text" id="dict-search-input" placeholder="ค้นหาคำศัพท์..." value="${libraryQuery.replace(/"/g, '&quot;')}" />
      </div>
      <button class="btn-primary" id="btn-open-import">
        <i data-lucide="plus"></i>
        <span>เพิ่มคำ</span>
      </button>
    </div>

    <div class="filter-chips">
      ${filters
        .map(
          (f) => `<button class="chip ${libraryFilter === f.id ? 'active' : ''}" data-filter="${f.id}">${f.label}</button>`
        )
        .join('')}
    </div>

    <div class="dict-list">
      ${
        list.length === 0
          ? `<div class="card" style="text-align:center;color:var(--ink-muted)">ไม่พบคำศัพท์</div>`
          : list
              .slice(0, 80)
              .map((w) => {
                const lvl = CEFR_LEVELS.find((l) => l.id === w.level) || CEFR_LEVELS[0];
                const saved = state.bookmarks.includes(w.id);
                const ret = getMemoryRetention(state.progress[w.id]);
                const isCustom = w.level === 'CUSTOM';
                return `
                  <div class="dict-row">
                    <div class="dict-main">
                      <div>
                        <div class="dict-word-line">
                          <span class="dict-en">${w.en}</span>
                          ${w.ipa ? `<span class="dict-ipa">${w.ipa}</span>` : ''}
                          <span class="dict-pos">${w.pos}</span>
                          <span class="dict-lvl" style="background:${lvl.bgSoft};color:${lvl.accent}">${lvl.code}</span>
                          ${ret > 0 ? `<span class="dict-ipa">ความจำ ${ret}%</span>` : ''}
                        </div>
                        <div class="dict-th">${w.th}</div>
                        ${w.reading && w.reading !== '-' ? `<div class="dict-reading">${w.reading}</div>` : ''}
                      </div>
                      <div class="dict-actions">
                        <button class="icon-btn btn-say" data-speak="${w.speak}" title="ฟังเสียง">
                          <i data-lucide="volume-2"></i>
                        </button>
                        <button class="icon-btn btn-star ${saved ? 'star-active' : ''}" data-wid="${w.id}" title="บันทึก">
                          <i data-lucide="star"></i>
                        </button>
                        ${
                          isCustom
                            ? `<button class="icon-btn btn-del-custom" data-wid="${w.id}" title="ลบ" style="color:var(--coral)"><i data-lucide="trash-2"></i></button>`
                            : ''
                        }
                      </div>
                    </div>
                    ${w.exEn ? `<div class="dict-ex"><strong>${w.exEn}</strong>${w.exTh}</div>` : ''}
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  $('btn-open-import').addEventListener('click', openImportModal);

  const input = $('dict-search-input');
  input.addEventListener('input', (e) => {
    libraryQuery = e.target.value;
    renderLibraryTab();
    const nextInput = $('dict-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(libraryQuery.length, libraryQuery.length);
    }
  });

  root.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playTap();
      libraryFilter = btn.dataset.filter;
      renderLibraryTab();
    });
  });

  root.querySelectorAll('.btn-say').forEach((btn) => {
    btn.addEventListener('click', () => appAudio.speak(btn.dataset.speak, false));
  });

  root.querySelectorAll('.btn-star').forEach((btn) => {
    btn.addEventListener('click', () => {
      const added = toggleBookmark(state, btn.dataset.wid);
      appAudio.playPop();
      showToast(added ? 'บันทึกแล้ว' : 'นำออกแล้ว');
      renderLibraryTab();
    });
  });

  root.querySelectorAll('.btn-del-custom').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeCustomWord(state, btn.dataset.wid);
      showToast('ลบคำศัพท์แล้ว');
      renderLibraryTab();
    });
  });

  refreshIcons();
}

// =========================================================================
// TAB 3: SM-2 DUE REVIEW
// =========================================================================
function renderReviewTab() {
  const root = $('view-root');
  const due = getDueWords();
  const saved = getAllActiveWords().filter((w) => state.bookmarks.includes(w.id));

  root.innerHTML = `
    <section class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h2 style="font-size:1rem">ถึงเวลาทวน (SM-2)</h2>
        <span style="font-size:0.82rem;color:var(--ink-secondary)">${due.length} คำ</span>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn-primary" id="btn-rev-flash" ${due.length === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''}>แฟลชการ์ด</button>
        <button class="btn-secondary" id="btn-rev-type" ${due.length === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''}>พิมพ์ตามคำ</button>
      </div>
    </section>

    <section class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h2 style="font-size:1rem">บันทึกไว้</h2>
        <span style="font-size:0.82rem;color:var(--ink-secondary)">${saved.length} คำ</span>
      </div>
      <button class="btn-secondary" id="btn-saved-flash" ${saved.length === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''}>เริ่มฝึก</button>
    </section>

    ${
      due.length > 0
        ? `
      <section class="dict-list">
        ${due
          .slice(0, 20)
          .map((w) => {
            const ret = getMemoryRetention(state.progress[w.id]);
            return `
              <div class="dict-row">
                <div class="dict-main">
                  <div>
                    <div class="dict-word-line">
                      <span class="dict-en">${w.en}</span>
                      <span class="dict-ipa">ความจำ ${ret}%</span>
                    </div>
                    <div class="dict-th">${w.th}</div>
                  </div>
                  <button class="icon-btn btn-say" data-speak="${w.speak}">
                    <i data-lucide="volume-2"></i>
                  </button>
                </div>
              </div>
            `;
          })
          .join('')}
      </section>
    `
        : ''
    }
  `;

  if (due.length > 0) {
    $('btn-rev-flash').addEventListener('click', () => startSession('flashcard', null, due));
    $('btn-rev-type').addEventListener('click', () => startSession('typing', null, due));
  }
  if (saved.length > 0) {
    $('btn-saved-flash').addEventListener('click', () => startSession('flashcard', null, saved));
  }
  root.querySelectorAll('.btn-say').forEach((btn) => {
    btn.addEventListener('click', () => appAudio.speak(btn.dataset.speak, false));
  });

  refreshIcons();
}

// =========================================================================
// TAB 4: PROFILE & SETTINGS
// =========================================================================
function renderProfileTab() {
  const root = $('view-root');
  const masteredCount = Object.values(state.progress).filter((p) => p.status === 'mastered').length;
  const accuracy =
    state.totalAttempts > 0 ? Math.round((state.totalCorrect / state.totalAttempts) * 100) : 0;

  root.innerHTML = `
    <div class="stats-grid">
      <div class="stat-box">
        <div class="stat-val">${masteredCount}</div>
        <div class="stat-lbl">จำแม่นแล้ว</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.streakDays} วัน</div>
        <div class="stat-lbl">สตรีค</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.bestSpeedScore}</div>
        <div class="stat-lbl">สปีดสูงสุด</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${accuracy}%</div>
        <div class="stat-lbl">แม่นยำ</div>
      </div>
    </div>

    <section class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
      <div style="display:flex;align-items:center;gap:10px">
        <span class="pro-pill" style="${state.isPro ? '' : 'background:var(--ink-muted)'}">
          ${state.isPro ? 'PRO' : 'FREE'}
        </span>
        <strong style="font-size:0.94rem">${state.isPro ? 'Lexi Pro' : 'แพ็กเกจฟรี'}</strong>
      </div>
      <button class="btn-primary" id="prof-open-pro">${state.isPro ? 'จัดการ' : 'อัปเกรด Pro'}</button>
    </section>

    <section class="card">
      <div class="settings-list">
        <div class="setting-row">
          <h4>ธีม</h4>
          <div class="seg-control">
            <button class="seg-btn ${state.theme === 'light' ? 'active' : ''}" data-theme-set="light">สว่าง</button>
            <button class="seg-btn ${state.theme === 'dark' ? 'active' : ''}" data-theme-set="dark">มืด</button>
          </div>
        </div>
        <div class="setting-row">
          <h4>สำเนียง</h4>
          <div class="seg-control">
            <button class="seg-btn ${state.accent === 'en-US' ? 'active' : ''}" data-accent-set="en-US">US</button>
            <button class="seg-btn ${state.accent === 'en-GB' ? 'active' : ''}" data-accent-set="en-GB">UK</button>
          </div>
        </div>
        <div class="setting-row">
          <h4>เป้าหมาย/วัน</h4>
          <div class="seg-control">
            ${[10, 15, 25]
              .map((n) => `<button class="seg-btn ${state.dailyGoal === n ? 'active' : ''}" data-goal-set="${n}">${n}</button>`)
              .join('')}
          </div>
        </div>
        <div class="setting-row">
          <h4>เสียงเอฟเฟกต์</h4>
          <div class="seg-control">
            <button class="seg-btn ${state.soundEnabled ? 'active' : ''}" data-sound-set="1">เปิด</button>
            <button class="seg-btn ${!state.soundEnabled ? 'active' : ''}" data-sound-set="0">ปิด</button>
          </div>
        </div>
        <div class="setting-row">
          <h4>รีเซ็ตข้อมูล</h4>
          <button class="btn-secondary" id="prof-reset-btn" style="color:var(--coral)">รีเซ็ต</button>
        </div>
      </div>
    </section>
  `;

  $('prof-open-pro').addEventListener('click', openProModal);
  root.querySelectorAll('[data-theme-set]').forEach((b) => {
    b.addEventListener('click', () => {
      state.theme = b.dataset.themeSet;
      saveState(state);
      applyThemeAndAudio();
      renderProfileTab();
    });
  });
  root.querySelectorAll('[data-accent-set]').forEach((b) => {
    b.addEventListener('click', () => {
      state.accent = b.dataset.accentSet;
      saveState(state);
      applyThemeAndAudio();
      appAudio.speak('Good morning', false);
      renderProfileTab();
    });
  });
  root.querySelectorAll('[data-goal-set]').forEach((b) => {
    b.addEventListener('click', () => {
      state.dailyGoal = Number(b.dataset.goalSet);
      saveState(state);
      renderProfileTab();
    });
  });
  root.querySelectorAll('[data-sound-set]').forEach((b) => {
    b.addEventListener('click', () => {
      state.soundEnabled = b.dataset.soundSet === '1';
      saveState(state);
      applyThemeAndAudio();
      renderProfileTab();
    });
  });
  $('prof-reset-btn').addEventListener('click', () => {
    state = createDefaultState();
    saveState(state);
    applyThemeAndAudio();
    syncHeaderAndNav();
    renderProfileTab();
    showToast('รีเซ็ตแล้ว');
  });

  refreshIcons();
}

function renderActiveTab() {
  syncHeaderAndNav();
  if (activeTab === 'learn') renderLearnTab();
  else if (activeTab === 'library') renderLibraryTab();
  else if (activeTab === 'review') renderReviewTab();
  else renderProfileTab();
}

// =========================================================================
// SESSION ENGINE (6 Practice Modes + Real-Life Roleplay)
// =========================================================================
function startSession(mode, levelId, customPool = null) {
  if (!state.isPro && state.hearts <= 0 && !['flashcard', 'typing', 'speak'].includes(mode)) {
    showToast('หัวใจหมด — ฝึกแฟลชการ์ดเติมหัวใจฟรี');
    openProModal();
    return;
  }

  let sourcePool = customPool || getWordsByLevel(levelId || state.selectedLevel, state.customWords);
  if (mode === 'cloze') {
    const withEx = sourcePool.filter((w) => w.exEn && w.exEn.toLowerCase().includes(w.en.toLowerCase()));
    sourcePool = withEx.length >= 4 ? withEx : BUILTIN_WORDS.filter((w) => w.exEn && w.exEn.toLowerCase().includes(w.en.toLowerCase()));
  }
  if (!sourcePool || sourcePool.length === 0) return;

  const sorted = [...sourcePool].sort((a, b) => {
    const da = isWordDue(state.progress[a.id]) ? -1 : state.progress[a.id]?.status === 'mastered' ? 1 : 0;
    const db = isWordDue(state.progress[b.id]) ? -1 : state.progress[b.id]?.status === 'mastered' ? 1 : 0;
    if (da !== db) return da - db;
    return Math.random() - 0.5;
  });

  const limit = mode === 'speed' ? Math.min(30, sorted.length) : Math.min(10, sorted.length);
  session = {
    mode,
    levelId: levelId || 'REVIEW',
    deck: sorted.slice(0, limit),
    allPool: sourcePool.length >= 4 ? sourcePool : getAllActiveWords(),
    index: 0,
    correct: 0,
    score: 0,
    combo: 0,
    timeLeft: 60,
    speedInterval: null,
    advanceTimer: null,
    activeRec: null,
    flipped: false,
    answered: false,
  };

  $('session-view').classList.remove('hidden');
  if (mode === 'speed') {
    session.speedInterval = setInterval(() => {
      if (!session) return;
      session.timeLeft--;
      const el = $('speed-timer-val');
      if (el) el.textContent = `${session.timeLeft}s`;
      if (session.timeLeft <= 0) {
        clearInterval(session.speedInterval);
        renderSessionSummary();
      }
    }, 1000);
  }
  renderSessionStep();
}

function startRoleplaySession(scenario) {
  session = {
    mode: 'roleplay',
    scenario,
    deck: scenario.turns,
    index: 0,
    correct: 0,
    activeRec: null,
    advanceTimer: null,
  };
  $('session-view').classList.remove('hidden');
  renderSessionStep();
}

function closeSession() {
  if (session?.advanceTimer) clearTimeout(session.advanceTimer);
  if (session?.speedInterval) clearInterval(session.speedInterval);
  if (session?.activeRec) {
    try { session.activeRec.abort(); } catch {}
  }
  session = null;
  $('session-view').classList.add('hidden');
  renderActiveTab();
}

function updateSessionHeader() {
  if (!session) return;
  const total = session.deck.length;
  const pct = Math.round((session.index / total) * 100);
  $('session-progress-fill').style.width = `${pct}%`;
  $('session-count').textContent = `${Math.min(session.index + 1, total)} / ${total}`;
  $('session-hearts').innerHTML = `<i data-lucide="heart"></i> ${state.isPro ? '∞' : state.hearts}`;
  refreshIcons();
}

function renderSessionStep() {
  if (!session) return;
  updateSessionHeader();
  if (session.index >= session.deck.length) {
    renderSessionSummary();
    return;
  }

  const item = session.deck[session.index];
  switch (session.mode) {
    case 'flashcard': renderFlashcardStep(item); break;
    case 'typing':    renderCopyTypingStep(item); break;
    case 'speak':     renderSpeakingStep(item); break;
    case 'cloze':     renderClozeStep(item); break;
    case 'listen':    renderListenStep(item); break;
    case 'speed':     renderSpeedStep(item); break;
    case 'roleplay':  renderRoleplayStep(item); break;
  }
}

// --- MODE 1: SM-2 FLASHCARD ---
function renderFlashcardStep(w) {
  const body = $('session-body');
  session.flipped = false;
  const iv = previewIntervals(state.progress[w.id]);

  body.innerHTML = `
    <div class="flashcard-scene" id="fc-scene">
      <div class="flashcard-inner" id="fc-inner">
        <div class="fc-face fc-front">
          <span class="dict-pos">${w.pos} · ${w.level}</span>
          <div class="fc-word">${w.en}</div>
          ${w.ipa ? `<div class="fc-ipa">${w.ipa}</div>` : ''}
          <div class="fc-reading">${w.reading}</div>
          <div class="audio-controls">
            <button class="btn-secondary" id="fc-say-normal"><i data-lucide="volume-2"></i> ปกติ</button>
            <button class="btn-secondary" id="fc-say-slow"><i data-lucide="gauge"></i> ช้า</button>
          </div>
          <div class="fc-hint">แตะเพื่อพลิก</div>
        </div>
        <div class="fc-face fc-back">
          <span class="dict-pos">${w.en}</span>
          <div class="fc-th">${w.th}</div>
          ${w.exEn ? `<div class="fc-example"><strong>${w.exEn}</strong><span>${w.exTh}</span></div>` : ''}
          <div class="audio-controls">
            <button class="btn-secondary" id="fc-say-ex"><i data-lucide="volume-2"></i> ฟังเสียง</button>
          </div>
        </div>
      </div>
    </div>

    <div class="sm2-actions">
      <button class="btn-sm2 again" data-q="1"><strong>ลืม</strong><span>${iv.again}</span></button>
      <button class="btn-sm2 hard"  data-q="3"><strong>ยาก</strong><span>${iv.hard}</span></button>
      <button class="btn-sm2 good"  data-q="4"><strong>จำได้</strong><span>${iv.good}</span></button>
      <button class="btn-sm2 easy"  data-q="5"><strong>ง่าย</strong><span>${iv.easy}</span></button>
    </div>
  `;

  appAudio.speak(w.speak, false);
  $('fc-scene').addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    session.flipped = !session.flipped;
    $('fc-inner').classList.toggle('flipped', session.flipped);
    appAudio.playFlip();
  });
  $('fc-say-normal').addEventListener('click', () => appAudio.speak(w.speak, false));
  $('fc-say-slow').addEventListener('click', () => appAudio.speak(w.speak, true));
  $('fc-say-ex').addEventListener('click', () => appAudio.speak(w.exEn || w.speak, false));

  body.querySelectorAll('.btn-sm2').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = Number(btn.dataset.q);
      recordSM2Result(state, w.id, q);
      if (q >= 3) {
        session.correct++;
        appAudio.playSuccess();
      } else {
        appAudio.playTap();
      }
      if (!state.isPro && state.hearts < 5) {
        state.hearts = Math.min(5, state.hearts + 1);
        saveState(state);
      }
      session.index++;
      renderSessionStep();
    });
  });

  refreshIcons();
}

// --- MODE 2: GUIDED COPY-TYPING ---
function renderCopyTypingStep(w) {
  const body = $('session-body');
  const target = w.en;
  const targetLower = target.toLowerCase();
  let typedLen = 0;
  let completed = false;

  const renderChars = (wrongFlash = false) => {
    const el = $('copy-word-display');
    if (!el) return;
    el.classList.toggle('complete', completed);
    el.innerHTML = target
      .split('')
      .map((ch, idx) => {
        const isSpace = ch === ' ';
        let cls = 'cw-char';
        if (isSpace) cls += ' space';
        if (idx < typedLen) cls += ' done';
        else if (idx === typedLen && !completed) cls += wrongFlash ? ' wrong' : ' curr';
        return `<span class="${cls}">${isSpace ? '&nbsp;' : ch}</span>`;
      })
      .join('');
  };

  body.innerHTML = `
    <div class="prompt-card">
      <span class="dict-pos">${w.pos} · ${w.level}</span>
      <div class="copy-word-display" id="copy-word-display"></div>
      <div class="fc-th" style="font-size:1.25rem">${w.th}</div>
      <div class="fc-ipa">${w.ipa ? `${w.ipa} · ` : ''}${w.reading}</div>
      ${w.exEn ? `<div class="fc-example"><strong>${w.exEn}</strong><span>${w.exTh}</span></div>` : ''}
    </div>
    <input class="copy-type-input" id="copy-type-input" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="พิมพ์ตามตัวอักษร..." />
  `;

  renderChars(false);
  const inp = $('copy-type-input');
  inp.focus();

  inp.addEventListener('input', () => {
    if (completed) return;
    const raw = inp.value;
    if (!raw) return;

    const expectedPrefix = targetLower.slice(0, typedLen);
    let candidate = raw.toLowerCase();
    if (candidate.startsWith(expectedPrefix)) candidate = candidate.slice(expectedPrefix.length);

    let hadWrong = false;
    for (const ch of candidate) {
      if (typedLen >= targetLower.length) break;
      while (typedLen < targetLower.length && /[,.'-]/.test(targetLower[typedLen]) && ch !== targetLower[typedLen]) {
        typedLen++;
      }
      if (ch === targetLower[typedLen]) {
        typedLen++;
        appAudio.playMechKey();
      } else {
        hadWrong = true;
        appAudio.playMechError();
        break;
      }
    }

    inp.value = target.slice(0, typedLen);
    renderChars(hadWrong);

    if (typedLen >= targetLower.length) {
      completed = true;
      inp.disabled = true;
      renderChars(false);
      recordSM2Result(state, w.id, 4);
      session.correct++;
      updateSessionHeader();
      appAudio.playMechEnter();
      setTimeout(() => appAudio.speak(w.speak, false), 140);
      session.advanceTimer = setTimeout(() => {
        if (!session) return;
        session.index++;
        renderSessionStep();
      }, 1050);
    }
  });

  refreshIcons();
}

// --- MODE 3: REAL MICROPHONE SPEAKING & PRONUNCIATION SCORING ---
function renderSpeakingStep(w) {
  const body = $('session-body');
  const phrase = w.exEn || w.en;
  const supported = isSpeechRecognitionSupported();

  body.innerHTML = `
    <div class="prompt-card">
      <span class="dict-pos">ฝึกออกเสียง · ${w.level}</span>
      <div class="fc-word" style="font-size:${w.exEn ? '1.35rem' : '1.9rem'}">${phrase}</div>
      <div class="fc-th" style="font-size:1rem;color:var(--ink-secondary)">${w.exTh || w.th}</div>
      <div class="audio-controls">
        <button class="btn-secondary" id="sp-listen"><i data-lucide="volume-2"></i> ฟังต้นแบบ</button>
        <button class="btn-secondary" id="sp-slow"><i data-lucide="gauge"></i> ช้า</button>
      </div>
      <div style="margin-top:14px">
        <button class="mic-btn" id="sp-mic" ${!supported ? 'disabled style="opacity:0.4"' : ''}>
          <i data-lucide="mic"></i>
        </button>
      </div>
      <div id="sp-status" style="font-size:0.82rem;color:var(--ink-muted);margin-top:4px">
        ${supported ? 'แตะไมค์แล้วพูดออกเสียง' : 'เบราว์เซอร์นี้ไม่รองรับไมค์ (แนะนำ Chrome/Edge)'}
      </div>
      <div id="sp-result"></div>
    </div>

    <div style="display:flex;justify-content:flex-end">
      <button class="btn-secondary" id="sp-skip">ข้ามคำนี้</button>
    </div>
  `;

  appAudio.speak(phrase, false);
  $('sp-listen').addEventListener('click', () => appAudio.speak(phrase, false));
  $('sp-slow').addEventListener('click', () => appAudio.speak(phrase, true));
  $('sp-skip').addEventListener('click', () => {
    session.index++;
    renderSessionStep();
  });

  if (supported) {
    $('sp-mic').addEventListener('click', () => {
      const btn = $('sp-mic');
      btn.classList.add('recording');
      $('sp-status').textContent = 'กำลังฟัง...';
      session.activeRec = listenOnce({
        lang: state.accent,
        onResult: (alts) => {
          btn.classList.remove('recording');
          let best = { score: 0, passed: false, words: [] };
          let bestText = alts[0] || '';
          for (const a of alts) {
            const sc = scorePronunciation(phrase, a);
            if (sc.score >= best.score) {
              best = sc;
              bestText = a;
            }
          }
          $('sp-status').textContent = `ได้ยินว่า: "${bestText}" · ความชัด ${best.score}%`;
          $('sp-result').innerHTML = `
            <div class="spoken-chips">
              ${best.words.map((wd) => `<span class="sp-chip ${wd.hit ? 'hit' : 'miss'}">${wd.word}</span>`).join('')}
            </div>
          `;
          if (best.passed) {
            recordSM2Result(state, w.id, best.score >= 90 ? 5 : 4);
            session.correct++;
            appAudio.playSuccess();
            session.advanceTimer = setTimeout(() => {
              if (!session) return;
              session.index++;
              renderSessionStep();
            }, 1150);
          } else {
            appAudio.playError();
          }
        },
        onError: (msg) => {
          btn.classList.remove('recording');
          $('sp-status').textContent = msg;
        },
        onEnd: () => {
          btn.classList.remove('recording');
        },
      });
    });
  }

  refreshIcons();
}

// --- MODE 4: CLOZE SENTENCE CONTEXT ---
function renderClozeStep(w) {
  const body = $('session-body');
  session.answered = false;

  const escaped = w.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const blanked = w.exEn.replace(new RegExp(escaped, 'i'), '______');
  const distractors = session.allPool
    .filter((i) => i.id !== w.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const opts = [w, ...distractors].sort(() => Math.random() - 0.5);

  body.innerHTML = `
    <div class="prompt-card">
      <span class="dict-pos">เติมคำในประโยค · ${w.level}</span>
      <div class="fc-word" style="font-size:1.35rem;line-height:1.45">${blanked}</div>
      <div class="fc-th" style="font-size:0.95rem;color:var(--ink-secondary)">${w.exTh}</div>
    </div>

    <div class="quiz-options">
      ${opts.map((o) => `<button class="quiz-opt" data-oid="${o.id}"><strong>${o.en}</strong></button>`).join('')}
    </div>

    <div id="cloze-fb"></div>
  `;

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.answered) return;
      session.answered = true;
      const ok = btn.dataset.oid === w.id;
      body.querySelectorAll('.quiz-opt').forEach((b) => {
        b.disabled = true;
        if (b.dataset.oid === w.id) b.classList.add('correct');
        else if (b === btn && !ok) b.classList.add('wrong');
      });

      recordSM2Result(state, w.id, ok ? 4 : 1);
      if (ok) {
        session.correct++;
        appAudio.playSuccess();
      } else {
        appAudio.playError();
      }
      appAudio.speak(w.exEn, false);
      updateSessionHeader();

      $('cloze-fb').innerHTML = `
        <div class="feedback-bar ${ok ? 'ok' : 'no'}">
          <div class="fb-text">
            <strong>${ok ? 'ถูกต้อง +10 XP' : `${w.en} (${w.th})`}</strong>
            <span>${w.exEn}</span>
          </div>
          <button class="btn-primary" id="btn-c-next">ถัดไป</button>
        </div>
      `;
      $('btn-c-next').addEventListener('click', () => {
        session.index++;
        renderSessionStep();
      });
    });
  });

  refreshIcons();
}

// --- MODE 5: LISTENING ---
function renderListenStep(w) {
  const body = $('session-body');
  session.answered = false;
  const distractors = session.allPool.filter((i) => i.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 3);
  const opts = [w, ...distractors].sort(() => Math.random() - 0.5);

  body.innerHTML = `
    <div class="prompt-card">
      <button class="listen-big-btn" id="q-listen-big"><i data-lucide="volume-2"></i></button>
      <button class="btn-secondary" id="q-listen-slow" style="margin-top:6px"><i data-lucide="gauge"></i> ช้า 0.7x</button>
    </div>
    <div class="quiz-options">
      ${opts
        .map(
          (o) => `<button class="quiz-opt" data-oid="${o.id}"><strong>${o.en}</strong><br><span style="font-size:0.78rem;color:var(--ink-secondary)">${o.th}</span></button>`
        )
        .join('')}
    </div>
    <div id="listen-fb"></div>
  `;

  appAudio.speak(w.speak, false);
  $('q-listen-big').addEventListener('click', () => appAudio.speak(w.speak, false));
  $('q-listen-slow').addEventListener('click', () => appAudio.speak(w.speak, true));

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.answered) return;
      session.answered = true;
      const ok = btn.dataset.oid === w.id;
      body.querySelectorAll('.quiz-opt').forEach((b) => {
        b.disabled = true;
        if (b.dataset.oid === w.id) b.classList.add('correct');
        else if (b === btn && !ok) b.classList.add('wrong');
      });
      recordSM2Result(state, w.id, ok ? 4 : 1);
      if (ok) {
        session.correct++;
        appAudio.playSuccess();
      } else {
        appAudio.playError();
      }
      updateSessionHeader();

      $('listen-fb').innerHTML = `
        <div class="feedback-bar ${ok ? 'ok' : 'no'}">
          <div class="fb-text">
            <strong>${ok ? 'ถูกต้อง +10 XP' : `${w.en} — ${w.th}`}</strong>
            <span>${w.exEn || w.reading}</span>
          </div>
          <button class="btn-primary" id="btn-l-next">ถัดไป</button>
        </div>
      `;
      $('btn-l-next').addEventListener('click', () => {
        session.index++;
        renderSessionStep();
      });
    });
  });

  refreshIcons();
}

// --- MODE 6: 60-SECOND SPEED DRILL ---
function renderSpeedStep(w) {
  const body = $('session-body');
  const distractors = session.allPool.filter((i) => i.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 3);
  const opts = [w, ...distractors].sort(() => Math.random() - 0.5);

  body.innerHTML = `
    <div class="speed-bar">
      <span>คะแนน ${session.score} · คอมโบ x${Math.max(1, session.combo)}</span>
      <span class="speed-timer" id="speed-timer-val">${session.timeLeft}s</span>
    </div>

    <div class="prompt-card">
      <div class="fc-word" style="font-size:1.85rem">${w.en}</div>
      ${w.ipa ? `<div class="fc-ipa">${w.ipa}</div>` : ''}
    </div>

    <div class="quiz-options">
      ${opts.map((o) => `<button class="quiz-opt" data-oid="${o.id}">${o.th}</button>`).join('')}
    </div>
  `;

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ok = btn.dataset.oid === w.id;
      if (ok) {
        session.combo++;
        session.correct++;
        session.score += 10 + Math.min(20, session.combo * 2);
        recordSM2Result(state, w.id, 4);
        appAudio.playSuccess();
      } else {
        session.combo = 0;
        recordSM2Result(state, w.id, 1);
        appAudio.playError();
      }
      if (session.score > state.bestSpeedScore) {
        state.bestSpeedScore = session.score;
        saveState(state);
      }
      session.index++;
      renderSessionStep();
    });
  });

  refreshIcons();
}

// --- ROLEPLAY DIALOGUE SESSION ---
function renderRoleplayStep(turn) {
  const body = $('session-body');
  const choices = [...turn.choices].sort(() => Math.random() - 0.5);
  const micOk = isSpeechRecognitionSupported();

  body.innerHTML = `
    <div class="chat-bubble npc">
      <div class="chat-en">${turn.npc}</div>
      <div class="chat-th">${turn.npcTh}</div>
      <button class="btn-secondary" id="rp-npc-say" style="margin-top:8px;padding:5px 10px;font-size:0.76rem">
        <i data-lucide="volume-2"></i> ฟัง
      </button>
    </div>

    <div class="card" style="padding:14px 16px">
      <div style="font-size:0.76rem;color:var(--ink-muted);font-weight:700">เป้าหมายการตอบ</div>
      <div style="font-size:0.94rem;font-weight:700;margin-top:2px">${turn.promptTh}</div>
    </div>

    <div style="display:flex;flex-direction:column;gap:8px">
      ${choices
        .map(
          (ch) => `<button class="quiz-opt rp-choice" data-text="${ch.replace(/"/g, '&quot;')}">${ch}</button>`
        )
        .join('')}
    </div>

    ${
      micOk
        ? `<div style="text-align:center;margin-top:4px">
            <button class="btn-secondary" id="rp-mic-btn"><i data-lucide="mic"></i> หรือพูดตอบด้วยไมค์</button>
            <div id="rp-mic-msg" style="font-size:0.78rem;color:var(--ink-muted);margin-top:4px"></div>
          </div>`
        : ''
    }
  `;

  appAudio.speak(turn.npc, false);
  $('rp-npc-say').addEventListener('click', () => appAudio.speak(turn.npc, false));

  const succeed = () => {
    session.correct++;
    state.xp += 15;
    state.todayCount += 1;
    saveState(state);
    appAudio.playSuccess();
    appAudio.speak(turn.answer, false);
    session.advanceTimer = setTimeout(() => {
      if (!session) return;
      session.index++;
      renderSessionStep();
    }, 1100);
  };

  body.querySelectorAll('.rp-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ok = btn.dataset.text === turn.answer;
      btn.classList.add(ok ? 'correct' : 'wrong');
      if (ok) {
        body.querySelectorAll('.rp-choice').forEach((b) => (b.disabled = true));
        succeed();
      } else {
        appAudio.playError();
      }
    });
  });

  const micBtn = $('rp-mic-btn');
  if (micBtn) {
    micBtn.addEventListener('click', () => {
      $('rp-mic-msg').textContent = 'กำลังฟัง...';
      session.activeRec = listenOnce({
        lang: state.accent,
        onResult: (alts) => {
          let best = { score: 0 };
          for (const a of alts) {
            const sc = scorePronunciation(turn.answer, a);
            if (sc.score > best.score) best = sc;
          }
          $('rp-mic-msg').textContent = `ความตรง ${best.score}%`;
          if (best.score >= 55) succeed();
          else appAudio.playError();
        },
        onError: (m) => ($('rp-mic-msg').textContent = m),
      });
    });
  }

  refreshIcons();
}

function renderSessionSummary() {
  if (session?.speedInterval) clearInterval(session.speedInterval);
  $('session-progress-fill').style.width = '100%';
  appAudio.playComplete();

  const total = session.deck.length;
  const pct = Math.round((session.correct / Math.max(1, total)) * 100);
  const xpGain = session.mode === 'speed' ? session.score : session.correct * 10;

  $('session-body').innerHTML = `
    <div class="summary-card">
      <div class="summary-badge"><i data-lucide="award"></i></div>
      <h2>${session.mode === 'speed' ? `ทำได้ ${session.score} คะแนน` : 'ฝึกจบแล้ว'}</h2>
      <div class="summary-stats">
        <div class="sum-pill"><strong>${pct}%</strong><span>แม่นยำ</span></div>
        <div class="sum-pill"><strong>+${xpGain}</strong><span>XP</span></div>
        <div class="sum-pill"><strong>${state.streakDays} วัน</strong><span>สตรีค</span></div>
      </div>
      <div style="display:flex;gap:10px;width:100%;margin-top:6px">
        <button class="btn-secondary" id="sum-retry" style="flex:1">ฝึกอีกครั้ง</button>
        <button class="btn-primary" id="sum-done" style="flex:1">เสร็จสิ้น</button>
      </div>
    </div>
  `;

  $('sum-retry').addEventListener('click', () => {
    if (session.mode === 'roleplay') {
      startRoleplaySession(session.scenario);
    } else {
      const { mode, levelId } = session;
      startSession(mode, levelId === 'REVIEW' ? null : levelId, levelId === 'REVIEW' ? getDueWords() : null);
    }
  });
  $('sum-done').addEventListener('click', closeSession);
  refreshIcons();
}

// =========================================================================
// PERSONAL DECK & SMART ARTICLE WORD IMPORTER
// =========================================================================
function openImportModal() {
  $('import-modal').classList.remove('hidden');
  refreshIcons();
}

function closeImportModal() {
  $('import-modal').classList.add('hidden');
}

$('btn-import-close').addEventListener('click', closeImportModal);
$('import-modal').addEventListener('click', (e) => {
  if (e.target === $('import-modal')) closeImportModal();
});

$('imp-tab-single').addEventListener('click', () => {
  $('imp-tab-single').classList.add('active');
  $('imp-tab-bulk').classList.remove('active');
  $('imp-single-form').classList.remove('hidden');
  $('imp-bulk-wrap').classList.add('hidden');
});

$('imp-tab-bulk').addEventListener('click', () => {
  $('imp-tab-bulk').classList.add('active');
  $('imp-tab-single').classList.remove('active');
  $('imp-bulk-wrap').classList.remove('hidden');
  $('imp-single-form').classList.add('hidden');
});

$('imp-single-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const added = addCustomWord(state, {
    en: $('imp-en').value,
    th: $('imp-th').value,
    exEn: $('imp-ex').value,
  });
  if (!added) return;
  $('imp-en').value = '';
  $('imp-th').value = '';
  $('imp-ex').value = '';
  closeImportModal();
  appAudio.playSuccess();
  showToast(`เพิ่ม "${added.en}" แล้ว`);
  state.selectedLevel = 'CUSTOM';
  saveState(state);
  renderActiveTab();
});

$('btn-imp-bulk-run').addEventListener('click', () => {
  const raw = $('imp-bulk-text').value.trim();
  if (!raw) return;

  let addedCount = 0;
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // 1. Parse explicit "word = meaning" or "word - meaning" lines
  for (const line of lines) {
    const m = line.match(/^([A-Za-z][A-Za-z\s'-]{0,40})\s*(?:=|:|-|\t)\s*(.+)$/);
    if (m) {
      addCustomWord(state, { en: m[1].trim(), th: m[2].trim() });
      addedCount++;
    }
  }

  // 2. If user pasted an English article/paragraph, extract matching dictionary words automatically!
  if (addedCount === 0) {
    const tokens = new Set((raw.toLowerCase().match(/[a-z]{4,}/g) || []));
    const existingEn = new Set(state.customWords.map((w) => w.en.toLowerCase()));
    for (const w of BUILTIN_WORDS) {
      if (tokens.has(w.en.toLowerCase()) && !existingEn.has(w.en.toLowerCase())) {
        addCustomWord(state, { en: w.en, th: w.th, reading: w.reading, exEn: w.exEn, pos: w.pos });
        existingEn.add(w.en.toLowerCase());
        addedCount++;
      }
    }
  }

  if (addedCount > 0) {
    $('imp-bulk-text').value = '';
    closeImportModal();
    appAudio.playSuccess();
    state.selectedLevel = 'CUSTOM';
    saveState(state);
    showToast(`นำเข้า ${addedCount} คำสำเร็จ`);
    renderActiveTab();
  } else {
    showToast('ใช้รูปแบบ word = คำแปล หรือวางบทความภาษาอังกฤษ');
  }
});

// =========================================================================
// PRO MODAL & GLOBAL NAV
// =========================================================================
function openProModal() {
  $('btn-toggle-demo-pro').textContent = state.isPro ? 'กลับไปใช้แบบฟรี' : 'ทดลองใช้ Pro ฟรี';
  $('pro-modal').classList.remove('hidden');
  refreshIcons();
}

function closeProModal() {
  $('pro-modal').classList.add('hidden');
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    appAudio.playSwitch();
    activeTab = btn.dataset.tab;
    renderActiveTab();
  });
});

$('btn-session-close').addEventListener('click', closeSession);
$('hdr-pro-btn').addEventListener('click', openProModal);
$('rail-pro-btn').addEventListener('click', openProModal);
$('btn-pro-close').addEventListener('click', closeProModal);
$('pro-modal').addEventListener('click', (e) => {
  if (e.target === $('pro-modal')) closeProModal();
});
$('hdr-hearts-btn').addEventListener('click', () => {
  showToast(state.isPro ? 'หัวใจไม่จำกัด' : `หัวใจ ${state.hearts}/5`);
});

$('btn-toggle-demo-pro').addEventListener('click', () => {
  state.isPro = !state.isPro;
  if (state.isPro) state.hearts = 5;
  saveState(state);
  closeProModal();
  appAudio.playComplete();
  showToast(state.isPro ? 'เปิด Lexi Pro แล้ว' : 'สลับเป็นแบบฟรีแล้ว');
  renderActiveTab();
});

applyThemeAndAudio();
renderActiveTab();
