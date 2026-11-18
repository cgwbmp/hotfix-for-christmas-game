# T-009 GitHub repo and MVP visibility (human)

Phase: 0 · Depends on: T-001, T-002 · Spec: "Platform and tech", "Open risks" #1

## Goal
The owner creates the remote so CI and deploys can run, and decides who can see the work before the legal check (T-008) is finished.

## Owner does
- Create the GitHub repository, push `main` (commands drafted in the README by T-002), enable Actions and Pages.
- Decide visibility until T-008's name item is settled. The MVP contains the unchecked title and character names. "Rudolph" never appears, because the lead reindeer is redacted until the finale. Options:
  1. Private repo until T-008 is done. GitHub Pages on a private repo needs a paid plan; without one, playtests run from `pnpm preview` on a local network or from a build zip.
  2. Public repo now, accepting the name risk for an unpromoted URL.
  3. Settle the T-008 name item first, then go public.
- Record the choice in `docs/decisions/0004-visibility.md`.

## Agent does
- Verify the first CI run is green and the Pages URL (if enabled) serves the build; report the URL.

## Acceptance
- [ ] Remote exists, CI ran once, visibility ADR written.
