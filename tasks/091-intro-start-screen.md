# T-091 Intro start screen: Snowall's "I'm not Santa" check

Phase: 3 · Depends on: T-017, T-019, T-059, T-080 · Spec: "How a session goes" step 1, "Comfort and access"

## Goal

The owner's request (2026-12-01): "can we create intro sceen "start game" (but make funnier, suggest a few ideas first). then it would be a first click ad music will play on itro animation". The owner picked the "Snowall CAPTCHA" idea.

## Do

- A start card over the game on every page load: "SNOWALL SECURITY v1.0", "Please confirm you are not a bearded intruder.", a big "☐ I'm not Santa" checkbox button, the game title, and a "Protected by Snowall™" footer, in en and ru.
- The click ticks the box, shows "Access granted. Probably." for about a second, unlocks audio in the same handler, then starts the cold open with music. A returning player goes straight to play.
- Nothing in the cold open starts before the click. If the forest is not ready, the granted line holds until it is.
- Accessibility: a labelled dialog, focus on the button and trapped in the card, Esc harmless, contrast of at least 4.5:1, reduced motion, and the granted line announced.
- Test id `intro-start` and a dev and e2e hook past the card. Unit tests for the state transitions.
- ADR 0021, a dated SPEC note, stills in `docs/art/intro/`, and the e2e specs to update listed in T-089. No e2e is run here.

## Acceptance

- [x] The card shows on every load, with the language picker and mute usable on it. The click unlocks audio: context `none` before, `running` after, and a saved mute stays muted. The "Tap for sound" hint does not show.
- [x] Nothing in the cold open starts before the click: no chat line and no buzz. Walking is enabled 11.7 s after the click (SwiftShader), and the cold-open camera path is unchanged.
- [x] A returning player gets the same card, then play with no cold open.
- [x] Keyboard (Tab cycle, Enter, Space, Esc), the live granted line, reduced motion and contrast are checked in Chromium (ADR 0021).
- [x] `pnpm check`, `pnpm build`, `pnpm check-size` (431.2 KB), `pnpm check-assets` and `pnpm check-bundle` pass.
- [ ] The owner listens: the music starts with the click and plays into the cold open.
- [ ] The owner answers ADR 0021's open questions and proofreads the RU text (T-084).
- [ ] T-089 updates and runs the specs listed there.
