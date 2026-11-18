import type { Note, Score } from './score';

export interface Scheduled {
  track: number;
  note: Note;
  /** Start time on the AudioContext clock, seconds. */
  time: number;
  /** Duration, seconds. */
  dur: number;
}

/**
 * Pure: every note of the looping score that starts in [from, to), for a loop
 * anchored at `origin`. Note times are computed from the origin, never
 * accumulated, so tracks cannot drift apart however long it runs.
 */
export function notesInWindow(score: Score, origin: number, from: number, to: number): Scheduled[] {
  const spb = 60 / score.bpm;
  const loopLen = score.beats * spb;
  const out: Scheduled[] = [];
  if (to <= from) return out;
  const firstLoop = Math.max(0, Math.floor((from - origin) / loopLen));
  const lastLoop = Math.floor((to - origin) / loopLen);
  for (let loop = firstLoop; loop <= lastLoop; loop++) {
    const base = origin + loop * loopLen;
    score.tracks.forEach((t, track) => {
      for (const note of t.notes) {
        const time = base + note.beat * spb;
        if (time >= from && time < to) out.push({ track, note, time, dur: note.dur * spb });
      }
    });
  }
  return out.sort((a, b) => a.time - b.time);
}

/**
 * Lookahead scheduler (Chris Wilson's pattern): a timer wakes it, but note times
 * come from the audio clock. After a stall (background tab), missed notes are
 * skipped rather than played in a burst.
 */
export function createLookahead(opts: {
  score: Score;
  now: () => number;
  play: (s: Scheduled) => void;
  lookahead?: number;
}) {
  const ahead = opts.lookahead ?? 0.1;
  let origin = 0;
  let scheduledUntil = 0;
  return {
    start(at: number) {
      origin = at;
      scheduledUntil = at;
    },
    tick() {
      const now = opts.now();
      const from = Math.max(scheduledUntil, now);
      const to = now + ahead;
      for (const s of notesInWindow(opts.score, origin, from, to)) opts.play(s);
      scheduledUntil = Math.max(scheduledUntil, to);
    },
    origin: () => origin,
  };
}
