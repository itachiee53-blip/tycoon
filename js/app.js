import { CEFR_LEVELS, ALL_WORDS, getWordsByLevel } from './vocabDB.js';
import {
  loadState,
  saveState,
  createDefaultState,
  recordWordResult,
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
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2000);
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function getReviewWords() {
  return ALL_WORDS.filter((w) => {
    const p = state.progress[w.id];
    return p && (p.status === 'learning' || (p.wrong > 0 && p.status !== 'mastered'));
  });
}

function syncHeaderAndNav() {
  $('hdr-streak').textContent = state.streakDays || 0;
  $('hdr-hearts').textContent = state.isPro ? '∞' : state.hearts;

  const proBtn = $('hdr-pro-btn');
  proBtn.classList.toggle('active', state.isPro);
  $('hdr-pro-label').textContent = state.isPro ? 'PRO' : 'Pro';

  $('rail-pro-status').textContent = state.isPro ? 'Lexi Pro' : 'อัปเกรด Pro';
  $('rail-pro-desc').textContent = state.isPro ? 'เปิดครบ A1–C2' : 'ปลดล็อก B2–C2';

  const revCount = getReviewWords().length;
  ['rail-review-badge', 'mob-review-badge'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.textContent = revCount;
    el.classList.toggle('hidden', revCount === 0);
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
// TAB 1: LEARN HOME (Clean, Spacious, Zero Clutter)
// =========================================================================
function renderLearnTab() {
  const root = $('view-root');
  const lvl = CEFR_LEVELS.find((l) => l.id === state.selectedLevel) || CEFR_LEVELS[0];
  const lvlWords = getWordsByLevel(lvl.id);
  const lvlStats = getLevelStats(state, lvlWords);

  const pctGoal = Math.min(100, Math.round((state.todayCount / state.dailyGoal) * 100));
  const circ = 2 * Math.PI * 26;
  const dashOffset = circ * (1 - pctGoal / 100);

  root.innerHTML = `
    <section class="card goal-card">
      <div class="goal-left">
        <div class="ring-wrap">
          <svg viewBox="0 0 64 64">
            <circle class="ring-bg" cx="32" cy="32" r="26"></circle>
            <circle class="ring-fg" cx="32" cy="32" r="26"
              stroke-dasharray="${circ.toFixed(1)}"
              stroke-dashoffset="${dashOffset.toFixed(1)}"></circle>
          </svg>
          <div class="ring-val">${pctGoal}%</div>
        </div>
        <div class="goal-info">
          <h1>วันนี้ ${state.todayCount} / ${state.dailyGoal} คำ</h1>
          <p>${lvl.code} · ${lvl.thaiTitle}</p>
        </div>
      </div>
      <button class="btn-primary" id="btn-quick-start">
        <i data-lucide="play"></i>
        <span>เริ่มฝึก</span>
      </button>
    </section>

    <section>
      <div class="section-head">
        <h2>ระดับ CEFR</h2>
        <span>${lvlStats.mastered}/${lvlStats.total} คำ</span>
      </div>

      <div class="level-pills" role="tablist">
        ${CEFR_LEVELS.map((item) => {
          const locked = item.pro && !state.isPro;
          const active = item.id === lvl.id;
          return `
            <button class="lvl-pill ${active ? 'active' : ''}" data-level="${item.id}">
              <span>${item.code === 'MY' ? 'หนังสือ' : item.code}</span>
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
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>เลือกโหมดฝึก</h2>
        <span>${lvl.code}</span>
      </div>
      <div class="modes-grid">
        <button class="mode-card" data-mode="flashcard">
          <div class="mode-icon"><i data-lucide="layers"></i></div>
          <div class="mode-title">แฟลชการ์ด</div>
        </button>

        <button class="mode-card" data-mode="quiz">
          <div class="mode-icon"><i data-lucide="check-square"></i></div>
          <div class="mode-title">ควิซ 4 ตัวเลือก</div>
        </button>

        <button class="mode-card" data-mode="listen">
          <div class="mode-icon"><i data-lucide="headphones"></i></div>
          <div class="mode-title">ฝึกฟังเสียง</div>
        </button>

        <button class="mode-card" data-mode="typing">
          <div class="mode-icon"><i data-lucide="keyboard"></i></div>
          <div class="mode-title">พิมพ์ตามคำ</div>
        </button>
      </div>
    </section>
  `;

  $('btn-quick-start').addEventListener('click', () => {
    appAudio.playTap();
    startSession('quiz', state.selectedLevel);
  });

  root.querySelectorAll('.lvl-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playTap();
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
      startSession(btn.dataset.mode, state.selectedLevel);
    });
  });

  refreshIcons();
}

// =========================================================================
// TAB 2: DICTIONARY / LIBRARY
// =========================================================================
function renderLibraryTab() {
  const root = $('view-root');
  const q = libraryQuery.trim().toLowerCase();

  const list = ALL_WORDS.filter((w) => {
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
    { id: 'ALL', label: 'ทั้งหมด' },
    ...CEFR_LEVELS.map((l) => ({ id: l.id, label: l.code === 'MY' ? 'หนังสือ' : l.code })),
    { id: 'SAVED', label: `บันทึก (${state.bookmarks.length})` },
  ];

  root.innerHTML = `
    <div class="search-box">
      <i data-lucide="search"></i>
      <input type="text" id="dict-search-input" placeholder="ค้นหาคำศัพท์..." value="${libraryQuery.replace(/"/g, '&quot;')}" />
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
                return `
                  <div class="dict-row">
                    <div class="dict-main">
                      <div>
                        <div class="dict-word-line">
                          <span class="dict-en">${w.en}</span>
                          ${w.ipa ? `<span class="dict-ipa">${w.ipa}</span>` : ''}
                          <span class="dict-pos">${w.pos}</span>
                          <span class="dict-lvl" style="background:${lvl.bgSoft};color:${lvl.accent}">${lvl.code}</span>
                        </div>
                        <div class="dict-th">${w.th}</div>
                        <div class="dict-reading">${w.reading}</div>
                      </div>
                      <div class="dict-actions">
                        <button class="icon-btn btn-say" data-speak="${w.speak}" title="ฟังเสียง">
                          <i data-lucide="volume-2"></i>
                        </button>
                        <button class="icon-btn btn-star ${saved ? 'star-active' : ''}" data-wid="${w.id}" title="บันทึก">
                          <i data-lucide="star"></i>
                        </button>
                      </div>
                    </div>
                    ${
                      w.exEn
                        ? `<div class="dict-ex"><strong>${w.exEn}</strong>${w.exTh}</div>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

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
      appAudio.playTap();
      showToast(added ? 'บันทึกแล้ว' : 'นำออกแล้ว');
      renderLibraryTab();
    });
  });

  refreshIcons();
}

