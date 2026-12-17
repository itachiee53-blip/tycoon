import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const DIORAMA_ASSETS = [
  // Authentic Unmodified Kenney Blocky Characters 2.0 (Survivors + Green Zombies ONLY)
  'assets/models/characters/character-j.glb', // Police Officer
  'assets/models/characters/character-b.glb', // Hoodie Survivor
  'assets/models/characters/character-r.glb', // Ninja Defender
  'assets/models/characters/character-l.glb', // Green Zombie (Suit)
  'assets/models/characters/character-o.glb', // Green Zombie (Shirt)
  // Modular Blender Armor & Weapons attached cleanly to defenders
  'assets/models/armor/armor_tactical.glb',
  'assets/models/armor/armor_scout.glb',
  'assets/models/weapons/gun_pistol.glb',
  'assets/models/weapons/gun_rifle.glb',
  'assets/models/weapons/gun_smg.glb',
  // Custom Blender Vehicles, Ruined Buildings, Sandbags & Street Trees
  'assets/models/custom/police_car.glb',
  'assets/models/custom/city_bus.glb',
  'assets/models/custom/ruined_building_hero.glb',
  'assets/models/custom/building_brick_orange.glb',
  'assets/models/custom/building_brick_beige.glb',
  'assets/models/custom/building_tall_grey.glb',
  'assets/models/custom/sandbag_wall.glb',
  'assets/models/custom/street_tree.glb',
  // Supporting Kenney Props (Streetlamps, Wooden Crates, Grass)
  'assets/models/roads/light-curved.glb',
  'assets/models/survival/box-large.glb',
  'assets/models/survival/grass-large.glb'
];

