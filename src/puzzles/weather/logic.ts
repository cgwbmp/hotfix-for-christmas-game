/**
 * Weather shield (Donner): put batteries on lines so each line reaches exactly
 * its target charge. Each battery has a connector shape; each line accepts
 * two of the three shapes. Every battery must be used. Pure logic.
 */
export type Connector = 'round' | 'square' | 'triangle';

export interface Battery {
  value: number;
  connector: Connector;
}

export interface Line {
  target: number;
  accepts: readonly Connector[];
}

export interface WeatherStage {
  lines: readonly Line[];
  batteries: readonly Battery[];
}

export interface WeatherState {
  /** assign[battery] = line index, or null when in the tray. */
  assign: (number | null)[];
}

export type WeatherAction =
  { type: 'place'; battery: number; line: number } | { type: 'unplace'; battery: number };

export function initialState(stage: WeatherStage): WeatherState {
  return { assign: stage.batteries.map(() => null) };
}

export function charge(stage: WeatherStage, s: WeatherState, line: number): number {
  return stage.batteries.reduce((sum, b, i) => (s.assign[i] === line ? sum + b.value : sum), 0);
}

export function fits(stage: WeatherStage, battery: number, line: number): boolean {
  const b = stage.batteries[battery];
  const l = stage.lines[line];
  return !!b && !!l && l.accepts.includes(b.connector);
}

export function apply(stage: WeatherStage, s: WeatherState, a: WeatherAction): WeatherState {
  if (a.battery < 0 || a.battery >= stage.batteries.length) return s;
  const assign = [...s.assign];
  if (a.type === 'unplace') {
    if (assign[a.battery] === null) return s;
    assign[a.battery] = null;
    return { assign };
  }
  if (!fits(stage, a.battery, a.line)) return s;
  assign[a.battery] = a.line;
  return { assign };
}

export function isSolved(stage: WeatherStage, s: WeatherState): boolean {
  return (
    s.assign.every((l) => l !== null) &&
    stage.lines.every((l, i) => charge(stage, s, i) === l.target)
  );
}

/** Every complete assignment that solves the stage (exhaustive). */
export function solve(stage: WeatherStage): number[][] {
  const out: number[][] = [];
  const n = stage.batteries.length;
  const assign: number[] = [];
  const rec = (i: number) => {
    if (i === n) {
      const s = { assign: [...assign] };
      if (isSolved(stage, s)) out.push([...assign]);
      return;
    }
    for (let l = 0; l < stage.lines.length; l++) {
      if (!fits(stage, i, l)) continue;
      assign.push(l);
      rec(i + 1);
      assign.pop();
    }
  };
  rec(0);
  return out;
}

export function deserialize(stage: WeatherStage, raw: unknown): WeatherState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const assign = (raw as { assign?: unknown }).assign;
  if (!Array.isArray(assign) || assign.length !== stage.batteries.length) return null;
  for (const [i, l] of assign.entries()) {
    if (l === null) continue;
    if (!Number.isInteger(l) || !fits(stage, i, l as number)) return null;
  }
  return { assign: [...(assign as (number | null)[])] };
}
