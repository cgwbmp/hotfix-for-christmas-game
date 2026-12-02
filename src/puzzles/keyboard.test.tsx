// @vitest-environment jsdom
import { act, createElement, useRef, type FC } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import comms from './comms';
import engine from './engine';
import filter from './filter';
import giftList from './gift-list';
import { PuzzleKeysContext, useBoardCursor } from './keyboard';
import navigation from './navigation';
import route from './route';
import stabilizers from './stabilizers';
import stealth from './stealth';
import type { ErasedPuzzle, PuzzleViewProps } from './types';
import weather from './weather';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no layout or scrolling.
Element.prototype.scrollTo = () => {};

/** The shell's keyboard wiring (PuzzleOverlay.tsx) around one view, without the game around it. */
function Harness(
  props: PuzzleViewProps<unknown, unknown> & { View: FC<PuzzleViewProps<unknown, unknown>> },
) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const cursor = useBoardCursor(root, stage, !props.solved, () => {});
  const { View } = props;
  return (
    <div
      ref={root}
      tabIndex={-1}
      onKeyDown={cursor.onKeyDown}
      onKeyDownCapture={cursor.onKeyDownCapture}
      onFocus={cursor.onFocus}
    >
      <main ref={stage}>
        <PuzzleKeysContext value={cursor.register}>
          <View state={props.state} dispatch={props.dispatch} solved={props.solved} />
        </PuzzleKeysContext>
      </main>
      <button type="button" data-testid="outside" />
    </div>
  );
}

let host: HTMLDivElement;
let root: Root;
let dispatch: ReturnType<typeof vi.fn<(action: unknown) => void>>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  dispatch = vi.fn<(action: unknown) => void>();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function show(mod: ErasedPuzzle, state = mod.initialState(), solved = false) {
  act(() => root.render(createElement(Harness, { View: mod.View, state, dispatch, solved })));
}

const el = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

/** Focuses a control (the keyboard cursor) and presses a key on it. */
function key(target: HTMLElement | string, k: string, init: KeyboardEventInit = {}) {
  const t = typeof target === 'string' ? el(target) : target;
  act(() => {
    t.focus();
    t.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }),
    );
  });
}

