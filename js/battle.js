import * as THREE from 'three';
import { sfx } from './audio.js';
import { UNIT_CLASSES, VIKING_TYPES } from './gameData.js';
import { GRID_N, gridToWorld, TILE_SIZE } from './island3d.js';

export class BattleEngine {
  constructor(scene3d, overlayEl, callbacks) {
    this.scene3d = scene3d;
    this.overlayEl = overlayEl;
    this.callbacks = callbacks;

    this.active = false;
    this.paused = false;
    this.fastForward = false;
    this.layout = null;
    this.islandNode = null;

    this.squads = [];
    this.vikings = [];
    this.boats = [];
    this.projectiles = [];

    this.selectedSquadId = null;
    this.armedSkillSquadId = null;
    this.waveIndex = 0;
    this.totalWaves = 4;
    this.waveTimer = 2.0;
    this.battleEnded = false;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._bindPointer();
  }

  startBattle(islandNode, layout, deployedCommanders) {
    this.islandNode = islandNode;
    this.layout = layout;
    this.active = true;
    this.paused = false;
    this.fastForward = false;
    this.battleEnded = false;
    this.selectedSquadId = null;
    this.armedSkillSquadId = null;

    this.squads = [];
    this.vikings = [];
    this.boats = [];
    this.projectiles = [];
    this.overlayEl.innerHTML = '';

    this.totalWaves = islandNode.waves || 4;
    this.waveIndex = 0;
    this.waveTimer = 1.6;

    this.scene3d.autoOrbit = false;
    this.scene3d.buildIsland(layout);

    // Spawn deployed Commander squads on central plateau tiles
    const spawnTiles = [];
    for (let z = 2; z <= 6; z++) {
      for (let x = 2; x <= 6; x++) {
        if (layout.grid[z][x] >= 1 && !layout.houses.some((h) => h.x === x && h.z === z)) {
          spawnTiles.push({ x, z, elev: layout.grid[z][x] });
        }
      }
    }

    deployedCommanders.forEach((cmd, idx) => {
      const tile = spawnTiles[idx % spawnTiles.length] || { x: 4, z: 4, elev: 1 };
      this._spawnDefenderSquad(cmd, tile.x, tile.z);
    });

    sfx.horn();
    this.callbacks.onHUDUpdate?.(this);
  }

  stopBattle() {
    this.active = false;
    this.selectedSquadId = null;
    this.armedSkillSquadId = null;
    this.overlayEl.innerHTML = '';
    this.scene3d.hideCursor();
  }

  _spawnDefenderSquad(cmd, gx, gz) {
    const cls = UNIT_CLASSES[cmd.unitClass] || UNIT_CLASSES.militia;
    const lvIdx = Math.min(2, (cmd.level || 1) - 1);
    const maxCount = cls.squadSize[lvIdx] + (cmd.trait === 'popular' ? 2 : 0);
    const baseHp = cls.hp[lvIdx];
    const baseDmg = cls.dmg[lvIdx];
    const elev = this.layout.grid[gz][gx];
    const centerPos = gridToWorld(gx, gz, elev);

    const squad = {
      id: cmd.id,
      cmd,
      cls,
      maxCount,
      targetTile: { x: gx, z: gz },
      replenishingHouse: null,
      skillCooldown: 0,
      soldiers: []
    };

    for (let i = 0; i < maxCount; i++) {
      const s = this._createSoldier(squad, i === 0, centerPos, baseHp, baseDmg, cls, cmd);
      squad.soldiers.push(s);
    }

    this.squads.push(squad);
  }

