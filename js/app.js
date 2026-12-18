/**
 * Lexi — Minimalist Guided CEFR English Vocabulary App
 * Guided Visual Lesson Path · 3D Mechanical Copy-Typing · SM-2 SRS · Speech Mic · Roleplay
 */

import { CEFR_LEVELS, getAllWords, getWordsByLevel, getUnitsForLevel } from './vocabDB.js?v=5';
import { DIALOGUE_SCENARIOS } from './scenariosDB.js?v=5';
import {
  loadState,
  saveState,
  createDefaultState,
  recordSM2Result,
  markUnitCompleted,
  getUnitProgress,
  toggleBookmark,
  getLevelStats,
} from './store.js?v=5';
import { previewIntervals, isWordDue } from './srs.js?v=5';
import { isSpeechRecognitionSupported, listenOnce, scorePronunciation } from './speech.js?v=5';
import { sfx, unlockAudio } from './audio.js?v=5';

let state = loadState();
let activeTab = 'path';
let libFilter = 'ALL';
let libSearch = '';
let session = null;
let keyHandler = null;
let speedTimerId = null;

const $ = (id) => document.getElementById(id);

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
}

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2000);
}

function speakWord(text, rateOverride = null) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = state.accent || 'en-US';
    u.rate = rateOverride ?? state.speechRate ?? 0.92;
    window.speechSynthesis.speak(u);
  } catch {}
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function getDueWords() {
  const now = Date.now();
  return getAllWords().filter((w) => {
    const rec = state.progress[w.id];
    return rec && isWordDue(rec, now);
  });
}

function getCurrentLevelObj() {
  return CEFR_LEVELS.find((l) => l.id === state.selectedLevel) || CEFR_LEVELS[0];
}

function launchConfetti() {
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  const colors = ['#1b4d3e', '#d96b38', '#e5a94c', '#3d9976', '#2d628c'];
  for (let i = 0; i < 36; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti-bit';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = colors[i % colors.length];
    bit.style.animationDelay = `${Math.random() * 0.35}s`;
    bit.style.animationDuration = `${1.3 + Math.random() * 0.7}s`;
    layer.appendChild(bit);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2200);
}

/* ==========================================================================
   HEADER, NAVIGATION & LEVEL PICKER
   ========================================================================== */
function syncHeader() {
  const lvl = getCurrentLevelObj();
  $('hdr-lvl-code').textContent = lvl.code;
  $('hdr-lvl-name').textContent = lvl.thaiTitle;

  $('hdr-streak').textContent = state.streakDays;
  $('hdr-hearts').textContent = state.isPro ? '∞' : state.hearts;
  $('hdr-pro-label').textContent = state.isPro ? 'Pro' : 'อัปเกรด';
  $('hdr-pro-btn').classList.toggle('is-pro', state.isPro);

  $('rail-pro-status').textContent = state.isPro ? 'Pro ใช้งานอยู่' : 'Lexi Pro';
  $('rail-pro-desc').textContent = state.isPro ? 'ปลดล็อกครบทุกระดับ' : 'ปลดล็อก B2–C2';

  const dueCount = getDueWords().length;
  ['rail-review-badge', 'mob-review-badge'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.textContent = dueCount > 99 ? '99+' : dueCount;
    el.classList.toggle('hidden', dueCount === 0);
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });
}

function switchTab(tab) {
  sfx.tab(state.soundEnabled);
  activeTab = tab;
  syncHeader();
  renderView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openLevelModal() {
  sfx.tap(state.soundEnabled);
  const list = $('level-sheet-list');
  list.innerHTML = CEFR_LEVELS.map((lvl) => {
    const locked = lvl.pro && !state.isPro;
    const words = getWordsByLevel(lvl.id);
    const units = getUnitsForLevel(lvl.id);
    const doneUnits = units.filter((u) => state.completedUnits?.[u.id]).length;
    const isActive = state.selectedLevel === lvl.id;
    return `
      <button class="level-sheet-item ${isActive ? 'active' : ''}" data-pick-level="${lvl.id}">
        <div class="lsi-left">
          <span class="lsi-code" style="background:${lvl.accent}">${lvl.code}</span>
          <div>
            <strong>${lvl.thaiTitle}</strong>
            <span>${words.length} คำ · ${units.length} บทเรียน</span>
          </div>
        </div>
        <div class="lsi-right">
          ${locked ? '<span class="lock-chip">PRO</span>' : `${doneUnits}/${units.length} บท`}
        </div>
      </button>
    `;
  }).join('');

  list.querySelectorAll('[data-pick-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pickLevel;
      const lvl = CEFR_LEVELS.find((l) => l.id === id);
      if (lvl?.pro && !state.isPro) {
        closeLevelModal();
        openProModal();
        return;
      }
      sfx.pop(state.soundEnabled);
      state.selectedLevel = id;
      saveState(state);
      closeLevelModal();
      syncHeader();
      renderView();
    });
  });

  $('level-modal').classList.remove('hidden');
  refreshIcons();
}

function closeLevelModal() {
  $('level-modal').classList.add('hidden');
}

function openProModal() {
  sfx.pop(state.soundEnabled);
  $('btn-toggle-demo-pro').textContent = state.isPro ? 'กลับเป็นแผนฟรี' : 'ทดลองใช้ Pro ฟรี';
  $('pro-modal').classList.remove('hidden');
  refreshIcons();
}

function closeProModal() {
  $('pro-modal').classList.add('hidden');
}

/* ==========================================================================
   TAB 1: GUIDED VISUAL LESSON PATH (ZERO-CONFUSION HOME)
   ========================================================================== */
