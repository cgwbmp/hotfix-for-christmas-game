import { useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import { canEnterStations } from '../game/flow';
import { gameStore } from '../game/gameStore';
import { HANGARS } from '../world/layout';
import { plaqueState } from '../world/plaqueRules';
import { registerAnchor } from '../world/projection';

const INSET = 30;

/**
 * Arrows at the screen edge pointing at unsolved, available hangars that are
 * out of view (T-013). No minimap. Decorative: the plaques carry the state.
 */
export function EdgeArrows() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const offs = HANGARS.map((h, i) =>
      registerAnchor(`arrow-${h.id}`, {
        world: new Vector3(h.door.x, 1, h.door.z),
        update(x, y, inFront, w, hgt) {
          const el = refs.current[i];
          if (!el) return;
          const s = gameStore.getState();
          const wanted =
            canEnterStations(s.flow) &&
            s.session.overlay === null &&
            plaqueState(h.id, s.progress.solved) === 'todo';
          const onScreen = inFront && x >= 0 && y >= 0 && x <= w && y <= hgt;
          if (!wanted || onScreen) {
            el.style.display = 'none';
            el.dataset.visible = 'false';
            return;
          }
          // Direction from the screen centre; flip if the point is behind the camera.
          let dx = x - w / 2;
          let dy = y - hgt / 2;
          if (!inFront) {
            dx = -dx;
            dy = -dy;
          }
          const scale = Math.min(
            (w / 2 - INSET) / Math.max(Math.abs(dx), 1e-6),
            (hgt / 2 - INSET) / Math.max(Math.abs(dy), 1e-6),
          );
          const ex = w / 2 + dx * scale;
          const ey = hgt / 2 + dy * scale;
          const angle = Math.atan2(dy, dx);
          el.style.display = 'block';
          el.dataset.visible = 'true';
          el.style.transform = `translate(${ex.toFixed(1)}px, ${ey.toFixed(1)}px) translate(-50%, -50%) rotate(${angle.toFixed(3)}rad)`;
        },
      }),
    );
    return () => offs.forEach((off) => off());
  }, []);
  return (
    <div className="edge-arrows" aria-hidden="true">
      {HANGARS.map((h, i) => (
        <div
          key={h.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="edge-arrow"
          data-testid={`edge-arrow-${h.id}`}
          style={{ display: 'none' }}
        >
          <svg viewBox="0 0 40 40" width="40" height="40">
            <circle cx="20" cy="20" r="17" fill="#fffaf0" stroke="#1d1d1f" strokeWidth="2" />
            <path d="M13 12 L29 20 L13 28 Z" fill="#c8322b" />
            <rect x="18" y="16" width="3" height="5" fill="#fffaf0" />
            <rect x="18" y="22.5" width="3" height="2.5" fill="#fffaf0" />
          </svg>
        </div>
      ))}
    </div>
  );
}
