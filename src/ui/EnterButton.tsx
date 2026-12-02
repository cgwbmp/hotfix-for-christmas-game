import { useEffect } from 'react';
import { useStore } from 'zustand';
import { enterDoor } from '../game/enter';
import { gameStore } from '../game/gameStore';
import { useT } from '../i18n/useT';
import { proximityStore } from '../world/proximity';
import { EnterIcon } from './icons';

/** "Enter hangar" appears at a door; click, tap or press Enter (T-013). */
export function EnterButton() {
  const t = useT();
  const target = useStore(proximityStore, (s) => s.target);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      const { overlay, phoneOpen } = gameStore.getState().session;
      if (e.key !== 'Enter' || e.repeat || overlay || phoneOpen) return;
      // A focused button handles Enter itself.
      if (document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      enterDoor(target);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target]);

  if (!target) return null;
  return (
    <button
      type="button"
      className="hud-button enter-button"
      data-testid="enter-button"
      onClick={() => enterDoor(target)}
    >
      <EnterIcon />
      {t(target.kind === 'cabin' ? 'ui.enterOffice' : 'ui.enterHangar')}
    </button>
  );
}
