# ADR 0018: Game feel: micro-animations, camera lead, snow and haptics

Status: accepted (owner, 2026-11-20). The owner's answers:
- The glow goes over the door of solved hangars.
- Footprints stay with the soft effects off and with reduced motion.
- Mute silences haptics, and Dancer's "your turn" pulse stays.
- Pieces pop in whenever they appear, including when a puzzle opens.
- The share picture keeps the snow, footprints and glow.

The look-ahead amount is to be judged on a device (T-061). Stills are in `docs/art/t062/`.

## Context

T-062 asks for an AA-level polish layer: every interaction answers with motion and sound. The owner set these constraints:

- **No post-processing library** (ADR 0013): the warm light at the fixed hangars uses the existing additive halos (`Glow.tsx`, `halos.ts`), not a bloom pass.
- **JS stays lean.** The budget was 430 KB gzip when the task started (421.3 KB used). The owner raised it to 600 KB during the task; the 10 s time-to-playable on fast 4G still applies.
- **Triangles ≤ 650k.** The worst play spot, (0, 4.5), was at 644k.
- **Draw calls ≤ 150** (about 90 used).
- **Stepped clock.** 3D poses and props step at 8–12 FPS with no squash-and-stretch. The camera and the 2D UI stay smooth.
- **Reduced motion and mute** are respected.
- **Stability.** Test ids and flow states stay unchanged, and nothing an e2e spec waits on slows by more than about 200 ms.

Every interaction already had a sound hook (ADR 0017).

## Decisions

