# ADR 0019: Accessibility: keyboard play, focus, screen readers, colour, contrast, zoom

Status: accepted (owner, 2026-11-20). Built on the owner's decisions of 2026-11-20: keyboard play in all nine puzzles; no axe-core and no e2e until T-089. The owner accepted all three choices at the end of this file on 2026-11-20: Esc leaves the approve card, a held piece shows a dashed ink outline, and the keys hint appears with chat previews kept quiet while a puzzle is open. Stills are in `docs/art/t080/`.

## Context

The spec's comfort rules are: nothing relies on colour alone or sound alone, a mute button is always there, and nothing flashes. T-080 adds a WCAG 2.1 AA bar for everything outside the 3D canvas.

Before this task:
- Every puzzle piece was already a `<button>` with a label, and Tab reached them all. There were no arrow keys, though, and several pointer-only actions had no key at all:
  - gift list: taking a gift back;
  - stealth: removing a mirror, moving one, and Space;
  - navigation: reordering blocks.
- Overlays: the puzzle shell trapped Tab and closed on Esc, but focus did not return to the control that opened it. The approve and ending cards had no trap and no Esc.
- Focus rings: only reset and close had ADR 0014's ink-and-gold ring. On the cream boards the plain gold ring measured about 1.8:1.

The constraints:
- Pointer and touch behaviour, test ids, roles and flows stay unchanged.
- `logic.ts` and `stage.ts` stay untouched.
- The JS stays lean.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| The cursor | **Keyboard focus is the cursor.** Arrow keys move it between the board's enabled controls by their place on screen (`nextInDirection` in `src/ui/spatial.ts`). Pieces in line with the current one come first, nearest first; then the nearest other piece. There is no wrap-around. Enter or Space calls `.click()` on the piece under the cursor. | One shared mechanism for all nine boards, with no per-puzzle grid maps. A key runs the same handler a tap runs (`onClick`), so the action, the sound, the haptic and the local selection are the same by construction. Disabled pieces (fixed engine tiles, full palettes, a running program) are skipped. |
| Shared code | `useBoardCursor` (`src/puzzles/keyboard.ts`) is one key handler on the overlay. Views add their own keys with `usePuzzleKeys`, or with an `onKeyDown` on the control a pointer drags. | The views gained 10 to 30 lines each; the shell owns the rest. |
| Where keys count | Only with focus on the overlay itself, on the board, or on the page body while a puzzle is open (after a tapped button went disabled). Never in the phone, the corner controls, the reset prompt, or on reset and close, which keep their plain browser behaviour. Walking keys (`src/world/input.ts`) are unchanged and work only in the forest. | There are no conflicts with walking, the phone's Esc, or the specs' Enter at a door. |
| Held keys | A repeated Enter or Space does nothing (capture phase), in the shell and in every view. | `enter-station.spec` holds Enter for 1.2 s at a door: the repeats must not act. It also stops a held key from strobing a tile or pad (WCAG 2.3.1). |
| Lost focus | When the control under the cursor goes disabled or unmounts after a key action, the cursor moves to the nearest piece to where it was. Cases: the 4th comms symbol, a filter bin head after a drop, a tray piece once placed. "Lost" means focus fell to the page or the dialog, or stayed on a control now disabled or gone (browsers differ here). The first arrow press after focus is lost puts the cursor back there. | The keyboard never goes dead mid-puzzle. Checked in Chromium: after the 4th comms symbol the cursor lands on slot 1; after a filter drop, on the dropped packet. |
| Scrolling | The cursor scrolls its piece fully into view (`block: nearest`, 10 px scroll margin for the ring). It scrolls again when the keys hint takes its line on a short screen. | At 200 % zoom the stage scrolls (see Zoom). |
| Focus trap | One hook, `useFocusTrap` (`src/ui/useFocusTrap.ts`), used by the puzzle shell, the approve card, the ending card and, in the forest, the open chat thread (walking pauses while it is open). Over a puzzle, approve or ending, the thread's own trap stands down, because theirs already includes the phone.<br>• **Tab** cycles through the overlay, the phone and the language and sound controls, in page order. An open `alertdialog` (the reset question) narrows it to that prompt.<br>• **Esc** calls the overlay's own close.<br>• **On close,** focus goes back to the control that opened the overlay, if that control is still on screen and enabled. If the page body had focus, it stays there. | The spec keeps the phone usable over puzzles, and mute must always be reachable; the old trap left out the corner controls. Returning focus only to a real opener keeps the specs' "Enter at the door after closing" working: with body focus, `EnterButton`'s listener handles Enter; with the button focused, the button handles it and the listener skips. The old trap's `[href]` matched the SVG `<image href>` sprites; it now uses `a[href]`. |
| Esc per overlay | **Puzzle:** closes the reset prompt, else the puzzle (unchanged).<br>**Phone thread:** closes first (unchanged).<br>**Ending card:** closes the start-over question, else the card, as its Cancel and Close buttons do.<br>**Approve card:** steps back out to the forest; the door opens it again. | Owner decision: "Esc closes overlays". The approve card has no close button, so this exit is new and keyboard-only: **owner to confirm**. |
| Initial focus | **Puzzle and approve:** the card itself (as before).<br>**Ending:** the card.<br>**Reset prompt:** its Cancel.<br>**Phone thread:** its box (`tabindex=-1`), and only when the player opened it from the focused phone button or bubble. | None of these puts focus on an action button, so a held Enter cannot press it. When the story opens the chat (the cold open), focus stays where it was. |
| Focus ring | **One rule for every control in the HUD** (`hud.css`): a 3 px gold outline 2 px out, inside a 7 px ink `box-shadow`. That gives ink 0–2 px, gold 2–5 px and ink 5–7 px outside the control. Controls focused only by script (`tabindex=-1`) get no ring. Focused grid and flex items rise (`z-index: 1`) so neighbours do not cover the ring. A lit Dancer pad under the cursor keeps its halo just outside the ring (`focus-lit-pad-stabilizers.png`, colour and greyscale). | ADR 0014's ink-and-gold pattern, extended from reset and close to all controls, as asked. Ink against the cream board is 13–14:1, and against the backdrops it measured 6.5:1 or more (ADR 0014). The per-button rules it replaces are removed. |
| Held piece | A picked-up piece (gift, mirror, packet, battery) shows a **3 px dashed ink outline** and the existing 3 px lift. It was a 4 px gold outline. | Gold on the cream board is 1.8:1, under the 3:1 for a state indicator. Dashed marks "held" and stays distinct from the cursor's solid ring when the two sit on different pieces. On the same piece, the ring shows and the lift stays. |
| Keys hint | One line per puzzle (`puzzle.keys.<id>`, en and ru). It is shown only once the player uses a key in that puzzle, at the bottom left on a dark scrim (`rgba(20,10,8,.78)`). On short screens and at 200 % zoom it takes its own line under the board instead. Before that it is visually hidden, but it stays in the dialog's description. | Mouse and touch players never see it, so their screen is unchanged. Keyboard players learn the keys at once. These are control instructions, not puzzle hints. |
| Screen readers | **The puzzle dialog** is described by Pip's goal (a visually hidden copy) and the keys line (`aria-describedby`), so both are read when it opens.<br>**The phone:** a visually hidden `aria-live="polite"` line (`phone-announce`) reads each new preview bubble ("Pip: …") while the thread is closed. The open thread's list was already a polite live region.<br>**Quiet rule:** while a puzzle is open, the chat is not announced. | The board's own status lines ("Watch and listen", "Not yet", counts) are what the player needs there. Dancer's bells need quiet, and speech over them would break the sequence. Pip's goal is still read once, as the dialog's description, and the chat is one Tab away. |
| Labels fixed | • **Mute:** one name, "Mute sound", with `aria-pressed` for the state. It was a name that flipped with the state, so a screen reader heard "Turn sound on, pressed". `hud.unmute` is removed.<br>• **Dancer's round dots:** `role="img"`.<br>• **Filter's "sorted by you" row:** `role="group"`.<br>• **Approve diff lines:** a visually hidden "Removed:" or "Added:" word in place of an `aria-label` on a plain div, which screen readers ignore. | ARIA does not allow a name on a generic element. |
| Contrast fixes | • **Success beat:** the scrim goes from 0.45 to 0.6. White on it over the cream board was 3.1–3.8:1 (large text, so above the 3:1 minimum but under this task's 4.5:1); it is now 6.05:1 at the worst pixel.<br>• **Navigation step numbers:** each sits on its own paper tab. The clay brick's ink edge ran under the number, down to 1.2:1 at the worst pixel; now 5.37:1 or more. | Measured below. |
| Board centring | `.puzzle-stage` centres its board with `margin: auto`, not `place-items: center`. | With `place-items: center`, a board taller than the stage overflowed half above the top edge, where scrolling cannot reach. At 640 × 360 CSS px, the filter's bin buttons were cut off at the top. Auto margins centre the same way when the board fits, so normal layouts are unchanged. |

## Keyboard map

Everywhere in a puzzle, **arrow keys** move the cursor, **Enter or Space** acts on the piece under it as a tap does, **Tab and Shift+Tab** go through every control (board, reset, close, phone, language, sound), and **Esc** goes back to the forest (or closes the reset question). With the chat open, Esc closes the chat first.

| Puzzle | Keys | Action dispatched (same as the pointer's) |
|---|---|---|
| Engine | Enter or Space on a tile | `rotate` |
| Stabilizers | **1–4** press the star, bell, moon and tree pads (clockwise from the top), or arrows and Enter. Replay is a button on the board. Presses are ignored while Dancer plays. | `press`, `replay` |
| Gift list | Enter on a gift picks it up. Enter on a child gives the held gift, or picks up the child's gift. **Delete or Backspace** on a child sends their gift back to the tray. | `place`, `clear` |
| Stealth | Enter or Space on a tray mirror picks it. Enter on an empty cell places it. Enter or Space on a placed mirror turns it. **Delete or Backspace** on a placed mirror sends it back to the tray (to move a mirror: send it back, then place it). | `place`, `flip`, `remove` |
| Route | Enter on a neighbouring house extends the path. Enter on a visited house rewinds to it. **Backspace** undoes one step. | `extend`, `rewind` |
| Filter | Enter on a packet picks it. Enter on a bin's head puts it in. Then Check. | `place`, `check` |
| Weather | Enter on a tray battery picks it. Enter on a line's socket plugs it in (a plug that does not fit is refused, as with a tap). Enter on a placed battery unplugs it. | `place`, `unplace` |
| Comms | Enter on a symbol fills the next slot. Enter on a filled slot clears it. **Backspace** clears the last filled slot. Then Send. | `add`, `clear`, `submit` |
| Navigation | Enter on a block adds it to the first empty step. Enter, Space, Delete or Backspace on a filled step clears it. **Shift+Left/Up and Shift+Right/Down** move a step's block one place earlier or later, and the cursor follows it. Then Run and the speed toggle. | `set`, `clear`, `move`, `run` |

The forest is unchanged: WASD or the arrow keys walk, and Enter at a door enters.

## Measurements

**Contrast.** Measured headless at 1280 × 720 on the dev build, in these states:
- each of the nine puzzles with its marks showing and the keys hint on;
- the success beat;
- the forest with the move hint, the sound hint and a preview bubble;
- the chat thread opened from the phone button;
- the reset prompt;
- the approve and ending cards.

Every visible text in those states was measured two ways:
- **analytic:** the text colour against the first opaque background;
- **pixels:** with the text and its shadow hidden, a shot of the text's own extent (a DOM Range, not its box), taking the worst pixel, the 5th percentile and the mean.

| Text | Over | Worst pixel / 5th pct / mean |
|---|---|---|
| Puzzle titles (cream `#f1e3c4`), all nine | backdrop and top vignette | worst 6.48:1 (route); the others 7.07–12.65:1. Means 9.8–13.5:1 |
| Keys hint (cream on its .78 scrim), all nine | backdrop | worst 11.5:1; 5th percentile ≥ 11.9:1 |
| "System restored!" (white, large) | the .6 scrim over the board | worst 6.05, 5th percentile 6.88, mean 7.68:1 (was 3.1–3.8:1 by calculation) |
| Navigation step numbers | their paper tab | 6.33:1 calculated; worst pixel 5.37:1 on the failed step |

All other text sits on an opaque background. The lowest calculated ratios, boards and HUD together:
- 5.32:1: Santa's name in the chat, the unread badge and the danger button (white on red);
- 5.33:1: the system sender;
- 6.33:1: the step numbers;
- 6.39:1: Pip's name and the Approve button;
- 7.46:1: ink on gold (the Enter button and the nameplates);
- 13.2–16.6:1: board text, cards and buttons.

The pixel method misreads text that moves between the scan and the shot (preview bubbles, the cold-open thread), text whose Range takes in an icon (the Enter button), and the approve line's strike-through. Those were judged analytically.

**Colour.** Emulated protanopia, deuteranopia, tritanopia and achromatopsia (CDP `Emulation.setEmulatedVisionDeficiency`) on all nine puzzles, each in a state with its marks showing, and on the plaques with four hangars fixed and five not. Dancer's lit pad lasts about 0.5 s, too short for five emulated shots, so one lit frame was put through the Machado (2009) matrices offline (`cvd-stabilizers-lit-pad.png`). No state relies on colour alone:

| Puzzle | Non-colour cues |
|---|---|
| Engine | Powered wires carry dashes and a larger hub |
| Stabilizers | Lit pad: a halo ring and a 6 % scale; the pads differ in shape and position |
| Gift list | ✔ and ✘ badges differ in shape |
| Stealth | The sensor shows a check or a ring |
| Route | Visited houses carry a check |
| Filter | The bins carry a heart or coal icon and words; the packets differ in shape, stripes and picture |
| Weather | Over-charge shows striped ticks and a warning triangle; exact shows a check |
| Comms | Filled versus outline stars, and the number pair |
| Navigation | The failed step has a solid border and stripes, and the result line names the step; the active step has a solid border; the crash shows a "!" badge |
| Plaques | "!" versus check |

Nothing needed fixing for colour. The held-piece outline changed for contrast, not hue.

**Zoom.** Run at 640 × 360 CSS px with DPR 2, which is 1280 × 720 at 200 % zoom. This uses the short-screen layout. All nine puzzles were checked, plus the move hint, the chat thread, the reset prompt, and the approve and ending cards. The overlays besides the puzzles had no overflow.
- **Fits:** engine, gift list, route and comms.
- **Stage scrolls vertically:** stabilizers (by 18 px), stealth (62), filter (81), weather (81) and navigation (35).
- **After the centring fix:** every board's top and bottom edges are reachable by scrolling. No text is clipped and no control is off screen. Every enabled control in the overlay scrolls into the viewport when it takes focus.
- **Found and fixed:** the top of tall boards was out of reach (centring). The keys hint covered the board's bottom left (it now takes its own line on short screens).
- **Not fixed (existing):** Pip's preview bubble covers the board's bottom right for its few seconds, as ADR 0014 accepted for phones. At 200 % it can sit over Run in navigation until it goes.

**Motion and flashing.**
- **Under reduced motion, already off (by reading the world code):** the camera's look-ahead and cutscene easing, the plaque flip and overshoot, the reindeer hop, snow, puffs and sparkles, the cloth glints and the footprint fill.
- **CSS, measured:** with reduced motion emulated, `document.getAnimations()` was sampled for 3 s in the forest and in each of the nine puzzles while opening it and pressing two pieces. The only animation running was the clay sprites' 250 ms fallback switch (0 s long, not motion).
- **Not covered by that sample:** the chat's typing dots (7 px, opacity 0.35–1 at about 0.8 Hz) still run under reduced motion. They are an indicator, not motion.
- **Flashing (WCAG 2.3.1):** nothing flashes more than three times a second.
  - The halos, including the beacon's, hold still. A fixed hangar's glow snaps on once.
  - Dancer's pads light for 0.49 s per 0.75 s step (1.3 Hz), over small areas, and fade in over 160 ms.
  - The success beat darkens once and holds 1.6 s.
  - The stepped animations (8–12 FPS) move shapes; they do not change brightness.
  - Held keys cannot strobe a tile or pad (repeats are ignored).

## Consequences

- **JS:** 422.6 → 425.3 KB gzip (+2.7 KB) for the cursor, the trap, the hint, the live line and the view keys. The budget is 600 KB. Triangles and draw calls are unchanged: no 3D work.
- **Unit tests** (vitest; jsdom for the DOM ones):
  - `src/ui/spatial.test.ts`: arrow geometry, holes, touching cells, rows of different sizes, the nearest piece, Tab cycling.
  - `src/ui/useFocusTrap.test.tsx`: Tab through overlay, phone and corner controls both ways; disabled controls and SVG images skipped; each control visited once when the overlay sits inside the phone (the thread); the reset prompt narrows it; Esc; focus returns to the opener and stays on the page when the page had it.
  - These cover the puzzle boards' buttons only for accessible names; the HUD's buttons (reset, close, phone, mute, language, approve, ending) were checked by reading and in the contrast scan's DOM walk, not by a unit test.
  - `src/puzzles/keyboard.test.tsx`: each puzzle's keys dispatch the pointer's action; held Enter acts once; reset and close keep their keys; keys on the page body still work; nothing acts during the success beat; every board button has an accessible name.
- **Stills** (`docs/art/t080/`):
  - `keys-<id>-1280x720.png` (9): the cursor, the held piece and the keys hint;
  - `cvd-<id>.png` (9), `cvd-plaques.png` and `cvd-stabilizers-lit-pad.png`;
  - `zoom200-{stealth,filter,navigation}-1280x720.png`;
  - `focus-ring-{weather,route}-1280x720.png`, each with 3× crops of a bar button over the backdrop and a piece on the board;
  - `focus-lit-pad-stabilizers.png`: the cursor on a lit pad, colour and greyscale;
  - `phone-{stealth,filter}-held-844x390.png`: a held piece at phone size, for comparison with `docs/art/t059/` (layout unchanged).
- **New test ids:** `puzzle-keys` (the hint) and `phone-announce` (the live line). No existing test id, role or flow changed.
- **For T-089**, which must also:
  - run axe (`@axe-core/playwright`) on the forest HUD, the phone thread, each puzzle overlay and the ending card (T-080's first acceptance box);
  - run the full run with keyboard-only puzzle play (the second box).
  
  The e2e notes from reading the specs:
  - `getByText` on a puzzle's goal sentence would now match twice: the preview bubble and the dialog's hidden description. No spec does this today.
  - After a mouse-opened puzzle closes, focus returns to the Enter button; Enter then presses it (one entry, as `EnterButton`'s listener skips a focused button).
  - The reset prompt now takes focus on its Cancel; Esc closes it and focus returns to the reset button.
  - Opening the chat from the focused phone button moves focus onto the thread box (a click focuses the button in Chromium, so this happens on mouse clicks too). In the forest the thread now traps Tab.
  - Esc on the approve card leaves it (new); `phone-announce` is a new live line.
  - Checked in a real browser: after a puzzle opened with a mouse click closes on Esc, focus is back on the Enter button, and one Enter opens the puzzle exactly once.

## Open for the owner

1. **Esc on the approve card** steps back to the forest. The card has no close button, so this is a keyboard-only exit; the door reopens the card.
2. **The held piece** is a dashed ink outline (was gold), for contrast and to tell it from the cursor. This changes the look for mouse and touch players too.
3. **The keys hint** (the RU text needs proofreading in T-084) and the **quiet rule** (no chat announcements over a puzzle; Pip's goal is read once as the dialog's description).

**Update (T-089, 2026-12-01): axe-core.** `tests/e2e/a11y.spec.ts` runs all of axe's rules (`@axe-core/playwright` 4.14.0, axe-core 4.14.1) on the intro card, the forest HUD, the phone thread, each of the nine puzzle overlays and the ending card, in Chromium, WebKit and mobile-landscape, and fails on any serious or critical violation. Contrast over the canvas and the backdrops comes back from axe as "incomplete" (it cannot read pixels), which the measurements above cover. Two issues found and fixed:
- **The chat's members line** (`.chat-members`, 11 px, white at 0.75 opacity on the evergreen header): 4.40:1, under 4.5:1 for small text, missed in the table above. Now 0.85 opacity: 5.15:1.
- **The chat thread's list** scrolls on a phone but had no Tab stop, so a keyboard could not scroll it (`scrollable-region-focusable`). The list (`.phone-messages`) is now a Tab stop (`tabindex=0`); the shared `.hud :focus-visible` rule should ring it (not looked at).
