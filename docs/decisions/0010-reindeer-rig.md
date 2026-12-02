# ADR 0010: Reindeer rig, scale and one shared model

Status: accepted (owner, 2026-11-19). Scope, scale and harness are the owner's decisions; the owner approved the look at 2.0 m. Stills in `docs/art/t054/`.

**Update (owner, 2026-11-20, T-060; T-008 still open):** Nova now uses the same shared model as the herd, with a glowing yellow lamp on her forehead. She keeps her gold star tips and the privacy blur until navigation is solved; her reveal and redacted name are unchanged. The tips, lamp, glow and blur are fixed to her Head part, so they follow every pose, and she hops, idles and trots like the herd. Her model casts no shadow: her grey box, drawn only into the shadow map, stands in for it (the triangle budget at the worst play spot; ADR 0016). If the model fails to load, the grey box with star tips and blur stands in, as before. Stills: `docs/art/t060/nova-*.png`.

## Context

T-054 asks for a paper-doll reindeer (body, head, four legs, tail, antlers) on hinge pivots. The spike reindeer (`assets-src/meshy/reindeer/reindeer.glb`, T-051) is unrigged: 6,844 faces, 1 m long, no joints. Measured, Meshy built it from 25 closed pieces: the body with its neck stub (839 triangles), the head (884) with its own ears, antlers, eyes, muzzle, nose and mouth (12 pieces in all), two shells per leg (one on the hind left), four hooves and the tail. Each piece's open edges form small loops (leg tops 5 cm inside the body, the head's base inside the neck stub, the neck stub's top inside the head).

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Scope | **One shared reindeer model, no accessories (owner, 2026-11-19).** All eight reindeer (Nova excluded) use the same model with no per-reindeer variation. This replaces the T-054 acceptance "distinguishable without colour by accessory shapes". | Owner decision: no unique details. |
| Split | **By piece, no cuts** (`pieceRig` in `tools/assets/rig.ts`). Every piece rides one joint chosen by region boxes in `tools/assets/config.ts`; the build fails if a piece matches no part or two. | The pieces already separate along the hinges, so planar cuts and caps (ADR 0006, 0009) would only add triangles. Renders at the extremes (legs ±25°, head −40° to +20°, head turn 25°) showed no hole: the open ends stay inside the body or neck. |
| Joints | `Body` (root), `Head`, `Tail`, `LeftFrontLeg`, `RightFrontLeg`, `LeftHindLeg`, `RightHindLeg`, axis-aligned bones at hand-placed pivots. Shared with the pose data (`REINDEER_JOINTS`, unit-tested against the config). | No Meshy skeleton for quadrupeds (the skill rigs bipeds only). |
| Pivots | Placed from the open loops and cross-sections of the raw pieces (raw metres; first shipped at × 1.4, now × 2, on y = 0). Legs: 3 cm below the centre of each leg's top loop (front x ±0.08, z 0.11; hind x ±0.09, z −0.19), so the hinge is inside the body. Head: at the centre of the head's open base on the neck stub (y 0.10, z 0.25). Tail: where it meets the rump (z −0.30). Body: mid-body at leg-top height. | The hinge must sit where the piece's open end stays covered when it turns. |
| Antlers | **On the head part**, not their own joint. | Antlers never move against the head; Nova's star antlers are a separate design (T-008). |
| Neck | Stays on the body: only the head nods. | The neck stub is short and sits under the head; head-only nods read clearly as head up (idle), head down (idle) and head low (locked) in the pose sheet. A neck cut would add a cap for no visible gain. |
| Scale | **×2**: 2.0 m to the antler tips, back about 1.14 m, 2.0 m long, about 0.99 m wide. Baked into the GLB. Collider widened from 0.7 × 1.4 m to 1.0 × 2.0 m (`REINDEER_HALF`, `src/world/layout.ts`) and moved 0.15 m out so it still sits flush against the hangar. | Owner, 2026-11-19: ×1.4 (1.40 m) looked too small; 2.0 m is the grey box's size. |
| Poses | Data in `src/world/poses/reindeer.ts`: idle (head up 20 frames, head down 12 frames, staggered per reindeer), locked (stiff, legs braced, head low and turned aside, tail clamped), happy hop on the solve (crouch 2 frames, airborne 3, land 2; it leaves the snow on `worldFx.hopAt`, with the hop sound), trot to the sleigh (4 keys, diagonal pairs). Each pose's `lift` is set so its hooves meet the snow, from the measured hinges and hoof soles (`REINDEER_BIND`). Applied by the same poser as the characters (`createPoser` takes a joint set). | ADR 0009: poses as data, stepped, no mixer. |
| Integration | The eight non-Nova reindeer render as skinned clones of the one GLB (`SkeletonUtils.clone`): geometry, material and texture are shared, one draw call each. The grey-box reindeer stands in while the GLB loads or if it fails. Nova keeps the grey box, star tips and privacy blur until T-008. | Skinned meshes do not instance in three; cloning keeps one copy of the mesh in memory. |