| Decision | Choice | Why |
|---|---|---|
| "Fixed hangars" | Read as **solved** (SPEC "Look" uses "fixed" for a solved plaque). Each solved hangar gets a warm halo over its door, as if its lights came back on. | It makes the glow a reward. A halo on the plaque would wash out its dark evergreen check face and close the tone gap ADR 0013 tests. **Owner to confirm.** |
| Hangar halos | Nine more instances in the halos' one instanced mesh (`HANGAR_HALOS` in `halos.ts`):<br>• **Look:** 2.6 × 1.8 m, `#7a4a1c` additive, centred 1.1 m up at the door.<br>• **Lift:** 1.8 m towards the camera, so the upper half, tilted back to the camera, clears the arch's face.<br>• **Hidden:** an unsolved hangar's halo is scaled to nothing.<br>• **Timing:** it snaps on when the plaque's flip first shows the check (`FLIP_LANDS_MS`, 0.4 s into the flip), or at once without the flip (reduced motion, a loaded save). | **Cost:** no extra draw call, 18 triangles. The halo comes on as a held change, not a fade (SPEC: nothing flashes). A unit test checks it stays well below the plaque on screen. |
| Plaque flip | A small overshoot pose: past the check by 0.1 turn, held one pose (100 ms), then settles. Still five held poses at 10 FPS before it. | SPEC "What steps": snaps and small overshoot poses, no squash-and-stretch. |
| Snowfall | `TakeoffFx`'s one `Points` draw is now mounted all through play, not only in the takeoff:<br>• **Flakes:** the same 240 flakes in a 48 m tile round the camera's aim, on the global stepped clock.<br>• **Near the camera:** flakes within 10 m of it are hidden. A 0.5 m point closer than that grows into a large soft disc, and the cold open's close-up is 11.5 m away.<br>• **Sparkles:** only during the takeoff.<br>• **Update:** the buffer is written only when the 12 FPS clock ticks. | Reuses the existing particles, as asked. One more draw call in play, no triangles. The near cut also thins the takeoff's flakes nearest the lens. Cold-open frames checked headless: no oversized flakes. |
| Snow puffs | In the same `Points`: 4 points round each of Mary's last 3 footfalls. They spread from 0.12 m and rise over 0.34 s (4 stepped frames), then go. Pure white. | Synced to the footstep hook: the same contact keys (0 and 2) of her 12 FPS walk. No extra draw call. |
| Footfalls | `addFootfall` (`fx.ts`) keeps a ring of 24 in `worldFx`: foot position (±0.13 m off her centre line), facing and time. `Mary.tsx` records one at each contact key, including catch-up steps after a slow frame, interpolated along her path. The footstep **sound** stays once per stepped frame, as in ADR 0017. | On SwiftShader (about 4 fps) the old once-per-frame check caught 1 footfall in 5 m. Catch-up steps now leave prints, so slow phones still get an even trail. |
| Footprints | One `InstancedMesh` of 24 (`Footprints.tsx`): soft ovals (the halo texture), 0.28 × 0.44 m, `#687a94` at 0.8 opacity, 2 cm above the snow, no shadow.<br>• **Life:** each holds 3 s, then fills in over two held poses (0.65, 0.35; 1/6 s each) and goes.<br>• **Reduced motion:** no fill poses; a print just goes after 3 s. | **Cost:** 1 draw call, 48 triangles; the instance count is fixed, so the counter sees them whether shown or not. They **stay on with the soft effects off**, being as cheap as a draw call gets. **Owner to confirm.** |
| Adaptive quality | "Soft effects off" also drops the snowfall, the puffs and the hangar halos (they live in the halo mesh and the takeoff `Points`, which that step already drops). | As asked. |
| Camera look-ahead | In play the camera aims ahead of Mary by her velocity × 0.4 s (2 m at full speed, capped at 2.2 m).<br>• **Rates:** the lead builds at 2.5/s and relaxes at 1.5/s (`LEAD`, `stepLead` in `cameraState.ts`). The camera glides on after she stops and settles back on her within about 3 s; that is the ease on stops.<br>• **Clamp:** applied before the `CAMERA_BOUNDS` clamp.<br>• **Off:** while a camera shot plays (the cutscene paths, ADR 0016), on a cut, and with reduced motion.<br>• **Unchanged:** distance (28 m), zoom and pitch. | The rig's own easing (6/s) trails a walking Mary by about 0.8 m. A 1.5 m lead would have netted only 0.7 m, so the lead is 2 m and she sits about 1.2 m behind the centre, by the analytic estimate (not measured at 60 fps). Unit-tested: converges, capped, eases out, no overshoot on a long frame, and Mary (feet to head) stays inside ±0.25 of the frame's width and ±0.4 of its height at 16:9 and 844 × 390 at the maximum lead. |
| Buttons | CSS only. Hover lifts 1 px with a 5 px shadow, only under `@media (hover: hover)`. Press moves 2 px down with a 2 px shadow, easing 90 ms.<br>• **Applies to:** `.hud-button`, `.lang-select` (hover only), `.phone-icon`, `.icon-button`.<br>• **Property:** `translate`, not `transform`, so the Enter button and the short-screen puzzle bar keep their centring transforms.<br>• **Focus:** a focused icon button keeps its box-shadow ring (`:not(:focus-visible)` on the shadow rules); outlines are untouched. | No JS. Focus rings and contrast unchanged (ADR 0014). |
| Overlay open | The puzzle screen fades in (160 ms) as its board rises 12 px and grows from 0.97 (180 ms, slight overshoot). The approve and ending cards, the reset prompt, the phone thread and the preview bubbles pop in from 0.94 (160–180 ms). The approve backdrop fades in (160 ms). | At or under 180 ms, within the 200 ms allowed. Opacity never hides an element from Playwright; the board's move can make a click wait up to 180 ms for a stable box. |
| Overlay close | On `overlay → null`, the puzzle shell clones its own DOM, strips every `data-testid`, `id`, role and ARIA label, and marks the copy `inert` and `aria-hidden`. The copy fades out in 180 ms with all inner animations stopped and is removed (a 400 ms timer backs up `animationend`). The real overlay unmounts at once, as before. Skipped with reduced motion. | The flow, the forest's frame loop, the reward timings and every test id are unchanged: checked headless, `puzzle-overlay` is gone at once, the copy carries no ids, and it is removed within 600 ms. Delaying the unmount instead would have kept the test id for 180 ms. |
| Piece snap | Every clay sprite (`<Clay>`, an `<img>`) inside a puzzle grows in from 0.8 with a small overshoot (200 ms) when it mounts: placed, moved to another row, or swapped for another sprite (a new `<Clay>` mounts per sprite id).<br>• **Only scale,** never rotation (ADR 0015: lit sprites never turn).<br>• **Not on `.clay > svg`,** which carries the 250 ms fallback delay.<br>• **No snap where nothing mounts:** the engine's tiles (only their vector wire turns), the stabilizer pads (both sprites stay mounted; CSS shows the lit one) and the navigation map's SVG sprites. Which action snaps what is in the checklist, from reading each view. | No JS. As the board opens, its pieces snap in with it. |
| Success beat | The success layer fades in (160 ms), the check pops from 0.3 (420 ms, overshoot), and the "System restored!" line rises in after 140 ms. The 1.6 s beat is unchanged. Then, in the forest, the existing beats (plaque flip, hop, music layer) plus the overshoot pose and the hangar's glow. | |
| Phone | The buzz wiggle (T-019, `steps(6)` over 600 ms) is kept as it was. The unread badge pops in on each new count (keyed by the count). The phone button only ends its wiggle on its own `animationend`, so the badge's pop no longer cuts the wiggle short. | |
| Haptics | `pulse()` in `src/ui/haptics.ts`: **tap** 12 ms, **miss** 14-60-14 ms, **solve** 24-70-24-70-40 ms.<br>• **Where:** called from the puzzle shell's `dispatch`. It pulses on each action that changes the state, uses the miss pattern when the module's `attemptFailed` says so (gift list, comms, stabilizers, navigation, filter), and the solve pattern on the solve.<br>• **Guards:** silent when muted, when `navigator.vibrate` is missing (iOS Safari, desktop Firefox), and before the page has had a user gesture (`userActivation.hasBeenActive`; Chrome otherwise logs an intervention to the console). Wrapped in try/catch; never throws (unit-tested). | **Why not the sound hooks:** Dancer's demo plays the same bell sounds as the player's presses, so a sound-keyed map would vibrate through the demo. The dispatch is where player actions arrive.<br>**Mute silences haptics too:** the brief says everything respects mute, and a muted player has asked the game to be quiet.<br>**Reduced motion** does not affect haptics; it is about on-screen motion.<br>**One timer dispatch:** Dancer's `watched` (after the demo) also pulses once, as a "your turn" cue. Navigation's `run` result comes at the end of the run the player started. |
| Share picture | The share render draws the live scene, so it now shows the snowflakes, the footprints and the solved hangars' glow. The committed Open Graph image (`pnpm og`) is not regenerated. | Snow and lit hangars suit the ending picture; no extra work. |

