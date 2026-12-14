import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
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
  // Kenney Watchtowers & 3D Base Defenses
  'assets/models/tower/wood-structure-high.glb': true,
  'assets/models/tower/tower-square-build-a.glb': true,
  'assets/models/tower/weapon-turret.glb': true,
  'assets/models/tower/weapon-cannon.glb': true,
  'assets/models/tower/detail-crystal.glb': true
};

const WEATHER_PRESETS = {
  dusk: {
    sky: 0x162338,
    fog: 0x1a2840,
    fogDensity: 0.022,
    keyColor: 0xffb36b,
    keyIntensity: 2.35,
    hemiSky: 0x6d8fc7,
    hemiGround: 0x1c281a,
    hemiIntensity: 0.42,
    moonColor: 0xfef08a,
    moonScale: 1.0
  },
  mistNight: {
    sky: 0x091322,
    fog: 0x0d1c2e,
    fogDensity: 0.031,
    keyColor: 0x8ab8ff,
    keyIntensity: 1.85,
    hemiSky: 0x3b5984,
    hemiGround: 0x101914,
    hemiIntensity: 0.32,
    moonColor: 0xdbeafe,
    moonScale: 1.1
  },
  bloodMoon: {
    sky: 0x1c0812,
    fog: 0x260b18,
    fogDensity: 0.027,
    keyColor: 0xff5c77,
    keyIntensity: 2.15,
    hemiSky: 0x7f1d3a,
    hemiGround: 0x1a0c10,
    hemiIntensity: 0.36,
    moonColor: 0xf43f5e,
    moonScale: 1.65
  }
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
    this.scene.background = new THREE.Color(WEATHER_PRESETS.dusk.sky);
    this.scene.fog = new THREE.FogExp2(WEATHER_PRESETS.dusk.fog, WEATHER_PRESETS.dusk.fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.08,
      140
    );
    // Elevated bunker firing deck so low waist-high parapet NEVER blocks close zombies!
    this.baseCamPos = new THREE.Vector3(0, 2.28, 9.75);
    this.camera.position.copy(this.baseCamPos);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Wide 192-degree horizontal turn & deep -50 deg downward pitch so close zombies at base are 100% reachable!
    this.yaw = 0;
    this.pitch = -0.09;
    this.targetYaw = 0;
    this.targetPitch = -0.09;
    this.maxYaw = 1.66;
    this.minPitch = -0.88;
    this.maxPitch = 0.45;

    this.baseFov = 65;
    this.targetFov = 65;
    this.isAds = false;
    this.shake = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Post-Processing HDR Bloom Composer
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42,
      0.55,
      0.74
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    this.raycaster = new THREE.Raycaster();
    this.zombies = new Map();
    this.shootables = [];
    this.hoveredMesh = null;

    this.fxList = [];
    this.campMixers = [];
    this.guardSoldiers = [];
    this.fireLights = [];
    this.mistSprites = [];
    this.clockTime = 0;

    // Base Defenses 3D Objects
    this.defenseGroup = new THREE.Group();
    this.scene.add(this.defenseGroup);
    this.turretNodes = [];
    this.fenceArcs = [];
    this.fencePylons = [];
    this.mineMeshes = new Map();

    // Weather Lerp State
    this.targetWeather = WEATHER_PRESETS.dusk;

    // FPS Viewmodel Gun Rig + Tactical Flashlight attached to gun barrel
    this.gunAnchor = new THREE.Group();
    this.gunPivot = new THREE.Group();
    this.gunAnchor.add(this.gunPivot);
    this.camera.add(this.gunAnchor);
    this.currentWeaponId = 'pistol';
    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.isReloading = false;
    this.reloadElapsed = 0;
    this.reloadDuration = 1;

    this.muzzleFlash = this._createMuzzleFlash();
    this.gunPivot.add(this.muzzleFlash);
    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 7);
    this.gunPivot.add(this.muzzleLight);
    this.muzzleTimer = 0;

    this._setupFlashlight();
    this._setupLighting();
    this._buildTerrainAndAtmosphere();

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.baseFov = this.camera.aspect < 1 ? 75 : 65;
    if (!this.isAds) this.targetFov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  _setupFlashlight() {
    this.flashlightOn = true;
    this.flashlight = new THREE.SpotLight(0xfff5dc, 46, 38, Math.PI / 5.8, 0.56, 1.2);
    this.flashlight.position.set(0, 0.02, -0.35);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.camera.near = 0.5;
    this.flashlight.shadow.camera.far = 36;
    this.flashlight.shadow.bias = -0.0006;

    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.04, -14);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.gunPivot.add(this.flashlight);

    // Subtle volumetric light cone right out of the gun flashlight
    const coneGeom = new THREE.ConeGeometry(1.15, 5.2, 18, 1, true);
    coneGeom.translate(0, -2.6, 0);
    coneGeom.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff3d1,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.flashBeamMesh = new THREE.Mesh(coneGeom, coneMat);
    this.flashBeamMesh.position.set(0.03, -0.02, -0.4);
    this.gunPivot.add(this.flashBeamMesh);
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
    this.flashBeamMesh.visible = this.flashlightOn;
    return this.flashlightOn;
  }

  _setupLighting() {
    // Low ambient fill so directional & flashlight shadows stay rich, dark, and dramatic!
    this.hemiLight = new THREE.HemisphereLight(0x6d8fc7, 0x1c281a, 0.42);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffb36b, 2.35);
    this.keyLight.position.set(-14, 21, -16); // Angled from behind forest casting dramatic forward shadows!
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 68;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -24;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    // Subtle warm bunker back-light so viewmodel gun & parapet have crisp rim highlights
    const bunkerLamp = new THREE.PointLight(0x60a5fa, 4.5, 12);
    bunkerLamp.position.set(0, 3.4, 9.2);
    this.scene.add(bunkerLamp);
  }

  setWeatherByWave(waveNum) {
    if (waveNum % 5 === 0) {
      this.targetWeather = WEATHER_PRESETS.bloodMoon;
    } else if (waveNum % 5 >= 3) {
      this.targetWeather = WEATHER_PRESETS.mistNight;
    } else {
      this.targetWeather = WEATHER_PRESETS.dusk;
    }
  }

  _buildTerrainAndAtmosphere() {
    // Detailed forest soil & moss ground texture so shadows pop cleanly
    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 512;
    grassCanvas.height = 512;
    const gctx = grassCanvas.getContext('2d');
    gctx.fillStyle = '#233824';
    gctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i++) {
      gctx.fillStyle = i % 3 === 0 ? 'rgba(54,88,48,0.42)' : i % 3 === 1 ? 'rgba(20,35,22,0.45)' : 'rgba(68,58,42,0.28)';
      gctx.fillRect(Math.random() * 512, Math.random() * 512, 5, 5);
    }
    const grassTex = new THREE.CanvasTexture(grassCanvas);
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(22, 22);
    grassTex.colorSpace = THREE.SRGBColorSpace;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Textured muddy approach road leading straight to the bunker gate
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 256;
    roadCanvas.height = 256;
    const rctx = roadCanvas.getContext('2d');
    rctx.fillStyle = '#433529';
    rctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) {
      rctx.fillStyle = i % 2 === 0 ? 'rgba(84,67,52,0.38)' : 'rgba(32,25,19,0.42)';
      rctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 4);
    }
    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(3, 10);
    roadTex.colorSpace = THREE.SRGBColorSpace;

    const mainTrack = new THREE.Mesh(
      new THREE.PlaneGeometry(12.6, 44),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 })
    );
    mainTrack.rotation.x = -Math.PI / 2;
    mainTrack.position.set(0, 0.015, -10.5);
    mainTrack.receiveShadow = true;
    this.scene.add(mainTrack);

    // Elevated Concrete Bunker Firing Platform (y = 0..0.48m)
    const bunkerDeck = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.48, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x2d3540, roughness: 0.85 })
    );
    bunkerDeck.position.set(0, 0.24, 9.7);
    bunkerDeck.castShadow = true;
    bunkerDeck.receiveShadow = true;
    this.scene.add(bunkerDeck);

    // Glowing Moon / Blood Moon in the sky behind the forest
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    this.moonMesh.position.set(-16, 22, -62);
    this.scene.add(this.moonMesh);

    // Volumetric Drifting Ground Fog Billboards
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128;
    mistCanvas.height = 128;
    const mctx = mistCanvas.getContext('2d');
    const grad = mctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(205, 228, 255, 0.24)');
    grad.addColorStop(0.55, 'rgba(165, 198, 235, 0.11)');
    grad.addColorStop(1, 'rgba(165, 198, 235, 0)');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 128);
    const mistTex = new THREE.CanvasTexture(mistCanvas);

    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.42 + Math.random() * 0.25,
        depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      const sc = 7 + Math.random() * 7;
      sp.scale.set(sc * 1.6, sc * 0.65, 1);
      sp.position.set((Math.random() - 0.5) * 32, 0.9 + Math.random() * 1.4, 3 - Math.random() * 34);
      this.scene.add(sp);
      this.mistSprites.push({
        sprite: sp,
        baseX: sp.position.x,
        speed: 0.35 + Math.random() * 0.45,
        phase: Math.random() * 6.28
      });
    }

    // Floating Embers & Forest Fireflies Particle System
    const pCount = 85;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 28;
      pPos[i * 3 + 1] = 0.4 + Math.random() * 5.5;
      pPos[i * 3 + 2] = 6 - Math.random() * 34;
    }
    const pGeom = new THREE.BufferGeometry();
    pGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfde047,
      size: 0.14,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.fireflies = new THREE.Points(pGeom, pMat);
    this.scene.add(this.fireflies);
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
                child.material.roughness = 0.76;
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
    this.syncBaseDefenses({ turret: 0, fence: 0, mines: 0, guards: 0 });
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

  _populateKenneyCamp() {
    const place = (url, x, y, z, scale = 1, rotY = 0) => {
      const m = this._cloneStatic(url, scale);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      this.scene.add(m);
      return m;
    };

    // 1. LOW WAIST-HIGH BUNKER PARAPET (Height ~0.78m, while player eyes are at y=2.28m -> ZERO sightline obstruction!)
    for (let x = -5.6; x <= 5.6; x += 1.4) {
      const lowWall = this._cloneStatic('assets/models/survival/metal-panel.glb', 1.45);
      lowWall.scale.set(1.55, 0.95, 1.4);
      lowWall.position.set(x, 0.12, 7.65);
      this.scene.add(lowWall);

      const lowRail = this._cloneStatic('assets/models/survival/fence-fortified.glb', 1.45);
      lowRail.scale.set(2.8, 1.35, 1.8); // max y = 0.517 * 1.35 + 0.08 = 0.78m!
      lowRail.position.set(x, 0.08, 7.82);
      this.scene.add(lowRail);
    }

    // Flanking side props (pushed past x = ±6.2 so wide lateral aiming stays 100% clear)
    place('assets/models/guns/crate-wide.glb', -6.3, 0.48, 8.8, 1.5, 0.3);
    place('assets/models/guns/crate-medium.glb', 6.3, 0.48, 8.8, 1.5, -0.3);
    place('assets/models/survival/workbench.glb', -7.2, 0, 8.4, 2.3, 0.55);
    place('assets/models/survival/chest.glb', 7.2, 0, 8.4, 2.3, -0.55);

    // 2. FLANKING WATCHTOWERS + UPGRADEABLE SNIPER SOLDIERS
    place('assets/models/tower/tower-square-build-a.glb', -9.6, 0, 4.8, 3.5, 0.32);
    place('assets/models/tower/tower-square-build-a.glb', 9.6, 0, 4.8, 3.5, -0.32);
    place('assets/models/tower/wood-structure-high.glb', -14.0, 0, -6.0, 4.2, 0.35);
    place('assets/models/tower/wood-structure-high.glb', 14.0, 0, -6.0, 4.2, -0.35);

    this.guardSoldiers.push(this._placeGuardSoldier(-9.6, 3.5, 4.8, 0.25));
    this.guardSoldiers.push(this._placeGuardSoldier(9.6, 3.5, 4.8, -0.25));

    // 3. MILITARY SURVIVAL TENTS, CAMPFIRES & SIDE BARRICADES
    place('assets/models/survival/tent-canvas.glb', -12.0, 0, 0.4, 5.2, 0.95);
    place('assets/models/survival/tent-canvas.glb', 12.2, 0, 0.2, 5.2, -0.95);
    place('assets/models/survival/tent-canvas.glb', -14.6, 0, -13.5, 5.0, 0.55);
    place('assets/models/survival/tent-canvas.glb', 14.8, 0, -14.0, 5.0, -0.6);
    place('assets/models/survival/signpost.glb', -7.4, 0, 3.2, 3.1, 0.35);
    place('assets/models/survival/barrel.glb', 7.6, 0, 3.4, 2.3, -0.4);

    // Flickering campfires casting warm orange glow
    [[-8.5, 0.8], [8.6, 0.8]].forEach(([fx, fz]) => {
      place('assets/models/survival/campfire-pit.glb', fx, 0, fz, 3.1, 0);
      const pLight = new THREE.PointLight(0xff7b29, 9.5, 15);
      pLight.position.set(fx, 1.25, fz);
      this.scene.add(pLight);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.8, 7),
        new THREE.MeshBasicMaterial({ color: 0xffaa33 })
      );
      flame.position.set(fx, 0.55, fz);
      this.scene.add(flame);
      this.fireLights.push({ light: pLight, flame, phase: Math.random() * 6.28 });
    });

    for (let z = 4; z >= -22; z -= 3.4) {
      place('assets/models/survival/fence.glb', -11.0, 0, z, 3.3, Math.PI / 2);
      place('assets/models/survival/fence.glb', 11.0, 0, z, 3.3, Math.PI / 2);
    }

    // 4. LAYERED PINE FOREST, BOULDERS & LOGS CASTING LONG SHADOWS
    const treeRing = [
      [-14.5, 4], [-16.5, -2], [-15.5, -9], [-17.5, -17], [-14.5, -24], [-10.5, -29],
      [-5.5, -31], [0, -32], [5.5, -31], [10.5, -29], [14.5, -24], [17.5, -17],
      [15.5, -9], [16.5, -2], [14.5, 4], [-20, -12], [20, -12], [-18, -27], [18, -27],
      [-8, -35], [8, -35], [-2.5, -36], [2.5, -36], [-12, -19], [12.2, -18]
    ];
    treeRing.forEach(([tx, tz], idx) => {
      const url = idx % 3 === 0 ? 'assets/models/survival/tree.glb' : 'assets/models/survival/tree-tall.glb';
      const sc = 4.3 + (idx % 4) * 0.7;
      place(url, tx, 0, tz, sc, (idx * 1.7) % 6.28);
    });

    [
      [-8.2, -8.5, 'rock-a.glb', 3.2],
      [8.4, -11.0, 'rock-b.glb', 3.4],
      [-9.2, -18.5, 'rock-c.glb', 3.6],
      [9.0, -20.0, 'rock-a.glb', 3.5],
      [-5.6, -26.0, 'tree-log.glb', 3.4],
      [6.2, -25.0, 'tree-log.glb', 3.4]
    ].forEach(([rx, rz, file, sc], idx) => {
      place(`assets/models/survival/${file}`, rx, 0, rz, sc, idx * 0.9);
    });

    for (let i = 0; i < 24; i++) {
      const gx = (Math.random() - 0.5) * 19;
      const gz = 3 - Math.random() * 27;
      if (Math.abs(gx) < 3.8) continue;
      place('assets/models/survival/grass-large.glb', gx, 0, gz, 2.3, Math.random() * 6.28);
    }
  }

  _placeGuardSoldier(x, y, z, yawOffset) {
    const { root, clips } = this._cloneAnimated('assets/models/chars/character-soldier.glb', 2.25);
    root.position.set(x, y, z);
    root.rotation.y = Math.PI + yawOffset;
    const gun = this._cloneStatic('assets/models/guns/blaster-l.glb', 0.5);
    gun.position.set(-0.14, 0.3, 0.24);
    gun.rotation.y = Math.PI;
    root.add(gun);
    this.scene.add(root);

    let mixer = null;
    if (clips.length) {
      mixer = new THREE.AnimationMixer(root);
      const clip = clips.find((c) => c.name === 'holding-both') || clips.find((c) => c.name === 'idle') || clips[0];
      if (clip) mixer.clipAction(clip).play();
      this.campMixers.push(mixer);
    }

    const muzzlePos = new THREE.Vector3(x, y + 0.85, z - 0.35);
    return { root, muzzlePos };
  }

  // ========= 3D UPGRADEABLE BASE DEFENSES (Turrets, Electric Fence, Mines, Guards) =========
  syncBaseDefenses(levels) {
    // Clear existing turrets & electric fence visuals
    while (this.defenseGroup.children.length > 0) {
      this.defenseGroup.remove(this.defenseGroup.children[0]);
    }
    this.turretNodes = [];
    this.fenceArcs = [];
    this.fencePylons = [];

    // 1. 3D AUTO-TURRETS (Lv.1 = Left Turret, Lv.2+ = Twin Left & Right Turrets, Lv.4+ = Heavy Cannon Model)
    if (levels.turret > 0) {
      const positions = levels.turret >= 2 ? [[-3.5, 6.8], [3.5, 6.8]] : [[-3.5, 6.8]];
      const modelUrl =
        levels.turret >= 4
          ? 'assets/models/tower/weapon-cannon.glb'
          : 'assets/models/tower/weapon-turret.glb';

      positions.forEach(([tx, tz]) => {
        const basePedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.68, 0.55, 12),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.35 })
        );
        basePedestal.position.set(tx, 0.275, tz);
        basePedestal.castShadow = true;
        basePedestal.receiveShadow = true;
        this.defenseGroup.add(basePedestal);

        const headPivot = new THREE.Group();
        headPivot.position.set(tx, 0.56, tz);
        const turretMesh = this._cloneStatic(modelUrl, 2.35);
        headPivot.add(turretMesh);

        // Glowing LED sensor on turret
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        led.position.set(0, 0.55, 0);
        headPivot.add(led);

        this.defenseGroup.add(headPivot);
        this.turretNodes.push({
          pivot: headPivot,
          muzzleOffset: new THREE.Vector3(0, 0.38, -0.65)
        });
      });
    }

    // 2. 3D ELECTRIC SHOCK FENCE (Tesla Crystal Pylons + Glowing Cyan Energy Beams at z = 5.6)
    if (levels.fence > 0) {
      const xs = [-4.8, -2.4, 0, 2.4, 4.8];
      xs.forEach((px) => {
        const pylon = this._cloneStatic('assets/models/tower/detail-crystal.glb', 2.4);
        pylon.position.set(px, 0, 5.55);
        this.defenseGroup.add(pylon);

        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        orb.position.set(px, 1.02, 5.55);
        this.defenseGroup.add(orb);
        this.fencePylons.push(orb.position.clone());
      });

      for (let i = 0; i < xs.length - 1; i++) {
        for (const h of [0.45, 0.88]) {
          const pts = [new THREE.Vector3(xs[i], h, 5.55), new THREE.Vector3(xs[i + 1], h, 5.55)];
          const geom = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 });
          const line = new THREE.Line(geom, mat);
          this.defenseGroup.add(line);
          this.fenceArcs.push(line);
        }
      }
    }
  }

  syncLandminesVisual(mines) {
    const activeIds = new Set(mines.map((m) => m.id));
    // Remove exploded mines
    for (const [id, mesh] of this.mineMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.mineMeshes.delete(id);
      }
    }
    // Add new mines
    mines.forEach((m) => {
      if (!this.mineMeshes.has(m.id)) {
        const grp = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, 0.12, 14),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 })
        );
        body.position.y = 0.06;
        body.castShadow = true;
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        beacon.position.y = 0.14;
        grp.add(body, beacon);
        grp.position.set(m.x, 0, m.z);
        grp.userData.beacon = beacon;
        this.scene.add(grp);
        this.mineMeshes.set(m.id, grp);
      }
    });
  }

  fireTurretVisual(turretIdx, targetWorldPt) {
    const node = this.turretNodes[turretIdx % Math.max(1, this.turretNodes.length)];
    if (!node) return;
    const lookAngle = Math.atan2(
      targetWorldPt.x - node.pivot.position.x,
      targetWorldPt.z - node.pivot.position.z
    );
    node.pivot.rotation.y = lookAngle + Math.PI; // weapon-turret barrel faces -Z
    const start = node.pivot.position.clone().add(new THREE.Vector3(0, 0.36, 0));
    this.spawnTracerBeam(start, targetWorldPt, 0x38bdf8, 0.08);
    this.spawnShatterFX(targetWorldPt, 0x38bdf8, 4);
  }

  fireGuardSniperVisual(guardIdx, targetWorldPt) {
    const g = this.guardSoldiers[guardIdx % Math.max(1, this.guardSoldiers.length)];
    if (!g) return;
    this.spawnTracerBeam(g.muzzlePos, targetWorldPt, 0xfacc15, 0.11);
    this.spawnShatterFX(targetWorldPt, 0xfacc15, 6);
  }

  spawnLightningArc(fromPt, toPt, colorHex = 0x38bdf8, duration = 0.14) {
    const segments = 6;
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(fromPt, toPt, t);
      if (i > 0 && i < segments) {
        p.x += (Math.random() - 0.5) * 0.55;
        p.y += (Math.random() - 0.5) * 0.55;
        p.z += (Math.random() - 0.5) * 0.45;
      }
      pts.push(p);
    }
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const bolt = new THREE.Line(geom, mat);
    this.scene.add(bolt);
    this.fxList.push({ type: 'tracer', mesh: bolt, life: duration, maxLife: duration });
  }

  spawnTracerBeam(startPt, endPt, colorHex = 0x38bdf8, life = 0.085) {
    const geom = new THREE.BufferGeometry().setFromPoints([startPt.clone(), endPt.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geom, mat);
    this.scene.add(line);
    this.fxList.push({ type: 'tracer', mesh: line, life, maxLife: life });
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

    const keep = new Set([this.muzzleFlash, this.muzzleLight, this.flashlight, this.flashBeamMesh]);
    for (let i = this.gunPivot.children.length - 1; i >= 0; i--) {
      const ch = this.gunPivot.children[i];
      if (!keep.has(ch)) this.gunPivot.remove(ch);
    }

    const gunMesh = this._cloneStatic(spec.model, 0.82);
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
    const mz = spec.muzzleZ || -0.38;
    this.muzzleFlash.position.set(0, 0.045, mz);
    this.muzzleLight.position.set(0, 0.06, mz - 0.05);
    this.flashlight.position.set(0.04, 0.01, mz + 0.04);
    this.flashBeamMesh.position.set(0.04, 0.01, mz);

    this.recoilZ = 0.08;
    this.recoilPitch = -0.12;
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

  // ========= CLEAN DIRECT-SHOOT ZOMBIES + COMPACT WORD TAGS =========
  _makeWordTagTexture(wordObj, isBounty = false, showThaiHint = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 440;
    canvas.height = showThaiHint ? 132 : 96;
    const ctx = canvas.getContext('2d');

    roundRect(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 22);
    if (isBounty) {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, 'rgba(120, 53, 15, 0.94)');
      grad.addColorStop(1, 'rgba(161, 98, 7, 0.94)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const prefix = isBounty ? '★ ' : '';
    ctx.fillStyle = isBounty ? '#fef08a' : '#ffffff';
    ctx.font = '800 42px "Chakra Petch", sans-serif';
    ctx.fillText(`${prefix}${wordObj.en.toUpperCase()}`, canvas.width / 2, showThaiHint ? 46 : 49);

    if (showThaiHint) {
      ctx.fillStyle = isBounty ? '#fde047' : '#7dd3fc';
      ctx.font = '700 28px "Noto Sans Thai", sans-serif';
      ctx.fillText(`${wordObj.th} (${wordObj.pos})`, canvas.width / 2, 94);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  spawnZombieVisual(zData, isBounty = false, showThaiHint = false) {
    const arch = ZOMBIE_ARCHETYPES[zData.archetype] || ZOMBIE_ARCHETYPES.walker;
    const { root: charModel, clips } = this._cloneAnimated(arch.model, arch.scale);

    // Clone materials per zombie so hit-flash highlights don't flash all zombies at once
    const meshes = [];
    charModel.traverse((c) => {
      if (c.isMesh && c.material) {
        c.material = c.material.clone();
        meshes.push(c);
      }
    });

    const container = new THREE.Group();
    container.position.set(zData.x, 0, zData.z);
    container.add(charModel);

    const charHeight = 0.68 * arch.scale;
    const sRatio = arch.scale / 2.5;

    // Glowing Eerie Zombie Eyes in the Dark Fog!
    const eyeColor = arch.isBoss || zData.archetype === 'runner' ? 0xff2a4b : 0xa3e635;
    const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036 * sRatio, 6, 6), eyeMat);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.036 * sRatio, 6, 6), eyeMat);
    eyeL.position.set(-0.09 * sRatio, charHeight * 0.78, 0.19 * sRatio);
    eyeR.position.set(0.09 * sRatio, charHeight * 0.78, 0.19 * sRatio);
    charModel.add(eyeL, eyeR);

    // Golden Bounty Ring on the ground when this zombie holds the Bounty Word!
    const bountyRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68 * sRatio, 0.92 * sRatio, 28),
      new THREE.MeshBasicMaterial({
        color: arch.isBoss ? 0xf43f5e : 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      })
    );
    bountyRing.rotation.x = -Math.PI / 2;
    bountyRing.position.y = 0.035;
    bountyRing.visible = isBounty || !!arch.isBoss;
    container.add(bountyRing);

    // Generous Direct-Shoot 3D Head & Body Hitboxes!
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

    const headBox = new THREE.Mesh(
      new THREE.SphereGeometry(0.32 * sRatio, 10, 10),
      hitboxMat
    );
    headBox.position.set(0, charHeight * 0.82, 0.05);
    headBox.userData = { zombieId: zData.id, hitType: 'head' };
    container.add(headBox);
    this.shootables.push(headBox);

    const bodyBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.76 * sRatio, charHeight * 0.68, 0.58 * sRatio),
      hitboxMat
    );
    bodyBox.position.set(0, charHeight * 0.37, 0);
    bodyBox.userData = { zombieId: zData.id, hitType: 'body' };
    container.add(bodyBox);
    this.shootables.push(bodyBox);

    // High-mounted compact Word Tag + HP Bar (stays cleanly ABOVE head so headshots are never blocked!)
    const tagRig = new THREE.Group();
    tagRig.position.set(0, charHeight + 0.34, 0);
    container.add(tagRig);

    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.11),
      new THREE.MeshBasicMaterial({ color: 0x090f1a, transparent: true, opacity: 0.85 })
    );
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.072),
      new THREE.MeshBasicMaterial({ color: arch.isBoss ? 0xf43f5e : 0x22c55e })
    );
    hpFill.position.z = 0.01;
    tagRig.add(hpBg, hpFill);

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
      meshes,
      charHeight,
      mixer,
      actions,
      activeActionName: '',
      headBox,
      bodyBox,
      bountyRing,
      tagRig,
      hpFill,
      wordMesh: null,
      hitFlashTimer: 0,
      isBounty: false,
      bossBoulder: null
    };

    this.zombies.set(zData.id, rec);
    this._playZombieAnim(rec, 'walk');
    this.updateZombieWordTag(zData.id, zData.word, isBounty, showThaiHint);
    return rec;
  }

  updateZombieWordTag(zombieId, wordObj, isBounty = false, showThaiHint = false) {
    const rec = this.zombies.get(zombieId);
    if (!rec || !wordObj) return;

    rec.isBounty = isBounty;
    rec.bountyRing.visible = isBounty || !!rec.archetype.isBoss;

    if (rec.wordMesh) {
      if (rec.wordMesh.material.map) rec.wordMesh.material.map.dispose();
      rec.wordMesh.material.dispose();
      rec.tagRig.remove(rec.wordMesh);
      rec.wordMesh = null;
    }

    const tex = this._makeWordTagTexture(wordObj, isBounty, showThaiHint);
    const h = showThaiHint ? 0.46 : 0.34;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
    mesh.position.set(0, 0.14 + h * 0.5, 0);
    rec.tagRig.add(mesh);
    rec.wordMesh = mesh;
  }

  flashZombieHit(zombieId, isHeadshot = false) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;
    rec.hitFlashTimer = 0.09;
    const col = isHeadshot ? 0xff4455 : 0xffffff;
    rec.meshes.forEach((m) => {
      if (m.material && m.material.emissive) {
        m.material.emissive.setHex(col);
        m.material.emissiveIntensity = 0.65;
      }
    });
  }

  _playZombieAnim(rec, name, once = false) {
    if (rec.activeActionName === name) return;
    const next = rec.actions[name] || rec.actions.walk || rec.actions.idle;
    if (!next) return;
    if (rec.activeActionName && rec.actions[rec.activeActionName]) {
      rec.actions[rec.activeActionName].fadeOut(0.15);
    }
    next.reset().fadeIn(0.15);
    if (once) {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
    }
    next.play();
    rec.activeActionName = name;
  }

  setBossCastingVisual(zombieId, active) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;
    if (active && !rec.bossBoulder) {
      const barrel = this._cloneStatic('assets/models/survival/barrel.glb', 3.4);
      barrel.position.set(0, rec.charHeight + 0.45, 0.4);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.5 })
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

    const end = new THREE.Vector3(0, 1.5, 8.2);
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
    const angle = Math.atan2(0 - zData.x, 7.6 - zData.z);
    rec.charModel.rotation.y = angle;

    const ratio = THREE.MathUtils.clamp(zData.hp / zData.maxHp, 0, 1);
    rec.hpFill.scale.x = Math.max(0.001, ratio);
    rec.hpFill.position.x = -(1 - ratio) * 0.55;

    if (zData.dying) {
      this._playZombieAnim(rec, 'die', true);
    } else if (zData.bossCasting) {
      this._playZombieAnim(rec, 'holding-both');
    } else if (zData.atBunker) {
      this._playZombieAnim(rec, 'attack-melee-right');
    } else if (zData.archetype === 'runner') {
      this._playZombieAnim(rec, 'sprint');
    } else {
      this._playZombieAnim(rec, 'walk');
    }
  }

  killAndRemoveZombie(zombieId, immediate = false) {
    const rec = this.zombies.get(zombieId);
    if (!rec) return;

    if (rec.wordMesh) {
      if (rec.wordMesh.material.map) rec.wordMesh.material.map.dispose();
      rec.wordMesh.material.dispose();
    }
    [rec.headBox, rec.bodyBox].forEach((m) => {
      const idx = this.shootables.indexOf(m);
      if (idx !== -1) this.shootables.splice(idx, 1);
    });
    if (this.hoveredMesh === rec.headBox || this.hoveredMesh === rec.bodyBox) {
      this.hoveredMesh = null;
    }
    rec.bountyRing.visible = false;
    rec.tagRig.visible = false;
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
    }, 820);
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
      // Prefer head hitbox if ray clips both head and upper body simultaneously
      const headHit = hits.find((h) => h.object.userData.hitType === 'head' && h.distance - hits[0].distance < 0.45);
      const chosen = headHit || hits[0];
      return {
        hit: true,
        point: chosen.point,
        data: chosen.object.userData
      };
    }
    return { hit: false, point: farPoint, data: null };
  }

  snapAimTowardWorldPoint(worldPt) {
    const dir = worldPt.clone().sub(this.camera.position).normalize();
    const desiredYaw = Math.atan2(-dir.x, -dir.z);
    const desiredPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.92, 0.92));
    this.targetYaw = THREE.MathUtils.clamp(desiredYaw, -this.maxYaw, this.maxYaw);
    this.targetPitch = THREE.MathUtils.clamp(desiredPitch, this.minPitch, this.maxPitch);
  }

  fireWeaponVisual(weaponSpec, targetPoints) {
    this.recoilZ = Math.min(0.15, this.recoilZ + (weaponSpec.recoil || 0.05));
    this.recoilPitch = Math.min(0.19, this.recoilPitch + (weaponSpec.recoil || 0.05) * 0.88);
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleLight.intensity = 8.0;
    this.muzzleTimer = 0.055;

    const muzzleWorld = new THREE.Vector3();
    this.muzzleFlash.getWorldPosition(muzzleWorld);

    const colHex = new THREE.Color(weaponSpec.color || '#38bdf8').getHex();
    targetPoints.forEach((pt) => {
      this.spawnTracerBeam(muzzleWorld, pt, colHex, 0.08);
    });
  }

  spawnShatterFX(origin, colorHex = 0x38bdf8, count = 10) {
    const geom = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const shard = new THREE.Mesh(geom, mat);
      shard.position.copy(origin);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 4.6,
        Math.random() * 3.6 + 0.6,
        (Math.random() - 0.5) * 3.6
      );
      this.scene.add(shard);
      this.fxList.push({ type: 'shard', mesh: shard, vel, life: 0.44, maxLife: 0.44 });
    }
  }

  throwGrenade3D(onDetonate) {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const target = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(groundPlane, target);
    if (!hit || target.z > 6.8 || target.z < -28) {
      this.raycaster.ray.at(15, target);
      target.y = 0.2;
      target.z = THREE.MathUtils.clamp(target.z, -24, 5.5);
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
      dur: 0.6,
      onDetonate
    });
  }

  spawnExplosionShockwave(center, radius = 6.2, colorHex = 0xf97316) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 18),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72
      })
    );
    sphere.position.copy(center);
    this.scene.add(sphere);
    this.fxList.push({ type: 'shockwave', mesh: sphere, radius, t: 0, dur: 0.4 });
    this.spawnShatterFX(center.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xfacc15, 20);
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

    // Smooth Weather & Fog Transition
    const wLerp = 1 - Math.exp(-1.8 * dt);
    this.scene.background.lerp(new THREE.Color(this.targetWeather.sky), wLerp);
    this.scene.fog.color.lerp(new THREE.Color(this.targetWeather.fog), wLerp);
    this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, this.targetWeather.fogDensity, wLerp);
    this.keyLight.color.lerp(new THREE.Color(this.targetWeather.keyColor), wLerp);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, this.targetWeather.keyIntensity, wLerp);
    this.hemiLight.color.lerp(new THREE.Color(this.targetWeather.hemiSky), wLerp);
    this.hemiLight.groundColor.lerp(new THREE.Color(this.targetWeather.hemiGround), wLerp);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, this.targetWeather.hemiIntensity, wLerp);
    this.moonMesh.material.color.lerp(new THREE.Color(this.targetWeather.moonColor), wLerp);
    const ms = THREE.MathUtils.lerp(this.moonMesh.scale.x, this.targetWeather.moonScale, wLerp);
    this.moonMesh.scale.setScalar(ms);

    // Drifting Ground Fog & Fireflies
    this.mistSprites.forEach((m) => {
      m.sprite.position.x = m.baseX + Math.sin(this.clockTime * m.speed * 0.35 + m.phase) * 3.5;
    });
    if (this.fireflies) {
      const posAttr = this.fireflies.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let py = posAttr.getY(i) + dt * 0.28;
        if (py > 5.8) py = 0.4;
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;
    }

    // Blinking Landmine LEDs & Crackling Electric Fence Beams
    this.mineMeshes.forEach((grp) => {
      if (grp.userData.beacon) {
        const blink = Math.sin(this.clockTime * 9) > 0;
        grp.userData.beacon.scale.setScalar(blink ? 1.25 : 0.75);
      }
    });
    this.fenceArcs.forEach((line, idx) => {
      line.material.opacity = 0.45 + Math.abs(Math.sin(this.clockTime * 18 + idx)) * 0.55;
    });

    // Smooth FPS Camera Rotation & Zoom
    const smooth = 1 - Math.exp(-20 * dt);
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, smooth);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, smooth);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.targetFov, 1 - Math.exp(-15 * dt));
      this.camera.updateProjectionMatrix();
    }

    if (this.shake > 0.001) {
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * this.shake,
        this.baseCamPos.y + (Math.random() - 0.5) * this.shake,
        this.baseCamPos.z
      );
      this.shake = Math.max(0, this.shake - dt * 0.8);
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

    const swayX = Math.sin(this.clockTime * 1.9) * (this.isAds ? 0.0012 : 0.0055);
    const swayY = Math.cos(this.clockTime * 3.8) * (this.isAds ? 0.0012 : 0.0045);
    const targetGunX = this.isAds ? 0.0 : 0.26;
    const targetGunY = (this.isAds ? -0.165 : -0.225) + reloadDropY + swayY;
    const targetGunZ = (this.isAds ? -0.35 : -0.45) + this.recoilZ;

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
      f.light.intensity = 9.0 + flick * 3.2;
      f.flame.scale.set(1 + flick * 0.2, 1 + flick * 0.35, 1 + flick * 0.2);
    });
    this.campMixers.forEach((m) => m.update(dt));

    // Update Zombies, Hit Flash Decay, Bounty Rings & Overhead Word Tags
    this.zombies.forEach((rec) => {
      rec.mixer.update(dt);

      if (rec.hitFlashTimer > 0) {
        rec.hitFlashTimer -= dt;
        if (rec.hitFlashTimer <= 0) {
          rec.meshes.forEach((m) => {
            if (m.material && m.material.emissive) {
              m.material.emissiveIntensity = 0;
            }
          });
        }
      }

      const zPos = rec.container.position;
      const dist = this.camera.position.distanceTo(zPos);
      rec.tagRig.lookAt(this.camera.position);
      const distScale = THREE.MathUtils.clamp(0.85 + (dist - 7) * 0.032, 0.82, 1.55);
      rec.tagRig.scale.setScalar(distScale);

      if (rec.bountyRing.visible) {
        rec.bountyRing.rotation.z += dt * 1.8;
        const pulse = 1 + Math.sin(this.clockTime * 7) * 0.1;
        rec.bountyRing.scale.setScalar(pulse);
      }
      if (rec.bossBoulder) {
        rec.bossBoulder.rotation.y += dt * 2.6;
        rec.bossBoulder.position.y = rec.charHeight + 0.45 + Math.sin(this.clockTime * 7) * 0.1;
      }
    });

    // Crosshair Hover Check
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const centerHits = this.raycaster.intersectObjects(this.shootables, false);
    this.hoveredMesh = centerHits.length > 0 ? centerHits[0].object : null;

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
        fx.mesh.position.y += Math.sin(p * Math.PI) * 3.2;
        fx.mesh.rotation.x += dt * 10;
        fx.mesh.rotation.z += dt * 7;
        if (p >= 1) {
          this.scene.remove(fx.mesh);
          this.spawnExplosionShockwave(fx.end, 6.5, 0x38bdf8);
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
          this.spawnExplosionShockwave(fx.end, 3.4, 0xf43f5e);
          if (fx.onImpact) fx.onImpact();
          this.fxList.splice(i, 1);
        }
      } else if (fx.type === 'shockwave') {
        fx.t += dt;
        const p = Math.min(1, fx.t / fx.dur);
        const s = 0.5 + p * fx.radius;
        fx.mesh.scale.setScalar(s);
        fx.mesh.material.opacity = 0.65 * (1 - p);
        if (p >= 1) {
          this.scene.remove(fx.mesh);
          fx.mesh.geometry.dispose();
          fx.mesh.material.dispose();
          this.fxList.splice(i, 1);
        }
      }
    }

    // Render with Post-Processing HDR Bloom Composer!
    this.composer.render();
  }
}
