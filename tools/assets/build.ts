/**
 * Builds the shipped 3D assets from raw Meshy GLBs (T-052). Run: pnpm assets
 *
 * Per asset (tools/assets/config.ts): rig characters (split parts, one rigid skinned mesh), step any
 * clips onto the 12 FPS clock, centre static models on their footprint with the base at y = 0,
 * dedup, prune (drops unused attributes such as tangents without a normal map), weld, pad each
 * texture's empty texels with its islands' edge colours (ADR 0024), resize textures, KTX2 (UASTC
 * for normal maps, ETC1S for everything else), meshopt.
 *
 * Writes public/assets/**, src/game/assets.manifest.ts, docs/art/ASSETS.md and the self-hosted KTX2
 * transcoder in public/decoders/basis/. Same raw inputs give the same bytes.
 * Raw inputs are local only (ADR 0008), so CI checks the committed output with `pnpm check-assets`.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { Document } from '@gltf-transform/core';
import {
  center,
  dedup,
  meshopt,
  prune,
  simplify,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { ktx2 } from 'ktx2-encoder/gltf-transform';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { format, resolveConfig } from 'prettier';
import sharp from 'sharp';
import { ANIM_FPS } from '../../src/world/animClock.ts';
import { stepClips, stripClips } from './clips.ts';
import { bakeVertexColors, cleanupMesh, placeStatic, type CleanupStats } from './cleanup.ts';
import { ASSETS, type AssetConfig } from './config.ts';
import { BASIS_FILES, BASIS_PUBLIC_DIR, BASIS_SOURCE_DIR } from './decoders.ts';
import { countTriangles, listTextures } from './inspect.ts';
import {
  contentHash,
  renderAssetsList,
  renderManifest,
  type ManifestEntry,
  type ProvenanceRow,
} from './manifest.ts';
import { createIO } from './io.ts';
import { padTextures } from './padding.ts';
import {
  pieceRig,
  splitPartsRig,
  type DecodedImage,
  type PieceRigStats,
  type RigStats,
} from './rig.ts';

const PUBLIC_ASSETS = 'public/assets';
const MANIFEST = 'src/game/assets.manifest.ts';
const ASSETS_LIST = 'docs/art/ASSETS.md';

async function decodeImage(bytes: Uint8Array): Promise<DecodedImage> {
  const { data, info } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
}

/** Lossless PNG, for a texture a clean-up or padding step recoloured before it is resized and compressed. */
async function encodeImage({ data, width, height }: DecodedImage): Promise<Uint8Array> {
  const png = await sharp(data, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
  return new Uint8Array(png);
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

async function buildAsset(
  asset: AssetConfig,
  doc: Document,
): Promise<{
  rig?: RigStats;
  pieces?: PieceRigStats;
  cleanup?: CleanupStats;
  padding: string[];
}> {
  let rigStats: RigStats | undefined;
  let pieceStats: PieceRigStats | undefined;
  let cleanupStats: CleanupStats | undefined;
  let paddingLog: string[] = [];
  if (asset.rig) {
    await doc.transform(
      stripClips(),
      splitPartsRig({ profile: asset.rig, decodeImage, onStats: (s) => (rigStats = s) }),
    );
  } else if (asset.pieces) {
    // Scales and stands the model on y = 0 itself, so the pivots are in shipped metres.
    await doc.transform(pieceRig({ profile: asset.pieces, onStats: (s) => (pieceStats = s) }));
  } else {
    // Static models: clean up in raw units, then scale and turn, then stand on y = 0.
    if (asset.cleanup) {
      await doc.transform(
        cleanupMesh({
          steps: asset.cleanup,
          decodeImage,
          encodeImage,
          onStats: (s) => (cleanupStats = s),
        }),
      );
    }
    if (asset.scale !== undefined || asset.turnY !== undefined) {
      await doc.transform(placeStatic({ scale: asset.scale, turnY: asset.turnY }));
    }
    if (asset.simplify) {
      await MeshoptSimplifier.ready;
      await doc.transform(
        bakeVertexColors({ decodeImage }),
        weld(),
        simplify({ simplifier: MeshoptSimplifier, ...asset.simplify }),
      );
    }
    await doc.transform(center({ pivot: 'below' }));
  }
  const size = asset.textureSize;
  await doc.transform(
    stepClips(ANIM_FPS),
    dedup(),
    prune(),
    weld(),
    // After every step that recolours a texture or moves UVs, before the resize (ADR 0024).
    padTextures({ decodeImage, encodeImage, onStats: (log) => (paddingLog = log) }),
    textureCompress({ encoder: sharp, targetFormat: 'png', resize: [size, size] }),
    // Normal maps (none from Meshy today) keep their detail in UASTC; colour goes to ETC1S.
    ktx2({
      slots: /^normalTexture$/,
      isUASTC: true,
      isNormalMap: true,
      isPerceptual: false,
      isSetKTX2SRGBTransferFunc: false,
      generateMipmap: true,
      imageDecoder: decodeImage,
    }),
    ktx2({ isUASTC: false, generateMipmap: true, qualityLevel: 128, imageDecoder: decodeImage }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  // ktx2() only warns when an encode fails and leaves the PNG in place: fail the build instead.
  for (const t of listTextures(doc)) {
    if (t.mimeType !== 'image/ktx2') throw new Error(`${asset.id}: texture left as ${t.mimeType}`);
  }
  return { rig: rigStats, pieces: pieceStats, cleanup: cleanupStats, padding: paddingLog };
}

async function main() {
  const io = await createIO();
  const missing = ASSETS.filter((a) => !existsSync(a.source) || !existsSync(a.provenance));
  if (missing.length > 0) {
    for (const a of missing)
      console.error(`  ✗ ${a.id}: raw source or provenance missing (${a.source})`);
    console.error('Raw Meshy output is local only (ADR 0008); restore it from the owner backup.');
    process.exit(1);
  }

  const entries: ManifestEntry[] = [];
  const rows: ProvenanceRow[] = [];
  const outputs = new Set<string>();
  for (const asset of ASSETS) {
    const doc = await io.read(asset.source);
    const rawBytes = statSync(asset.source).size;
    const rawTriangles = countTriangles(doc);
    const { rig: rigStats, pieces: pieceStats, cleanup, padding } = await buildAsset(asset, doc);
    const bytes = await io.writeBinary(doc);
    const out = join(PUBLIC_ASSETS, asset.output);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, bytes);
    outputs.add(out);

    const triangles = countTriangles(doc);
    const textures = listTextures(doc).map((t) => `${t.width}x${t.height}`);
    entries.push({
      id: asset.id,
      url: `assets/${asset.output}`,
      bytes: bytes.byteLength,
      hash: contentHash(bytes),
      triangles,
    });
    rows.push({
      file: out,
      provenanceFile: asset.provenance,
      provenance: JSON.parse(readFileSync(asset.provenance, 'utf8')) as ProvenanceRow['provenance'],
    });
    const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
    console.log(
      `  ${asset.id.padEnd(17)} ${kb(rawBytes).padStart(10)} → ${kb(bytes.byteLength).padStart(9)}  ` +
        `${rawTriangles} → ${triangles} tris  textures ${textures.join(', ') || 'none'}`,
    );
    if (rigStats) {
      const {
        parts,
        cutTriangles,
        oneSidedCuts,
        threePartTriangles,
        twoPartWithoutPlane,
        components,
        islands,
        islandVertices,
        shoulderCutOffset,
        caps,
        capTriangles,
        openCutEdges,
        balls,
      } = rigStats;
      console.log(
        `    rig: ${parts.length} parts, ${components} components, ${cutTriangles} cut triangles ` +
          `(${oneSidedCuts} one-sided), ${threePartTriangles} three-part, ${twoPartWithoutPlane} two-part without a plane, ` +
          `${islands} islands moved (${islandVertices} vertices), ` +
          `shoulder cut ${shoulderCutOffset.join('/')} m, balls ${balls.map((b) => `${b.joint} r=${b.radius}`).join(', ')}`,
      );
      console.log(
        `    caps: ${caps} (${capTriangles} triangles), ${openCutEdges} cut edges left open`,
      );
      console.log(`    parts: ${parts.map((p) => `${p.joint} ${p.triangles}`).join(', ')}`);
    }
    for (const line of cleanup?.log ?? []) console.log(`    ${line}`);
    for (const line of padding) console.log(`    ${line}`);
    if (pieceStats) {
      const v = (a: number[]) => a.map((x) => x.toFixed(3)).join(' ');
      console.log(
        `    pieces: ${pieceStats.components} components, size ${v(pieceStats.size)} m (x y z)`,
      );
      for (const p of pieceStats.parts) {
        console.log(
          `    ${p.joint.padEnd(13)} pivot ${v(p.pivot)}  ${String(p.pieces).padStart(2)} pieces ` +
            `${String(p.triangles).padStart(5)} tris  box ${v(p.min)} .. ${v(p.max)}`,
        );
      }
    }
  }

  for (const stale of walk(PUBLIC_ASSETS).filter((p) => p.endsWith('.glb') && !outputs.has(p))) {
    console.log(`  removed stale ${relative('.', stale)}`);
    rmSync(stale);
  }

  const pretty = async (text: string, filepath: string) =>
    format(text, { ...(await resolveConfig(filepath)), filepath });
  writeFileSync(MANIFEST, await pretty(renderManifest(entries), MANIFEST));
  writeFileSync(ASSETS_LIST, await pretty(renderAssetsList(rows), ASSETS_LIST));
  mkdirSync(BASIS_PUBLIC_DIR, { recursive: true });
  for (const f of BASIS_FILES) copyFileSync(join(BASIS_SOURCE_DIR, f), join(BASIS_PUBLIC_DIR, f));

  const total = entries.reduce((s, e) => s + e.bytes, 0);
  console.log(
    `assets: ${entries.length} GLB(s), ${(total / 1024).toFixed(1)} KB; wrote ${MANIFEST}, ${ASSETS_LIST}, ${BASIS_PUBLIC_DIR}/`,
  );
}

await main();
