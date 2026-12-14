import { sfx } from './audio.js';
import { BattleEngine } from './battle.js';
import {
  createNewCampaign,
  endCampaignTurn,
  hasCampaignSave,
  isIslandReachable,
  levelUpCommander,
  loadCampaign,
  promoteCommander,
  recruitNewCommander,
  saveCampaign
} from './campaign.js';
import { TRAITS, UNIT_CLASSES } from './gameData.js';
import { generateIslandLayout, IslandScene3D } from './island3d.js';

const titleScreen = document.getElementById('title-screen');
const campaignScreen = document.getElementById('campaign-screen');
const battleHudTop = document.getElementById('battle-hud-top');
const battleHudBottom = document.getElementById('battle-hud-bottom');
const tacticalHint = document.getElementById('tactical-hint');
const slowmoVignette = document.getElementById('slowmo-vignette');
const worldOverlay = document.getElementById('world-overlay');

const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const toastContainer = document.getElementById('toast-container');

let campaign = loadCampaign();
const scene3d = new IslandScene3D(document.getElementById('battle-canvas'));

// Build scenic floating Nordic island for the Title Screen!
scene3d.buildIsland(generateIslandLayout(777, 3, 0));

const battle = new BattleEngine(scene3d, worldOverlay, {
  onHUDUpdate: (eng) => renderBattleHUD(eng),
  onBattleEnd: (res) => handleBattleEnd(res)
});

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3200);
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
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

// === SCREEN NAVIGATION ===
function showTitleScreen() {
  battle.stopBattle();
  scene3d.autoOrbit = true;
  scene3d.buildIsland(generateIslandLayout(777, 3, 0));
  titleScreen.classList.remove('hidden');
  campaignScreen.classList.add('hidden');
  battleHudTop.classList.add('hidden');
  battleHudBottom.classList.add('hidden');
  tacticalHint.classList.add('hidden');
  slowmoVignette.classList.add('hidden');
  document.getElementById('btn-continue-campaign').disabled = !hasCampaignSave();
  refreshIcons();
}

function showCampaignScreen() {
  battle.stopBattle();
  titleScreen.classList.add('hidden');
  campaignScreen.classList.remove('hidden');
  battleHudTop.classList.add('hidden');
  battleHudBottom.classList.add('hidden');
  tacticalHint.classList.add('hidden');
  slowmoVignette.classList.add('hidden');
  renderCampaignMap();
  refreshIcons();
}

function enterBattle(islandNode, deployedCmds) {
  campaignScreen.classList.add('hidden');
  titleScreen.classList.add('hidden');
  battleHudTop.classList.remove('hidden');
  battleHudBottom.classList.remove('hidden');
  const layout = generateIslandLayout(islandNode.seed, islandNode.houses, islandNode.biomeIdx);
  battle.startBattle(islandNode, layout, deployedCmds);
  refreshIcons();
}

