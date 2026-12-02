import { useEffect } from 'react';
import type { AudioEngine } from '../audio/engine';
import { registerSfxPlayer } from '../audio/sfx';
import { PATCHES, type SfxId } from '../audio/sfxPatches';
import { renderSfx } from '../audio/synth';
import { useGame } from '../game/useGame';

/** Marker string: CI fails if it appears in a production bundle. */
export const SFX_PAGE_MARKER = '__HOTFIX_DEBUG_PANEL__sfx';

/** Where each sound plays in the game (developer notes for the owner's review). */
const WHERE: Record<SfxId, string> = {
  buzz: 'Phone: a message arrives while the phone is closed (src/audio/audio.ts)',
  pop: 'Phone: a message arrives in the open thread (audio.ts)',
  typing: 'Phone: someone starts typing in the open thread (audio.ts)',
  foot0: "Mary's left foot lands, walk contact key (src/world/Mary.tsx)",
  foot1: "Mary's right foot lands (Mary.tsx)",
  enter: 'Enter a hangar (src/game/enter.ts)',
  door: "Enter Santa's office; Santa steps out at the takeoff (enter.ts, finale.ts)",
  open: 'Any overlay opens: puzzle or approve card (audio.ts)',
  close: 'Puzzle closed by the player: × or Esc (PuzzleOverlay.tsx)',
  click:
    'UI button: phone icon, preview, phone ×, puzzle reset, ending card (Phone, PuzzleOverlay, EndingCard)',
  toggle: 'Unmute, or change language (audio.ts)',
  rotate: 'Engine power (Dasher): turn a wire tile',
  bell0: 'Stabilizers (Dancer): pad 1, lowest (C5). Pads also light up (T-021)',
  bell1: 'Stabilizers: pad 2 (E5)',
  bell2: 'Stabilizers: pad 3 (G5)',
  bell3: 'Stabilizers: pad 4, highest (C6)',
  pickup: 'Pick up or take back a piece: gift, mirror, battery, code slot, program block',
  drop: 'Gift list (Prancer): give a gift to a child',
  mirror: 'Stealth cloak (Vixen): place a mirror',
  flip: 'Stealth cloak: flip a placed mirror',
  step: 'Route map (Comet): draw the path one house further',
  undo: 'Route map: step the path back',
  bin: 'Naughty-or-nice filter (Cupid): drop a card in a bin',
  snap: 'Weather shield (Donner): a battery snaps onto a line',
  tap: 'Comms (Blitzen): add a symbol to the guess',
  guess: 'Comms: send the guess',
  feedback: 'Comms: the reply to a wrong guess (0.3 s after the send)',
  block: 'Navigation (Nova): place or move a command block',
  run: 'Navigation: run the program',
  glide: 'Navigation: the sleigh moves one cell',
  crash: 'Navigation: the sleigh hits an obstacle',
  bonk: 'Refused move: a battery that does not fit, a wrong Dancer pad',
  notYet: 'A wrong answer: filter check, full gift list, program that stops short',
  solve: 'Any puzzle solved (PuzzleOverlay.tsx)',
  plaqueFlip: 'Hangar plaque flips to a check (src/game/rewards.ts)',
  hop: 'The freed reindeer hops, happy (rewards.ts)',
  reveal: "Nova's name is declassified (finale.ts)",
  approve: 'Approve the fix (finale.ts)',
  takeoff: 'Sleigh lift-off, peaks at 9 s of the takeoff (finale.ts)',
};

const IDS = Object.keys(PATCHES) as SfxId[];

/**
 * `?debug=sfx` (dev only): every sound effect with a play button, for the owner's review
 * (T-071). Plays through the game's engine and sfx bus, so mute applies; the music is stopped
 * and the game's own sound hooks are silenced while the page is open.
 */
export function SfxPage({ engine }: { engine: AudioEngine }) {
  useEffect(() => registerSfxPlayer(() => {}), []);
  const muted = useGame((s) => s.settings.muted);
  const setMuted = useGame((s) => s.setMuted);
  const play = (id: SfxId) =>
    void engine.unlock().then(() => {
      engine.dispose();
      engine.playSfx(id);
    });
  const playAll = () => IDS.forEach((id, i) => setTimeout(() => play(id), i * 1200));
  return (
    <div
      data-marker={SFX_PAGE_MARKER}
      style={{
        height: '100%',
        overflow: 'auto',
        padding: 24,
        font: '14px/1.45 system-ui',
        background: '#fff',
      }}
    >
      <h1>Sound effects review</h1>
      <p>
        {IDS.length} sounds, synthesized from the parameters in src/audio/sfxPatches.ts (ADR 0017).
        Levels are matched by a loudness proxy in tiers: soft −30, action −26, event −22 dBFS. The
        game's mute applies here.
      </p>
      <button type="button" onClick={playAll}>
        Play all (1.2 s apart)
      </button>{' '}
      <button type="button" data-testid="sfx-mute" onClick={() => setMuted(!muted)}>
        {muted ? 'Game is muted (saved setting): unmute' : 'Mute'}
      </button>
      <table style={{ borderCollapse: 'collapse', width: '100%', marginTop: 16 }}>
        <tbody>
          {IDS.map((id) => {
            const [gain, voices] = PATCHES[id];
            const x = renderSfx(voices, gain, 48000);
            return (
              <tr key={id} style={{ borderTop: '1px solid #ddd' }}>
                <td style={{ padding: 6, width: 70 }}>
                  <button type="button" data-sfx={id} onClick={() => play(id)}>
                    Play
                  </button>
                </td>
                <td style={{ padding: 6, width: 110 }}>
                  <b>{id}</b>
                </td>
                <td style={{ padding: 6, width: 110 }}>
                  <small>
                    {(x.length / 48000).toFixed(2)} s, {voices.length} voices
                  </small>
                </td>
                <td style={{ padding: 6 }}>{WHERE[id]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
