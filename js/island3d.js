import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BIOMES } from './gameData.js';

export const TILE_SIZE = 1.6;
export const GRID_N = 9;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gridToWorld(gx, gz, elev = 0) {
  const half = (GRID_N - 1) * 0.5;
  return new THREE.Vector3((gx - half) * TILE_SIZE, elev * 0.65 + 0.16, (gz - half) * TILE_SIZE);
}

export function generateIslandLayout(seed = 101, houseCount = 3, biomeIdx = 0) {
  const rand = mulberry32(seed);
  const grid = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(-1));
  const cx = (GRID_N - 1) * 0.5;
  const cz = (GRID_N - 1) * 0.5;

  // Sculpt organic island silhouette with beaches (0), mid plateau (1), and high cliff (2)
  for (let z = 0; z < GRID_N; z++) {
    for (let x = 0; x < GRID_N; x++) {
      const dx = (x - cx) / 3.7;
      const dz = (z - cz) / 3.7;
      const dist = Math.hypot(dx, dz) + (rand() - 0.5) * 0.28;
      if (dist < 0.45) grid[z][x] = 2;
      else if (dist < 0.78) grid[z][x] = 1;
      else if (dist < 1.04) grid[z][x] = 0;
    }
  }
  // Ensure center is always land
  grid[4][4] = Math.max(1, grid[4][4]);
  grid[4][3] = Math.max(1, grid[4][3]);
  grid[3][4] = Math.max(1, grid[3][4]);

  // Identify walkable beach tiles & house tiles
  const beachTiles = [];
  const highTiles = [];
  for (let z = 0; z < GRID_N; z++) {
    for (let x = 0; x < GRID_N; x++) {
      if (grid[z][x] === 0) beachTiles.push({ x, z });
      if (grid[z][x] >= 1) highTiles.push({ x, z, elev: grid[z][x] });
    }
  }

  // Place Nordic Cottages on level 1-2 tiles (spaced apart)
  const houses = [];
  const shuffled = highTiles.sort(() => rand() - 0.5);
  for (const t of shuffled) {
    if (houses.length >= houseCount) break;
    if (houses.some((h) => Math.hypot(h.x - t.x, h.z - t.z) < 2.0)) continue;
    const isBig = houses.length === 0;
    houses.push({
      id: `h_${houses.length}`,
      x: t.x,
      z: t.z,
      elev: t.elev,
      gold: isBig ? 3 : 2,
      hp: isBig ? 140 : 100,
      maxHp: isBig ? 140 : 100,
      burning: false,
      destroyed: false,
      replenishingSquadId: null,
      replenishTimer: 0
    });
  }

  return {
    seed,
    grid,
    houses,
    beachTiles,
    biome: BIOMES[biomeIdx % BIOMES.length]
  };
}

