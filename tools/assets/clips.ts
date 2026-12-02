/**
 * Stop-motion clips (SPEC "Animation style", src/world/animClock.ts): every shipped animation is
 * resampled onto the stepped clock and its samplers set to STEP, so three.js plays held poses.
 *
 * Duration rule: a clip snaps to a whole number of frames, N = max(1, round(duration × fps)).
 * Frame k (0…N) samples the source at k/N × duration, so a looping clip's first and last poses
 * land exactly on frame boundaries (a 1.033 s walk becomes 12 frames over 1.0 s, not 12.4 frames
 * that drift every loop).
 */
import type { Document, Transform } from '@gltf-transform/core';
import { Quaternion } from 'three';

export type Interpolation = 'LINEAR' | 'STEP' | 'CUBICSPLINE';

export interface Track {
  times: ArrayLike<number>;
  /** Flat output values; for CUBICSPLINE each key is [in-tangent, value, out-tangent]. */
  values: ArrayLike<number>;
  /** Components per key (3 for translation and scale, 4 for rotation). */
  size: number;
  interpolation: Interpolation;
  /** Rotations interpolate on the sphere and stay unit length. */
  rotation: boolean;
}

export function frameCount(duration: number, fps: number): number {
  return Math.max(1, Math.round(duration * fps));
}

/** Source value of `track` at time t (clamped to its key range). */
export function sampleTrack(track: Track, t: number): number[] {
  const { times, values, size, interpolation, rotation } = track;
  const last = times.length - 1;
  const cubic = interpolation === 'CUBICSPLINE';
  const stride = cubic ? size * 3 : size;
  const valueAt = (k: number) =>
    Array.from({ length: size }, (_, c) => values[k * stride + (cubic ? size : 0) + c]!);
  if (t <= times[0]!) return valueAt(0);
  if (t >= times[last]!) return valueAt(last);
  let k = 0;
  while (k < last - 1 && times[k + 1]! <= t) k++;
  const t0 = times[k]!;
  const t1 = times[k + 1]!;
  const dt = t1 - t0;
  const s = dt > 0 ? (t - t0) / dt : 0;
  if (interpolation === 'STEP') return valueAt(k);
  if (cubic) {
    // glTF 2.0 Appendix C: Hermite spline with tangents scaled by the key interval.
    const s2 = s * s;
    const s3 = s2 * s;
    const out = Array.from({ length: size }, (_, c) => {
      const p0 = values[k * stride + size + c]!;
      const m0 = values[k * stride + 2 * size + c]! * dt;
      const p1 = values[(k + 1) * stride + size + c]!;
      const m1 = values[(k + 1) * stride + c]! * dt;
      return (
        (2 * s3 - 3 * s2 + 1) * p0 +
        (s3 - 2 * s2 + s) * m0 +
        (-2 * s3 + 3 * s2) * p1 +
        (s3 - s2) * m1
      );
    });
    if (rotation) {
      const len = Math.hypot(...out);
      return out.map((x) => x / len);
    }
    return out;
  }
  if (rotation) {
    const q = new Quaternion()
      .fromArray(valueAt(k))
      .slerp(new Quaternion().fromArray(valueAt(k + 1)), s);
    return q.toArray();
  }
  const a = valueAt(k);
  const b = valueAt(k + 1);
  return a.map((x, c) => x + (b[c]! - x) * s);
}

/**
 * Resamples a track onto `frames + 1` stepped keys spread over `duration`. Keys land on k / fps;
 * values come from the source at k / frames × duration.
 */
export function stepTrack(track: Track, duration: number, fps: number) {
  const frames = frameCount(duration, fps);
  const times = new Float32Array(frames + 1);
  const values = new Float32Array((frames + 1) * track.size);
  for (let k = 0; k <= frames; k++) {
    times[k] = k / fps;
    values.set(sampleTrack(track, (k / frames) * duration), k * track.size);
  }
  return { times, values };
}

/** gltf-transform step: every animation sampler → whole frames on the `fps` clock, STEP. */
export function stepClips(fps: number): Transform {
  const fn: Transform = (doc: Document) => {
    for (const anim of doc.getRoot().listAnimations()) {
      const samplers = anim.listSamplers();
      let duration = 0;
      for (const s of samplers) {
        const input = s.getInput();
        if (input) duration = Math.max(duration, input.getMax([0])[0]!);
      }
      const rotationSamplers = new Set(
        anim
          .listChannels()
          .filter((c) => c.getTargetPath() === 'rotation')
          .map((c) => c.getSampler()),
      );
      for (const s of samplers) {
        const input = s.getInput();
        const output = s.getOutput();
        if (!input || !output) continue;
        const size = output.getElementSize();
        const el: number[] = [];
        const flat: number[] = [];
        for (let i = 0; i < output.getCount(); i++) flat.push(...output.getElement(i, el));
        const times: number[] = [];
        for (let i = 0; i < input.getCount(); i++) times.push(input.getScalar(i));
        const stepped = stepTrack(
          {
            times,
            values: flat,
            size,
            interpolation: s.getInterpolation(),
            rotation: rotationSamplers.has(s),
          },
          duration,
          fps,
        );
        const buffer = input.getBuffer();
        s.setInput(
          doc.createAccessor().setType('SCALAR').setArray(stepped.times).setBuffer(buffer),
        );
        s.setOutput(
          doc.createAccessor().setType(output.getType()).setArray(stepped.values).setBuffer(buffer),
        );
        s.setInterpolation('STEP');
      }
    }
  };
  Object.defineProperty(fn, 'name', { value: 'stepClips' });
  return fn;
}

/** gltf-transform step: removes every animation (characters ship pose data, not Meshy clips). */
export function stripClips(): Transform {
  const fn: Transform = (doc: Document) => {
    for (const anim of doc.getRoot().listAnimations()) anim.dispose();
  };
  Object.defineProperty(fn, 'name', { value: 'stripClips' });
  return fn;
}
