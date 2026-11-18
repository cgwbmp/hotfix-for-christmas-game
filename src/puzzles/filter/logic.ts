/**
 * Naughty-or-nice filter (Cupid): study how Snowall sorted some packets, work out
 * its hidden rule and sort the rest. Rules never use colour (spec: access).
 * Pure logic.
 */
export const SHAPES = ['square', 'circle', 'triangle'] as const;
export const PATTERNS = ['plain', 'striped'] as const;
export const ICONS = ['star', 'bell', 'snowflake'] as const;

/** Three visible features (owner decision 2026-11-18: no dots). */
export interface Packet {
  shape: (typeof SHAPES)[number];
  pattern: (typeof PATTERNS)[number];
  icon: (typeof ICONS)[number];
}

export type Bin = 'nice' | 'naughty';

export interface FilterStage {
  /** Pre-sorted by Snowall, shown in the bins. */
  examples: readonly { packet: Packet; bin: Bin }[];
  /** For the player to sort. */
  items: readonly Packet[];
  rule: (p: Packet) => boolean;
}

export interface FilterState {
  placed: (Bin | null)[];
  /** Wrong count from the last check, or null if never checked since a change. */
  wrong: number | null;
}

export type FilterAction =
  { type: 'place'; item: number; bin: Bin } | { type: 'unplace'; item: number } | { type: 'check' };

export function binOf(stage: FilterStage, p: Packet): Bin {
  return stage.rule(p) ? 'nice' : 'naughty';
}

export function initialState(stage: FilterStage): FilterState {
  return { placed: stage.items.map(() => null), wrong: null };
}

export function wrongCount(stage: FilterStage, s: FilterState): number {
  return stage.items.filter((p, i) => s.placed[i] !== binOf(stage, p)).length;
}

export function apply(stage: FilterStage, s: FilterState, a: FilterAction): FilterState {
  switch (a.type) {
    case 'place':
    case 'unplace': {
      if (a.item < 0 || a.item >= stage.items.length) return s;
      const placed = [...s.placed];
      placed[a.item] = a.type === 'place' ? a.bin : null;
      return { placed, wrong: null };
    }
    case 'check':
      if (s.placed.some((b) => b === null)) return s;
      return { ...s, wrong: wrongCount(stage, s) };
  }
}

/** Solved once a check finds every packet in the right bin. */
export function isSolved(_stage: FilterStage, s: FilterState): boolean {
  return s.wrong === 0;
}

export function deserialize(stage: FilterStage, raw: unknown): FilterState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { placed, wrong } = raw as { placed?: unknown; wrong?: unknown };
  if (!Array.isArray(placed) || placed.length !== stage.items.length) return null;
  if (!placed.every((b) => b === null || b === 'nice' || b === 'naughty')) return null;
  if (wrong !== null && !(Number.isInteger(wrong) && (wrong as number) >= 0)) return null;
  return { placed: [...(placed as (Bin | null)[])], wrong: (wrong as number | null) ?? null };
}

// ---- Validator: the candidate rule set (T-025) -------------------------------

export interface Candidate {
  name: string;
  test: (p: Packet) => boolean;
}

function atoms(): Candidate[] {
  const out: Candidate[] = [];
  for (const v of SHAPES) out.push({ name: `shape=${v}`, test: (p) => p.shape === v });
  for (const v of PATTERNS) out.push({ name: `pattern=${v}`, test: (p) => p.pattern === v });
  for (const v of ICONS) out.push({ name: `icon=${v}`, test: (p) => p.icon === v });
  return out;
}

/**
 * Single attributes and their negations, every AND / OR pair, and every
 * three-part "(a AND b) OR c" / "(a OR b) AND c" built from them.
 */
export function candidateRules(): Candidate[] {
  const base = atoms();
  const lits = [
    ...base,
    ...base.map((a) => ({ name: `NOT ${a.name}`, test: (p: Packet) => !a.test(p) })),
  ];
  const pairs: Candidate[] = [];
  for (let i = 0; i < lits.length; i++)
    for (let j = i + 1; j < lits.length; j++) {
      const a = lits[i]!;
      const b = lits[j]!;
      pairs.push({ name: `(${a.name} AND ${b.name})`, test: (p) => a.test(p) && b.test(p) });
      pairs.push({ name: `(${a.name} OR ${b.name})`, test: (p) => a.test(p) || b.test(p) });
    }
  const out: Candidate[] = [...lits, ...pairs];
  for (const pr of pairs)
    for (const c of lits) {
      out.push({ name: `${pr.name} OR ${c.name}`, test: (p) => pr.test(p) || c.test(p) });
      out.push({ name: `${pr.name} AND ${c.name}`, test: (p) => pr.test(p) && c.test(p) });
    }
  return out;
}

export function allPackets(): Packet[] {
  const out: Packet[] = [];
  for (const shape of SHAPES)
    for (const pattern of PATTERNS) for (const icon of ICONS) out.push({ shape, pattern, icon });
  return out;
}

/** Distinct behaviours (truth tables over every possible packet) of the rules that fit the examples. */
export function fittingBehaviours(stage: FilterStage): Map<string, string[]> {
  const universe = allPackets();
  const out = new Map<string, string[]>();
  for (const c of candidateRules()) {
    if (!stage.examples.every((e) => c.test(e.packet) === (e.bin === 'nice'))) continue;
    const key = universe.map((p) => (c.test(p) ? '1' : '0')).join('');
    out.set(key, [...(out.get(key) ?? []), c.name]);
  }
  return out;
}

/** Distinct sortings of the player's items allowed by rules that fit the examples. */
export function fittingSortings(stage: FilterStage): Set<string> {
  const out = new Set<string>();
  for (const c of candidateRules()) {
    if (!stage.examples.every((e) => c.test(e.packet) === (e.bin === 'nice'))) continue;
    out.add(stage.items.map((p) => (c.test(p) ? 'N' : 'x')).join(''));
  }
  return out;
}
