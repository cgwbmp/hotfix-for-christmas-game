import { allEightSolved, type StationId } from './stations';

/** Story beats, in order. */
export const FLOW_STATES = [
  'boot',
  'coldOpen',
  'explore',
  'navigationUnlocked',
  'finaleChat',
  'approveFix',
  'ending',
  'ended',
] as const;

export type FlowState = (typeof FLOW_STATES)[number];

export type FlowEvent =
  | { type: 'booted' }
  | { type: 'coldOpenDone' }
  | { type: 'stationSolved'; id: StationId }
  | { type: 'allEightSolved' }
  | { type: 'navigationSolved' }
  | { type: 'finaleChatDone' }
  | { type: 'fixApproved' }
  | { type: 'cutsceneDone' };

export interface FlowProgress {
  solved: readonly StationId[];
  coldOpenDone: boolean;
  fixApproved: boolean;
  ended: boolean;
}

/**
 * Where a (returning) player resumes. Any saved progress skips the cold open (T-017).
 * A reload during the finale chat resumes the chat; the scheduler only re-sends missing lines.
 */
export function deriveFlowState(p: FlowProgress): FlowState {
  if (p.ended) return 'ended';
  if (p.fixApproved) return 'ending';
  if (p.solved.includes('navigation')) return 'finaleChat';
  if (allEightSolved(p.solved)) return 'navigationUnlocked';
  if (p.coldOpenDone || p.solved.length > 0) return 'explore';
  return 'coldOpen';
}

/** States in which the player walks the forest and can enter hangars. */
export function canEnterStations(state: FlowState): boolean {
  return state === 'explore' || state === 'navigationUnlocked';
}

/**
 * Pure transition. `progress` is the progress after the event's own effect
 * (e.g. the solved list already contains the station from `stationSolved`).
 * Events that do not apply in the current state leave it unchanged.
 */
export function transition(state: FlowState, event: FlowEvent, progress: FlowProgress): FlowState {
  switch (event.type) {
    case 'booted':
      return state === 'boot' ? deriveFlowState(progress) : state;
    case 'coldOpenDone':
      return state === 'coldOpen' ? 'explore' : state;
    case 'stationSolved': {
      if (!canEnterStations(state)) return state;
      if (event.id === 'navigation') return state === 'navigationUnlocked' ? 'finaleChat' : state;
      return allEightSolved(progress.solved) ? 'navigationUnlocked' : 'explore';
    }
    case 'allEightSolved':
      return state === 'explore' && allEightSolved(progress.solved) ? 'navigationUnlocked' : state;
    case 'navigationSolved':
      return state === 'navigationUnlocked' ? 'finaleChat' : state;
    case 'finaleChatDone':
      return state === 'finaleChat' ? 'approveFix' : state;
    case 'fixApproved':
      return state === 'approveFix' ? 'ending' : state;
    case 'cutsceneDone':
      return state === 'ending' ? 'ended' : state;
  }
}
