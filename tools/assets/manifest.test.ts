import { describe, expect, it } from 'vitest';
import {
  contentHash,
  HASH_LENGTH,
  MANIFEST_HEADER,
  renderAssetsList,
  renderManifest,
} from './manifest';

describe('asset manifest', () => {
  const entries = [
    {
      id: 'tree-pine',
      url: 'assets/trees/pine.glb',
      bytes: 10,
      hash: 'bbbbbbbbbbbb',
      triangles: 3,
    },
    {
      id: 'mary',
      url: 'assets/characters/mary.glb',
      bytes: 20,
      hash: 'aaaaaaaaaaaa',
      triangles: 5,
    },
  ];

  it('is marked generated, sorted by id and independent of input order', () => {
    const text = renderManifest(entries);
    expect(text.startsWith(MANIFEST_HEADER)).toBe(true);
    expect(text.indexOf('"mary"')).toBeLessThan(text.indexOf('"tree-pine"'));
    expect(renderManifest([...entries].reverse())).toBe(text);
    expect(text).toContain(
      'url: "assets/characters/mary.glb", bytes: 20, hash: "aaaaaaaaaaaa", triangles: 5',
    );
  });

  it('hashes content, not names', () => {
    const a = contentHash(new Uint8Array([1, 2, 3]));
    expect(a).toHaveLength(HASH_LENGTH);
    expect(contentHash(new Uint8Array([1, 2, 3]))).toBe(a);
    expect(contentHash(new Uint8Array([1, 2, 4]))).not.toBe(a);
  });
});

describe('ASSETS.md', () => {
  it('lists each file with generator, plan, date, task ids and licence status', () => {
    const text = renderAssetsList([
      {
        file: 'public/assets/trees/pine.glb',
        provenanceFile: 'assets-src/meshy/tree-pine/tree-pine.provenance.json',
        provenance: {
          asset: 'tree-pine',
          plan: 'Meshy Pro',
          date: '2026-11-18',
          licenceStatus: 'pending T-008',
          stages: [{}, { task_id: 'img-1' }, { task_id: 'model-2' }],
        },
      },
    ]);
    expect(text).toContain(
      '| `public/assets/trees/pine.glb` | Meshy | Meshy Pro | 2026-11-18 | `img-1`, `model-2` | pending T-008 | `assets-src/meshy/tree-pine/tree-pine.provenance.json` |',
    );
    expect(text).toContain('Do not edit');
  });
});
