# T-060 Cold open and takeoff cutscene polish

Phase: 3 · Depends on: T-057, T-053 · Spec: "How a session goes" steps 1 and 8

## Goal
The first 30 seconds and the last 15 seconds feel crafted.

## Do
- Cold open: camera move on real assets, Mary reacts to the phone buzz (animation), Santa visible knocking at the cabin window across the clearing.
- Takeoff: Santa walks out of the cabin, the reindeer trot from their hangars and harness to the sleigh (can be a cut/fade, keep budgets), the sleigh lifts off over the trees, snow and sparkle particles, music swells to the full mix; exactly ~15 s.
- Camera paths authored as data (keyframes), not ad-hoc code. The camera moves smoothly; characters and the sleigh pose on the stepped clock (SPEC "Animation style").

## Acceptance
- [ ] Cold open still ≤ 30 s to movement; takeoff 15 s ± 1 s; both within frame budget on reference phones.
  - T-060 (2026-11-20): cold open 12.8–14.9 s from navigation to walking (headless Chromium, SwiftShader, dev server, including 2.8–4.1 s of loading; by design 9.8–11.9 s from the start of the chat, unit-tested under 15 s); takeoff 14.999–15.047 s from approve to `ended`. Desktop frame budget met on SwiftShader at 1280 × 720: at most 73 draw calls and 528k triangles in the cutscenes, 644k at the worst play spot (ADR 0016). **Unconfirmed on phones** (T-061).
