import { useFrame } from '@react-three/fiber';
import {
  Component,
  Suspense,
  useLayoutEffect,
  useMemo,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Mesh } from 'three';
import { useAsset } from './assets';
import { createPoser } from './characterRig';
import type { Pose } from './poses/pose';

export type CharacterId = 'mary' | 'santa' | 'pip';

/**
 * A shipped character GLB (T-053), posed every frame from `pose`. Only the model suspends: the
 * caller's controller (movement, scene readiness) keeps running while it loads. Until then, or if
 * it cannot load, the grey-box `fallback` stands in, so the game stays playable.
 */
export function CharacterModel({
  id,
  pose,
  fallback,
}: {
  id: CharacterId;
  pose: RefObject<Pose>;
  fallback: ReactNode;
}) {
  return (
    <ModelBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <Model id={id} pose={pose} />
      </Suspense>
    </ModelBoundary>
  );
}

function Model({ id, pose }: { id: CharacterId; pose: RefObject<Pose> }) {
  const { scene } = useAsset(id);
  const poser = useMemo(() => createPoser(scene), [scene]);
  useLayoutEffect(() => {
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      // Poses move parts outside the bind-pose bounds (a jump, a raised arm).
      mesh.frustumCulled = false;
    });
    // Before the first frame draws, so the bind T-pose never shows.
    poser.apply(pose.current);
  }, [scene, poser, pose]);
  // Held poses are skipped inside the poser; a new key snaps in whole.
  useFrame(() => poser.apply(pose.current));
  return <primitive object={scene} />;
}

/** Shows `fallback` instead of a model that failed to load (reindeer herd too, T-054). */
export class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Model failed to load; showing the placeholder.', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
