import { describe, expect, it } from 'vitest';
import { AudioEngine } from './engine';

/** A minimal fake AudioContext that records the order of node creation and gain values. */
function fakeContext(log: string[]) {
  const param = (v = 1) => ({
    value: v,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {},
  });
  const node = () => ({ connect() {}, disconnect() {} });
  const gains: { gain: ReturnType<typeof param> }[] = [];
  const ctx = {
    currentTime: 0,
    state: 'running',
    sampleRate: 44100,
    destination: node(),
    createGain() {
      const g = { ...node(), gain: param(1) };
      gains.push(g);
      return g;
    },
    createOscillator() {
      log.push(`source while master=${gains[0]?.gain.value}`);
      return { ...node(), type: 'sine', frequency: param(440), start() {}, stop() {} };
    },
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', frequency: param(1000) }),
    createBufferSource() {
      log.push(`source while master=${gains[0]?.gain.value}`);
      return { ...node(), buffer: null, start() {}, stop() {} };
    },
    createBuffer: (_c: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
      sampleRate: 44100,
    }),
    resume: async () => {},
    suspend: async () => {},
  };
  return { ctx, gains };
}

describe('audio engine', () => {
  it('applies a saved mute before any sound source exists', async () => {
    const log: string[] = [];
    const { ctx, gains } = fakeContext(log);
    const engine = new AudioEngine(() => ctx as unknown as AudioContext, {
      muted: true,
      layers: [],
    });
    await engine.unlock();
    expect(gains[0]!.gain.value).toBe(0);
    ctx.currentTime = 2;
    engine.playSfx('tap');
    (engine as unknown as { scheduler: { tick(): void } }).scheduler.tick();
    expect(log.length).toBeGreaterThan(1);
    expect(log.every((l) => l === 'source while master=0')).toBe(true);
    engine.dispose();
  });

  it('starts with the layers progress already earned', async () => {
    const { ctx } = fakeContext([]);
    const engine = new AudioEngine(() => ctx as unknown as AudioContext, {
      muted: false,
      layers: ['engine', 'comms'],
    });
    await engine.unlock();
    expect(engine.layerCount()).toBe(2);
    engine.addLayer('route');
    engine.addLayer('route');
    expect(engine.layerCount()).toBe(3);
    engine.dispose();
  });
});
