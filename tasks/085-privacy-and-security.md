# T-085 Privacy and security

Phase: 5 · Depends on: T-059, T-052 · Spec: "Platform and tech" (no server, no tracking)

## Goal
Provably no tracking, no third-party requests, minimal attack surface.

## Do
- Content-Security-Policy via `<meta http-equiv>` (GitHub Pages can't set headers): `default-src 'self'`, workers/wasm for decoders as needed (`'wasm-unsafe-eval'` only if required), no inline scripts except the hashed loader.
- No cookies, no analytics, no fonts/CDNs from other origins; e2e asserts same-origin requests (from T-033).
- Self-host meshopt/KTX2/Draco decoders.
- `pnpm audit` clean for production deps (document accepted dev-only advisories); Dependabot on.
- Debug hooks absent from the production bundle (T-007 check).
- `SECURITY.md` with how to report issues.

## Acceptance
- [ ] CSP active with zero violations during the full e2e run.
