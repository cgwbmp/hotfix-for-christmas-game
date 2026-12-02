import { useFrame } from '@react-three/fiber';
import { useMemo, useState } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { useStore } from 'zustand';
import { gameStore } from '../game/gameStore';
import { nowMs, worldFx } from './fx';
import { glowHalos, HALOS, HANGAR_HALOS } from './halos';
import { Instanced } from './Instanced';
import { HANGARS } from './layout';
import { FLIP_LANDS_MS } from './Plaques';
import { qualityStore } from './quality';

/** A soft round falloff, white, its alpha fading to nothing at the edge (also the takeoff's particles). */
export function haloTexture(): CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.15)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const geometry = new PlaneGeometry(1, 1);

/**
 * Cheap glow for the lights (T-057, ADR 0013; no bloom pass): a soft additive halo in front of the
 * beacon's lamp and each lit cabin window, and over the door of each fixed hangar (T-062). One
 * instanced mesh, one draw call, two triangles a halo; no shadow. Held still (SPEC: nothing
 * flashes): a fixed hangar's halo snaps on as its plaque's flip lands on the check, or at once
 * without the flip. Dropped with the soft effects (src/world/quality.ts).
 */
export function Glow() {
  const on = useStore(qualityStore, (q) => q.softEffects);
  const halos = useMemo(() => glowHalos([...HALOS, ...HANGAR_HALOS]), []);
  // Bit i: hangar i's halo shows.
  const [lit, setLit] = useState(0);
  useFrame(() => {
    const { solved } = gameStore.getState().progress;
    const now = nowMs();
    let mask = 0;
    HANGARS.forEach((h, i) => {
      const flip = worldFx.plaqueFlipAt.get(h.id);
      if (solved.includes(h.id) && (flip === undefined || now >= flip + FLIP_LANDS_MS))
        mask |= 1 << i;
    });
    if (mask !== lit) setLit(mask);
  });
  const items = useMemo(
    () =>
      halos.items.map((it, i) =>
        i < HALOS.length || lit & (1 << (i - HALOS.length)) ? it : { ...it, sx: 0, sy: 0 },
      ),
    [halos, lit],
  );
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map: haloTexture(),
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  if (!on) return null;
  return (
    <Instanced
      geometry={geometry}
      material={material}
      items={items}
      colors={halos.colors}
      castShadow={false}
    />
  );
}
