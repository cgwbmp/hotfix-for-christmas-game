# ADR 0021: Intro start screen ("I'm not Santa"), the audio unlock, returning players, timing from the click

Status: accepted (owner, 2026-12-01). The owner asked for the screen, picked the "Snowall CAPTCHA" idea, and approved the look and flow. The owner kept the same card for returning players, the 1.0 s granted beat, the dimmed forest without blur, and silent language and mute clicks before the card is pressed. The Russian wording goes to the T-084 proofread. What `boot.spec` measures is decided in T-089. Stills are in `docs/art/intro/`.

## Context

The owner's request (2026-12-01, verbatim): "can we create intro sceen "start game" (but make funnier, suggest a few ideas first). then it would be a first click ad music will play on itro animation".

Before this task:
- SPEC step 1 said "There is no title menu and no tutorial screen", and T-019 followed it: the `AudioContext` was created on the first `pointerdown`, `keydown` or `touchend` anywhere, and a small "Tap for sound" pulse waited by the mute button.
- The cold open started at boot, so its buzz and first chat lines played in silence until the player happened to click.
- Browsers allow sound only after a gesture on each page load, so this applies to returning players too.

The owner's choice is a security check by Snowall:

```
SNOWALL SECURITY v1.0
Please confirm you are not a bearded intruder.
[ ☐ I'm not Santa ]
HOTFIX FOR CHRISTMAS
click -> "☑ Access granted. Probably."
```

## Decisions

| Decision | Choice | Why |
|---|---|---|
| The screen | A card in the HUD (`src/ui/IntroCard.tsx`, styles in `hud.css`). It has a Snowall screen header with the avatar sprite (vector fallback drawn like `smileyTexture`), the prompt, one big checkbox button, a status line, the game title, and a "Protected by Snowall™" footer. It sits at z-index 25: above the HUD and the overlays, and under the corner controls (30), so the language picker and mute stay usable. | It reuses the clay card look of the approve and ending cards (ink border, offset shadow, Nunito 800), so it adds no new style rules beyond its own layout. |
| Backdrop | A plain snow colour while the forest loads, then the forest dimmed at `rgba(20,10,8,.45)`, with a 300 ms fade between them. **No blur.** | A `backdrop-filter` over the live canvas is recomputed every frame, which is not light on phones. |
| The inline loader | The card replaces `#boot` as soon as React mounts (`hideBootLoader`). The puzzle prefetch still runs once the forest is ready. | `#boot` sat at z-index 100 until the forest was ready, which would have covered a card that must be clickable while the forest loads. |
| When it shows | **On every page load, for every player.** | Sound needs a gesture on each visit. |
| Returning players | **The same card, with the same lines and beat.** After the click they go straight to play beside the sleigh, with music and no cold open. **Owner to confirm**; a "welcome back" line is a one-key change. | It is simple, and the joke still works the second time. |
| States | `src/app/intro.ts` is a framework-free machine: `card` → `granted` (on the press) → `done`. It reaches `done` when **both** the 1.0 s granted beat (`GRANTED_MS`) is over **and** the forest has drawn. Repeat presses (double click, held Enter) and late events change nothing. | Pressed before the forest is ready, the granted line holds, with "Scanning the forest…" under it, until the forest is ready. |
| What waits for the click | Everything in the story: <br>• the cold open's chat, Mary's buzz and the look across (`prepareColdOpen` now returns the function that plays them);<br>• `chat.start()`, which resumes an interrupted finale chat;<br>• `installFinale`, which replays the takeoff after a reload during it;<br>• walking (input blocker `intro`). | Nothing in the cold open starts before the click. The flow state machine (`src/game/flow.ts`) is unchanged: the intro is not a flow state, because it comes before every flow state, returning ones included. |
| What happens at boot | The cold open's camera framing (close on Mary) and its walking lock, plus the clean-up when the cold open ends. | The close-up already sits behind the card, so nothing jumps when the card goes. The first frame after the card goes is the cold open's first frame (`coldopen-first-frame-1280x720-en.png`). |
| Audio unlock | The press calls `unlockAudio()` (`src/audio/audio.ts`) inside the click handler. That creates or resumes the context and starts the forest loop at the saved layer count, so music plays under the granted beat and into the cold open from its first frame. The tick plays the existing `toggle` effect once the context runs. **The window gesture listeners now only resume an existing context.** They are still needed for iOS's "interrupted" state, and they give a first click the browser refused another try. | Without that change, a click on the language picker or mute on the card would have started the music early. |
| Mute | A saved mute stays muted: the context starts with master gain 0. | Verified: muted stays `true` and the context runs after the click. |
| "Tap for sound" | Not rendered while the card is up. After the click the context runs, so it stays hidden. It still appears if a browser refused the click. | It is now a fallback only. |
| Hidden behind the card | The phone, the joystick and the sound hint are not rendered until the card goes. | Without this, the focus trap's scope (`.phone`) would let Tab open the chat behind the card. |
| Keyboard and screen readers | • The backdrop is `role="dialog"`, `aria-modal`, labelled by the Snowall title and described by the prompt.<br>• The control is a native `<button role="checkbox" aria-checked>` (`data-testid="intro-start"`), focused on mount, and works with Enter, Space, click and touch.<br>• It stays enabled after the press, so focus does not drop to the page.<br>• `useFocusTrap` keeps Tab on the card and the corner controls.<br>• Esc does nothing: there is nothing to close.<br>• The granted line is a `role="status"` region, mounted empty and filled on the press, so it is announced. | ADR 0019's patterns. |
| Motion | The tick draws in three held steps (`steps(3)`) while the box hops once (`steps(1)` poses), in the stop-motion style. With reduced motion there is no card pop, tick draw, hop or backdrop fade, only the state change. | SPEC "Animation style"; nothing flashes. |
| Contrast (measured in Chromium) | • Snowall title: glow on screen blue, 8.25:1.<br>• Prompt: 16.56:1.<br>• Button label: 13.24:1.<br>• Granted line: evergreen, 6.29:1.<br>• Game title: red, 5.23:1.<br>• Footer: 5.24:1.<br>• "Scanning the forest…": #5b5b5b, 6.7:1 (computed). | Every line is at 4.5:1 or above. |
| Text | Keys `intro.title`, `intro.prompt`, `intro.check`, `intro.granted`, `intro.loading` and `intro.footer` in en and ru. The game title reuses `app.title`. The ☐ and ☑ are SVG, not glyphs, because Nunito's subsets do not include them. | The RU text is Claude's draft, for the owner's proofread in T-084. |
| Test hook | `window.__game.startIntro()` presses the card through the same entry point as the button, and `introPhase()` reads the state. Both are dev and e2e builds only, like the rest of `testHook.ts`. `pnpm check-bundle` passes, and neither name is in `dist/`. | It gives e2e specs and screenshot scripts a way past the card. It is not a player-facing skip. |