function renderPathTab() {
  const lvl = getCurrentLevelObj();
  const units = getUnitsForLevel(lvl.id);
  const doneUnitsCount = units.filter((u) => state.completedUnits?.[u.id]).length;

  // Find first uncompleted unit as the "Start Here!" active node
  let activeUnitIdx = units.findIndex((u) => !state.completedUnits?.[u.id]);
  if (activeUnitIdx === -1) activeUnitIdx = units.length - 1;
  const activeUnit = units[activeUnitIdx];

  const goalPct = Math.min(100, Math.round((state.todayCount / state.dailyGoal) * 100));
  const greeting =
    state.todayCount >= state.dailyGoal
      ? 'วันนี้ครบเป้าแล้ว เยี่ยมมาก!'
      : state.todayCount === 0
      ? 'เริ่มบทเรียนแรกของวันนี้กัน'
      : `อีก ${state.dailyGoal - state.todayCount} คำ ครบเป้าวันนี้`;

  const ringR = 42;
  const ringC = 2 * Math.PI * ringR;

  const nodesHtml = units
    .map((unit, i) => {
      const prog = getUnitProgress(state, unit);
      const status = prog.completed ? 'done' : i === activeUnitIdx ? 'active' : 'upcoming';
      const offset = ringC - (ringC * prog.pct) / 100;
      const curvePos = i % 7;

      return `
        <div class="path-node-row ${status} pos-${curvePos}">
          ${status === 'active' ? `<div class="start-here-bubble">เริ่มตรงนี้!</div>` : ''}
          <div class="path-node-ring-wrap">
            <svg class="path-ring-svg" viewBox="0 0 96 96">
              <circle class="path-ring-bg" cx="48" cy="48" r="${ringR}"></circle>
              <circle class="path-ring-fill" cx="48" cy="48" r="${ringR}"
                stroke-dasharray="${ringC.toFixed(1)}"
                stroke-dashoffset="${offset.toFixed(1)}"></circle>
            </svg>
            <button class="path-node-btn" data-start-unit="${unit.id}" aria-label="${unit.title}">
              <i data-lucide="${prog.completed ? 'check' : unit.icon}"></i>
            </button>
          </div>
          <div class="path-node-caption">
            <strong>${unit.title}</strong>
            <span>${escapeHtml(unit.topic)} · ${unit.words.length} คำ</span>
          </div>
        </div>
      `;
    })
    .join('');

  $('view-root').innerHTML = `
    <section class="mascot-hero-card">
      <div class="mascot-avatar-wrap">
        <img src="assets/art/mascot.jpg" alt="Lexi Owl" />
      </div>
      <div class="mascot-hero-body">
        <div class="mascot-hero-top">
          <div class="mascot-hero-title">${greeting}</div>
          <span class="mascot-goal-tag">${state.todayCount}/${state.dailyGoal} คำ</span>
        </div>
        <div class="mascot-progress-track">
          <div class="mascot-progress-fill" style="width:${goalPct}%"></div>
        </div>
        <button class="mascot-hero-cta" id="btn-hero-start-next">
          <i data-lucide="play"></i>
          <span>เรียน ${activeUnit ? activeUnit.title : 'บทที่ 1'} (${lvl.code})</span>
        </button>
      </div>
    </section>

    <section class="lesson-path-section">
      <div class="path-unit-header">
        <div>
          <strong>${lvl.code} · ${lvl.thaiTitle}</strong>
          <div><span>${lvl.subtitle}</span></div>
        </div>
        <span>${doneUnitsCount}/${units.length} บท</span>
      </div>
      <div class="lesson-path-track">
        ${nodesHtml}
      </div>
    </section>
  `;

  $('btn-hero-start-next').addEventListener('click', () => {
    if (activeUnit) startGuidedUnit(activeUnit);
  });

  document.querySelectorAll('[data-start-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const unit = units.find((u) => u.id === btn.dataset.startUnit);
      if (unit) startGuidedUnit(unit);
    });
  });

  refreshIcons();
}

/* ==========================================================================
   TAB 2: ILLUSTRATED PRACTICE HUB (NO BORING BOXES!)
   ========================================================================== */
