import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { WEAPONS, ZOMBIE_ARCHETYPES } from './vocabData.js';

const MODEL_MANIFEST = {
  // Animated Kenney Characters
  'assets/models/chars/character-zombie.glb': true,
  'assets/models/chars/character-raider.glb': true,
  'assets/models/chars/character-alien.glb': true,
  'assets/models/chars/character-robot.glb': true,
  'assets/models/chars/character-soldier.glb': true,
  // Kenney Blaster Kit
  'assets/models/guns/blaster-b.glb': true,
  'assets/models/guns/blaster-d.glb': true,
  'assets/models/guns/blaster-f.glb': true,
  'assets/models/guns/blaster-l.glb': true,
  'assets/models/guns/blaster-q.glb': true,
  'assets/models/guns/scope-large-a.glb': true,
  'assets/models/guns/grenade-a.glb': true,
  'assets/models/guns/crate-medium.glb': true,
  'assets/models/guns/crate-wide.glb': true,
  'assets/models/guns/target-small.glb': true,
  // Kenney Survival Kit
  'assets/models/survival/tent-canvas.glb': true,
  'assets/models/survival/fence-fortified.glb': true,
  'assets/models/survival/fence.glb': true,
  'assets/models/survival/metal-panel.glb': true,
  'assets/models/survival/box-large.glb': true,
  'assets/models/survival/chest.glb': true,
  'assets/models/survival/workbench.glb': true,
  'assets/models/survival/signpost.glb': true,
  'assets/models/survival/tree-tall.glb': true,
  'assets/models/survival/tree.glb': true,
  'assets/models/survival/tree-log.glb': true,
  'assets/models/survival/rock-a.glb': true,
  'assets/models/survival/rock-b.glb': true,
  'assets/models/survival/rock-c.glb': true,
  'assets/models/survival/grass-large.glb': true,
  'assets/models/survival/barrel.glb': true,
  'assets/models/survival/campfire-pit.glb': true,
  // Kenney Watchtowers
  'assets/models/tower/wood-structure-high.glb': true,
  'assets/models/tower/tower-square-build-a.glb': true
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class BunkerScene3D {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.cache = new Map();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162436);
    this.scene.fog = new THREE.FogExp2(0x19293c, 0.0135);

    this.camera = new THREE.PerspectiveCamera(
      64,
      window.innerWidth / window.innerHeight,
      0.08,
      140
    );
    this.baseCamPos = new THREE.Vector3(0, 1.92, 9.6);
    this.camera.position.copy(this.baseCamPos);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Camera Aim State
    this.yaw = 0;
    this.pitch = -0.05;
    this.targetYaw = 0;
    this.targetPitch = -0.05;
    this.maxYaw = 0.98; // ~56 degrees left/right covers entire forest clearing
    this.minPitch = -0.36;
    this.maxPitch = 0.38;

    this.baseFov = 64;
    this.targetFov = 64;
    this.isAds = false;
    this.shake = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.raycaster = new THREE.Raycaster();
    this.zombies = new Map(); // id -> zombie visual record
    this.shootables = []; // meshes tested by FPS raycaster
    this.hoveredMesh = null;

    this.fxList = []; // transient tracers, sparks, shattering plates, grenades, boulders
    this.campMixers = []; // friendly guard soldier animations
    this.fireLights = [];
    this.clockTime = 0;

    // FPS Viewmodel Gun Rig attached to camera
    this.gunAnchor = new THREE.Group();
    this.gunPivot = new THREE.Group();
    this.gunAnchor.add(this.gunPivot);
    this.camera.add(this.gunAnchor);
    this.currentWeaponId = 'pistol';
    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.reloadProgress = 0; // 0 = idle, >0 = reloading animation phase
    this.isReloading = false;

    // Muzzle flash on viewmodel
    this.muzzleFlash = this._createMuzzleFlash();
    this.gunPivot.add(this.muzzleFlash);
    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 5);
    this.gunPivot.add(this.muzzleLight);
    this.muzzleTimer = 0;

    this._setupLighting();
    this._buildTerrain();

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    // Slightly widen FOV on very narrow screens if someone dismisses landscape prompt
    this.baseFov = this.camera.aspect < 1 ? 74 : 64;
    if (!this.isAds) this.targetFov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  async preloadAll(onProgress) {
    const urls = Object.keys(MODEL_MANIFEST);
    let loaded = 0;
    await Promise.all(
      urls.map(async (url) => {
        try {
          const gltf = await this.loader.loadAsync(url);
          gltf.scene.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              if (child.material) {
                child.material.roughness = 0.78;
                child.material.metalness = 0.08;
              }
            }
          });
          this.cache.set(url, gltf);
        } catch (err) {
          console.warn('Model load failed:', url, err);
        }
        loaded++;
        if (onProgress) onProgress(loaded / urls.length);
      })
    );

    this._populateKenneyCamp();
    this.equipWeaponModel('pistol');
  }

  _cloneStatic(url, scale = 1) {
    const gltf = this.cache.get(url);
    if (!gltf) return new THREE.Group();
    const root = gltf.scene.clone(true);
    root.scale.setScalar(scale);
    return root;
  }

  _cloneAnimated(url, scale = 1) {
    const gltf = this.cache.get(url);
    if (!gltf) return { root: new THREE.Group(), clips: [] };
    const root = SkeletonUtils.clone(gltf.scene);
    root.scale.setScalar(scale);
    return { root, clips: gltf.animations || [] };
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0xaad4ff, 0x354a29, 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe7c4, 1.9);
    sun.position.set(14, 24, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 28;
    sun.shadow.camera.bottom = -28;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Bunker tactical floodlights illuminating the zombie kill-zone
    const spotL = new THREE.SpotLight(0xdbeafe, 26, 42, Math.PI / 4.2, 0.45, 1.1);
    spotL.position.set(-6.5, 4.8, 7.5);
    spotL.target.position.set(-3, 0, -10);
    this.scene.add(spotL, spotL.target);

    const spotR = new THREE.SpotLight(0xdbeafe, 26, 42, Math.PI / 4.2, 0.45, 1.1);
    spotR.position.set(6.5, 4.8, 7.5);
    spotR.target.position.set(3, 0, -10);
    this.scene.add(spotR, spotR.target);
  }

  _buildTerrain() {
    // Rich forest meadow floor + dirt zombie approach paths
    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 512;
    grassCanvas.height = 512;
    const gctx = grassCanvas.getContext('2d');
    gctx.fillStyle = '#2d4c2b';
    gctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2400; i++) {
      gctx.fillStyle = i % 2 === 0 ? 'rgba(62,102,48,0.35)' : 'rgba(31,58,28,0.35)';
      gctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
    }
    const grassTex = new THREE.CanvasTexture(grassCanvas);
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(18, 18);
    grassTex.colorSpace = THREE.SRGBColorSpace;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 130),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Dirt clearing road & tactical bunker concrete pad
    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.96 });
    const mainTrack = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 46), dirtMat);
    mainTrack.rotation.x = -Math.PI / 2;
    mainTrack.position.set(0, 0.012, -11);
    mainTrack.receiveShadow = true;
    this.scene.add(mainTrack);

    const bunkerPad = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.22, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.88 })
    );
    bunkerPad.position.set(0, 0.1, 9.6);
    bunkerPad.receiveShadow = true;
    this.scene.add(bunkerPad);

    // Subtle distant mountains & moon for atmospheric horizon
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    moon.position.set(-22, 27, -68);
    this.scene.add(moon);
  }

  _populateKenneyCamp() {
    const place = (url, x, y, z, scale = 1, rotY = 0) => {
      const m = this._cloneStatic(url, scale);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      this.scene.add(m);
      return m;
    };

    // 1. FOREGROUND BUNKER PARAPET (Player stands at z=9.6, eye y=1.92 looking over z=8.1)
    for (let x = -5.4; x <= 5.4; x += 1.8) {
      place('assets/models/survival/fence-fortified.glb', x, 0.18, 8.15, 3.1, 0);
      place('assets/models/survival/metal-panel.glb', x, 0.15, 8.0, 2.2, 0);
    }
    // Bunker ammo crates, barrels, workbench on left & right edges of player FOV
    place('assets/models/guns/crate-wide.glb', -2.8, 0.2, 8.65, 1.55, 0.25);
    place('assets/models/guns/crate-medium.glb', 2.85, 0.2, 8.65, 1.5, -0.3);
    place('assets/models/survival/barrel.glb', -4.4, 0.2, 8.5, 2.2, 0);
    place('assets/models/survival/barrel.glb', 4.5, 0.2, 8.45, 2.2, 0.4);
    place('assets/models/survival/workbench.glb', -5.8, 0.2, 9.2, 2.4, 0.6);
    place('assets/models/survival/chest.glb', 5.6, 0.2, 9.1, 2.3, -0.6);

    // 2. FLANKING MILITARY WATCHTOWERS + ANIMATED KENNEY SOLDIERS
    place('assets/models/tower/tower-square-build-a.glb', -9.8, 0, 5.2, 3.6, 0.32);
    place('assets/models/tower/tower-square-build-a.glb', 9.8, 0, 5.2, 3.6, -0.32);
    place('assets/models/tower/wood-structure-high.glb', -14.2, 0, -5.5, 4.2, 0.35);
    place('assets/models/tower/wood-structure-high.glb', 14.2, 0, -5.5, 4.2, -0.35);

    this._placeGuardSoldier(-9.8, 3.58, 5.2, 0.25);
    this._placeGuardSoldier(9.8, 3.58, 5.2, -0.25);

    // 3. MILITARY SURVIVAL TENTS, CAMPFIRES & PERIMETER FENCES
    place('assets/models/survival/tent-canvas.glb', -12.2, 0, 0.8, 5.2, 0.95);
    place('assets/models/survival/tent-canvas.glb', 12.4, 0, 0.5, 5.2, -0.95);
    place('assets/models/survival/tent-canvas.glb', -14.8, 0, -13.5, 5.0, 0.55);
    place('assets/models/survival/tent-canvas.glb', 15.0, 0, -14.0, 5.0, -0.6);

    place('assets/models/survival/signpost.glb', -7.2, 0, 3.4, 3.2, 0.35);
    place('assets/models/survival/box-large.glb', 7.6, 0, 3.8, 2.8, -0.4);

    // Warm flickering campfires
    const firePositions = [
      [-8.6, 1.2],
      [8.8, 1.0]
    ];
    firePositions.forEach(([fx, fz]) => {
      place('assets/models/survival/campfire-pit.glb', fx, 0, fz, 3.1, 0);
      const pLight = new THREE.PointLight(0xff7b29, 7.5, 14);
      pLight.position.set(fx, 1.3, fz);
      this.scene.add(pLight);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.75, 7),
        new THREE.MeshBasicMaterial({ color: 0xff9e2c })
      );
      flame.position.set(fx, 0.55, fz);
      this.scene.add(flame);
      this.fireLights.push({ light: pLight, flame, phase: Math.random() * 6.28 });
    });

    // Side perimeter fences funneling the battlefield
    for (let z = 4; z >= -22; z -= 3.4) {
      place('assets/models/survival/fence.glb', -11.2, 0, z, 3.3, Math.PI / 2);
      place('assets/models/survival/fence.glb', 11.2, 0, z, 3.3, Math.PI / 2);
    }

    // 4. PINE FOREST, FALLEN LOGS, ROCKS & GRASS TUFTS
    const treeRing = [
      [-15, 4], [-17, -2], [-16, -9], [-18, -17], [-15, -24], [-11, -29],
      [-6, -32], [0, -33], [6, -32], [11, -29], [15, -24], [18, -17],
      [16, -9], [17, -2], [15, 4], [-21, -12], [21, -12], [-19, -27], [19, -27],
      [-9, -35], [9, -35], [-3, -36], [3, -36]
    ];
    treeRing.forEach(([tx, tz], idx) => {
      const url = idx % 3 === 0
        ? 'assets/models/survival/tree.glb'
        : 'assets/models/survival/tree-tall.glb';
      const sc = 4.2 + (idx % 4) * 0.65;
      place(url, tx, 0, tz, sc, (idx * 1.7) % 6.28);
    });

    const rocks = [
      [-8.4, -8.5, 'rock-a.glb', 3.2],
      [8.6, -11.0, 'rock-b.glb', 3.4],
      [-9.5, -18.5, 'rock-c.glb', 3.6],
      [9.2, -20.0, 'rock-a.glb', 3.5],
      [-5.8, -26.5, 'tree-log.glb', 3.4],
      [6.4, -25.5, 'tree-log.glb', 3.4]
    ];
    rocks.forEach(([rx, rz, file, sc], idx) => {
      place(`assets/models/survival/${file}`, rx, 0, rz, sc, idx * 0.9);
    });

    for (let i = 0; i < 24; i++) {
      const gx = (Math.random() - 0.5) * 20;
      const gz = 3 - Math.random() * 28;
      if (Math.abs(gx) < 3.5) continue;
      place('assets/models/survival/grass-large.glb', gx, 0, gz, 2.3, Math.random() * 6.28);
    }
  }

  _placeGuardSoldier(x, y, z, yawOffset) {
    const { root, clips } = this._cloneAnimated('assets/models/chars/character-soldier.glb', 2.25);
    root.position.set(x, y, z);
    root.rotation.y = Math.PI + yawOffset; // face toward -Z forest
    const gun = this._cloneStatic('assets/models/guns/blaster-d.glb', 0.45);
    gun.position.set(-0.14, 0.3, 0.24);
    gun.rotation.y = Math.PI;
    root.add(gun);
    this.scene.add(root);

    if (clips.length) {
      const mixer = new THREE.AnimationMixer(root);
      const clip = clips.find((c) => c.name === 'holding-both') || clips.find((c) => c.name === 'idle') || clips[0];
      if (clip) mixer.clipAction(clip).play();
      this.campMixers.push(mixer);
    }
  }

  _createMuzzleFlash() {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffea75,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 7), mat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = -0.1;
    grp.add(core, cone);
    grp.visible = false;
    return grp;
  }

  equipWeaponModel(weaponId) {
    this.currentWeaponId = weaponId;
    const spec = WEAPONS.find((w) => w.id === weaponId) || WEAPONS[0];

    // Remove previous gun mesh while keeping muzzleFlash and muzzleLight
    for (let i = this.gunPivot.children.length - 1; i >= 0; i--) {
      const ch = this.gunPivot.children[i];
      if (ch !== this.muzzleFlash && ch !== this.muzzleLight) {
        this.gunPivot.remove(ch);
      }
    }

    const gunMesh = this._cloneStatic(spec.model, 0.85);
    gunMesh.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = false;
        c.receiveShadow = false;
      }
    });

    if (spec.attachScope) {
      const scopeMesh = this._cloneStatic(spec.attachScope, 1.0);
      scopeMesh.position.set(0, 0.13, -0.05);
      gunMesh.add(scopeMesh);
    }

    this.gunPivot.add(gunMesh);
    this.muzzleFlash.position.set(0, 0.045, spec.muzzleZ || -0.38);
    this.muzzleLight.position.set(0, 0.06, (spec.muzzleZ || -0.38) - 0.05);

    // Quick equip pop-up motion
    this.recoilZ = 0.09;
    this.recoilPitch = -0.14;
  }

  setAds(active) {
    this.isAds = active;
    const spec = WEAPONS.find((w) => w.id === this.currentWeaponId) || WEAPONS[0];
    this.targetFov = active ? spec.zoomFov : this.baseFov;
  }

  triggerReloadAnim(duration) {
    this.isReloading = true;
    this.reloadDuration = Math.max(0.3, duration);
    this.reloadElapsed = 0;
  }

  cancelReloadAnim() {
    this.isReloading = false;
    this.reloadElapsed = 0;
  }

  rotateAim(deltaYaw, deltaPitch) {
    this.targetYaw = THREE.MathUtils.clamp(this.targetYaw + deltaYaw, -this.maxYaw, this.maxYaw);
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + deltaPitch, this.minPitch, this.maxPitch);
  }

  addShake(amount = 0.08) {
    this.shake = Math.min(0.32, this.shake + amount);
  }

  // ========= 3D ZOMBIE + SHOOTABLE A / B / C TARGET PLATES =========
  _makePromptBannerTexture(wordObj, isInterrupt = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 148;
    const ctx = canvas.getContext('2d');

    roundRect(ctx, 8, 8, 624, 132, 26);
    const grad = ctx.createLinearGradient(0, 0, 640, 148);
    if (isInterrupt) {
      grad.addColorStop(0, 'rgba(153, 27, 27, 0.96)');
      grad.addColorStop(1, 'rgba(217, 119, 6, 0.96)');
    } else {
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.95)');
      grad.addColorStop(1, 'rgba(30, 41, 59, 0.95)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = isInterrupt ? '#fde047' : '#38bdf8';
    ctx.stroke();

    ctx.fillStyle = isInterrupt ? '#fef08a' : '#7dd3fc';
    ctx.font = '700 22px "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isInterrupt ? '⚡ ท่าไม้ตายบอส! ยิงป้ายคำแปลให้ถูกด่วน ⚡' : 'ยิงป้าย A / B / C ที่แปลตรงกับคำว่า',
      320,
      42
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px "Chakra Petch", sans-serif';
    ctx.fillText(`${wordObj.en.toUpperCase()}  (${wordObj.pos})`, 320, 108);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _makeChoicePlateTexture(letter, thaiText, accentHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 196;
    const ctx = canvas.getContext('2d');

    // Outer tactical shield plate
    roundRect(ctx, 10, 10, 492, 176, 28);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    // Left letter badge (A / B / C)
    roundRect(ctx, 26, 28, 104, 140, 20);
    ctx.fillStyle = accentHex;
    ctx.fill();

    ctx.fillStyle = '#090d16';
    ctx.font = '800 76px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 78, 100);

    // Subtle bullseye watermark on right
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(445, 98, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(445, 98, 14, 0, Math.PI * 2);
    ctx.stroke();

    // Thai translation text (auto-fit font size)
    ctx.fillStyle = '#f8fafc';
    const fontSize = thaiText.length > 12 ? 40 : thaiText.length > 9 ? 46 : 52;
    ctx.font = `700 ${fontSize}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(thaiText, 312, 100);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  spawnZombieVisual(zData) {
    const arch = ZOMBIE_ARCHETYPES[zData.archetype] || ZOMBIE_ARCHETYPES.walker;
    const { root: charModel, clips } = this._cloneAnimated(arch.model, arch.scale);

    const container = new THREE.Group();
    container.position.set(zData.x, 0, zData.z);

    // Kenney Mini Characters face +Z naturally (walking from -Z toward +Z bunker!)
    container.add(charModel);

    // Boss glowing aura ring on ground
    let auraRing = null;
    if (arch.isBoss) {
      auraRing = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.85, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.04;
      container.add(auraRing);
    }

    // Head & Body 3D Raycast Hitboxes (scaled to archetype height)
    const charHeight = 0.68 * arch.scale; // ~1.67m for walker, ~3.26m for boss
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

    const headBox = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * (arch.scale / 2.45), 10, 10),
      hitboxMat
    );
    headBox.position.set(0, charHeight * 0.82, 0.05);
    headBox.userData = { zombieId: zData.id, hitType: 'head' };
    container.add(headBox);
    this.shootables.push(headBox);

    // Glowing vulnerable headshot ring (shown when vocab shield is shattered!)
    const weakRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24 * (arch.scale / 2.45), 0.33 * (arch.scale / 2.45), 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    weakRing.position.copy(headBox.position);
    weakRing.visible = false;
    container.add(weakRing);

    const bodyBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62 * (arch.scale / 2.45), charHeight * 0.65, 0.48 * (arch.scale / 2.45)),
      hitboxMat
    );
    bodyBox.position.set(0, charHeight * 0.38, 0);
    bodyBox.userData = { zombieId: zData.id, hitType: 'body' };
    container.add(bodyBox);
    this.shootables.push(bodyBox);

    // 3D Floating Quiz Rig (English Banner + 3 Shootable A/B/C Plates)
    const quizRig = new THREE.Group();
    quizRig.position.set(0, charHeight, 0.22);
    container.add(quizRig);

    // Compact 3D Health Bar right below question banner
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.85 })
    );
    hpBg.position.set(0, 0.72, 0);
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.085),
      new THREE.MeshBasicMaterial({ color: arch.isBoss ? 0xf43f5e : 0x22c55e })
    );
    hpFill.position.set(0, 0.72, 0.01);
    quizRig.add(hpBg, hpFill);

    // Animation Mixer
    const mixer = new THREE.AnimationMixer(charModel);
    const actions = {};
    clips.forEach((c) => {
      actions[c.name] = mixer.clipAction(c);
    });

    this.scene.add(container);

    const rec = {
      id: zData.id,
      archetype: arch,
      container,
      charModel,
      charHeight,
      mixer,
      actions,
      activeActionName: '',
      headBox,
      bodyBox,
      weakRing,
      auraRing,
      quizRig,
      hpFill,
      promptMesh: null,
      plateMeshes: [],
      bossBoulder: null
    };

    this.zombies.set(zData.id, rec);
    this._playZombieAnim(rec, 'walk');
    this.rebuildZombieQuizPlates(zData.id, zData.quiz, false);
    return rec;
  }

  _playZombieAnim(rec, name, once = false) {
    if (rec.activeActionName === name) return;
    const next = rec.actions[name] || rec.actions.walk || rec.actions.idle;
    if (!next) return;
    if (rec.activeActionName && rec.actions[rec.activeActionName]) {
      rec.actions[rec.activeActionName].fadeOut(0.16);
    }
    next.reset().fadeIn(0.16);
    if (once) {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
    }
    next.play();
    rec.activeActionName = name;
  }

  rebuildZombieQuizPlates(zombieId, quiz, isInterrupt = false) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;
    this.clearZombieQuizPlates(rec);
    if (!quiz) return;

    // 1. Top English Word Prompt Banner
    const promptTex = this._makePromptBannerTexture(quiz.word, isInterrupt);
    const promptMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 0.59),
      new THREE.MeshBasicMaterial({ map: promptTex, transparent: true })
    );
    promptMesh.position.set(0, 1.15, 0);
    rec.quizRig.add(promptMesh);
    rec.promptMesh = promptMesh;

    // 2. Three Physical Shootable 3D Target Plates (A = Left, B = Top-Center, C = Right)
    const plateLayout = [
      { letter: 'A', x: -1.48, y: -0.22, color: '#38bdf8' },
      { letter: 'B', x: 0.0, y: 0.42, color: '#facc15' },
      { letter: 'C', x: 1.48, y: -0.22, color: '#fb923c' }
    ];

    quiz.choices.forEach((choice, idx) => {
      const slot = plateLayout[idx];
      const plateGroup = new THREE.Group();
      plateGroup.position.set(slot.x, slot.y, 0.08);

      // Kenney 3D target disc mounted behind the tactical answer sign
      const backing = this._cloneStatic('assets/models/guns/target-small.glb', 1.65);
      backing.rotation.y = Math.PI / 2;
      backing.position.z = -0.05;
      plateGroup.add(backing);

      const tex = this._makeChoicePlateTexture(slot.letter, choice.th, slot.color);
      const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.52), faceMat);
      plateGroup.add(faceMesh);

      // Generous invisible 3D raycast hitbox for crisp mouse & touch shooting
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.44, 0.58, 0.16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData = {
        zombieId,
        hitType: 'plate',
        choiceIndex: idx,
        letter: slot.letter,
        isCorrect: choice.isCorrect,
        plateGroup,
        faceMesh
      };
      plateGroup.add(hitMesh);

      rec.quizRig.add(plateGroup);
      rec.plateMeshes.push({ plateGroup, faceMesh, hitMesh, tex, idx });
      this.shootables.push(hitMesh);
    });
  }

  clearZombieQuizPlates(rec) {
    if (rec.promptMesh) {
      if (rec.promptMesh.material.map) rec.promptMesh.material.map.dispose();
      rec.promptMesh.material.dispose();
      rec.quizRig.remove(rec.promptMesh);
      rec.promptMesh = null;
    }
    rec.plateMeshes.forEach((pm) => {
      const sIdx = this.shootables.indexOf(pm.hitMesh);
      if (sIdx !== -1) this.shootables.splice(sIdx, 1);
      if (pm.tex) pm.tex.dispose();
      pm.faceMesh.material.dispose();
      rec.quizRig.remove(pm.plateGroup);
    });
    rec.plateMeshes = [];
  }

  removeSinglePlate(zombieId, choiceIndex, shatterColor = 0x22c55e) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;
    const foundIdx = rec.plateMeshes.findIndex((p) => p.idx === choiceIndex);
    if (foundIdx === -1) return;
    const pm = rec.plateMeshes[foundIdx];

    const worldPos = new THREE.Vector3();
    pm.plateGroup.getWorldPosition(worldPos);
    this.spawnShatterFX(worldPos, shatterColor, 14);

    const sIdx = this.shootables.indexOf(pm.hitMesh);
    if (sIdx !== -1) this.shootables.splice(sIdx, 1);
    if (this.hoveredMesh === pm.hitMesh) this.hoveredMesh = null;
    if (pm.tex) pm.tex.dispose();
    pm.faceMesh.material.dispose();
    rec.quizRig.remove(pm.plateGroup);
    rec.plateMeshes.splice(foundIdx, 1);
  }

  setZombieShieldBroken(zombieId, broken) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;
    if (broken) {
      this.clearZombieQuizPlates(rec);
    }
    rec.weakRing.visible = broken;
  }

  setBossCastingVisual(zombieId, active) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;
    if (active && !rec.bossBoulder) {
      const barrel = this._cloneStatic('assets/models/survival/barrel.glb', 3.4);
      barrel.position.set(0, rec.charHeight + 0.45, 0.4);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.45 })
      );
      barrel.add(glow);
      rec.container.add(barrel);
      rec.bossBoulder = barrel;
      this._playZombieAnim(rec, 'holding-both');
    } else if (!active && rec.bossBoulder) {
      rec.container.remove(rec.bossBoulder);
      rec.bossBoulder = null;
    }
  }

  launchBossProjectile(fromZombieId, onImpact) {
    const rec = this.zombies.get(fromZombieId);
    const start = new THREE.Vector3(0, 3.2, -6);
    if (rec) {
      rec.container.getWorldPosition(start);
      start.y += rec.charHeight + 0.3;
      this.setBossCastingVisual(fromZombieId, false);
    }
    const proj = this._cloneStatic('assets/models/survival/barrel.glb', 3.2);
    proj.position.copy(start);
    this.scene.add(proj);

    const end = new THREE.Vector3(0, 1.45, 8.6);
    this.fxList.push({
      type: 'bossProj',
      mesh: proj,
      start,
      end,
      t: 0,
      dur: 0.72,
      onImpact
    });
  }

  syncZombieState(zData) {
    const rec = this.zombies.get(zData.id);
    if (!rec) return;

    rec.container.position.set(zData.x, 0, zData.z);
    // Face toward player's bunker position
    const angle = Math.atan2(0 - zData.x, 8.2 - zData.z);
    rec.charModel.rotation.y = angle;

    // Health bar fill
    const ratio = THREE.MathUtils.clamp(zData.hp / zData.maxHp, 0, 1);
    rec.hpFill.scale.x = Math.max(0.001, ratio);
    rec.hpFill.position.x = -(1 - ratio) * 0.72;

    // Animation state
    if (zData.dying) {
      this._playZombieAnim(rec, 'die', true);
    } else if (zData.bossCasting) {
      this._playZombieAnim(rec, 'holding-both');
    } else if (zData.atBunker) {
      this._playZombieAnim(rec, 'attack-melee-right');
    } else if (zData.enragedTimer > 0 || zData.archetype === 'runner') {
      this._playZombieAnim(rec, 'sprint');
    } else {
      this._playZombieAnim(rec, 'walk');
    }
  }

  killAndRemoveZombie(zombieId, immediate = false) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;

    this.clearZombieQuizPlates(rec);
    [rec.headBox, rec.bodyBox].forEach((m) => {
      const idx = this.shootables.indexOf(m);
      if (idx !== -1) this.shootables.splice(idx, 1);
    });
    rec.weakRing.visible = false;
    rec.quizRig.visible = false;
    this.setBossCastingVisual(zombieId, false);

    if (immediate) {
      this.scene.remove(rec.container);
      this.zombies.delete(zombieId);
      return;
    }

    this._playZombieAnim(rec, 'die', true);
    setTimeout(() => {
      this.scene.remove(rec.container);
      this.zombies.delete(zombieId);
    }, 850);
  }

  clearAllZombies() {
    Array.from(this.zombies.keys()).forEach((id) => this.killAndRemoveZombie(id, true));
  }

  // ========= RAYCAST SHOOTING, TRACERS & 3D GRENADES =========
  raycastFromNdc(ndcX = 0, ndcY = 0, spread = 0) {
    const sx = ndcX + (Math.random() - 0.5) * spread;
    const sy = ndcY + (Math.random() - 0.5) * spread;
    this.raycaster.setFromCamera({ x: sx, y: sy }, this.camera);
    const hits = this.raycaster.intersectObjects(this.shootables, false);

    const farPoint = new THREE.Vector3();
    this.raycaster.ray.at(38, farPoint);

    if (hits.length > 0) {
      const top = hits[0];
      let isBullseye = false;
      if (top.object.userData.hitType === 'plate' && top.uv) {
        const dx = top.uv.x - 0.5;
        const dy = top.uv.y - 0.5;
        isBullseye = Math.hypot(dx, dy) < 0.22;
      }
      return {
        hit: true,
        point: top.point,
        data: top.object.userData,
        isBullseye
      };
    }
    return { hit: false, point: farPoint, data: null, isBullseye: false };
  }

  snapAimTowardWorldPoint(worldPt) {
    const dir = worldPt.clone().sub(this.camera.position).normalize();
    const desiredYaw = Math.atan2(-dir.x, -dir.z);
    const desiredPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.9, 0.9));
    this.targetYaw = THREE.MathUtils.clamp(desiredYaw, -this.maxYaw, this.maxYaw);
    this.targetPitch = THREE.MathUtils.clamp(desiredPitch, this.minPitch, this.maxPitch);
  }

  fireWeaponVisual(weaponSpec, targetPoints) {
    this.recoilZ = Math.min(0.16, this.recoilZ + (weaponSpec.recoil || 0.06));
    this.recoilPitch = Math.min(0.2, this.recoilPitch + (weaponSpec.recoil || 0.06) * 0.9);
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleLight.intensity = 6.5;
    this.muzzleTimer = 0.055;

    const muzzleWorld = new THREE.Vector3();
    this.muzzleFlash.getWorldPosition(muzzleWorld);

    const color = new THREE.Color(weaponSpec.color || '#38bdf8');
    targetPoints.forEach((pt) => {
      const geom = new THREE.BufferGeometry().setFromPoints([muzzleWorld.clone(), pt.clone()]);
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
      const line = new THREE.Line(geom, mat);
      this.scene.add(line);
      this.fxList.push({ type: 'tracer', mesh: line, life: 0.085, maxLife: 0.085 });
    });
  }

  spawnShatterFX(origin, colorHex = 0x38bdf8, count = 12) {
    const geom = new THREE.BoxGeometry(0.09, 0.09, 0.04);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const shard = new THREE.Mesh(geom, mat);
      shard.position.copy(origin);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 4.8,
        Math.random() * 3.8 + 0.8,
        (Math.random() - 0.5) * 3.5
      );
      this.scene.add(shard);
      this.fxList.push({ type: 'shard', mesh: shard, vel, life: 0.48, maxLife: 0.48 });
    }
  }

  throwGrenade3D(onDetonate) {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const target = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(groundPlane, target);
    if (!hit || target.z > 6.5 || target.z < -28) {
      this.raycaster.ray.at(16, target);
      target.y = 0.2;
      target.z = THREE.MathUtils.clamp(target.z, -24, 4.5);
    }

    const start = this.camera.position.clone().add(new THREE.Vector3(0.2, -0.2, -0.5));
    const gren = this._cloneStatic('assets/models/guns/grenade-a.glb', 2.4);
    gren.position.copy(start);
    this.scene.add(gren);

    this.fxList.push({
      type: 'grenade',
      mesh: gren,
      start,
      end: target,
      t: 0,
      dur: 0.62,
      onDetonate
    });
  }

  spawnExplosionShockwave(center, radius = 6.2) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 18),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.65,
        wireframe: false
      })
    );
    sphere.position.copy(center);
    this.scene.add(sphere);
    this.fxList.push({ type: 'shockwave', mesh: sphere, radius, t: 0, dur: 0.42 });
    this.spawnShatterFX(center.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfacc15, 22);
    this.addShake(0.22);
  }

  projectToScreen(worldVec) {
    const v = worldVec.clone().project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  update(dt) {
    this.clockTime += dt;

    // Smooth camera rotation & FOV zoom
    const smooth = 1 - Math.exp(-18 * dt);
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, smooth);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, smooth);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.targetFov, 1 - Math.exp(-14 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Camera shake decay
    if (this.shake > 0.001) {
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * this.shake,
        this.baseCamPos.y + (Math.random() - 0.5) * this.shake,
        this.baseCamPos.z
      );
      this.shake = Math.max(0, this.shake - dt * 0.75);
    } else {
      this.camera.position.copy(this.baseCamPos);
    }

    // Viewmodel Gun Sway, ADS, Reload, and Recoil
    const spec = WEAPONS.find((w) => w.id === this.currentWeaponId) || WEAPONS[0];
    this.gunAnchor.visible = !(this.isAds && spec.sniperScope);

    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, 1 - Math.exp(-16 * dt));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, 1 - Math.exp(-16 * dt));

    let reloadDropY = 0;
    let reloadRoll = 0;
    if (this.isReloading) {
      this.reloadElapsed += dt;
      const p = Math.min(1, this.reloadElapsed / this.reloadDuration);
      const wave = Math.sin(p * Math.PI);
      reloadDropY = -0.18 * wave;
      reloadRoll = -0.55 * wave;
      if (p >= 1) this.isReloading = false;
    }

    const swayX = Math.sin(this.clockTime * 1.9) * (this.isAds ? 0.0015 : 0.006);
    const swayY = Math.cos(this.clockTime * 3.8) * (this.isAds ? 0.0015 : 0.005);
    const targetGunX = this.isAds ? 0.0 : 0.27;
    const targetGunY = (this.isAds ? -0.165 : -0.23) + reloadDropY + swayY;
    const targetGunZ = (this.isAds ? -0.35 : -0.46) + this.recoilZ;

    this.gunPivot.position.x = THREE.MathUtils.lerp(this.gunPivot.position.x, targetGunX + swayX, smooth);
    this.gunPivot.position.y = THREE.MathUtils.lerp(this.gunPivot.position.y, targetGunY, smooth);
    this.gunPivot.position.z = THREE.MathUtils.lerp(this.gunPivot.position.z, targetGunZ, smooth);
    this.gunPivot.rotation.set(this.recoilPitch + reloadRoll * 0.4, 0, reloadRoll);

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Campfire flicker & guard soldiers
    this.fireLights.forEach((f) => {
      const flick = Math.sin(this.clockTime * 11 + f.phase) * 0.22 + Math.cos(this.clockTime * 17) * 0.12;
      f.light.intensity = 7.2 + flick * 3.0;
      f.flame.scale.set(1 + flick * 0.2, 1 + flick * 0.35, 1 + flick * 0.2);
    });
    this.campMixers.forEach((m) => m.update(dt));

    // Update Zombies, Mixers & Billboard Orientation + Distance Readability Scale
    this.zombies.forEach((rec) => {
      rec.mixer.update(dt);
      const zPos = rec.container.position;
      const dist = this.camera.position.distanceTo(zPos);
      // Face quizRig squarely toward player camera and scale gently with distance so distant plates stay readable!
      rec.quizRig.lookAt(this.camera.position.x, rec.quizRig.getWorldPosition(new THREE.Vector3()).y, this.camera.position.z);
      const distScale = THREE.MathUtils.clamp(0.88 + (dist - 8) * 0.036, 0.85, 1.68);
      rec.quizRig.scale.setScalar(distScale);

      if (rec.weakRing.visible) {
        rec.weakRing.lookAt(this.camera.position);
        const pulse = 1 + Math.sin(this.clockTime * 10) * 0.14;
        rec.weakRing.scale.setScalar(pulse);
      }
      if (rec.auraRing) {
        rec.auraRing.rotation.z += dt * 1.2;
      }
      if (rec.bossBoulder) {
        rec.bossBoulder.rotation.y += dt * 2.5;
        rec.bossBoulder.position.y = rec.charHeight + 0.45 + Math.sin(this.clockTime * 7) * 0.1;
      }
    });

    // Center Crosshair Hover Highlight on A/B/C Target Plates & Weak Heads
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const centerHits = this.raycaster.intersectObjects(this.shootables, false);
    const nextHover = centerHits.length > 0 ? centerHits[0].object : null;

    if (this.hoveredMesh !== nextHover) {
      if (this.hoveredMesh && this.hoveredMesh.userData.plateGroup) {
        this.hoveredMesh.userData.plateGroup.scale.setScalar(1.0);
      }
      this.hoveredMesh = nextHover;
      if (this.hoveredMesh && this.hoveredMesh.userData.plateGroup) {
        this.hoveredMesh.userData.plateGroup.scale.setScalar(1.1);
      }
    }

    // Transient 3D Visual FX
    for (let i = this.fxList.length - 1; i >= 0; i--) {
      const fx = this.fxList[i];
      if (fx.type === 'tracer') {
        fx.life -= dt;
        fx.mesh.material.opacity = Math.max(0, fx.life / fx.maxLife);
        if (fx.life <= 0) {
          this.scene.remove(fx.mesh);
          fx.mesh.geometry.dispose();
          fx.mesh.material.dispose();
          this.fxList.splice(i, 1);
        }
      } else if (fx.type === 'shard') {
        fx.life -= dt;
        fx.vel.y -= 9.8 * dt;
        fx.mesh.position.addScaledVector(fx.vel, dt);
        fx.mesh.rotation.x += dt * 8;
        fx.mesh.rotation.y += dt * 6;
        fx.mesh.material.opacity = Math.max(0, fx.life / fx.maxLife);
        if (fx.life <= 0) {
          this.scene.remove(fx.mesh);
          fx.mesh.material.dispose();
          this.fxList.splice(i, 1);
        }
      } else if (fx.type === 'grenade') {
        fx.t += dt;
        const p = Math.min(1, fx.t / fx.dur);
        fx.mesh.position.lerpVectors(fx.start, fx.end, p);
        fx.mesh.position.y += Math.sin(p * Math.PI) * 3.4;
        fx.mesh.rotation.x += dt * 10;
        fx.mesh.rotation.z += dt * 7;
        if (p >= 1) {
          this.scene.remove(fx.mesh);
          this.spawnExplosionShockwave(fx.end, 6.5);
          if (fx.onDetonate) fx.onDetonate(fx.end);
          this.fxList.splice(i, 1);
        }
      } else if (fx.type === 'bossProj') {
        fx.t += dt;
        const p = Math.min(1, fx.t / fx.dur);
        fx.mesh.position.lerpVectors(fx.start, fx.end, p);
        fx.mesh.position.y += Math.sin(p * Math.PI) * 2.2;
        fx.mesh.rotation.x += dt * 8;
        if (p >= 1) {
          this.scene.remove(fx.mesh);
          this.spawnShatterFX(fx.end, 0xef4444, 18);
          this.addShake(0.26);
          if (fx.onImpact) fx.onImpact();
          this.fxList.splice(i, 1);
        }
      } else if (fx.type === 'shockwave') {
        fx.t += dt;
        const p = Math.min(1, fx.t / fx.dur);
        const s = 0.5 + p * fx.radius;
        fx.mesh.scale.setScalar(s);
        fx.mesh.material.opacity = 0.6 * (1 - p);
        if (p >= 1) {
          this.scene.remove(fx.mesh);
          fx.mesh.geometry.dispose();
          fx.mesh.material.dispose();
          this.fxList.splice(i, 1);
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
