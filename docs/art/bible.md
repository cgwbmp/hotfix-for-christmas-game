# Art direction bible

Status: **draft for owner review** (T-050, 2026-11-18). Sources: SPEC "Look", "Cast", "Animation style"; `references/world.jpeg`, `references/characters.jpeg`.

## Look

- **Clay.** Smooth matte surfaces, soft chunky shapes, handmade plasticine. Fingerprints and tool marks may show faintly; never a sculpted-detail look.
- **Shapes.** Thick, rounded and readable from the top-down play camera. Nothing thinner than a finger of clay: no thin rails, wires, blades or strands. Thin real-world parts (propeller blades, antlers, glasses) are drawn as fat rounded rolls.
- **Surfaces.** Matte, low specular, no glossy plastic, no metal shine except a soft satin on gold trims. One clay colour per part, with a subtle colour variation inside it.
- **Lighting reference.** Soft, warm studio light from the upper left, large soft shadows, no hard rim light; `references/world.jpeg` is the target mood.

## Palette tokens

Same tokens as `src/world/palette.ts`, so placeholders and final art agree.

| Token | Hex | Use |
|---|---|---|
| festive red | `#c8322b` (dark `#9e2420`) | hangar shells, Mary's hoodie, Santa's suit |
| evergreen | `#2f6b3a` (dark `#24532d`) | trees, Pip, doors |
| cream | `#f1e3c4` | hangar bands, Santa's fur trim, paths |
| gold | `#d4a634` | hangar trims, buckles, Nova's star tips |
| snow | `#f7f4ee` | ground |
| wood | `#7a4b2a` (dark `#5a361d`) | cabin, trunks |
| reindeer | `#9b6a43` | reindeer coat |

## Proportions

- **Characters:** chunky toy figures, heads about one third of body height, short legs, mitten-like hands. Mary about 1.6 m in world units, Santa wider and slightly taller, Pip about two thirds of Mary.
- **Reindeer:** stubby legs, round body, short antlers made of fat clay rolls; 2.0 m to the antler tips (owner, 2026-11-19).
- **Hangars:** squat half-cylinder sheds, about 3× Mary's height, arched double door.
- **Trees:** stacked rounded cones with a short brown trunk, three to four tiers.

## Animation

Copied from SPEC "Animation style":

> Stop-motion toys: clay-looking figures that move like rigid plastic or cardboard.
> - **Interpolation and timing:** stepped interpolation at a low frame rate (8–12 FPS), with snappy pose-to-pose motion and abrupt transitions. There are no smooth in-betweens; a character snaps from one held pose to the next.
> - **Rigging and physics:** hinged pivot points, paper-doll rigging, ball-joint articulation and zero mesh deformation. Body parts stay solid, like plastic or cardboard, and never bend like flesh.
> - **Character feel:** a static painted face, rigid posture, stiff weight transfer and toy-like inertia.
> - **What steps and what stays smooth:** character and prop poses step. Mary's position on the ground, the camera and the 2D UI stay smooth.

Faces are painted into the texture; no facial rig and no blend shapes.

**Reference clips: to be supplied by the owner** (stop-motion toy animation the owner likes).

## Character sheets

- **Mary Claus (player).** Silver hair in a messy bun, round thin-rimmed glasses, warm smile. Red hoodie with cream drawstrings, dark charcoal cargo trousers rolled at the ankle, red sneakers with white soles. Olive crossbody bag with a wrench, cables and a screwdriver sticking out; cables and pliers in a side trouser pocket. Job-defined: she is the engineer. No apron, kitchen or cookie clichés. Source: left figure in `references/characters.jpeg`.
- **Santa.** Cute rounded clay Santa: big cream beard, red suit with cream fur trim, dark brown belt with a gold buckle, brown mittens, black boots. Source: middle figure.
- **Pip (junior elf).** Small, big pointed ears, rosy cheeks, green pointed hat, green tunic with gold trim and a red collar, red-and-cream striped sleeves, curled green shoes with gold bells. Source: right figure.
- **Snowall.** No body: appears only as faces on screens (poles and above hangar doors).
- **Nine reindeer.** One shared model for all eight, with no accessories or per-reindeer details (owner, 2026-11-19); the nameplates tell them apart. **Nova** (lead, navigation): star-tipped antlers that glow softly once freed; **no red or glowing nose**. While locked: Snowall's pixel-blur over the face and a blacked-out nameplate (built in code, T-054). Nova is not generated until T-008's look check is done.

## Prompt template

Every reference image and model prompt uses this frame; fill `SUBJECT` and `SHAPE NOTES`.

```text
Handmade clay (plasticine) toy figure of SUBJECT. Smooth matte clay, soft chunky rounded shapes,
subtle hand-pressed texture, warm festive palette of red, evergreen, cream and gold.
SHAPE NOTES. Single object, whole and centred, nothing cropped, on a plain warm cream background,
soft even studio light from the upper left, gentle soft shadow.
```

Negative cues, written into the prompt as "no …" (Meshy has no negative-prompt field): no realism, no photographic skin, no glossy plastic, no metal shine, no thin parts, no fine hair strands, no text, no logos, no busy background, no other objects.

Characters add: "standing in a T-pose, arms straight out to the sides, legs slightly apart, facing the camera".

## Meshy setup

- CLI: `meshy-cli` 0.8.6, a dev dependency (`pnpm add -D meshy-cli@0.8`).
- Runner (always this, never a `meshy` on PATH):
  `MESHY_CONFIG_DIR="$PWD/.meshy" "$PWD/node_modules/.bin/meshy" … --format json --no-update-check`
