// Throwaway T-051: the real <Scene> (src/world/Scene.tsx, with Forest, Reindeer, Mary, CameraRig) mounted
// as App does, then the grey-box placeholders hidden and the five Meshy models added from outside src.
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Scene } from '@src/world/Scene';
import * as S from '@src/world/shapes';
import { HANGAR, HANGARS, treeRing } from '@src/world/layout';
import { DISTANCE, PITCH } from '@src/world/cameraState';
import { player, teleportPlayer } from '@src/world/player';
import { ASSET, loadMary, makeSplit, makeRigidified, rigidClip } from './lib/mary.js';

const q = new URLSearchParams(location.search);
const SWAP = q.get('swap') !== '0';
const RIG = q.get('rig') ?? 'B';
const MARY_AT = { x: -7.6, z: -3.4, facing: 0.5 };
teleportPlayer(MARY_AT.x, MARY_AT.z, MARY_AT.facing);

/** Grey-box sizes from src/world/shapes.ts the Meshy models are fitted to. */
const GREY = { treeHeight: 5.15, reindeerHeight: 1.6, rotorDiameter: 2.2 };
const FACING = -0.5; // Reindeer.tsx

const loader = new GLTFLoader();
async function loadStatic(name) {
  const g = await loader.loadAsync(`${ASSET}/${name}/${name}.glb`);
  let mesh;
  g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  g.scene.updateMatrixWorld(true);
  const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  const c = b.getCenter(new THREE.Vector3());
  // Origin at the footprint centre, on the ground.
  geo.translate(-c.x, -b.min.y, -c.z);
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  return { geo, mat: mesh.material, size, tris: geo.index.count / 3 };
}

function instanced(model, items) {
  const m = new THREE.InstancedMesh(model.geo, model.mat, items.length);
  const e = new THREE.Euler(), qt = new THREE.Quaternion(), mtx = new THREE.Matrix4();
  items.forEach((t, i) => {
    e.set(0, t.rotY ?? 0, 0);
    qt.setFromEuler(e);
    mtx.compose(new THREE.Vector3(t.x, t.y ?? 0, t.z), qt, new THREE.Vector3(t.sx, t.sy, t.sz));
    m.setMatrixAt(i, mtx);
  });
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false; // same as src/world/Instanced.tsx
  return m;
}