function renderPracticeTab() {
  const dueWords = getDueWords();
  const lvl = getCurrentLevelObj();

  $('view-root').innerHTML = `
    ${
      dueWords.length > 0
        ? `
        <section class="due-banner">
          <div class="due-banner-left">
            <div class="due-banner-icon"><i data-lucide="rotate-ccw"></i></div>
            <div>
              <strong>ถึงเวลาทบทวน ${dueWords.length} คำ</strong>
              <span>ระบบ SM-2 คัดคำที่ใกล้ลืมให้แล้ว</span>
            </div>
          </div>
          <button class="btn-primary" id="btn-start-due">ทบทวนเลย</button>
        </section>
      `
        : ''
    }

    <section class="section-block">
      <div class="section-head">
        <h2>ฝึกทักษะพิเศษ (${lvl.code})</h2>
      </div>
      <div class="practice-art-grid">
        <button class="art-feature-card" data-mode="typing">
          <div class="art-card-media">
            <img src="assets/art/art_typing.jpg" alt="พิมพ์ตามคำ 3D Keycaps" />
          </div>
          <div class="art-card-body">
            <div>
              <strong>พิมพ์ตามคำ</strong>
              <span>คีย์แคป 3D + เสียงเมคานิคอล</span>
            </div>
            <span class="art-card-arrow"><i data-lucide="arrow-right"></i></span>
          </div>
        </button>

        <button class="art-feature-card" data-mode="speak">
          <div class="art-card-media">
            <img src="assets/art/art_speak.jpg" alt="ฝึกพูดตรวจไมค์" />
          </div>
          <div class="art-card-body">
            <div>
              <strong>ฝึกพูดไมค์</strong>
              <span>ตรวจคำอ่านด้วยไมโครโฟน</span>
            </div>
            <span class="art-card-arrow"><i data-lucide="arrow-right"></i></span>
          </div>
        </button>

        <button class="art-feature-card" id="btn-art-roleplay">
          <div class="art-card-media">
            <img src="assets/art/art_travel.jpg" alt="บทสนทนาจริง" />
          </div>
          <div class="art-card-body">
            <div>
              <strong>บทสนทนาจริง</strong>
              <span>คาเฟ่ · สนามบิน · สัมภาษณ์</span>
            </div>
            <span class="art-card-arrow"><i data-lucide="arrow-right"></i></span>
          </div>
        </button>
      </div>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2>โหมดฝึกเร็ว</h2>
      </div>
      <div class="quick-drills-grid">
        <button class="quick-drill-pill" data-mode="flashcard">
          <span class="qd-icon" style="background:#eef4f9;color:#2d628c"><i data-lucide="layers"></i></span>
          <span>แฟลชการ์ด</span>
        </button>
        <button class="quick-drill-pill" data-mode="cloze">
          <span class="qd-icon" style="background:#ebf7f1;color:#1e7a56"><i data-lucide="text-cursor-input"></i></span>
          <span>เติมประโยค</span>
        </button>
        <button class="quick-drill-pill" data-mode="listen">
          <span class="qd-icon" style="background:#f3eefa;color:#6c46a3"><i data-lucide="headphones"></i></span>
          <span>ฝึกฟัง</span>
        </button>
        <button class="quick-drill-pill" data-mode="speed">
          <span class="qd-icon" style="background:#fceeee;color:#c94545"><i data-lucide="zap"></i></span>
          <span>สปีด 60 วิ</span>
        </button>
      </div>
    </section>

    <section class="section-block" id="roleplay-section">
      <div class="section-head">
        <h2>เลือกฉากสนทนา</h2>
      </div>
      <div class="scenario-strip">
        ${DIALOGUE_SCENARIOS.map((sc, i) => {
          const locked = sc.pro && !state.isPro;
          const colors = ['#c26d15', '#2d628c', '#1e7a56', '#7c4d99'];
          const accent = colors[i % colors.length];
          return `
            <button class="scenario-card ${locked ? 'locked' : ''}" data-scenario="${sc.id}">
              <div class="sc-icon" style="background:${accent}18;color:${accent}">
                <i data-lucide="${sc.icon}"></i>
              </div>
              <div class="sc-meta">
                <strong>${sc.title}</strong>
                <span>${sc.level}${locked ? ' · PRO' : ''}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  `;

  $('btn-start-due')?.addEventListener('click', () => startSession('flashcard', dueWords));

  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => startSession(btn.dataset.mode));
  });

  $('btn-art-roleplay')?.addEventListener('click', () => {
    sfx.tap(state.soundEnabled);
    $('roleplay-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  document.querySelectorAll('[data-scenario]').forEach((btn) => {
    btn.addEventListener('click', () => {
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

/* ==========================================================================
   TAB 3: BUILT-IN DICTIONARY LIBRARY (NO CUSTOM IMPORTER)
   ========================================================================== */
function renderLibraryTab() {
  const allWords = getAllWords();
  const chips = [
    { id: 'ALL', label: `ทั้งหมด (${allWords.length})` },
    ...CEFR_LEVELS.map((l) => ({ id: l.id, label: l.code })),
    { id: 'BOOKMARKS', label: `บันทึก (${state.bookmarks.length})` },
  ];

  let list = allWords;
  if (libFilter === 'BOOKMARKS') list = list.filter((w) => state.bookmarks.includes(w.id));
  else if (libFilter !== 'ALL') list = list.filter((w) => w.level === libFilter);

  const q = libSearch.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (w) =>
        w.en.toLowerCase().includes(q) ||
        w.th.toLowerCase().includes(q) ||
        (w.reading && w.reading.toLowerCase().includes(q))
    );
  }

  $('view-root').innerHTML = `
    <div class="library-toolbar">
      <div class="search-box">
        <i data-lucide="search"></i>
        <input id="lib-search-input" type="search" placeholder="ค้นหาคำศัพท์..." value="${escapeHtml(libSearch)}" />
      </div>
      <div class="filter-chips">
        ${chips
          .map(
            (c) => `
          <button class="chip ${libFilter === c.id ? 'active' : ''}" data-filter="${c.id}">${c.label}</button>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="dict-list">
      ${
        list.length === 0
          ? `<div class="empty-card"><i data-lucide="search-x"></i><strong>ไม่พบคำศัพท์</strong></div>`
          : list
              .map((w) => {
                const rec = state.progress[w.id];
                const isBm = state.bookmarks.includes(w.id);
                return `
                  <article class="dict-item">
                    <div class="dict-main">
                      <div class="dict-top">
                        <strong class="dict-en">${escapeHtml(w.en)}</strong>
                        <span class="dict-pos">${w.pos}</span>
                        <span class="dict-lvl">${w.level}</span>
                        ${rec?.status === 'mastered' ? '<span class="dict-mastered">จำได้</span>' : ''}
                      </div>
                      <div class="dict-th">${escapeHtml(w.th)}</div>
                      <div class="dict-phonetic">${w.ipa ? `${w.ipa} · ` : ''}${escapeHtml(w.reading || '')}</div>
                    </div>
                    <div class="dict-actions">
                      <button class="icon-btn" data-speak="${escapeHtml(w.speak)}" title="ฟังเสียง">
                        <i data-lucide="volume-2"></i>
                      </button>
                      <button class="icon-btn ${isBm ? 'bookmarked' : ''}" data-bm="${w.id}" title="บันทึก">
                        <i data-lucide="star"></i>
                      </button>
                    </div>
                  </article>
                `;
              })
              .join('')
      }
    </div>
  `;

  $('lib-search-input').addEventListener('input', (e) => {
    libSearch = e.target.value;
    renderLibraryTab();
    const inp = $('lib-search-input');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  });

  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.tap(state.soundEnabled);
      libFilter = btn.dataset.filter;
      renderLibraryTab();
    });
  });

  document.querySelectorAll('[data-speak]').forEach((btn) => {
    btn.addEventListener('click', () => speakWord(btn.dataset.speak));
  });

  document.querySelectorAll('[data-bm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.tap(state.soundEnabled);
      const added = toggleBookmark(state, btn.dataset.bm);
      showToast(added ? 'บันทึกแล้ว' : 'นำออกแล้ว');
      renderLibraryTab();
    });
  });

  refreshIcons();
}

/* ==========================================================================
   TAB 4: PROFILE & COMPACT SETTINGS
   ========================================================================== */
