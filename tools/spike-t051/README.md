# T-051 spike code (reference only)

Throwaway code from the art style spike (T-051), kept so T-052 can port the chosen methods. Not built, not shipped, not tested. Findings: `docs/art/spike.md`.

- `lib/mary.js`: split-parts rig (planar cuts per joint, rigid parts parented to bones, shoulder balls), rigidify variant, hand-written 4-pose walk, Meshy walk on the stepped clock.
- `lib/stage.js`, `*.html`, `forest.jsx`: preview pages (walk, rig, forest with the real `Scene`).
- `shoot.mjs`, `render-glb.mjs`, `glbjson.mjs`: headless renders and GLB inspection.

Run the preview from the project root (raw GLBs must be in `assets-src/meshy/`):

```sh
node node_modules/vite/bin/vite.js --config tools/spike-t051/vite.config.mjs
```

Then open http://127.0.0.1:5791/walk.html (`?rig=A` for the rigidify variant) or http://127.0.0.1:5791/forest.html.
