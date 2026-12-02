import { useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import type { Object3D } from 'three';
import { ASSETS, type AssetId } from '../game/assets.manifest';
import { useAsset } from './assets';
import { ModelBoundary } from './CharacterModel';
import { markSceneReady } from './sceneReady';
import {
  modelsInScene,
  precompile,
  registerProgramCounter,
  warmupStep,
  warmupStore,
  type WarmupEvent,
} from './warmup';

const IDS = Object.keys(ASSETS) as AssetId[];

/** Steps the warm-up; compiles on entering `compiling`, marks the forest ready on `ready`. */
function send(e: WarmupEvent, compile: () => Promise<void>) {
  const was = warmupStore.getState();
  const next = warmupStep(was, e);
  if (next === was) return;
  warmupStore.setState(next, true);
  if (next.phase === was.phase) return;
  if (next.phase === 'compiling') {
    compile().then(
      () => send({ type: 'compiled' }, compile),
      (err: unknown) => {
        console.error('Shader warm-up failed; shaders compile as they draw.', err);
        send({ type: 'compiled' }, compile);
      },
    );
  }
  if (next.phase === 'ready') markSceneReady();
}

/**
 * Compiles every shader the forest will need while the intro card is up, then marks the forest
 * ready (src/world/warmup.ts, ADR 0027). It loads each GLB itself, through the same cache as the
 * models, so loads that wait on another (the props behind the hangar shell) start at once.
 */
export function ShaderWarmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const models = useRef(new Map<AssetId, Object3D>());
  const compile = () => precompile(gl, scene, camera);

  useEffect(() => {
    registerProgramCounter(() => gl.info.programs?.length ?? 0);
    return () => registerProgramCounter(null);
  }, [gl]);

  useFrame(() => {
    const { phase } = warmupStore.getState();
    if (phase !== 'mounting' && phase !== 'checking') return;
    const mounted = phase === 'mounting' && modelsInScene(scene, [...models.current.values()]);
    send({ type: 'frame', mounted, programs: gl.info.programs?.length ?? 0 }, compile);
  });

  return (
    <>
      {IDS.map((id) => (
        <ModelBoundary
          key={id}
          fallback={<Failed onFail={() => send({ type: 'settled', id }, compile)} />}
        >
          <Suspense fallback={null}>
            <Loaded
              id={id}
              onLoad={(model) => {
                models.current.set(id, model);
                send({ type: 'settled', id }, compile);
              }}
            />
          </Suspense>
        </ModelBoundary>
      ))}
    </>
  );
}

function Loaded({ id, onLoad }: { id: AssetId; onLoad: (model: Object3D) => void }) {
  const { scene } = useAsset(id);
  useLayoutEffect(() => onLoad(scene), [scene, onLoad]);
  return null;
}

/** A GLB that failed: its grey box stays, with shaders that draw from the first frame. */
function Failed({ onFail }: { onFail: () => void }) {
  useLayoutEffect(() => onFail(), [onFail]);
  return null;
}
