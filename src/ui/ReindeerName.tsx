import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { revealStore } from '../game/finale';
import { reindeerDisplayName, type StationId } from '../game/stations';
import { useGame } from '../game/useGame';
import type { TextKey } from '../i18n/translate';
import { useT } from '../i18n/useT';
import { nowMs } from '../world/fx';

const WIPE_MS = 2200;

/**
 * The only way UI shows a reindeer's name. Until `navigation` is solved its
 * reindeer renders as a black bar read as "name redacted"; the real name is not
 * in the DOM at all. When it is declassified, the bar wipes away slowly (T-030).
 */
export function ReindeerName({ id }: { id: StationId }) {
  const t = useT();
  // Select a primitive: a fresh object per call would re-render forever.
  const solved = useGame((s) => s.progress.solved.includes(id));
  const name = reindeerDisplayName(id, solved ? [id] : []);
  const revealedAt = useStore(revealStore, (s) => s.revealedAt);
  const [wiping, setWiping] = useState(() => revealedAt !== null && nowMs() - revealedAt < WIPE_MS);

  useEffect(() => {
    if (revealedAt === null || id !== 'navigation') return;
    const left = WIPE_MS - (nowMs() - revealedAt);
    if (left <= 0) return;
    const show = setTimeout(() => setWiping(true), 0);
    const hide = setTimeout(() => setWiping(false), left);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [revealedAt, id]);

  if (name.kind === 'redacted') {
    return (
      <span className="redaction" role="img" aria-label={t('reindeer.redactedLabel')}>
        <span aria-hidden="true" className="redaction-bar" />
      </span>
    );
  }
  if (wiping && id === 'navigation') {
    return (
      <span className="redaction-reveal">
        <span>{t(name.key as TextKey)}</span>
        <span aria-hidden="true" className="redaction-wipe" />
      </span>
    );
  }
  return <span>{t(name.key as TextKey)}</span>;
}
