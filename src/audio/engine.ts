import type { StationId } from '../game/stations';
import { createLookahead } from './scheduler';
import { LOOP_SCORE, baseDetune, type Score } from './score';
import type { SfxId, SfxOptions } from './sfx';
import { playPatch, prerenderSfx } from './sfxPatches';
import { playNote, type Voice } from './synth';

const MAX_VOICES = 24;
const FADE_IN_S = 3;
/** The takeoff's own parts swell in until the sleigh lifts off (9 s, src/world/cutscene.ts). */
const SWELL_S = 9;

export type ContextFactory = () => AudioContext;

/**
 * Web Audio engine (T-018): master → music / sfx buses, one gain per track on a
 * shared clock, mute as master gain 0. Created only on the first user gesture (T-019).
 */
export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private trackGains: GainNode[] = [];
  private voices: Voice[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private layers = new Set<StationId>();
  private muted: boolean;
  private score: Score = LOOP_SCORE;
  scheduler: ReturnType<typeof createLookahead> | null = null;

  constructor(
    private readonly factory: ContextFactory,
    opts: { muted: boolean; layers: readonly StationId[] },
  ) {
    this.muted = opts.muted;
    for (const id of opts.layers) this.layers.add(id);
  }

  get state(): AudioContextState | 'none' {
    return this.ctx?.state ?? 'none';
  }

  /** Called from a user gesture. Creates or resumes the context and starts the music. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const ctx = this.factory();
      this.ctx = ctx;
      this.master = ctx.createGain();
      // Mute applies before any node can sound.
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(ctx.destination);
      this.music = ctx.createGain();
      this.music.gain.value = 0.7;
      this.music.connect(this.master);
      this.sfx = ctx.createGain();
      this.sfx.gain.value = 0.9;
      this.sfx.connect(this.master);
      this.startMusic(LOOP_SCORE);
      prerenderSfx(ctx);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
  }

  private startMusic(score: Score) {
    const ctx = this.ctx!;
    this.score = score;
    for (const g of this.trackGains) g.disconnect();
    this.trackGains = score.tracks.map((t) => {
      const g = ctx.createGain();
      // The takeoff plays everything; the forest loop plays the base plus earned layers.
      const on = score !== LOOP_SCORE || t.id === 'base' || this.layers.has(t.id as StationId);
      g.gain.value = on ? t.gain : 0;
      if (t.id.startsWith('takeoff-')) {
        // Not 0: the scheduler skips tracks whose gain reads 0.
        g.gain.value = 0.001;
        g.gain.setValueAtTime(0.001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(t.gain, ctx.currentTime + SWELL_S);
      }
      g.connect(this.music);
      return g;
    });
    this.scheduler = createLookahead({
      score,
      now: () => ctx.currentTime,
      play: (s) => {
        const track = score.tracks[s.track]!;
        const gain = this.trackGains[s.track]!;
        if (gain.gain.value === 0 && track.id !== 'base' && !this.layers.has(track.id as StationId))
          return;
        this.voices = this.voices.filter((v) => v.end > ctx.currentTime);
        if (this.voices.length >= MAX_VOICES) this.voices.shift()?.stop(s.time);
        const detune =
          track.id === 'base' && score === LOOP_SCORE ? baseDetune(this.layers.size) : 0;
        this.voices.push(
          playNote(
            ctx,
            gain,
            track.instrument,
            s.note.midi,
            s.time,
            s.dur,
            s.note.vel ?? 0.8,
            detune,
          ),
        );
      },
    });
    this.scheduler.start(ctx.currentTime + 0.1);
    if (this.timer) clearInterval(this.timer);
    // The timer only wakes the scheduler; note times come from the audio clock.
    this.timer = setInterval(() => this.scheduler?.tick(), 25);
    this.scheduler.tick();
  }

  /** A station was solved: its instrument fades in. */
  addLayer(id: StationId): void {
    if (this.layers.has(id)) return;
    this.layers.add(id);
    const ctx = this.ctx;
    if (!ctx || this.score !== LOOP_SCORE) return;
    const i = this.score.tracks.findIndex((t) => t.id === id);
    const g = this.trackGains[i];
    const target = this.score.tracks[i]?.gain ?? 0;
    if (!g) return;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(target, ctx.currentTime + FADE_IN_S);
  }

  layerCount(): number {
    return this.layers.size;
  }

  /** The full arrangement for the takeoff cutscene. */
  playTakeoff(score: Score): void {
    if (this.ctx) this.startMusic(score);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  playSfx(id: SfxId, opts?: SfxOptions): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    playPatch(this.ctx, this.sfx, id, opts?.variation ?? 0);
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Background tab: suspend the clock (music stays in sync because all times derive from it). */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => {});
    else void this.ctx.resume().catch(() => {});
  }
}
