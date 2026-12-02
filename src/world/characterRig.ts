import { Matrix3, Matrix4, Quaternion, Vector3, type Bone, type Object3D } from 'three';
import { PART_JOINTS, type PartJoint, type Pose } from './poses/pose';

/**
 * Applies pose data (src/world/poses/) to a split-rig character (T-053): bones are set directly,
 * once per stepped frame, so held poses change abruptly with no mixer and no crossfade.
 *
 * Turns are in the character's own frame (faces +z, left is +x) and act relative to the parent
 * part, whatever local axes Meshy gave each bone: local = bind · Wb⁻¹ · turn · Wb, where Wb is the
 * bone's bind orientation relative to the model root.
 *
 * Humanoids (T-053) use PART_JOINTS with Hips as the root part; the reindeer piece rig (T-054)
 * passes its own joint set and root.
 */

const AXIS = { x: new Vector3(-1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const DEG = Math.PI / 180;

interface JointBind {
  bone: Bone;
  local: Quaternion;
  world: Quaternion;
  worldInv: Quaternion;
}

interface Bind {
  joints: JointBind[];
  /** The root part, which `lift` raises. */
  hips: Bone;
  hipsPosition: Vector3;
  /** Model-root up (one metre) in the root part's parent's local space. */
  up: Vector3;
}

// One bind per loaded model: R3F caches the glTF, so a remount must not capture a posed skeleton.
const binds = new WeakMap<Object3D, Bind>();

function capture(root: Object3D, names: readonly string[], rootJoint: string): Bind {
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const bones = new Map<string, Bone>();
  root.traverse((o) => {
    if ((o as Bone).isBone) bones.set(o.name, o as Bone);
  });
  const get = (name: string) => {
    const bone = bones.get(name);
    if (!bone) throw new Error(`characterRig: no "${name}" bone`);
    return bone;
  };
  const joints = names.map((name) => {
    const bone = get(name);
    const world = new Quaternion();
    new Matrix4()
      .multiplyMatrices(rootInv, bone.matrixWorld)
      .decompose(new Vector3(), world, new Vector3());
    return { bone, local: bone.quaternion.clone(), world, worldInv: world.clone().invert() };
  });
  const hips = get(rootJoint);
  const parentToRoot = new Matrix4().multiplyMatrices(rootInv, hips.parent!.matrixWorld);
  const up = new Vector3(0, 1, 0).applyMatrix3(new Matrix3().setFromMatrix4(parentToRoot).invert());
  return { joints, hips, hipsPosition: hips.position.clone(), up };
}

export interface Poser<J extends string = PartJoint> {
  apply(pose: Pose<J>): void;
}

/** A humanoid split-rig character (Mary, Santa, Pip). */
export function createPoser(root: Object3D): Poser;
/** Any rigid-part rig: its posable joints, in pose order, and the root part that `lift` raises. */
export function createPoser<J extends string>(
  root: Object3D,
  names: readonly J[],
  rootJoint: J,
): Poser<J>;
export function createPoser(
  root: Object3D,
  names: readonly string[] = PART_JOINTS,
  rootJoint = 'Hips',
): Poser<string> {
  let bind = binds.get(root);
  if (!bind) {
    bind = capture(root, names, rootJoint);
    binds.set(root, bind);
  }
  const { joints, hips, hipsPosition, up } = bind;
  const turn = new Quaternion();
  const q = new Quaternion();
  let last: Pose<string> | null = null;
  return {
    apply(pose) {
      // Held poses: nothing to do until the key changes.
      if (pose === last) return;
      last = pose;
      for (let i = 0; i < joints.length; i++) {
        const j = joints[i]!;
        const t = pose.joints[names[i]!];
        j.bone.quaternion.copy(j.local);
        if (!t) continue;
        turn.setFromAxisAngle(AXIS.x, (t.x ?? 0) * DEG);
        turn.multiply(q.setFromAxisAngle(AXIS.y, (t.y ?? 0) * DEG));
        turn.multiply(q.setFromAxisAngle(AXIS.z, (t.z ?? 0) * DEG));
        j.bone.quaternion.multiply(j.worldInv).multiply(turn).multiply(j.world);
      }
      hips.position.copy(hipsPosition).addScaledVector(up, pose.lift ?? 0);
    },
  };
}
