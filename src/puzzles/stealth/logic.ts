/**
 * Stealth cloak (Vixen): place mirrors to bounce a beam around crates to a sensor.
 * The emitter sits left of a row and fires east; the sensor sits below a column.
 * Pure logic.
 */
export type Dir = 'N' | 'E' | 'S' | 'W';
export type Orientation = '/' | '\\';

export interface Cell {
  r: number;
  c: number;
}

export interface MirrorStage {
  rows: number;
  cols: number;
  emitterRow: number;
  /** The beam must leave the grid downwards from this column. */
  sensorCol: number;
  crates: readonly Cell[];
  mirrorCount: number;
}

export interface PlacedMirror extends Cell {
  o: Orientation;
}

export interface MirrorState {
  /** One entry per mirror; null while it is in the tray. */
  mirrors: (PlacedMirror | null)[];
}

export type MirrorAction =
  | { type: 'place'; index: number; r: number; c: number }
  | { type: 'flip'; index: number }
  | { type: 'remove'; index: number };

const STEP: Record<Dir, Cell> = {
  N: { r: -1, c: 0 },
  E: { r: 0, c: 1 },
  S: { r: 1, c: 0 },
  W: { r: 0, c: -1 },
};

const REFLECT: Record<Orientation, Record<Dir, Dir>> = {
  '/': { E: 'N', N: 'E', W: 'S', S: 'W' },
  '\\': { E: 'S', S: 'E', W: 'N', N: 'W' },
};

export interface Trace {
  /** Cells the beam passes, in order, with the direction it leaves each. */
  cells: { r: number; c: number; out: Dir }[];
  end: 'sensor' | 'crate' | 'edge' | 'loop';
}

export function isCrate(stage: MirrorStage, r: number, c: number): boolean {
  return stage.crates.some((x) => x.r === r && x.c === c);
}

export function trace(stage: MirrorStage, mirrors: readonly (PlacedMirror | null)[]): Trace {
  const at = new Map<string, Orientation>();
  for (const m of mirrors) if (m) at.set(`${m.r},${m.c}`, m.o);
  const cells: Trace['cells'] = [];
  const seen = new Set<string>();
  let r = stage.emitterRow;
  let c = 0;
  let dir: Dir = 'E';
  for (;;) {
    if (r < 0 || c < 0 || r >= stage.rows || c >= stage.cols) {
      const sensor = r === stage.rows && c === stage.sensorCol && dir === 'S';
      return { cells, end: sensor ? 'sensor' : 'edge' };
    }
    if (isCrate(stage, r, c)) return { cells, end: 'crate' };
    const o = at.get(`${r},${c}`);
    if (o) dir = REFLECT[o][dir];
    const key = `${r},${c},${dir}`;
    if (seen.has(key)) return { cells, end: 'loop' };
    seen.add(key);
    cells.push({ r, c, out: dir });
    r += STEP[dir].r;
    c += STEP[dir].c;
  }
}

export function initialState(stage: MirrorStage): MirrorState {
  return { mirrors: Array.from({ length: stage.mirrorCount }, () => null) };
}

export function isSolved(stage: MirrorStage, s: MirrorState): boolean {
  return trace(stage, s.mirrors).end === 'sensor';
}

function free(stage: MirrorStage, s: MirrorState, r: number, c: number, except: number): boolean {
  if (r < 0 || c < 0 || r >= stage.rows || c >= stage.cols || isCrate(stage, r, c)) return false;
  return s.mirrors.every((m, i) => i === except || !m || m.r !== r || m.c !== c);
}

export function apply(stage: MirrorStage, s: MirrorState, a: MirrorAction): MirrorState {
  const mirrors = [...s.mirrors];
  const m = mirrors[a.index];
  if (a.index < 0 || a.index >= mirrors.length) return s;
  switch (a.type) {
    case 'place':
      if (!free(stage, s, a.r, a.c, a.index)) return s;
      mirrors[a.index] = { r: a.r, c: a.c, o: m?.o ?? '/' };
      return { mirrors };
    case 'flip':
      if (!m) return s;
      mirrors[a.index] = { ...m, o: m.o === '/' ? '\\' : '/' };
      return { mirrors };
    case 'remove':
      if (!m) return s;
      mirrors[a.index] = null;
      return { mirrors };
  }
}

/** All mirror layouts (up to the stage's count) that light the sensor. */
export function solve(stage: MirrorStage, maxMirrors = stage.mirrorCount): PlacedMirror[][] {
  const cells: Cell[] = [];
  for (let r = 0; r < stage.rows; r++)
    for (let c = 0; c < stage.cols; c++) if (!isCrate(stage, r, c)) cells.push({ r, c });
  const out: PlacedMirror[][] = [];
  const chosen: PlacedMirror[] = [];
  const rec = (start: number) => {
    if (trace(stage, chosen).end === 'sensor') {
      // Only count layouts where every mirror is actually hit by the beam.
      const hit = new Set(trace(stage, chosen).cells.map((x) => `${x.r},${x.c}`));
      if (chosen.every((m) => hit.has(`${m.r},${m.c}`))) out.push([...chosen]);
    }
    if (chosen.length === maxMirrors) return;
    for (let i = start; i < cells.length; i++) {
      for (const o of ['/', '\\'] as const) {
        chosen.push({ ...cells[i]!, o });
        rec(i + 1);
        chosen.pop();
      }
    }
  };
  rec(0);
  return out;
}

export function deserialize(stage: MirrorStage, raw: unknown): MirrorState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const mirrors = (raw as { mirrors?: unknown }).mirrors;
  if (!Array.isArray(mirrors) || mirrors.length !== stage.mirrorCount) return null;
  let s = initialState(stage);
  for (const [i, m] of mirrors.entries()) {
    if (m === null) continue;
    const { r, c, o } = m as Partial<PlacedMirror>;
    if (!Number.isInteger(r) || !Number.isInteger(c) || (o !== '/' && o !== '\\')) return null;
    const next = apply(stage, s, { type: 'place', index: i, r: r!, c: c! });
    if (next === s) return null;
    s = o === '\\' ? apply(stage, next, { type: 'flip', index: i }) : next;
  }
  return s;
}
