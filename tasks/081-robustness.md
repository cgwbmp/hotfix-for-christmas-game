# T-081 Robustness and failure modes

Phase: 5 · Depends on: T-033 · Spec: "Platform and tech"

## Goal
The game never shows a blank screen or loses progress.

## Do
- WebGL unsupported/disabled → friendly page (T-032) with what to try.
- `webglcontextlost` → pause, show "restoring…", rebuild on `webglcontextrestored`; test by forcing `WEBGL_lose_context`.
- Asset load failure → retry with backoff, then a message with a reload button; progress safe in storage.
- React error boundary around overlays and around the canvas; errors logged to console only (no reporting service).
- Storage edge cases from T-003 verified end-to-end; multiple tabs open (last write wins, no corruption; optionally `storage` event sync).
- Resize, orientation change, background tab (audio pause), bfcache restore.
- Old browsers: feature-detect and show the unsupported page instead of crashing.

## Acceptance
- [ ] e2e tests for context loss, failed asset fetch (route abort), storage throwing, second tab.
