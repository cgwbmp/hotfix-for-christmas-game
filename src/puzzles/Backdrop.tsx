import { useState } from 'react';
import type { StationId } from '../game/stationIds';
import { BACKDROP_SIZES, backdropSrcSet, backdropUrl } from './backdrops';

/**
 * The hangar interior behind a puzzle (T-058): decorative, blurred and vignetted in puzzle.css.
 * It fades in once loaded; until then, or if it fails, the overlay's gradient shows instead.
 */
export function Backdrop({ id }: { id: StationId }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <picture
      className="puzzle-backdrop"
      data-testid="puzzle-backdrop"
      data-ready={state === 'ready' || undefined}
      aria-hidden="true"
    >
      <source type="image/avif" srcSet={backdropSrcSet(id, 'avif')} sizes={BACKDROP_SIZES} />
      <source type="image/webp" srcSet={backdropSrcSet(id, 'webp')} sizes={BACKDROP_SIZES} />
      <img
        src={backdropUrl(id, 1280, 'webp')}
        alt=""
        decoding="async"
        draggable={false}
        onLoad={() => setState('ready')}
        onError={() => setState('failed')}
      />
    </picture>
  );
}