## Timing (SwiftShader, 1280 × 720, one run, dev server)

The SPEC's "playing within 30 seconds" now counts from the click:

| Event | Time after the click |
|---|---|
| Context `running` | under 350 ms |
| Card goes | about 1.0 s (the beat; the card is detected gone at 1.57 s, including a screenshot) |
| First chat line (the buzz) | 0.6 s after the card goes (2.3 s measured) |
| Walking enabled | 11.7 s |

ADR 0016's camera path and Mary's buzz reaction are unchanged; they run from the first chat line, as before.

## Consequences

- SPEC step 1 has a dated note. T-019's "without adding a title screen" is superseded by this ADR; the T-019 file is left as it was.
- **e2e:** every spec that loads the page must press the card first. `audio.spec` and `boot.spec` change meaning. The list is in `tasks/089-e2e-walk-under-load.md`. No spec was changed or run here.
- `tools/capture-og.ts` waits for the forest, dispatches `coldOpenDone` and renders the forest off-screen. Its steps were run read-only, with the card still up: `renderForest()` returned the 1200 × 630 forest as before. The tool itself was not re-run, because it rewrites `public/og-image.jpg`.
- Resume paths checked in Chromium:
  - **A save in `finaleChat`:** before the click, no line arrives for 3 s and the chat is idle. After the click, the lines arrive and the flow reaches `approveFix`.
  - **A save in `ending`:** before the click, the takeoff has not started (`cutsceneStore.startedAt` is null). After the click it starts, the flow reaches `ended` and the ending card shows.
  - **Touch:** a tap at 844 × 390 presses the card, and the context runs.
  - **RU at 640 × 360:** the card fits, from 54 to 306 px.
- Because `chat.start()` waits for the click, its reconcile does too. Before the click, `state().delivered` holds only what the save had, not the lines the progress implies. Nothing shows that, because the phone is not rendered yet.
- **JS:** 440,164 → 441,542 bytes gzip (+1,378 B; 429.8 → 431.2 KB).
- **Unconfirmed:**
  - Nobody has heard the result: the owner must listen. It was verified by state only: before the click, the context is `none`, including after two real mouse clicks on mute and a language switch (made through Playwright's `selectOption`, which is not a trusted gesture); after the click it is `running`. `musicLayers()` counts earned layers (0 for a new player), so it does not prove the base loop is audible.
  - The "Scanning the forest…" state is covered by unit tests only. The forest's first frame came before the card could be pressed, even at 8× CPU throttling, so there is no still of it.
  - Not tested on phones (T-061, T-083).

## Open for the owner

1. The same card for returning players, or a "welcome back" line?
2. The granted beat: 1.0 s, within the 0.8–1.2 s asked for.
3. Dim only, without blur: is that acceptable?
4. The music now waits for the card's click. Clicks on the language picker or mute before it are silent (the language click's `toggle` effect too). Is that acceptable?
5. The RU wording (T-084): "ОХРАНА СНОУВОЛЛ v1.0", "Подтвердите, что вы не бородатый нарушитель.", "Я не Санта", "Доступ разрешён. Наверное.", "Сканирую лес…", "Под защитой Сноуволла™".
6. `boot.spec`'s "time to playable" measured the forest ready behind the loader. Should it now measure the card's first paint, the forest ready, or both?
   - **Decided in T-089 (2026-12-01):** it measures **the forest ready** (`sceneReady()`), from navigation, without pressing the card, against the same ≤ 10 s Fast 4G budget (`docs/budgets.md`). From that moment the card's click goes straight into play; the 1.0 s granted beat is a designed pause, not loading, and the player's own reaction time is not the game's. The card's first paint is logged beside it (it must come first, since it replaces `#boot`). **Accepted by the owner (2026-12-01, ADR 0027).**
   - **2026-12-01 (ADR 0027):** "forest ready" now also waits for every model to load and every shader the forest needs to compile (`src/world/ShaderWarmup.tsx`). Until then the card keeps its snow backdrop, and a press shows "Scanning the forest…" under the granted line. Timings are in ADR 0027.
   - **2026-12-01 (owner, redefined):** with the warm-up the forest is ready later, so "time to playable" is now **the intro card up with its button clickable**, ≤ 10 s on Fast 4G. `boot.spec` then logs the forest ready (warm-up done) and holds it to a loose ≤ 30 s, so a warm-up that never finishes still fails. Measured on 2 workers (Chromium, SwiftShader): card clickable 3.9 s, forest ready 8.3 s.