export class TitleCityDiorama {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.cache = new Map();

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x9ad1f5, 36, 115);

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.2,
      200
    );
    // Elevated diagonal 3/4 street angle matching reference composition & user request
    this.camPos = new THREE.Vector3(-3.35, 4.45, 9.65);
    this.lookTarget = new THREE.Vector3(0.95, 1.45, -8.5);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookTarget);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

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
    grad.addColorStop(0.0, '#2a77cc');
    grad.addColorStop(0.45, '#68b4ed');
    grad.addColorStop(0.76, '#b8e2ff');
    grad.addColorStop(1.0, '#e8f6ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(140, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Warm sunlight from upper right casting rich diagonal shadows across the street
    const hemi = new THREE.HemisphereLight(0xd9effe, 0x736c5e, 1.05);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.35);
    this.sunLight.position.set(18, 26, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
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
      { x: -1, y: 14.5, z: -42, s: 1.9 },
      { x: 11, y: 16.5, z: -50, s: 2.5 },
      { x: -14, y: 15.5, z: -56, s: 2.2 },
      { x: 22, y: 14.0, z: -44, s: 1.8 }
    ];

    specs.forEach((sp, idx) => {
      const grp = new THREE.Group();
      [
        [0, 0, 0, 1.35],
        [-1.35, -0.2, 0.2, 0.95],
        [1.45, -0.25, -0.1, 1.0],
        [0.35, 0.55, 0.1, 0.85]
      ].forEach(([ox, oy, oz, ps]) => {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(ps * 1.4, ps * 0.76, ps);
        grp.add(puff);
      });
      grp.position.set(sp.x, sp.y, sp.z);
      grp.scale.setScalar(sp.s);
      this.scene.add(grp);
      this.clouds.push({ grp, speed: 0.22 + (idx % 3) * 0.09 });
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
          console.warn('Could not load model:', url, err);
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

  _spawnCharacter(url, x, z, scale, rotY, clipName, timeOffset = 0, freezeHeadWobble = false) {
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
    let clip = clips.find((c) => c.name === clipName) || clips[0];
    if (clip) {
      if (freezeHeadWobble) {
        clip = clip.clone();
        clip.tracks = clip.tracks.filter(
          (t) => !t.name.startsWith('head.') && !t.name.startsWith('torso.')
        );
      }
      const action = mixer.clipAction(clip);
      action.time = timeOffset;
      action.play();
    }
    this.mixers.push(mixer);
    return root;
  }

  _equipDefenderGear(charRoot, armorUrl, weaponUrl) {
    if (!charRoot) return;
    if (armorUrl && this.cache.has(armorUrl)) {
      const armorClone = this.cache.get(armorUrl).scene.clone(true);
      const mounts = [];
      armorClone.traverse((c) => {
        if (c.name && c.name.startsWith('Mount_')) mounts.push(c);
      });
      mounts.forEach((m) => {
        const bone = charRoot.getObjectByName(m.name.replace('Mount_', ''));
        if (bone) {
          bone.add(m);
          m.position.set(0, 0, 0);
          m.rotation.set(0, 0, 0);
        }
      });
    }
    if (weaponUrl && this.cache.has(weaponUrl)) {
      const armR = charRoot.getObjectByName('arm-right');
      if (armR) {
        const gunClone = this.cache.get(weaponUrl).scene.clone(true);
        gunClone.position.set(-0.20, -0.92, 0.16);
        gunClone.rotation.set(Math.PI * 0.5, 0, 0);
        armR.add(gunClone);
      }
    }
  }

  _buildCrackedStreet() {
    // Detailed Stylized Cracked Asphalt + White Center Dashes + Tan Dirt Patches
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#555d66';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle weathered asphalt mottling
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(98,107,118,0.22)' : 'rgba(58,64,72,0.24)';
      ctx.fillRect(Math.random() * 512, Math.random() * 1024, 18 + Math.random() * 26, 10 + Math.random() * 16);
    }

    // Golden broken asphalt dirt holes along edges
    const dirtPatches = [
      [390, 820, 68, 42],
      [85, 620, 54, 34],
      [410, 420, 56, 30],
      [130, 220, 62, 36]
    ];
    dirtPatches.forEach(([px, py, rw, rh]) => {
      ctx.fillStyle = '#bda074';
      ctx.beginPath();
      ctx.moveTo(px - rw, py);
      ctx.lineTo(px - rw * 0.4, py - rh);
      ctx.lineTo(px + rw * 0.8, py - rh * 0.6);
      ctx.lineTo(px + rw, py + rh * 0.4);
      ctx.lineTo(px + rw * 0.2, py + rh);
      ctx.closePath();
      ctx.fill();
    });

    // Faded white dashed centerline
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    for (let y = 30; y < 1024; y += 110) {
      ctx.fillRect(247, y, 18, 56);
    }

    // Jagged dark cracks across the asphalt
    ctx.strokeStyle = 'rgba(32, 36, 42, 0.78)';
    ctx.lineWidth = 3.5;
    for (let k = 0; k < 14; k++) {
      let cx = 60 + Math.random() * 390;
      let cy = Math.random() * 980;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 65;
        cy += (Math.random() - 0.3) * 48;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    const roadTex = new THREE.CanvasTexture(c);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 3);
    roadTex.colorSpace = THREE.SRGBColorSpace;

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 86),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 })
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -24);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Raised Stone Sidewalks on Left & Right
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xa1a7ae, roughness: 0.88 });
    [-7.6, 7.6].forEach((sx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 96), curbMat);
      walk.position.set(sx, 0.06, -24);
      walk.receiveShadow = true;
      this.scene.add(walk);
    });
  }

  _assembleCityScene() {
    this._buildCrackedStreet();

    // 1. Buildings Framing Both Sides + Ruined Building Behind Police Car + Skyline
    this._placeGrounded('assets/models/custom/building_brick_beige.glb', -8.6, 4.0, 1.15, Math.PI, 0.14);
    this._placeGrounded('assets/models/custom/ruined_building_hero.glb', -7.2, -5.2, 1.12, -0.35, 0.14);
    this._placeGrounded('assets/models/custom/building_brick_orange.glb', -8.5, -16.5, 1.08, Math.PI / 2, 0.14);
    this._placeGrounded('assets/models/custom/building_tall_grey.glb', -9.4, -27.5, 1.15, Math.PI / 2, 0.14);

    // Right side storefront with red-white striped awning + ruined & brick buildings
    this._placeGrounded('assets/models/custom/building_brick_beige.glb', 8.5, 1.5, 1.12, 0, 0.14);
    this._placeGrounded('assets/models/custom/ruined_building_hero.glb', 8.8, -10.5, 1.08, Math.PI * 0.72, 0.14);
    this._placeGrounded('assets/models/custom/building_brick_orange.glb', 8.8, -21.5, 1.1, -Math.PI / 2, 0.14);

    // Tall skyline buildings in the distance
    this._placeGrounded('assets/models/custom/building_tall_grey.glb', 1.8, -32.0, 1.18, 0, 0);
    this._placeGrounded('assets/models/custom/building_tall_grey.glb', -5.5, -42.0, 1.25, 0.15, 0);
    this._placeGrounded('assets/models/custom/building_tall_grey.glb', 7.5, -44.0, 1.22, -0.1, 0);

    // Streetlamps, Round Trees, Wooden Crates & Grass on Sidewalks
    for (let z = 3.5; z >= -34; z -= 10.5) {
      this._placeGrounded('assets/models/roads/light-curved.glb', -5.2, z, 7.2, Math.PI / 2, 0.14);
      this._placeGrounded('assets/models/roads/light-curved.glb', 5.2, z - 4, 7.2, -Math.PI / 2, 0.14);
    }

    [[-5.8, -11.5], [5.9, -4.5], [5.8, -16.0], [-5.9, -22.5]].forEach(([tx, tz], idx) => {
      this._placeGrounded('assets/models/custom/street_tree.glb', tx, tz, 1.05 + (idx % 2) * 0.12, idx * 0.9, 0.14);
    });

    // Foreground Right Wooden Crates & Grass Tufts (matching reference image!)
    this._placeGrounded('assets/models/survival/box-large.glb', 5.7, 3.3, 3.5, 0.15, 0.14);
    this._placeGrounded('assets/models/survival/box-large.glb', 5.6, 1.8, 3.3, -0.12, 0.14);
    this._placeGrounded('assets/models/survival/grass-large.glb', 4.7, 4.4, 2.2, 0.3, 0.08);
    this._placeGrounded('assets/models/survival/grass-large.glb', -4.8, 0.8, 2.0, 1.1, 0.08);

    // 2. Vehicles: Police Car behind Defenders, City Bus behind Zombies
    this._placeGrounded('assets/models/custom/police_car.glb', -2.35, 1.75, 1.05, -0.58, 0.0);
    this._placeGrounded('assets/models/custom/city_bus.glb', 1.85, -13.5, 1.02, 1.32, 0.0);

    // 3. Layered Sandbag Barricade in Foreground Center
    this._placeGrounded('assets/models/custom/sandbag_wall.glb', 0.95, 0.35, 1.12, -0.32, 0.0);

    // 4. Armed Kenney Blocky Survivors Behind Police Car & Sandbag Barricade
    const d1 = this._spawnCharacter('assets/models/characters/character-j.glb', -0.95, 2.55, 0.72, Math.PI - 0.35, 'holding-right', 0.0);
    this._equipDefenderGear(d1, 'assets/models/armor/armor_tactical.glb', 'assets/models/weapons/gun_pistol.glb');

    const d2 = this._spawnCharacter('assets/models/characters/character-b.glb',  0.28, 2.15, 0.72, Math.PI - 0.42, 'holding-both',  0.35);
    this._equipDefenderGear(d2, 'assets/models/armor/armor_scout.glb', 'assets/models/weapons/gun_rifle.glb');

    const d3 = this._spawnCharacter('assets/models/characters/character-r.glb', -1.85,-0.55, 0.70, Math.PI - 0.38, 'holding-right', 0.70);
    this._equipDefenderGear(d3, null, 'assets/models/weapons/gun_smg.glb');

    // 5. ONLY Green Blocky Zombies (character-l & character-o) Shambling Forward!
    const zombieSpawns = [
      { url: 'assets/models/characters/character-l.glb', x:  1.95, z: -2.6,  s: 0.72, speed: 0.45, minZ: -9.8,  maxZ: -1.8, off: 0.0 },
      { url: 'assets/models/characters/character-o.glb', x:  3.15, z: -3.9,  s: 0.71, speed: 0.42, minZ: -10.8, maxZ: -2.4, off: 0.45 },
      { url: 'assets/models/characters/character-l.glb', x:  1.15, z: -4.8,  s: 0.73, speed: 0.48, minZ: -11.5, maxZ: -2.8, off: 0.9 },
      { url: 'assets/models/characters/character-o.glb', x:  2.65, z: -6.2,  s: 0.71, speed: 0.44, minZ: -12.4, maxZ: -3.6, off: 1.3 },
      { url: 'assets/models/characters/character-l.glb', x:  0.45, z: -7.1,  s: 0.70, speed: 0.46, minZ: -12.8, maxZ: -4.2, off: 0.6 },
      { url: 'assets/models/characters/character-o.glb', x:  3.65, z: -8.3,  s: 0.72, speed: 0.43, minZ: -13.5, maxZ: -5.0, off: 1.6 },
      { url: 'assets/models/characters/character-l.glb', x:  1.75, z: -9.4,  s: 0.72, speed: 0.47, minZ: -14.2, maxZ: -5.8, off: 0.2 },
      { url: 'assets/models/characters/character-o.glb', x: -0.35, z: -10.5, s: 0.70, speed: 0.45, minZ: -15.0, maxZ: -6.4, off: 1.1 }
    ];
    zombieSpawns.forEach((zs) => {
      const root = this._spawnCharacter(
        zs.url,
        zs.x,
        zs.z,
        zs.s,
        -0.28, // Facing +Z toward defenders & barricade!
        'walk',
        zs.off,
        true // Disable head & torso wobble tracks cleanly!
      );
      if (root) {
        const head = root.getObjectByName('head');
        const torso = root.getObjectByName('torso');
        const armL = root.getObjectByName('arm-left');
        const armR = root.getObjectByName('arm-right');
        this.zombies.push({ root, head, torso, armL, armR, ...zs });
      }
    });
  }

  update(dt) {
    this.mixers.forEach((m) => m.update(dt));
    const tNow = performance.now() * 0.0025;

    this.zombies.forEach((z, idx) => {
      z.root.position.z += z.speed * dt;
      if (z.root.position.z > z.maxZ) {
        z.root.position.z = z.minZ;
      }
      if (z.head) z.head.rotation.set(0, 0, 0);
      if (z.torso) z.torso.rotation.set(0, 0, 0);
      if (z.armL) z.armL.rotation.set(-1.28 + Math.sin(tNow + idx) * 0.12, 0, 0);
      if (z.armR) z.armR.rotation.set(-1.28 + Math.cos(tNow + idx) * 0.12, 0, 0);
    });

    this.clouds.forEach((c) => {
      c.grp.position.x += c.speed * dt;
      if (c.grp.position.x > 34) c.grp.position.x = -34;
    });

    // Camera stays strictly locked at the elevated diagonal angle
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookTarget);

    this.renderer.render(this.scene, this.camera);
  }
}
