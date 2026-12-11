import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const CHARACTER_MODELS = [
  'assets/models/character-male-a.glb',
  'assets/models/character-female-a.glb',
  'assets/models/character-male-b.glb',
  'assets/models/character-female-b.glb',
  'assets/models/character-male-c.glb',
  'assets/models/character-female-c.glb'
];

const FURN = {
  desk: 'assets/models/furniture/desk.glb',
  chair: 'assets/models/furniture/chairDesk.glb',
  screen: 'assets/models/furniture/computerScreen.glb',
  keyboard: 'assets/models/furniture/computerKeyboard.glb',
  mouse: 'assets/models/furniture/computerMouse.glb',
  lamp: 'assets/models/furniture/lampRoundTable.glb',
  bookcase: 'assets/models/furniture/bookcaseOpen.glb',
  plant: 'assets/models/furniture/pottedPlant.glb',
  plantSmall: 'assets/models/furniture/plantSmall1.glb',
  sofa: 'assets/models/furniture/loungeSofa.glb',
  coffeeTable: 'assets/models/furniture/tableCoffee.glb',
  coffeeMachine: 'assets/models/furniture/kitchenCoffeeMachine.glb',
  laptop: 'assets/models/furniture/laptop.glb'
};

// Rotated so characters face diagonally toward the camera (front-3/4 view of cute faces!)
const DESK_SLOTS = [
  { x: -1.6, z: -0.9, rotY: Math.PI },
  { x: 1.9, z: -0.9, rotY: Math.PI },
  { x: -1.6, z: 2.2, rotY: Math.PI },
  { x: 1.9, z: 2.2, rotY: Math.PI },
  { x: 5.1, z: -0.9, rotY: Math.PI },
  { x: 5.1, z: 2.2, rotY: Math.PI },
  { x: -4.6, z: 2.2, rotY: Math.PI },
  { x: 5.1, z: 4.7, rotY: Math.PI }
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
      ctx.fillStyle = 'rgba(130, 82, 42, 0.05)';
      ctx.fillRect(x, y + 16, 254, 4);
      ctx.fillRect(x, y + 38, 254, 3);
    }
    ctx.fillStyle = 'rgba(120, 74, 36, 0.15)';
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
  constructor(container, bubbleContainer, { onSelectStaff, onClickOrb } = {}) {
    this.container = container;
    this.bubbleContainer = bubbleContainer;
    this.onSelectStaff = onSelectStaff;
    this.onClickOrb = onClickOrb;
    this.staffUnits = [];
    this.monitors = [];
    this.clickableMeshes = [];
    this.roomGroup = new THREE.Group();
    this.staffGroup = new THREE.Group();
    this.confettiGroup = new THREE.Group();
    this.confettiItems = [];
    this.steamParticles = [];
    this.dustMotes = null;
    this.isDeveloping = false;
    this.currentTier = 1;
    this.selectedStaffIdx = -1;
    this.clock = new THREE.Clock();
    this.desiredTarget = new THREE.Vector3(0.2, 0.85, 0.3);
    this.cameraAngleIdx = 0;
    this.desiredCamPos = new THREE.Vector3(9.4, 8.2, 10.2);
    this.lerpingCamera = false;
    this.coffeeSpot = new THREE.Vector3(-3.2, 0, -2.2);

    this.woodTex = createWoodFloorTexture();
    this.rugTex = createRugTexture();
    this.corkTex = createCorkboardTexture();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.gltfLoader = new GLTFLoader();
    this.modelCache = new Map();
    this.mixers = [];
    this.buildToken = 0;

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
    this.scene.fog = new THREE.Fog(0xfaecd9, 26, 54);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 100);
    this.camera.position.copy(this.desiredCamPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.copy(this.desiredTarget);
    this.controls.minDistance = 5.2;
    this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI / 2.22;
    this.controls.minPolarAngle = Math.PI / 6.5;
    this.controls.addEventListener('start', () => {
      this.lerpingCamera = false;
    });

    this.scene.add(this.roomGroup);
    this.scene.add(this.staffGroup);
    this.scene.add(this.confettiGroup);
  }

  rotateCameraQuick() {
    const presets = [
      new THREE.Vector3(9.4, 8.2, 10.2),
      new THREE.Vector3(-8.5, 8.2, 10.5),
      new THREE.Vector3(0.2, 7.6, 12.2),
      new THREE.Vector3(11.2, 7.2, 4.2)
    ];
    this.cameraAngleIdx = (this.cameraAngleIdx + 1) % presets.length;
    this.desiredCamPos.copy(presets[this.cameraAngleIdx]);
    this.lerpingCamera = true;
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfffcf4, 0xd8ad82, 1.32);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0ce, 2.05);
    this.sunLight.position.set(10, 15, 9);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 42;
    const d = 13;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    this.warmBounce = new THREE.PointLight(0xffb86c, 0.95, 22);
    this.warmBounce.position.set(-4.5, 4.4, -2.5);
    this.scene.add(this.warmBounce);

    const rimLight = new THREE.DirectionalLight(0xc7e6ff, 0.5);
    rimLight.position.set(-10, 7, -8);
    this.scene.add(rimLight);
  }

  _initDustMotes() {
    const count = 45;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = 0.6 + Math.random() * 3.6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xfff8de, size: 0.08, transparent: true, opacity: 0.65 });
    this.dustMotes = new THREE.Points(geo, mat);
    this.scene.add(this.dustMotes);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  _loadGLB(url) {
    if (this.modelCache.has(url)) return Promise.resolve(this.modelCache.get(url));
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          this.modelCache.set(url, gltf);
          resolve(gltf);
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  _placeGLBProp(parent, url, { x = 0, y = 0, z = 0, scale = 2.15, rotY = 0 } = {}) {
    const token = this.buildToken;
    this._loadGLB(url)
      .then((gltf) => {
        if (token !== this.buildToken) return;
        const cloned = gltf.scene.clone(true);
        cloned.scale.setScalar(scale);
        cloned.rotation.y = rotY;
        cloned.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        const box = new THREE.Box3().setFromObject(cloned);
        const center = box.getCenter(new THREE.Vector3());
        cloned.position.set(x - center.x, y - box.min.y, z - center.z);
        parent.add(cloned);
      })
      .catch(() => {});
  }

  triggerConfetti() {
    const colors = [0xf59e0b, 0xec4899, 0x38bdf8, 0x34d399, 0xa78bfa];
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.03);
    for (let i = 0; i < 42; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length] }));
      mesh.position.set((Math.random() - 0.5) * 4, 2.8 + Math.random() * 1.5, (Math.random() - 0.5) * 4);
      this.confettiGroup.add(mesh);
      this.confettiItems.push({
        mesh,
        vx: (Math.random() - 0.5) * 3.2,
        vy: 2.2 + Math.random() * 2.5,
        vz: (Math.random() - 0.5) * 3.2,
        life: 2.4 + Math.random() * 0.8
      });
    }
  }

  rebuildOffice(tier, staffList, trophyCount = 0) {
    this.buildToken += 1;
    this.currentTier = tier;
    this._clearGroup(this.roomGroup);
    this._clearGroup(this.staffGroup);
    this.staffUnits = [];
    this.monitors = [];
    this.clickableMeshes = [];
    this.steamParticles = [];
    this.mixers = [];

    const dims =
      tier === 1
        ? { w: 10.2, d: 8.8 }
        : tier === 2
        ? { w: 12.6, d: 9.6 }
        : tier === 3
        ? { w: 15.2, d: 10.6 }
        : { w: 17.4, d: 11.8 };
    const offsetX = tier >= 3 ? 1.0 : 0;

    // Platform & Oak Floor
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

    const rug = new THREE.Mesh(
      new RoundedBoxGeometry(dims.w * 0.55, 0.04, dims.d * 0.52, 2, 0.02),
      new THREE.MeshStandardMaterial({ map: this.rugTex, roughness: 0.95 })
    );
    rug.position.set(offsetX - 0.1, 0.03, 0.45);
    rug.receiveShadow = true;
    this.roomGroup.add(rug);

    // Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: tier >= 4 ? 0xfffdf8 : 0xfff8ee, roughness: 0.88 });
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

    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(dims.w, 0.18, 0.06), trimMat);
    backTrim.position.set(offsetX, 0.1, -dims.d / 2 + 0.02);
    this.roomGroup.add(backTrim);

    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, dims.d), trimMat);
    leftTrim.position.set(offsetX - dims.w / 2 + 0.02, 0.1, 0);
    this.roomGroup.add(leftTrim);

    this._buildWindow(offsetX - 0.7, 2.25, -dims.d / 2 - 0.02, trimMat);

    const corkFrame = new THREE.Mesh(new RoundedBoxGeometry(1.65, 1.08, 0.07, 2, 0.02), trimMat);
    corkFrame.position.set(offsetX + 2.1, 2.25, -dims.d / 2 + 0.04);
    this.roomGroup.add(corkFrame);

    const corkFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.94),
      new THREE.MeshStandardMaterial({ map: this.corkTex, roughness: 0.9 })
    );
    corkFace.position.set(offsetX + 2.1, 2.25, -dims.d / 2 + 0.08);
    this.roomGroup.add(corkFace);

    this._buildPoster(offsetX - dims.w / 2 + 0.03, 2.35, -1.2, '#f97316', '#fde047', '🚀');
    this._buildPoster(offsetX - dims.w / 2 + 0.03, 2.35, 0.8, '#6366f1', '#38bdf8', '⚔️');

    // Coffee Bar (Walking AI Destination!)
    const cbX = offsetX - dims.w / 2 + 1.15;
    const cbZ = -dims.d / 2 + 0.82;
    this.coffeeSpot.set(cbX + 0.25, 0.02, cbZ + 1.15);
    this._buildCoffeeBar(cbX, cbZ);

    // Bookcase + Books + Cactus + Earned Gold Trophies
    const bkX = offsetX + dims.w / 2 - 1.0;
    const bkZ = -dims.d / 2 + 0.55;
    this._placeGLBProp(this.roomGroup, FURN.bookcase, { x: bkX, y: 0.02, z: bkZ, scale: 2.2, rotY: 0 });
    const bookColors = [0xf87171, 0x60a5fa, 0x34d399, 0xfbbf24, 0xa78bfa];
    [0.58, 1.08].forEach((sy, row) => {
      for (let b = 0; b < 4; b++) {
        const book = new THREE.Mesh(
          new RoundedBoxGeometry(0.11, 0.28 + (b % 2) * 0.05, 0.24, 2, 0.015),
          new THREE.MeshStandardMaterial({ color: bookColors[(b + row * 2) % bookColors.length], roughness: 0.7 })
        );
        book.position.set(bkX - 0.26 + b * 0.16, sy, bkZ);
        book.castShadow = true;
        this.roomGroup.add(book);
      }
    });
    this._placeGLBProp(this.roomGroup, FURN.plantSmall, { x: bkX, y: 1.54, z: bkZ, scale: 1.5 });
    const shownTrophies = Math.min(4, trophyCount);
    for (let t = 0; t < shownTrophies; t++) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.045, 0.22, 12),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.78 })
      );
      cup.position.set(bkX - 0.3 + t * 0.2, 2.06, bkZ);
      cup.castShadow = true;
      this.roomGroup.add(cup);
    }

    // Potted Plants
    this._placeGLBProp(this.roomGroup, FURN.plant, { x: offsetX + dims.w / 2 - 0.7, y: 0.02, z: dims.d / 2 - 0.85, scale: 2.35 });
    this._placeGLBProp(this.roomGroup, FURN.plant, { x: offsetX - dims.w / 2 + 0.7, y: 0.02, z: dims.d / 2 - 0.85, scale: 2.15, rotY: 1.4 });

    // Lounge Sofa + Coffee Table
    const lx = offsetX - dims.w / 2 + 0.85;
    const lz = 1.1;
    this._placeGLBProp(this.roomGroup, FURN.sofa, { x: lx, y: 0.02, z: lz, scale: 2.05, rotY: Math.PI / 2 });
    if (tier >= 2) {
      this._placeGLBProp(this.roomGroup, FURN.coffeeTable, { x: lx + 1.3, y: 0.02, z: lz, scale: 1.95, rotY: Math.PI / 2 });
      this._placeGLBProp(this.roomGroup, FURN.laptop, { x: lx + 1.3, y: 0.46, z: lz, scale: 1.9, rotY: -Math.PI / 3 });
    }

    staffList.forEach((member, idx) => {
      const slot = DESK_SLOTS[idx];
      if (!slot) return;
      this._buildWorkstationAndStaff(slot, member, idx);
    });

    this.setDeveloping(this.isDeveloping);
  }

  _buildWindow(x, y, z, trimMat) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const outer = new THREE.Mesh(new RoundedBoxGeometry(2.65, 1.68, 0.14, 2, 0.03), trimMat);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 1.42, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xdff5ff, emissive: 0xffebc7, emissiveIntensity: 0.62, roughness: 0.15 })
    );
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.44, 0.19), trimMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.19), trimMat);
    const sill = new THREE.Mesh(new RoundedBoxGeometry(2.85, 0.1, 0.28, 2, 0.02), trimMat);
    sill.position.set(0, -0.86, 0.08);
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 3.6),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(0, -1.1, 1.4);
    beam.rotation.x = -Math.PI / 3.3;
    group.add(outer, glass, barV, barH, sill, beam);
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
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 1.12),
      new THREE.MeshStandardMaterial({ map: createPosterTexture(bg, accent, icon), roughness: 0.6 })
    );
    art.position.z = 0.03;
    group.add(frame, art);
    this.roomGroup.add(group);
  }

  _buildCoffeeBar(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const cabinet = new THREE.Mesh(
      new RoundedBoxGeometry(1.65, 0.88, 0.8, 3, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xb57a4a, roughness: 0.75 })
    );
    cabinet.position.y = 0.44;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    const counterTop = new THREE.Mesh(
      new RoundedBoxGeometry(1.75, 0.08, 0.88, 3, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfff3e2, roughness: 0.4 })
    );
    counterTop.position.y = 0.9;
    counterTop.castShadow = true;
    group.add(cabinet, counterTop);
    this._placeGLBProp(group, FURN.coffeeMachine, { x: -0.32, y: 0.94, z: -0.05, scale: 1.9, rotY: 0 });

    [0.25, 0.5].forEach((mx, i) => {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.06, 0.13, 14),
        new THREE.MeshStandardMaterial({ color: i === 0 ? 0xffffff : 0xfde68a, roughness: 0.3 })
      );
      mug.position.set(mx, 1.0, 0.1);
      mug.castShadow = true;
      group.add(mug);

      const steam = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
      );
      steam.position.set(mx, 1.15, 0.1);
      group.add(steam);
      this.steamParticles.push({ mesh: steam, baseY: 1.12, phase: i * 2.1 });
    });

    this.roomGroup.add(group);
  }

  _playAction(holder, name) {
    const next = holder.actions[name] || holder.actions['idle'];
    if (next && next !== holder.currentAction) {
      holder.currentAction?.fadeOut(0.22);
      next.reset().fadeIn(0.22).play();
      holder.currentAction = next;
    }
  }

  _buildWorkstationAndStaff(slot, member, idx) {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(slot.x, 0, slot.z);
    deskGroup.rotation.y = slot.rotY;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.08, 1.24, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0.2);
    deskGroup.add(ring);

    const deskY = 0.75;
    this._placeGLBProp(deskGroup, FURN.desk, { x: 0, y: 0.02, z: -0.06, scale: 1.95, rotY: 0 });
    this._placeGLBProp(deskGroup, FURN.chair, { x: 0, y: 0.02, z: 0.96, scale: 2.05, rotY: Math.PI });
    this._placeGLBProp(deskGroup, FURN.screen, { x: 0, y: deskY, z: -0.28, scale: 2.1, rotY: 0 });
    this._placeGLBProp(deskGroup, FURN.keyboard, { x: -0.06, y: deskY, z: 0.1, scale: 2.0, rotY: 0 });
    this._placeGLBProp(deskGroup, FURN.mouse, { x: 0.32, y: deskY, z: 0.12, scale: 2.0, rotY: 0 });
    this._placeGLBProp(deskGroup, FURN.lamp, { x: -0.56, y: deskY, z: -0.24, scale: 1.8, rotY: 0 });

    const screenTex = createScreenTexture(member.role);
    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.2
    });
    const screenGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.4), screenMat);
    screenGlow.position.set(0, deskY + 0.34, -0.21);
    deskGroup.add(screenGlow);
    this.monitors.push(screenMat);

    // Character lives in world space (staffGroup) so they can smoothly WALK to the Coffee Bar and back!
    const seatWorld = new THREE.Vector3(0, 0.36, 0.84);
    deskGroup.updateMatrixWorld(true);
    deskGroup.localToWorld(seatWorld);
    const seatRotY = slot.rotY + Math.PI; // facing monitor

    const charGroup = new THREE.Group();
    charGroup.position.copy(seatWorld);
    charGroup.rotation.y = seatRotY;
    this.staffGroup.add(charGroup);

    const modelUrl = member.modelUrl || CHARACTER_MODELS[idx % CHARACTER_MODELS.length];
    const holder = { charGroup, mixer: null, actions: {}, currentAction: null };
    const token = this.buildToken;

    this._loadGLB(modelUrl)
      .then((gltf) => {
        if (token !== this.buildToken) return;
        const cloned = SkeletonUtils.clone(gltf.scene);
        cloned.scale.setScalar(1.42);
        cloned.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) obj.material.roughness = Math.max(0.55, obj.material.roughness ?? 0.7);
          }
        });
        charGroup.add(cloned);

        const mixer = new THREE.AnimationMixer(cloned);
        this.mixers.push(mixer);
        holder.mixer = mixer;

        const clips = gltf.animations || [];
        ['sit', 'drive', 'idle', 'walk', 'emote-yes'].forEach((name) => {
          const clip = clips.find((c) => c.name === name);
          if (clip) holder.actions[name] = mixer.clipAction(clip);
        });
        this._playAction(holder, this.isDeveloping ? 'drive' : 'sit');
      })
      .catch(() => {});

    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 1.8, 1.75),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, 0.88, 0.2);
    hitbox.userData.staffIndex = idx;
    deskGroup.add(hitbox);
    this.clickableMeshes.push(hitbox);

    this.staffGroup.add(deskGroup);

    this.staffUnits.push({
      deskGroup,
      charHolder: holder,
      seatWorld,
      seatRotY,
      ring,
      aiState: 'seated', // seated | to_coffee | drinking | returning
      aiTimer: 6 + idx * 4.5,
      isTired: false,
      phaseOffset: idx * 1.35
    });
  }

  sendStaffForCoffee(idx) {
    const unit = this.staffUnits[idx];
    if (!unit || unit.aiState !== 'seated') return;
    unit.aiState = 'to_coffee';
    unit.charHolder.charGroup.position.y = 0.02;
    this._playAction(unit.charHolder, 'walk');
  }

  setStaffTiredFlags(staffList) {
    staffList.forEach((m, idx) => {
      const unit = this.staffUnits[idx];
      if (!unit) return;
      unit.isTired = (m.energy ?? 100) < 38;
      if (unit.isTired && unit.aiState === 'seated' && !this.isDeveloping) {
        this.sendStaffForCoffee(idx);
      }
    });
  }

  setSelectedStaff(idx) {
    this.selectedStaffIdx = idx;
    this.staffUnits.forEach((u, i) => {
      u.ring.material.opacity = i === idx ? 0.85 : 0.0;
    });
    if (idx >= 0 && this.staffUnits[idx]) {
      const p = this.staffUnits[idx].deskGroup.position;
      this.desiredTarget.set(p.x, 0.9, p.z);
    } else {
      this.desiredTarget.set(0.2, 0.85, 0.3);
    }
  }

  setDeveloping(active) {
    this.isDeveloping = active;
    this.monitors.forEach((mat) => {
      mat.emissiveIntensity = active ? 0.88 : 0.22;
    });
    this.staffUnits.forEach((u) => {
      if (u.aiState === 'seated') {
        this._playAction(u.charHolder, active ? 'drive' : 'sit');
      }
    });
  }

  spawnBubble(staffIndex, text, type = 'code', interactive = null) {
    const unit = this.staffUnits[staffIndex];
    if (!unit) return;
    const worldPos = unit.charHolder.charGroup.position.clone().add(new THREE.Vector3(0, 1.55, 0));
    worldPos.project(this.camera);
    if (worldPos.z > 1) return;

    const x = (worldPos.x * 0.5 + 0.5) * this.container.clientWidth;
    const y = (-worldPos.y * 0.5 + 0.5) * this.container.clientHeight;

    const el = document.createElement(interactive ? 'button' : 'div');
    el.className = `float-bubble ${type}${interactive ? ' clickable-orb' : ''}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (interactive) {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onClickOrb?.(interactive, staffIndex);
        el.remove();
      });
    }
    this.bubbleContainer.appendChild(el);
    setTimeout(() => el.remove(), interactive ? 3200 : 1350);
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
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    this.mixers.forEach((m) => m.update(dt));

    const warmth = 0.5 + 0.5 * Math.sin(t * 0.08);
    this.sunLight.intensity = 1.9 + warmth * 0.25;
    this.warmBounce.intensity = 0.8 + (1 - warmth) * 0.35;

    // Living Walking AI Loop!
    const walkSpeed = 1.75;
    this.staffUnits.forEach((unit, idx) => {
      const g = unit.charHolder.charGroup;
      if (unit.aiState === 'seated') {
        g.position.y = this.isDeveloping ? 0.36 + Math.sin(t * 6 + unit.phaseOffset) * 0.01 : 0.36;
        if (!this.isDeveloping) {
          unit.aiTimer -= dt;
          if (unit.aiTimer <= 0) {
            unit.aiTimer = 14 + Math.random() * 10;
            this.sendStaffForCoffee(idx);
          }
        }
      } else if (unit.aiState === 'to_coffee') {
        const target = this.coffeeSpot.clone().add(new THREE.Vector3((idx % 2) * 0.5, 0, 0));
        const dir = target.clone().sub(g.position);
        dir.y = 0;
        const dist = dir.length();
        if (dist < 0.14) {
          unit.aiState = 'drinking';
          unit.aiTimer = 3.2;
          g.rotation.y = Math.PI; // face coffee machine
          this._playAction(unit.charHolder, 'emote-yes');
        } else {
          dir.normalize();
          g.position.addScaledVector(dir, walkSpeed * dt);
          g.rotation.y = Math.atan2(dir.x, dir.z);
        }
      } else if (unit.aiState === 'drinking') {
        unit.aiTimer -= dt;
        if (unit.aiTimer <= 0 || this.isDeveloping) {
          unit.aiState = 'returning';
          this._playAction(unit.charHolder, 'walk');
        }
      } else if (unit.aiState === 'returning') {
        const target = new THREE.Vector3(unit.seatWorld.x, 0.02, unit.seatWorld.z);
        const dir = target.clone().sub(g.position);
        dir.y = 0;
        const dist = dir.length();
        if (dist < 0.16) {
          unit.aiState = 'seated';
          g.position.copy(unit.seatWorld);
          g.rotation.y = unit.seatRotY;
          this._playAction(unit.charHolder, this.isDeveloping ? 'drive' : 'sit');
        } else {
          dir.normalize();
          g.position.addScaledVector(dir, walkSpeed * dt);
          g.rotation.y = Math.atan2(dir.x, dir.z);
        }
      }
    });

    this.steamParticles.forEach((sp) => {
      const cycle = (t * 0.55 + sp.phase) % 1;
      sp.mesh.position.y = sp.baseY + cycle * 0.4;
      sp.mesh.scale.setScalar(0.7 + cycle * 0.85);
      sp.mesh.material.opacity = (1 - cycle) * 0.45;
    });

    for (let i = this.confettiItems.length - 1; i >= 0; i--) {
      const c = this.confettiItems[i];
      c.life -= dt;
      c.vy -= 5.5 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += 5 * dt;
      c.mesh.rotation.y += 4 * dt;
      if (c.life <= 0 || c.mesh.position.y < 0.05) {
        this.confettiGroup.remove(c.mesh);
        this.confettiItems.splice(i, 1);
      }
    }

    if (this.dustMotes) this.dustMotes.rotation.y = t * 0.022;
    if (this.lerpingCamera) {
      this.camera.position.lerp(this.desiredCamPos, 0.08);
      if (this.camera.position.distanceTo(this.desiredCamPos) < 0.08) this.lerpingCamera = false;
    }

    this.controls.target.lerp(this.desiredTarget, 0.06);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
