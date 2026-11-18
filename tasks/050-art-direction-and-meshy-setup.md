# T-050 Art direction bible and Meshy setup

Phase: 3 Art · Depends on: T-042, T-008 · Spec: "Look", "Cast", "Open risks" #3

## Goal
One written style and one tested toolchain before generating anything.

## Do
- `docs/art/bible.md`: clay look (smooth matte, soft chunky shapes, handmade plasticine, visible but subtle fingerprints optional), palette tokens (festive red, evergreen, cream, gold), proportions (chunky, rounded, big heads for characters), lighting reference, a reusable prompt template and negative cues (no realism, no glossy plastic, no thin parts).
- References: `references/world.jpeg` (layout, hangars, cabin, sleigh, trees) and `references/characters.jpeg` (Mary, Santa, Pip, already in T-pose). The bible is written from them.
- Animation section: copy SPEC "Animation style" and add reference clips (stop-motion toy animation) the owner likes. Faces are painted into the texture; no facial rig or blend shapes.
- Character sheets in words: Mary (silver hair in a bun, round glasses, red hoodie, dark cargo trousers, red sneakers, crossbody bag with tools and cables; job-defined, no kitchen/cookie clichés), Santa (cute rounded clay), Pip (junior elf), Snowall (screen faces only), nine reindeer (one shared base, per-reindeer accent: harness colour + one accessory, readable from top-down; Nova has star-tipped antlers and no red or glowing nose).
- Meshy setup per the project skill `.claude/skills/meshy-3d-generation/SKILL.md`: install `meshy-cli@0.8` as a dev dependency in the project; session lives in `PROJECT/.meshy` (already gitignored by T-001). The **owner** completes the device login; credentials never go in chat or the repo.
- Cost estimate for T-051…T-056 using the skill's delivery guidance; owner approves the budget before any paid create.
- Provenance: every generated file gets a sidecar (task id, prompt, model, date, plan) stored next to the raw asset; licence status from T-008.

## Acceptance
- [ ] Bible reviewed by owner. Meshy `auth status` OK (run by owner). Budget approved in writing.
