# ADR 0017: Sound effects as rendered parameter patches

Status: accepted (owner, 2026-11-20: "all good"). The owner listened on `?debug=sfx` and approved the set, the extra sounds (`notYet`, `pickup` on clears, `toggle` on a language change, `door` at takeoff) and the footstep rate. The checks below are numeric; the owner's listening pass is the only judgement by ear.

## Context

T-071 asks for a complete, cozy SFX set, synthesized from parameters written by Claude (SPEC "Sound"). There are no sample files or third-party sources. The set must have normalised levels, short tails and no harsh highs.

Before this task, 18 effects were a few notes each on the music's synth voices (`playNote`). Several hooks shared one sound (`place`, `pickup`, `step`), and some list items had no hook at all. The JS budget was raised to 430 KB for this task, at 419.6 KB before it, and T-062 still needs headroom.

Vitest runs in `node`, which has no `OfflineAudioContext`. So a levels test can only measure plain maths.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Format | **One effect is `[gain, voices]`.** Each voice is a 9-number tuple, sfxr-style: `[wave, start s, midi, slide semitones, attack s, hold s, decay s, lowpass Hz, amplitude]`.<br>**Waves:** sine, triangle, square, saw, and sample-and-hold noise, whose pitch sets its brightness.<br>**Helpers:** `bell()` (fundamental plus ×2.76 and ×5.4 partials) and `jingle()` (sleigh-bell ticks) generate voices.<br>**Location:** `src/audio/sfxPatches.ts`; the renderer is `renderSfx` in `src/audio/synth.ts`. | Tight data, readable in one file. The renderer sits beside the music synth and reuses `midiToHz`. |
| Rendering | `renderSfx` computes each effect into a `Float32Array` once per sample rate. It is cached as an `AudioBuffer` and played as a buffer source on the engine's existing sfx bus (0.9 → master). `variation` is a random `playbackRate` (±60 cents at 1). | **The test measures exactly what plays.** Headless Chromium rendered `click`, `solve`, `buzz` and `foot0` through Web Audio with peaks equal to the maths (for example `click` 0.3647).<br>**Cost:** effects no longer go through `playNote`; the music synth is unchanged.<br>**Render time** (Node, warm, desktop): median 0.3 ms; the longest are `approve` 10.3, `solve` 7.7, `takeoff` 5.7 and `reveal` 4.4 ms. To keep that off the first solve's frame, the engine pre-renders every effect after unlock, one per 40 ms timer slice starting at 0.5 s (`prerenderSfx`). Phones are not measured (T-061). |
| Hook names | `SfxId` is `keyof typeof PATCHES`, so calling a sound with no patch is a type error. Dancer's pads use the `BELLS` tuple, not a template-string cast.<br>`sfxPatches.test.ts` scans `src/` (outside tests and `src/debug/`):<br>• every quoted name passed to `playSfx` has a patch;<br>• every patch has a call;<br>• nothing casts to `SfxId`.<br>A renamed patch failed the test (checked). | The playback path has no fallback, so there are no missing-sound warnings to emit. ADR 0003 forbids new console warnings anyway. |
| Levels | **Proxy (not LUFS):** a 100 Hz two-pole highpass, then the loudest 50 ms RMS window.<br>**Three tiers:** soft −30, action −26, event −22 dBFS.<br>**Gains:** each patch's gain is derived from the proxy by a one-off script and committed as data (2 significant figures). The test holds each effect within ±1 dB of its tier.<br>**Measured:** every effect is within 0.4 dB. | A short window judges a click and a chime alike, as the ear does for short sounds. The highpass discounts bass that laptop and phone speakers do not play. Tiers keep footsteps under puzzle actions, and those under stingers. The balance against the music is T-072. |
| Cozy limits (tested) | **Ceiling:** every voice is lowpassed (12 dB/octave), capped at 4.5 kHz. Measured: at most 1.2% of the energy is above 6 kHz (`glide`); the test allows 2%.<br>**Peaks:** under 0.5; the highest is 0.37 (`click`).<br>**Tails:** at most 0.65 s; `solve` 1.18, `reveal` 1.0, `approve` 1.25 and `takeoff` 1.5 s are allowed 1.6 s.<br>**Ending:** every buffer ends in silence. | SPEC "cozy"; overlap headroom; short tails. |
| Accessibility | Dancer's pads are C5, E5, G5 and C6. The test measures four rising pitches at least 2.5 semitones apart (FFT resolution; by design 3–5). The pads also light up (T-021), and their visuals are unchanged.<br>Every puzzle sound duplicates feedback that is already on screen. There is no volume setting in the game, only mute, which still applies to every effect (the master gain). Muting is silent; unmuting plays `toggle`. | SPEC "Comfort and access": no puzzle relies on sound alone. |
| Programmatic vs player actions | `click` plays only for the player's own taps on the phone. The cold open and the takeoff open and close the phone without a sound. `close` plays only when the player closes a puzzle, not on the auto-close after a solve, which goes straight to the plaque flip and hop. | Avoids clutter on the story beats. |
| Debug page | `?debug=sfx` on a dev build lists every effect with a Play button, its length, voice count and where it plays, plus "Play all".<br>**Playback:** through the game's engine and sfx bus, so mute applies. The page stops the music (`engine.dispose()`) and silences the game's own hooks while open.<br>**Production:** behind `import.meta.env.DEV`, with the `__HOTFIX_DEBUG_PANEL__` marker. `pnpm check-bundle` passes.<br>**Labels:** literal English, since `src/debug/**` is exempt from the i18n lint rule. | Owner review. |