## Consequences

- **Triangles: 6,844 shipped** (no cuts, caps or balls). The per-reindeer budget is 8,000, so **1,156 triangles remain** for anything added later.
- File: 148.8 KB, 512² KTX2 texture. Draw calls with the herd: 96 and 107 at two spots (the T-053 play spot and the forest centre), measured with `?perf` at 1280×720 on SwiftShader (budget 150). No before number was taken. Each shipped reindeer adds one draw call per pass (colour and shadow); the harness rings are one instanced mesh.
- **Harness: the code-drawn gold ring stays** (owner, 2026-11-19): refitted round the model's chest, hidden on solve; no paid harness. Its look is polished in T-057.
- Hop and trot are done for the eight shipped reindeer (pose sheet `poses-reindeer-hop-trot.png`, stills `hop-airborne-1280x720.png` and `cutscene-trot-1280x720.png`). The shipped model hops through its pose keys, and its grey-box idle bob (up to 5 cm) now plays only under the idle keys, never under a hop or trot key; the grey box (Nova, and the herd's fallback) keeps its vertical bounce. Nova glides to the sleigh until T-008. Reduced motion: no hop and no trot, one still head-up pose.
- **The trot is not speed-matched for most of the walk.** It advances by the metres walked (`reindeerWalked`, one key per 0.36 m, at most one key per frame), so the hooves keep pace only below 4.3 m/s. The cutscene timing (T-030) moves the reindeer 18–41 m in 4 s, peaking at 7–16 m/s, so the keys match during only 16–38 % of each walk (the start and the arrival) and the hooves slide in between. Same case as Santa's walk-out (ADR 0009).
- The legs are rigid and Meshy stood the model with long hoof soles, the hind hooves well behind their hinges. A swung leg rocks onto its toe or heel, so a planted pair of the trot sits up to about 2 cm off the snow (measured in renders: 1–3 cm) rather than exactly on it.
- The spike's open-loop seams are inside the body at every tested angle. The trot swings legs to 39° (forelegs 39° back, hind legs 39° forward) and the hop to 30°; renders from the side, below and behind at those angles showed no hole. That is a judgement from renders, not a measurement.

**Update (owner, 2026-11-29):** Nova's gold star tips are removed, on the model and on the grey box. She keeps the yellow forehead lamp and the privacy blur. SPEC.md still says she "navigates by her star-tipped antlers".

**Update (owner, 2026-11-29):** Nova's light is now a head torch on top of her head, not a lamp on her forehead. It is a silver flashlight body on a dark mount at (0, 1.77, 0.58) in model space, tilted 0.2 rad nose-down, fixed to her Head joint. It has a yellow lens, the lens glow and a soft additive beam cone (1.2 m). The glow and beam drop with the soft effects, like the other halos (`novaHead` in `src/world/Reindeer.tsx`).

**Update (owner, 2026-12-01):** Nova's head torch has no beam cone any more, just the glowing lens and its soft halo.

**Update (2026-12-01, T-096, ADR 0026):** the open piece ends are now measured in every key, not only judged from renders. The body's never show. Two open edges Meshy left show in the bind pose already: one on the muzzle (63 mm out) and one at the top of the left hind thigh (24 mm, 38 mm in the hop and trot), a hairline slit seen only up close. A test in `tools/assets/rig.test.ts` bounds them.
