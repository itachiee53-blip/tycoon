import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const DIORAMA_ASSETS = [
  // Authentic Unmodified Kenney Blocky Characters 2.0 (Survivors + Green Zombies ONLY)
  'assets/models/characters/character-j.glb', // Police Officer Defender
  'assets/models/characters/character-b.glb', // Hoodie Survivor Defender
  'assets/models/characters/character-r.glb', // Ninja Defender
  'assets/models/characters/character-l.glb', // Green Zombie (Torn Dark Suit)
  'assets/models/characters/character-o.glb', // Green Zombie (Torn Shirt)
  // Modular Blender Armor & Weapons attached cleanly to defenders
  'assets/models/armor/armor_tactical.glb',
  'assets/models/armor/armor_scout.glb',
  'assets/models/weapons/gun_pistol.glb',
  'assets/models/weapons/gun_rifle.glb',
  'assets/models/weapons/gun_smg.glb',
];

export class TitleCityDiorama {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.cache = new Map();

    this.scene = new THREE.Scene();

    // Perspective matched cleanly to assets/bg/title_bg.jpg street vanishing point
    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.2,
      120
    );
    this.camPos = new THREE.Vector3(-0.25, 2.55, 9.15);
    this.lookTarget = new THREE.Vector3(0.25, 1.38, -14.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookTarget);

    // Transparent WebGL canvas so assets/bg/title_bg.jpg renders behind seamlessly!
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.mixers = [];
    this.zombies = [];

    this._setupLighting();
    this._setupStreetShadowPlane();
    window.addEventListener('resize', () => this._onResize());
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setShadowQuality(enabled) {
    this.renderer.shadowMap.enabled = enabled;
    if (this.sun) this.sun.castShadow = enabled;
  }

  _setupLighting() {
    // Golden late-afternoon atmosphere matching title_bg.jpg
    const hemi = new THREE.HemisphereLight(0xffe7c2, 0x4b4238, 1.35);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight(0xffe0b2, 2.35);
    this.sun.position.set(16, 22, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 65;
    const d = 16;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun);

    const fill = new THREE.DirectionalLight(0xdbeafe, 0.55);
    fill.position.set(-14, 10, 8);
    this.scene.add(fill);
  }

  _setupStreetShadowPlane() {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 48),
      new THREE.ShadowMaterial({ opacity: 0.42 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0, -8);
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);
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

    this._spawnCastOnStreet();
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
        // Clone & remove head/torso sway tracks so zombies NEVER wobble/shake their heads!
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

  _spawnCastOnStreet() {
    // 1. Armed Defenders positioned behind the foreground sandbags & police car of title_bg.jpg
    const d1 = this._spawnCharacter('assets/models/characters/character-j.glb', -1.25, 2.85, 0.66, Math.PI - 0.30, 'holding-right', 0.0);
    this._equipDefenderGear(d1, 'assets/models/armor/armor_tactical.glb', 'assets/models/weapons/gun_pistol.glb');

    const d2 = this._spawnCharacter('assets/models/characters/character-b.glb',  0.65, 2.55, 0.66, Math.PI + 0.18, 'holding-both',  0.35);
    this._equipDefenderGear(d2, 'assets/models/armor/armor_scout.glb', 'assets/models/weapons/gun_rifle.glb');

    const d3 = this._spawnCharacter('assets/models/characters/character-r.glb', -2.10, 0.55, 0.64, Math.PI - 0.28, 'holding-right', 0.70);
    this._equipDefenderGear(d3, null, 'assets/models/weapons/gun_smg.glb');

    // 2. ONLY Green Blocky Zombies (character-l & character-o) marching steady down the center asphalt
    const zombieSpawns = [
      { url: 'assets/models/characters/character-l.glb', x: -0.65, z: -2.6,  s: 0.65, speed: 0.44, minZ: -11.0, maxZ: -1.4, off: 0.0 },
      { url: 'assets/models/characters/character-o.glb', x:  0.85, z: -3.8,  s: 0.64, speed: 0.41, minZ: -11.8, maxZ: -1.8, off: 0.45 },
      { url: 'assets/models/characters/character-l.glb', x: -0.05, z: -5.1,  s: 0.66, speed: 0.46, minZ: -12.4, maxZ: -2.2, off: 0.9 },
      { url: 'assets/models/characters/character-o.glb', x:  1.25, z: -6.4,  s: 0.64, speed: 0.42, minZ: -13.0, maxZ: -3.0, off: 1.3 },
      { url: 'assets/models/characters/character-l.glb', x: -1.05, z: -7.6,  s: 0.65, speed: 0.45, minZ: -13.5, maxZ: -3.8, off: 0.6 },
      { url: 'assets/models/characters/character-o.glb', x:  0.40, z: -8.9,  s: 0.64, speed: 0.43, minZ: -14.2, maxZ: -4.6, off: 1.6 },
    ];
    zombieSpawns.forEach((zs) => {
      const root = this._spawnCharacter(
        zs.url,
        zs.x,
        zs.z,
        zs.s,
        -0.12,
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
    const tNow = performance.now() * 0.0022;

    this.zombies.forEach((z, idx) => {
      z.root.position.z += z.speed * dt;
      if (z.root.position.z > z.maxZ) {
        z.root.position.z = z.minZ;
      }
      // Keep zombie head & torso steady upright (never wobbling side-to-side!)
      if (z.head) z.head.rotation.set(0, 0, 0);
      if (z.torso) z.torso.rotation.set(0, 0, 0);
      // Classic zombie forward-reaching arms
      if (z.armL) z.armL.rotation.set(-1.32 + Math.sin(tNow + idx) * 0.08, 0, 0);
      if (z.armR) z.armR.rotation.set(-1.32 + Math.cos(tNow + idx) * 0.08, 0, 0);
    });

    // Camera stays strictly locked
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookTarget);

    this.renderer.render(this.scene, this.camera);
  }
}
