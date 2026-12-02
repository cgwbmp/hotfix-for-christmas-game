import { useStore } from 'zustand';
import { qualityStore } from '../world/quality';
import { perfStore } from './perf';

/** Dev-only `?perf` overlay. Debug UI is exempt from i18n. */
export function PerfOverlay() {
  const p = useStore(perfStore);
  const q = useStore(qualityStore);
  return (
    <pre
      data-testid="perf-overlay"
      style={{
        position: 'fixed',
        top: 8,
        left: 8,
        margin: 0,
        padding: '6px 8px',
        font: '12px/1.4 ui-monospace, monospace',
        color: '#fff',
        background: 'rgba(0,0,0,0.65)',
        borderRadius: 6,
        pointerEvents: 'none',
        zIndex: 1000,
      }}
    >
      {`fps ${p.fps}  frame ${p.frameMs} ms
draw calls ${p.calls}
triangles ${p.triangles}
geometries ${p.geometries}  textures ${p.textures}
DPR cap ${q.dprCap}  soft effects ${q.softEffects ? 'on' : 'off'}`}
      {q.log.length > 0 ? `\nquality: ${q.log.join(' · ')}` : ''}
    </pre>
  );
}
