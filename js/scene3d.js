import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const DESK_SLOTS = [
  { x: -2.3, z: -1.1 },
  { x: 1.5, z: -1.1 },
  { x: -2.3, z: 2.0 },
  { x: 1.5, z: 2.0 },
  { x: 4.9, z: -1.1 },
  { x: 4.9, z: 2.0 }
];

function createWoodFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5be91';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  const tones = ['#e2b889', '#e8c399', '#dda977', '#e5bd90', '#dfaf7e'];
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      ctx.fillStyle = tones[(row * 3 + col + 5) % tones.length];
      ctx.fillRect(x, y, 254, plankH - 2);
      // Subtle wood grain
      ctx.fillStyle = 'rgba(130, 82, 42, 0.06)';
      ctx.fillRect(x, y + 18, 254, 4);
      ctx.fillRect(x, y + 40, 254, 3);
    }
    ctx.fillStyle = 'rgba(120, 74, 36, 0.18)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRugTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6dfc2';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#e5a468';
  ctx.lineWidth = 18;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = '#fff5e7';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, 420, 420);

  // Subtle geometric diamond pattern
  ctx.strokeStyle = 'rgba(224, 152, 92, 0.22)';
  ctx.lineWidth = 4;
  for (let y = 90; y <= 420; y += 66) {
    for (let x = 90; x <= 420; x += 66) {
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

  // Top bar
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 18);
  ['#f87171', '#fbbf24', '#34d399'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(12 + i * 12, 9, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  if (role.includes('Artist')) {
    // 3D viewport / color wheel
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
    // Node graph / level flow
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
    // Code lines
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
    this.renderer.toneMappingExposure = 1.1;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf9ebd8);
    this.scene.fog = new THREE.Fog(0xf9ebd8, 24, 48);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 100);
    this.camera.position.set(11.2, 9.8, 12.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0.2, 0.9, 0.2);
    this.controls.minDistance = 6;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minPolarAngle = Math.PI / 6.5;

    this.scene.add(this.roomGroup);
    this.scene.add(this.staffGroup);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xd9b28a, 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d2, 2.0);
    sun.position.set(10, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 40;
    const d = 12;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    const warmBounce = new THREE.PointLight(0xffb86c, 0.8, 18);
    warmBounce.position.set(-4.5, 4.2, -2.5);
    this.scene.add(warmBounce);
  }

  _initDustMotes() {
    const count = 45;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 1] = 0.6 + Math.random() * 3.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff5d6,
      size: 0.08,
      transparent: true,
      opacity: 0.65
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

    const dims = tier === 1 ? { w: 9.6, d: 8.4 } : tier === 2 ? { w: 12.2, d: 9.2 } : { w: 15.0, d: 10.2 };
    const offsetX = tier === 3 ? 1.1 : 0;

    // Platform base + rounded oak floor
    const basePlinth = new THREE.Mesh(
      new RoundedBoxGeometry(dims.w + 0.35, 0.5, dims.d + 0.35, 3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xc28f5e, roughness: 0.85 })
    );
    basePlinth.position.set(offsetX, -0.28, 0);
    basePlinth.receiveShadow = true;
    this.roomGroup.add(basePlinth);

    const floor = new THREE.Mesh(
      new RoundedBoxGeometry(dims.w, 0.14, dims.d, 2, 0.04),
      new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.72 })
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

    // Walls with rounded edges & baseboards
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xc9925c, roughness: 0.7 });
    const wallH = 3.8;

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

    // Sunlit Window with Muntins
    this._buildWindow(offsetX - 0.7, 2.2, -dims.d / 2 - 0.02, trimMat);

    // Corkboard & Framed Posters
    const corkFrame = new THREE.Mesh(new RoundedBoxGeometry(1.65, 1.08, 0.07, 2, 0.02), trimMat);
    corkFrame.position.set(offsetX + 2.1, 2.2, -dims.d / 2 + 0.04);
    this.roomGroup.add(corkFrame);

    const corkFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.94),
      new THREE.MeshStandardMaterial({ map: this.corkTex, roughness: 0.9 })
    );
    corkFace.position.set(offsetX + 2.1, 2.2, -dims.d / 2 + 0.08);
    this.roomGroup.add(corkFace);

    // Left wall posters
    this._buildPoster(offsetX - dims.w / 2 + 0.03, 2.35, -1.2, '#f97316', '#fde047', '🚀');
    this._buildPoster(offsetX - dims.w / 2 + 0.03, 2.35, 0.8, '#6366f1', '#38bdf8', '⚔️');

    // Coffee Bar Corner
    this._buildCoffeeBar(offsetX - dims.w / 2 + 1.15, -dims.d / 2 + 0.85);

    // Bookshelf + Trophies
    this._buildBookshelf(offsetX + dims.w / 2 - 1.15, -dims.d / 2 + 0.65, trophyCount);

    // Potted Plants
    this._buildLushPlant(offsetX + dims.w / 2 - 0.65, dims.d / 2 - 0.85, 1.05);
    this._buildLushPlant(offsetX - dims.w / 2 + 0.65, dims.d / 2 - 0.85, 0.85);

    // Cozy Lounge Sofa in Tier 2+
    if (tier >= 2) {
      this._buildLoungeSofa(offsetX - dims.w / 2 + 0.95, 2.1);
    }

    // Build Desks + Stylized Staff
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

    const outer = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.65, 0.14, 2, 0.03), trimMat);
    group.add(outer);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 1.4, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0xdff4ff,
        emissive: 0xffe9c4,
        emissiveIntensity: 0.55,
        roughness: 0.15
      })
    );
    group.add(glass);

    // Muntins (crossbars)
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.44, 0.19), trimMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 0.19), trimMat);
    group.add(barV, barH);

    // Window sill
    const sill = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.1, 0.28, 2, 0.02), trimMat);
    sill.position.set(0, -0.84, 0.08);
    group.add(sill);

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

    // Espresso machine
    const machine = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.48, 0.38, 3, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xd95d39, roughness: 0.35, metalness: 0.15 })
    );
    machine.position.set(-0.38, 1.2, -0.05);
    machine.castShadow = true;
    group.add(machine);

    const chrome = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.16, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.2, metalness: 0.8 })
    );
    chrome.position.set(-0.38, 1.18, 0.15);
    group.add(chrome);

    // Mugs + floating steam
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

    // Shelves + colorful books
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
        // Top shelf: Gold Trophies earned from released games!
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

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.95 })
    );
    soil.position.y = 0.45;
    group.add(soil);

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

  _buildWorkstationAndStaff(x, z, member, idx) {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(x, 0, z);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd19a61, roughness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3f352e, roughness: 0.55 });

    // Selection ring (visible when selected)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0.2);
    deskGroup.add(ring);

    // Beveled oak tabletop
    const top = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.1, 0.96, 3, 0.03), woodMat);
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    deskGroup.add(top);

    // Desk Mat
    const mat = new THREE.Mesh(
      new RoundedBoxGeometry(1.05, 0.015, 0.44, 2, 0.006),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    mat.position.set(-0.08, 0.815, 0.12);
    deskGroup.add(mat);

    // Drawer Unit on right + legs on left
    const drawer = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.72, 0.8, 3, 0.03), woodMat);
    drawer.position.set(0.68, 0.36, 0);
    drawer.castShadow = true;
    deskGroup.add(drawer);

    [-0.78, -0.78].forEach((lx, i) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.74, 10), darkMat);
      leg.position.set(lx, 0.37, i === 0 ? -0.36 : 0.36);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    // Curved-style Dual/Wide Monitor with Live Procedural Texture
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

    // Mini PC Tower with soft warm LED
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

    // Warm Desk Lamp on left
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 12), darkMat);
    lampBase.position.set(-0.74, 0.83, -0.24);
    deskGroup.add(lampBase);

    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), darkMat);
    lampStem.position.set(-0.74, 1.0, -0.24);
    lampStem.rotation.z = -0.2;
    deskGroup.add(lampStem);

    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.35 })
    );
    lampShade.position.set(-0.66, 1.16, -0.22);
    lampShade.rotation.z = -0.5;
    deskGroup.add(lampShade);

    // Keyboard & Mouse
    const kb = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.025, 0.15, 2, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
    );
    kb.position.set(-0.14, 0.83, 0.12);
    deskGroup.add(kb);

    const mouse = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.03, 0.04, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })
    );
    mouse.rotation.x = Math.PI / 2;
    mouse.position.set(0.24, 0.83, 0.13);
    deskGroup.add(mouse);

    // Ergonomic Swivel Chair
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

    // Stylized Cute Developer Character
    const charGroup = new THREE.Group();
    charGroup.position.set(-0.08, 0.52, 0.6);

    const shirtMat = new THREE.MeshStandardMaterial({ color: member.shirtColor || '#3b82f6', roughness: 0.72 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfbd5b7, roughness: 0.72 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.26, 8, 14), shirtMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    charGroup.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.y = 0.74;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 16), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    // Cute Hair Dome
    const hairColors = [0x4a2f1d, 0x2c221e, 0x7c4a2d, 0x1f2937, 0x92400e];
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColors[idx % hairColors.length], roughness: 0.85 });
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairTop.position.y = 0.02;
    headGroup.add(hairTop);

    // Cozy Headphones
    const hpBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.025, 8, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    hpBand.position.y = 0.03;
    headGroup.add(hpBand);
    [-0.24, 0.24].forEach((hx) => {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, 0.0, 0);
      headGroup.add(cup);
    });

    charGroup.add(headGroup);

    // Rounded Capsule Arms
    const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 6, 10), shirtMat);
    leftArm.position.set(-0.24, 0.34, -0.15);
    leftArm.rotation.x = Math.PI / 2.7;
    charGroup.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 6, 10), shirtMat);
    rightArm.position.set(0.24, 0.34, -0.15);
    rightArm.rotation.x = Math.PI / 2.7;
    charGroup.add(rightArm);

    deskGroup.add(charGroup);

    // Invisible click hitbox for smooth Raycaster picking
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.7, 1.6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, 0.85, 0.2);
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
      phaseOffset: idx * 1.3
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

    const worldPos = new THREE.Vector3(-0.08, 1.95, 0.3);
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
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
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
        unit.charGroup.position.y = 0.52 + Math.sin(t * 7 + p) * 0.018;
        unit.headGroup.rotation.x = 0.1 + Math.sin(t * 3.5 + p) * 0.07;
        unit.leftArm.rotation.x = Math.PI / 2.7 + Math.sin(t * 15 + p) * 0.18;
        unit.rightArm.rotation.x = Math.PI / 2.7 + Math.cos(t * 15 + p) * 0.18;
      } else {
        unit.charGroup.position.y = 0.52 + Math.sin(t * 2.2 + p) * 0.015;
        unit.headGroup.rotation.x = Math.sin(t * 1.4 + p) * 0.04;
        unit.leftArm.rotation.x = Math.PI / 3.4;
        unit.rightArm.rotation.x = Math.PI / 3.4;
      }
    });

    // Coffee steam animation
    this.steamParticles.forEach((sp) => {
      const cycle = (t * 0.55 + sp.phase) % 1;
      sp.mesh.position.y = sp.baseY + cycle * 0.42;
      sp.mesh.scale.setScalar(0.7 + cycle * 0.9);
      sp.mesh.material.opacity = (1 - cycle) * 0.45;
    });

    if (this.dustMotes) {
      this.dustMotes.rotation.y = t * 0.025;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
