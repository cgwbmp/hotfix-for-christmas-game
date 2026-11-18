import { playSfx } from '../audio/sfx';
import { prefersReducedMotion } from '../world/animClock';
import { nowMs, worldFx } from '../world/fx';
import type { GameStore } from './store';

/** Delays inside the ~2–3 s reward beat (T-029). Fragment and Snowall's line come from the chat. */
const FLIP_AT_MS = 350;
const HOP_AT_MS = 900;

/**
 * Solving a hangar is visible and audible without text: the plaque flips from
 * ! to a check, the reindeer hops into its happy idle, a music layer fades in
 * (audio engine), then the log fragment and Snowall's reaction arrive (chat).
 * With reduced motion the plaque swaps without the flip and there is no hop.
 */
export function installRewards(store: GameStore): void {
  store.bus.subscribe(({ event }) => {
    const reduced = prefersReducedMotion();
    if (event.type === 'stationSolved') {
      const id = event.id;
      // Future timestamps: the scene holds the old pose until then.
      if (!reduced) {
        worldFx.plaqueFlipAt.set(id, nowMs() + FLIP_AT_MS);
        worldFx.hopAt.set(id, nowMs() + HOP_AT_MS);
      }
      setTimeout(() => playSfx('plaqueFlip'), FLIP_AT_MS);
      setTimeout(() => playSfx('hop'), HOP_AT_MS);
    }
    if (event.type === 'allEightSolved' && !reduced) {
      setTimeout(() => worldFx.plaqueAppearAt.set('navigation', nowMs()), HOP_AT_MS + 600);
    }
  });
}
