// Throwaway: a small studio for rendering labelled grids of posed figures.
import * as THREE from 'three';
import { PALETTE } from '@src/world/palette';
import {
  loadMary, makeSmooth, makeRigidified, makeSplit, inPlaceClip, rigidClip, handWalkDriver, HAND_WALK,
} from './mary.js';

export function makeRenderer(w, h) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(w, h);
  // Same output as the game's R3F canvas defaults: sRGB, ACES filmic, PCF shadows.
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.setScissorTest(true);
  document.body.appendChild(r.domElement);
  return r;
}

/** Game lighting from src/world/Scene.tsx, scaled down to a 3 m studio. */
export function makeStudio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.add(new THREE.HemisphereLight('#ffffff', '#cfc6b4', 1.2));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(-14, 30, 14).normalize().multiplyScalar(6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 15 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: PALETTE.snow, roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);
  return scene;
}

export async function makeVariants(which) {
  const gltf = await loadMary();
  const full = inPlaceClip(gltf.animations[0]);
  const rigid = rigidClip(gltf);
  const out = {};
  for (const name of which) {
    let v;
    if (name === 'smooth') v = { ...makeSmooth(gltf), clip: full, label: 'skinned (Meshy as-is)' };
    if (name === 'A') v = { ...makeRigidified(gltf), clip: rigid, label: 'A rigidify (100% one bone, planar regions)' };
    if (name === 'Ad') v = { ...makeRigidified(gltf, { cut: 'dominant' }), clip: rigid, label: 'A rigidify (100% dominant bone)' };
    if (name === 'B') v = { ...makeSplit(gltf), clip: rigid, label: 'B split parts' };
    if (name === 'Bsh') v = { ...makeSplit(gltf, { spheres: ['LeftArm', 'RightArm'] }), clip: rigid, label: 'B split + shoulder balls' };
    if (name === 'Bs') v = { ...makeSplit(gltf, { spheres: true }), clip: rigid, label: 'B split + ball spheres' };
    if (name === 'parts' || name === 'partsDominant') {
      // Debug: each rigid part in its own flat colour; loose accessories show which bone they ride.
      v = { ...makeSplit(gltf, { cut: name === 'parts' ? 'planar' : 'dominant' }), clip: rigid, label: 'parts' };
      let k = 0;
      v.root.traverse((o) => { if (o.name?.startsWith('part:')) o.material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((k++ * 0.618) % 1, 0.65, 0.55), roughness: 1 }); });
    }
    v.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    v.mixer = new THREE.AnimationMixer(v.root);
    v.action = v.mixer.clipAction(v.clip);
    v.action.play();
    v.hand = handWalkDriver(v.root);
    out[name] = v;
  }
  return out;
}

/** Pose: {bind:true} | {clip:t} | {hand:index}. */
export function pose(v, p) {
  v.hand.reset(); // bind (T-pose) first
  if (p.bind) { v.root.updateMatrixWorld(true); return; }
  // The mixer only writes values that changed since its last update; nudge it so the reset is overwritten.
  if (p.clip !== undefined) { v.mixer.setTime(p.clip + 0.0137); v.mixer.setTime(p.clip); }
  if (p.hand !== undefined) v.hand.apply(HAND_WALK[p.hand]);
  v.root.updateMatrixWorld(true);
}

export function boneWorld(v, name) {
  return new THREE.Vector3().setFromMatrixPosition(v.hand.bones[name].matrixWorld);
}

/**
 * Renders panels into a grid and returns a labelled 2D canvas.
 * panel: { v, p, cam: {pos, target, fov}, label }
 */
export function renderGrid(renderer, scene, panels, cols, cw, ch, title) {
  const rows = Math.ceil(panels.length / cols);
  const H = rows * ch;
  renderer.setSize(cols * cw, H);
  const all = new Set(panels.map((p) => p.v));
  for (const v of all) scene.add(v.root);
  panels.forEach((pn, i) => {
    for (const v of all) v.root.visible = v === pn.v;
    pose(pn.v, pn.p);
    const cam = new THREE.PerspectiveCamera(pn.cam.fov ?? 30, cw / ch, 0.05, 50);
    const target = typeof pn.cam.target === 'function' ? pn.cam.target(pn.v) : new THREE.Vector3(...pn.cam.target);
    cam.position.copy(target).add(new THREE.Vector3(...pn.cam.offset));
    cam.lookAt(target);
    const x = (i % cols) * cw, y = H - (Math.floor(i / cols) + 1) * ch;
    renderer.setViewport(x, y, cw, ch);
    renderer.setScissor(x, y, cw, ch);
    renderer.render(scene, cam);
  });
  for (const v of all) scene.remove(v.root);
  const out = document.createElement('canvas');
  const top = title ? 34 : 0;
  out.width = cols * cw; out.height = H + top;
  out.id = 'out';
  const g = out.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.drawImage(renderer.domElement, 0, top);
  g.font = '600 15px system-ui, sans-serif';
  if (title) { g.fillStyle = '#1d1d1f'; g.fillText(title, 10, 23); }
  panels.forEach((pn, i) => {
    if (!pn.label) return;
    const x = (i % cols) * cw, y = top + Math.floor(i / cols) * ch;
    g.font = '13px system-ui, sans-serif';
    const w = g.measureText(pn.label).width;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x + 4, y + 4, w + 10, 20);
    g.fillStyle = '#1d1d1f'; g.fillText(pn.label, x + 9, y + 19);
    g.strokeStyle = '#bbb'; g.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
  });
  renderer.domElement.style.display = 'none';
  document.body.prepend(out);
  return out;
}