## Interaction checklist (the acceptance list)

Audio is from ADR 0017. "Haptic" applies only where `navigator.vibrate` exists and the game is not muted.

| Interaction | Visual response | Audio response | Haptic |
|---|---|---|---|
| Walking | Mary's stepped walk; a footprint and a puff of snow at each contact key; the camera leads her and eases to a stop | `foot0` / `foot1` on the contact keys | none |
| Idle in the forest | Gentle snowfall (stepped); fixed hangars glow | music only | none |
| Reaching a door | "Enter hangar" / "Enter office" button appears (existing) | none | none |
| Hover / press any HUD button | 1 px lift on hover; 2 px press | per button below | none |
| Enter a hangar | Puzzle screen fades in, board rises into place, pieces snap in | `enter`, then `open` | none |
| Close a puzzle (button or Esc) | A copy of the screen fades out over the forest | `close` | none |
| Enter Santa's office | Backdrop fades in, approve card pops | `door`, then `open` | none |
| Engine: turn a tile | The tile's vector wire turns (its clay slab stays: lit sprites never turn); the engine body snaps to its running sprite when power arrives | `rotate` | tap |
| Stabilizers: Dancer's demo | Pads light in turn (existing; both pad sprites stay mounted, so no snap) | `bell0`–`bell3` | one tap at the end ("your turn") |
| Stabilizers: press a pad | Pad lights (existing); a wrong pad shakes the row (existing) | the pad's bell; `bonk` on a miss | tap; miss on a wrong pad |
| Gift list: give / take a gift | The gift snaps into the child's slot, or back into the tray; a full, wrong list shows its "not yet" mark (existing) | `drop` / `pickup`; `notYet` on a full, wrong list | tap; miss on a full, wrong list |
| Stealth: place / flip / remove a mirror | The mirror snaps into its cell, or snaps to its other sprite on a flip; the beam redraws; the sensor snaps to its lit sprite | `mirror` / `flip` / `pickup` | tap |
| Route: extend / rewind | The path line redraws; a house snaps to its visited sprite | `step` / `undo` | tap |
| Filter: bin a card, check | The card snaps into its bin's row; a wrong count shows (existing) | `bin`; `notYet` on a wrong check | tap; miss on a wrong check |
| Weather: plug / unplug a battery | The battery snaps into the line, or back into the tray; a refused line shakes (existing) | `snap` / `pickup`; `bonk` when refused | tap (refusals don't dispatch: no pulse) |
| Comms: add / clear / send | The symbol snaps into its slot; the guess joins the history with its feedback pegs (existing) | `tap` / `pickup` / `guess`, then `feedback` | tap; miss on a wrong guess |
| Navigation: place / move / clear a block, run | The block snaps into its slot; the sleigh glides on the map (existing; its SVG sprite does not snap); crash badge (existing) | `block` / `pickup`, `run`, `glide` per move, `crash` / `notYet` | tap; miss on a failed run; solve |
| Reset | Prompt card pops in; board resets | `click` (both buttons) | none |
| Solve | Check pops, "System restored!" rises; the screen fades out after 1.6 s; then the plaque flips with an overshoot pose, the hangar's door glow snaps on, the reindeer hops | `solve`, `plaqueFlip`, `hop`, the new music layer | solve |
| A message arrives (phone closed) | Phone button wiggles (kept); unread badge pops; preview bubble pops in | `buzz` | none |
| Open / close the phone | Thread pops out of the phone | `click` (player taps only) | none |
| A message in the open thread | Bubble appears; typing dots (existing) | `pop`, `typing` | none |
| Mute / unmute | Speaker icon swaps; press motion | silent / `toggle` | mute also stops haptics |
| Language | Text swaps | `toggle` | none |
| Nova's name revealed | Black bar wipes away (existing, slow, no flash) | `reveal` | none |
| Approve the fix | Takeoff cutscene (ADR 0016), sparkles and snow | `approve`, `door`, `takeoff` | none |
| Ending card | Backdrop fades, card pops | `click` on its buttons | none |

With **reduced motion**, these are off:
- every CSS transition and animation above, including the close copy;
- snow, puffs and sparkles;
- the footprint fill (prints simply go after 3 s);
- the plaque flip and the overshoot (existing);
- the camera lead.

The hangar glow comes on at the solve, held. Sound and haptics are unchanged.

With **mute**, all sound and all haptics stop.

## Consequences

- **JS:** 432,734 bytes gzip (422.6 KB), up 1,313 bytes from 431,421 (421.3 KB) for the whole task. The budget is now 600 KB (owner, 2026-11-20).
- **Scene at (0, 4.5)**, 1280 × 720, SwiftShader, `?perf`, quality pinned, highest of five reads:

  | State | Before: draw calls / triangles | After |
  |---|---|---|
  | Locked | 90 / 644,064 | 92 / 644,130 |
  | All solved | 91 / 644,742 | 93 / 644,808 |
  | Soft effects off | 89 / 644,058 (locked) | 91 / 644,784 (all solved; not like-for-like with the locked "before": solving adds about 1 draw call and 680 triangles) |

  - **What adds:** the footprints (+1 draw call, +48 triangles), the snowfall `Points` (+1 draw call while soft effects are on, no triangles) and the hangar halos (+18 triangles, no draw call). Instances count whether shown or not, so these static reads are the worst case, walking included.
  - **Headroom:** 5,192 triangles and 57 draw calls.
  - **Phones:** not measured (T-061).
- **Stills** (`docs/art/t062/`):
  - `success-beat-1280x720.png`
  - `footprints-puffs-play-1280x720.png` and `footprints-puffs-close-1280x720.png`: mid-stride, with the trail and puffs.
  - `snowfall-play-1280x720.png` and `snowfall-crop-2x.png`
  - `hangar-halos-all-fixed-0-4p5-1280x720.png` and `hangar-halo-route-door-crop-3x.png`
  - `reduced-motion-walk-1280x720.png`: prints and static glow, no snow, puffs or lead.
  - `phone-walk-844x390.png`
  - `overlay-close-fading-copy-1280x720.png`: the copy fading over the forest.
  - **Capture:** taken on SwiftShader at 3–7 fps, so the camera's easing lags more than on a real GPU. The look-ahead is not visible in these stills.
- **Hangar glow side effects:** the 1.8 m lift puts the halo in front of the door, so its additive glow can wash over Mary and the Snowall screen above the door when she stands at a solved door. Towards the screen edges it sits a little off the door, as the window halos do (ADR 0013).
- **Camera after a stop:** the camera keeps gliding, then drifts back about 1.4 m onto Mary over 2–3 s.
- **Success beat:** checked headless. The layer fades in, the check pops and the line rises; all three reach full opacity by 433 ms into the beat (`success-beat-1280x720.png`).
- **Unconfirmed:**
  - how the look-ahead and the stop easing feel at 60 fps;
  - haptics on a real Android phone (Chrome's `vibrate` is a no-op on desktop);
  - the puffs' visibility on a phone screen (small white points on white snow).
- **For T-089 (e2e not run):**
  - The puzzle screen's board moves for 180 ms after it opens. A spec clicking into a fresh puzzle waits up to that long for a stable box.
  - Cards and the phone thread pop for 160–180 ms.
  - The close copy has no test ids; `puzzle-overlay` still disappears at once. For 180 ms it still carries the puzzle's visible text and its buttons' `aria-label`s, inert and `aria-hidden`, so `getByRole` skips it but `getByText` would match it. No spec uses `getByText` or `getByLabel` on puzzle content today (grep of `tests/e2e`).
  - The unread badge remounts on each new count (same test id).
  - No test id or flow state changed.
- **Interfaces:**
  - `TakeoffFx` is now mounted all through play.
  - `worldFx` gains `footfalls` and `footfallCount`; `fx.ts` gains `addFootfall` and `footprintScale`.
  - `halos.ts` gains `HANGAR_HALOS`.
  - `Plaques.tsx` exports `FLIP_LANDS_MS`.
  - `cameraState.ts` gains `LEAD` and `stepLead`.

## Open for the owner

1. "Fixed hangars" read as solved, with the warm glow over the door, not the plaque.
2. Footprints stay on with the soft effects off and with reduced motion (prints only, no fill). The alternative is to drop them with the soft effects too.
3. Mute also silences haptics.
4. Dancer's demo ending gives one "your turn" pulse.
5. The look-ahead amount: 2 m at full speed, about 1.2 m net on screen; after a stop the camera drifts back about 1.4 m over 2–3 s. Judge it on a real device.
6. Every clay piece snaps in as a puzzle opens, not only pieces placed later.
7. The live share picture now shows snow, footprints and the hangar glow.
