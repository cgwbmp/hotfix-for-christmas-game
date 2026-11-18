import type { InstrumentId } from './score';

/** Small synth patches built from Web Audio nodes; nothing is downloaded (T-018). */

export function midiToHz(midi: number, detuneCents = 0): number {
  return 440 * 2 ** ((midi - 69 + detuneCents / 100) / 12);
}

export interface Voice {
  stop(at: number): void;
  end: number;
}

function env(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  a: number,
  peak: number,
  d: number,
  s: number,
  rel: number,
  end: number,
): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * s), t + a + d);
  g.gain.setValueAtTime(Math.max(0.0002, peak * s), end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
  g.connect(dest);
  return g;
}

let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (seed / 0x7fffffff) * 2 - 1;
  }
  noiseBuffer = b;
  return b;
}

/** Plays one note on an instrument. Returns a handle for voice stealing. */
export function playNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  instrument: InstrumentId,
  midi: number,
  t: number,
  dur: number,
  vel: number,
  detune = 0,
): Voice {
  const hz = midiToHz(midi, detune);
  const nodes: AudioScheduledSourceNode[] = [];
  const osc = (type: OscillatorType, f: number, out: AudioNode) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(out);
    nodes.push(o);
    return o;
  };
  let end = t + dur;
  switch (instrument) {
    case 'pluck': {
      const g = env(ctx, dest, t, 0.005, vel * 0.5, 0.25, 0.15, 0.2, t + Math.min(dur, 0.4));
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(hz * 6, t);
      f.frequency.exponentialRampToValueAtTime(hz * 1.2, t + 0.3);
      f.connect(g);
      osc('triangle', hz, f);
      end = t + Math.min(dur, 0.4) + 0.2;
      break;
    }
    case 'bell':
    case 'marimba': {
      const ratio = instrument === 'bell' ? 3.5 : 4;
      const decay = instrument === 'bell' ? 1.2 : 0.35;
      const g = env(ctx, dest, t, 0.003, vel * 0.4, decay, 0.001, 0.05, t + decay);
      const carrier = osc('sine', hz, g);
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(hz * (instrument === 'bell' ? 2 : 1), t);
      modGain.gain.exponentialRampToValueAtTime(1, t + decay);
      modGain.connect(carrier.frequency);
      osc('sine', hz * ratio, modGain);
      end = t + decay + 0.05;
      break;
    }
    case 'pad':
    case 'choir': {
      const g = env(ctx, dest, t, 0.4, vel * 0.18, 0.5, 0.8, 0.6, t + dur);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = instrument === 'pad' ? 1400 : 900;
      f.connect(g);
      for (const cents of [-7, 7])
        osc(instrument === 'pad' ? 'sawtooth' : 'triangle', midiToHz(midi, detune + cents), f);
      end = t + dur + 0.6;
      break;
    }
    case 'bass': {
      const g = env(ctx, dest, t, 0.01, vel * 0.5, 0.2, 0.5, 0.1, t + dur);
      osc('triangle', hz, g);
      end = t + dur + 0.1;
      break;
    }
    case 'lead': {
      const g = env(ctx, dest, t, 0.03, vel * 0.18, 0.2, 0.6, 0.15, t + dur);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2200;
      f.connect(g);
      osc('square', hz, f);
      end = t + dur + 0.15;
      break;
    }
    case 'hat':
    case 'sleighbells': {
      const g = env(
        ctx,
        dest,
        t,
        0.001,
        vel * (instrument === 'hat' ? 0.25 : 0.2),
        0.05,
        0.001,
        0.02,
        t + 0.06,
      );
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = instrument === 'hat' ? 7000 : 5000;
      f.connect(g);
      const src = ctx.createBufferSource();
      src.buffer = noise(ctx);
      src.connect(f);
      nodes.push(src);
      end = t + 0.1;
      break;
    }
  }
  for (const node of nodes) {
    node.start(t);
    node.stop(end + 0.05);
  }
  return {
    end,
    stop(at: number) {
      for (const node of nodes) {
        try {
          node.stop(at);
        } catch {
          // Already stopped.
        }
      }
    },
  };
}