function renderProfileTab() {
  const allStats = getLevelStats(state, getAllWords());
  const acc = state.totalAttempts ? Math.round((state.totalCorrect / state.totalAttempts) * 100) : 0;

  $('view-root').innerHTML = `
    <div class="stats-grid">
      <div class="stat-box"><span>จำได้แล้ว</span><strong>${allStats.mastered}</strong></div>
      <div class="stat-box"><span>ความแม่นยำ</span><strong>${acc}%</strong></div>
      <div class="stat-box"><span>ต่อเนื่อง</span><strong>${state.streakDays} วัน</strong></div>
      <div class="stat-box"><span>สถิติ 60 วิ</span><strong>${state.bestSpeedScore}</strong></div>
    </div>

    <div class="pro-banner-card">
      <div>
        <span class="pro-pill">${state.isPro ? 'PRO ACTIVE' : 'FREEMIUM'}</span>
        <h3>${state.isPro ? 'Lexi Pro ใช้งานอยู่' : 'อัปเกรดเป็น Lexi Pro'}</h3>
      </div>
      <button class="btn-primary" id="btn-prof-pro">${state.isPro ? 'จัดการแผน' : 'ดูแผน Pro'}</button>
    </div>

    <div class="settings-card">
      <div class="setting-row">
        <strong>ธีมหน้าจอ</strong>
        <div class="seg-control">
          <button class="seg-btn ${state.theme === 'light' ? 'active' : ''}" data-theme-set="light">สว่าง</button>
          <button class="seg-btn ${state.theme === 'dark' ? 'active' : ''}" data-theme-set="dark">มืด</button>
        </div>
      </div>

      <div class="setting-row">
        <strong>สำเนียงเสียง</strong>
        <div class="seg-control">
          <button class="seg-btn ${state.accent === 'en-US' ? 'active' : ''}" data-accent-set="en-US">US</button>
          <button class="seg-btn ${state.accent === 'en-GB' ? 'active' : ''}" data-accent-set="en-GB">UK</button>
        </div>
      </div>

      <div class="setting-row">
        <strong>เป้าหมาย/วัน</strong>
        <div class="seg-control">
          ${[10, 15, 25]
            .map((g) => `<button class="seg-btn ${state.dailyGoal === g ? 'active' : ''}" data-goal-set="${g}">${g}</button>`)
            .join('')}
        </div>
      </div>

      <div class="setting-row">
        <strong>เสียงเอฟเฟกต์</strong>
        <div class="seg-control">
          <button class="seg-btn ${state.soundEnabled ? 'active' : ''}" data-sfx-set="1">เปิด</button>
          <button class="seg-btn ${!state.soundEnabled ? 'active' : ''}" data-sfx-set="0">ปิด</button>
        </div>
      </div>

      <div class="setting-row danger">
        <strong>รีเซ็ตข้อมูลทั้งหมด</strong>
        <button class="btn-danger-ghost" id="btn-reset-all">รีเซ็ต</button>
      </div>
    </div>
  `;

  $('btn-prof-pro').addEventListener('click', openProModal);

  document.querySelectorAll('[data-theme-set]').forEach((b) =>
    b.addEventListener('click', () => {
      sfx.tap(state.soundEnabled);
      state.theme = b.dataset.themeSet;
      saveState(state);
      applyTheme();
      renderProfileTab();
    })
  );

  document.querySelectorAll('[data-accent-set]').forEach((b) =>
    b.addEventListener('click', () => {
      sfx.tap(state.soundEnabled);
      state.accent = b.dataset.accentSet;
      saveState(state);
      speakWord('Hello');
      renderProfileTab();
    })
  );

  document.querySelectorAll('[data-goal-set]').forEach((b) =>
    b.addEventListener('click', () => {
      sfx.tap(state.soundEnabled);
      state.dailyGoal = Number(b.dataset.goalSet);
      saveState(state);
      renderProfileTab();
    })
  );

  document.querySelectorAll('[data-sfx-set]').forEach((b) =>
    b.addEventListener('click', () => {
      state.soundEnabled = b.dataset.sfxSet === '1';
      saveState(state);
      sfx.tap(state.soundEnabled);
      renderProfileTab();
    })
  );

  $('btn-reset-all').addEventListener('click', () => {
    if (!confirm('รีเซ็ตความคืบหน้าทั้งหมดใช่ไหม?')) return;
    state = createDefaultState();
    saveState(state);
    applyTheme();
    syncHeader();
    showToast('รีเซ็ตแล้ว');
    renderProfileTab();
  });

  refreshIcons();
}

function renderView() {
  if (activeTab === 'path') renderPathTab();
  else if (activeTab === 'practice') renderPracticeTab();
  else if (activeTab === 'library') renderLibraryTab();
  else renderProfileTab();
}

/* ==========================================================================
   GUIDED UNIT LESSON (MIXED: PREVIEW -> 3D MECHANICAL COPY-TYPING -> CHECK)
   ========================================================================== */
function startGuidedUnit(unit) {
  if (!state.isPro && state.hearts <= 0) {
    openProModal();
    return;
  }
  sfx.pop(state.soundEnabled);

  // Build curated 3-stage guided queue for these 5-6 words:
  // 1) Quick Learn Card (introduce word)
  // 2) 3D Mechanical Copy-Typing (lock in spelling & pronunciation)
  // 3) Quick Check (meaning/listening recall)
  const steps = [];
  for (const w of unit.words) {
    steps.push({ kind: 'intro', word: w });
  }
  for (const w of unit.words) {
    steps.push({ kind: 'typing', word: w });
  }
  for (const w of shuffle(unit.words).slice(0, Math.min(4, unit.words.length))) {
    steps.push({ kind: 'check', word: w });
  }

  session = {
    mode: 'guided',
    unitId: unit.id,
    unitTitle: unit.title,
    steps,
    index: 0,
    correctCount: 0,
    typed: '',
    locked: false,
  };

  $('session-view').classList.remove('hidden');
  renderSessionStep();
}

/* ==========================================================================
   STANDALONE PRACTICE SESSIONS
   ========================================================================== */
function startSession(mode, customPool = null) {
  if (!state.isPro && state.hearts <= 0) {
    openProModal();
    return;
  }
  sfx.pop(state.soundEnabled);

  const pool = customPool || getWordsByLevel(state.selectedLevel);
  if (!pool.length) {
    showToast('ไม่พบคำศัพท์ในระดับนี้');
    return;
  }

  let selected = pool;
  if (mode === 'cloze') {
    const withEx = pool.filter((w) => w.exEn && w.exEn.toLowerCase().includes(w.en.toLowerCase()));
    selected = withEx.length >= 4 ? withEx : getAllWords().filter((w) => w.exEn && w.exEn.toLowerCase().includes(w.en.toLowerCase()));
  }

  const ordered = shuffle(selected).slice(0, mode === 'speed' ? 40 : Math.min(8, selected.length));

  session = {
    mode,
    words: ordered,
    index: 0,
    correctCount: 0,
    revealed: false,
    typed: '',
    locked: false,
    timeLeft: 60,
    speedScore: 0,
    listening: false,
    spokenResult: null,
  };

  $('session-view').classList.remove('hidden');

  if (mode === 'speed') {
    clearInterval(speedTimerId);
    speedTimerId = setInterval(() => {
      if (!session || session.mode !== 'speed') return clearInterval(speedTimerId);
      session.timeLeft -= 1;
      const tEl = $('speed-timer');
      if (tEl) tEl.textContent = `${session.timeLeft}s`;
      if (session.timeLeft <= 0) {
        clearInterval(speedTimerId);
        renderSessionComplete();
      }
    }, 1000);
  }

  renderSessionStep();
}