- Session: `.meshy/` in the project, gitignored. Owner signed in with the device flow on 2026-11-18; `auth status` verified, balance 974 credits (954 monthly, resetting 2026-12-18; 20 permanent).
- Plan: **Meshy Pro** (owner, 2026-11-18). Recorded in every provenance file and for T-008.
- Workspace for raw output: `assets-src/meshy/`, one folder per asset (`assets-src/meshy/<asset>/`). Meshy deletes task files after 3 days, so every approved result is downloaded the same day.

### Model choice (from the skill's "models by project")

| Asset kind | Geometry | Texture | Target triangles (budget in `tools/asset-budgets.json`) |
|---|---|---|---|
| Characters to rig | `meshy-t2.5` smart topology, T-pose | `meshy-n1` 2K | 7,500 (15k) |
| Reindeer | `meshy-t2` smart topology | `meshy-n1` 2K | 6,500 (8k) |
| Hangar shell | `meshy-t2` | `meshy-n1` 2K | 7,500 (10k) |
| Roof prop | `meshy-t2` | `meshy-n1` 2K | 4,000 (5k) |
| Tree | `meshy-t2` | `meshy-n1` 2K | 1,200 (1.5k) |

**Owner limits (2026-11-18):** no model over **8,000 faces**, standard texture resolution (2K), keep files light. Every downloaded GLB is measured with the free `meshy inspect faces` before it is accepted. Reference images use `gpt-image-2-5-flare`; image-to-image anchored on a reference file keeps the set consistent.

The 8,000-face limit applies to raw Meshy models. The shipped rig may add joint geometry: Mary ships at **9,175 triangles** (7,789 raw, plus faces clipped at the joints and two shoulder balls, T-052), accepted by the owner on 2026-11-18. T-053's cut caps raised it to **9,732**, accepted on 2026-11-19 (ADR 0009); Santa ships 9,162 and Pip 8,961. All are within the 15k character budget. T-057's rig fixes (exact arm and collar cuts, ADR 0013) make them Mary 9,820, Santa 9,286 and Pip 9,046.

### Approval route per asset

1. Reference image (crop of a reference, or image-to-image from one) → **owner approves**.
2. Image-to-3d from that image task → rendered thumbnail → **owner approves**.
3. Only then the next stage (rigging) or the next asset. One asset at a time.

## Cost estimate

Prices from the published Meshy price list (<https://docs.meshy.ai/api/pricing.md>, read 2026-11-18): image-to-image (GPT image) 12, text-to-image (GPT image) 9, image-to-3d with smart topology + `meshy-n1` 2K 15, rigging 5, animation 3 per action, retexture 10, remesh 5. Estimates only; the real charge is the task's `consumed_credits`.

### T-051 style spike

| Asset | Stages | Credits |
|---|---|---|
| Mary | image-to-image (isolate her from the line-up; Santa's mitten overlaps her hand) 12 + image-to-3d 15 + rigging 5 (bundled walk clip is free) | 32 |
| One reindeer (not Nova) | image-to-image 12 + image-to-3d 15 | 27 |
| Hangar shell | image-to-image 12 + image-to-3d 15 | 27 |
| One roof prop (stabilizer propellers: thin blades, the hardest case, owner's pick) | image-to-image 12 + image-to-3d 15 | 27 |
| Pine tree | image-to-image 12 + image-to-3d 15 | 27 |
| **Approved by the owner (2026-11-18)** | | **140** |
| Possible reruns: not approved; each one is asked for separately | 12 per image, 15 per model, 10 per retexture | — |
| **Actual (2026-11-18)** | base 140 + Mary's thumbs edit 12 (owner-approved) | **152** |

Exception: the hangar shell came out at 8,191 faces (target 7,500); the owner accepted it over the 8,000 limit.

### T-053 to T-056 (rough, for planning; approved per task later)

| Task | What | Credits |
|---|---|---|
| T-053 | Santa and Pip (32 each) + about 10 library actions if the library route wins (30) | ~95 |
| T-054 | Nova brief (27), harness (27), nine accessories (9×27) | ~300 (owner approved 243 on 2026-11-19, then dropped the accessories the same day: one shared model, base reused from the spike; Nova waits for T-008) |
| T-055 | 2 more trees, cabin, sleigh, Snowall screen and camera, snow drift (7×27) | ~190 (owner approved 81 on 2026-11-19: cabin, sleigh, Snowall pole; pine reused, drifts in code) |
| T-056 | 8 more roof props, plaque (9×27), nine interior sets at about 2 pieces each (18×27) | ~730 (owner approved 216 on 2026-11-19: 8 roof props, crop-only image-to-3d at about 15 each; plaque in code; interiors deferred to T-058). **Actual (2026-11-19): 126**: globe 15, dish 15, scroll 27, dome 15, control box 27, beacon 27 (the scroll, box and beacon took an owner-approved image-to-image step first); the engine pipes, stealth cloth, filter hatch and plaque are built in code |
| Reruns, about 30 % | | ~400 |
| **Total after the spike** | | **~1,700** |

That is more than the current balance (974) plus one monthly reset (954) minus the spike. The largest line is the interior sets; T-058 renders the backdrops as images, so fewer, larger interior pieces or reusing props would cut it. Decide after the spike.

## Provenance

- Each accepted raw asset gets `<name>.provenance.json` beside it: task id(s) and resource for each stage, prompt, models, date, Meshy plan, `consumed_credits`, licence status from T-008.
- The CLI's own sidecars (`*_meta.json`, `meta.json`) contain signed download URLs, so they are gitignored and never committed or pasted.
