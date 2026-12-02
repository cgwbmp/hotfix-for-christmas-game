# ADR 0015: Clay puzzle pieces, UI art and typography

Status: accepted (owner, 2026-11-20). The owner approved the look and kept Mary's avatar, the fragment icon and font weight 800. The Open Graph image was redone title-only, and the web manifest set to fullscreen landscape; see "Owner's answers". Stills are in `docs/art/t059/`.

## Context

The owner decided on 2026-11-20:

- **Puzzle sprites.** Clay-rendered in code, for free. They use the world's clay material and lighting (ADR 0013), and a deterministic capture tool (`tools/capture-sprites.ts`, dev-only `?capture=sprites`, headless Chromium) renders them. Playwright is allowed only for capture and screenshot tools.
- **Accessibility is the hard constraint.** Every shape distinction, test id, ARIA label and interaction stays as it is. Thin lines stay crisp vector over the clay.
- **Font.** Nunito, self-hosted from `@fontsource/nunito`, Latin and Cyrillic only, as few weights as possible, with the OFL next to the files.
- **Phone.** A generic messenger skin, with avatars rendered from the 3D characters.
- **HUD icons.** SVG, in the clay palette.
- **Favicon, app icons, Open Graph image.** Static and same-origin. The Open Graph image comes from the share render.

