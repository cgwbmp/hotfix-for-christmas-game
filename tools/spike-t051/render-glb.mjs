// Throwaway: render a GLB from four angles into one PNG (front 3/4, back 3/4, side, top-down).
// Usage: node render-glb.mjs <model.glb> <out.png>
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(PROJECT, 'package.json'));
const { chromium } = require('@playwright/test');

const [glbPath, outPath] = process.argv.slice(2);
const THREE_DIR = path.join(PROJECT, 'node_modules/three');

const html = `<!doctype html><html><body style="margin:0;background:#efe6d2">
<script type="importmap">{"imports":{"three":"http://local/three/build/three.module.js","three/addons/":"http://local/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const S = 512;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(S * 2, S * 2);
renderer.setScissorTest(true);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe6d2');
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-3, 5, 4); scene.add(sun);
const gltf = await new GLTFLoader().loadAsync('http://local/model.glb');
const root = gltf.scene; scene.add(root);
const box = new THREE.Box3().setFromObject(root);
const size = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
const r = size.length() * 0.95;
const views = [
  [1, 0.55, 1.2], [-1, 0.55, -1.2], [1.6, 0.25, 0], [0.001, 1.6, 0.35],
];
views.forEach((v, i) => {
  const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  const d = new THREE.Vector3(...v).normalize().multiplyScalar(r * 1.6);
  cam.position.copy(c).add(d); cam.lookAt(c);
  const x = (i % 2) * S, y = (1 - Math.floor(i / 2)) * S;
  renderer.setViewport(x, y, S, S); renderer.setScissor(x, y, S, S);
  renderer.render(scene, cam);
});
window.__info = { size: size.toArray().map(n => +n.toFixed(3)) };
window.__done = true;
</script></body></html>`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.route('http://local/**', async (route) => {
  const u = new URL(route.request().url());
  if (u.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
  if (u.pathname === '/model.glb') return route.fulfill({ contentType: 'model/gltf-binary', body: await readFile(glbPath) });
  if (u.pathname.startsWith('/three/')) {
    const f = path.join(THREE_DIR, u.pathname.slice('/three/'.length));
    return route.fulfill({ contentType: 'text/javascript', body: await readFile(f) });
  }
  return route.fulfill({ status: 404 });
});
await page.goto('http://local/');
await page.waitForFunction(() => window.__done === true, null, { timeout: 120000 });
console.log(JSON.stringify(await page.evaluate(() => window.__info)));
await writeFile(outPath, await page.locator('canvas').screenshot());
await browser.close();
