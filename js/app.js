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

// Active Practice Session state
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
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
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

  $('rail-pro-status').textContent = state.isPro ? 'Lexi Pro ใช้งานอยู่' : 'อัปเกรด Lexi Pro';
  $('rail-pro-desc').textContent = state.isPro
    ? 'ปลดล็อกครบทุกระดับ A1–C2 และโหมดพิมพ์แล้ว'
    : 'ปลดล็อกระดับ B2–C2 และโหมดพิมพ์สะกดคำ';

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
    review: 'ทบทวนคำศัพท์',
    profile: 'โปรไฟล์และการตั้งค่า',
  };
  $('top-view-title').textContent = titles[activeTab] || 'Lexi';

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });
}

// =========================================================================
// TAB 1: LEARN HOME (Daily Goal Ring + 4 Modes + CEFR A1–C2 Roadmap)
// =========================================================================
function renderLearnTab() {
  const root = $('view-root');
  const currentLevel = CEFR_LEVELS.find((l) => l.id === state.selectedLevel) || CEFR_LEVELS[0];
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
          <h1>เป้าหมายวันนี้: ${state.todayCount} / ${state.dailyGoal} คำ</h1>
          <p>กำลังฝึกระดับ <strong>${currentLevel.code} · ${currentLevel.thaiTitle}</strong></p>
        </div>
      </div>
      <button class="btn-primary" id="btn-quick-start">
        <i data-lucide="play"></i>
        <span>เริ่มฝึกทันที</span>
      </button>
    </section>

    <section>
      <div class="section-head">
        <h2>โหมดฝึกฝน (${currentLevel.code})</h2>
        <span>เลือกวิธีฝึกที่ถนัด</span>
      </div>
      <div class="modes-grid">
        <button class="mode-card" data-mode="flashcard">
          <div class="mode-icon"><i data-lucide="layers"></i></div>
          <div>
            <div class="mode-title">แฟลชการ์ด</div>
            <div class="mode-sub">พลิกการ์ดจำศัพท์ + ฟังเสียง</div>
          </div>
        </button>

        <button class="mode-card" data-mode="quiz">
          <div class="mode-icon"><i data-lucide="check-square"></i></div>
          <div>
            <div class="mode-title">ควิซเลือกคำ</div>
            <div class="mode-sub">ทดสอบความหมาย 4 ตัวเลือก</div>
          </div>
        </button>

        <button class="mode-card" data-mode="listen">
          <div class="mode-icon"><i data-lucide="headphones"></i></div>
          <div>
            <div class="mode-title">ฝึกฟังเสียง</div>
            <div class="mode-sub">ฟังสำเนียงแล้วจับคู่คำศัพท์</div>
          </div>
        </button>

        <button class="mode-card" data-mode="typing">
          ${!state.isPro ? '<span class="pro-pill mode-lock">PRO</span>' : ''}
          <div class="mode-icon"><i data-lucide="keyboard"></i></div>
          <div>
            <div class="mode-title">พิมพ์สะกดคำ</div>
            <div class="mode-sub">ฝึกจำแม่นระยะยาวแบบ Active</div>
          </div>
        </button>
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>ระดับภาษาอังกฤษมาตรฐาน CEFR</h2>
        <span>ทั้งหมด ${ALL_WORDS.length} คำ</span>
      </div>
      <div class="level-list">
        ${CEFR_LEVELS.map((lvl) => {
          const words = getWordsByLevel(lvl.id);
          const st = getLevelStats(state, words);
          const locked = lvl.pro && !state.isPro;
          const isSelected = state.selectedLevel === lvl.id;
          return `
            <button class="level-card ${isSelected ? 'selected' : ''}" data-level="${lvl.id}">
              <div class="level-badge" style="background:${lvl.bgSoft}; color:${lvl.accent}">
                ${lvl.code}
              </div>
              <div class="level-info">
                <div class="level-top-row">
                  <strong>${lvl.thaiTitle}</strong>
                  <span class="level-en-sub">${lvl.title}</span>
                  ${locked ? '<span class="pro-pill">PRO</span>' : ''}
                </div>
                <div class="level-desc">${lvl.subtitle}</div>
                <div class="level-prog-row">
                  <div class="mini-track">
                    <div class="mini-fill" style="width:${st.pct}%; background:${lvl.accent}"></div>
                  </div>
                  <span class="level-prog-txt">${st.mastered}/${st.total} จำได้แล้ว</span>
                </div>
              </div>
              <div class="level-right">
                <i data-lucide="${locked ? 'lock' : 'chevron-right'}"></i>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  `;

  $('btn-quick-start').addEventListener('click', () => {
    appAudio.playTap();
    startSession('quiz', state.selectedLevel);
  });

  root.querySelectorAll('.mode-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playTap();
      const mode = btn.dataset.mode;
      if (mode === 'typing' && !state.isPro) {
        openProModal();
        return;
      }
      startSession(mode, state.selectedLevel);
    });
  });

  root.querySelectorAll('.level-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      appAudio.playTap();
      const lvlId = btn.dataset.level;
      const lvl = CEFR_LEVELS.find((l) => l.id === lvlId);
      if (lvl?.pro && !state.isPro) {
        openProModal();
        return;
      }
      state.selectedLevel = lvlId;
      saveState(state);
      renderLearnTab();
      showToast(`เลือกหลักสูตร ${lvl.code} · ${lvl.thaiTitle}`);
    });
  });

  refreshIcons();
}

