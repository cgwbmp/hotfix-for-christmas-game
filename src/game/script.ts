import type { TextKey } from '../i18n/translate';
import { STATION_IDS, type StationId } from './stations';

/** Who a chat message comes from. `system` lines and log fragments render differently. */
export type Sender = 'santa' | 'pip' | 'snowall' | 'mary' | 'system';
export type MessageKind = 'text' | 'system' | 'fragment';

export interface ScriptMessage {
  id: string;
  sender: Sender;
  textKey: TextKey;
  /** Wait before delivery; the typing indicator shows meanwhile (system lines: no indicator). */
  delayMs: number;
  kind: MessageKind;
}

/**
 * When a block plays. `goal` plays the first time a puzzle opens; the others
 * follow story events (T-005). `solvedCount` fires when that many stations are solved.
 */
export type Trigger =
  | { type: 'coldOpen' }
  | { type: 'goal'; station: StationId }
  | { type: 'solved'; station: StationId }
  | { type: 'solvedCount'; count: number }
  | { type: 'allEightSolved' }
  | { type: 'finale' }
  | { type: 'fixApproved' };

export interface ScriptBlock {
  trigger: Trigger;
  messages: ScriptMessage[];
}

const msg = (
  id: string,
  sender: Sender,
  delayMs: number,
  kind: MessageKind = 'text',
  textKey: string = `msg.${id}`,
): ScriptMessage => ({ id, sender, textKey: textKey as TextKey, delayMs, kind });

/** Reading pace for typing delays: short lines quick, long lines a little longer. */
export const SCRIPT: readonly ScriptBlock[] = [
  {
    trigger: { type: 'coldOpen' },
    messages: [
      msg('coldOpen.added', 'system', 600, 'system'),
      msg('coldOpen.santa', 'santa', 1400),
      msg('coldOpen.pip', 'pip', 1600),
      msg('coldOpen.snowall', 'snowall', 1800),
      msg('coldOpen.pipHint', 'pip', 1500),
    ],
  },
  ...STATION_IDS.map((station) => ({
    trigger: { type: 'goal', station } as const,
    messages: [msg(`goal.${station}`, 'pip', 400, 'text', `goal.${station}`)],
  })),
  ...STATION_IDS.map((station) => ({
    trigger: { type: 'solved', station } as const,
    messages: [
      msg(`fragment.${station}`, 'system', 900, 'fragment', `fragment.${station}`),
      msg(`react.${station}`, 'snowall', 1300, 'text', `react.${station}`),
    ],
  })),
  {
    trigger: { type: 'solvedCount', count: 1 },
    messages: [msg('gag.pipName', 'pip', 1800), msg('gag.snowallName', 'snowall', 1600)],
  },
  {
    trigger: { type: 'solvedCount', count: 4 },
    messages: [msg('gag.santaGuess', 'santa', 1800), msg('gag.snowallGuess', 'snowall', 1500)],
  },
  {
    trigger: { type: 'allEightSolved' },
    messages: [msg('unlock.pip', 'pip', 1600), msg('unlock.snowall', 'snowall', 1400)],
  },
  {
    trigger: { type: 'finale' },
    messages: [
      msg('finale.pipNova', 'pip', 1800),
      msg('finale.santa', 'santa', 1800),
      msg('finale.pipOwn', 'pip', 2200),
      msg('finale.santaHug', 'santa', 1400),
      msg('finale.maryHug', 'mary', 800),
      msg('finale.snowallHug', 'snowall', 1200),
      msg('finale.pipFix', 'pip', 2000),
    ],
  },
  {
    trigger: { type: 'fixApproved' },
    messages: [msg('ending.snowall', 'snowall', 700), msg('ending.santa', 'santa', 900)],
  },
];

export const ALL_MESSAGES: readonly ScriptMessage[] = SCRIPT.flatMap((b) => b.messages);
const BY_ID = new Map(ALL_MESSAGES.map((m) => [m.id, m]));

export function getMessage(id: string): ScriptMessage | undefined {
  return BY_ID.get(id);
}

export function blockFor(match: (t: Trigger) => boolean): ScriptBlock | undefined {
  return SCRIPT.find((b) => match(b.trigger));
}

/** The text placeholder that renders the lead reindeer's name, or its redaction. */
export const NOVA_PARAM = 'nova';
