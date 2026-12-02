import { useLayoutEffect, useRef } from 'react';
import type { DirectionalLight } from 'three';
import { useStore } from 'zustand';
import { CameraRig } from './CameraRig';
import { Footprints } from './Footprints';
import { Forest } from './Forest';
import { Glow } from './Glow';
import { SHADOW_ONLY_LAYER } from './Instanced';
import { SUN_POSITION } from './forestDressing';
import { installClayShading, LIGHTS } from './look';
import { Mary } from './Mary';
import { Plaques } from './Plaques';
import { ProximityWatcher } from './ProximityWatcher';
import { qualityStore, shadowMapSize } from './quality';
import { ShareCapture } from '../share/ShareCapture';
import { Reindeer } from './Reindeer';
import { ShaderWarmup } from './ShaderWarmup';
import { TakeoffFx } from './TakeoffFx';
import { SNOW_HEIGHT } from './terrain';

// Before the first shader compiles: every lit material gets the clay terms (src/world/look.ts).
installClayShading();

/** A new shadow-map size takes effect once the old map is dropped (three makes a new one). */
function resizeShadowMap(light: DirectionalLight, size: number) {
  const { shadow } = light;
  if (shadow.mapSize.x === size) return;
  shadow.mapSize.set(size, size);
  shadow.map?.dispose();
  shadow.map = null;
}

/** The whole forest: lights, world, characters and the follow camera. */
export function Scene({ onFirstMove }: { onFirstMove?: () => void }) {
  const sun = useRef<DirectionalLight>(null);
  const softEffects = useStore(qualityStore, (q) => q.softEffects);
  // Shadow stand-ins (T-056) cast into the shadow map without being drawn on screen.
  useLayoutEffect(() => sun.current?.shadow.camera.layers.enable(SHADOW_ONLY_LAYER), []);
  // Adaptive quality (src/world/quality.ts): a smaller shadow map once soft effects go.
  useLayoutEffect(() => {
    if (sun.current) resizeShadowMap(sun.current, shadowMapSize(softEffects));
  }, [softEffects]);
  return (
    <>
      <color attach="background" args={[LIGHTS.background]} />
      <hemisphereLight args={[LIGHTS.sky.color, LIGHTS.sky.ground, LIGHTS.sky.intensity]} />
      <directionalLight
        ref={sun}
        position={SUN_POSITION}
        color={LIGHTS.sun.color}
        intensity={LIGHTS.sun.intensity}
        castShadow
        shadow-mapSize={[shadowMapSize(true), shadowMapSize(true)]}
        shadow-radius={LIGHTS.shadowRadius}
        shadow-intensity={LIGHTS.shadowIntensity}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <Forest />
      <Reindeer />
      {/* On the hangars and the cabin, which stand on the raised snow (ADR 0020). */}
      <group position-y={SNOW_HEIGHT}>
        <Plaques />
        <Glow />
      </group>
      <Footprints />
      <TakeoffFx />
      <Mary onFirstMove={onFirstMove} />
      <CameraRig />
      <ProximityWatcher />
      <ShareCapture />
      <ShaderWarmup />
    </>
  );
}
