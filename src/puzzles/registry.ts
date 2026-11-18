import type { StationId } from '../game/stations';
import type { ErasedPuzzle } from './types';

type Loader = () => Promise<{ default: ErasedPuzzle }>;

/** Puzzles are code-split: each loads when its hangar is entered (T-032). */
const LOADERS: Partial<Record<StationId, Loader>> = {
  engine: () => import('./engine'),
  stabilizers: () => import('./stabilizers'),
  'gift-list': () => import('./gift-list'),
  stealth: () => import('./stealth'),
  route: () => import('./route'),
  filter: () => import('./filter'),
  weather: () => import('./weather'),
  comms: () => import('./comms'),
  navigation: () => import('./navigation'),
};

const demo: Loader = () => import('./demo');

let demoMode = false;
/** e2e/debug: every station opens the one-button demo puzzle (T-014, T-029). */
export function setDemoMode(on: boolean): void {
  demoMode = on;
}

export function loadPuzzle(id: StationId): Promise<ErasedPuzzle> {
  const loader = demoMode ? demo : (LOADERS[id] ?? demo);
  return loader().then((m) => m.default);
}

/** Warms the chunk cache on idle so entering a hangar is instant. */
export function prefetchPuzzles(): void {
  for (const load of Object.values(LOADERS)) void load?.();
}
