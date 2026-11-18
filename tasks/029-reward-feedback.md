# T-029 Reward feedback

Phase: 1 · Depends on: T-010, T-013, T-014, T-015, T-018 · Spec: "How a session goes" step 5, "Look", "Comfort and access"

## Goal
Solving a hangar is visible and audible without text. Progress in the forest is shown by the plaques above the hangars (T-013), not by colour changes on the hangars.

## Do
- On solve, in order over ~2–3 s: the hangar's plaque flips from `!` to a check (2–3 held poses on the stepped clock, T-011), the reindeer does a happy hop and switches from its stiff "locked" idle to a happy idle, the music layer fades in, the log fragment arrives on the phone, Snowall reacts.
- Nothing flashes (WCAG 2.3.1). With `prefers-reduced-motion`, the plaque swaps without the flip and the hop is skipped.

## Acceptance
- [ ] e2e with the T-014 `demo` puzzle: solve → plaque shows a check, reindeer in happy idle, music layer count +1, fragment message delivered.
- [ ] Reduced-motion e2e: plaque swaps instantly, no hop.