function startRoleplaySession(scenario) {
  sfx.pop(state.soundEnabled);
  session = {
    mode: 'roleplay',
    scenario,
    index: 0,
    correctCount: 0,
    history: [],
    locked: false,
  };
  $('session-view').classList.remove('hidden');
  renderRoleplayStep();
}

function detachKeyHandler() {
  if (keyHandler) {
    window.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
}

function closeSession() {
  clearInterval(speedTimerId);
  detachKeyHandler();
  session = null;
  $('session-view').classList.add('hidden');
  syncHeader();
  renderView();
}

function updateSessionHeader() {
  if (!session) return;
  const total =
    session.mode === 'guided'
      ? session.steps.length
      : session.mode === 'roleplay'
      ? session.scenario.turns.length
      : session.words.length;
  const pct = session.mode === 'speed' ? (session.timeLeft / 60) * 100 : (session.index / total) * 100;
  $('session-progress-fill').style.width = `${Math.max(0, Math.min(100, pct))}%`;
  $('session-count').textContent =
    session.mode === 'speed' ? `${session.speedScore} คะแนน` : `${Math.min(session.index + 1, total)} / ${total}`;
  $('session-hearts').innerHTML = `<i data-lucide="heart"></i> ${state.isPro ? '∞' : state.hearts}`;
  refreshIcons();
}

function renderSessionStep() {
  detachKeyHandler();
  if (!session) return;
  if (session.mode === 'roleplay') return renderRoleplayStep();

  if (session.mode === 'guided') {
    if (session.index >= session.steps.length) {
      markUnitCompleted(state, session.unitId, 3);
      return renderSessionComplete();
    }
    updateSessionHeader();
    const step = session.steps[session.index];
    if (step.kind === 'intro') return renderGuidedIntroCard(step.word);
    if (step.kind === 'typing') return renderCopyTypingCard(step.word, 'ขั้นตอน 2/3 · พิมพ์ตามคำ');
    return renderGuidedCheckCard(step.word);
  }

  if (session.index >= session.words.length || (!state.isPro && state.hearts <= 0)) {
    return renderSessionComplete();
  }

  updateSessionHeader();
  const word = session.words[session.index];

  if (session.mode === 'flashcard') renderFlashcardSM2(word);
  else if (session.mode === 'typing') renderCopyTypingCard(word);
  else if (session.mode === 'speak') renderSpeakCard(word);
  else if (session.mode === 'cloze') renderClozeCard(word);
  else if (session.mode === 'listen') renderListenCard(word);
  else if (session.mode === 'speed') renderSpeedCard(word);
}

/* --- GUIDED STEP 1: QUICK WORD INTRO CARD --- */
function renderGuidedIntroCard(word) {
  const body = $('session-body');
  body.innerHTML = `
    <div class="practice-card">
      <div class="guided-step-tag"><i data-lucide="sparkles"></i> ขั้นตอน 1/3 · รู้จักคำใหม่</div>
      <div class="fc-word">${escapeHtml(word.en)}</div>
      <div class="fc-phonetic">${word.ipa ? `${word.ipa} · ` : ''}${escapeHtml(word.reading || '')}</div>
      <button class="btn-ghost" id="btn-intro-speak" style="margin:0 auto 14px">
        <i data-lucide="volume-2"></i> ฟังเสียง
      </button>
      <div class="fc-divider"></div>
      <div class="fc-meaning">${escapeHtml(word.th)}</div>
      ${
        word.exEn
          ? `<div class="fc-example"><strong>${escapeHtml(word.exEn)}</strong><span>${escapeHtml(word.exTh || '')}</span></div>`
          : ''
      }
      <button class="btn-primary full" id="btn-intro-next" style="margin-top:20px">จำได้แล้ว →</button>
    </div>
  `;

  speakWord(word.speak);
  $('btn-intro-speak').addEventListener('click', () => speakWord(word.speak));
  $('btn-intro-next').addEventListener('click', () => {
    sfx.tap(state.soundEnabled);
    session.index += 1;
    renderSessionStep();
  });

  keyHandler = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      $('btn-intro-next')?.click();
    }
  };
  window.addEventListener('keydown', keyHandler);
  refreshIcons();
}

/* --- GUIDED STEP 3: QUICK RECALL CHECK --- */
function renderGuidedCheckCard(word) {
  const distractors = shuffle(getAllWords().filter((w) => w.id !== word.id)).slice(0, 3);
  const options = shuffle([word, ...distractors]);

  const body = $('session-body');
  body.innerHTML = `
    <div class="practice-card">
      <div class="guided-step-tag"><i data-lucide="check-circle-2"></i> ขั้นตอน 3/3 · ทบทวน</div>
      <div class="fc-word" style="font-size:2rem;margin-bottom:4px">${escapeHtml(word.en)}</div>
      <div class="fc-phonetic" style="margin-bottom:16px">${escapeHtml(word.reading || '')}</div>
      <div class="quiz-options">
        ${options
          .map(
            (opt) => `
          <button class="quiz-opt" data-opt-id="${opt.id}">
            <strong>${escapeHtml(opt.th)}</strong>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  speakWord(word.speak);

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.locked) return;
      session.locked = true;
      const isRight = btn.dataset.optId === word.id;
      if (isRight) {
        btn.classList.add('correct');
        sfx.success(state.soundEnabled);
        recordSM2Result(state, word.id, 4);
        session.correctCount += 1;
      } else {
        btn.classList.add('wrong');
        body.querySelector(`[data-opt-id="${word.id}"]`)?.classList.add('correct');
        sfx.error(state.soundEnabled);
        recordSM2Result(state, word.id, 1);
      }
      setTimeout(() => {
        session.locked = false;
        session.index += 1;
        renderSessionStep();
      }, 650);
    });
  });

  refreshIcons();
}

