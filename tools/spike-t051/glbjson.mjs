import { readFileSync } from 'node:fs';
const b = readFileSync(process.argv[2]);
const len = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + len).toString());
const summary = {
  materials: j.materials, nodes: j.nodes?.map(n => ({ name: n.name, children: n.children, mesh: n.mesh, skin: n.skin, t: n.translation, r: n.rotation, s: n.scale })),
  meshes: j.meshes?.map(m => ({ name: m.name, prims: m.primitives.map(p => ({ attrs: Object.keys(p.attributes), mode: p.mode, mat: p.material })) })),
  images: j.images?.map(i => ({ mime: i.mimeType, bv: i.bufferView, size: j.bufferViews[i.bufferView].byteLength })),
  samplers: j.samplers, textures: j.textures,
  anims: j.animations?.map(a => ({ name: a.name, ch: a.channels.length, interps: [...new Set(a.samplers.map(s => s.interpolation))], targets: a.channels.slice(0, 80).map(c => j.nodes[c.target.node].name + '.' + c.target.path).join(' ') })),
  skins: j.skins?.map(s => ({ joints: s.joints.length, skeleton: s.skeleton })),
};
console.log(JSON.stringify(summary, null, 1));
