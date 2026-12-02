# ADR 0005: Gameplay approval (T-042 gate)

Status: **grey-box approved by the owner (2026-11-18)**: "greybox approved". Art work (T-050 onward) may start.

T-042 names this file `0003-gameplay-approval.md`; 0003 and 0004 were already taken, so it is 0005.

## Approved

- All nine puzzle stages, the forest layout and the walking feel, as built in the grey-box MVP.
- The MVP defaults in ADR 0004 stand until the owner changes them.

## Not yet decided (current MVP default in brackets)

These were T-042 questions. The approval did not answer them; art does not depend on them, except where noted.

| Question | Current default |
|---|---|
| Stepped animation rate on placeholders, and what stays smooth (T-011) | 12 FPS poses; Mary's ground movement, camera and UI smooth (SPEC default) |
| Roof prop per system (T-010) | As in `src/world/RoofProp.tsx` |
| Mary waves or boards at takeoff (T-030) | Mary stays on the ground |
| Re-entering solved hangars (T-013) | Not possible |
| Cold open after finishing (T-017) | Not decided |
| Skippable takeoff cutscene (T-030) | Not skippable |
| "Start over" on the ending (T-030) | Offered after a confirm |
| Cupid feedback (T-025) | Not decided |
| **Nova's look and the redaction gag are final (T-008)** | **Open: T-008 is still `todo`. Art must not model Nova or the navigation beacon until the look check is done.** |

## Owner sign-off

- [x] Grey-box gameplay approved, art may start: owner, 2026-11-18.
- [ ] Open questions above answered.