function Swap() {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    if (!SWAP) { window.__swapped = true; return; }
    let added = [];
    (async () => {
      const [tree, hangar, prop, deer] = await Promise.all(['tree-pine', 'hangar-shell', 'prop-stabilizers', 'reindeer'].map(loadStatic));
      const hide = new Set([S.treeFoliage, S.treeTrunk, S.hangarShell, S.hangarArch, S.hangarDoor, S.hangarBands, S.reindeerBody, S.reindeerHead, S.harness]);
      scene.traverse((o) => {
        // S.treeTrunk is also the Snowall pole geometry: only hide the wooden (tree) one.
        if (o.isMesh && hide.has(o.geometry) && !(o.geometry === S.treeTrunk && o.material !== S.MATERIALS.woodDark)) o.visible = false;
        if (o.name === 'mary') o.children.forEach((c) => { c.visible = false; });
      });
      const stab = HANGARS.find((h) => h.id === 'stabilizers');
      scene.traverse((o) => {
        if (o.type === 'Group' && o.position.x === stab.centre.x && o.position.z === stab.centre.z && o.position.y === 0) o.children.forEach((c) => { c.visible = false; });
      });
      // Trees: fit height to the grey-box tree, one instanced draw for the whole ring.
      const ts = GREY.treeHeight / tree.size.y;
      const trees = treeRing().map((t, i) => ({ x: t.x, z: t.z, sx: ts * t.scale, sy: ts * t.scale, sz: ts * t.scale, rotY: i * 2.39996 }));
      // Hangar: footprint fitted to 2·halfWidth × 2·halfLength (non-uniform); height keeps the arch (sy = sx).
      const hx = (2 * HANGAR.halfWidth) / hangar.size.x, hz = (2 * HANGAR.halfLength) / hangar.size.z;
      const hangars = HANGARS.map((h) => ({ x: h.centre.x, z: h.centre.z, sx: hx, sy: hx, sz: hz }));
      // Reindeer: all nine spots, grey-box height.
      const ds = GREY.reindeerHeight / deer.size.y;
      const deers = HANGARS.map((h) => ({ x: h.reindeer.x, z: h.reindeer.z, sx: ds, sy: ds, sz: ds, rotY: FACING }));
      // Two propeller units on the stabilizers roof, like RoofProp (z = ±1.2), rotor fitted to 2.2 m.
      const ps = GREY.rotorDiameter / Math.max(prop.size.x, prop.size.z);
      const roofY = hangar.size.y * hx - 0.08;
      const props = [-1.2, 1.2].map((z, i) => ({ x: stab.centre.x, y: roofY, z: stab.centre.z + z, sx: ps, sy: ps, sz: ps, rotY: i * 0.5 }));
      added = [instanced(tree, trees), instanced(hangar, hangars), instanced(deer, deers), instanced(prop, props)];
      added.forEach((m) => scene.add(m));
      // Mary on the path, posed mid-stride on the chosen rig.
      const gltf = await loadMary();
      const v = RIG === 'A' ? makeRigidified(gltf) : makeSplit(gltf);
      v.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      const mixer = new THREE.AnimationMixer(v.root);
      mixer.clipAction(rigidClip(gltf)).play();
      mixer.setTime(0.25);
      v.root.position.set(player.x, 0, player.z);
      v.root.rotation.y = player.facing;
      scene.add(v.root);
      added.push(v.root);
      window.__fit = {
        tree: { size: tree.size.toArray(), scale: ts, tris: tree.tris, count: trees.length },
        hangar: { size: hangar.size.toArray(), scale: [hx, hx, hz], footprintM: [hangar.size.x * hx, hangar.size.y * hx, hangar.size.z * hz], tris: hangar.tris, count: hangars.length },
        reindeer: { size: deer.size.toArray(), scale: ds, tris: deer.tris, count: deers.length },
        prop: { size: prop.size.toArray(), scale: ps, roofY, tris: prop.tris, count: 2 },
      };
      window.__swapped = true;
    })().catch((e) => { console.error('swap failed', e); });
    return () => added.forEach((m) => scene.remove(m));
  }, [scene]);
  return null;
}

/** After the swap, let a few frames run, then read renderer.info (with and without the shadow pass). */
function Probe() {
  const gl = useThree((s) => s.gl);
  const n = useRef(0);
  const stage = useRef(0);
  useFrame(() => {
    if (!window.__swapped) return;
    n.current++;
    if (stage.current === 0 && n.current > 8) {
      window.__info = { withShadowPass: { calls: gl.info.render.calls, triangles: gl.info.render.triangles }, fit: window.__fit, size: [gl.domElement.width, gl.domElement.height] };
      gl.shadowMap.autoUpdate = false;
      stage.current = 1; n.current = 0;
    } else if (stage.current === 1 && n.current > 2) {
      window.__info.mainPassOnly = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
      gl.shadowMap.autoUpdate = true;
      stage.current = 2; n.current = 0;
    } else if (stage.current === 2 && n.current > 2) {
      window.__done = true;
      stage.current = 3;
    }
  });
  return null;
}

const d = DISTANCE;
createRoot(document.getElementById('root')).render(
  // Same Canvas props as src/app/App.tsx (dpr capped by the screenshot's device scale factor 1).
  <Canvas
    shadows="percentage"
    dpr={[1, 2]}
    camera={{ fov: 40, near: 0.5, far: 200, position: [player.x, Math.sin(PITCH) * d, player.z + Math.cos(PITCH) * d] }}
  >
    <Scene />
    <Swap />
    <Probe />
  </Canvas>,
);
