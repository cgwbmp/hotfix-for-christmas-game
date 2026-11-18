/**
 * Comms (Blitzen): crack a 4-symbol code from the feedback after each guess.
 * 6 symbols; the code has no repeats (friendlier), guesses may repeat. Pure logic.
 */
export const SYMBOLS = 6;
export const LENGTH = 4;

export interface CodeStage {
  code: readonly number[];
}

export interface Guess {
  code: number[];
  /** Right symbol, right place. */
  exact: number;
  /** Right symbol, wrong place. */
  near: number;
}

export interface CodeState {
  current: (number | null)[];
  history: Guess[];
}

export type CodeAction =
  /** Put a symbol in the first empty slot. */
  { type: 'add'; symbol: number } | { type: 'clear'; slot: number } | { type: 'submit' };

export function score(
  code: readonly number[],
  guess: readonly number[],
): { exact: number; near: number } {
  let exact = 0;
  const left = new Map<number, number>();
  const right = new Map<number, number>();
  for (let i = 0; i < LENGTH; i++) {
    if (code[i] === guess[i]) exact++;
    else {
      left.set(code[i]!, (left.get(code[i]!) ?? 0) + 1);
      right.set(guess[i]!, (right.get(guess[i]!) ?? 0) + 1);
    }
  }
  let near = 0;
  for (const [sym, n] of right) near += Math.min(n, left.get(sym) ?? 0);
  return { exact, near };
}

export function initialState(): CodeState {
  return { current: Array.from({ length: LENGTH }, () => null), history: [] };
}

export function apply(stage: CodeStage, s: CodeState, a: CodeAction): CodeState {
  switch (a.type) {
    case 'add': {
      const slot = s.current.indexOf(null);
      if (slot < 0 || a.symbol < 0 || a.symbol >= SYMBOLS) return s;
      const current = [...s.current];
      current[slot] = a.symbol;
      return { ...s, current };
    }
    case 'clear': {
      if (s.current[a.slot] === null || s.current[a.slot] === undefined) return s;
      const current = [...s.current];
      current[a.slot] = null;
      return { ...s, current };
    }
    case 'submit': {
      if (s.current.some((x) => x === null)) return s;
      const code = s.current as number[];
      return {
        current: Array.from({ length: LENGTH }, () => null),
        history: [...s.history, { code: [...code], ...score(stage.code, code) }],
      };
    }
  }
}

export function isSolved(_stage: CodeStage, s: CodeState): boolean {
  return s.history.at(-1)?.exact === LENGTH;
}

/** Every code without repeats. */
export function allCodes(): number[][] {
  const out: number[][] = [];
  const rec = (prefix: number[]) => {
    if (prefix.length === LENGTH) {
      out.push(prefix);
      return;
    }
    for (let x = 0; x < SYMBOLS; x++) if (!prefix.includes(x)) rec([...prefix, x]);
  };
  rec([]);
  return out;
}

/**
 * A simple "always guess something consistent with all feedback so far" player.
 * Returns how many guesses it needs from the given opening.
 */
export function consistentPlayer(stage: CodeStage, opening: readonly number[]): number {
  let candidates = allCodes();
  let guess = [...opening];
  for (let n = 1; n <= 20; n++) {
    const fb = score(stage.code, guess);
    if (fb.exact === LENGTH) return n;
    candidates = candidates.filter((c) => {
      const f = score(c, guess);
      return f.exact === fb.exact && f.near === fb.near;
    });
    guess = candidates[0]!;
  }
  return Infinity;
}

export function deserialize(stage: CodeStage, raw: unknown): CodeState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { current, history } = raw as { current?: unknown; history?: unknown };
  if (!Array.isArray(current) || current.length !== LENGTH || !Array.isArray(history)) return null;
  const sym = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < SYMBOLS;
  if (!current.every((x) => x === null || sym(x))) return null;
  const guesses: Guess[] = [];
  for (const g of history) {
    const code = (g as { code?: unknown })?.code;
    if (!Array.isArray(code) || code.length !== LENGTH || !code.every(sym)) return null;
    // Feedback is recomputed, never trusted from storage.
    guesses.push({ code: [...(code as number[])], ...score(stage.code, code as number[]) });
  }
  return { current: [...(current as (number | null)[])], history: guesses };
}
