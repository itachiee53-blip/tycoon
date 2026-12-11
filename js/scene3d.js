import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DESK_SLOTS = [
  { x: -2.2, z: -1.2, rotY: 0 },
  { x: 1.4, z: -1.2, rotY: 0 },
  { x: -2.2, z: 1.8, rotY: 0 },
  { x: 1.4, z: 1.8, rotY: 0 },
  { x: 4.6, z: -1.2, rotY: 0 },
  { x: 4.6, z: 1.8, rotY: 0 }
];

export class OfficeScene3D {
  constructor(container, bubbleContainer) {
    this.container = container;
    this.bubbleContainer = bubbleContainer;
    this.staffUnits = [];
    this.monitors = [];
    this.roomGroup = new THREE.Group();
    this.staffGroup = new THREE.Group();
    this.isDeveloping = false;
    this.currentTier = 1;
    this.clock = new THREE.Clock();

    this._initRenderer();
    this._initScene();
    this._initLights();
    this.rebuildOffice(1, [{ name: 'คุณ (Founder)', role: 'All-Rounder', shirtColor: '#f08a38' }]);
    this._bindResize();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf6e6d0);
    this.scene.fog = new THREE.Fog(0xf6e6d0, 22, 46);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 100);
    this.camera.position.set(10.5, 9.5, 11.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 0.8, 0.2);
    this.controls.minDistance = 6;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minPolarAngle = Math.PI / 6;

    this.scene.add(this.roomGroup);
    this.scene.add(this.staffGroup);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight(0xfff7ea, 0xd8b894, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(9, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 38;
    const d = 11;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const warmFill = new THREE.PointLight(0xffbe7b, 0.7, 18);
    warmFill.position.set(-4, 4, -2);
    this.scene.add(warmFill);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const obj = group.children[0];
      group.remove(obj);
    }
  }

  rebuildOffice(tier, staffList) {
    this.currentTier = tier;
    this._clearGroup(this.roomGroup);
    this._clearGroup(this.staffGroup);
    this.staffUnits = [];
    this.monitors = [];

    const dims = tier === 1 ? { w: 9, d: 8 } : tier === 2 ? { w: 12, d: 9 } : { w: 14.5, d: 10 };
    const offsetX = tier === 3 ? 1.0 : 0;

    // Floor base
    const floorGeo = new THREE.BoxGeometry(dims.w, 0.4, dims.d);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xe3b888, roughness: 0.78 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(offsetX, -0.2, 0);
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    // Cozy rug
    const rugGeo = new THREE.BoxGeometry(dims.w * 0.56, 0.04, dims.d * 0.52);
    const rugMat = new THREE.MeshStandardMaterial({ color: 0xf2cfa8, roughness: 0.95 });
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.position.set(offsetX - 0.3, 0.02, 0.3);
    rug.receiveShadow = true;
    this.roomGroup.add(rug);

    // Back & Left Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xc99666, roughness: 0.7 });
    const wallH = 3.6;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(dims.w, wallH, 0.25), wallMat);
    backWall.position.set(offsetX, wallH / 2, -dims.d / 2 - 0.12);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.roomGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH, dims.d), wallMat);
    leftWall.position.set(offsetX - dims.w / 2 - 0.12, wallH / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.roomGroup.add(leftWall);

    // Window on back wall
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.3), trimMat);
    winFrame.position.set(offsetX - 0.8, 2.1, -dims.d / 2 - 0.1);
    this.roomGroup.add(winFrame);

    const winGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.2, 0.32),
      new THREE.MeshStandardMaterial({
        color: 0xc7ecff,
        emissive: 0xffe4b8,
        emissiveIntensity: 0.35,
        roughness: 0.2
      })
    );
    winGlass.position.copy(winFrame.position);
    this.roomGroup.add(winGlass);

    // Coffee Corner (left back corner)
    this._buildCoffeeCorner(offsetX - dims.w / 2 + 1.1, -dims.d / 2 + 0.9);

    // Potted Plants
    this._buildPlant(offsetX + dims.w / 2 - 0.8, -dims.d / 2 + 0.8, 1.0);
    if (tier >= 2) {
      this._buildPlant(offsetX - dims.w / 2 + 0.7, dims.d / 2 - 0.8, 0.85);
    }

    // Wall Poster
    const poster = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.9, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xf08a38, roughness: 0.6 })
    );
    poster.position.set(offsetX + 2.2, 2.2, -dims.d / 2 + 0.03);
    this.roomGroup.add(poster);

    // Build Desks + Staff Characters
    staffList.forEach((member, idx) => {
      const slot = DESK_SLOTS[idx];
      if (!slot) return;
      this._buildDeskAndStaff(slot.x, slot.z, member, idx);
    });

    this.setDeveloping(this.isDeveloping);
  }

  _buildCoffeeCorner(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.85, 0.75),
      new THREE.MeshStandardMaterial({ color: 0xb97d4b, roughness: 0.75 })
    );
    counter.position.y = 0.425;
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);

    const machine = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.45, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.4 })
    );
    machine.position.set(-0.25, 1.075, 0);
    machine.castShadow = true;
    group.add(machine);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.07, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
    );
    mug.position.set(0.3, 0.92, 0.1);
    group.add(mug);

    this.roomGroup.add(group);
  }

  _buildPlant(x, z, scale = 1) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.24, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: 0xd97745, roughness: 0.8 })
    );
    pot.position.y = 0.225;
    pot.castShadow = true;
    group.add(pot);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca66b, roughness: 0.75 });
    const leafPositions = [
      [0, 0.72, 0, 0.38],
      [-0.2, 0.62, 0.15, 0.28],
      [0.22, 0.65, -0.1, 0.28]
    ];
    leafPositions.forEach(([lx, ly, lz, r]) => {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), leafMat);
      leaf.position.set(lx, ly, lz);
      leaf.castShadow = true;
      group.add(leaf);
    });

    this.roomGroup.add(group);
  }

  _buildDeskAndStaff(x, z, member, idx) {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(x, 0, z);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc88f55, roughness: 0.7 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x4a3b31, roughness: 0.6 });

    // Tabletop
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.9), woodMat);
    top.position.y = 0.75;
    top.castShadow = true;
    top.receiveShadow = true;
    deskGroup.add(top);

    // Legs
    [
      [-0.78, -0.36],
      [0.78, -0.36],
      [-0.78, 0.36],
      [0.78, 0.36]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.08), darkMat);
      leg.position.set(lx, 0.375, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    // Monitor Stand + Screen
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), darkMat);
    stand.position.set(0, 0.88, -0.22);
    deskGroup.add(stand);

    const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.5, 0.06), darkMat);
    monitorFrame.position.set(0, 1.15, -0.22);
    monitorFrame.castShadow = true;
    deskGroup.add(monitorFrame);

    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.2
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 0.07), screenMat);
    screen.position.set(0, 1.15, -0.21);
    deskGroup.add(screen);
    this.monitors.push(screenMat);

    // Keyboard
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.03, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.5 })
    );
    kb.position.set(0, 0.815, 0.08);
    deskGroup.add(kb);

    // Chair
    const chairSeat = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.08, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.8 })
    );
    chairSeat.position.set(0, 0.46, 0.62);
    chairSeat.castShadow = true;
    deskGroup.add(chairSeat);

    const chairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.58, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.8 })
    );
    chairBack.position.set(0, 0.78, 0.86);
    chairBack.castShadow = true;
    deskGroup.add(chairBack);

    // Low-Poly Developer Character
    const charGroup = new THREE.Group();
    charGroup.position.set(0, 0.5, 0.56);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.5, 0.28),
      new THREE.MeshStandardMaterial({ color: member.shirtColor || '#3b82f6', roughness: 0.7 })
    );
    torso.position.y = 0.28;
    torso.castShadow = true;
    charGroup.add(torso);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.36, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xfad3b4, roughness: 0.75 })
    );
    head.position.y = 0.73;
    head.castShadow = true;
    charGroup.add(head);

    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.39, 0.14, 0.39),
      new THREE.MeshStandardMaterial({ color: 0x4a3121, roughness: 0.85 })
    );
    hair.position.y = 0.9;
    charGroup.add(hair);

    // Arms (for typing animation)
    const armMat = new THREE.MeshStandardMaterial({ color: member.shirtColor || '#3b82f6', roughness: 0.7 });
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), armMat);
    leftArm.position.set(-0.27, 0.34, -0.14);
    leftArm.rotation.x = Math.PI / 3;
    charGroup.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), armMat);
    rightArm.position.set(0.27, 0.34, -0.14);
    rightArm.rotation.x = Math.PI / 3;
    charGroup.add(rightArm);

    deskGroup.add(charGroup);
    this.staffGroup.add(deskGroup);

    this.staffUnits.push({
      deskGroup,
      charGroup,
      leftArm,
      rightArm,
      phaseOffset: idx * 1.4
    });
  }

  setDeveloping(active) {
    this.isDeveloping = active;
    this.monitors.forEach((mat) => {
      mat.emissiveIntensity = active ? 0.9 : 0.2;
      mat.color.setHex(active ? 0x60a5fa : 0x475569);
    });
  }

  spawnBubble(staffIndex, text, type = 'code') {
    const unit = this.staffUnits[staffIndex];
    if (!unit) return;

    const worldPos = new THREE.Vector3(0, 1.85, 0.2);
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

    setTimeout(() => {
      el.remove();
    }, 1350);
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

  _animate() {
    requestAnimationFrame(() => this._animate());
    const t = this.clock.getElapsedTime();

    this.staffUnits.forEach((unit) => {
      const p = unit.phaseOffset;
      if (this.isDeveloping) {
        unit.charGroup.position.y = 0.5 + Math.sin(t * 7 + p) * 0.02;
        unit.leftArm.rotation.x = Math.PI / 2.8 + Math.sin(t * 14 + p) * 0.18;
        unit.rightArm.rotation.x = Math.PI / 2.8 + Math.cos(t * 14 + p) * 0.18;
      } else {
        unit.charGroup.position.y = 0.5 + Math.sin(t * 2 + p) * 0.015;
        unit.leftArm.rotation.x = Math.PI / 3.5;
        unit.rightArm.rotation.x = Math.PI / 3.5;
      }
    });

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