// =========================================================================
// TAB 2: DICTIONARY / LIBRARY (Search + Level Chips + Audio + Bookmarks)
// =========================================================================
function renderLibraryTab() {
  const root = $('view-root');
  const q = libraryQuery.trim().toLowerCase();

  let list = ALL_WORDS.filter((w) => {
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
    { id: 'ALL', label: `ทั้งหมด (${ALL_WORDS.length})` },
    ...CEFR_LEVELS.map((l) => ({ id: l.id, label: l.code })),
    { id: 'SAVED', label: `บันทึกไว้ (${state.bookmarks.length})` },
  ];

  root.innerHTML = `
    <div class="search-box">
      <i data-lucide="search"></i>
      <input type="text" id="dict-search-input" placeholder="ค้นหาคำศัพท์ภาษาอังกฤษ หรือความหมายไทย..." value="${libraryQuery.replace(/"/g, '&quot;')}" />
    </div>

    <div class="filter-chips">
      ${filters
        .map(
          (f) => `<button class="chip ${libraryFilter === f.id ? 'active' : ''}" data-filter="${f.id}">${f.label}</button>`
        )
        .join('')}
    </div>

    <div class="dict-list" id="dict-list">
      ${
        list.length === 0
          ? `<div class="card" style="text-align:center;color:var(--ink-muted)">ไม่พบคำศัพท์ที่ค้นหา</div>`
          : list
              .slice(0, 80)
              .map((w) => {
                const lvl = CEFR_LEVELS.find((l) => l.id === w.level) || CEFR_LEVELS[0];
                const saved = state.bookmarks.includes(w.id);
                const p = state.progress[w.id];
                const masteredDot = p?.status === 'mastered' ? ' · จำได้แล้ว' : '';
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
                        <div class="dict-reading">อ่านว่า: ${w.reading}${masteredDot}</div>
                      </div>
                      <div class="dict-actions">
                        <button class="icon-btn btn-say" data-speak="${w.speak}" title="ฟังเสียงออกเสียง">
                          <i data-lucide="volume-2"></i>
                        </button>
                        <button class="icon-btn btn-star ${saved ? 'star-active' : ''}" data-wid="${w.id}" title="บันทึกคำศัพท์">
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
      showToast(added ? 'บันทึกคำศัพท์แล้ว' : 'นำออกจากรายการบันทึกแล้ว');
      renderLibraryTab();
    });
  });

  refreshIcons();
}

// =========================================================================
// TAB 3: SMART SRS REVIEW (Weak Words + Bookmarks)
// =========================================================================
function renderReviewTab() {
  const root = $('view-root');
  const weak = getReviewWords();
  const saved = ALL_WORDS.filter((w) => state.bookmarks.includes(w.id));

  root.innerHTML = `
    <section class="card">
      <div class="section-head" style="margin-bottom:6px">
        <h2>คำที่ควรทบทวนซ้ำ (Spaced Repetition)</h2>
        <span>${weak.length} คำ</span>
      </div>
      <p style="font-size:0.84rem;color:var(--ink-secondary);margin-bottom:16px">
        ระบบรวบรวมคำศัพท์ที่คุณเคยตอบผิดหรือกด "ยังไม่แม่น" ไว้ให้ทบทวนจนจำขึ้นใจ
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn-primary" id="btn-rev-flash" ${weak.length === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed"' : ''}>
          <i data-lucide="layers"></i> ทบทวนด้วยแฟลชการ์ด
        </button>
        <button class="btn-secondary" id="btn-rev-quiz" ${weak.length < 4 ? 'disabled style="opacity:0.45;cursor:not-allowed"' : ''}>
          <i data-lucide="check-square"></i> ทดสอบควิซคำอ่อน
        </button>
      </div>
    </section>

    <section class="card">
      <div class="section-head" style="margin-bottom:6px">
        <h2>คำศัพท์ที่บันทึกไว้</h2>
        <span>${saved.length} คำ</span>
      </div>
      <p style="font-size:0.84rem;color:var(--ink-secondary);margin-bottom:16px">
        คำศัพท์ที่คุณกดติดดาวไว้จากหน้าคลังคำศัพท์
      </p>
      <button class="btn-secondary" id="btn-saved-flash" ${saved.length === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed"' : ''}>
        <i data-lucide="star"></i> ฝึกคำที่บันทึกไว้ (${saved.length} คำ)
      </button>
    </section>

    ${
      weak.length > 0
        ? `
      <section>
        <div class="section-head">
          <h2>รายการคำที่ต้องทบทวน</h2>
          <span>กดลำโพงเพื่อฟังเสียง</span>
        </div>
        <div class="dict-list">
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
                  <div class="dict-th">${w.th} · <span class="dict-reading">${w.reading}</span></div>
                </div>
                <button class="icon-btn btn-say" data-speak="${w.speak}">
                  <i data-lucide="volume-2"></i>
                </button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }
  `;

  if (weak.length > 0) {
    $('btn-rev-flash').addEventListener('click', () => startSession('flashcard', null, weak));
  }
  if (weak.length >= 4) {
    $('btn-rev-quiz').addEventListener('click', () => startSession('quiz', null, weak));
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
// TAB 4: PROFILE, CEFR STATS & MINIMALIST SETTINGS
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
        <div class="stat-lbl">คำที่จำได้แล้ว</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.streakDays} วัน</div>
        <div class="stat-lbl">ฝึกต่อเนื่อง</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.xp.toLocaleString()}</div>
        <div class="stat-lbl">XP สะสม</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${accuracy}%</div>
        <div class="stat-lbl">ความแม่นยำ</div>
      </div>
    </div>

    <section class="card">
      <div class="section-head">
        <h2>แผนการใช้งาน</h2>
        <span class="pro-pill" style="${state.isPro ? '' : 'background:var(--ink-muted)'}">
          ${state.isPro ? 'LEXI PRO' : 'FREE PLAN'}
        </span>
      </div>
      <p style="font-size:0.84rem;color:var(--ink-secondary);margin-bottom:14px">
        ${
          state.isPro
            ? 'คุณกำลังใช้งาน Lexi Pro (โหมดเดโม) — ปลดล็อกระดับ A1–C2, โหมดพิมพ์สะกดคำ และหัวใจไม่จำกัดแล้ว'
            : 'แพ็กเกจฟรีใช้งานได้เต็มที่ในระดับ A1–B1 และคลังหนังสือ 60 คำ อัปเกรดเพื่อปลดล็อก B2–C2 และโหมดพิมพ์สะกดคำ'
        }
      </p>
      <button class="btn-primary" id="prof-open-pro">
        <i data-lucide="crown"></i> ${state.isPro ? 'จัดการสิทธิ์ Lexi Pro' : 'ดูสิทธิ์และทดลองใช้ Lexi Pro ฟรี'}
      </button>
    </section>

    <section class="card">
      <div class="section-head"><h2>การตั้งค่าแอป</h2></div>
      <div class="settings-list">
        <div class="setting-row">
          <div>
            <h4>ธีมหน้าจอ</h4>
            <p>เลือกโหมดสว่างอ่านสบายตา หรือโหมดมืด</p>
          </div>
          <div class="seg-control">
            <button class="seg-btn ${state.theme === 'light' ? 'active' : ''}" data-theme-set="light">สว่าง</button>
            <button class="seg-btn ${state.theme === 'dark' ? 'active' : ''}" data-theme-set="dark">มืด</button>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <h4>สำเนียงเสียงภาษาอังกฤษ</h4>
            <p>สลับระหว่างสำเนียงอเมริกันและอังกฤษ</p>
          </div>
          <div class="seg-control">
            <button class="seg-btn ${state.accent === 'en-US' ? 'active' : ''}" data-accent-set="en-US">US</button>
            <button class="seg-btn ${state.accent === 'en-GB' ? 'active' : ''}" data-accent-set="en-GB">UK</button>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <h4>เป้าหมายรายวัน</h4>
            <p>จำนวนคำศัพท์ที่ต้องการฝึกต่อวัน</p>
          </div>
          <div class="seg-control">
            ${[10, 20, 30]
              .map(
                (n) =>
                  `<button class="seg-btn ${state.dailyGoal === n ? 'active' : ''}" data-goal-set="${n}">${n} คำ</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="setting-row">
          <div>
            <h4>เสียงเอฟเฟกต์การตอบ</h4>
            <p>เสียงติ๊งเบา ๆ เมื่อตอบถูกหรือพลิกการ์ด</p>
          </div>
          <div class="seg-control">
            <button class="seg-btn ${state.soundEnabled ? 'active' : ''}" data-sound-set="1">เปิด</button>
            <button class="seg-btn ${!state.soundEnabled ? 'active' : ''}" data-sound-set="0">ปิด</button>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <h4>รีเซ็ตข้อมูลการเรียน</h4>
            <p>ล้างสถิติคำที่จำได้และเริ่มนับใหม่</p>
          </div>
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
      showToast(`ตั้งเป้าหมายวันละ ${state.dailyGoal} คำแล้ว`);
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
    showToast('รีเซ็ตข้อมูลการเรียนเรียบร้อยแล้ว');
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
// PRACTICE SESSION ENGINE (Flashcards, Quiz, Listening, Typing Recall)
// =========================================================================
function startSession(mode, levelId, customPool = null) {
  if (!state.isPro && state.hearts <= 0 && mode !== 'flashcard') {
    showToast('หัวใจหมดแล้ว — ฝึกแฟลชการ์ดเพื่อเติมหัวใจฟรี หรือทดลอง Lexi Pro');
    openProModal();
    return;
  }

  const sourcePool = customPool || getWordsByLevel(levelId || state.selectedLevel);
  if (!sourcePool || sourcePool.length === 0) return;

  // Prioritize unmastered words first for genuine SRS progression!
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
    hintReveal: 1,
  };

  $('session-view').classList.remove('hidden');
  renderSessionStep();
}

function closeSession() {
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
  else if (session.mode === 'typing') renderTypingStep(word);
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
            <button class="btn-secondary" id="fc-say-slow"><i data-lucide="gauge"></i> ช้า 0.7x</button>
          </div>
          <div class="fc-hint">แตะที่การ์ดเพื่อดูความหมายและตัวอย่างประโยค</div>
        </div>

        <div class="fc-face fc-back">
          <span class="dict-pos">${w.en} (${w.pos})</span>
          <div class="fc-th">${w.th}</div>
          ${
            w.exEn
              ? `<div class="fc-example"><strong>${w.exEn}</strong><span>${w.exTh}</span></div>`
              : `<div class="fc-example"><span>${w.exTh}</span></div>`
          }
          <div class="audio-controls">
            <button class="btn-secondary" id="fc-say-ex"><i data-lucide="volume-2"></i> ฟัง${w.exEn ? 'ประโยค' : 'คำศัพท์'}</button>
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
    // Refill 1 heart gently on flashcard practice so free users can always recover!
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
      <div class="prompt-eyebrow">${isListening ? 'ฟังเสียงแล้วเลือกคำที่ถูกต้อง' : 'เลือกความหมายที่ถูกต้อง'}</div>
      ${
        isListening
          ? `
        <button class="listen-big-btn" id="q-listen-big" title="กดฟังเสียง">
          <i data-lucide="volume-2"></i>
        </button>
        <button class="btn-secondary" id="q-listen-slow" style="margin-top:6px">
          <i data-lucide="gauge"></i> ฟังช้าลง 0.7x
        </button>
      `
          : `
        <div class="fc-word" style="font-size:1.85rem">${w.en}</div>
        ${w.ipa ? `<div class="fc-ipa">${w.ipa}</div>` : ''}
        <button class="btn-secondary" id="q-listen-big" style="margin-top:4px">
          <i data-lucide="volume-2"></i> ฟังเสียงอ่าน
        </button>
      `
      }
    </div>

    <div class="quiz-options" id="quiz-options">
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
            <strong>${isRight ? 'ถูกต้อง! +10 XP' : `คำตอบคือ: ${w.en} — ${w.th}`}</strong>
            <span>${w.exEn || `อ่านว่า: ${w.reading}`}</span>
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

function renderTypingStep(w) {
  const body = $('session-body');
  session.answered = false;
  session.hintReveal = 1;

  const buildMask = () =>
    w.en
      .split('')
      .map((ch, idx) => (ch === ' ' || idx < session.hintReveal ? ch : '_'))
      .join(' ');

  body.innerHTML = `
    <div class="prompt-card">
      <div class="prompt-eyebrow">พิมพ์สะกดคำภาษาอังกฤษ (Active Recall)</div>
      <div class="fc-th">${w.th}</div>
      <div class="fc-reading">${w.pos} · อ่านว่า ${w.reading}</div>
      <div class="masked-hint" id="typing-mask">${buildMask()}</div>
      <div class="audio-controls">
        <button class="btn-secondary" id="t-say"><i data-lucide="volume-2"></i> ฟังเสียง</button>
        <button class="btn-secondary" id="t-hint"><i data-lucide="lightbulb"></i> ใบ้เพิ่ม 1 ตัว</button>
      </div>
    </div>

    <form class="typing-input-wrap" id="typing-form">
      <input class="typing-input" id="typing-input" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="พิมพ์คำภาษาอังกฤษ..." />
      <button type="submit" class="btn-primary">ตรวจคำตอบ</button>
    </form>

    <div id="typing-feedback-slot"></div>
  `;

  const inp = $('typing-input');
  inp.focus();

  $('t-say').addEventListener('click', () => appAudio.speak(w.speak, false));
  $('t-hint').addEventListener('click', () => {
    session.hintReveal = Math.min(w.en.length - 1, session.hintReveal + 1);
    $('typing-mask').textContent = buildMask();
    appAudio.playTap();
    inp.focus();
  });

  $('typing-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (session.answered) return;
    const val = inp.value.trim().toLowerCase();
    if (!val) return;
    session.answered = true;
    inp.disabled = true;

    const isRight = val === w.en.toLowerCase();
    recordWordResult(state, w.id, isRight);
    if (isRight) {
      session.correct++;
      appAudio.playSuccess();
      appAudio.speak(w.speak, false);
    } else {
      appAudio.playError();
    }
    updateSessionHeader();

    $('typing-feedback-slot').innerHTML = `
      <div class="feedback-bar ${isRight ? 'ok' : 'no'}">
        <div class="fb-text">
          <strong>${isRight ? 'สะกดถูกต้องเป๊ะ! +10 XP' : `คำที่ถูกต้องคือ: ${w.en}`}</strong>
          <span>${w.exEn || w.th}</span>
        </div>
        <button class="btn-primary" id="btn-t-next">ถัดไป</button>
      </div>
    `;
    $('btn-t-next').addEventListener('click', () => {
      session.index++;
      renderSessionStep();
    });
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
      <h2>ฝึกจบรอบเรียบร้อย!</h2>
      <p style="font-size:0.86rem;color:var(--ink-secondary)">ความสม่ำเสมอวันละนิดช่วยให้จำคำศัพท์ได้ยาวนาน</p>
      <div class="summary-stats">
        <div class="sum-pill"><strong>${pct}%</strong><span>ความแม่นยำ</span></div>
        <div class="sum-pill"><strong>+${xpGain}</strong><span>XP ที่ได้รับ</span></div>
        <div class="sum-pill"><strong>${state.streakDays} วัน</strong><span>สตรีคต่อเนื่อง</span></div>
      </div>
      <div style="display:flex;gap:10px;width:100%;margin-top:6px">
        <button class="btn-secondary" id="sum-retry" style="flex:1">ฝึกอีกครั้ง</button>
        <button class="btn-primary" id="sum-done" style="flex:1">กลับหน้าหลัก</button>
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
// FREEMIUM PRO MODAL (With Clean Demo Toggle)
// =========================================================================
function openProModal() {
  const btn = $('btn-toggle-demo-pro');
  btn.textContent = state.isPro
    ? 'สลับกลับไปแพ็กเกจฟรี (Free Plan)'
    : 'ทดลองเปิดใช้งาน Lexi Pro ฟรี (โหมดเดโม)';
  $('pro-modal').classList.remove('hidden');
  refreshIcons();
}

function closeProModal() {
  $('pro-modal').classList.add('hidden');
}

// =========================================================================
// GLOBAL BINDINGS & INIT
// =========================================================================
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
  if (state.isPro) {
    showToast('Lexi Pro: หัวใจไม่จำกัด!');
  } else {
    showToast(`เหลือหัวใจ ${state.hearts}/5 ดวง (ฝึกแฟลชการ์ดเติมหัวใจฟรีได้)`);
  }
});

$('btn-toggle-demo-pro').addEventListener('click', () => {
  state.isPro = !state.isPro;
  if (state.isPro) state.hearts = 5;
  saveState(state);
  closeProModal();
  appAudio.playComplete();
  showToast(
    state.isPro
      ? 'เปิดใช้งาน Lexi Pro (เดโม) แล้ว — ปลดล็อกครบ A1–C2!'
      : 'สลับกลับไปใช้แพ็กเกจฟรีแล้ว'
  );
  renderActiveTab();
});

applyThemeAndAudio();
renderActiveTab();
