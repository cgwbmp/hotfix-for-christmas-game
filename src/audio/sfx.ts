import type { SfxId } from './sfxPatches';

/**
 * Sound-effect entry point used by game and puzzle code. The audio engine (T-018)
 * registers the real player; until then, and while audio is locked, calls are no-ops.
 * Hook names are the keys of the patch table (T-071), so an undefined sound is a type error.
 */
export type { SfxId };

/** Dancer's four pads, low to high (stabilizers). */
export const BELLS = ['bell0', 'bell1', 'bell2', 'bell3'] as const satisfies readonly SfxId[];

export interface SfxOptions {
  /** 0–1: adds a little random pitch so repeats don't sound mechanical. */
  variation?: number;
}

type Player = (id: SfxId, options?: SfxOptions) => void;
let player: Player = () => {};

export function registerSfxPlayer(p: Player): void {
  player = p;
}

export function playSfx(id: SfxId, options?: SfxOptions): void {
  player(id, options);
}
