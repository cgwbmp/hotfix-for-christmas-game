import { CameraRig } from './CameraRig';
import { Forest } from './Forest';
import { Mary } from './Mary';
import { Plaques } from './Plaques';
import { ProximityWatcher } from './ProximityWatcher';
import { ShareCapture } from '../share/ShareCapture';
import { Reindeer } from './Reindeer';

/** The whole forest: lights, world, characters and the follow camera. */
export function Scene({ onFirstMove }: { onFirstMove?: () => void }) {
  return (
    <>
      <color attach="background" args={['#e9eef2']} />
      <hemisphereLight args={['#ffffff', '#cfc6b4', 1.2]} />
      <directionalLight
        position={[-14, 30, 14]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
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
      <Plaques />
      <Mary onFirstMove={onFirstMove} />
      <CameraRig />
      <ProximityWatcher />
      <ShareCapture />
    </>
  );
}
