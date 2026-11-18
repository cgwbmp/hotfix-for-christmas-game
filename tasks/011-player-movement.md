# T-011 Player movement and collision

Phase: 1 · Depends on: T-010 · Spec: "The world", "Platform and tech"

## Goal
Mary walks with WASD/arrow keys, smoothly, never through walls or props.

## Do
- Input abstraction `src/world/input.ts` producing a 2D move vector from keyboard (WASD + arrows) and, later, the joystick (T-012).
- Movement with acceleration/deceleration (no ice skating, no instant stops), facing turns smoothly towards motion.
- Collision: circle (player) vs axis-aligned and oriented boxes from the layout data; slide along walls. No physics engine.
- Placeholder Mary: capsule with a "face" marker so facing is readable; idle bob and walk bob.
- Animation clock (SPEC "Animation style"): `src/world/animClock.ts` gives a stepped time, `floor(t * fps) / fps`, with fps configurable in 8–12 (default 12). All character and prop pose animation reads it, including placeholders, so the stepped feel is judged at the gameplay gate. Mary's ground position and facing turn, and the camera, use smooth real time. Turning: facing may snap in 45° steps on the stepped clock if it reads better; decide by feel and note in the PR.
- Fixed-timestep update decoupled from render rate.
- Keyboard input ignored while an overlay (puzzle, phone thread) has focus.

## Acceptance
- [ ] Unit tests for collision resolution (corner, wall slide, tunnelling at max speed with low fps).
- [ ] Cannot walk into the tree ring, through hangars, the cabin or the sleigh.
- [ ] Movement feels the same at 30, 60 and 120 fps (manual check with throttling; note results in the PR).
