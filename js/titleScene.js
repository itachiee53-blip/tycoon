import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const DIORAMA_ASSETS = [
  'assets/models/chars/character-zombie.glb',
  'assets/models/chars/character-soldier.glb',
  'assets/models/chars/character-raider.glb',
  'assets/models/chars/character-worker.glb',
  'assets/models/guns/blaster-b.glb',
  'assets/models/guns/blaster-d.glb',
  'assets/models/guns/crate-wide.glb',
  'assets/models/guns/crate-medium.glb',
  'assets/models/city/building-a.glb',
  'assets/models/city/building-b.glb',
  'assets/models/city/building-e.glb',
  'assets/models/city/building-h.glb',
  'assets/models/city/building-k.glb',
  'assets/models/city/building-skyscraper-a.glb',
  'assets/models/city/building-skyscraper-c.glb',
  'assets/models/city/detail-awning-wide.glb',
  'assets/models/roads/road-straight.glb',
  'assets/models/roads/road-intersection-line.glb',
  'assets/models/roads/light-curved.glb',
  'assets/models/roads/construction-barrier.glb',
  'assets/models/roads/construction-cone.glb',
  'assets/models/cars/police.glb',
  'assets/models/cars/delivery.glb',
  'assets/models/cars/van.glb',
  'assets/models/cars/taxi.glb',
  'assets/models/cars/sedan.glb',
  'assets/models/survival/fence-fortified.glb',
  'assets/models/survival/box-large.glb',
  'assets/models/survival/tree.glb',
  'assets/models/survival/tree-tall.glb',
  'assets/models/survival/grass-large.glb'
];

