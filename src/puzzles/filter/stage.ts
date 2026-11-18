import type { FilterStage, Packet } from './logic';

const P = (shape: Packet['shape'], pattern: Packet['pattern'], icon: Packet['icon']): Packet => ({
  shape,
  pattern,
  icon,
});

/**
 * Snowall's silly but consistent rule: NICE = (round AND striped) OR has a star.
 * Two ways to be nice; colours are decoration and never matter. Among every
 * single feature, negation, AND/OR pair and three-part "(a AND b) OR c" rule,
 * only this one fits the 10 examples (logic.test.ts).
 * Owner decisions 2026-11-18: "striped AND odd dots" was too hard, "round" too
 * easy, "round AND striped" a step up; then no dots, and the picture counts too.
 * Intended solution: items 1, 3 and 4 are NICE (round star, star triangle, round
 * striped bell), the rest NAUGHTY. 6 placements + 1 check.
 */
export const STAGE: FilterStage = {
  rule: (p) => (p.shape === 'circle' && p.pattern === 'striped') || p.icon === 'star',
  examples: [
    { packet: P('square', 'plain', 'star'), bin: 'nice' },
    { packet: P('circle', 'plain', 'snowflake'), bin: 'naughty' },
    { packet: P('circle', 'striped', 'star'), bin: 'nice' },
    { packet: P('square', 'plain', 'bell'), bin: 'naughty' },
    { packet: P('circle', 'striped', 'snowflake'), bin: 'nice' },
    { packet: P('square', 'plain', 'snowflake'), bin: 'naughty' },
    { packet: P('square', 'striped', 'star'), bin: 'nice' },
    { packet: P('square', 'striped', 'bell'), bin: 'naughty' },
    { packet: P('triangle', 'plain', 'bell'), bin: 'naughty' },
    { packet: P('triangle', 'striped', 'snowflake'), bin: 'naughty' },
  ],
  items: [
    P('square', 'striped', 'snowflake'),
    P('circle', 'plain', 'star'),
    P('triangle', 'plain', 'snowflake'),
    P('triangle', 'striped', 'star'),
    P('circle', 'striped', 'bell'),
    P('circle', 'plain', 'bell'),
  ],
};

/** Cosmetic label colours per packet; the rule never depends on them. */
export const DECOR = [
  '#f2c94c',
  '#9fe3ff',
  '#f4a9a0',
  '#b9e0a5',
  '#d9c2f0',
  '#ffd8a8',
  '#cfe8f3',
  '#f7c6d9',
];
