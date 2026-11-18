import { useRef, useState } from 'react';
import { useT } from '../i18n/useT';
import { setJoystick } from '../world/input';
import { useIsTouch } from './useIsTouch';

const RADIUS = 52;
const DEAD = 0.12;

/** On-screen analog stick, bottom-left, touch devices only (T-012). */
export function Joystick() {
  const t = useT();
  const touch = useIsTouch();
  const base = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  if (!touch) return null;

  const update = (clientX: number, clientY: number) => {
    const b = base.current?.getBoundingClientRect();
    if (!b) return;
    let dx = clientX - (b.left + b.width / 2);
    let dy = clientY - (b.top + b.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    const mag = Math.min(1, len / RADIUS);
    // Screen up is −z in the world (the camera looks north).
    setJoystick(mag < DEAD ? { x: 0, z: 0 } : { x: dx / RADIUS, z: dy / RADIUS });
  };
  const release = () => {
    pointer.current = null;
    setKnob({ x: 0, y: 0 });
    setJoystick({ x: 0, z: 0 });
  };

  return (
    <div
      ref={base}
      className="joystick"
      role="application"
      aria-label={t('hud.joystick')}
      data-testid="joystick"
      onPointerDown={(e) => {
        pointer.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic or already-released pointers cannot be captured; moves still arrive.
        }
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointer.current === e.pointerId) update(e.clientX, e.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