export class TitleCityDiorama {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.cache = new Map();

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x9bd2f5, 32, 105);

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.2,
      190
    );
    // Elevated diagonal 3/4 street angle so defenders, police car, barricades, and zombie horde are all clearly visible!
    this.camPos = new THREE.Vector3(-4.1, 5.45, 10.6);
    this.lookTarget = new THREE.Vector3(1.5, 1.05, -7.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookTarget);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.mixers = [];
    this.zombies = [];
    this.clouds = [];

    this._buildDaylightSkyAndSun();
    this._buildClouds();

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.fov = this.camera.aspect < 1.1 ? 54 : 46;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setShadowQuality(high) {
    this.renderer.shadowMap.enabled = high;
    this.sunLight.castShadow = high;
  }

  _buildDaylightSkyAndSun() {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#2e7dd1');
    grad.addColorStop(0.45, '#6cb8f0');
    grad.addColorStop(0.75, '#bce4ff');
    grad.addColorStop(1.0, '#e5f5ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(130, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x6b6d68, 1.18);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);
  }

  _buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true
    });
    const puffGeo = new THREE.DodecahedronGeometry(1, 0);

    const specs = [
      { x: -10, y: 15, z: -48, s: 2.2 },
      { x: 6, y: 17, z: -56, s: 2.8 },
      { x: 20, y: 14, z: -42, s: 2.0 },
      { x: -2, y: 13.5, z: -34, s: 1.6 },
      { x: 13, y: 18, z: -64, s: 2.6 }
    ];

    specs.forEach((sp, idx) => {
      const grp = new THREE.Group();
      [
        [0, 0, 0, 1.3],
        [-1.3, -0.2, 0.2, 0.95],
        [1.4, -0.25, -0.1, 1.0],
        [0.4, 0.55, 0.1, 0.85]
      ].forEach(([ox, oy, oz, ps]) => {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(ps * 1.4, ps * 0.78, ps);
        grp.add(puff);
      });
      grp.position.set(sp.x, sp.y, sp.z);
      grp.scale.setScalar(sp.s);
      this.scene.add(grp);
      this.clouds.push({ grp, speed: 0.25 + (idx % 3) * 0.1 });
    });
  }

  async loadAll(onProgress) {
    let count = 0;
    await Promise.all(
      DIORAMA_ASSETS.map(async (url) => {
        try {
          const gltf = await this.loader.loadAsync(url);
          gltf.scene.traverse((c) => {
            if (c.isMesh) {
              c.castShadow = true;
              c.receiveShadow = true;
              if (c.material) {
                c.material.roughness = Math.max(0.55, c.material.roughness || 0.75);
              }
            }
          });
          this.cache.set(url, gltf);
        } catch (err) {
          console.warn('Could not load Kenney model:', url, err);
        }
        count++;
        if (onProgress) onProgress(count / DIORAMA_ASSETS.length);
      })
    );

    this._assembleCityScene();
  }

  _cloneStatic(url, scale = 1, rotY = 0) {
    const gltf = this.cache.get(url);
    if (!gltf) return new THREE.Group();
    const root = gltf.scene.clone(true);
    root.scale.setScalar(scale);
    root.rotation.y = rotY;
    return root;
  }

  _placeGrounded(url, x, z, scale = 1, rotY = 0, targetGroundY = 0) {
    const obj = this._cloneStatic(url, scale, rotY);
    this.scene.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    obj.position.set(x, targetGroundY - box.min.y, z);
    return obj;
  }

  _spawnCharacter(url, x, z, scale, rotY, clipName, timeOffset = 0) {
    const gltf = this.cache.get(url);
    if (!gltf) return null;
    const root = SkeletonUtils.clone(gltf.scene);
    root.scale.setScalar(scale);
    root.rotation.y = rotY;
    this.scene.add(root);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    root.position.set(x, -box.min.y, z);

    const mixer = new THREE.AnimationMixer(root);
    const clips = gltf.animations || [];
    const clip = clips.find((c) => c.name === clipName) || clips[0];
    if (clip) {
      const action = mixer.clipAction(clip);
      action.time = timeOffset;
      action.play();
    }
    this.mixers.push(mixer);
    return root;
  }

  _assembleCityScene() {
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x525a65, roughness: 0.94 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const roadTileW = 8.4;
    for (let z = 16; z >= -56; z -= roadTileW) {
      const roadUrl =
        Math.abs(z - -17.6) < 2
          ? 'assets/models/roads/road-intersection-line.glb'
          : 'assets/models/roads/road-straight.glb';
      const tile = this._cloneStatic(roadUrl, roadTileW, Math.PI / 2);
      tile.position.set(0, 0, z);
      this.scene.add(tile);
    }

    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.9 });
    [-6.6, 6.6].forEach((sx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 96), sidewalkMat);
      walk.position.set(sx, 0.05, -20);
      walk.receiveShadow = true;
      this.scene.add(walk);
    });

    // City Buildings
    [
      ['building-k.glb', -11.2, 6.5, 5.2, Math.PI / 2],
      ['building-h.glb', -11.0, -3.5, 6.4, Math.PI / 2],
      ['building-e.glb', -11.4, -12.0, 5.6, Math.PI / 2],
      ['building-a.glb', -11.2, -21.5, 6.4, Math.PI / 2],
      ['building-b.glb', -11.2, -31.0, 6.2, Math.PI / 2],
      ['building-skyscraper-a.glb', -12.5, -42.0, 6.6, Math.PI / 2]
    ].forEach(([file, x, z, sc, ry]) => {
      this._placeGrounded(`assets/models/city/${file}`, x, z, sc, ry, 0.12);
    });

    [
      ['building-a.glb', 11.2, 5.0, 6.2, -Math.PI / 2],
      ['building-b.glb', 11.2, -4.5, 6.2, -Math.PI / 2],
      ['building-k.glb', 11.5, -14.5, 5.4, -Math.PI / 2],
      ['building-h.glb', 11.2, -24.5, 6.4, -Math.PI / 2],
      ['building-e.glb', 11.6, -34.0, 5.6, -Math.PI / 2],
      ['building-skyscraper-c.glb', 12.8, -44.5, 6.8, -Math.PI / 2]
    ].forEach(([file, x, z, sc, ry]) => {
      this._placeGrounded(`assets/models/city/${file}`, x, z, sc, ry, 0.12);
    });

    [
      ['building-skyscraper-c.glb', -8, -56, 7.2, 0],
      ['building-skyscraper-a.glb', 0, -60, 7.6, 0.1],
      ['building-skyscraper-c.glb', 8.5, -57, 7.0, -0.1]
    ].forEach(([file, x, z, sc, ry]) => {
      this._placeGrounded(`assets/models/city/${file}`, x, z, sc, ry, 0);
    });

    this._placeGrounded('assets/models/city/detail-awning-wide.glb', 8.4, 2.2, 4.4, -Math.PI / 2, 1.85);

    for (let z = 3; z >= -36; z -= 10) {
      this._placeGrounded('assets/models/roads/light-curved.glb', -4.55, z, 6.8, Math.PI / 2, 0.12);
      this._placeGrounded('assets/models/roads/light-curved.glb', 4.55, z - 4, 6.8, -Math.PI / 2, 0.12);
    }

    [[-5.3, -7], [5.4, 1.5], [5.5, -18], [-5.4, -26]].forEach(([tx, tz], idx) => {
      const url = idx % 2 === 0 ? 'assets/models/survival/tree.glb' : 'assets/models/survival/tree-tall.glb';
      this._placeGrounded(url, tx, tz, 4.2, idx * 0.9, 0.12);
    });

    this._placeGrounded('assets/models/survival/box-large.glb', 4.9, 3.8, 3.1, 0.18, 0.12);
    this._placeGrounded('assets/models/survival/box-large.glb', 5.2, 2.5, 2.8, -0.22, 0.12);
    this._placeGrounded('assets/models/guns/crate-wide.glb', 4.8, 1.1, 1.35, 0.4, 0.12);
    this._placeGrounded('assets/models/survival/grass-large.glb', 4.3, 4.4, 2.0, 0, 0.08);
    this._placeGrounded('assets/models/survival/grass-large.glb', -4.4, -1.2, 2.0, 1.2, 0.08);

    // Vehicles
    this._placeGrounded('assets/models/cars/police.glb', -2.15, 2.6, 1.35, 0.36, 0.02);
    this._placeGrounded('assets/models/cars/delivery.glb', 1.65, -16.5, 1.65, -0.22, 0.02);
    this._placeGrounded('assets/models/cars/van.glb', -2.8, -22.5, 1.35, 0.45, 0.02);
    this._placeGrounded('assets/models/cars/taxi.glb', 2.9, -28.0, 1.32, -0.18, 0.02);
    this._placeGrounded('assets/models/cars/sedan.glb', -1.8, -33.0, 1.32, 0.15, 0.02);

    // Foreground Barricade & Sandbags
    this._placeGrounded('assets/models/survival/fence-fortified.glb', 0.85, 0.4, 2.4, 0.08, 0.02);
    this._placeGrounded('assets/models/guns/crate-medium.glb', 2.05, 0.7, 1.45, -0.28, 0.02);
    this._placeGrounded('assets/models/roads/construction-barrier.glb', -0.55, 0.35, 5.4, Math.PI / 2 - 0.18, 0.02);
    this._placeGrounded('assets/models/roads/construction-cone.glb', 2.95, 1.4, 3.6, 0, 0.02);

    const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2a36b, roughness: 0.92, flatShading: true });
    const sandGeo = new THREE.DodecahedronGeometry(0.24, 0);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4 - row; col++) {
        const bag = new THREE.Mesh(sandGeo, sandMat);
        bag.scale.set(1.5, 0.62, 0.95);
        bag.position.set(0.35 + (col + row * 0.5) * 0.52, 0.14 + row * 0.2, 0.82 - col * 0.18);
        bag.rotation.y = -0.32;
        bag.castShadow = true;
        bag.receiveShadow = true;
        this.scene.add(bag);
      }
    }

    // Defenders
    [
      { url: 'assets/models/chars/character-soldier.glb', x: 0.25, z: 2.35, ry: Math.PI - 0.15, clip: 'holding-both', gun: 'blaster-d.glb' },
      { url: 'assets/models/chars/character-raider.glb', x: 1.55, z: 2.05, ry: Math.PI + 0.1, clip: 'holding-right-shoot', gun: 'blaster-b.glb' },
      { url: 'assets/models/chars/character-worker.glb', x: -1.15, z: 1.25, ry: Math.PI - 0.25, clip: 'holding-both', gun: 'blaster-b.glb' }
    ].forEach((d, idx) => {
      const char = this._spawnCharacter(d.url, d.x, d.z, 2.55, d.ry, d.clip, idx * 0.7);
      if (char) {
        const gun = this._cloneStatic(`assets/models/guns/${d.gun}`, 0.48, Math.PI);
        gun.position.set(-0.08, 0.31, 0.26);
        char.add(gun);
      }
    });

    // Zombies shambling down the middle of the road
    [
      { x: 1.15, z: -3.2, s: 2.55, speed: 0.48, minZ: -9.5, maxZ: -2.4, off: 0.0 },
      { x: 2.35, z: -4.4, s: 2.5, speed: 0.44, minZ: -11.5, maxZ: -3.0, off: 0.5 },
      { x: -0.35, z: -5.1, s: 2.6, speed: 0.52, minZ: -12.0, maxZ: -3.2, off: 1.1 },
      { x: 3.15, z: -6.4, s: 2.48, speed: 0.46, minZ: -13.5, maxZ: -4.2, off: 1.6 },
      { x: -1.65, z: -7.5, s: 2.58, speed: 0.5, minZ: -14.5, maxZ: -5.0, off: 0.8 },
      { x: 0.65, z: -9.0, s: 2.52, speed: 0.45, minZ: -15.5, maxZ: -6.0, off: 1.9 },
      { x: 2.1, z: -10.8, s: 2.56, speed: 0.49, minZ: -17.0, maxZ: -7.2, off: 0.3 },
      { x: -0.95, z: -12.2, s: 2.62, speed: 0.47, minZ: -18.5, maxZ: -8.0, off: 1.3 }
    ].forEach((zs) => {
      const root = this._spawnCharacter(
        'assets/models/chars/character-zombie.glb',
        zs.x,
        zs.z,
        zs.s,
        0.08 - zs.x * 0.04,
        'walk',
        zs.off
      );
      if (root) this.zombies.push({ root, ...zs });
    });
  }

  update(dt) {
    this.mixers.forEach((m) => m.update(dt));

    this.zombies.forEach((z) => {
      z.root.position.z += z.speed * dt;
      if (z.root.position.z > z.maxZ) {
        z.root.position.z = z.minZ;
      }
    });

    this.clouds.forEach((c) => {
      c.grp.position.x += c.speed * dt;
      if (c.grp.position.x > 34) c.grp.position.x = -34;
    });

    // Camera stays strictly locked at the elevated diagonal angle!
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookTarget);

    this.renderer.render(this.scene, this.camera);
  }
}