// === CAMPAIGN MAP RENDERING (SVG ARCHIPELAGO) ===
function renderCampaignMap() {
  document.getElementById('camp-turn').textContent = campaign.turn;
  const svg = document.getElementById('camp-map-svg');

  // Advancing Red Viking Fog Wall
  const lineX = Math.max(0, (campaign.invasionCol + 1) * 210);
  let html = `
    <defs>
      <linearGradient id="vikingFog" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#7f1d1d" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="#dc2626" stop-opacity="0.05"/>
      </linearGradient>
    </defs>
    ${lineX > 0 ? `<rect x="0" y="0" width="${lineX}" height="540" fill="url(#vikingFog)" />` : ''}
    ${lineX > 0 ? `<line x1="${lineX}" y1="0" x2="${lineX}" y2="540" stroke="#ef4444" stroke-width="2" stroke-dasharray="8 6" />` : ''}
  `;

  // Dashed sea routes
  campaign.islands.forEach((isl) => {
    isl.next.forEach((nid) => {
      const target = campaign.islands.find((x) => x.id === nid);
      if (!target) return;
      html += `<line x1="${isl.x}" y1="${isl.y}" x2="${target.x}" y2="${target.y}" stroke="rgba(226,232,240,0.28)" stroke-width="2" stroke-dasharray="6 6" />`;
    });
  });

  // Island Nodes
  campaign.islands.forEach((isl) => {
    const reachable = isIslandReachable(campaign, isl);
    const fill = isl.conquered ? '#451a1a' : isl.cleared ? '#334155' : isl.biomeIdx === 2 ? '#cbd5e1' : isl.biomeIdx === 1 ? '#b47c44' : '#6f9453';
    const ringCol = isl.cleared ? '#22c55e' : reachable ? '#facc15' : 'rgba(255,255,255,0.22)';
    const cls = `island-node ${isl.conquered ? 'conquered' : ''}`;

    html += `
      <g class="${cls}" data-id="${isl.id}">
        <circle class="island-ring" cx="${isl.x}" cy="${isl.y}" r="${isl.isFinal ? 46 : 36}" fill="rgba(15,23,34,0.45)" stroke="${ringCol}" stroke-width="${reachable ? 3 : 1.5}" />
        <polygon points="${isl.x - 24},${isl.y + 8} ${isl.x - 14},${isl.y - 18} ${isl.x + 12},${isl.y - 22} ${isl.x + 26},${isl.y - 2} ${isl.x + 14},${isl.y + 20} ${isl.x - 12},${isl.y + 22}" fill="${fill}" stroke="#1e293b" stroke-width="2" />
        <text x="${isl.x}" y="${isl.y + (isl.isFinal ? 62 : 52)}" text-anchor="middle" fill="#f1f5f9" font-family="Cinzel, serif" font-size="11" font-weight="700">${isl.name}</text>
        <text x="${isl.x}" y="${isl.y + 4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">${isl.cleared ? '✓' : isl.conquered ? '☠' : `⌂ ${isl.houses}`}</text>
        ${isl.rewardCommander && !isl.cleared && !isl.conquered ? `<circle cx="${isl.x + 26}" cy="${isl.y - 24}" r="11" fill="#3b82f6" stroke="#fff" stroke-width="1.5" /><text x="${isl.x + 26}" y="${isl.y - 20}" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">+</text>` : ''}
      </g>
    `;
  });

  svg.innerHTML = html;

  svg.querySelectorAll('.island-node').forEach((g) => {
    g.addEventListener('click', () => {
      const isl = campaign.islands.find((i) => i.id === g.dataset.id);
      if (!isl || isl.conquered) return;
      if (isl.cleared) {
        showToast(`${isl.name} is already defended.`);
        return;
      }
      if (!isIslandReachable(campaign, isl)) {
        showToast('Defend an adjacent island first to sail here.');
        return;
      }
      openIslandIntelModal(isl);
    });
  });

  // Render Bottom Commander Roster
  const bar = document.getElementById('camp-roster-bar');
  bar.innerHTML = campaign.commanders
    .map((c) => {
      const cls = UNIT_CLASSES[c.unitClass];
      return `
        <div class="roster-chip ${c.fatigued ? 'fatigued' : ''} ${!c.alive ? 'dead' : ''}" data-cmd="${c.id}">
          <span class="crest-dot" style="background:${c.color};">${c.name[0]}</span>
          <div>
            <div style="font-size:12px; font-weight:700;">${c.name} <span class="tag-gold">● ${c.gold}g</span></div>
            <div style="font-size:10px; color:var(--text-muted);">${cls.name} Lv.${c.level} ${c.fatigued ? '• Rest' : '• Ready'}</div>
          </div>
        </div>`;
    })
    .join('');

  bar.querySelectorAll('.roster-chip').forEach((el) => {
    el.addEventListener('click', () => openUpgradesModal());
  });
}

function openIslandIntelModal(isl) {
  const readyCmds = campaign.commanders.filter((c) => c.alive && !c.fatigued);
  const selectedIds = new Set(readyCmds.slice(0, 4).map((c) => c.id));

  const renderBody = () => {
    const cmdHtml = readyCmds.length
      ? readyCmds
          .map((c) => {
            const cls = UNIT_CLASSES[c.unitClass];
            const chk = selectedIds.has(c.id);
            return `
              <button type="button" class="bn-card deploy-toggle" data-id="${c.id}" style="cursor:pointer; text-align:left; border-color:${chk ? '#facc15' : 'var(--panel-border)'};">
                <h4><span>${c.name}</span><span class="tag-gold">${chk ? 'DEPLOYED ✓' : 'STANDBY'}</span></h4>
                <p>${cls.name} (${cls.thName}) • Lv.${c.level}</p>
              </button>`;
          })
          .join('')
      : `<p class="tag-red">All Commanders are fatigued! Click END TURN on the map to rest them.</p>`;

    openModal(
      `ISLAND INTEL — ${isl.name}`,
      `
      <div class="bn-card" style="margin-bottom:12px;">
        <h4><span>Houses to Protect: ${isl.houses}</span><span class="tag-gold">Waves: ${isl.waves}</span></h4>
        <p>Incoming Vikings: <b>${isl.enemyTypes.map((e) => e.toUpperCase()).join(', ')}</b> ${isl.rewardCommander ? ' • <b style="color:#60a5fa;">+1 New Commander Recruit!</b>' : ''}</p>
      </div>
      <div style="font-size:12px; margin-bottom:8px; color:var(--text-muted);">SELECT UP TO 4 COMMANDERS TO DEPLOY:</div>
      <div class="grid-2" style="margin-bottom:14px;">${cmdHtml}</div>
      <button class="bn-btn primary" id="btn-launch-battle" style="width:100%;" ${selectedIds.size === 0 ? 'disabled' : ''}>
        DEFEND ISLAND (${selectedIds.size} SQUADS)
      </button>
      `
    );

    modalBody.querySelectorAll('.deploy-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        if (selectedIds.has(id)) selectedIds.delete(id);
        else if (selectedIds.size < 4) selectedIds.add(id);
        renderBody();
      });
    });

    document.getElementById('btn-launch-battle')?.addEventListener('click', () => {
      const deployed = campaign.commanders.filter((c) => selectedIds.has(c.id));
      closeModal();
      enterBattle(isl, deployed);
    });
  };
  renderBody();
}

function openUpgradesModal() {
  const cards = campaign.commanders
    .filter((c) => c.alive)
    .map((c) => {
      const cls = UNIT_CLASSES[c.unitClass];
      const trait = TRAITS.find((t) => t.id === c.trait);
      const lvlCost = c.level === 1 ? 8 : 12;
      const promoHtml =
        c.unitClass === 'militia'
          ? `<div style="display:flex; gap:5px; flex-wrap:wrap;">
              <button class="bn-btn small promo-btn" data-cmd="${c.id}" data-cls="infantry" ${c.gold < 6 ? 'disabled' : ''}>Infantry (6g)</button>
              <button class="bn-btn small promo-btn" data-cmd="${c.id}" data-cls="archer" ${c.gold < 6 ? 'disabled' : ''}>Archers (6g)</button>
              <button class="bn-btn small promo-btn" data-cmd="${c.id}" data-cls="pikemen" ${c.gold < 6 ? 'disabled' : ''}>Pikemen (6g)</button>
             </div>`
          : `<button class="bn-btn small lvl-btn" data-cmd="${c.id}" ${c.level >= 3 || c.gold < lvlCost ? 'disabled' : ''}>
              ${c.level >= 3 ? 'MAX ELITE' : `UPGRADE LV.${c.level + 1} (${lvlCost}g)`}
            </button>`;

      return `
        <div class="bn-card">
          <h4>
            <span style="display:inline-flex; align-items:center; gap:7px;">
              <span class="crest-dot" style="background:${c.color}; width:22px; height:22px; font-size:11px;">${c.name[0]}</span>
              ${c.name}
            </span>
            <span class="tag-gold">${c.gold} GOLD</span>
          </h4>
          <p><b>${cls.name} (${cls.thName})</b> • Lv.${c.level} • Trait: ${trait?.name || ''}</p>
          ${promoHtml}
        </div>`;
    })
    .join('');

  openModal('COMMANDERS & UPGRADES', `<div class="grid-2">${cards}</div>`);

  modalBody.querySelectorAll('.promo-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = promoteCommander(campaign, btn.dataset.cmd, btn.dataset.cls);
      if (res.ok) {
        sfx.coin();
        renderCampaignMap();
        openUpgradesModal();
      }
    });
  });

  modalBody.querySelectorAll('.lvl-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = levelUpCommander(campaign, btn.dataset.cmd);
      if (res.ok) {
        sfx.coin();
        renderCampaignMap();
        openUpgradesModal();
      }
    });
  });
}

// === IN-BATTLE HUD ===
function renderBattleHUD(eng) {
  document.getElementById('battle-island-name').textContent = eng.islandNode.name;
  document.getElementById('battle-wave-text').textContent = `WAVE ${Math.max(1, eng.waveIndex)} / ${eng.totalWaves}`;
  const aliveHouses = eng.layout.houses.filter((h) => !h.destroyed).length;
  document.getElementById('battle-houses-alive').textContent = `${aliveHouses}/${eng.layout.houses.length}`;

  const isSelected = Boolean(eng.selectedSquadId);
  slowmoVignette.classList.toggle('hidden', !isSelected);
  tacticalHint.classList.toggle('hidden', !isSelected);
  if (eng.armedSkillSquadId) {
    document.getElementById('tactical-hint-text').textContent = 'SELECT TARGET TILE TO UNLEASH CLASS SKILL!';
  } else {
    document.getElementById('tactical-hint-text').textContent = 'SLOW-MO ACTIVE • CLICK ANY TILE TO MOVE • CLICK INTACT HOUSE TO REPLENISH';
  }

  const container = document.getElementById('commander-banners');
  container.innerHTML = eng.squads
    .map((sq, idx) => {
      const alive = sq.soldiers.filter((s) => s.alive).length;
      const selected = eng.selectedSquadId === sq.id;
      const armed = eng.armedSkillSquadId === sq.id;
      const dots = Array.from({ length: sq.maxCount })
        .map((_, i) => `<span class="s-dot ${i < alive ? '' : 'lost'}"></span>`)
        .join('');
      const skill = sq.cls.skill;
      const cd = Math.ceil(sq.skillCooldown);
      const skillBtn = skill
        ? `<button class="skill-mini-btn ${armed ? 'armed' : ''}" data-skill="${sq.id}" ${cd > 0 || alive === 0 ? 'disabled' : ''}>
            ${cd > 0 ? `${cd}s` : skill.name}
           </button>`
        : '';

      return `
        <div class="cmd-banner ${selected ? 'selected' : ''} ${alive === 0 ? 'dead' : ''}" data-sq="${sq.id}">
          <span class="crest-dot" style="background:${sq.cmd.color};">${idx + 1}</span>
          <div class="cmd-name">${sq.cmd.name}</div>
          <div class="cmd-class">${sq.cls.name}</div>
          <div class="soldier-dots">${dots}</div>
          ${skillBtn}
        </div>`;
    })
    .join('');

  container.querySelectorAll('.cmd-banner').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('.skill-mini-btn')) return;
      battle.selectSquad(el.dataset.sq);
    });
  });

  container.querySelectorAll('.skill-mini-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      battle.armSkill(btn.dataset.skill);
    });
  });
}

function handleBattleEnd(res) {
  const isl = campaign.islands.find((i) => i.id === res.islandNode.id);
  if (res.victory && isl) {
    isl.cleared = true;
    // Mark deployed survivors fatigued & distribute gold
    const goldEach = res.survivors.length > 0 ? Math.max(1, Math.floor(res.totalGold / res.survivors.length)) : 0;
    res.survivors.forEach((id) => {
      const c = campaign.commanders.find((x) => x.id === id);
      if (c) {
        c.fatigued = true;
        c.gold += goldEach;
      }
    });
    res.fallen.forEach((id) => {
      const c = campaign.commanders.find((x) => x.id === id);
      if (c) c.alive = false;
    });

    let recruitNote = '';
    if (isl.rewardCommander) {
      const newCmd = recruitNewCommander(campaign);
      recruitNote = `<p style="color:#60a5fa; font-weight:700; margin-top:6px;">+ New Commander Recruited: ${newCmd.name}!</p>`;
    }
    saveCampaign(campaign);

    openModal(
      isl.isFinal ? 'VALHALLA DEFENDED — CAMPAIGN VICTORY!' : `VICTORY — ${isl.name}`,
      `
      <div class="bn-card" style="text-align:center; margin-bottom:14px;">
        <h4 style="justify-content:center; font-size:18px; color:#4ade80;">ISLAND SAVED!</h4>
        <p>Houses Protected: <b>${res.intactHouses} / ${res.totalHouses}</b></p>
        <p class="tag-gold" style="font-size:15px;">Gold Collected: +${res.totalGold} (+${goldEach}g per surviving Commander)</p>
        ${res.fallen.length > 0 ? `<p class="tag-red">${res.fallen.length} Commander(s) fell in battle.</p>` : ''}
        ${recruitNote}
      </div>
      <button class="bn-btn primary" id="btn-after-battle" style="width:100%;">RETURN TO ARCHIPELAGO</button>
      `
    );
  } else {
    res.fallen.forEach((id) => {
      const c = campaign.commanders.find((x) => x.id === id);
      if (c) c.alive = false;
    });
    saveCampaign(campaign);
    openModal(
      `DEFEAT — ${res.islandNode.name}`,
      `
      <div class="bn-card" style="text-align:center; margin-bottom:14px;">
        <h4 style="justify-content:center; font-size:18px; color:#f87171;">ALL DEPLOYED SQUADS LOST</h4>
        <p>The Viking raiders burned the island.</p>
      </div>
      <button class="bn-btn primary" id="btn-after-battle" style="width:100%;">RETURN TO ARCHIPELAGO</button>
      `
    );
  }

  document.getElementById('btn-after-battle').addEventListener('click', () => {
    closeModal();
    showCampaignScreen();
  });
}

// === BUTTON EVENTS ===
document.getElementById('btn-new-campaign').addEventListener('click', () => {
  sfx.horn();
  campaign = createNewCampaign();
  showCampaignScreen();
});

document.getElementById('btn-continue-campaign').addEventListener('click', () => {
  if (!hasCampaignSave()) return;
  sfx.order();
  campaign = loadCampaign();
  showCampaignScreen();
});

document.getElementById('btn-toggle-sound').addEventListener('click', (e) => {
  const muted = sfx.toggleMute();
  e.target.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
});

document.getElementById('btn-camp-upgrades').addEventListener('click', () => {
  sfx.order();
  openUpgradesModal();
});

document.getElementById('btn-camp-endturn').addEventListener('click', () => {
  sfx.horn();
  endCampaignTurn(campaign);
  renderCampaignMap();
  showToast(`Turn ${campaign.turn}: All Commanders rested. The Viking horde advances!`);
});

document.getElementById('btn-camp-home').addEventListener('click', showTitleScreen);

document.getElementById('btn-cam-left').addEventListener('click', () => scene3d.rotateBy(Math.PI / 4));
document.getElementById('btn-cam-right').addEventListener('click', () => scene3d.rotateBy(-Math.PI / 4));
document.getElementById('btn-battle-speed').addEventListener('click', (e) => {
  battle.fastForward = !battle.fastForward;
  e.target.textContent = battle.fastForward ? '2x' : '1x';
  e.target.classList.toggle('active', battle.fastForward);
});
document.getElementById('btn-battle-pause').addEventListener('click', (e) => {
  battle.paused = !battle.paused;
  e.currentTarget.classList.toggle('active', battle.paused);
});
document.getElementById('btn-battle-retreat').addEventListener('click', () => {
  if (confirm('Retreat to the Archipelago Map?')) showCampaignScreen();
});

// Keyboard shortcuts (1-4 select squads, Q/E rotate camera, Space pause)
window.addEventListener('keydown', (e) => {
  if (!battle.active) return;
  if (e.key >= '1' && e.key <= '4') {
    const sq = battle.squads[Number(e.key) - 1];
    if (sq) battle.selectSquad(sq.id);
  } else if (e.key.toLowerCase() === 'q') {
    scene3d.rotateBy(Math.PI / 4);
  } else if (e.key.toLowerCase() === 'e') {
    scene3d.rotateBy(-Math.PI / 4);
  } else if (e.code === 'Space') {
    battle.paused = !battle.paused;
  }
});

// Main Render Loop
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (battle.active) {
    battle.update(dt);
  } else {
    scene3d.updateVisuals(dt);
  }
  requestAnimationFrame(loop);
}

showTitleScreen();
requestAnimationFrame(loop);