describe('keyboard play dispatches the same actions as the pointer (T-080)', () => {
  it('engine: Enter or Space turns the tile under the cursor', () => {
    show(engine);
    key('tile-0', 'Enter');
    key('tile-0', ' ');
    expect(dispatch.mock.calls).toEqual([
      [{ type: 'rotate', index: 0 }],
      [{ type: 'rotate', index: 0 }],
    ]);
  });

  it('a held Enter acts once, not on every repeat', () => {
    show(engine);
    key('tile-0', 'Enter');
    key('tile-0', 'Enter', { repeat: true });
    key('tile-0', ' ', { repeat: true });
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('keys outside the board (reset, close) keep their own behaviour', () => {
    show(engine);
    key('outside', 'ArrowRight');
    key('outside', 'Enter');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('the first arrow press puts the cursor on the board', () => {
    show(engine);
    key(host.firstElementChild as HTMLElement, 'ArrowDown');
    expect(document.activeElement?.getAttribute('data-testid')).toMatch(/^tile-/);
  });

  it('keys still work when a tapped button went disabled and focus fell to the page', () => {
    show(comms);
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
    });
    expect(document.activeElement?.getAttribute('data-testid')).toMatch(/^symbol-/);
  });

  it('stabilizers: keys 1–4 and Enter press the pads, only on the player’s turn', () => {
    const input = { length: 3, input: [], phase: 'input', misses: 0 };
    show(stabilizers, input);
    key('pad-0', '2');
    key('pad-0', 'Enter');
    expect(dispatch.mock.calls).toEqual([[{ type: 'press', pad: 1 }], [{ type: 'press', pad: 0 }]]);
    dispatch.mockClear();
    show(stabilizers, { ...input, phase: 'watch' });
    key('pad-3', '4');
    key('pad-3', 'Enter');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('gift list: pick a gift, give it to a child; Delete takes it back', () => {
    show(giftList);
    key('gift-2', 'Enter');
    key('child-1', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'place', gift: 2, child: 1 });
    show(giftList, giftList.apply(giftList.initialState(), { type: 'place', gift: 2, child: 1 }));
    key('child-1', 'Delete');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'clear', child: 1 });
  });

  it('stealth: pick a tray mirror, place it, turn it, send it back', () => {
    show(stealth);
    key('tray-mirror-0', 'Enter');
    key('cell-0-0', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'place', index: 0, r: 0, c: 0 });
    show(stealth, stealth.apply(stealth.initialState(), { type: 'place', index: 0, r: 0, c: 0 }));
    key('cell-0-0', ' ');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'flip', index: 0 });
    key('cell-0-0', 'Backspace');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'remove', index: 0 });
  });

  it('route: Enter steps to a neighbouring house; Backspace undoes a step', () => {
    show(route);
    key('house-21', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'extend', cell: 21 });
    const two = route.apply(route.apply(route.initialState(), { type: 'extend', cell: 21 }), {
      type: 'extend',
      cell: 22,
    });
    show(route, two);
    key('house-22', 'Backspace');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'rewind', cell: 21 });
  });

  it('filter: pick a packet, then a bin', () => {
    show(filter);
    key('packet-0', 'Enter');
    key('bin-naughty', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'place', item: 0, bin: 'naughty' });
  });

  it('weather: pick a battery, then a line that takes its plug', () => {
    show(weather);
    key('battery-2', 'Enter');
    key('line-target-2', 'Enter'); // square does not fit round/triangle: refused, no action
    expect(dispatch).not.toHaveBeenCalled();
    key('line-target-0', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'place', battery: 2, line: 0 });
  });

  it('comms: Enter adds a symbol; Backspace clears the last filled slot', () => {
    show(comms);
    key('symbol-3', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'add', symbol: 3 });
    const s = comms.apply(comms.apply(comms.initialState(), { type: 'add', symbol: 3 }), {
      type: 'add',
      symbol: 1,
    });
    show(comms, s);
    key('symbol-0', 'Backspace');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'clear', slot: 1 });
  });

  it('navigation: Enter adds a block; Shift+arrow moves it and the cursor follows; Delete clears', () => {
    show(navigation);
    key('nav-block-F', 'Enter');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'set', slot: 0, block: 'F' });
    show(
      navigation,
      navigation.apply(navigation.initialState(), { type: 'set', slot: 0, block: 'L' }),
    );
    key('nav-slot-0', 'ArrowRight', { shiftKey: true });
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'move', from: 0, to: 1 });
    expect(document.activeElement).toBe(el('nav-slot-1'));
    key('nav-slot-0', 'Delete');
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'clear', slot: 0 });
  });

  it('nothing acts during the success beat', () => {
    show(comms, comms.initialState(), true);
    key(host.firstElementChild as HTMLElement, 'Backspace');
    key(host.firstElementChild as HTMLElement, 'ArrowRight');
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('every puzzle control has an accessible name (T-080)', () => {
  const mods = {
    engine,
    stabilizers,
    giftList,
    stealth,
    route,
    filter,
    weather,
    comms,
    navigation,
  };
  for (const [name, mod] of Object.entries(mods)) {
    it(name, () => {
      show(mod);
      const unnamed = [...host.querySelectorAll('main button')].filter((b) => {
        const label = b.getAttribute('aria-label')?.trim();
        const text = [...b.childNodes]
          .filter((n) => !(n instanceof Element && n.closest('[aria-hidden="true"]')))
          .map((n) => n.textContent ?? '')
          .join('')
          .trim();
        return !label && !text;
      });
      expect(unnamed.map((b) => b.outerHTML.slice(0, 80))).toEqual([]);
    });
  }
});
