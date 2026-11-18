import { useState } from 'react';
import { useStore } from 'zustand';
import { PLAYTEST_MARKER, playtest, playtestStore } from './playtest';

/** Playtest builds only: the stats summary on the final card, with a copy button. Not translated. */
export function PlaytestSummary() {
  useStore(playtestStore);
  const [copied, setCopied] = useState(false);
  const text = playtest.summary();
  return (
    <section className="ending-panel" data-marker={PLAYTEST_MARKER} data-testid="playtest-summary">
      <pre style={{ textAlign: 'left', fontSize: 12, overflow: 'auto' }}>{text}</pre>
      <button
        type="button"
        className="hud-button"
        onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      >
        {copied ? 'Copied' : 'Copy results'}
      </button>
    </section>
  );
}
