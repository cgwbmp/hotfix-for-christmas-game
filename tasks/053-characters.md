# T-053 Characters: Mary, Santa, Pip

Phase: 3 · Depends on: T-052 · Spec: "Cast", "Look"

## Goal
Three rigged, animated, clay-style humanoids within budget.

## Do
- Follow the skill's "game character to rig and animate" route. `references/characters.jpeg` already shows all three in T-pose: crop each character into its own image on a plain background and use it as the reference (owner approves the crops) → image-to-3d with smart topology and a target polycount from T-006 → rigging → the rigid-rig method from T-051 → stepped animations.
- Animations: Mary — idle, walk (speed-matched to T-011, no foot sliding), optional "phone check" idle. Santa — idle, wave, knock on the cabin window, walk out (finale). Pip — pacing loop, worried idle, happy jump (finale).
- Animation style per SPEC: pose-to-pose, stepped at 8–12 FPS, stiff weight transfer, toy-like inertia (a small overshoot pose when stopping, no smooth easing). Faces are painted and never animate.
- Source of the poses is whatever won in T-051: Meshy library actions resampled to stepped keys, or key poses written by hand as data (`src/world/poses/*.ts`). Generated motion only where needed (propose extra paid stages before running them).
- Run through T-052; integrate replacing placeholders. Clip changes cut abruptly (no crossfade), as the style asks.
- Cap the open rig cuts in `tools/assets/rig.ts` (armpit and shoulder gaps from T-052, visible on Mary in walk poses). Mary is approved as is and is not regenerated; this task makes Santa and Pip.

## Acceptance
- [ ] Each within triangle/texture budget; readable silhouettes from the play camera on a phone screen.
- [ ] Owner approves each character's look (Mary is the face of the game).
