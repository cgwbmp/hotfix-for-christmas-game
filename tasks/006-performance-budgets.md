# T-006 Performance budgets and device matrix

Phase: 0 · Depends on: T-001 · Spec: "Open risks" #4, "Platform and tech"

## Goal
Write the numbers that art and code must meet, and the tooling to measure them, before any asset exists.

## Do
- `docs/budgets.md` with proposed budgets (owner may adjust; mark as proposed):
  - Frame rate: 60 fps desktop (integrated GPU, 1080p); ≥ 30 fps, target 60, on reference phones.
  - Reference devices (proposed): iPhone 12-class on iOS Safari 17+, Pixel 6-class on Android Chrome, a 2020 MacBook Air, a mid Windows laptop with integrated graphics.
  - Forest scene (with the instanced tree ring): ≤ 150 draw calls, ≤ 300k triangles on screen, ≤ 64 MB GPU texture memory (KTX2/Basis), DPR capped at 2 (1.5 on phones under load).
  - Per character ≤ 15k tris; per reindeer ≤ 8k; shared hangar shell ≤ 10k; per roof prop ≤ 5k; tree variant ≤ 1.5k (instanced).
  - Download: time-to-playable payload ≤ 8 MB; total ≤ 35 MB including all music stems; JS ≤ 400 KB gzip.
  - Time to playable: ≤ 5 s desktop broadband, ≤ 10 s on fast 4G.
- Browser matrix: latest two versions of Chrome, Edge, Firefox, Safari; iOS Safari 17+; Android Chrome current.
- Dev-only perf overlay (`?perf`): fps, frame time, draw calls, triangles, textures (from `renderer.info`).
- Adaptive quality hook: if average fps < 45 for 3 s, lower DPR then disable post-processing; log the step in the overlay.
- `tools/check-assets.ts` stub that later (T-052) fails CI when a GLB exceeds its budget.

## Acceptance
- [ ] `docs/budgets.md` exists and is referenced from `TASKS.md` definition of done.
- [ ] Overlay shows correct counts on the T-001 cube scene.
