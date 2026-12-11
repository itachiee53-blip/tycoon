import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const DESK_SLOTS = [
  { x: -2.3, z: -1.1 },
  { x: 1.4, z: -1.1 },
  { x: -2.3, z: 2.0 },
  { x: 1.4, z: 2.0 },
  { x: 4.9, z: -1.1 },
  { x: 4.9, z: 2.0 },
  { x: -5.4, z: 2.0 },
  { x: 4.9, z: 4.4 }
];

function createWoodFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7c296';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  const tones = ['#e4bc8e', '#eac79d', '#dfb280', '#e7c093', '#e1b585'];
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      ctx.fillStyle = tones[(row * 3 + col + 5) % tones.length];
      ctx.fillRect(x, y, 254, plankH - 2);
      ctx.fillStyle = 'rgba(130, 82, 42, 0.055)';
      ctx.fillRect(x, y + 16, 254, 4);
      ctx.fillRect(x, y + 38, 254, 3);
    }
    ctx.fillStyle = 'rgba(120, 74, 36, 0.16)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 3.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRugTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8e4c8';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#e5a468';
  ctx.lineWidth = 18;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.strokeStyle = '#fff6ea';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, 420, 420);
  ctx.strokeStyle = 'rgba(224, 152, 92, 0.22)';
  ctx.lineWidth = 4;
  for (let y = 92; y <= 420; y += 66) {
    for (let x = 92; x <= 420; x += 66) {
      ctx.beginPath();
      ctx.moveTo(x, y - 16);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x, y + 16);
      ctx.lineTo(x - 16, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScreenTexture(role = 'Programmer') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 144);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 18);
  ['#f87171', '#fbbf24', '#34d399'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(12 + i * 12, 9, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  if (role.includes('Artist')) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10, 26, 165, 108);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(92, 80, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(184, 28, 60, 26);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(184, 62, 60, 26);
    ctx.fillStyle = '#a78bfa';
    ctx.fillRect(184, 96, 60, 26);
  } else if (role.includes('Designer')) {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(48, 55);
    ctx.lineTo(128, 88);
    ctx.lineTo(205, 55);
    ctx.stroke();
    [
      [24, 38, '#10b981'],
      [104, 72, '#f59e0b'],
      [182, 38, '#60a5fa']
    ].forEach(([x, y, col]) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 48, 32);
    });
  } else {
    const colors = ['#38bdf8', '#f472b6', '#4ade80', '#fbbf24', '#c084fc'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = colors[i % colors.length];
      const indent = (i % 3) * 14;
      const w = 60 + ((i * 37) % 120);
      ctx.fillRect(16 + indent, 28 + i * 13, w, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorkboardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8925a';
  ctx.fillRect(0, 0, 256, 160);
  const notes = [
    [18, 20, '#fef08a'],
    [72, 26, '#fbcfe8'],
    [134, 18, '#bae6fd'],
    [190, 28, '#bbf7d0'],
    [34, 82, '#fed7aa'],
    [98, 88, '#fef08a'],
    [164, 80, '#ddd6fe']
  ];
  notes.forEach(([x, y, col]) => {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x + 3, y + 3, 42, 42);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, 42, 42);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x + 21, y + 6, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPosterTexture(bg, accent, emojiText) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 220;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 220);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(80, 95, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emojiText, 80, 98);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(28, 165, 104, 10);
  ctx.fillRect(46, 184, 68, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class OfficeScene3D {
  constructor(container, bubbleContainer, { onSelectStaff } = {}) {
    this.container = container;
    this.bubbleContainer = bubbleContainer;
    this.onSelectStaff = onSelectStaff;
    this.staffUnits = [];
    this.monitors = [];
    this.clickableMeshes = [];
    this.roomGroup = new THREE.Group();
    this.staffGroup = new THREE.Group();
    this.steamParticles = [];
    this.dustMotes = null;
    this.isDeveloping = false;
    this.currentTier = 1;
    this.selectedStaffIdx = -1;
    this.clock = new THREE.Clock();

    this.woodTex = createWoodFloorTexture();
    this.rugTex = createRugTexture();
    this.corkTex = createCorkboardTexture();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initDustMotes();
    this._bindEvents();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xfaecd9);
    this.scene.fog = new THREE.Fog(0xfaecd9, 25, 52);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(35, aspect, 0.1, 100);
    this.camera.position.set(10.8, 9.4, 11.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0.1, 0.9, 0.3);
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI / 2.22;
    this.controls.minPolarAngle = Math.PI / 6.5;

    this.scene.add(this.roomGroup);
    this.scene.add(this.staffGroup);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight(0xfffcf4, 0xd8ad82, 1.3);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0ce, 2.05);
    sun.position.set(10, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 42;
    const d = 13;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    const warmBounce = new THREE.PointLight(0xffb86c, 0.9, 20);
    warmBounce.position.set(-4.5, 4.4, -2.5);
    this.scene.add(warmBounce);

    const rimLight = new THREE.DirectionalLight(0xc7e6ff, 0.5);
    rimLight.position.set(-10, 7, -8);
    this.scene.add(rimLight);
  }

  _initDustMotes() {
    const count = 55;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = 0.6 + Math.random() * 3.6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff8de,
      size: 0.085,
      transparent: true,
      opacity: 0.7
    });
    this.dustMotes = new THREE.Points(geo, mat);
    this.scene.add(this.dustMotes);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  rebuildOffice(tier, staffList, trophyCount = 0) {
    this.currentTier = tier;
    this._clearGroup(this.roomGroup);
    this._clearGroup(this.staffGroup);
    this.staffUnits = [];
    this.monitors = [];
    this.clickableMeshes = [];
    this.steamParticles = [];

    const dims =
      tier === 1
        ? { w: 9.6, d: 8.4 }
        : tier === 2
        ? { w: 12.4, d: 9.4 }
        : tier === 3
        ? { w: 15.0, d: 10.4 }
        : { w: 17.2, d: 11.6 };
    const offsetX = tier >= 3 ? 1.0 : 0;

    // Platform base + rounded oak floor
    const basePlinth = new THREE.Mesh(
      new RoundedBoxGeometry(dims.w + 0.38, 0.54, dims.d + 0.38, 3, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xc28f5e, roughness: 0.85 })
    );
    basePlinth.position.set(offsetX, -0.3, 0);
    basePlinth.receiveShadow = true;
    this.roomGroup.add(basePlinth);

    const floor = new THREE.Mesh(
      new RoundedBoxGeometry(dims.w, 0.14, dims.d, 2, 0.04),
      new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.7 })
    );
    floor.position.set(offsetX, -0.05, 0);
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    // Cozy Woven Rug
    const rug = new THREE.Mesh(
      new RoundedBoxGeometry(dims.w * 0.55, 0.04, dims.d * 0.52, 2, 0.02),
      new THREE.MeshStandardMaterial({ map: this.rugTex, roughness: 0.95 })
    );
    rug.position.set(offsetX - 0.3, 0.03, 0.45);
    rug.receiveShadow = true;
    this.roomGroup.add(rug);

    // Walls
    const wallColor = tier >= 4 ? 0xfffdf8 : 0xfff8ee;
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: tier >= 4 ? 0xd4a04a : 0xc9925c, roughness: 0.65 });
    const wallH = 3.9;

    const backWall = new THREE.Mesh(new RoundedBoxGeometry(dims.w + 0.3, wallH, 0.28, 2, 0.05), wallMat);
    backWall.position.set(offsetX, wallH / 2 - 0.05, -dims.d / 2 - 0.14);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.roomGroup.add(backWall);

    const leftWall = new THREE.Mesh(new RoundedBoxGeometry(0.28, wallH, dims.d + 0.3, 2, 0.05), wallMat);
    leftWall.position.set(offsetX - dims.w / 2 - 0.14, wallH / 2 - 0.05, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.roomGroup.add(leftWall);

    // Baseboards
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(dims.w, 0.18, 0.06), trimMat);
    backTrim.position.set(offsetX, 0.1, -dims.d / 2 + 0.02);
    this.roomGroup.add(backTrim);

    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, dims.d), trimMat);
    leftTrim.position.set(offsetX - dims.w / 2 + 0.02, 0.1, 0);
    this.roomGroup.add(leftTrim);

    // Sunlit Window + Soft Sunbeam
    this._buildWindow(offsetX - 0.7, 2.25, -dims.d / 2 - 0.02, trimMat);

    // Corkboard
    const corkFrame = new THREE.Mesh(new RoundedBoxGeometry(1.65, 1.08, 0.07, 2, 0.02), trimMat);
    corkFrame.position.set(offsetX + 2.1, 2.25, -dims.d / 2 + 0.04);
    this.roomGroup.add(corkFrame);

    const corkFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.94),
      new THREE.MeshStandardMaterial({ map: this.corkTex, roughness: 0.9 })
    );
    corkFace.position.set(offsetX + 2.1, 2.25, -dims.d / 2 + 0.08);
    this.roomGroup.add(corkFace);

    // Posters
    this._buildPoster(offsetX - dims.w / 2 + 0.03, 2.35, -1.2, '#f97316', '#fde047', '🚀');
    this._buildPoster(offsetX - dims.w / 2 + 0.03, 2.35, 0.8, '#6366f1', '#38bdf8', '⚔️');

    // Coffee Bar
    this._buildCoffeeBar(offsetX - dims.w / 2 + 1.15, -dims.d / 2 + 0.85);

    // Bookshelf + Trophies
    this._buildBookshelf(offsetX + dims.w / 2 - 1.15, -dims.d / 2 + 0.65, trophyCount);

    // Lush Potted Plants
    this._buildLushPlant(offsetX + dims.w / 2 - 0.65, dims.d / 2 - 0.85, 1.05);
    this._buildLushPlant(offsetX - dims.w / 2 + 0.65, dims.d / 2 - 0.85, 0.85);

    if (tier >= 2) {
      this._buildLoungeSofa(offsetX - dims.w / 2 + 0.95, 2.2);
    }
    if (tier >= 3) {
      this._buildArcadeCabinet(offsetX + dims.w / 2 - 2.6, -dims.d / 2 + 0.72);
    }

    // Workstations + Cute Stylized Characters
    staffList.forEach((member, idx) => {
      const slot = DESK_SLOTS[idx];
      if (!slot) return;
      this._buildWorkstationAndStaff(slot.x, slot.z, member, idx);
    });

    this.setDeveloping(this.isDeveloping);
  }

  _buildWindow(x, y, z, trimMat) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const outer = new THREE.Mesh(new RoundedBoxGeometry(2.65, 1.68, 0.14, 2, 0.03), trimMat);
    group.add(outer);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 1.42, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0xdff5ff,
        emissive: 0xffebc7,
        emissiveIntensity: 0.62,
        roughness: 0.15
      })
    );
    group.add(glass);

    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.44, 0.19), trimMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.19), trimMat);
    group.add(barV, barH);

    const sill = new THREE.Mesh(new RoundedBoxGeometry(2.85, 0.1, 0.28, 2, 0.02), trimMat);
    sill.position.set(0, -0.86, 0.08);
    group.add(sill);

    // Subtle warm sunbeam plane
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 3.6),
      new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    beam.position.set(0, -1.1, 1.4);
    beam.rotation.x = -Math.PI / 3.3;
    group.add(beam);

    this.roomGroup.add(group);
  }

  _buildPoster(x, y, z, bg, accent, icon) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = Math.PI / 2;

    const frame = new THREE.Mesh(
      new RoundedBoxGeometry(0.95, 1.25, 0.05, 2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.7 })
    );
    group.add(frame);

    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 1.12),
      new THREE.MeshStandardMaterial({ map: createPosterTexture(bg, accent, icon), roughness: 0.6 })
    );
    art.position.z = 0.03;
    group.add(art);
    this.roomGroup.add(group);
  }

  _buildCoffeeBar(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const cabinet = new THREE.Mesh(
      new RoundedBoxGeometry(1.65, 0.9, 0.8, 3, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xb57a4a, roughness: 0.75 })
    );
    cabinet.position.y = 0.45;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    group.add(cabinet);

    const counterTop = new THREE.Mesh(
      new RoundedBoxGeometry(1.75, 0.09, 0.88, 3, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfff3e2, roughness: 0.4 })
    );
    counterTop.position.y = 0.93;
    counterTop.castShadow = true;
    group.add(counterTop);

    const machine = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.48, 0.38, 3, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xd95d39, roughness: 0.35, metalness: 0.15 })
    );
    machine.position.set(-0.38, 1.2, -0.05);
    machine.castShadow = true;
    group.add(machine);

    [0.2, 0.45].forEach((mx, i) => {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.065, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: i === 0 ? 0xffffff : 0xfde68a, roughness: 0.3 })
      );
      mug.position.set(mx, 1.04, 0.1);
      mug.castShadow = true;
      group.add(mug);

      const steam = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
      );
      steam.position.set(mx, 1.2, 0.1);
      group.add(steam);
      this.steamParticles.push({ mesh: steam, baseY: 1.16, phase: i * 2.1 });
    });

    this.roomGroup.add(group);
  }

  _buildBookshelf(x, z, trophyCount) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const wood = new THREE.MeshStandardMaterial({ color: 0xb98250, roughness: 0.72 });
    const frame = new THREE.Mesh(new RoundedBoxGeometry(1.4, 2.0, 0.45, 2, 0.03), wood);
    frame.position.y = 1.0;
    frame.castShadow = true;
    frame.receiveShadow = true;
    group.add(frame);

    const inner = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 1.82, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x8d5e36, roughness: 0.85 })
    );
    inner.position.set(0, 1.0, 0.06);
    group.add(inner);

    const bookColors = [0xf87171, 0x60a5fa, 0x34d399, 0xfbbf24, 0xa78bfa];
    [0.55, 1.15, 1.65].forEach((sy, row) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.06, 0.4), wood);
      shelf.position.set(0, sy, 0.04);
      group.add(shelf);

      if (row < 2) {
        for (let b = 0; b < 5; b++) {
          const book = new THREE.Mesh(
            new RoundedBoxGeometry(0.11, 0.34 + (b % 2) * 0.06, 0.26, 2, 0.015),
            new THREE.MeshStandardMaterial({ color: bookColors[(b + row * 2) % bookColors.length], roughness: 0.7 })
          );
          book.position.set(-0.42 + b * 0.16, sy + 0.21, 0.05);
          group.add(book);
        }
      } else {
        const shown = Math.min(4, trophyCount);
        for (let t = 0; t < shown; t++) {
          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.05, 0.22, 12),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 })
          );
          cup.position.set(-0.4 + t * 0.27, sy + 0.15, 0.06);
          group.add(cup);
        }
      }
    });

    this.roomGroup.add(group);
  }

  _buildArcadeCabinet(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(0.8, 1.7, 0.72, 3, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.45 })
    );
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.8 })
    );
    screen.position.set(0, 1.18, 0.365);
    group.add(screen);
    this.roomGroup.add(group);
  }

  _buildLoungeSofa(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = Math.PI / 2;

    const fabric = new THREE.MeshStandardMaterial({ color: 0x6ba292, roughness: 0.92 });
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.42, 0.82, 4, 0.1), fabric);
    base.position.y = 0.28;
    base.castShadow = true;
    group.add(base);

    const back = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.56, 0.24, 4, 0.1), fabric);
    back.position.set(0, 0.62, -0.3);
    back.castShadow = true;
    group.add(back);

    const pillow = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.34, 0.14, 3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.9 })
    );
    pillow.position.set(-0.45, 0.58, -0.1);
    pillow.rotation.z = 0.15;
    group.add(pillow);

    this.roomGroup.add(group);
  }

  _buildLushPlant(x, z, scale = 1) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.24, 0.48, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97343, roughness: 0.78 })
    );
    pot.position.y = 0.24;
    pot.castShadow = true;
    group.add(pot);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.04, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xe38254, roughness: 0.72 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.46;
    group.add(rim);

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x4ca66b, roughness: 0.65 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3b8c57, roughness: 0.68 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), i % 2 === 0 ? leafMat1 : leafMat2);
      leaf.scale.set(0.75, 1.3, 0.45);
      leaf.position.set(Math.cos(ang) * 0.22, 0.75 + (i % 2) * 0.14, Math.sin(ang) * 0.22);
      leaf.rotation.set(Math.sin(ang) * 0.4, -ang, -Math.cos(ang) * 0.4);
      leaf.castShadow = true;
      group.add(leaf);
    }
    this.roomGroup.add(group);
  }

  _buildCuteCharacter(member, idx) {
    const charGroup = new THREE.Group();
    charGroup.position.set(-0.08, 0.48, 0.58);

    const shirtColor = member.shirtColor || '#3b82f6';
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.68 });
    const hoodieTrimMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdd8bc, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.82 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });

    // Seated Legs & Cute Sneakers
    [-0.1, 0.1].forEach((lx) => {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 6, 10), pantsMat);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(lx, 0.06, -0.14);
      charGroup.add(thigh);

      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 6, 10), pantsMat);
      calf.position.set(lx, -0.14, -0.25);
      charGroup.add(calf);

      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.08, 0.18, 2, 0.03), shoeMat);
      shoe.position.set(lx, -0.32, -0.29);
      charGroup.add(shoe);
    });

    // Cozy Hoodie Torso + Collar
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.24, 10, 16), shirtMat);
    torso.scale.set(1.06, 1.0, 0.88);
    torso.position.y = 0.28;
    torso.castShadow = true;
    charGroup.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 18), hoodieTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.48;
    charGroup.add(collar);

    // Cute Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
    neck.position.y = 0.53;
    charGroup.add(neck);

    // Expressive Chibi Head
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.77;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 20), skinMat);
    head.scale.set(1.04, 0.98, 1.0);
    head.castShadow = true;
    headGroup.add(head);

    // Cute Ears
    [-0.245, 0.245].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
      ear.position.set(ex, -0.01, 0);
      headGroup.add(ear);
    });

    // Expressive Face (facing monitor at -Z)
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1f1712, roughness: 0.15 });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.6 });

    [-0.085, 0.085].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
      eye.position.set(ex, 0.01, -0.225);
      headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), catchlightMat);
      glint.position.set(ex + 0.01, 0.022, -0.252);
      headGroup.add(glint);

      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), blushMat);
      blush.scale.set(1.3, 0.7, 0.4);
      blush.position.set(ex * 1.45, -0.045, -0.225);
      headGroup.add(blush);
    });

    // Styled Hair per Character
    const hairPalette = [0x4a2f1d, 0x262229, 0x8b4c2f, 0x5b3a5e, 0x2b3a4a, 0x9c5a2d];
    const hairMat = new THREE.MeshStandardMaterial({ color: hairPalette[idx % hairPalette.length], roughness: 0.78 });

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.262, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.position.set(0, 0.02, 0.01);
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // Fluffy Bangs + Back Hair Style Variety
    const style = idx % 3;
    if (style === 0) {
      // Fluffy swept bangs + side tufts
      [-0.12, 0, 0.12].forEach((bx, bi) => {
        const bang = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
        bang.scale.set(1.1, 0.85, 0.7);
        bang.position.set(bx, 0.13 + (bi === 1 ? 0.03 : 0), -0.19);
        headGroup.add(bang);
      });
    } else if (style === 1) {
      // Cute Hair Bun at back!
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), hairMat);
      bun.position.set(0, 0.14, 0.24);
      bun.castShadow = true;
      headGroup.add(bun);
      const ribbon = new THREE.Mesh(
        new THREE.TorusGeometry(0.075, 0.022, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 })
      );
      ribbon.position.set(0, 0.13, 0.21);
      headGroup.add(ribbon);
    } else {
      // Cozy Knitted Beanie
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.9 })
      );
      beanie.position.y = 0.05;
      headGroup.add(beanie);
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.95 })
      );
      pom.position.set(0, 0.34, 0.02);
      headGroup.add(pom);
    }

    // Pastel Studio Headphones (for Founder & Programmers)
    if (idx % 2 === 0) {
      const hpBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.265, 0.024, 8, 20, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35 })
      );
      hpBand.position.y = 0.03;
      headGroup.add(hpBand);
      [-0.265, 0.265].forEach((hx) => {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.078, 0.078, 0.065, 14),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
        );
        cup.rotation.z = Math.PI / 2;
        cup.position.set(hx, -0.01, 0);
        headGroup.add(cup);
      });
    }

    charGroup.add(headGroup);

    // Arms + Cute Hands over Keyboard
    const makeArm = (side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.23, 0.4, -0.02);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.22, 6, 10), shirtMat);
      sleeve.position.set(0, -0.1, -0.12);
      sleeve.rotation.x = Math.PI / 2.6;
      armPivot.add(sleeve);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
      hand.position.set(0, -0.14, -0.28);
      armPivot.add(hand);
      return armPivot;
    };

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    charGroup.add(leftArm, rightArm);

    return { charGroup, headGroup, leftArm, rightArm };
  }

  _buildWorkstationAndStaff(x, z, member, idx) {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(x, 0, z);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd19a61, roughness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3f352e, roughness: 0.55 });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.08, 1.24, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0.2);
    deskGroup.add(ring);

    // Tabletop & Desk Mat
    const top = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.1, 0.96, 3, 0.03), woodMat);
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    deskGroup.add(top);

    const mat = new THREE.Mesh(
      new RoundedBoxGeometry(1.05, 0.015, 0.44, 2, 0.006),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    mat.position.set(-0.08, 0.815, 0.12);
    deskGroup.add(mat);

    const drawer = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.72, 0.8, 3, 0.03), woodMat);
    drawer.position.set(0.68, 0.36, 0);
    drawer.castShadow = true;
    deskGroup.add(drawer);

    [-0.36, 0.36].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.74, 10), darkMat);
      leg.position.set(-0.78, 0.37, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    // Monitor with Procedural Live Screen
    const stand = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.24, 0.1, 2, 0.02), darkMat);
    stand.position.set(-0.08, 0.92, -0.24);
    deskGroup.add(stand);

    const monitorBody = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.56, 0.06, 3, 0.025), darkMat);
    monitorBody.position.set(-0.08, 1.18, -0.24);
    monitorBody.castShadow = true;
    deskGroup.add(monitorBody);

    const screenTex = createScreenTexture(member.role);
    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.2
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.48), screenMat);
    screen.position.set(-0.08, 1.18, -0.205);
    deskGroup.add(screen);
    this.monitors.push(screenMat);

    // PC Tower + Desk Lamp + Keyboard
    const pc = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.42, 0.42, 3, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    pc.position.set(0.68, 1.02, -0.15);
    pc.castShadow = true;
    deskGroup.add(pc);

    const pcGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.32, 0.32),
      new THREE.MeshBasicMaterial({ color: member.shirtColor || '#38bdf8' })
    );
    pcGlow.position.set(0.555, 1.02, -0.15);
    deskGroup.add(pcGlow);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 12), darkMat);
    lampBase.position.set(-0.74, 0.83, -0.24);
    deskGroup.add(lampBase);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), darkMat);
    lampStem.position.set(-0.74, 1.0, -0.24);
    lampStem.rotation.z = -0.2;
    deskGroup.add(lampStem);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.4 })
    );
    lampShade.position.set(-0.66, 1.16, -0.22);
    lampShade.rotation.z = -0.5;
    deskGroup.add(lampShade);

    const kb = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.025, 0.15, 2, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
    );
    kb.position.set(-0.14, 0.83, 0.12);
    deskGroup.add(kb);

    // Ergonomic Chair
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x574336, roughness: 0.8 });
    const chairPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 10), darkMat);
    chairPole.position.set(-0.08, 0.22, 0.65);
    deskGroup.add(chairPole);
    const chairSeat = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.1, 0.52, 3, 0.04), chairMat);
    chairSeat.position.set(-0.08, 0.46, 0.64);
    chairSeat.castShadow = true;
    deskGroup.add(chairSeat);
    const chairBack = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.56, 0.1, 3, 0.04), chairMat);
    chairBack.position.set(-0.08, 0.78, 0.88);
    chairBack.castShadow = true;
    deskGroup.add(chairBack);

    const { charGroup, headGroup, leftArm, rightArm } = this._buildCuteCharacter(member, idx);
    deskGroup.add(charGroup);

    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.8, 1.65),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, 0.88, 0.2);
    hitbox.userData.staffIndex = idx;
    deskGroup.add(hitbox);
    this.clickableMeshes.push(hitbox);

    this.staffGroup.add(deskGroup);

    this.staffUnits.push({
      deskGroup,
      charGroup,
      headGroup,
      leftArm,
      rightArm,
      ring,
      phaseOffset: idx * 1.35
    });
  }

  setSelectedStaff(idx) {
    this.selectedStaffIdx = idx;
    this.staffUnits.forEach((u, i) => {
      u.ring.material.opacity = i === idx ? 0.85 : 0.0;
    });
  }

  setDeveloping(active) {
    this.isDeveloping = active;
    this.monitors.forEach((mat) => {
      mat.emissiveIntensity = active ? 0.85 : 0.22;
    });
  }

  spawnBubble(staffIndex, text, type = 'code') {
    const unit = this.staffUnits[staffIndex];
    if (!unit) return;
    const worldPos = new THREE.Vector3(-0.08, 2.0, 0.3);
    unit.deskGroup.localToWorld(worldPos);
    worldPos.project(this.camera);
    if (worldPos.z > 1) return;

    const x = (worldPos.x * 0.5 + 0.5) * this.container.clientWidth;
    const y = (-worldPos.y * 0.5 + 0.5) * this.container.clientHeight;

    const el = document.createElement('div');
    el.className = `float-bubble ${type}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.bubbleContainer.appendChild(el);
    setTimeout(() => el.remove(), 1350);
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });

    let downX = 0;
    let downY = 0;
    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.staffIndex;
        this.setSelectedStaff(idx);
        this.onSelectStaff?.(idx);
      } else {
        this.setSelectedStaff(-1);
        this.onSelectStaff?.(-1);
      }
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const t = this.clock.getElapsedTime();

    this.staffUnits.forEach((unit) => {
      const p = unit.phaseOffset;
      if (this.isDeveloping) {
        unit.charGroup.position.y = 0.48 + Math.sin(t * 7 + p) * 0.016;
        unit.headGroup.rotation.x = 0.12 + Math.sin(t * 3.8 + p) * 0.06;
        unit.headGroup.rotation.y = Math.sin(t * 1.9 + p) * 0.08;
        unit.leftArm.rotation.x = Math.sin(t * 15 + p) * 0.14;
        unit.rightArm.rotation.x = Math.cos(t * 15 + p) * 0.14;
      } else {
        unit.charGroup.position.y = 0.48 + Math.sin(t * 2.2 + p) * 0.014;
        unit.headGroup.rotation.x = Math.sin(t * 1.4 + p) * 0.04;
        unit.headGroup.rotation.y = Math.sin(t * 0.9 + p) * 0.12;
        unit.leftArm.rotation.x = 0;
        unit.rightArm.rotation.x = 0;
      }
    });

    this.steamParticles.forEach((sp) => {
      const cycle = (t * 0.55 + sp.phase) % 1;
      sp.mesh.position.y = sp.baseY + cycle * 0.42;
      sp.mesh.scale.setScalar(0.7 + cycle * 0.9);
      sp.mesh.material.opacity = (1 - cycle) * 0.45;
    });

    if (this.dustMotes) {
      this.dustMotes.rotation.y = t * 0.022;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