export class IslandScene3D {
  constructor(container) {
    this.container = container;
    this.islandGroup = new THREE.Group();
    this.entityGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.tileMeshes = [];
    this.houseMeshes = new Map();
    this.foamRings = [];
    this.clouds = [];
    this.chimneySmoke = [];
    this.particles = [];
    this.clock = new THREE.Clock();
    this.autoOrbit = true;
    this.seaGeo = null;
    this.seaBaseY = null;

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initSea();
    this._initClouds();
    this._initSelectionCursor();
    this._bindResize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x23394a);
    this.scene.fog = new THREE.FogExp2(0x23394a, 0.022);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 140);
    this.camera.position.set(12.5, 13.2, 12.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.target.set(0, 0.8, 0);
    this.controls.minDistance = 9;
    this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI / 2.35;
    this.controls.minPolarAngle = Math.PI / 6;

    this.scene.add(this.islandGroup, this.entityGroup, this.fxGroup);
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.2);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 2.2);
    this.sun.position.set(14, 22, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const d = 14;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0004;
    this.rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rim.position.set(-14, 10, -12);
    this.scene.add(this.hemi, this.sun, this.rim);
  }

  _initSea() {
    this.seaGeo = new THREE.PlaneGeometry(160, 160, 36, 36);
    this.seaGeo.rotateX(-Math.PI / 2);
    const pos = this.seaGeo.attributes.position;
    this.seaBaseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) this.seaBaseY[i] = pos.getY(i);

    this.seaMat = new THREE.MeshStandardMaterial({
      color: 0x1a364a,
      roughness: 0.32,
      metalness: 0.18,
      flatShading: true
    });
    this.seaMesh = new THREE.Mesh(this.seaGeo, this.seaMat);
    this.seaMesh.position.y = -0.09;
    this.seaMesh.receiveShadow = true;
    this.scene.add(this.seaMesh);
  }

  _initClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.95,
      transparent: true,
      opacity: 0.82,
      flatShading: true
    });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + (b === 1 ? 0.25 : 0), 0), cloudMat);
        puff.scale.set(1.5, 0.55, 1.0);
        puff.position.set((b - 1) * 0.8, (b === 1 ? 0.15 : 0), (b % 2) * 0.2);
        cg.add(puff);
      }
      cg.position.set(-16 + i * 6.5, 7.2 + (i % 2) * 1.4, -10 + (i % 3) * 7);
      this.scene.add(cg);
      this.clouds.push({ mesh: cg, speed: 0.28 + (i % 3) * 0.12 });
    }
  }

  _initSelectionCursor() {
    const geo = new THREE.RingGeometry(0.55, 0.72, 4);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI / 4);
    this.cursorMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.cursorMesh.visible = false;
    this.scene.add(this.cursorMesh);

    // Dotted tactical path line
    this.pathLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({ color: 0xf8fafc, dashSize: 0.25, gapSize: 0.18 })
    );
    this.pathLine.visible = false;
    this.scene.add(this.pathLine);
  }

  showCursorAt(gx, gz, elev, fromWorldPos = null, isSkill = false) {
    const pos = gridToWorld(gx, gz, elev);
    this.cursorMesh.position.set(pos.x, pos.y + 0.05, pos.z);
    this.cursorMesh.material.color.setHex(isSkill ? 0xfacc15 : 0xffffff);
    this.cursorMesh.visible = true;

    if (fromWorldPos) {
      const mid = fromWorldPos.clone().lerp(pos, 0.5);
      mid.y += 1.2;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(fromWorldPos.x, fromWorldPos.y + 0.35, fromWorldPos.z),
        mid,
        new THREE.Vector3(pos.x, pos.y + 0.12, pos.z)
      );
      this.pathLine.geometry.dispose();
      this.pathLine.geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(18));
      this.pathLine.computeLineDistances();
      this.pathLine.material.color.setHex(isSkill ? 0xfacc15 : 0xf8fafc);
      this.pathLine.visible = true;
    } else {
      this.pathLine.visible = false;
    }
  }

  hideCursor() {
    this.cursorMesh.visible = false;
    this.pathLine.visible = false;
  }

  rotateBy(deltaRad) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaRad);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  clearAll() {
    [this.islandGroup, this.entityGroup, this.fxGroup].forEach((g) => {
      while (g.children.length > 0) g.remove(g.children[0]);
    });
    this.tileMeshes = [];
    this.houseMeshes.clear();
    this.foamRings = [];
    this.chimneySmoke = [];
    this.particles = [];
    this.hideCursor();
  }

  buildIsland(layout) {
    this.clearAll();
    const { grid, houses, biome } = layout;

    this.scene.background.setHex(biome.sky);
    this.scene.fog.color.setHex(biome.sky);
    this.seaMat.color.setHex(biome.sea);

    const grassMat = new THREE.MeshStandardMaterial({ color: biome.grass, roughness: 0.88, flatShading: true });
    const sandMat = new THREE.MeshStandardMaterial({ color: biome.sand, roughness: 0.92, flatShading: true });
    const cliffMat = new THREE.MeshStandardMaterial({ color: biome.cliff, roughness: 0.86, flatShading: true });
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe2f1f8, transparent: true, opacity: 0.42 });

    const houseTileSet = new Set(houses.map((h) => `${h.x},${h.z}`));
    const rand = mulberry32(layout.seed + 77);

    for (let z = 0; z < GRID_N; z++) {
      for (let x = 0; x < GRID_N; x++) {
        const elev = grid[z][x];
        if (elev < 0) continue;

        const wPos = gridToWorld(x, z, elev);
        const fullH = elev * 0.65 + 0.55;

        // Cliff rock base
        const rock = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.99, fullH, TILE_SIZE * 0.99), cliffMat);
        rock.position.set(wPos.x, wPos.y - fullH * 0.5 - 0.08, wPos.z);
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.islandGroup.add(rock);

        // Top grassy/sandy cap (raycast target!)
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE * 0.99, 0.16, TILE_SIZE * 0.99),
          elev === 0 ? sandMat : grassMat
        );
        cap.position.set(wPos.x, wPos.y - 0.08, wPos.z);
        cap.receiveShadow = true;
        cap.userData = { gx: x, gz: z, elev };
        this.islandGroup.add(cap);
        this.tileMeshes.push(cap);

        // Shoreline white foam around beach tiles
        if (elev === 0) {
          const foam = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 1.18, 0.03, TILE_SIZE * 1.18), foamMat);
          foam.position.set(wPos.x, -0.05, wPos.z);
          this.islandGroup.add(foam);
          this.foamRings.push({ mesh: foam, phase: rand() * Math.PI * 2 });
        }

        // Stylized Nordic Pine Trees on empty tiles
        if (elev >= 1 && !houseTileSet.has(`${x},${z}`) && rand() < 0.24) {
          this._addPineTree(wPos.x + (rand() - 0.5) * 0.7, wPos.y, wPos.z + (rand() - 0.5) * 0.7, biome.id);
        }
      }
    }

    // Build Nordic Cottages
    houses.forEach((h) => this._buildCottage(h));
  }

  _addPineTree(x, y, z, biomeId) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.085, 0.32, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 })
    );
    trunk.position.y = 0.16;
    const leafCol = biomeId === 'winter' ? 0x3b5954 : biomeId === 'autumn' ? 0xb45309 : 0x2f5e3e;
    const leafCol2 = biomeId === 'winter' ? 0xdbeafe : biomeId === 'autumn' ? 0xd97706 : 0x3d754e;
    const cone1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.56, 6),
      new THREE.MeshStandardMaterial({ color: leafCol, roughness: 0.85, flatShading: true })
    );
    cone1.position.y = 0.52;
    cone1.castShadow = true;
    const cone2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.23, 0.48, 6),
      new THREE.MeshStandardMaterial({ color: leafCol2, roughness: 0.85, flatShading: true })
    );
    cone2.position.y = 0.82;
    cone2.castShadow = true;
    g.add(trunk, cone1, cone2);
    this.islandGroup.add(g);
  }

  _buildCottage(house) {
    const pos = gridToWorld(house.x, house.z, house.elev);
    const g = new THREE.Group();
    g.position.copy(pos);

    const w = house.gold >= 3 ? 1.15 : 0.88;
    const d = house.gold >= 3 ? 0.95 : 0.78;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: house.gold >= 3 ? 0x384654 : 0x5c5146, roughness: 0.88, flatShading: true });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 });

    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, 0.58, d), wallMat);
    walls.position.y = 0.29;
    walls.castShadow = true;
    walls.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.82, 0.58, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.85;
    roof.castShadow = true;

    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.35, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    chimney.position.set(w * 0.22, 0.98, -d * 0.15);

    const smoke = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.08, 0),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 })
    );
    smoke.position.set(w * 0.22, 1.24, -d * 0.15);
    this.chimneySmoke.push({ mesh: smoke, baseY: 1.2, phase: Math.random() * 4 });

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, d + 0.03), winMat);
    win.position.set(0.18, 0.32, 0);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.34, d + 0.03),
      new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 })
    );
    door.position.set(-0.18, 0.17, 0);

    g.add(walls, roof, chimney, smoke, win, door);
    this.islandGroup.add(g);
    this.houseMeshes.set(house.id, { group: g, walls, roof, winMat, smoke });
  }

  markHouseDestroyed(houseId) {
    const rec = this.houseMeshes.get(houseId);
    if (!rec) return;
    rec.roof.visible = false;
    rec.walls.scale.y = 0.35;
    rec.walls.position.y = 0.1;
    rec.walls.material = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.95 });
    rec.winMat.emissiveIntensity = 0;
    if (rec.smoke) rec.smoke.visible = false;
  }

  // Minimalist Bad North Warrior Silhouette
  createWarriorMesh({ isEnemy, unitClass, color, isCommander = false, scale = 1.0 }) {
    const g = new THREE.Group();
    const bodyCol = isEnemy ? color || '#1e293b' : '#f1f5f9';
    const cloakCol = isEnemy ? '#991b1b' : color || '#3b82f6';

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.13, 0.22, 5, 8),
      new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.72 })
    );
    body.position.y = 0.24;
    body.castShadow = true;
    g.add(body);

    // Nordic Helmet / Cloak Band
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: isEnemy ? 0x111827 : 0x94a3b8, roughness: 0.4, metalness: 0.35 })
    );
    helmet.position.y = 0.36;
    g.add(helmet);

    // Colored Banner/Shoulders (identifies Commander squad at a glance!)
    const cloak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: cloakCol, roughness: 0.75 })
    );
    cloak.position.y = 0.22;
    g.add(cloak);

    // Commander Horns / Crown
    if (isCommander || (isEnemy && unitClass === 'brute')) {
      const hornMat = new THREE.MeshStandardMaterial({ color: isEnemy ? 0xef4444 : 0xfacc15, roughness: 0.3 });
      [-0.14, 0.14].forEach((hx) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 5), hornMat);
        horn.position.set(hx, 0.48, 0);
        horn.rotation.z = hx > 0 ? -0.45 : 0.45;
        g.add(horn);
      });
    }

    // Class Weapon Silhouette
    if (unitClass === 'infantry' || unitClass === 'shield') {
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.04, 10),
        new THREE.MeshStandardMaterial({ color: isEnemy ? 0xb91c1c : cloakCol, roughness: 0.6 })
      );
      shield.rotation.x = Math.PI / 2;
      shield.position.set(-0.14, 0.24, 0.14);
      g.add(shield);
      const sword = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.32, 0.035),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 })
      );
      sword.position.set(0.16, 0.3, 0.12);
      sword.rotation.x = 0.4;
      g.add(sword);
    } else if (unitClass === 'pikemen') {
      const pike = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 1.35, 6),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
      );
      pike.rotation.x = Math.PI / 2.25;
      pike.position.set(0.13, 0.28, 0.48);
      g.add(pike);
    } else if (unitClass === 'archer') {
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.02, 5, 10, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
      );
      bow.rotation.y = Math.PI / 2;
      bow.position.set(0.14, 0.28, 0.12);
      g.add(bow);
    } else {
      // Militia / Raider axe
      const axe = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.28, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 })
      );
      axe.position.set(0.16, 0.28, 0.1);
      g.add(axe);
    }

    const s = scale * (isCommander ? 1.18 : 1.0);
    g.scale.setScalar(s);
    this.entityGroup.add(g);
    return g;
  }

  createLongshipMesh() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.32, 2.35),
      new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.86 })
    );
    hull.position.y = 0.14;
    hull.castShadow = true;

    const prow = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.9, 5),
      new THREE.MeshStandardMaterial({ color: 0x26180f, roughness: 0.8 })
    );
    prow.position.set(0, 0.52, 1.18);
    prow.rotation.x = 0.38;

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 1.55, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b3621 })
    );
    mast.position.set(0, 0.85, 0);

    const sail = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.85, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 })
    );
    sail.position.set(0, 1.0, 0.06);
    sail.castShadow = true;

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.86, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    stripe.position.set(0, 1.0, 0.06);

    // Side shields along the hull
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
    for (let s = -0.65; s <= 0.65; s += 0.44) {
      [-0.5, 0.5].forEach((sx) => {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 8), shieldMat);
        sh.rotation.z = Math.PI / 2;
        sh.position.set(sx, 0.24, s);
        g.add(sh);
      });
    }

    g.add(hull, prow, mast, sail, stripe);
    this.entityGroup.add(g);
    return g;
  }

  spawnParticles(pos, color, count = 8, spread = 1.6, up = 2.2) {
    const geo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * spread,
        vy: up * (0.5 + Math.random() * 0.7),
        vz: (Math.random() - 0.5) * spread,
        life: 0.45 + Math.random() * 0.45
      });
    }
  }

  spawnBloodDecal(pos) {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(0.14 + Math.random() * 0.12, 7),
      new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.72 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, pos.y + 0.02, pos.z);
    this.fxGroup.add(m);
  }

  projectToScreen(worldPos) {
    const v = worldPos.clone().project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.container.clientWidth,
      y: (-v.y * 0.5 + 0.5) * this.container.clientHeight,
      inFront: v.z < 1
    };
  }

  updateVisuals(dt) {
    const t = this.clock.elapsedTime;
    if (this.autoOrbit) {
      const ang = t * 0.12;
      this.camera.position.set(Math.cos(ang) * 16.5, 12.2, Math.sin(ang) * 16.5);
      this.camera.lookAt(0, 0.8, 0);
    } else {
      this.controls.update();
    }

    this.foamRings.forEach((f) => {
      const s = 1 + Math.sin(t * 2.1 + f.phase) * 0.04;
      f.mesh.scale.set(s, 1, s);
    });

    // Gentle ocean wave swell
    if (this.seaGeo && this.seaBaseY) {
      const pos = this.seaGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, this.seaBaseY[i] + Math.sin(x * 0.25 + t * 1.4) * 0.08 + Math.cos(z * 0.25 + t * 1.1) * 0.08);
      }
      pos.needsUpdate = true;
    }

    // Drifting clouds
    this.clouds.forEach((c) => {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 22) c.mesh.position.x = -22;
    });

    // Chimney smoke
    this.chimneySmoke.forEach((cs) => {
      if (!cs.mesh.visible) return;
      const cyc = (t * 0.45 + cs.phase) % 1;
      cs.mesh.position.y = cs.baseY + cyc * 0.65;
      cs.mesh.scale.setScalar(0.8 + cyc * 1.1);
      cs.mesh.material.opacity = (1 - cyc) * 0.48;
    });

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 7.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }
}
