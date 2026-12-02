import { Document } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { frameCount, sampleTrack, stepClips, stepTrack, stripClips, type Track } from './clips';

const linear = (times: number[], values: number[], size = 1): Track => ({
  times,
  values,
  size,
  interpolation: 'LINEAR',
  rotation: false,
});

describe('stepped clips', () => {
  it('snaps durations to whole frames, at least one', () => {
    expect(frameCount(1.033, 12)).toBe(12);
    expect(frameCount(1.0, 12)).toBe(12);
    expect(frameCount(0.5, 12)).toBe(6);
    expect(frameCount(0.01, 12)).toBe(1);
  });

  it('stretches a 1.033 s loop onto 12 frames whose last key is the source end', () => {
    const track = linear([0, 1.033], [0, 1.033]);
    const { times, values } = stepTrack(track, 1.033, 12);
    expect(times).toHaveLength(13);
    expect(times[12]).toBeCloseTo(1, 6);
    times.forEach((t, k) => expect(t).toBeCloseTo(k / 12, 6));
    expect(values[0]).toBeCloseTo(0, 6);
    expect(values[6]).toBeCloseTo(1.033 / 2, 5);
    expect(values[12]).toBeCloseTo(1.033, 5);
  });

  it('samples LINEAR, STEP and CUBICSPLINE sources', () => {
    expect(sampleTrack(linear([0, 1], [0, 10]), 0.25)).toEqual([2.5]);
    expect(sampleTrack({ ...linear([0, 1], [0, 10]), interpolation: 'STEP' }, 0.9)).toEqual([0]);
    // Cubic with zero tangents eases: halfway is exactly halfway, a quarter is below linear.
    const cubic: Track = { ...linear([0, 1], [0, 0, 0, 0, 10, 0]), interpolation: 'CUBICSPLINE' };
    expect(sampleTrack(cubic, 0.5)[0]).toBeCloseTo(5, 6);
    expect(sampleTrack(cubic, 0.25)[0]!).toBeLessThan(2.5);
    // Clamped outside the key range.
    expect(sampleTrack(linear([0.5, 1], [3, 4]), 0)).toEqual([3]);
    expect(sampleTrack(linear([0.5, 1], [3, 4]), 2)).toEqual([4]);
  });

  it('slerps rotations and keeps them unit length', () => {
    const s = Math.SQRT1_2;
    const rot: Track = { ...linear([0, 1], [0, 0, 0, 1, 0, s, 0, s], 4), rotation: true };
    const q = sampleTrack(rot, 0.5);
    expect(Math.hypot(...q)).toBeCloseTo(1, 6);
    // Halfway to 90° about y is 45° about y.
    expect(q[1]).toBeCloseTo(Math.sin(Math.PI / 8), 6);
    expect(q[3]).toBeCloseTo(Math.cos(Math.PI / 8), 6);
  });

  it('rewrites every sampler in a document to STEP on the clock', async () => {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const node = doc.createNode('Hips');
    doc.createScene().addChild(node);
    const input = doc
      .createAccessor()
      .setType('SCALAR')
      .setArray(new Float32Array([0, 1.033]))
      .setBuffer(buffer);
    const output = doc
      .createAccessor()
      .setType('VEC3')
      .setArray(new Float32Array([0, 0, 0, 1, 2, 3]))
      .setBuffer(buffer);
    const sampler = doc
      .createAnimationSampler()
      .setInput(input)
      .setOutput(output)
      .setInterpolation('LINEAR');
    const channel = doc
      .createAnimationChannel()
      .setTargetNode(node)
      .setTargetPath('translation')
      .setSampler(sampler);
    doc.createAnimation('walk').addSampler(sampler).addChannel(channel);

    await doc.transform(stepClips(12));

    const s = doc.getRoot().listAnimations()[0]!.listSamplers()[0]!;
    expect(s.getInterpolation()).toBe('STEP');
    expect(s.getInput()!.getCount()).toBe(13);
    expect(s.getInput()!.getScalar(12)).toBeCloseTo(1, 6);
    expect(s.getOutput()!.getElement(12, [])).toEqual([1, 2, 3]);
  });

  it('strips clips', async () => {
    const doc = new Document();
    doc.createAnimation('meshy-walk');
    await doc.transform(stripClips());
    expect(doc.getRoot().listAnimations()).toHaveLength(0);
  });
});
