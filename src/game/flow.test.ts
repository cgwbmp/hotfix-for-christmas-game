import { describe, expect, it } from 'vitest';
import { FLOW_STATES, deriveFlowState, transition, type FlowEvent, type FlowState } from './flow';
import { STATION_IDS, type StationId } from './stations';

const EIGHT = STATION_IDS.filter((id) => id !== 'navigation');

function progress(
  solved: readonly StationId[] = [],
  extra: Partial<Parameters<typeof deriveFlowState>[0]> = {},
) {
  return { solved, coldOpenDone: false, fixApproved: false, ended: false, ...extra };
}

describe('flow transitions', () => {
  const cases: [FlowState, FlowEvent, ReturnType<typeof progress>, FlowState][] = [
    ['boot', { type: 'booted' }, progress(), 'coldOpen'],
    ['coldOpen', { type: 'coldOpenDone' }, progress([], { coldOpenDone: true }), 'explore'],
    ['explore', { type: 'stationSolved', id: 'engine' }, progress(['engine']), 'explore'],
    ['explore', { type: 'stationSolved', id: 'comms' }, progress(EIGHT), 'navigationUnlocked'],
    ['explore', { type: 'allEightSolved' }, progress(EIGHT), 'navigationUnlocked'],
    ['explore', { type: 'allEightSolved' }, progress(['engine']), 'explore'],
    [
      'navigationUnlocked',
      { type: 'stationSolved', id: 'navigation' },
      progress(STATION_IDS),
      'finaleChat',
    ],
    ['navigationUnlocked', { type: 'navigationSolved' }, progress(STATION_IDS), 'finaleChat'],
    ['finaleChat', { type: 'finaleChatDone' }, progress(STATION_IDS), 'approveFix'],
    ['approveFix', { type: 'fixApproved' }, progress(STATION_IDS, { fixApproved: true }), 'ending'],
    ['ending', { type: 'cutsceneDone' }, progress(STATION_IDS, { ended: true }), 'ended'],
  ];
  it.each(cases)('%s + %j → %s', (from, event, p, to) => {
    expect(transition(from, event, p)).toBe(to);
  });

  it('ignores events that do not apply in the current state', () => {
    const all: FlowEvent[] = [
      { type: 'booted' },
      { type: 'coldOpenDone' },
      { type: 'stationSolved', id: 'engine' },
      { type: 'stationSolved', id: 'navigation' },
      { type: 'allEightSolved' },
      { type: 'navigationSolved' },
      { type: 'finaleChatDone' },
      { type: 'fixApproved' },
      { type: 'cutsceneDone' },
    ];
    const valid = new Set(cases.map(([from, e]) => `${from}:${JSON.stringify(e)}`));
    for (const from of FLOW_STATES) {
      for (const event of all) {
        if (valid.has(`${from}:${JSON.stringify(event)}`)) continue;
        // stationSolved for an ordinary station keeps the player exploring.
        if (
          event.type === 'stationSolved' &&
          event.id !== 'navigation' &&
          (from === 'explore' || from === 'navigationUnlocked')
        )
          continue;
        expect(transition(from, event, progress(['engine']))).toBe(from);
      }
    }
  });
});

describe('deriveFlowState (restore from save)', () => {
  it.each<[string, ReturnType<typeof progress>, FlowState]>([
    ['first visit', progress(), 'coldOpen'],
    ['cold open seen', progress([], { coldOpenDone: true }), 'explore'],
    ['some solved', progress(['route', 'engine']), 'explore'],
    ['eight solved', progress(EIGHT), 'navigationUnlocked'],
    ['all nine solved', progress(STATION_IDS), 'finaleChat'],
    ['fix approved', progress(STATION_IDS, { fixApproved: true }), 'ending'],
    ['ended', progress(STATION_IDS, { fixApproved: true, ended: true }), 'ended'],
  ])('%s', (_, p, expected) => {
    expect(deriveFlowState(p)).toBe(expected);
    expect(transition('boot', { type: 'booted' }, p)).toBe(expected);
  });
});