// =========================================================================
// TAB 3: REVIEW (Compact & Direct)
// =========================================================================
function renderReviewTab() {
  const root = $('view-root');
  const weak = getReviewWords();
  const saved = ALL_WORDS.filter((w) => state.bookmarks.includes(w.id));

  root.innerHTML = `
    <section class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h2 style="font-size:1rem">ต้องทบทวน</h2>
        <span style="font-size:0.82rem;color:var(--ink-secondary)">${weak.length} คำ</span>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn-primary" id="btn-rev-flash" ${weak.length === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''}>
          แฟลชการ์ด
        </button>
        <button class="btn-secondary" id="btn-rev-type" ${weak.length === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''}>
          พิมพ์ตามคำ
        </button>
      </div>
    </section>

    <section class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h2 style="font-size:1rem">บันทึกไว้</h2>
        <span style="font-size:0.82rem;color:var(--ink-secondary)">${saved.length} คำ</span>
      </div>
      <button class="btn-secondary" id="btn-saved-flash" ${saved.length === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed"' : ''}>
        เริ่มฝึก
      </button>
    </section>

    ${
      weak.length > 0
        ? `
      <section class="dict-list">
        ${weak
          .slice(0, 20)
          .map(
            (w) => `
          <div class="dict-row">
            <div class="dict-main">
              <div>
                <div class="dict-word-line">
                  <span class="dict-en">${w.en}</span>
                  <span class="dict-pos">${w.pos}</span>
                </div>
                <div class="dict-th">${w.th}</div>
              </div>
              <button class="icon-btn btn-say" data-speak="${w.speak}">
                <i data-lucide="volume-2"></i>
              </button>
            </div>
          </div>
        `
          )
          .join('')}
      </section>
    `
        : ''
    }
  `;

  if (weak.length > 0) {
    $('btn-rev-flash').addEventListener('click', () => startSession('flashcard', null, weak));
    $('btn-rev-type').addEventListener('click', () => startSession('typing', null, weak));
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
// TAB 4: PROFILE & MINIMALIST SETTINGS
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
        <div class="stat-lbl">จำได้แล้ว</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.streakDays} วัน</div>
        <div class="stat-lbl">สตรีค</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.xp.toLocaleString()}</div>
        <div class="stat-lbl">XP</div>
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
      <button class="btn-primary" id="prof-open-pro">
        ${state.isPro ? 'จัดการ' : 'อัปเกรด Pro'}
      </button>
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
            ${[10, 20, 30]
              .map(
                (n) =>
                  `<button class="seg-btn ${state.dailyGoal === n ? 'active' : ''}" data-goal-set="${n}">${n}</button>`
              )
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
      appAudio.speak('Hello', false);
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
// PRACTICE SESSION ENGINE
// =========================================================================
function startSession(mode, levelId, customPool = null) {
  if (!state.isPro && state.hearts <= 0 && mode !== 'flashcard' && mode !== 'typing') {
    showToast('หัวใจหมดแล้ว — ฝึกแฟลชการ์ดเพื่อเติมหัวใจ');
    openProModal();
    return;
  }

  const sourcePool = customPool || getWordsByLevel(levelId || state.selectedLevel);
  if (!sourcePool || sourcePool.length === 0) return;

  const sorted = [...sourcePool].sort((a, b) => {
    const sa = state.progress[a.id]?.status === 'mastered' ? 1 : 0;
    const sb = state.progress[b.id]?.status === 'mastered' ? 1 : 0;
    if (sa !== sb) return sa - sb;
    return Math.random() - 0.5;
  });
  const deck = sorted.slice(0, Math.min(10, sorted.length));

  session = {
    mode,
    levelId: levelId || 'REVIEW',
    deck,
    allPool: sourcePool.length >= 4 ? sourcePool : ALL_WORDS,
    index: 0,
    correct: 0,
    flipped: false,
    answered: false,
    advanceTimer: null,
  };

  $('session-view').classList.remove('hidden');
  renderSessionStep();
}

function closeSession() {
  if (session?.advanceTimer) clearTimeout(session.advanceTimer);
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

  const word = session.deck[session.index];
  if (session.mode === 'flashcard') renderFlashcardStep(word);
  else if (session.mode === 'quiz') renderQuizStep(word, false);
  else if (session.mode === 'listen') renderQuizStep(word, true);
  else if (session.mode === 'typing') renderCopyTypingStep(word);
}

function renderFlashcardStep(w) {
  const body = $('session-body');
  session.flipped = false;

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
          ${
            w.exEn
              ? `<div class="fc-example"><strong>${w.exEn}</strong><span>${w.exTh}</span></div>`
              : ''
          }
          <div class="audio-controls">
            <button class="btn-secondary" id="fc-say-ex"><i data-lucide="volume-2"></i> ฟังเสียง</button>
          </div>
        </div>
      </div>
    </div>

    <div class="fc-actions">
      <button class="btn-rate again" id="fc-again"><i data-lucide="rotate-ccw"></i> ยังไม่แม่น</button>
      <button class="btn-rate good" id="fc-good"><i data-lucide="check"></i> จำได้แล้ว</button>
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

  $('fc-again').addEventListener('click', () => {
    appAudio.playTap();
    recordWordResult(state, w.id, false);
    if (!state.isPro && state.hearts < 5) state.hearts = Math.min(5, state.hearts + 1);
    saveState(state);
    session.index++;
    renderSessionStep();
  });

  $('fc-good').addEventListener('click', () => {
    appAudio.playSuccess();
    recordWordResult(state, w.id, true);
    if (!state.isPro && state.hearts < 5) state.hearts = Math.min(5, state.hearts + 1);
    saveState(state);
    session.correct++;
    session.index++;
    renderSessionStep();
  });

  refreshIcons();
}

function renderQuizStep(w, isListening) {
  const body = $('session-body');
  session.answered = false;

  const distractors = session.allPool
    .filter((item) => item.id !== w.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [w, ...distractors].sort(() => Math.random() - 0.5);

  body.innerHTML = `
    <div class="prompt-card">
      ${
        isListening
          ? `
        <button class="listen-big-btn" id="q-listen-big" title="ฟังเสียง">
          <i data-lucide="volume-2"></i>
        </button>
        <button class="btn-secondary" id="q-listen-slow" style="margin-top:6px">
          <i data-lucide="gauge"></i> ช้า 0.7x
        </button>
      `
          : `
        <div class="fc-word" style="font-size:1.85rem">${w.en}</div>
        ${w.ipa ? `<div class="fc-ipa">${w.ipa}</div>` : ''}
        <button class="btn-secondary" id="q-listen-big" style="margin-top:4px">
          <i data-lucide="volume-2"></i> ฟังเสียง
        </button>
      `
      }
    </div>

    <div class="quiz-options">
      ${options
        .map(
          (opt) => `
        <button class="quiz-opt" data-oid="${opt.id}">
          ${isListening ? `<strong>${opt.en}</strong><br><span style="font-size:0.78rem;color:var(--ink-secondary)">${opt.th}</span>` : opt.th}
        </button>
      `
        )
        .join('')}
    </div>

    <div id="quiz-feedback-slot"></div>
  `;

  appAudio.speak(w.speak, false);
  $('q-listen-big').addEventListener('click', () => appAudio.speak(w.speak, false));
  const slowBtn = $('q-listen-slow');
  if (slowBtn) slowBtn.addEventListener('click', () => appAudio.speak(w.speak, true));

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.answered) return;
      session.answered = true;
      const isRight = btn.dataset.oid === w.id;

      body.querySelectorAll('.quiz-opt').forEach((b) => {
        b.disabled = true;
        if (b.dataset.oid === w.id) b.classList.add('correct');
        else if (b === btn && !isRight) b.classList.add('wrong');
      });

      recordWordResult(state, w.id, isRight);
      if (isRight) {
        session.correct++;
        appAudio.playSuccess();
      } else {
        appAudio.playError();
      }
      updateSessionHeader();

      $('quiz-feedback-slot').innerHTML = `
        <div class="feedback-bar ${isRight ? 'ok' : 'no'}">
          <div class="fb-text">
            <strong>${isRight ? 'ถูกต้อง +10 XP' : `${w.en} — ${w.th}`}</strong>
            <span>${w.exEn || w.reading}</span>
          </div>
          <button class="btn-primary" id="btn-q-next">ถัดไป</button>
        </div>
      `;

      $('btn-q-next').addEventListener('click', () => {
        if (!state.isPro && state.hearts <= 0) {
          closeSession();
          openProModal();
          return;
        }
        session.index++;
        renderSessionStep();
      });
    });
  });

  refreshIcons();
}

