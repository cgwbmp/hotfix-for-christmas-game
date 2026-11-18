/**
 * Navigation (Nova): order command blocks to steer the sleigh through a grid to
 * the star. Blocks: forward, turn left, turn right, and loop (run the program
 * again from the first slot, once). The program has a fixed number of slots,
 * too few for the route without the loop. Pure logic.
 */
export type Block = 'F' | 'L' | 'R' | 'LOOP';
export const BLOCKS: readonly Block[] = ['F', 'L', 'R', 'LOOP'];

export type Heading = 0 | 1 | 2 | 3; // N E S W

export interface NavStage {
  cols: number;
  rows: number;
  start: { r: number; c: number; heading: Heading };
  goal: { r: number; c: number };
  /** Clouds and chimneys. */
  obstacles: readonly { r: number; c: number }[];
  slots: number;
}

export interface NavState {
  program: (Block | null)[];
  /** Result of the last run, kept until the program changes. */
  lastRun: RunResult | null;
}

export type NavAction =
  | { type: 'set'; slot: number; block: Block }
  | { type: 'clear'; slot: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'run' };

export interface Step {
  r: number;
  c: number;
  heading: Heading;
  /** Slot of the block being executed. */
  slot: number;
}

export interface RunResult {
  steps: Step[];
  outcome: 'goal' | 'crash' | 'short';
  /** Slot of the block where it went wrong (crash), or the last block (short). */
  failSlot: number | null;
}

const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];

export function blocked(stage: NavStage, r: number, c: number): boolean {
  return (
    r < 0 ||
    c < 0 ||
    r >= stage.rows ||
    c >= stage.cols ||
    stage.obstacles.some((o) => o.r === r && o.c === c)
  );
}

/** Runs the program (empty slots are skipped). Stops on the goal or a crash. */
export function run(stage: NavStage, program: readonly (Block | null)[]): RunResult {
  let { r, c, heading } = stage.start;
  const steps: Step[] = [];
  let lastSlot: number | null = null;
  let looped = false;
  for (let slot = 0; slot < program.length; slot++) {
    const b = program[slot];
    if (!b) continue;
    lastSlot = slot;
    if (b === 'LOOP') {
      if (looped) continue;
      looped = true;
      steps.push({ r, c, heading, slot });
      slot = -1;
      continue;
    }
    if (b === 'L') heading = ((heading + 3) % 4) as Heading;
    else if (b === 'R') heading = ((heading + 1) % 4) as Heading;
    else {
      const nr = r + DR[heading]!;
      const nc = c + DC[heading]!;
      if (blocked(stage, nr, nc)) return { steps, outcome: 'crash', failSlot: slot };
      r = nr;
      c = nc;
    }
    steps.push({ r, c, heading, slot });
    if (r === stage.goal.r && c === stage.goal.c) return { steps, outcome: 'goal', failSlot: null };
  }
  return { steps, outcome: 'short', failSlot: lastSlot };
}

export function initialState(stage: NavStage): NavState {
  return { program: Array.from({ length: stage.slots }, () => null), lastRun: null };
}

export function apply(stage: NavStage, s: NavState, a: NavAction): NavState {
  const program = [...s.program];
  const inRange = (i: number) => i >= 0 && i < program.length;
  switch (a.type) {
    case 'set':
      if (!inRange(a.slot) || !BLOCKS.includes(a.block)) return s;
      program[a.slot] = a.block;
      return { program, lastRun: null };
    case 'clear':
      if (!inRange(a.slot) || program[a.slot] === null) return s;
      program[a.slot] = null;
      return { program, lastRun: null };
    case 'move': {
      if (!inRange(a.from) || !inRange(a.to) || a.from === a.to) return s;
      const [b] = program.splice(a.from, 1);
      program.splice(a.to, 0, b ?? null);
      return { program, lastRun: null };
    }
    case 'run':
      return { program, lastRun: run(stage, program) };
  }
}

/** Solved once a run reaches the star. */
export function isSolved(_stage: NavStage, s: NavState): boolean {
  return s.lastRun?.outcome === 'goal';
}

/** Every full-or-shorter program (no gaps) that reaches the star. */
export function solve(stage: NavStage, alphabet: readonly Block[] = BLOCKS): Block[][] {
  const out: Block[][] = [];
  const prog: Block[] = [];
  const rec = () => {
    const r = prog.length > 0 ? run(stage, prog) : null;
    if (r?.outcome === 'goal') {
      // Count only programs in which every block runs before the goal is reached.
      const used = new Set(r.steps.map((x) => x.slot));
      if (prog.every((_, i) => used.has(i))) out.push([...prog]);
      return;
    }
    if (prog.length === stage.slots) return;
    for (const b of alphabet) {
      prog.push(b);
      rec();
      prog.pop();
    }
  };
  rec();
  return out;
}

export function deserialize(stage: NavStage, raw: unknown): NavState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const program = (raw as { program?: unknown }).program;
  if (!Array.isArray(program) || program.length !== stage.slots) return null;
  if (!program.every((b) => b === null || BLOCKS.includes(b as Block))) return null;
  return { program: [...(program as (Block | null)[])], lastRun: null };
}
