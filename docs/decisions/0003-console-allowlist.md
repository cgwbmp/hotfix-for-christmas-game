# ADR 0003: Console messages allowed in e2e

Status: accepted (2026-11-18, T-001/T-033 guard)

The e2e suite fails on any console error or warning and on any request to another origin (`tests/e2e/fixtures.ts`). Two exact messages are allowed, because they come from outside our code and cannot be fixed here:

| Message | Source | Why allowed | Remove when |
|---|---|---|---|
| `THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.` | `@react-three/fiber` 9.8.2 creates a `THREE.Clock` in its root store; three deprecated `Clock` in r183. | No R3F 9.x release avoids it. Pinning three to r182 would trade a one-line warning for a year of three.js fixes. | R3F ships `Timer` (v10 is in alpha), then delete the entry. |
| `[.WebGL-0x…]GL Driver Message (OpenGL, Performance, …): GPU stall due to ReadPixels` | Headless Chromium's software GL driver. | Not emitted by our code and not seen on real GPUs. | Never needed outside headless runs. |
| Firefox: `WebGL warning: drawArraysInstanced: Depth texture comparison requests (e.g. LINEAR) Filtering, but behavior is implementation-defined…` | three.js PCF shadow maps sample the depth texture with linear comparison filtering; Firefox notes that some GPUs fall back to nearest. | Expected behaviour of soft shadows; the fallback is still a valid shadow. Switching to basic shadow maps would make every shadow blocky. Added 2026-11-18. | three.js changes its shadow sampling, or the art pass (T-057) bakes shadows. |

Anything else, including other three.js deprecations, fails the run.