/* --- 3D PBT CREAM KEYCAP COPY-TYPING WITH NOVELKEYS CREAM AUDIO --- */
function renderCopyTypingCard(word, stepTag = null) {
  const target = word.en;
  session.typed = '';
  session.locked = false;

  const body = $('session-body');
  body.innerHTML = `
    <div class="practice-card typing-card">
      ${stepTag ? `<div class="guided-step-tag"><i data-lucide="keyboard"></i> ${stepTag}</div>` : ''}
      <div class="typing-meaning">${escapeHtml(word.th)}</div>
      <div class="typing-meta">${word.pos}${word.reading ? ` · ${escapeHtml(word.reading)}` : ''}</div>

      <div class="copy-word-stage" id="copy-word-stage"></div>

      <input id="copy-hidden-input" class="copy-input-field" type="text"
             autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false"
             placeholder="พิมพ์ตามตัวอักษรด้านบน..." />
    </div>
  `;

  const stage = $('copy-word-stage');
  const input = $('copy-hidden-input');

  function paintChars(shakeWrong = false) {
    stage.innerHTML = target
      .split('')
      .map((ch, idx) => {
        if (ch === ' ') return `<span class="cw-space"></span>`;
        let cls = 'cw-char';
        if (idx < session.typed.length) cls += ' done';
        else if (idx === session.typed.length) cls += shakeWrong ? ' current wrong' : ' current';
        return `<span class="${cls}">${escapeHtml(ch)}</span>`;
      })
      .join('');
  }

  function advanceAutoSpaces() {
    while (session.typed.length < target.length && target[session.typed.length] === ' ') {
      session.typed += ' ';
    }
  }

  function handleChar(char) {
    if (session.locked) return;
    advanceAutoSpaces();
    const expected = target[session.typed.length];
    if (!expected) return;

    if (char.toLowerCase() === expected.toLowerCase()) {
      session.typed += expected;
      advanceAutoSpaces();
      sfx.mechKey(state.soundEnabled);
      paintChars(false);

      if (session.typed.length >= target.length) {
        session.locked = true;
        sfx.mechEnter(state.soundEnabled);
        recordSM2Result(state, word.id, 4);
        session.correctCount += 1;
        speakWord(word.speak);
        setTimeout(() => {
          session.index += 1;
          renderSessionStep();
        }, 900);
      }
    } else {
      sfx.error(state.soundEnabled);
      paintChars(true);
      setTimeout(() => paintChars(false), 220);
    }
  }

  paintChars(false);
  setTimeout(() => input.focus(), 40);

  input.addEventListener('input', () => {
    const val = input.value;
    if (!val) return;
    const ch = val[val.length - 1];
    input.value = '';
    handleChar(ch);
  });

  keyHandler = (e) => {
    if (document.activeElement === input) return;
    if (e.key === 'Backspace') {
      sfx.mechBack(state.soundEnabled);
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      handleChar(e.key);
    }
  };
  window.addEventListener('keydown', keyHandler);
  refreshIcons();
}

/* --- SM-2 FLASHCARD --- */
function renderFlashcardSM2(word) {
  session.revealed = false;
  const intervals = previewIntervals(state.progress[word.id]);
  const body = $('session-body');

  body.innerHTML = `
    <div class="practice-card">
      <div class="card-badge">${word.level} · ${word.pos}</div>
      <div class="fc-word">${escapeHtml(word.en)}</div>
      <div class="fc-phonetic">${word.ipa ? `${word.ipa} · ` : ''}${escapeHtml(word.reading || '')}</div>
      <button class="btn-ghost" id="btn-fc-speak" style="margin:0 auto">
        <i data-lucide="volume-2"></i> ฟังเสียง
      </button>

      <div id="fc-answer" class="fc-answer hidden">
        <div class="fc-divider"></div>
        <div class="fc-meaning">${escapeHtml(word.th)}</div>
        ${
          word.exEn
            ? `<div class="fc-example"><strong>${escapeHtml(word.exEn)}</strong><span>${escapeHtml(word.exTh || '')}</span></div>`
            : ''
        }
      </div>

      <div id="fc-reveal-wrap" class="fc-actions">
        <button class="btn-primary full" id="btn-fc-reveal">แสดงคำแปล</button>
      </div>

      <div id="fc-rate-wrap" class="sm2-actions hidden">
        <button class="sm2-btn again" data-q="1"><strong>ลืม</strong><span>${intervals.again}</span></button>
        <button class="sm2-btn hard" data-q="3"><strong>ยาก</strong><span>${intervals.hard}</span></button>
        <button class="sm2-btn good" data-q="4"><strong>จำได้</strong><span>${intervals.good}</span></button>
        <button class="sm2-btn easy" data-q="5"><strong>ง่ายมาก</strong><span>${intervals.easy}</span></button>
      </div>
    </div>
  `;

  speakWord(word.speak);
  $('btn-fc-speak').addEventListener('click', () => speakWord(word.speak));

  const reveal = () => {
    if (session.revealed) return;
    session.revealed = true;
    sfx.flip(state.soundEnabled);
    $('fc-answer').classList.remove('hidden');
    $('fc-reveal-wrap').classList.add('hidden');
    $('fc-rate-wrap').classList.remove('hidden');
  };
  $('btn-fc-reveal').addEventListener('click', reveal);

  body.querySelectorAll('[data-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = Number(btn.dataset.q);
      recordSM2Result(state, word.id, q);
      if (q >= 3) {
        sfx.success(state.soundEnabled);
        session.correctCount += 1;
      } else {
        sfx.error(state.soundEnabled);
      }
      session.index += 1;
      renderSessionStep();
    });
  });

  keyHandler = (e) => {
    if (e.code === 'Space' && !session.revealed) {
      e.preventDefault();
      reveal();
    }
  };
  window.addEventListener('keydown', keyHandler);
  refreshIcons();
}

