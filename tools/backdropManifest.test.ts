import { describe, expect, it } from 'vitest';
import { BACKDROP_MANIFEST_HEADER, renderBackdropManifest } from './backdropManifest';

describe('backdrop manifest', () => {
  const entries = [
    {
      url: 'assets/backdrops/route-1280.avif',
      bytes: 10,
      hash: 'bbbbbbbbbbbb',
      width: 1280,
      height: 714,
    },
    {
      url: 'assets/backdrops/engine-2560.webp',
      bytes: 20,
      hash: 'aaaaaaaaaaaa',
      width: 2560,
      height: 1429,
    },
  ];

  it('is marked generated, sorted by url and independent of input order', () => {
    const text = renderBackdropManifest(entries);
    expect(text.startsWith(BACKDROP_MANIFEST_HEADER)).toBe(true);
    expect(text.indexOf('engine-2560')).toBeLessThan(text.indexOf('route-1280'));
    expect(renderBackdropManifest([...entries].reverse())).toBe(text);
    expect(text).toContain(
      '"assets/backdrops/route-1280.avif": { bytes: 10, hash: "bbbbbbbbbbbb", width: 1280, height: 714 }',
    );
  });
});
