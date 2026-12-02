# T-088 Release

Phase: 5 · Depends on: T-087, T-085, T-086, T-008 · Spec: whole document

## Goal
Ship v1.0.0 publicly.

## Do
- Final legal check: every T-008 item confirmed or owner-accepted.
- `CHANGELOG.md`, version bump, tag `v1.0.0`, GitHub release notes (drafted for the owner to publish).
- Deploy to Pages; verify production URL with the full e2e suite against the live site.
- Share text in EN and RU drafted for the owner (not sent by the agent).
- Post-release: bug reports via GitHub issues only (no telemetry by design).

## Acceptance
- [ ] Live URL passes the full e2e run; owner shares the link.

## Added (2026-11-20)
- Regenerate the link-preview image with `pnpm og`, so it shows the final layout (owner: "plan it for later"; it still shows the layout from before T-090). Set the absolute `og:image` URL once the deploy domain is known (ADR 0015).