/* --- SPEAK & PRONUNCIATION SCORING --- */
function renderSpeakCard(word) {
  const supported = isSpeechRecognitionSupported();
  const body = $('session-body');

  body.innerHTML = `
    <div class="practice-card">
      <div class="card-badge">ฝึกออกเสียง</div>
      <div class="fc-word">${escapeHtml(word.en)}</div>
      <div class="fc-phonetic">${word.ipa ? `${word.ipa} · ` : ''}${escapeHtml(word.reading || '')}</div>
      <div class="fc-meaning" style="margin-bottom:18px">${escapeHtml(word.th)}</div>

      <div class="speak-controls">
        <button class="btn-ghost" id="btn-sp-model"><i data-lucide="volume-2"></i> ฟังตัวอย่าง</button>
        <button class="mic-btn" id="btn-sp-mic" ${!supported ? 'disabled' : ''}>
          <i data-lucide="mic"></i>
        </button>
        <button class="btn-ghost" id="btn-sp-skip">ข้าม</button>
      </div>

      <div id="sp-status" class="sp-status">
        ${supported ? 'แตะไมโครโฟนแล้วออกเสียง' : 'เบราว์เซอร์นี้ไม่รองรับไมค์ (แนะนำ Chrome)'}
      </div>
    </div>
  `;

  speakWord(word.speak);
  $('btn-sp-model').addEventListener('click', () => speakWord(word.speak));
  $('btn-sp-skip').addEventListener('click', () => {
    sfx.tap(state.soundEnabled);
    session.index += 1;
    renderSessionStep();
  });

  $('btn-sp-mic').addEventListener('click', async () => {
    if (session.listening || !supported) return;
    session.listening = true;
    const micBtn = $('btn-sp-mic');
    const st = $('sp-status');
    micBtn.classList.add('listening');
    st.textContent = 'กำลังฟัง...';

    try {
      const res = await listenOnce(state.accent);
      const scored = scorePronunciation(word.en, res.transcript);
      micBtn.classList.remove('listening');
      session.listening = false;

      if (scored.passed) {
        sfx.success(state.soundEnabled);
        recordSM2Result(state, word.id, scored.score >= 90 ? 5 : 4);
        session.correctCount += 1;
        st.innerHTML = `<span class="sp-pass">ชัดมาก ${scored.score}% ("${escapeHtml(res.transcript)}")</span>`;
        setTimeout(() => {
          session.index += 1;
          renderSessionStep();
        }, 900);
      } else {
        sfx.error(state.soundEnabled);
        st.innerHTML = `<span class="sp-retry">ได้ยิน "${escapeHtml(res.transcript)}" (${scored.score}%) ลองอีกครั้ง</span>`;
      }
    } catch {
      micBtn.classList.remove('listening');
      session.listening = false;
      st.textContent = 'ไม่ได้ยินเสียง ลองแตะไมค์อีกครั้ง';
    }
  });

  refreshIcons();
}

