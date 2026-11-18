# T-086 Public repo readiness

Phase: 5 · Depends on: T-008, T-052 · Spec: "Platform and tech"

## Goal
A public repo that people can read and run locally, with the rights notice clear: all rights reserved, free to play, not free to copy (owner decision, T-008).

## Do
- `README.md`: what it is, screenshot/GIF, play link, run/build/test, project structure, how puzzles are built (module contract), how assets are built (Meshy pipeline; the build works from the committed optimized assets without Meshy), rights notice.
- `COPYRIGHT` (from T-001, final wording by owner). No `LICENSE` file.
- `THIRD_PARTY_NOTICES.md` generated from production dependencies (e.g. `license-checker` or `pnpm licenses list --prod`). MIT/BSD/Apache dependencies require their notices to ship with the game, so also copy it into the built site and link it from the credits screen. Fail CI if a production dependency has a copyleft or unknown licence.
- `CREDITS.md`: team, tools (Meshy, Claude for music/SFX/code), fonts.
- Contributions per the owner's decision (TASKS.md open questions): either "bug reports welcome, pull requests not accepted" in `CONTRIBUTING.md`, or a contributor agreement that assigns or licenses contributions to the owner. Without one, accepting outside code muddies the all-rights-reserved claim. Issue templates for bug reports.
- `docs/architecture.md`: flow state machine, store, puzzle contract, audio engine, asset pipeline, with one diagram.
- Make sure no secrets, `.meshy/`, personal data or private notes are in git history (`git log -p` scan / gitleaks run locally).

## Acceptance
- [ ] Fresh clone on a clean machine: README steps work verbatim.
- [ ] Third-party notices reachable from the live site.
- [ ] Secret scan clean.
