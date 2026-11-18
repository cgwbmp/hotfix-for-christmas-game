import { SCRIPT, type Trigger } from '../game/script';
import { translate } from '../i18n/translate';

/** Marker string: CI fails if it appears in a production bundle. */
export const SCRIPT_PAGE_MARKER = '__HOTFIX_DEBUG_PANEL__script';

function describe(t: Trigger): string {
  switch (t.type) {
    case 'goal':
      return `puzzle opened: ${t.station}`;
    case 'solved':
      return `station solved: ${t.station}`;
    case 'solvedCount':
      return `${t.count} station(s) solved`;
    default:
      return t.type;
  }
}

/** `?debug=script` (dev only): the whole script in order, EN beside RU, for review (T-016). */
export function ScriptPage() {
  return (
    <div
      data-marker={SCRIPT_PAGE_MARKER}
      style={{
        height: '100%',
        overflow: 'auto',
        padding: 24,
        font: '14px/1.45 system-ui',
        background: '#fff',
      }}
    >
      <h1>Script review</h1>
      <p>{'{nova}'} renders as the redaction bar until navigation is solved, then as the name.</p>
      {SCRIPT.map((block, i) => (
        <section key={i}>
          <h2 style={{ fontSize: 16, marginTop: 24 }}>{describe(block.trigger)}</h2>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <tbody>
              {block.messages.map((m) => (
                <tr key={m.id} style={{ borderTop: '1px solid #ddd', verticalAlign: 'top' }}>
                  <td style={{ padding: 6, width: 90 }}>
                    <b>{m.sender}</b>
                    <br />
                    <small>
                      {m.kind}, {m.delayMs} ms
                    </small>
                  </td>
                  <td style={{ padding: 6, width: '45%' }}>{translate('en', m.textKey)}</td>
                  <td style={{ padding: 6 }}>{translate('ru', m.textKey)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
