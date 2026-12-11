import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  applyCharacterAppearance,
  defaultAppearance,
  GLASSES_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  MODULAR_CHAR_URL,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  randomAppearance,
  SKIN_PALETTE
} from './charAppearance.js';

export class CharacterCreator3D {
  constructor(canvasContainer) {
    this.container = canvasContainer;
    this.config = defaultAppearance();
    this.gltf = null;
    this.modelRoot = null;
    this.mixer = null;
    this.clock = new THREE.Clock();
    this.active = false;
    this.rotY = 0.25;
    this.dragging = false;
    this.lastX = 0;

    this._initStage();
    this._bindDrag();
  }

  _initStage() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf8ecdc);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    this.camera.position.set(0, 1.05, 3.15);
    this.camera.lookAt(0, 0.82, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xfffdf8, 0xd9b894, 1.35);
    const sun = new THREE.DirectionalLight(0xfff1d4, 2.0);
    sun.position.set(2.5, 4.5, 3.5);
    sun.castShadow = true;
    const rim = new THREE.DirectionalLight(0xc7e6ff, 0.65);
    rim.position.set(-3, 3, -2);
    this.scene.add(hemi, sun, rim);

    // Warm Turntable Pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.76, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0xe6c39a, roughness: 0.6 })
    );
    ped.position.y = -0.06;
    ped.receiveShadow = true;
    this.scene.add(ped);

    this.charPivot = new THREE.Group();
    this.scene.add(this.charPivot);

    new GLTFLoader().load(MODULAR_CHAR_URL, (gltf) => {
      this.gltf = gltf;
      this._rebuildPreviewModel();
    });
  }

  _rebuildPreviewModel() {
    if (!this.gltf) return;
    while (this.charPivot.children.length > 0) {
      this.charPivot.remove(this.charPivot.children[0]);
    }
    const cloned = SkeletonUtils.clone(this.gltf.scene);
    cloned.scale.setScalar(1.08);
    cloned.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    applyCharacterAppearance(cloned, this.config);
    this.charPivot.add(cloned);
    this.modelRoot = cloned;

    this.mixer = new THREE.AnimationMixer(cloned);
    const idle = (this.gltf.animations || []).find((a) => a.name === 'idle');
    if (idle) this.mixer.clipAction(idle).play();
  }

  setConfig(partial) {
    this.config = { ...this.config, ...partial };
    this._rebuildPreviewModel();
  }

  randomize() {
    this.config = randomAppearance();
    this._rebuildPreviewModel();
    return this.config;
  }

  start() {
    this.active = true;
    this.resize();
    this._loop();
  }

  stop() {
    this.active = false;
  }

  resize() {
    const w = Math.max(200, this.container.clientWidth);
    const h = Math.max(220, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _bindDrag() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
    });
    window.addEventListener('pointerup', () => (this.dragging = false));
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || !this.active) return;
      this.rotY += (e.clientX - this.lastX) * 0.012;
      this.lastX = e.clientX;
    });
    window.addEventListener('resize', () => {
      if (this.active) this.resize();
    });
  }

  _loop() {
    if (!this.active) return;
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.mixer) this.mixer.update(dt);
    if (!this.dragging) this.rotY += dt * 0.35;
    this.charPivot.rotation.y = this.rotY;
    this.renderer.render(this.scene, this.camera);
  }
}

export function renderCreatorControls(container, config, onChange) {
  const skinHtml = SKIN_PALETTE.map(
    (s) => `<button type="button" class="swatch-btn ${config.skin === s.color ? 'selected' : ''}" data-key="skin" data-val="${s.color}" style="background:${s.color};" title="${s.name}"></button>`
  ).join('');

  const hairStyleHtml = HAIR_STYLES.map(
    (h) => `<button type="button" class="pill-opt ${config.hairStyle === h.id ? 'selected' : ''}" data-key="hairStyle" data-val="${h.id}">${h.name}</button>`
  ).join('');

  const hairColorHtml = HAIR_COLORS.map(
    (c) => `<button type="button" class="swatch-btn ${config.hairColor === c.color ? 'selected' : ''}" data-key="hairColor" data-val="${c.color}" style="background:${c.color};"></button>`
  ).join('');

  const glassesHtml = GLASSES_STYLES.map(
    (g) => `<button type="button" class="pill-opt ${config.glasses === g.id ? 'selected' : ''}" data-key="glasses" data-val="${g.id}">${g.name}</button>`
  ).join('');

  const outfitStyleHtml = OUTFIT_STYLES.map(
    (o) => `<button type="button" class="pill-opt ${config.outfitStyle === o.id ? 'selected' : ''}" data-key="outfitStyle" data-val="${o.id}">${o.name}</button>`
  ).join('');

  const outfitColorHtml = OUTFIT_COLORS.map(
    (c) => `<button type="button" class="swatch-btn ${config.outfitColor === c.color ? 'selected' : ''}" data-key="outfitColor" data-val="${c.color}" data-pants="${c.pants}" style="background:${c.color};"></button>`
  ).join('');

  container.innerHTML = `
    <div class="creator-row-2">
      <div class="form-group" style="margin-bottom:6px;">
        <label>ชื่อผู้ก่อตั้ง (ตัวละครของคุณ)</label>
        <input id="cr-founder-name" class="form-input" type="text" maxlength="20" value="${config.founderName || 'บอส (Founder)'}" />
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label>ชื่อบริษัทเกม</label>
        <input id="cr-studio-name" class="form-input" type="text" maxlength="26" value="${config.studioName || 'Cozy Pixel Studio'}" />
      </div>
    </div>

    <div class="creator-section">
      <div class="creator-label">สีผิว</div>
      <div class="swatch-row">${skinHtml}</div>
    </div>

    <div class="creator-section">
      <div class="creator-label">ทรงผม & สีผม</div>
      <div class="pill-row">${hairStyleHtml}</div>
      <div class="swatch-row" style="margin-top:6px;">${hairColorHtml}</div>
    </div>

    <div class="creator-section">
      <div class="creator-label">แว่นตา</div>
      <div class="pill-row">${glassesHtml}</div>
    </div>

    <div class="creator-section">
      <div class="creator-label">ชุดทำงาน & สีชุด</div>
      <div class="pill-row">${outfitStyleHtml}</div>
      <div class="swatch-row" style="margin-top:6px;">${outfitColorHtml}</div>
    </div>
  `;

  container.querySelectorAll('[data-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      const val = btn.dataset.val;
      const update = { [key]: val };
      if (btn.dataset.pants) update.pantsColor = btn.dataset.pants;
      onChange(update);
    });
  });
}
