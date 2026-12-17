import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const GAME_PRELOAD_MODELS = [
  'assets/models/characters/character-l.glb', // Normal/Sprinter/Tank Green Zombie
  'assets/models/characters/character-o.glb', // Worker Green Zombie
  'assets/models/characters/character-j.glb', // Allied Police Defender
  'assets/models/characters/character-r.glb', // Allied Ninja Defender
  'assets/models/armor/armor_tactical.glb',
  'assets/models/armor/armor_juggernaut.glb',
  'assets/models/armor/armor_scout.glb',
  'assets/models/custom/sandbag_wall.glb',
  'assets/models/custom/police_car.glb',
  'assets/models/custom/city_bus.glb',
  'assets/models/custom/ruined_building_hero.glb',
  'assets/models/custom/building_brick_orange.glb',
  'assets/models/custom/building_brick_beige.glb',
  'assets/models/custom/building_tall_grey.glb',
  'assets/models/custom/street_tree.glb',
  'assets/models/roads/light-curved.glb',
  'assets/models/survival/box-large.glb',
];

export const BIOMES = [
  {
    id: 'city_day',
    name: 'โซน 1: ถนนเมืองร้าง (กลางวัน)',
    skyTop: 0x2b82d9,
    skyBot: 0xbfe6ff,
    fogColor: 0xa4d7f5,
    fogNear: 28,
    fogFar: 92,
    sunColor: 0xfff5e0,
    sunEnergy: 2.3,
    hemiSky: 0xdff2ff,
    hemiGround: 0x6b6257,
    ambientNight: false,
  },
  {
    id: 'sunset_dusk',
    name: 'โซน 2: แยกสนธยาสีเพลิง (พลบค่ำ)',
    skyTop: 0x3b2458,
    skyBot: 0xff8c42,
    fogColor: 0xe6844e,
    fogNear: 24,
    fogFar: 82,
    sunColor: 0xffa45b,
    sunEnergy: 2.1,
    hemiSky: 0xffc091,
    hemiGround: 0x422a2e,
    ambientNight: true,
  },
  {
    id: 'night_quarantine',
    name: 'โซน 3: แนวกักกันราตรี (สปอร์ตไลท์)',
    skyTop: 0x070d1f,
    skyBot: 0x162b4d,
    fogColor: 0x11203b,
    fogNear: 20,
    fogFar: 74,
    sunColor: 0x8fb8ff,
    sunEnergy: 1.25,
    hemiSky: 0x3f6499,
    hemiGround: 0x161d2e,
    ambientNight: true,
  },
  {
    id: 'toxic_dawn',
    name: 'โซน 4: หมอกพิษเมืองแตก (เขตอันตราย)',
    skyTop: 0x182b24,
    skyBot: 0x5c8c68,
    fogColor: 0x456e50,
    fogNear: 18,
    fogFar: 68,
    sunColor: 0xc2f0b8,
    sunEnergy: 1.65,
    hemiSky: 0x8bc994,
    hemiGround: 0x223328,
    ambientNight: false,
  },
];

const VIEWMODEL_SCALES = {
  pistol: 0.65,
  smg: 0.56,
  shotgun: 0.48,
  rifle: 0.48,
  sniper: 0.43,
};

