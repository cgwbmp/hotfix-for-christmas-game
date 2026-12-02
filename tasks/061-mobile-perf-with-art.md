# T-061 Performance verification with final art

Phase: 3 · Depends on: T-057, T-058, T-059, T-060 · Spec: "Open risks" #4

## Goal
Measure, don't assume: final art meets T-006 budgets on reference devices.

## Do
- Measure on real reference devices (owner's phones; record model, OS, browser): fps in the forest, during the takeoff, puzzle overlay open; load time; memory.
- Fix with LODs (remesh existing tasks per the skill, never regenerate), texture downsizing, instancing, shadow map size, DPR caps, adaptive quality tiers.
- Triangle headroom (owner, 2026-11-19): after T-056 the play view peaks at 644k of 650k at (0, 4.5) on SwiftShader (ADR 0012). If the phones need room, the first cut is the shared hangar shell (8,191 triangles × 9: simplify, or cull per hangar).
- Record results in `docs/perf-results.md`; any device that can't be measured is listed as unconfirmed.

## Acceptance
- [ ] All budget rows pass, or the owner accepts a written exception.