The JS budget is 420 KB gzip; the game was at 414.4 KB.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| How a glyph becomes clay | **Height fields from the MVP's own SVG.** For each drawn element of a glyph, fill and stroke apart, the capture page rasterises it exactly as the browser draws it. An exact distance transform of its silhouette gives a height field: a round coil for a stroke, and a slab with 9-unit round shoulders (per 100) for a fill, plus faint seeded "hand-pressed" noise. The height field becomes a normal map on a flat quad with the clay `MeshStandardMaterial`. Layers stack 1.2 units apart in document order and cast soft shadows on each other, and on a transparent ground (`ShadowMaterial`) 4 units below (`src/debug/capture/clayFromSvg.ts`). | First tried: extruded `SVGLoader` shapes with a rounded bevel. Bevels big enough to look like clay ate small and concave shapes: the bell's clapper and the tree's trunk vanished, and the moon tore. Shapes are the hard constraint, so those were dropped. The height-field silhouettes are the MVP's pixels, so every shape distinction survives by construction (`docs/art/t059/puzzles-greyscale-844x390.png`). |
| Light and look | `src/world/look.ts` unchanged: `installClayShading`, ACES at exposure 1.2, the same sun and sky colours and intensities, PCF radius 4. The sun sits in sprite space as the world's sits over the ground: upper left, at the same angle to the face. | Same material and lighting as the world, as asked. A face lit like the ground renders at the ground's brightness. |
| Sources | Every sprite renders from the component the view also draws (`PadIcon`, `ChildIcon`, `HouseSvg` and so on). Some inline MVP SVG moved into small exported components for this; markup and colours are unchanged. | One source of truth: change a glyph and `pnpm sprites` follows it. |
| Crisp vector kept on top of the clay | **Engine:** the wire paths and the flow dashes, over a clay slab per tile; the spinning fan over the clay engine body. **Comms:** each symbol's ink outline over its clay body; the feedback stars. **Navigation:** the command arrows over a clay brick; the beam path; the crash badge. **Stealth:** the beam; the sensor's check or ring. **Route:** the visited check; the path line. **Filter:** the packets' colours, stripes, pictures and outlines, multiplied over a white clay shape (`mix-blend-mode: multiply`, isolated per packet). **Weather:** plug shapes, numbers and pips over a clay battery cell. | Thin lines (wires, code symbols, arrows) and every non-colour state mark stay sharp at 24–44 px on phones and at 2×. If a sprite fails to load, the state marks are still there. Filter packets come in 16 colour, stripe and picture combinations; one white clay shape per outline, with the MVP paint multiplied on top, covers them all with three sprites. |
| Lit sprites never turn | One sprite per orientation: mirror `/` and `\`, four sleigh headings. The engine's demo tile turns only its wire, and the navigation demo swaps the north sprite for the west one instead of rotating. | Turning a lit sprite would swing its light away from the upper left. |
| Runtime | `<Clay id>` (`src/ui/Clay.tsx`): a decorative `<img alt="" draggable=false aria-hidden>` over its vector fallback. The fallback is hidden for 250 ms (CSS), so a cached sprite never flickers; a slow or failed sprite shows the MVP vector. `SvgClay` is the same inside the navigation map's SVG (`<image>`). The pointer, click, drag and keyboard handlers, test ids, `data-*` and ARIA all stay on the original buttons and cells. Images take `pointer-events: none` and are not draggable, so the drag puzzles still get their pointer streams. A view preloads the sprites it switches to (lit pad, visited house, lit sensor, sleigh headings). | No test id, label or interaction changed. Checked with the real mouse on the dev server: a mirror dragged from the tray to a cell and from cell to cell, a route drawn by dragging, and two navigation blocks reordered by dragging all worked. The click paths were driven in every puzzle by the screenshot runs. |
| Encoding and manifest | Rendered 3× larger, downscaled with lanczos3 by sharp, then WebP q90 with full-quality alpha at effort 6. Each sprite is about twice its largest CSS size (64–240 px). `src/game/sprites.manifest.ts` maps each id to a 12-digit content hash (`?v=` for cache busting). `SpriteId` is typed from it. | Smallest manifest that still busts caches: about 1 KB of JS. WebP with alpha works in every browser on the matrix. |
| Determinism | SwiftShader WebGL, a fixed canvas size and DPR 1, fixed encoder settings, seeded noise and no clock. Two full runs gave **byte-identical** output: all 67 files (62 WebP, 4 PNG, the manifest). | As asked. |
| Avatars | Santa, Pip and **Mary** come from their shipped GLBs in their rest poses: the top of each model, facing the viewer, on a pale tint of the sender's colour. Snowall is its own screen face (the same drawing as `Snowall.tsx`) turned into clay. The system gets a flat gear icon. The phone header shows the group's three faces. The code-fragment card's 📄 became an SVG page icon. | Mary sends messages too, and an emoji next to three portraits would jar. Not on the owner's list: see "Open for the owner". |
| Font | Nunito 400, 700 and 800, Latin and Cyrillic subsets, six woff2 files of 72.8 KB in all, in `public/assets/fonts/` with `OFL.txt` (`pnpm fonts`, `tools/fonts.ts`). `@font-face` with `font-display: swap` and @fontsource's unicode ranges (`src/app/fonts.css`), so a browser fetches only the faces its text needs. An English page fetches the three Latin files plus Cyrillic 700, for "Русский" in the language picker (57.5 KB, logged). The system stack stays behind it. The CSS's 600 resolves to the 700 face by normal font matching. Canvas text (the share picture and the cabin sign) waits for `document.fonts.load` (`src/ui/fonts.ts`). | Every character in `en.json` and `ru.json` is inside the two subsets except emoji, which come from the system emoji font. A canvas does not trigger a font load by itself, so it would otherwise draw in the fallback. |
| HUD icons | `src/ui/icons.tsx`: speaker on and off (mute button and sound hint), phone, enter (on "Enter hangar" and "Enter office"), and the edge marker. Inline SVG in palette red, cream, gold and evergreen with ink outlines and a soft highlight at the upper left. | Same-origin, no requests; they match the clay pieces' light. |
| Favicon and icons | `public/favicon.svg` is the vector twin of the clay app icon: a red hangar with cream and gold bands on snow. `pnpm sprites` renders the clay icon as PNG at 512, 192, 180 (apple-touch, full bleed) and 32. There is a minimal `manifest.webmanifest`: name (English only), icons, colours, `start_url: "."`, `display: "fullscreen"` and `orientation: "landscape"` (owner, 2026-11-20). | PNG is what touch icons and crawlers accept. |
| Open Graph | First version: the share picture with its title banner and the ending line. Replaced on the owner's answer by a title-only, language-neutral image; see "Open Graph (revised)". | Made from the share render, as asked. |
| Sub-path | Every `index.html` link and the font URLs in the CSS are absolute site paths, and Vite adds the base. Built with `BASE_PATH=/hotfix/`, they came out as `/hotfix/favicon.svg`, `/hotfix/og-image.jpg`, `/hotfix/assets/fonts/…`. Sprite URLs use `import.meta.env.BASE_URL` (unit-tested under `/` and `/hotfix-for-christmas/`). | Works on GitHub Pages under a repo path. |
| `pnpm check-assets` | Now also checks every sprite in the manifest (exists, WebP with alpha, hash matches, nothing unlisted, total within `spritesKB` 400), the icon PNG sizes, `favicon.svg`, `manifest.webmanifest`, `og-image.jpg`, and the fonts with their licence (`fontsKB` 120). | In the style of the backdrops. |

## Consequences

- **JS:** 414.4 → 417.5 KB gzip of 420. The sprite manifest, `Clay`, the icons and the phone changes add about 3.1 KB; the headroom is now 2.5 KB. No capture code ships: it sits behind `import.meta.env.DEV`, and the built bundles do not contain `clayFromSvg`, `SVGLoader` or `renderToStaticMarkup`.
- **Downloads outside the JS budget:**

  | What | Size | When it loads |
  |---|---|---|
  | Sprites (62 files) | 210 KB | Each puzzle's sprites when it opens: 3 KB (weather) to 72 KB (stabilizers' eight pads); the avatars, 12.5 KB, preloaded when the app starts (after the JS, not blocking the forest) |
  | Fonts | 73 KB for all six files | An English page fetched 57.5 KB (Latin 400/700/800 and Cyrillic 700 for the language picker); a Russian one up to 73 KB |
  | Icons (4 PNG) | 156 KB | Only by browsers and home screens that ask for them |
  | Open Graph image | 109.5 KB | Only by link previews |

  None of these is in the time-to-playable payload.
- **No third-party requests.** In screenshot runs every non-same-origin request was logged: none, on the dev server (EN and RU at both sizes) and on the built site under `/hotfix/` (EN at both sizes, RU at phone size).
- **Russian text:** no overflow at 1280×720 or 844×390. That covers the HUD, the phone, all nine puzzles, approve and ending, checked by a DOM scan for text wider or taller than its box or off screen, and by eye. No CSS fix was needed. Tightest: "Повторить последовательность" (stabilizers), the filter title, the navigation result line, the comms legend (`docs/art/t059/ru-*`).
- **Pip's preview bubble** still covers the right of some boards at 844×390, and the approve button: overlap from the existing preview behaviour, the same in EN (ADR 0014 left it as is).
- The clay reads most at desktop sizes. On a phone, the 24–30 px clue icons and symbols read as soft shaded icons: the crisp outlines carry them.

## Owner's answers (2026-11-20)

1. **The look:** approved: clay pieces, avatars, HUD icons and app icon.
2. **Font weights:** all three kept, 800 included.
3. **Mary's avatar and the fragment page icon:** kept.
4. **Open Graph:** title-only and language-neutral, with no ending text and no spoiler (see "Open Graph (revised)" below). The `og:image` stays a site path for now.
   - **Open item for deploy:** an absolute `og:image` URL needs the deploy domain, which is not in the repo. Set it when the domain is known, in the deploy step or in `index.html`.
5. **Web manifest:** `display: "fullscreen"` and `orientation: "landscape"`. Its `name` stays English only for now; one manifest cannot follow the player's language.
6. **Third-party notices:** the Nunito OFL (`assets/fonts/OFL.txt`) goes into them; noted in T-008.

## Open Graph (revised, 2026-11-20)

`pnpm og` (`tools/capture-og.ts`) now renders the forest from the share picture's camera (`renderForest`), at the start of the game: nothing solved, plaques showing "!". It puts the game's clay emblem in the middle: the app icon's hangar, rendered by the capture page as `og/emblem` and skipped by `pnpm sprites`. The emblem has **no words**, so the image is language-neutral. The preview card's own title text (`og:title`) names the game. A worded title would have to pick English or Russian, or carry both, which is crowded at link-preview size.

- Output: 1200 × 630, JPEG q84, 109.5 KB.
- Captured with reduced motion. Reruns land on one of **two** frames, which differ only in Pip's stride by the cabin (39 pixels), because the frame depends on load timing. It is not fully deterministic; pinning it would mean faking the game clock through loading. The file is committed.
