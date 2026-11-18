/**
 * Gift list (Prancer): match each child to one gift from picture clues.
 * Children stand in a row (position 0 = leftmost). The number of children is
 * the stage's (`solution.length`). Pure logic.
 */
export type Clue =
  /** Child gets this gift. */
  | { type: 'yes'; child: number; gift: number }
  /** Child does not get this gift. */
  | { type: 'no'; child: number; gift: number }
  /** The gift goes to a child standing right next to `child`. */
  | { type: 'nextTo'; gift: number; child: number }
  /** The child with gift `a` stands somewhere left of the child with gift `b`. */
  | { type: 'leftOf'; a: number; b: number };

export interface GiftStage {
  clues: readonly Clue[];
  /** solution[child] = gift. */
  solution: readonly number[];
}

export interface GiftState {
  /** assign[child] = gift, or null when the child has none yet. */
  assign: (number | null)[];
}

export type GiftAction =
  { type: 'place'; gift: number; child: number } | { type: 'clear'; child: number };

export function initialState(stage: GiftStage): GiftState {
  return { assign: stage.solution.map(() => null) };
}

export function apply(s: GiftState, a: GiftAction): GiftState {
  const n = s.assign.length;
  const assign = [...s.assign];
  if (a.type === 'clear') {
    if (a.child < 0 || a.child >= n) return s;
    assign[a.child] = null;
    return { assign };
  }
  if (a.child < 0 || a.child >= n || a.gift < 0 || a.gift >= n) return s;
  // A gift is in one place: placing it takes it from whoever had it.
  const from = assign.indexOf(a.gift);
  if (from >= 0) assign[from] = null;
  assign[a.child] = a.gift;
  return { assign };
}

export function isFull(s: GiftState): boolean {
  return s.assign.every((g) => g !== null);
}

export function isSolved(stage: GiftStage, s: GiftState): boolean {
  return s.assign.every((g, i) => g === stage.solution[i]);
}

function childOf(perm: readonly number[], gift: number): number {
  return perm.indexOf(gift);
}

export function satisfies(perm: readonly number[], clue: Clue): boolean {
  switch (clue.type) {
    case 'yes':
      return perm[clue.child] === clue.gift;
    case 'no':
      return perm[clue.child] !== clue.gift;
    case 'nextTo':
      return Math.abs(childOf(perm, clue.gift) - clue.child) === 1;
    case 'leftOf':
      return childOf(perm, clue.a) < childOf(perm, clue.b);
  }
}

export function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((p) =>
    Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]),
  );
}

/** Every assignment consistent with all clues. */
export function solutions(stage: GiftStage): number[][] {
  return permutations(stage.solution.length).filter((p) =>
    stage.clues.every((c) => satisfies(p, c)),
  );
}

/**
 * How a careful player gets there: repeatedly fill any child with only one
 * possible gift, or any gift with only one possible child. Returns how many
 * placements each round could make (one entry per round), or null if this
 * simple reasoning gets stuck. Only "yes" and "no" clues are modelled.
 */
export function deductionRounds(stage: GiftStage): number[] | null {
  const n = stage.solution.length;
  const possible = Array.from({ length: n }, () => new Set(Array.from({ length: n }, (_, g) => g)));
  for (const c of stage.clues) {
    if (c.type === 'no') possible[c.child]!.delete(c.gift);
    if (c.type === 'yes') possible[c.child] = new Set([c.gift]);
  }
  const fixed = new Map<number, number>();
  const rounds: number[] = [];
  while (fixed.size < n) {
    const found = new Map<number, number>();
    for (let ch = 0; ch < n; ch++) {
      if (fixed.has(ch)) continue;
      const left = [...possible[ch]!].filter((g) => ![...fixed.values()].includes(g));
      if (left.length === 1) found.set(ch, left[0]!);
    }
    for (let g = 0; g < n; g++) {
      if ([...fixed.values()].includes(g)) continue;
      const who = [...Array(n).keys()].filter((ch) => !fixed.has(ch) && possible[ch]!.has(g));
      if (who.length === 1) found.set(who[0]!, g);
    }
    if (found.size === 0) return null;
    for (const [ch, g] of found) fixed.set(ch, g);
    rounds.push(found.size);
  }
  return rounds;
}

export function deserialize(stage: GiftStage, raw: unknown): GiftState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const n = stage.solution.length;
  const assign = (raw as { assign?: unknown }).assign;
  if (!Array.isArray(assign) || assign.length !== n) return null;
  const ok = assign.every((g) => g === null || (Number.isInteger(g) && g >= 0 && g < n));
  const used = assign.filter((g) => g !== null);
  if (!ok || new Set(used).size !== used.length) return null;
  return { assign: [...(assign as (number | null)[])] };
}
