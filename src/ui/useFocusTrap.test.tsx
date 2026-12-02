// @vitest-environment jsdom
import { act, createElement, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFocusTrap } from './useFocusTrap';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Overlay(props: { onEscape: () => void; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true, { onEscape: props.onEscape });
  return (
    <div ref={ref} role="dialog" tabIndex={-1}>
      {props.children}
    </div>
  );
}

const button = (id: string, extra: Record<string, unknown> = {}) =>
  createElement('button', { key: id, id, type: 'button', ...extra }, id);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  document.body.innerHTML =
    '<div class="corner-controls"><select id="lang"></select></div><button id="opener">open</button><div id="host"></div><div class="phone"><button id="phone">chat</button></div>';
  host = document.getElementById('host') as HTMLDivElement;
  root = createRoot(host);
});

afterEach(() => act(() => root.unmount()));

function press(key: string, shiftKey = false) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, cancelable: true }));
  });
}

const focused = () => document.activeElement?.id;

describe('overlay focus trap (T-080)', () => {
  it('cycles Tab through the overlay, the corner controls and the phone, both ways', () => {
    act(() =>
      root.render(
        createElement(Overlay, { onEscape: () => {} }, [
          button('a'),
          button('b', { disabled: true }),
          button('c'),
        ]),
      ),
    );
    document.getElementById('a')!.focus();
    press('Tab');
    expect(focused()).toBe('c'); // the disabled button is skipped
    press('Tab');
    expect(focused()).toBe('phone');
    press('Tab');
    expect(focused()).toBe('lang'); // wraps to the top of the page's order
    press('Tab');
    expect(focused()).toBe('a');
    press('Tab', true);
    expect(focused()).toBe('lang');
    // The opener on the page is never reached while the overlay is open.
    for (let i = 0; i < 6; i++) {
      press('Tab');
      expect(focused()).not.toBe('opener');
    }
  });

  it('skips SVG images, whose href does not make them focusable', () => {
    act(() =>
      root.render(
        <Overlay onEscape={() => {}}>
          <svg>
            <image href="sprite.webp" />
          </svg>
          <button id="only" type="button">
            only
          </button>
        </Overlay>,
      ),
    );
    document.getElementById('phone')!.focus();
    press('Tab');
    expect(focused()).toBe('lang');
    press('Tab');
    expect(focused()).toBe('only');
  });

  it('visits each control once when the overlay sits inside the phone (the chat thread)', () => {
    const phone = document.querySelector('.phone')!;
    const inner = document.createElement('div');
    phone.prepend(inner);
    const threadRoot = createRoot(inner);
    act(() =>
      threadRoot.render(
        <Overlay onEscape={() => {}}>
          <button id="x" type="button">
            x
          </button>
        </Overlay>,
      ),
    );
    document.getElementById('x')!.focus();
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 3; i++) {
      press('Tab');
      seen.push(focused());
    }
    expect(seen).toEqual(['phone', 'lang', 'x']);
    act(() => threadRoot.unmount());
  });

  it('keeps Tab inside an open prompt (the reset question)', () => {
    act(() =>
      root.render(
        createElement(Overlay, { onEscape: () => {} }, [
          button('board'),
          createElement('div', { key: 'p', role: 'alertdialog' }, [button('no'), button('yes')]),
        ]),
      ),
    );
    document.getElementById('no')!.focus();
    press('Tab');
    expect(focused()).toBe('yes');
    press('Tab');
    expect(focused()).toBe('no');
  });

  it('calls the overlay’s close on Esc', () => {
    const onEscape = vi.fn();
    act(() => root.render(createElement(Overlay, { onEscape }, [button('a')])));
    press('Escape');
    expect(onEscape).toHaveBeenCalledOnce();
  });

  it('gives focus back to the control that opened it', () => {
    document.getElementById('opener')!.focus();
    act(() => root.render(createElement(Overlay, { onEscape: () => {} }, [button('a')])));
    document.getElementById('a')!.focus();
    act(() => root.render(createElement('div')));
    expect(focused()).toBe('opener');
  });

  it('leaves focus on the page when the page had it (Enter at a door keeps working)', () => {
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => root.render(createElement(Overlay, { onEscape: () => {} }, [button('a')])));
    document.getElementById('a')!.focus();
    act(() => root.render(createElement('div')));
    expect(document.activeElement).toBe(document.body);
  });
});