/* --- CLOZE IN CONTEXT --- */
function renderClozeCard(word) {
  const distractors = shuffle(getAllWords().filter((w) => w.id !== word.id)).slice(0, 3);
  const options = shuffle([word, ...distractors]);
  const re = new RegExp(`\\b${word.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  const masked = word.exEn ? word.exEn.replace(re, '______') : `______ (${word.th})`;

  const body = $('session-body');
  body.innerHTML = `
    <div class="practice-card">
      <div class="card-badge">เติมคำในประโยค</div>
      <div class="cloze-sentence">${escapeHtml(masked)}</div>
      <div class="cloze-hint">${escapeHtml(word.exTh || word.th)}</div>
      <div class="quiz-options">
        ${options
          .map(
            (opt) => `
          <button class="quiz-opt" data-opt-id="${opt.id}">
            <strong>${escapeHtml(opt.en)}</strong>
            <span>${escapeHtml(opt.reading || '')}</span>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.locked) return;
      session.locked = true;
      const isRight = btn.dataset.optId === word.id;
      if (isRight) {
        btn.classList.add('correct');
        sfx.success(state.soundEnabled);
        recordSM2Result(state, word.id, 4);
        session.correctCount += 1;
        speakWord(word.exEn || word.speak);
      } else {
        btn.classList.add('wrong');
        body.querySelector(`[data-opt-id="${word.id}"]`)?.classList.add('correct');
        sfx.error(state.soundEnabled);
        recordSM2Result(state, word.id, 1);
      }
      setTimeout(() => {
        session.locked = false;
        session.index += 1;
        renderSessionStep();
      }, 950);
    });
  });

  refreshIcons();
}

/* --- LISTEN & PICK --- */
function renderListenCard(word) {
  const distractors = shuffle(getAllWords().filter((w) => w.id !== word.id)).slice(0, 3);
  const options = shuffle([word, ...distractors]);

  const body = $('session-body');
  body.innerHTML = `
    <div class="practice-card">
      <div class="card-badge">ฝึกฟังเสียง</div>
      <button class="listen-orb" id="btn-ls-play" title="ฟังเสียง">
        <i data-lucide="volume-2"></i>
      </button>
      <div class="quiz-options">
        ${options
          .map(
            (opt) => `
          <button class="quiz-opt" data-opt-id="${opt.id}">
            <strong>${escapeHtml(opt.th)}</strong>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  speakWord(word.speak);
  $('btn-ls-play').addEventListener('click', () => speakWord(word.speak));

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.locked) return;
      session.locked = true;
      const isRight = btn.dataset.optId === word.id;
      if (isRight) {
        btn.classList.add('correct');
        sfx.success(state.soundEnabled);
        recordSM2Result(state, word.id, 4);
        session.correctCount += 1;
      } else {
        btn.classList.add('wrong');
        body.querySelector(`[data-opt-id="${word.id}"]`)?.classList.add('correct');
        sfx.error(state.soundEnabled);
        recordSM2Result(state, word.id, 1);
      }
      setTimeout(() => {
        session.locked = false;
        session.index += 1;
        renderSessionStep();
      }, 700);
    });
  });

  refreshIcons();
}

/* --- 60-SECOND SPEED SPRINT --- */
function renderSpeedCard(word) {
  const distractors = shuffle(getAllWords().filter((w) => w.id !== word.id)).slice(0, 3);
  const options = shuffle([word, ...distractors]);

  const body = $('session-body');
  body.innerHTML = `
    <div class="practice-card">
      <div class="speed-bar">
        <span class="speed-timer" id="speed-timer">${session.timeLeft}s</span>
        <span class="speed-pts">${session.speedScore} คะแนน</span>
      </div>
      <div class="fc-word" style="font-size:2rem;margin:10px 0 18px">${escapeHtml(word.en)}</div>
      <div class="quiz-options">
        ${options
          .map(
            (opt) => `
          <button class="quiz-opt" data-opt-id="${opt.id}">
            <strong>${escapeHtml(opt.th)}</strong>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  body.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.locked) return;
      session.locked = true;
      const isRight = btn.dataset.optId === word.id;
      if (isRight) {
        btn.classList.add('correct');
        sfx.success(state.soundEnabled);
        session.speedScore += 1;
        session.correctCount += 1;
        if (session.speedScore > state.bestSpeedScore) {
          state.bestSpeedScore = session.speedScore;
          saveState(state);
        }
      } else {
        btn.classList.add('wrong');
        sfx.error(state.soundEnabled);
      }
      setTimeout(() => {
        session.locked = false;
        session.index = (session.index + 1) % session.words.length;
        renderSessionStep();
      }, 320);
    });
  });
}

/* --- REAL-LIFE ROLEPLAY DIALOGUE --- */
function renderRoleplayStep() {
  if (!session) return;
  const sc = session.scenario;
  if (session.index >= sc.turns.length) return renderSessionComplete();

  updateSessionHeader();
  const turn = sc.turns[session.index];
  const choices = shuffle(turn.choices || []);

  const body = $('session-body');
  body.innerHTML = `
    <div class="roleplay-wrap">
      <div class="rp-head">
        <strong>${sc.title}</strong>
        <span>${sc.level}</span>
      </div>

      <div class="rp-chat">
        ${session.history
          .map(
            (m) => `
          <div class="rp-bubble ${m.who}">
            <strong>${escapeHtml(m.en)}</strong>
          </div>
        `
          )
          .join('')}

        <div class="rp-bubble npc">
          <div class="rp-speaker">${escapeHtml(sc.enTitle || sc.title)}</div>
          <strong>${escapeHtml(turn.npc)}</strong>
          <span>${escapeHtml(turn.npcTh)}</span>
          <button class="rp-audio" id="btn-rp-speak"><i data-lucide="volume-2"></i></button>
        </div>
      </div>

      <div class="guided-step-tag" style="margin:6px 0 8px"><i data-lucide="message-circle"></i> ${escapeHtml(turn.promptTh)}</div>

      <div class="rp-choices">
        ${choices
          .map(
            (text, i) => `
          <button class="rp-choice" data-rp-idx="${i}">
            <strong>${escapeHtml(text)}</strong>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  speakWord(turn.npc);
  $('btn-rp-speak').addEventListener('click', () => speakWord(turn.npc));

  body.querySelectorAll('.rp-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (session.locked) return;
      const picked = choices[Number(btn.dataset.rpIdx)];
      if (picked === turn.answer) {
        session.locked = true;
        btn.classList.add('correct');
        sfx.success(state.soundEnabled);
        speakWord(picked);
        session.correctCount += 1;
        session.history.push({ who: 'npc', en: turn.npc });
        session.history.push({ who: 'user', en: picked });
        state.xp += 15;
        state.todayCount += 1;
        saveState(state);
        setTimeout(() => {
          session.locked = false;
          session.index += 1;
          renderRoleplayStep();
        }, 1050);
      } else {
        btn.classList.add('wrong');
        sfx.error(state.soundEnabled);
        showToast('ยังไม่ตรงกับสถานการณ์ ลองเลือกประโยคอื่น');
      }
    });
  });

  refreshIcons();
}

/* --- SESSION COMPLETE + MASCOT CELEBRATION + CONFETTI --- */
function renderSessionComplete() {
  clearInterval(speedTimerId);
  detachKeyHandler();
  sfx.complete(state.soundEnabled);
  launchConfetti();
  $('session-progress-fill').style.width = '100%';

  const title = session.mode === 'guided' ? `จบ${session.unitTitle}แล้ว!` : 'ฝึกเสร็จแล้ว!';
  const scoreText =
    session.mode === 'speed' ? `${session.speedScore} คะแนน` : `ตอบถูก ${session.correctCount} ข้อ`;

  $('session-body').innerHTML = `
    <div class="practice-card done-card">
      <div class="done-mascot">
        <img src="assets/art/mascot.jpg" alt="Lexi Celebration" />
      </div>
      <h2>${title}</h2>
      <p class="done-sub">${scoreText} · สะสม ${state.todayCount}/${state.dailyGoal} คำวันนี้</p>
      <button class="btn-primary full" id="btn-done-home">กลับหน้าบทเรียน</button>
    </div>
  `;

  $('btn-done-home').addEventListener('click', closeSession);
  refreshIcons();
}

/* ==========================================================================
   BOOT
   ========================================================================== */
function boot() {
  applyTheme();
  syncHeader();
  renderView();

  // Unlock Web Audio on first user interaction
  const primeAudio = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', primeAudio);
    window.removeEventListener('keydown', primeAudio);
  };
  window.addEventListener('pointerdown', primeAudio, { passive: true });
  window.addEventListener('keydown', primeAudio, { passive: true });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('hdr-level-btn').addEventListener('click', openLevelModal);
  $('btn-level-close').addEventListener('click', closeLevelModal);
  $('level-modal').addEventListener('click', (e) => {
    if (e.target === $('level-modal')) closeLevelModal();
  });

  $('hdr-pro-btn').addEventListener('click', openProModal);
  $('rail-pro-btn').addEventListener('click', openProModal);
  $('hdr-hearts-btn').addEventListener('click', () => {
    if (!state.isPro) openProModal();
    else showToast('Pro หัวใจไม่จำกัด');
  });

  $('btn-pro-close').addEventListener('click', closeProModal);
  $('pro-modal').addEventListener('click', (e) => {
    if (e.target === $('pro-modal')) closeProModal();
  });

  $('btn-toggle-demo-pro').addEventListener('click', () => {
    sfx.complete(state.soundEnabled);
    state.isPro = !state.isPro;
    if (state.isPro) state.hearts = 5;
    saveState(state);
    closeProModal();
    syncHeader();
    renderView();
    showToast(state.isPro ? 'เปิดใช้งาน Lexi Pro แล้ว' : 'กลับเป็นแผนฟรี');
  });

  $('btn-session-close').addEventListener('click', closeSession);
}

boot();