// =========================================================================
// GUIDED COPY-TYPING MODE:
// Shows full English word -> type letter-by-letter -> auto-speaks & advances!
// =========================================================================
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
      ${w.ipa ? `<div class="fc-ipa">${w.ipa} · ${w.reading}</div>` : `<div class="fc-ipa">${w.reading}</div>`}
      ${w.exEn ? `<div class="fc-example"><strong>${w.exEn}</strong><span>${w.exTh}</span></div>` : ''}
    </div>

    <input
      class="copy-type-input"
      id="copy-type-input"
      type="text"
      autocomplete="off"
      autocapitalize="none"
      autocorrect="off"
      spellcheck="false"
      placeholder="พิมพ์ตามตัวอักษร..."
    />
  `;

  renderChars(false);
  const inp = $('copy-type-input');
  inp.focus();

  inp.addEventListener('input', () => {
    if (completed) return;
    const raw = inp.value;
    if (!raw) return;

    // Inspect newest character(s) typed cleanly for both PC & mobile keyboards
    const expectedPrefix = targetLower.slice(0, typedLen);
    let candidate = raw.toLowerCase();
    // Strip already accepted prefix if user kept typing continuously
    if (candidate.startsWith(expectedPrefix)) {
      candidate = candidate.slice(expectedPrefix.length);
    }

    let hadWrong = false;
    for (const ch of candidate) {
      if (typedLen >= targetLower.length) break;
      // Auto-skip punctuation like comma/period if user types space or next letter
      while (typedLen < targetLower.length && /[,.'-]/.test(targetLower[typedLen]) && ch !== targetLower[typedLen]) {
        typedLen++;
      }
      if (ch === targetLower[typedLen]) {
        typedLen++;
        appAudio.playTap();
      } else {
        hadWrong = true;
        appAudio.playError();
        break;
      }
    }

    // Keep input synced strictly to valid accepted prefix
    inp.value = target.slice(0, typedLen);
    renderChars(hadWrong);

    if (typedLen >= targetLower.length) {
      completed = true;
      inp.disabled = true;
      renderChars(false);
      recordWordResult(state, w.id, true);
      session.correct++;
      updateSessionHeader();
      appAudio.playSuccess();
      // Read the completed English word aloud cleanly, then auto-advance!
      appAudio.speak(w.speak, false);
      session.advanceTimer = setTimeout(() => {
        if (!session) return;
        session.index++;
        renderSessionStep();
      }, 980);
    }
  });

  refreshIcons();
}

function renderSessionSummary() {
  $('session-progress-fill').style.width = '100%';
  appAudio.playComplete();

  const total = session.deck.length;
  const pct = Math.round((session.correct / Math.max(1, total)) * 100);
  const xpGain = session.correct * 10;

  $('session-body').innerHTML = `
    <div class="summary-card">
      <div class="summary-badge"><i data-lucide="award"></i></div>
      <h2>ฝึกจบแล้ว</h2>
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
    const { mode, levelId } = session;
    startSession(mode, levelId === 'REVIEW' ? null : levelId, levelId === 'REVIEW' ? getReviewWords() : null);
  });
  $('sum-done').addEventListener('click', closeSession);
  refreshIcons();
}

// =========================================================================
// FREEMIUM PRO MODAL
// =========================================================================
function openProModal() {
  const btn = $('btn-toggle-demo-pro');
  btn.textContent = state.isPro ? 'กลับไปใช้แบบฟรี' : 'ทดลองใช้ Pro ฟรี';
  $('pro-modal').classList.remove('hidden');
  refreshIcons();
}

function closeProModal() {
  $('pro-modal').classList.add('hidden');
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    appAudio.playTap();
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