export class ZombieBattleScene {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.active = false;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xa4d7f5, 28, 92);

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.08, 160);
    // Player stands inside the fortified sandbag & barricade bunker looking down the street
    this.playerOrigin = new THREE.Vector3(0, 1.72, 4.2);
    this.camera.position.copy(this.playerOrigin);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // FPS camera look angles (full 360° yaw + pitch, never stuck at base!)
    this.yaw = 0;
    this.pitch = -0.05;
    this.targetYaw = null;
    this.targetPitch = null;
    this._dragging = false;
    this._lastPtr = { x: 0, y: 0 };

    // FPS Weapon Viewmodel state
    this.vmGroup = new THREE.Group();
    this.camera.add(this.vmGroup);
    this.scene.add(this.camera);
    this.vmWeaponNode = null;
    this.vmRecoil = 0;
    this.vmSwayTime = 0;
    this.muzzleFlashLight = new THREE.PointLight(0xffbe3b, 0, 7);
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.92 })
    );
    this.muzzleFlashMesh.visible = false;
    this.vmGroup.add(this.muzzleFlashLight);
    this.vmGroup.add(this.muzzleFlashMesh);

    // Dynamic Environment Groups
    this.envGroup = new THREE.Group();
    this.defenseGroup = new THREE.Group();
    this.zombieGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.envGroup, this.defenseGroup, this.zombieGroup, this.fxGroup);

    this.mixers = [];
    this.activeZombies = []; // { id, root, head, torso, armL, armR, mixer, hp, maxHp, speed, type, wordObj, pos, ... }
    this.tracers = [];
    this.clouds = [];
    this.allyUnits = [];
    this.turretHead = null;
    this.turretMuzzleFlash = null;
    this.nightLights = [];
    this.barricadeReinforceMeshes = [];

    this._setupSkyAndLights();
    this._bindLookControls();
    window.addEventListener('resize', () => this._onResize());
  }

  _onResize() {
    if (!this.active) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setShadowQuality(enabled) {
    this.renderer.shadowMap.enabled = enabled;
    if (this.sun) this.sun.castShadow = enabled;
  }

  _setupSkyAndLights() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2b82d9) },
        bottomColor: { value: new THREE.Color(0xbfe6ff) },
      },
      vertexShader: `
        varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vW;
        void main() {
          float h = normalize(vW).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), 0.55)), 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(125, 20, 12), this.skyMat));

    this.hemi = new THREE.HemisphereLight(0xdff2ff, 0x6b6257, 1.25);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff5e0, 2.3);
    this.sun.position.set(16, 26, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 85;
    const d = 22;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);

    // Subtle FPS bunker spotlight (helps visibility in night/fog biomes)
    this.bunkerSpot = new THREE.SpotLight(0xfff1c9, 0, 48, 0.72, 0.45, 1.1);
    this.bunkerSpot.position.set(0, 3.2, 4.0);
    this.bunkerSpot.target.position.set(0, 0.8, -18);
    this.scene.add(this.bunkerSpot);
    this.scene.add(this.bunkerSpot.target);
  }

  _bindLookControls() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this._dragging = true;
      this.targetYaw = null; // Manual look overrides auto-lock lerp cleanly
      this.targetPitch = null;
      this._lastPtr = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', (e) => {
      if (!this._dragging || !this.active) return;
      const dx = e.clientX - this._lastPtr.x;
      const dy = e.clientY - this._lastPtr.y;
      this._lastPtr = { x: e.clientX, y: e.clientY };
      this.yaw -= dx * 0.0045;
      // Full 360 horizontal yaw + generous pitch down/up (-1.05 to +0.55 rad) so base-hugging zombies are ALWAYS shootable!
      this.pitch = Math.max(-1.05, Math.min(0.55, this.pitch - dy * 0.0038));
    });
    const endDrag = () => { this._dragging = false; };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  async ensureLoaded(weaponGlbUrl) {
    const urls = [...GAME_PRELOAD_MODELS];
    if (weaponGlbUrl) urls.push(weaponGlbUrl);

    await Promise.all(
      urls.map(async (url) => {
        if (this.cache.has(url)) return;
        try {
          const gltf = await this.loader.loadAsync(url);
          gltf.scene.traverse((c) => {
            if (c.isMesh) {
              c.castShadow = true;
              c.receiveShadow = true;
              if (c.material) {
                c.material.roughness = Math.max(0.55, c.material.roughness || 0.8);
                if (url.includes('characters/') && c.material.map) {
                  c.material.map.magFilter = THREE.NearestFilter;
                  c.material.map.minFilter = THREE.NearestFilter;
                  c.material.map.needsUpdate = true;
                }
              }
            }
          });
          this.cache.set(url, gltf);
        } catch (err) {
          console.warn('Game model preload warning:', url, err);
        }
      })
    );

    if (this.envGroup.children.length === 0) {
      this._buildArenaEnvironment();
      this._buildBaseDefenses();
    }
  }

  async setPlayerWeapon(weaponObj) {
    if (!weaponObj) return;
    await this.ensureLoaded(weaponObj.glb);

    if (this.vmWeaponNode) {
      this.vmGroup.remove(this.vmWeaponNode);
      this.vmWeaponNode = null;
    }

    const gltf = this.cache.get(weaponObj.glb);
    if (!gltf) return;

    const clone = gltf.scene.clone(true);
    const sc = VIEWMODEL_SCALES[weaponObj.id] ?? 0.52;
    clone.scale.setScalar(sc);
    // Turn +Z glTF forward barrel around Y by PI -> points -Z directly downrange in FPS camera!
    clone.rotation.set(0, Math.PI, 0);
    clone.position.set(0.28, -0.24, -0.58);
    this.vmGroup.add(clone);
    this.vmWeaponNode = clone;

    // Position muzzle flash just in front of barrel tip
    this.muzzleFlashLight.position.set(0.28, -0.18, -1.05);
    this.muzzleFlashMesh.position.set(0.28, -0.18, -1.05);
  }

  setBiome(biomeIdx) {
    const b = BIOMES[biomeIdx % BIOMES.length];
    this.skyMat.uniforms.topColor.value.setHex(b.skyTop);
    this.skyMat.uniforms.bottomColor.value.setHex(b.skyBot);
    this.scene.fog.color.setHex(b.fogColor);
    this.scene.fog.near = b.fogNear;
    this.scene.fog.far = b.fogFar;
    this.sun.color.setHex(b.sunColor);
    this.sun.intensity = b.sunEnergy;
    this.hemi.color.setHex(b.hemiSky);
    this.hemi.groundColor.setHex(b.hemiGround);
    this.bunkerSpot.intensity = b.ambientNight ? 3.4 : 0;
    this.nightLights.forEach((l) => {
      l.intensity = b.ambientNight ? 2.6 : 0;
    });
    return b;
  }

  _placeEnvModel(url, x, z, scale, rotY, targetY = 0) {
    const gltf = this.cache.get(url);
    if (!gltf) return null;
    const obj = gltf.scene.clone(true);
    obj.scale.setScalar(scale);
    obj.rotation.y = rotY;
    this.envGroup.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    obj.position.set(x, targetY - box.min.y, z);
    return obj;
  }

  _buildArenaEnvironment() {
    // Cracked wide avenue road
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4e555e';
    ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(Math.random() * 512, Math.random() * 1024, 5, 5);
    }
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    for (let y = 30; y < 1024; y += 110) ctx.fillRect(247, y, 18, 54);
    ctx.strokeStyle = 'rgba(28, 32, 38, 0.75)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 12; k++) {
      let cx = 60 + Math.random() * 390, cy = Math.random() * 980;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) { cx += (Math.random() - 0.5) * 60; cy += (Math.random() - 0.3) * 44; ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
    const roadTex = new THREE.CanvasTexture(c);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 4);
    roadTex.colorSpace = THREE.SRGBColorSpace;

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12.5, 96),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -24);
    road.receiveShadow = true;
    this.envGroup.add(road);

    const walkMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a9, roughness: 0.88 });
    [-9.2, 9.2].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, 102), walkMat);
      sw.position.set(sx, 0.06, -24);
      sw.receiveShadow = true;
      this.envGroup.add(sw);
    });

    // Flanking buildings & horizon skyline
    this._placeEnvModel('assets/models/custom/building_brick_beige.glb', -10.5,  5.0, 1.15, Math.PI, 0.14);
    this._placeEnvModel('assets/models/custom/ruined_building_hero.glb',  -9.6, -6.0, 1.12, -0.25, 0.14);
    this._placeEnvModel('assets/models/custom/building_brick_orange.glb', -10.2, -18.0, 1.10, Math.PI / 2, 0.14);
    this._placeEnvModel('assets/models/custom/building_tall_grey.glb',    -11.0, -30.0, 1.15, Math.PI / 2, 0.14);

    this._placeEnvModel('assets/models/custom/building_brick_beige.glb',  10.5,  4.0, 1.15, 0, 0.14);
    this._placeEnvModel('assets/models/custom/ruined_building_hero.glb',   9.8, -11.0, 1.10, Math.PI * 0.75, 0.14);
    this._placeEnvModel('assets/models/custom/building_brick_orange.glb', 10.4, -22.5, 1.12, -Math.PI / 2, 0.14);

    this._placeEnvModel('assets/models/custom/building_tall_grey.glb', 2.0, -38.0, 1.25, 0, 0);
    this._placeEnvModel('assets/models/custom/building_tall_grey.glb', -6.0, -45.0, 1.28, 0.12, 0);
    this._placeEnvModel('assets/models/custom/building_tall_grey.glb', 8.0, -46.0, 1.22, -0.1, 0);

    // Streetlamps & night point lights
    for (let z = 2.0; z >= -32; z -= 11) {
      this._placeEnvModel('assets/models/roads/light-curved.glb', -6.1, z, 7.2, Math.PI / 2, 0.14);
      this._placeEnvModel('assets/models/roads/light-curved.glb',  6.1, z - 4, 7.2, -Math.PI / 2, 0.14);
      const plL = new THREE.PointLight(0xffcb78, 0, 16);
      plL.position.set(-4.5, 4.4, z);
      const plR = new THREE.PointLight(0xffcb78, 0, 16);
      plR.position.set(4.5, 4.4, z - 4);
      this.envGroup.add(plL, plR);
      this.nightLights.push(plL, plR);
    }

    // Cover vehicles & street foliage
    this._placeEnvModel('assets/models/custom/police_car.glb', -4.2, -2.5, 1.05, -0.45, 0);
    this._placeEnvModel('assets/models/custom/city_bus.glb',    2.2, -22.0, 1.04, 1.25, 0);
    this._placeEnvModel('assets/models/custom/street_tree.glb', -6.8, -12.0, 1.05, 0.4, 0.14);
    this._placeEnvModel('assets/models/custom/street_tree.glb',  6.8, -7.0,  1.05, 1.2, 0.14);
    this._placeEnvModel('assets/models/survival/box-large.glb',  5.8,  2.4,  3.4, 0.18, 0.14);
    this._placeEnvModel('assets/models/survival/box-large.glb', -5.8,  2.8,  3.4, -0.22, 0.14);

    // Floating low-poly clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const grp = new THREE.Group();
      [[0,0,0,1.2], [-1.0,-0.1,0.1,0.85], [1.05,-0.15,-0.1,0.9]].forEach(([cx,cy,cz,cr]) => {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), cloudMat);
        m.position.set(cx, cy, cz);
        m.scale.set(1.3, 0.65, 1.0);
        grp.add(m);
      });
      grp.position.set(-22 + i * 9, 13 + (i % 3) * 1.8, -28 - (i % 2) * 10);
      this.envGroup.add(grp);
      this.clouds.push({ grp, speed: 0.4 + (i % 3) * 0.12 });
    }
  }

  _buildBaseDefenses() {
    // 1. Main Sandbag Barricade Arc in front of FPS player at z = 1.65 (leaves gap at legs so close zombies are still visible!)
    const sb = this.cache.get('assets/models/custom/sandbag_wall.glb');
    if (sb) {
      [-2.1, 0.0, 2.1].forEach((bx, idx) => {
        const wall = sb.scene.clone(true);
        wall.scale.set(1.15, 0.92, 1.15);
        wall.rotation.y = (idx - 1) * -0.14;
        wall.position.set(bx, 0, 1.55 + Math.abs(idx - 1) * 0.35);
        this.defenseGroup.add(wall);
      });
    }

    // 2. Unlockable Steel Barricade Reinforcements (shown when Barricade Lv >= 2)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.38 });
    const warnMat  = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 });
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 0.22), i % 2 === 0 ? steelMat : warnMat);
      bar.position.set(i * 1.55, 0.88, 1.15);
      bar.castShadow = true;
      bar.visible = false;
      this.defenseGroup.add(bar);
      this.barricadeReinforceMeshes.push(bar);
    }

    // 3. Auto Turret Pedestal + Rotating Dual-Barrel Head on right flank (visible when turretLv >= 1)
    const turretBaseGroup = new THREE.Group();
    turretBaseGroup.position.set(3.45, 0, 2.15);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.05, 8), steelMat);
    ped.position.y = 0.52;
    ped.castShadow = true;
    turretBaseGroup.add(ped);

    this.turretHead = new THREE.Group();
    this.turretHead.position.y = 1.18;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.65), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 }));
    body.castShadow = true;
    this.turretHead.add(body);
    [-0.14, 0.14].forEach((bx) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), steelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0, -0.52);
      this.turretHead.add(barrel);
    });
    this.turretMuzzleFlash = new THREE.PointLight(0x38bdf8, 0, 5);
    this.turretMuzzleFlash.position.set(0, 0, -0.95);
    this.turretHead.add(this.turretMuzzleFlash);
    turretBaseGroup.add(this.turretHead);
    turretBaseGroup.visible = false;
    this.turretBaseGroup = turretBaseGroup;
    this.defenseGroup.add(turretBaseGroup);
  }

  syncBaseUpgrades({ barricadeLv = 1, alliesLv = 0, turretLv = 0 }) {
    // 1. Steel barrier panels scale with barricadeLv >= 2
    this.barricadeReinforceMeshes.forEach((m, idx) => {
      m.visible = barricadeLv >= 2 && (barricadeLv >= 3 || idx % 2 === 0);
    });

    // 2. Allied NPC Defenders (Police Lv1, + Ninja Lv2!)
    this.allyUnits.forEach((a) => this.defenseGroup.remove(a.root));
    this.allyUnits = [];

    const allySpecs = [];
    if (alliesLv >= 1) {
      allySpecs.push({ charUrl: 'assets/models/characters/character-j.glb', armorUrl: 'assets/models/armor/armor_tactical.glb', wepUrl: 'assets/models/weapons/gun_pistol.glb', x: -3.25, z: 2.35, rotY: Math.PI - 0.18 });
    }
    if (alliesLv >= 2) {
      allySpecs.push({ charUrl: 'assets/models/characters/character-r.glb', armorUrl: 'assets/models/armor/armor_scout.glb', wepUrl: 'assets/models/weapons/gun_rifle.glb', x: -1.85, z: 2.85, rotY: Math.PI - 0.08 });
    }

    allySpecs.forEach((sp) => {
      const gltf = this.cache.get(sp.charUrl);
      if (!gltf) return;
      const root = SkeletonUtils.clone(gltf.scene);
      root.scale.setScalar(0.68);
      root.rotation.y = sp.rotY;
      this.defenseGroup.add(root);
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      root.position.set(sp.x, -box.min.y, sp.z);

      // Attach Armor + Weapon cleanly
      if (sp.armorUrl && this.cache.has(sp.armorUrl)) {
        const armClone = this.cache.get(sp.armorUrl).scene.clone(true);
        const mounts = [];
        armClone.traverse((c) => { if (c.name && c.name.startsWith('Mount_')) mounts.push(c); });
        mounts.forEach((m) => {
          const b = root.getObjectByName(m.name.replace('Mount_', ''));
          if (b) { b.add(m); m.position.set(0,0,0); m.rotation.set(0,0,0); }
        });
      }
      if (sp.wepUrl && this.cache.has(sp.wepUrl)) {
        const ar = root.getObjectByName('arm-right');
        const g = this.cache.get(sp.wepUrl)?.scene.clone(true);
        if (ar && g) {
          g.position.set(-0.20, -0.92, 0.16);
          g.rotation.set(Math.PI * 0.5, 0, 0);
          ar.add(g);
        }
      }

      const mixer = new THREE.AnimationMixer(root);
      const clips = gltf.animations || [];
      const idleClip = clips.find((c) => c.name === 'holding-both') || clips.find((c) => c.name === 'holding-right');
      const shootClip = clips.find((c) => c.name === 'holding-both-shoot') || clips.find((c) => c.name === 'holding-right-shoot');
      if (idleClip) mixer.clipAction(idleClip).play();
      this.allyUnits.push({ root, mixer, shootAction: shootClip ? mixer.clipAction(shootClip) : null });
    });

    // 3. Auto Turret
    if (this.turretBaseGroup) {
      this.turretBaseGroup.visible = turretLv >= 1;
    }
  }

  spawnZombie({ id, type = 'normal', maxHp, speed, wordObj, laneX, spawnZ }) {
    const isAltSkin = type === 'worker' || Math.random() > 0.5;
    const url = isAltSkin ? 'assets/models/characters/character-o.glb' : 'assets/models/characters/character-l.glb';
    const gltf = this.cache.get(url);
    if (!gltf) return null;

    const root = SkeletonUtils.clone(gltf.scene);
    const scale = type === 'boss' ? 1.12 : type === 'tank' ? 0.78 : type === 'sprinter' ? 0.62 : 0.68;
    root.scale.setScalar(scale);
    root.rotation.y = 0; // +Z faces directly toward FPS camera at z=4.2!
    this.zombieGroup.add(root);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    root.position.set(laneX, -box.min.y, spawnZ);

    // Armored Tank & Boss Zombies visibly wear real Blender armor!
    const armorUrl = type === 'boss' ? 'assets/models/armor/armor_juggernaut.glb' : type === 'tank' ? 'assets/models/armor/armor_tactical.glb' : null;
    if (armorUrl && this.cache.has(armorUrl)) {
      const aClone = this.cache.get(armorUrl).scene.clone(true);
      const mounts = [];
      aClone.traverse((c) => { if (c.name && c.name.startsWith('Mount_')) mounts.push(c); });
      mounts.forEach((m) => {
        const b = root.getObjectByName(m.name.replace('Mount_', ''));
        if (b) { b.add(m); m.position.set(0,0,0); m.rotation.set(0,0,0); }
      });
    }

    const mixer = new THREE.AnimationMixer(root);
    const clips = gltf.animations || [];
    let walkClip = clips.find((c) => c.name === 'walk') || clips[0];
    if (walkClip) {
      // Strictly strip head & torso rotation wobble so zombie heads stay steady!
      walkClip = walkClip.clone();
      walkClip.tracks = walkClip.tracks.filter(
        (t) => !t.name.startsWith('head.') && !t.name.startsWith('torso.')
      );
      const act = mixer.clipAction(walkClip);
      act.timeScale = type === 'sprinter' ? 1.45 : type === 'boss' ? 0.78 : 1.0;
      act.time = Math.random() * 1.2;
      act.play();
    }

    const zObj = {
      id,
      type,
      root,
      head: root.getObjectByName('head'),
      torso: root.getObjectByName('torso'),
      armL: root.getObjectByName('arm-left'),
      armR: root.getObjectByName('arm-right'),
      mixer,
      hp: maxHp,
      maxHp,
      speed,
      wordObj,
      attackCooldown: 0,
      hitFlash: 0,
      heightOffset: scale * 2.75,
    };
    this.activeZombies.push(zObj);
    return zObj;
  }

  clearAllZombies() {
    this.activeZombies.forEach((z) => this.zombieGroup.remove(z.root));
    this.activeZombies = [];
  }

  removeZombie(zObj) {
    this.zombieGroup.remove(zObj.root);
    this.activeZombies = this.activeZombies.filter((z) => z.id !== zObj.id);
  }

  /**
   * Smoothly turns FPS camera to aim straight at the targeted zombie & fires bullet tracer + muzzle flash!
   */
  aimAndShootAt(zObj, fromAlly = false, fromTurret = false) {
    if (!zObj) return;
    const hitPos = zObj.root.position.clone().add(new THREE.Vector3(0, zObj.heightOffset * 0.58, 0));

    let startPos;
    if (fromTurret && this.turretHead) {
      this.turretHead.lookAt(hitPos);
      this.turretMuzzleFlash.intensity = 5.5;
      startPos = this.turretHead.getWorldPosition(new THREE.Vector3());
    } else if (fromAlly && this.allyUnits.length > 0) {
      const ally = this.allyUnits[Math.floor(Math.random() * this.allyUnits.length)];
      if (ally.shootAction) {
        ally.shootAction.reset().setLoop(THREE.LoopOnce, 1).play();
      }
      startPos = ally.root.position.clone().add(new THREE.Vector3(0, 1.35, -0.35));
    } else {
      // Smooth FPS camera snap toward target zombie!
      const dx = hitPos.x - this.playerOrigin.x;
      const dy = hitPos.y - this.playerOrigin.y;
      const dz = hitPos.z - this.playerOrigin.z;
      const horiz = Math.hypot(dx, dz);
      this.targetYaw = Math.atan2(-dx, -dz);
      this.targetPitch = Math.max(-0.95, Math.min(0.45, Math.atan2(dy, horiz)));

      // Viewmodel Recoil + Muzzle Flash
      this.vmRecoil = 1.0;
      this.muzzleFlashLight.intensity = 8.0;
      this.muzzleFlashMesh.visible = true;
      this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
      startPos = this.muzzleFlashLight.getWorldPosition(new THREE.Vector3());
    }

    // Glowing tracer beam from gun barrel to zombie
    const dir = hitPos.clone().sub(startPos);
    const len = dir.length();
    const geom = new THREE.CylinderGeometry(0.025, 0.025, len, 6);
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: fromTurret ? 0x38bdf8 : fromAlly ? 0x86efac : 0xffe066,
      transparent: true,
      opacity: 0.92,
    });
    const tracer = new THREE.Mesh(geom, mat);
    tracer.position.copy(startPos).lerp(hitPos, 0.5);
    tracer.lookAt(hitPos);
    this.fxGroup.add(tracer);
    this.tracers.push({ mesh: tracer, life: 0.11 });

    // Brief visual knockback/hit reaction on zombie
    zObj.hitFlash = 0.16;
    zObj.root.position.z = Math.max(-28, zObj.root.position.z - 0.18);
  }

  /**
   * Projects 3D zombie head coordinate onto 2D viewport pixel coordinates for HTML Thai tags
   */
  getZombieScreenPos(zObj) {
    const pos = zObj.root.position.clone();
    pos.y += zObj.heightOffset + 0.18;
    const projected = pos.project(this.camera);
    if (projected.z > 1) return null; // Behind camera
    return {
      x: (projected.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projected.y * 0.5 + 0.5) * window.innerHeight,
      dist: pos.distanceTo(this.camera.position),
    };
  }

  setActive(isActive) {
    this.active = isActive;
    if (isActive) {
      this._onResize();
    }
  }

  update(dt) {
    if (!this.active) return;

    // Smooth camera lock lerp when firing at a zombie
    if (this.targetYaw !== null) {
      let diff = this.targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 14);
      if (Math.abs(diff) < 0.008) this.targetYaw = null;
    }
    if (this.targetPitch !== null) {
      const pd = this.targetPitch - this.pitch;
      this.pitch += pd * Math.min(1, dt * 14);
      if (Math.abs(pd) < 0.008) this.targetPitch = null;
    }

    this.camera.position.copy(this.playerOrigin);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // FPS Weapon Idle Sway & Recoil Recovery
    this.vmSwayTime += dt;
    if (this.vmWeaponNode) {
      this.vmRecoil = Math.max(0, this.vmRecoil - dt * 7.5);
      const swayX = Math.cos(this.vmSwayTime * 1.9) * 0.007;
      const swayY = Math.sin(this.vmSwayTime * 3.8) * 0.005;
      this.vmWeaponNode.position.set(0.28 + swayX, -0.24 + swayY + this.vmRecoil * 0.025, -0.58 + this.vmRecoil * 0.09);
      this.vmWeaponNode.rotation.x = this.vmRecoil * 0.22;
    }
    if (this.vmRecoil < 0.45) {
      this.muzzleFlashLight.intensity = 0;
      this.muzzleFlashMesh.visible = false;
    }
    if (this.turretMuzzleFlash && this.turretMuzzleFlash.intensity > 0) {
      this.turretMuzzleFlash.intensity = Math.max(0, this.turretMuzzleFlash.intensity - dt * 45);
    }

    // Update allied defenders & zombies
    this.allyUnits.forEach((a) => a.mixer.update(dt));
    const tNow = performance.now() * 0.0025;
    this.activeZombies.forEach((z, idx) => {
      z.mixer.update(dt);
      // Lock head & torso rotation so zombies NEVER wobble their heads!
      if (z.head) z.head.rotation.set(0, 0, 0);
      if (z.torso) z.torso.rotation.set(0, 0, 0);
      const armReach = z.hitFlash > 0 ? -0.95 : -1.32;
      if (z.armL) z.armL.rotation.set(armReach + Math.sin(tNow + idx) * 0.1, 0, 0);
      if (z.armR) z.armR.rotation.set(armReach + Math.cos(tNow + idx) * 0.1, 0, 0);
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
    });

    // Update tracer beams
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.mesh.material.opacity = Math.max(0, tr.life * 8);
      if (tr.life <= 0) {
        this.fxGroup.remove(tr.mesh);
        this.tracers.splice(i, 1);
      }
    }

    this.clouds.forEach((c) => {
      c.grp.position.x += c.speed * dt;
      if (c.grp.position.x > 36) c.grp.position.x = -36;
    });

    this.renderer.render(this.scene, this.camera);
  }
}
