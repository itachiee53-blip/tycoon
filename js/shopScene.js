import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class ShopShowcase3D {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.texLoader = new THREE.TextureLoader();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.Fog(0x0f172a, 8, 22);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    this.camera.position.set(0.25, 1.85, 5.1);
    this.camera.lookAt(0, 1.15, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.active = false;
    this.turntableGroup = new THREE.Group();
    this.scene.add(this.turntableGroup);

    this.playerRoot = null;
    this.handSocket = null;
    this.currentGunNode = null;
    this.mixer = null;
    this.actions = {};
    this.currentAction = null;
    this.basePoseName = 'holding-right';
    this.muzzleFlash = null;
    this.flashTimer = 0;

    this.skinCache = new Map();
    this.weaponCache = new Map();
    this._desired = { skinFile: null, armorPrefix: null, weapon: null };

    // Drag rotation state
    this.rotY = -0.35; // Slight crisp 3/4 showcase angle toward right gun arm
    this._dragging = false;
    this._lastX = 0;

    this._setupLights();
    this._buildPedestal();
    this._bindDrag();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xcbe6ff, 0x1e293b, 1.25);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e0, 2.35);
    key.position.set(3.8, 5.5, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    const d = 2.6;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    // Cool cyan rim light from behind left for strong silhouette pop
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rim.position.set(-4.2, 3.2, -3.5);
    this.scene.add(rim);

    const warmFill = new THREE.PointLight(0xfbbf24, 1.1, 8);
    warmFill.position.set(-2.0, 1.5, 2.6);
    this.scene.add(warmFill);

    this.muzzleFlash = new THREE.PointLight(0xffb703, 0, 4.5);
    this.muzzleFlash.position.set(0.3, 1.35, 1.2);
    this.turntableGroup.add(this.muzzleFlash);
  }

  _buildPedestal() {
    // Subtle dark floor fading into fog
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 32),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.92 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.14;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Tactical octagonal metallic pedestal
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.4
    });

    const baseDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.34, 0.14, 12), baseMat);
    baseDisk.position.y = -0.07;
    baseDisk.receiveShadow = true;
    this.turntableGroup.add(baseDisk);

    const neonRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.028, 8, 24), trimMat);
    neonRing.rotation.x = Math.PI / 2;
    neonRing.position.y = 0.0;
    this.turntableGroup.add(neonRing);
  }

  _bindDrag() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => {
      this._dragging = true;
      this._lastX = e.clientX;
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this._dragging) return;
      const dx = e.clientX - this._lastX;
      this._lastX = e.clientX;
      this.rotY += dx * 0.013;
    });
    const endDrag = () => { this._dragging = false; };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  async init(initialLoadout) {
    if (initialLoadout) {
      this._desired = { ...initialLoadout };
    }
    if (this.playerRoot) {
      await this.syncLoadout(this._desired);
      return;
    }

    const gltf = await this.loader.loadAsync('assets/models/characters/player_modular.glb');
    this.playerRoot = gltf.scene;
    this.playerRoot.scale.setScalar(0.84);
    this.playerRoot.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
        if (c.material) {
          c.material.roughness = Math.max(0.55, c.material.roughness || 0.8);
          if (c.material.map) {
            c.material.map.magFilter = THREE.NearestFilter;
            c.material.map.minFilter = THREE.NearestFilter;
            c.material.map.needsUpdate = true;
          }
        }
      }
      if (c.name === 'Socket_Hand_R') {
        this.handSocket = c;
      }
    });

    // Ground player cleanly on pedestal y = 0
    this.turntableGroup.add(this.playerRoot);
    this.playerRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.playerRoot);
    this.playerRoot.position.y = -box.min.y;

    this.mixer = new THREE.AnimationMixer(this.playerRoot);
    (gltf.animations || []).forEach((clip) => {
      this.actions[clip.name] = this.mixer.clipAction(clip);
    });

    this.playPose(this.basePoseName, 0.05);
    await this.syncLoadout(this._desired);
  }

  playPose(name, fadeSec = 0.16, loopOnce = false) {
    if (!this.mixer) return;
    const next = this.actions[name] || this.actions['idle'];
    if (!next) return;
    if (this.currentAction === next && !loopOnce) return;

    next.reset();
    next.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    next.clampWhenFinished = loopOnce;
    if (this.currentAction && this.currentAction !== next) {
      this.currentAction.fadeOut(fadeSec);
    }
    next.fadeIn(fadeSec).play();
    this.currentAction = next;

    if (loopOnce) {
      const onFinish = (ev) => {
        if (ev.action === next) {
          this.mixer.removeEventListener('finished', onFinish);
          this.playPose(this.basePoseName, 0.14, false);
        }
      };
      this.mixer.addEventListener('finished', onFinish);
    }
  }

  async syncLoadout({ skinFile, armorPrefix, weapon }) {
    this._desired = { skinFile, armorPrefix, weapon };
    if (!this.playerRoot) return;
    await Promise.all([
      skinFile ? this.applySkin(skinFile) : Promise.resolve(),
      this.applyArmor(armorPrefix),
      weapon ? this.applyWeapon(weapon) : Promise.resolve(),
    ]);
  }

  async applySkin(skinFile) {
    if (!this.playerRoot || !skinFile) return;
    let tex = this.skinCache.get(skinFile);
    if (!tex) {
      tex = await this.texLoader.loadAsync(skinFile);
      tex.flipY = false; // Required for glTF UVs!
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      this.skinCache.set(skinFile, tex);
    }
    const bodyNodes = new Set(['head', 'torso', 'arm-left', 'arm-right', 'leg-left', 'leg-right']);
    this.playerRoot.traverse((c) => {
      if (c.isMesh && bodyNodes.has(c.name) && c.material) {
        c.material.map = tex;
        c.material.needsUpdate = true;
      }
    });
  }

  applyArmor(armorPrefix) {
    if (!this.playerRoot) return;
    this.playerRoot.traverse((c) => {
      if (c.name.startsWith('Armor_')) {
        c.visible = Boolean(armorPrefix && c.name.startsWith(armorPrefix));
      }
    });
  }

  async applyWeapon(weaponObj) {
    if (!this.handSocket || !weaponObj) return;
    let gltf = this.weaponCache.get(weaponObj.glb);
    if (!gltf) {
      gltf = await this.loader.loadAsync(weaponObj.glb);
      gltf.scene.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
      this.weaponCache.set(weaponObj.glb, gltf);
    }

    if (this.currentGunNode) {
      this.handSocket.remove(this.currentGunNode);
      this.currentGunNode = null;
    }

    const gunClone = gltf.scene.clone(true);
    this.handSocket.add(gunClone);
    this.currentGunNode = gunClone;

    this.basePoseName = weaponObj.pose || 'holding-right';
    this.playPose(this.basePoseName, 0.14, false);
  }

  triggerTestFire(weaponObj) {
    if (!this.playerRoot) return;
    const shootClip = weaponObj?.shootPose || 'holding-right-shoot';
    this.playPose(shootClip, 0.04, true);
    this.flashTimer = 0.09;
    this.muzzleFlash.intensity = 6.5;
  }

  setActive(isActive) {
    this.active = isActive;
    if (isActive) {
      this.resize();
    }
  }

  resize() {
    if (!this.container) return;
    const w = Math.max(120, this.container.clientWidth);
    const h = Math.max(120, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  update(dt) {
    if (!this.active) return;
    if (this.mixer) this.mixer.update(dt);

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer <= 0) this.muzzleFlash.intensity = 0;
    }

    this.turntableGroup.rotation.y = this.rotY;
    this.renderer.render(this.scene, this.camera);
  }
}