  _createSoldier(squad, isCommander, centerPos, baseHp, baseDmg, cls, cmd) {
    const ang = Math.random() * Math.PI * 2;
    const rad = isCommander ? 0 : 0.25 + Math.random() * 0.35;
    const pos = centerPos.clone().add(new THREE.Vector3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad));
    const mesh = this.scene3d.createWarriorMesh({
      isEnemy: false,
      unitClass: cls.id,
      color: cmd.color,
      isCommander,
      scale: 1.0
    });
    mesh.position.copy(pos);
    return {
      isCommander,
      mesh,
      pos,
      vel: new THREE.Vector3(),
      hp: isCommander ? baseHp * 1.45 : baseHp,
      maxHp: isCommander ? baseHp * 1.45 : baseHp,
      dmg: baseDmg,
      atkTimer: Math.random() * 0.4,
      alive: true,
      hiddenInHouse: false
    };
  }

  selectSquad(squadId) {
    if (!this.active || this.battleEnded) return;
    const sq = this.squads.find((s) => s.id === squadId && this._aliveCount(s) > 0);
    if (!sq) return;
    if (this.selectedSquadId === squadId) {
      this.selectedSquadId = null;
      this.armedSkillSquadId = null;
      this.scene3d.hideCursor();
    } else {
      this.selectedSquadId = squadId;
      this.armedSkillSquadId = null;
    }
    this.callbacks.onHUDUpdate?.(this);
  }

  armSkill(squadId) {
    const sq = this.squads.find((s) => s.id === squadId);
    if (!sq || sq.skillCooldown > 0 || !sq.cls.skill) return;
    this.selectedSquadId = squadId;
    this.armedSkillSquadId = this.armedSkillSquadId === squadId ? null : squadId;
    this.callbacks.onHUDUpdate?.(this);
  }

  _aliveCount(sq) {
    return sq.soldiers.filter((s) => s.alive).length;
  }

  _squadCenter(sq) {
    const alive = sq.soldiers.filter((s) => s.alive);
    if (alive.length === 0) return gridToWorld(sq.targetTile.x, sq.targetTile.z, 1);
    const sum = new THREE.Vector3();
    alive.forEach((s) => sum.add(s.pos));
    return sum.divideScalar(alive.length);
  }

  _issueOrderToTile(gx, gz) {
    const sq = this.squads.find((s) => s.id === this.selectedSquadId);
    if (!sq) return;
    const elev = this.layout.grid[gz][gx];
    if (elev < 0) return;

    // Armed Active Skill!
    if (this.armedSkillSquadId === sq.id && sq.cls.skill) {
      this._triggerSkill(sq, gx, gz, elev);
      this.armedSkillSquadId = null;
      this.selectedSquadId = null;
      this.scene3d.hideCursor();
      this.callbacks.onHUDUpdate?.(this);
      return;
    }

    // Cancel any current house replenish
    if (sq.replenishingHouse) {
      sq.replenishingHouse.replenishingSquadId = null;
      sq.replenishingHouse = null;
      sq.soldiers.forEach((s) => {
        s.hiddenInHouse = false;
        s.mesh.visible = s.alive;
      });
    }

    // Check if clicked an intact house to replenish!
    const house = this.layout.houses.find((h) => h.x === gx && h.z === gz && !h.destroyed);
    if (house && this._aliveCount(sq) < sq.maxCount && !house.replenishingSquadId) {
      sq.targetTile = { x: gx, z: gz };
      sq.replenishingHouse = house;
      house.replenishingSquadId = sq.id;
      house.replenishTimer = 6.5;
      sfx.order();
    } else {
      sq.targetTile = { x: gx, z: gz };
      sfx.order();
    }

    this.selectedSquadId = null;
    this.scene3d.hideCursor();
    this.callbacks.onHUDUpdate?.(this);
  }

  _triggerSkill(sq, gx, gz, elev) {
    const skill = sq.cls.skill;
    const targetPos = gridToWorld(gx, gz, elev);
    sq.skillCooldown = skill.cooldown;
    sfx.horn();

    if (skill.id === 'volley') {
      // Rain 14 arrows onto target tile!
      const from = this._squadCenter(sq);
      for (let i = 0; i < 14; i++) {
        const dest = targetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.9, 0, (Math.random() - 0.5) * 1.9));
        this._spawnArrow(from, dest, false, sq.cls.dmg[0] * 1.45);
      }
    } else if (skill.id === 'plunge' || skill.id === 'charge') {
      // Move squad immediately onto target tile with massive shockwave knockback!
      sq.targetTile = { x: gx, z: gz };
      sq.soldiers.forEach((s) => {
        if (!s.alive) return;
        s.pos.set(targetPos.x + (Math.random() - 0.5) * 0.7, targetPos.y, targetPos.z + (Math.random() - 0.5) * 0.7);
        s.mesh.position.copy(s.pos);
      });
      this.scene3d.spawnParticles(targetPos, 0xfacc15, 16, 3.8, 3.2);
      this.vikings.forEach((v) => {
        if (!v.alive) return;
        const d = v.pos.distanceTo(targetPos);
        if (d < 2.6) {
          const dir = v.pos.clone().sub(targetPos).setY(0).normalize();
          v.vel.addScaledVector(dir, 6.5);
          this._damageViking(v, 42, false);
        }
      });
    }
  }

  _spawnNextWave() {
    this.waveIndex += 1;
    const difficulty = this.islandNode.difficulty || 1;
    const boatCount = Math.min(3, 1 + Math.floor((this.waveIndex + difficulty) / 2));
    const beaches = this.layout.beachTiles;

    const pool = this.islandNode.enemyTypes || ['raider', 'shield'];

    for (let b = 0; b < boatCount; b++) {
      const beach = beaches[Math.floor(Math.random() * beaches.length)];
      if (!beach) continue;
      const landPos = gridToWorld(beach.x, beach.z, 0);
      const outDir = new THREE.Vector3(landPos.x, 0, landPos.z).normalize();
      if (outDir.lengthSq() < 0.01) outDir.set(1, 0, 0);
      const startPos = landPos.clone().addScaledVector(outDir, 13.5);
      startPos.y = -0.02;

      const vTypeId = pool[(this.waveIndex + b) % pool.length];
      const vType = VIKING_TYPES[vTypeId] || VIKING_TYPES.raider;
      const count = vTypeId === 'brute' ? 2 + Math.floor(difficulty / 2) : 4 + difficulty;

      const boatMesh = this.scene3d.createLongshipMesh();
      boatMesh.position.copy(startPos);
      boatMesh.lookAt(landPos.x, -0.02, landPos.z);

      // Horizon warning badge
      const warnEl = document.createElement('div');
      warnEl.className = 'horizon-warn';
      warnEl.textContent = `⚠ ${vType.name} (${count})`;
      this.overlayEl.appendChild(warnEl);

      this.boats.push({
        mesh: boatMesh,
        pos: startPos,
        landPos,
        beach,
        vType,
        count,
        landed: false,
        warnEl
      });
    }

    sfx.horn();
    this.callbacks.onHUDUpdate?.(this);
  }

  _disembarkBoat(boat) {
    boat.landed = true;
    boat.warnEl?.remove();
    sfx.splash();
    this.scene3d.spawnParticles(boat.landPos, 0xe2f1f8, 10, 2.2, 2.0);

    for (let i = 0; i < boat.count; i++) {
      const offset = new THREE.Vector3((Math.random() - 0.5) * 0.9, 0, (Math.random() - 0.5) * 0.9);
      const pos = boat.landPos.clone().add(offset);
      const mesh = this.scene3d.createWarriorMesh({
        isEnemy: true,
        unitClass: boat.vType.id,
        color: boat.vType.color,
        scale: boat.vType.scale
      });
      mesh.position.copy(pos);
      this.vikings.push({
        type: boat.vType,
        mesh,
        pos,
        vel: new THREE.Vector3(),
        hp: boat.vType.hp,
        maxHp: boat.vType.hp,
        atkTimer: Math.random() * 0.5,
        alive: true
      });
    }
  }

  _spawnArrow(fromPos, targetPos, isEnemy, dmg) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.42, 4),
      new THREE.MeshBasicMaterial({ color: isEnemy ? 0xef4444 : 0xf8fafc })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(fromPos).add(new THREE.Vector3(0, 0.45, 0));
    this.scene3d.fxGroup.add(mesh);

    const dist = fromPos.distanceTo(targetPos);
    const flightTime = Math.max(0.32, dist / 9.5);
    const vel = targetPos.clone().sub(fromPos).divideScalar(flightTime);
    vel.y = 4.2 * flightTime;

    this.projectiles.push({ mesh, pos: mesh.position.clone(), vel, isEnemy, dmg, life: flightTime + 0.15 });
    sfx.bow();
  }

  _damageViking(v, dmg, isArrow) {
    if (!v.alive) return;
    if (isArrow && Math.random() < v.type.shieldBlock) {
      this.scene3d.spawnParticles(v.pos, 0xcbd5e1, 3, 1.0, 1.0);
      return;
    }
    v.hp -= dmg;
    if (v.hp <= 0) {
      v.alive = false;
      this.scene3d.entityGroup.remove(v.mesh);
      this.scene3d.spawnBloodDecal(v.pos);
      this.scene3d.spawnParticles(v.pos, 0xb91c1c, 6, 1.8, 1.8);
    }
  }

  _damageDefender(sq, s, dmg, isArrow) {
    if (!s.alive) return;
    if (isArrow && Math.random() < sq.cls.shieldBlock) {
      this.scene3d.spawnParticles(s.pos, 0xe2e8f0, 3, 1.0, 1.0);
      return;
    }
    const mult = sq.cmd.trait === 'iron_skin' ? 0.8 : 1.0;
    s.hp -= dmg * mult;
    if (s.hp <= 0) {
      s.alive = false;
      this.scene3d.entityGroup.remove(s.mesh);
      this.scene3d.spawnBloodDecal(s.pos);
      this.scene3d.spawnParticles(s.pos, 0x991b1b, 6, 1.8, 1.8);
      this.callbacks.onHUDUpdate?.(this);
    }
  }

  _getElevationAtWorld(x, z) {
    const half = (GRID_N - 1) * 0.5;
    const gx = Math.round(x / TILE_SIZE + half);
    const gz = Math.round(z / TILE_SIZE + half);
    if (gx < 0 || gz < 0 || gx >= GRID_N || gz >= GRID_N) return -1;
    return this.layout.grid[gz][gx];
  }

  update(rawDt) {
    if (!this.active) return;

    // Signature Bad North Tactical Slow-Motion when a Commander is selected!
    const timeScale = this.paused ? 0 : this.selectedSquadId ? 0.16 : this.fastForward ? 1.9 : 1.0;
    const dt = Math.min(0.05, rawDt) * timeScale;

    if (dt > 0 && !this.battleEnded) {
      // Wave spawner
      if (this.waveIndex < this.totalWaves) {
        this.waveTimer -= dt;
        const aliveVikings = this.vikings.filter((v) => v.alive).length;
        const activeBoats = this.boats.filter((b) => !b.landed).length;
        if (this.waveTimer <= 0 || (this.waveIndex > 0 && aliveVikings === 0 && activeBoats === 0)) {
          this._spawnNextWave();
          this.waveTimer = 15.5;
        }
      }

      // Boats rowing in
      this.boats.forEach((b) => {
        if (b.landed) return;
        const dir = b.landPos.clone().sub(b.pos);
        dir.y = 0;
        const dist = dir.length();
        if (dist < 0.75) {
          this._disembarkBoat(b);
        } else {
          dir.normalize();
          b.pos.addScaledVector(dir, 1.9 * dt);
          b.mesh.position.copy(b.pos);
          // Project warning badge clamped inside screen edges
          const scr = this.scene3d.projectToScreen(b.pos);
          const pad = 48;
          const cx = Math.max(pad, Math.min(window.innerWidth - pad, scr.x));
          const cy = Math.max(66, Math.min(window.innerHeight - 110, scr.y));
          b.warnEl.style.left = `${cx}px`;
          b.warnEl.style.top = `${cy}px`;
        }
      });

      // Update Defender Squads & House Replenishment
      this.squads.forEach((sq) => {
        if (sq.skillCooldown > 0) sq.skillCooldown = Math.max(0, sq.skillCooldown - dt);

        // House replenish timer
        if (sq.replenishingHouse) {
          const h = sq.replenishingHouse;
          if (h.destroyed) {
            sq.replenishingHouse = null;
            sq.soldiers.forEach((s) => {
              s.hiddenInHouse = false;
              s.mesh.visible = s.alive;
            });
          } else {
            const hPos = gridToWorld(h.x, h.z, h.elev);
            let allInside = true;
            sq.soldiers.forEach((s) => {
              if (!s.alive) return;
              if (s.pos.distanceTo(hPos) > 0.65) {
                allInside = false;
                const d = hPos.clone().sub(s.pos).setY(0).normalize();
                s.pos.addScaledVector(d, sq.cls.speed * dt);
                s.mesh.position.copy(s.pos);
              } else {
                s.hiddenInHouse = true;
                s.mesh.visible = false;
              }
            });
            if (allInside) {
              h.replenishTimer -= dt;
              if (h.replenishTimer <= 0) {
                // Full squad restored!
                const lvIdx = Math.min(2, (sq.cmd.level || 1) - 1);
                sq.soldiers.forEach((s) => {
                  if (!s.alive) {
                    s.alive = true;
                    s.hp = s.maxHp;
                    this.scene3d.entityGroup.add(s.mesh);
                  } else {
                    s.hp = s.maxHp;
                  }
                  s.hiddenInHouse = false;
                  s.mesh.visible = true;
                  s.pos.copy(hPos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
                  s.mesh.position.copy(s.pos);
                });
                h.replenishingSquadId = null;
                sq.replenishingHouse = null;
                sfx.coin();
                this.callbacks.onHUDUpdate?.(this);
              }
            }
            return;
          }
        }

        const tElev = this.layout.grid[sq.targetTile.z][sq.targetTile.x];
        const tileWorld = gridToWorld(sq.targetTile.x, sq.targetTile.z, tElev);
        const speedMult = sq.cmd.trait === 'fleet_foot' ? 1.25 : 1.0;

        sq.soldiers.forEach((s, i) => {
          if (!s.alive || s.hiddenInHouse) return;
          s.atkTimer = Math.max(0, s.atkTimer - dt);

          // Apply knockback velocity & drowning check
          if (s.vel.lengthSq() > 0.02) {
            s.pos.addScaledVector(s.vel, dt);
            s.vel.multiplyScalar(Math.max(0, 1 - 6 * dt));
          }
          const curElev = this._getElevationAtWorld(s.pos.x, s.pos.z);
          if (curElev < 0) {
            // Knocked into the sea -> Drown!
            sfx.splash();
            this.scene3d.spawnParticles(s.pos, 0xe2f1f8, 8, 2.0, 2.2);
            this._damageDefender(sq, s, 9999, false);
            return;
          }
          s.pos.y = curElev * 0.65 + 0.16;

          // Formation slot on target tile
          const angle = (i / Math.max(1, sq.maxCount)) * Math.PI * 2;
          const rad = s.isCommander ? 0 : 0.42;
          const slotPos = tileWorld.clone().add(new THREE.Vector3(Math.cos(angle) * rad, 0, Math.sin(angle) * rad));

          // Find nearest alive Viking
          let nearest = null;
          let minDist = Infinity;
          for (const v of this.vikings) {
            if (!v.alive) continue;
            const d = s.pos.distanceTo(v.pos);
            if (d < minDist) {
              minDist = d;
              nearest = v;
            }
          }

          const distToSlot = s.pos.distanceTo(slotPos);
          const isMoving = distToSlot > 0.25;

          if (sq.cls.id === 'archer') {
            if (isMoving) {
              const dir = slotPos.clone().sub(s.pos).setY(0).normalize();
              s.pos.addScaledVector(dir, sq.cls.speed * speedMult * dt);
              s.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            } else if (nearest && minDist <= sq.cls.range && s.atkTimer <= 0) {
              s.atkTimer = 1.45;
              s.mesh.lookAt(nearest.pos.x, s.pos.y, nearest.pos.z);
              this._spawnArrow(s.pos, nearest.pos, false, s.dmg);
            }
          } else {
            // Melee / Pikemen
            if (nearest && minDist <= sq.cls.range && (!isMoving || sq.cls.id !== 'pikemen')) {
              s.mesh.lookAt(nearest.pos.x, s.pos.y, nearest.pos.z);
              if (s.atkTimer <= 0) {
                s.atkTimer = sq.cls.id === 'pikemen' ? 0.72 : 0.85;
                sfx.clash();
                const kb = sq.cls.knockback * (sq.cmd.trait === 'heavy_weapons' ? 1.6 : 1.0);
                const pushDir = nearest.pos.clone().sub(s.pos).setY(0).normalize();
                nearest.vel.addScaledVector(pushDir, kb * 2.2);
                this._damageViking(nearest, s.dmg, false);
              }
            } else if (nearest && minDist < 1.9 && !isMoving && sq.cls.id !== 'pikemen') {
              // Step slightly toward nearby attacker
              const dir = nearest.pos.clone().sub(s.pos).setY(0).normalize();
              s.pos.addScaledVector(dir, sq.cls.speed * speedMult * dt);
              s.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            } else if (isMoving) {
              const dir = slotPos.clone().sub(s.pos).setY(0).normalize();
              s.pos.addScaledVector(dir, sq.cls.speed * speedMult * dt);
              s.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            }
          }

          s.mesh.position.copy(s.pos);
        });
      });

      // Update Vikings AI
      this.vikings.forEach((v) => {
        if (!v.alive) return;
        v.atkTimer = Math.max(0, v.atkTimer - dt);

        if (v.vel.lengthSq() > 0.02) {
          v.pos.addScaledVector(v.vel, dt);
          v.vel.multiplyScalar(Math.max(0, 1 - 5.5 * dt));
        }

        const curElev = this._getElevationAtWorld(v.pos.x, v.pos.z);
        if (curElev < 0) {
          // Viking knocked into the ocean -> Instant Drown!
          sfx.splash();
          this.scene3d.spawnParticles(v.pos, 0xe2f1f8, 10, 2.2, 2.4);
          this._damageViking(v, 9999, false);
          return;
        }
        v.pos.y = curElev * 0.65 + 0.16;

        // Find nearest visible defender
        let targetDef = null;
        let targetSq = null;
        let minDefDist = Infinity;
        for (const sq of this.squads) {
          for (const s of sq.soldiers) {
            if (!s.alive || s.hiddenInHouse) continue;
            const d = v.pos.distanceTo(s.pos);
            if (d < minDefDist) {
              minDefDist = d;
              targetDef = s;
              targetSq = sq;
            }
          }
        }

        // Find nearest intact house
        let targetHouse = null;
        let minHouseDist = Infinity;
        for (const h of this.layout.houses) {
          if (h.destroyed) continue;
          const hp = gridToWorld(h.x, h.z, h.elev);
          const d = v.pos.distanceTo(hp);
          if (d < minHouseDist) {
            minHouseDist = d;
            targetHouse = h;
          }
        }

        if (v.type.id === 'archer' && targetDef && minDefDist <= v.type.range) {
          v.mesh.lookAt(targetDef.pos.x, v.pos.y, targetDef.pos.z);
          if (v.atkTimer <= 0) {
            v.atkTimer = 1.65;
            this._spawnArrow(v.pos, targetDef.pos, true, v.type.dmg);
          }
        } else if (targetDef && minDefDist <= v.type.range) {
          v.mesh.lookAt(targetDef.pos.x, v.pos.y, targetDef.pos.z);
          if (v.atkTimer <= 0) {
            v.atkTimer = 0.95;
            sfx.clash();
            const push = targetDef.pos.clone().sub(v.pos).setY(0).normalize();
            targetDef.vel.addScaledVector(push, (v.type.knockback || 1.0) * 1.8);
            this._damageDefender(targetSq, targetDef, v.type.dmg, false);
          }
        } else if (targetDef && minDefDist < 2.8) {
          const dir = targetDef.pos.clone().sub(v.pos).setY(0).normalize();
          v.pos.addScaledVector(dir, v.type.speed * dt);
          v.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        } else if (targetHouse) {
          const hp = gridToWorld(targetHouse.x, targetHouse.z, targetHouse.elev);
          if (minHouseDist < 1.15) {
            // Torch the cottage!
            if (v.atkTimer <= 0) {
              v.atkTimer = 1.1;
              targetHouse.hp -= 16;
              targetHouse.burning = true;
              this.scene3d.spawnParticles(hp.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xf97316, 6, 1.2, 2.2);
              if (targetHouse.hp <= 0 && !targetHouse.destroyed) {
                targetHouse.destroyed = true;
                this.scene3d.markHouseDestroyed(targetHouse.id);
                this.callbacks.onHUDUpdate?.(this);
              }
            }
          } else {
            const dir = hp.clone().sub(v.pos).setY(0).normalize();
            v.pos.addScaledVector(dir, v.type.speed * dt);
            v.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          }
        }

        v.mesh.position.copy(v.pos);
      });

      // Update Arrows
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        pr.vel.y -= 8.4 * dt;
        pr.pos.addScaledVector(pr.vel, dt);
        pr.mesh.position.copy(pr.pos);

        let hit = false;
        if (pr.isEnemy) {
          for (const sq of this.squads) {
            for (const s of sq.soldiers) {
              if (!s.alive || s.hiddenInHouse) continue;
              if (s.pos.distanceTo(pr.pos) < 0.45) {
                this._damageDefender(sq, s, pr.dmg, true);
                hit = true;
                break;
              }
            }
            if (hit) break;
          }
        } else {
          for (const v of this.vikings) {
            if (!v.alive) continue;
            if (v.pos.distanceTo(pr.pos) < 0.5) {
              this._damageViking(v, pr.dmg, true);
              hit = true;
              break;
            }
          }
        }

        if (hit || pr.life <= 0 || pr.pos.y < -0.1) {
          this.scene3d.fxGroup.remove(pr.mesh);
          this.projectiles.splice(i, 1);
        }
      }

      // Check Victory / Defeat
      const aliveDefenders = this.squads.reduce((sum, sq) => sum + this._aliveCount(sq), 0);
      const aliveVikings = this.vikings.filter((v) => v.alive).length;
      const activeBoats = this.boats.filter((b) => !b.landed).length;

      if (aliveDefenders === 0) {
        this._finishBattle(false);
      } else if (this.waveIndex >= this.totalWaves && aliveVikings === 0 && activeBoats === 0) {
        this._finishBattle(true);
      }
    }

    this.scene3d.updateVisuals(rawDt);
  }

  _finishBattle(victory) {
    this.battleEnded = true;
    this.selectedSquadId = null;
    this.armedSkillSquadId = null;
    this.scene3d.hideCursor();

    const intactHouses = this.layout.houses.filter((h) => !h.destroyed);
    const totalGold = victory ? intactHouses.reduce((s, h) => s + h.gold, 0) : 0;
    const survivors = this.squads.filter((sq) => this._aliveCount(sq) > 0).map((sq) => sq.id);
    const fallen = this.squads.filter((sq) => this._aliveCount(sq) === 0).map((sq) => sq.id);

    if (victory) sfx.victory();
    this.callbacks.onBattleEnd?.({
      victory,
      islandNode: this.islandNode,
      intactHouses: intactHouses.length,
      totalHouses: this.layout.houses.length,
      totalGold,
      survivors,
      fallen
    });
  }

  _bindPointer() {
    const dom = this.scene3d.renderer.domElement;
    let downX = 0;
    let downY = 0;

    dom.addEventListener('pointermove', (e) => {
      if (!this.active || !this.selectedSquadId) return;
      const hit = this._raycastTile(e);
      if (hit) {
        const sq = this.squads.find((s) => s.id === this.selectedSquadId);
        this.scene3d.showCursorAt(
          hit.gx,
          hit.gz,
          hit.elev,
          sq ? this._squadCenter(sq) : null,
          Boolean(this.armedSkillSquadId)
        );
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    dom.addEventListener('pointerup', (e) => {
      if (!this.active || this.battleEnded) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      const hit = this._raycastTile(e);
      if (!hit) return;

      if (this.selectedSquadId) {
        this._issueOrderToTile(hit.gx, hit.gz);
      } else {
        // Clicking directly on a squad on the island selects it!
        const tileWorld = gridToWorld(hit.gx, hit.gz, hit.elev);
        let best = null;
        let bestD = 1.4;
        for (const sq of this.squads) {
          if (this._aliveCount(sq) === 0) continue;
          const d = this._squadCenter(sq).distanceTo(tileWorld);
          if (d < bestD) {
            bestD = d;
            best = sq;
          }
        }
        if (best) this.selectSquad(best.id);
      }
    });
  }

  _raycastTile(e) {
    const rect = this.scene3d.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.scene3d.camera);
    const hits = this.raycaster.intersectObjects(this.scene3d.tileMeshes, false);
    return hits.length > 0 ? hits[0].object.userData : null;
  }
}
