import { useState } from 'react';
import { useStore } from 'zustand';
import { FLOW_STATES } from '../game/flow';
import { gameStore } from '../game/gameStore';
import { STATIONS } from '../game/stations';
import { CABIN, HANGARS, START } from '../world/layout';
import { teleportPlayer } from '../world/player';

/** Marker string: CI fails if it appears in a production bundle (tools/check-bundle.ts). */
export const DEBUG_PANEL_MARKER = '__HOTFIX_DEBUG_PANEL__';

/**
 * Dev-only `?debug` panel (T-007). Exempt from i18n.
 */
export function DebugPanel() {
  const s = useStore(gameStore);
  const [open, setOpen] = useState(true);
  const perfOn = new URLSearchParams(location.search).has('perf');

  const togglePerf = () => {
    const url = new URL(location.href);
    if (perfOn) url.searchParams.delete('perf');
    else url.searchParams.set('perf', '');
    location.href = url.toString();
  };

  return (
    <div data-testid="debug-panel" data-marker={DEBUG_PANEL_MARKER} style={panel}>
      <button onClick={() => setOpen(!open)} style={btn}>
        {open ? 'debug ▾' : 'debug ▸'}
      </button>
      {open && (
        <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
          <label>
            flow{' '}
            <select value={s.flow} onChange={(e) => s.debugSetFlow(e.target.value as never)}>
              {FLOW_STATES.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <div>
            {STATIONS.map((st) => {
              const solved = s.progress.solved.includes(st.id);
              return (
                <label key={st.id} style={{ display: 'block' }}>
                  <input
                    type="checkbox"
                    checked={solved}
                    onChange={() =>
                      solved
                        ? s.markUnsolved(st.id)
                        : s.dispatch({ type: 'stationSolved', id: st.id })
                    }
                  />{' '}
                  {st.id}
                </label>
              );
            })}
          </div>
          <label>
            teleport{' '}
            <select
              value=""
              onChange={(e) => {
                const v = e.target.value;
                const p =
                  v === 'sleigh'
                    ? START
                    : v === 'cabin'
                      ? CABIN.door
                      : HANGARS.find((h) => h.id === v)?.door;
                if (p) teleportPlayer(p.x, p.z);
              }}
            >
              <option value="">…</option>
              <option value="sleigh">sleigh</option>
              <option value="cabin">cabin door</option>
              {HANGARS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.id}
                </option>
              ))}
            </select>
          </label>
          <button
            style={btn}
            onClick={() => STATIONS.forEach((st) => s.addFragment(st.fragmentMessageId))}
          >
            give all fragments
          </button>
          <button style={btn} onClick={() => s.dispatch({ type: 'coldOpenDone' })}>
            skip cold open
          </button>
          <button style={btn} onClick={togglePerf}>
            {perfOn ? 'perf overlay off' : 'perf overlay on'}
          </button>
          <button
            style={btn}
            onClick={() => {
              if (confirm('Reset save?')) s.resetSave();
            }}
          >
            reset save
          </button>
        </div>
      )}
    </div>
  );
}

const panel: React.CSSProperties = {
  position: 'fixed',
  top: 8,
  right: 8,
  zIndex: 1001,
  padding: 8,
  maxHeight: '90vh',
  overflow: 'auto',
  font: '12px/1.3 ui-monospace, monospace',
  color: '#fff',
  background: 'rgba(0,0,0,0.75)',
  borderRadius: 6,
};
const btn: React.CSSProperties = { font: 'inherit', cursor: 'pointer' };