## The set (39 effects)

| Group | Effect: where it plays |
|---|---|
| Phone | `buzz`: a message while the phone is closed · `pop`: a message in the open thread · `typing`: typing starts in the open thread (`audio.ts`) |
| Forest | `foot0` / `foot1` (two variants plus ±0.3 variation): Mary's contact keys on the 12 FPS walk, once per stepped frame (`Mary.tsx`)<br>`enter`: a hangar (`enter.ts`)<br>`door`: Santa's office, and Santa stepping out 0.4 s into the takeoff<br>`open`: any overlay opens<br>`close`: the player closes a puzzle |
| Interface | `click`: phone icon, preview, phone ×, puzzle reset with its cancel and confirm, and the ending card's buttons (not the final start-over, which reloads the page)<br>`toggle`: unmute, language change |
| Engine | `rotate`: turn a tile |
| Stabilizers | `bell0`–`bell3`: the pads<br>`bonk`: a wrong pad |
| Gift list | `drop`: give a gift<br>`pickup`: take a gift<br>`notYet`: a full but wrong list |
| Stealth | `mirror`: place<br>`flip`: flip<br>`pickup`: remove |
| Route | `step`: extend<br>`undo`: rewind |
| Filter | `bin`: drop a card<br>`notYet`: a check with wrong cards |
| Weather | `snap`: a battery fits<br>`bonk`: refused<br>`pickup`: unplug |
| Comms | `tap`: add a symbol<br>`pickup`: clear a slot<br>`guess`: send<br>`feedback`: the reply to a wrong guess, 0.32 s later |
| Navigation | `block`: place or move<br>`pickup`: clear<br>`run`: start<br>`glide`: each move<br>`crash`: hits something<br>`notYet`: stops short |
| Rewards and finale | `solve`<br>`plaqueFlip`<br>`hop` (reindeer happy)<br>`reveal` (Nova's name)<br>`approve`<br>`takeoff`: starts at 8.4 s so its whoosh peaks at the 9 s lift-off |

Removed: `place` (split into `drop`, `mirror`, `snap`, `bin` and `block`) and `beam` (never called).

## Consequences

- **JS:** 419.6 → 421.3 KB gzip (429,677 → 431,421 bytes, +1.7 KB) for the renderer, the 39 patches and all hooks. The debug page is not shipped.
- **Owner's judgement needed:** sound quality, character and the tier levels against the music. The music mix and ducking are T-072.
- **e2e:** `no missing-sound warnings in e2e` can only be checked in T-089. It is covered now by the type and the unit test.
- **Not run in the game:** the in-game hooks (footsteps, overlay, phone, puzzle actions, takeoff) are covered by typecheck and the hook-scan test only. A headless trace of them was not run, because it is e2e-like work and e2e is deferred to T-089. The planned footstep rate is about 6 per second at full speed (contact keys 0 and 2 at 12 FPS, one key per frame); it has not been measured.
- **The debug page:** shows the saved mute and can toggle it. The first Play can let through a moment of the music's first notes before it stops.
