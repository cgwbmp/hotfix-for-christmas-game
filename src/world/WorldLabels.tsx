import { useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import { useStore } from 'zustand';
import { useGame } from '../game/useGame';
import { ReindeerName } from '../ui/ReindeerName';
import { cutsceneStore } from './cutscene';
import { HANGARS } from './layout';
import { registerAnchor } from './projection';
import { groundHeight } from './terrain';

/** A DOM element pinned to a world point (projected each frame by the camera rig). */
function Pinned({
  id,
  at,
  className,
  children,
}: {
  id: string;
  at: [number, number, number];
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [x, y, z] = at;
  useEffect(() => {
    const world = new Vector3(x, y, z);
    return registerAnchor(id, {
      world,
      update(sx, sy, inFront, w, h) {
        const el = ref.current;
        if (!el) return;
        const visible = inFront && sx > -100 && sy > -100 && sx < w + 100 && sy < h + 100;
        el.style.visibility = visible ? 'visible' : 'hidden';
        el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
      },
    });
  }, [id, x, y, z]);
  return (
    <div ref={ref} className={className} style={{ visibility: 'hidden' }}>
      {children}
    </div>
  );
}

/**
 * Reindeer nameplates over each reindeer (T-010). The hangars carry no name label: their roof
 * props tell them apart (owner, T-057, 2026-11-20); the puzzle overlay names the system. Hidden in
 * the takeoff: the reindeer have left their spots, and the close-up on Santa ends over the
 * clearing (ADR 0022).
 */
export function WorldLabels() {
  const takeoff = useStore(cutsceneStore, (s) => s.startedAt !== null);
  // After the ending the reindeer have flown off with Santa, so their nameplates go too.
  const ended = useGame((s) => s.flow === 'ended');
  return (
    <div className="world-labels" aria-hidden="true" hidden={takeoff || ended}>
      {HANGARS.map((h) => (
        <Pinned
          key={`reindeer-${h.id}`}
          id={`label-reindeer-${h.id}`}
          at={[h.reindeer.x, groundHeight(h.reindeer.x, h.reindeer.z) + 2.35, h.reindeer.z]}
          className="world-label nameplate"
        >
          <span data-testid={`nameplate-${h.id}`}>
            <ReindeerName id={h.id} />
          </span>
        </Pinned>
      ))}
    </div>
  );
}
