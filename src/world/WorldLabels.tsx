import { useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import { getStation, type StationId } from '../game/stations';
import { useT } from '../i18n/useT';
import type { TextKey } from '../i18n/translate';
import { ReindeerName } from '../ui/ReindeerName';
import { HANGAR, HANGARS } from './layout';
import { registerAnchor } from './projection';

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

function HangarLabel({ id }: { id: StationId }) {
  const t = useT();
  return <>{t(getStation(id).systemKey as TextKey)}</>;
}

/** Floating hangar names and reindeer nameplates (placeholder labels, T-010). */
export function WorldLabels() {
  return (
    <div className="world-labels" aria-hidden="true">
      {HANGARS.map((h) => (
        <Pinned
          key={`hangar-${h.id}`}
          id={`label-hangar-${h.id}`}
          at={[h.centre.x, HANGAR.halfWidth + 0.35, h.centre.z + HANGAR.halfLength]}
          className="world-label hangar-label"
        >
          <HangarLabel id={h.id} />
        </Pinned>
      ))}
      {HANGARS.map((h) => (
        <Pinned
          key={`reindeer-${h.id}`}
          id={`label-reindeer-${h.id}`}
          at={[h.reindeer.x, 2.35, h.reindeer.z]}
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
