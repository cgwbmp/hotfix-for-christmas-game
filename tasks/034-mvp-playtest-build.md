# T-034 MVP playtest build

Phase: 1 · Depends on: T-033, T-002, T-009 · Spec: "Open risks" #2

## Goal
A deployed placeholder build that people can play, and a way to learn where they get stuck without any tracking.

## Do
- Deploy the MVP to the Pages URL (or a separate `playtest` path).
- `?playtest` mode, local only: records time spent in each puzzle, number of wrong attempts and resets, and shows a summary on the final card with a "copy results" button the tester can paste to the owner. Nothing is sent anywhere.
- Playtest guide `docs/playtest.md`: how to observe (don't help, note where they hesitate, think-aloud prompt), questions to ask after, results template per tester.
- Known-issues list for testers.
- `?playtest` mode exists only in playtest builds (`VITE_PLAYTEST=1`), never in the release bundle: it shows times and attempt counts, which the spec forbids for players (no timer, no score). Add a CI grep check like T-007.
- Where it is hosted (public Pages vs private) follows the T-009 decision.

## Acceptance
- [ ] Owner can open the URL on desktop and phone and finish the game.
- [ ] `?playtest` summary lists all nine puzzles with times.
