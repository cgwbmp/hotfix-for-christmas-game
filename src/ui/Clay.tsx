import { useState, type ReactNode } from 'react';
import { SPRITES, type SpriteId } from '../game/sprites.manifest';
import './clay.css';

/** Site base from Vite: `/` locally, `/<repo>/` on GitHub Pages (as in src/world/assetUrls.ts). */
const BASE = import.meta.env.BASE_URL;

/** Under public/, so relative to the site base. */
export const SPRITE_DIR = 'assets/sprites';

/** URL of a clay sprite; the content hash in the query busts caches when the file changes. */
export function spriteUrl(id: SpriteId, base: string = BASE): string {
  return `${base}${SPRITE_DIR}/${id}.webp?v=${SPRITES[id]}`;
}

/** Starts loading sprites a view switches to later (a lit pad, a visited house), so they swap in at once. */
export function preloadSprites(ids: readonly SpriteId[]): void {
  if (typeof Image === 'undefined') return;
  for (const id of ids) new Image().src = spriteUrl(id);
}

/**
 * A clay piece (T-059): the sprite rendered by `pnpm sprites`, drawn over its MVP vector glyph.
 * The vector stays hidden for the first 250 ms (clay.css), so a cached sprite never flickers; if
 * the sprite is slow or fails, the vector shows and the piece stays readable. Decorative: the
 * button or cell around it carries the label. Fills its parent unless `size` is given.
 */
export function Clay(props: ClayProps) {
  // A new sprite (a pad lights up, a house is visited) starts its own load state.
  return <ClayPiece key={props.id} {...props} />;
}

interface ClayProps {
  id: SpriteId;
  size?: number;
  className?: string;
  children?: ReactNode;
}

function ClayPiece({ id, size, className, children }: ClayProps) {
  const [ready, setReady] = useState(false);
  return (
    <span
      className={className ? `clay ${className}` : 'clay'}
      data-ready={ready || undefined}
      style={size ? { ['--clay-size' as string]: `${size}px` } : undefined}
      aria-hidden="true"
    >
      {!ready && children}
      <img
        src={spriteUrl(id)}
        alt=""
        draggable={false}
        decoding="async"
        onLoad={() => setReady(true)}
        onError={() => setReady(false)}
      />
    </span>
  );
}

/**
 * A clay sprite inside an SVG (the navigation map): a 100 × 100 `<image>` over its vector
 * fallback, which shows only if the sprite is slow or fails (as in <Clay>).
 */
export function SvgClay(props: { id: SpriteId; children: ReactNode }) {
  return <SvgClayPiece key={props.id} {...props} />;
}

function SvgClayPiece({ id, children }: { id: SpriteId; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  return (
    <g aria-hidden="true">
      {!ready && <g className="clay-fallback">{children}</g>}
      <image
        href={spriteUrl(id)}
        width="100"
        height="100"
        onLoad={() => setReady(true)}
        onError={() => setReady(false)}
      />
    </g>
  );
}
