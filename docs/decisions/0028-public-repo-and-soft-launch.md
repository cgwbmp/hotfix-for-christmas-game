# ADR 0028: Public repo and soft launch

Status: accepted (owner, 2026-12-01).

## Decision
- **Repo:** the GitHub repository is public from the start (T-009). This is the owner's choice while the art licences are still open (T-008: Meshy, the Gemini backdrops, Nunito), and the owner accepts that risk for an unpromoted URL.
- **Soft launch:** the game goes live on GitHub Pages unpromoted. The Russian proofread (T-084), the release-candidate playtest (T-087) and real-phone checks (T-061, T-083) happen after the launch, on the live URL.
- **Skipped:** T-085 (privacy and security pass) and T-086 (public repo readiness) are skipped for the soft launch (owner, 2026-12-01). Before a promoted release, revisit:
  - the third-party notices (npm licences, Nunito OFL);
  - a content security policy;
  - the README's rights statement ("all rights reserved, public source", T-008).
- **CI:** quick checks run on every push. The full Playwright suite (about 26 min) runs on demand (owner, 2026-12-01).
- **Commits:** the owner signs commits with an SSH key, so the owner runs `git commit` and `git push` (the agent does not push in the owner's name).

## Consequences
The link-preview image keeps a site path until the Pages URL is known; then T-088 sets the absolute `og:image` URL and regenerates the image (`pnpm og`).
