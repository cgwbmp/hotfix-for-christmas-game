import { Vector3 } from 'three';

/**
 * Projects world anchors to screen space once per frame and writes the result
 * straight to DOM elements (no React re-render). Used by world labels and the
 * edge arrows (T-013).
 */
export interface Anchor {
  world: Vector3;
  /** Called every frame with CSS pixel coordinates; `inFront` is false behind the camera. */
  update(x: number, y: number, inFront: boolean, width: number, height: number): void;
}

const anchors = new Map<string, Anchor>();

export function registerAnchor(id: string, anchor: Anchor): () => void {
  anchors.set(id, anchor);
  return () => {
    if (anchors.get(id) === anchor) anchors.delete(id);
  };
}

const v = new Vector3();
export function projectAll(
  camera: { matrixWorldInverse: unknown; projectionMatrix: unknown } & Parameters<
    Vector3['project']
  >[0],
  width: number,
  height: number,
): void {
  for (const a of anchors.values()) {
    v.copy(a.world).project(camera);
    a.update(((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height, v.z < 1, width, height);
  }
}

/** Last screen position of the player, for UI that must not cover her. */
export const screen = { width: 0, height: 0 };
