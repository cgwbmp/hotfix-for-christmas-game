import type { Connector, WeatherStage } from './logic';

const B = (value: number, connector: Connector) => ({ value, connector });

/**
 * Three shield lines and seven batteries (values 1–4, total 18 = 7 + 5 + 6).
 * Line A (7) takes round and square plugs, B (5) square and triangle, C (6) round and triangle.
 * Exactly one way uses every battery (solver, logic.test.ts).
 * Intended solution: A ← 4● 3■ · B ← 2▲ 3▲ · C ← 1● 1● 4▲.
 * Reasoning: A only takes the rounds (4, 1, 1) and the square (3); the only way to
 * make 7 from those is 4● + 3■. The two 1● rounds must then go to C, which needs
 * 4 more: 4▲. B gets the rest, 2▲ + 3▲ = 5. 7 placements, 1–2 minutes.
 */
export const STAGE: WeatherStage = {
  lines: [
    { target: 7, accepts: ['round', 'square'] },
    { target: 5, accepts: ['square', 'triangle'] },
    { target: 6, accepts: ['round', 'triangle'] },
  ],
  batteries: [
    B(4, 'round'),
    B(2, 'triangle'),
    B(3, 'square'),
    B(1, 'round'),
    B(4, 'triangle'),
    B(1, 'round'),
    B(3, 'triangle'),
  ],
};

/** SOLUTION[battery] = line. */
export const SOLUTION: readonly number[] = [0, 1, 0, 2, 2, 2, 1];
