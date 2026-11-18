import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { createFpsMonitor, degrade, qualityStore } from './quality';

/** Lives inside the Canvas; steps quality down while the frame rate stays low. */
export function AdaptiveQuality() {
  const monitor = useMemo(() => createFpsMonitor(), []);
  useFrame((_, delta) => {
    if (!monitor.sample(delta * 1000)) return;
    const next = degrade(qualityStore.getState());
    if (next) qualityStore.setState(next);
  });
  return null;
}
