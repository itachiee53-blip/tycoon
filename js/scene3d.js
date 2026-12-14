import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const SOLDIER_URL = 'assets/models/soldier.glb';
const ZOMBIE_URL = 'assets/models/zombie2.glb';

const GUN_URLS = {
  pistol: 'assets/models/guns/blaster-b.glb',
  shotgun: 'assets/models/guns/blaster-d.glb',
  laser: 'assets/models/guns/blaster-f.glb',
  plasma: 'assets/models/guns/blaster-l.glb'
};

function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f2630';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Road lane dashes
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.fillRect(248, 20, 16, 90);
  ctx.fillRect(248, 160, 16, 90);
  ctx.fillRect(248, 300, 16, 90);
  ctx.fillRect(248, 440, 16, 60);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ArenaScene3D {
  constructor(container, overlayEl) {
    this.container = container;
    this.overlayEl = overlayEl;
    this.gltfLoader = new GLTFLoader();
    this.cache = new Map();
    this.mixers = [];

    this.soldierPivot = new THREE.Group();
    this.gunMount = new THREE.Group();
    this.zombieGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.propGroup = new THREE.Group();
    this.bullets = [];
    this.particles = [];
    this.soldierMixer = null;
    this.muzzleLight = null;
    this.muzzleTimer = 0;
    this.shake = 0;

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initArena();
    this._loadSoldier();
    this._loadCityProps();
    this._bindResize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111a26);
    this.scene.fog = new THREE.FogExp2(0x111a26, 0.022);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 120);
    this.camera.position.set(0, 13.5, 13.5);
    this.camera.lookAt(0, 0.8, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.enableRotate = false; // Keep aiming crisp; zoom allowed
    this.controls.target.set(0, 0.8, 0);
    this.controls.minDistance = 12;
    this.controls.maxDistance = 24;

    this.scene.add(this.propGroup, this.soldierPivot, this.zombieGroup, this.fxGroup);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.15);
    const moonSun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    moonSun.position.set(10, 18, 12);
    moonSun.castShadow = true;
    moonSun.shadow.mapSize.set(2048, 2048);
    const d = 16;
    moonSun.shadow.camera.left = -d;
    moonSun.shadow.camera.right = d;
    moonSun.shadow.camera.top = d;
    moonSun.shadow.camera.bottom = -d;
    moonSun.shadow.bias = -0.0005;

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.7);
    rim.position.set(-12, 8, -10);

    this.muzzleLight = new THREE.PointLight(0xfacc15, 0, 9);
    this.muzzleLight.position.set(0, 1.4, 0.8);
    this.soldierPivot.add(this.muzzleLight);

    this.scene.add(hemi, moonSun, rim);
  }

  _initArena() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ map: createAsphaltTexture(), roughness: 0.86 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Glowing Tactical Perimeter Ring around Soldier
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.48, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);

    // Laser Aim Line
    const pts = [new THREE.Vector3(0, 1.25, 0.4), new THREE.Vector3(0, 1.25, 16)];
    this.aimLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );
    this.soldierPivot.add(this.aimLine);
  }

  _loadGLB(url) {
    if (this.cache.has(url)) return Promise.resolve(this.cache.get(url));
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          this.cache.set(url, gltf);
          resolve(gltf);
        },
        undefined,
        reject
      );
    });
  }

  _normalizeAndPlace(obj, targetHeight) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const h = Math.max(0.01, box.max.y - box.min.y);
    const s = targetHeight / h;
    obj.scale.multiplyScalar(s);
    obj.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(obj);
    const c = box2.getCenter(new THREE.Vector3());
    obj.position.set(-c.x, -box2.min.y, -c.z);
  }

  _loadSoldier() {
    this._loadGLB(SOLDIER_URL).then((gltf) => {
      const model = SkeletonUtils.clone(gltf.scene);
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this._normalizeAndPlace(model, 2.05);
      // Soldier.glb faces -Z by default; rotate 180 deg so +Z is forward!
      model.rotation.y = Math.PI;
      this.soldierPivot.add(model);

      this.soldierMixer = new THREE.AnimationMixer(model);
      const idleClip = (gltf.animations || []).find((a) => a.name === 'Idle') || gltf.animations[0];
      if (idleClip) this.soldierMixer.clipAction(idleClip).play();

      this.gunMount.position.set(0.28, 1.35, 0.55);
      this.soldierPivot.add(this.gunMount);
      this.setWeaponModel('pistol');
    });
  }

  setWeaponModel(weaponId) {
    const url = GUN_URLS[weaponId] || GUN_URLS.pistol;
    this._loadGLB(url).then((gltf) => {
      while (this.gunMount.children.length > 0) this.gunMount.remove(this.gunMount.children[0]);
      const gun = gltf.scene.clone(true);
      gun.scale.setScalar(0.62);
      gun.rotation.y = Math.PI / 2;
      gun.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      this.gunMount.add(gun);
    });
  }

  _loadCityProps() {
    const placements = [
      { url: 'assets/models/props/container.glb', x: -11.5, z: -7.5, h: 3.0, rotY: 0.2 },
      { url: 'assets/models/props/container.glb', x: 11.5, z: -6.5, h: 3.0, rotY: -0.35 },
      { url: 'assets/models/props/tuktuk.glb', x: -9.5, z: 5.5, h: 2.1, rotY: 0.9 },
      { url: 'assets/models/props/barricade.glb', x: -4.2, z: -4.8, h: 1.25, rotY: 0.45 },
      { url: 'assets/models/props/barricade.glb', x: 4.5, z: -4.6, h: 1.25, rotY: -0.45 },
      { url: 'assets/models/props/jersey.glb', x: -5.5, z: 4.4, h: 0.9, rotY: 0.6 },
      { url: 'assets/models/props/jersey.glb', x: 5.5, z: 4.4, h: 0.9, rotY: -0.6 },
      { url: 'assets/models/props/barrel.glb', x: -6.2, z: -1.8, h: 1.0, rotY: 0 },
      { url: 'assets/models/props/barrel.glb', x: 6.4, z: 1.2, h: 1.0, rotY: 1.1 },
      { url: 'assets/models/props/cone_a.glb', x: -3.2, z: 4.2, h: 0.8, rotY: 0 },
      { url: 'assets/models/props/oak.glb', x: -13.5, z: 2.0, h: 4.6, rotY: 0.4 },
      { url: 'assets/models/props/oak.glb', x: 13.5, z: 2.5, h: 4.8, rotY: 1.8 }
    ];

    placements.forEach((p) => {
      this._loadGLB(p.url)
        .then((gltf) => {
          const obj = gltf.scene.clone(true);
          obj.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          this._normalizeAndPlace(obj, p.h);
          const wrap = new THREE.Group();
          wrap.position.set(p.x, 0, p.z);
          wrap.rotation.y = p.rotY;
          wrap.add(obj);
          this.propGroup.add(wrap);
        })
        .catch(() => {});
    });
  }

  spawnZombieEntity(zData) {
    const holder = new THREE.Group();
    holder.position.set(zData.x, 0, zData.z);
    this.zombieGroup.add(holder);

    // Subtle red target ring under zombie feet
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.78, 20),
      new THREE.MeshBasicMaterial({ color: zData.kind === 'tank' ? 0xdc2626 : 0x22c55e, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    holder.add(ring);

    // Hitbox for easy 3D raycast clicking
    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 2.5, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 1.25;
    hitbox.userData.zombieId = zData.id;
    holder.add(hitbox);

    // Floating English Word Badge (DOM overlay synced every frame!)
    const labelEl = document.createElement('button');
    labelEl.type = 'button';
    labelEl.className = `word-pill ${zData.kind}`;
    labelEl.textContent = zData.word.en;
    this.overlayEl.appendChild(labelEl);

    let mixer = null;
    this._loadGLB(ZOMBIE_URL).then((gltf) => {
      const model = SkeletonUtils.clone(gltf.scene);
      const targetH = zData.kind === 'tank' ? 2.55 : zData.kind === 'runner' ? 1.85 : 2.05;
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (zData.kind === 'tank' && o.material) {
            o.material = o.material.clone();
            o.material.color.multiplyScalar(0.85);
          }
        }
      });
      this._normalizeAndPlace(model, targetH);
      holder.add(model);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        const act = mixer.clipAction(gltf.animations[0]);
        act.timeScale = zData.kind === 'runner' ? 1.45 : 1.0;
        act.play();
        this.mixers.push(mixer);
      }
    });

    return { holder, hitbox, labelEl, getMixer: () => mixer };
  }

  removeZombieEntity(zEnt) {
    if (!zEnt) return;
    this.zombieGroup.remove(zEnt.holder);
    zEnt.labelEl?.remove();
    const mx = zEnt.getMixer?.();
    if (mx) this.mixers = this.mixers.filter((m) => m !== mx);
  }

  clearZombies() {
    while (this.zombieGroup.children.length > 0) this.zombieGroup.remove(this.zombieGroup.children[0]);
    this.overlayEl.innerHTML = '';
    this.mixers = [];
  }

  spawnTracer(toPos, colorHex) {
    const start = new THREE.Vector3(0, 1.35, 0.7).applyMatrix4(this.soldierPivot.matrixWorld);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    mesh.position.copy(start);
    this.fxGroup.add(mesh);
    this.muzzleLight.intensity = 6;
    this.muzzleTimer = 0.08;
    this.shake = Math.max(this.shake, 0.16);

    const dir = toPos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(start);
    const dist = dir.length();
    dir.normalize();
    return { mesh, pos: start, dir, distLeft: dist, speed: 46 };
  }

  spawnBurst(x, z, colorHex, count = 14) {
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, 1.1, z);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6,
        vy: 2 + Math.random() * 4,
        vz: (Math.random() - 0.5) * 6,
        life: 0.45 + Math.random() * 0.25
      });
    }
  }

  projectToScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.container.clientWidth,
      y: (-v.y * 0.5 + 0.5) * this.container.clientHeight,
      visible: v.z < 1
    };
  }

  update(dt) {
    if (this.soldierMixer) this.soldierMixer.update(dt);
    this.mixers.forEach((m) => m.update(dt));

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleLight.intensity = 0;
    }

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.4);
      this.camera.position.x = (Math.random() - 0.5) * this.shake;
    } else {
      this.camera.position.x = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    this.controls.update();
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
