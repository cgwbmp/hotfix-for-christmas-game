# Hotfix for Christmas: game concept

Status: concept agreed on 2026-11-17, including a walkable 3D world, a playable Mary Claus and an in-game phone. Updated 2026-11-18: the world became a forest clearing with nine hangars (references in `references/`); Nova, the redacted reindeer, replaces R*ph; music and sound effects are composed as code; rights are all reserved. The build plan is in [TASKS.md](TASKS.md). No code or assets exist yet, and no release date is set. This file is the brief for the build.

## Pitch

It is Christmas Eve and Santa is locked inside his own office. A junior elf vibe-coded a new AI security system and shipped it without review; the system has decided that a bearded stranger who enters homes at night is an intruder. You are Mary Claus, head of sleigh systems and Santa's wife, and you are on call. Walk the sleigh forest, free the nine reindeer by solving nine small logic puzzles, find out what went wrong, and approve the fix so the sleigh can take off.

- Solo web game, 15–20 minutes for a full run.
- Public, shared by link, with friends and family as the first audience. No brand.
- All ages (about 10 and up). Cozy and comic, with a modern tech and AI theme. Nothing scary or cynical.
- English and Russian.

## Story

Two days before Christmas, Pip, a junior elf, builds the security AI Snowall with AI-written code and deploys it without a review. Snowall works too well. It flags Santa as an intruder, locks him in his office and quarantines the smart harness of each of the nine reindeer. Each harness runs one sleigh system, so the sleigh cannot fly. Snowall also decides that the lead reindeer's name is sensitive personal data and blanks it out everywhere.

Nobody attacked the North Pole and nobody is blamed. What first looks like a cyber attack turns out to be an accident. Each freed reindeer gives the player one log fragment, and together the fragments show what happened. Pip owns up in the chat without being accused. The finale is a single action: Mary reviews and approves the fix that whitelists Santa, which is the review Pip never asked her for.

### Cast

| Character | Role |
|---|---|
| Mary Claus | The player. Head of sleigh systems, the engineer Santa texts when things break. Silver hair in a bun, round glasses, red hoodie, dark cargo trousers, red sneakers, a crossbody bag with tools and cables. Defined by her job; no kitchen or cookie clichés. The same character for every player. |
| Santa | Locked inside his log-cabin office, visible through its windows, waving and knocking. A cute, rounded clay figure. |
| Pip | Junior elf. Paces nervously outside Santa's office, calls Mary "boss", and states the goal of each puzzle by message. Wrote Snowall. |
| Snowall | The security AI. Cheerful, overconfident, sure it is protecting Christmas. It has no body: it appears as smiling security screens and cameras around the forest, on poles and over hangar doors, and as a bot in the chat. |
| Nine reindeer | Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner, Blitzen and Nova. Each stands by its own hangar in a locked harness and runs one sleigh system. |
| Nova | The lead reindeer, who navigates by her star-tipped antlers. Until her hangar is fixed, her name shows as a black bar (████) on her nameplate and in the chat, and a pixel "privacy blur" hides her face. Pip complains: "boss, even I can't see her name." Fixing navigation reveals her name. She has no red or glowing nose. |

Character reference: [references/characters.jpeg](references/characters.jpeg) (Mary, Santa, Pip).

All dialogue happens on the in-game phone. Nobody is talked to by walking up to them.

## The world

Reference: [references/world.jpeg](references/world.jpeg).

- One location: the sleigh forest, a snowy clearing ringed by clay pine trees. It is a walkable real-time 3D space.
- Nine hangars are spread around the clearing, joined by cream paths. Each has its reindeer beside the door and a prop on the roof that shows its system:

  | Reindeer | Hangar |
  |---|---|
  | Dasher | Engine power |
  | Dancer | Stabilizers |
  | Prancer | Gift list |
  | Vixen | Stealth cloak |
  | Comet | Route map |
  | Cupid | Naughty-or-nice filter |
  | Donner | Weather shield |
  | Blitzen | Comms |
  | Nova | Navigation |

- Santa's office, a log cabin, is at one end. The sleigh is parked at the other end, where a path leads out of the clearing.
- Walking between any two hangars takes under 10 seconds.
- Seen from above. The camera follows Mary, so the whole clearing does not have to fit on one screen.
- Walking is travel only. There are no enemies, obstacles to dodge, collectibles or side tasks.

## How a session goes

1. **Cold open.** The camera starts zoomed in on Mary beside the sleigh. Her phone buzzes: "Santa added you to #incident-xmas-eve". Three messages follow: Santa is locked in, Pip panics, Snowall proudly reports the intruder contained. The camera zooms out to the play view and a pulsing WASD or joystick icon teaches movement. The player is playing within 30 seconds of the start click. Updated 2026-12-01 (owner): every visit opens on a short CAPTCHA-style start card, Snowall's "I'm not Santa" check, because browsers let sound play only after a click; that click starts the music, and the cold open plays with it from its first frame (a returning player goes straight to play). There is still no tutorial screen; the nearest hangar is the tutorial (ADR 0021).
2. **Finding hangars.** Eight hangars show a plaque with an exclamation mark above them from the start and can be done in any order. Small arrows at the screen edge point to unsolved hangars that are out of view. There is no minimap.
3. **Entering.** When Mary comes close to a hangar door, an "Enter hangar" button appears. Click or tap it, or press Enter on desktop.
4. **Puzzle.** The hangar opens as a static clay image of its interior with the puzzle on top. A close button returns Mary to the forest with her progress in that puzzle kept.
5. **Reward.** Solving it frees the reindeer: the plaque above the hangar flips from an exclamation mark to a check, the reindeer hops and perks up, the music gains one layer, and a log fragment arrives on the phone.
6. **Nova.** The plaque above her hangar appears only after the other eight are solved.
7. **Finale.** Solving Nova's puzzle lifts the redaction: the black bars wipe away, including in old chat messages, the blur dissolves, and her name appears for the first time. Then the fragments show the cause, Pip owns up and gets emoji hugs, and an exclamation mark appears on Santa's office door. Mary walks there and approves the fix.
8. **Ending.** Santa comes out of the cabin, and a 15-second cutscene shows the reindeer harnessing up and the sleigh taking off over the trees with the full music, and a final card says the player saved Christmas. A share button copies the link and a picture of the player's forest.

Solved hangars and puzzle progress are saved in the browser. A returning player starts beside the sleigh.

## The nine puzzles

| Reindeer | Sleigh system | Puzzle |
|---|---|---|
| Dasher | Engine power | Rotate wire tiles until power flows from the battery to the engine. |
| Dancer | Stabilizers | Watch a growing light-and-bell sequence and repeat it. |
| Prancer | Gift list | Match 4 children to 4 gifts from picture clues. |
| Vixen | Stealth cloak | Place mirrors to bounce a beam around obstacles to a sensor. |
| Comet | Route map | Draw one path that visits every house once without crossing itself. |
| Cupid | Naughty-or-nice filter | Study what the AI sorted, find the hidden rule, sort the rest. |
| Donner | Weather shield | Distribute batteries so every line reaches its target charge. |
| Blitzen | Comms | Crack a 4-symbol code from the feedback after each guess. |
| Nova (shown as ████ until solved) | Navigation | Order command blocks to steer the sleigh through a grid. The hardest puzzle and always the last. |

### Rules shared by every puzzle

- One hand-made stage per puzzle, the same for every player. No random generation and no difficulty options.
- Sized so most adults solve it in 1–2 minutes; Nova's about 3.
- All nine must be solved to see the ending.
- No hints, no solution reveal, no skip, no timer, no score, no rank.
- No fail screen. A wrong attempt costs nothing and the player can take as long as they need.
- A wrong attempt keeps what the player has done so far: Blitzen keeps its history of guesses, and Dancer replays the current step. Each puzzle has a reset button for players who want a clean start.
- Each puzzle opens with one sentence from Pip that states the goal, plus a short looping animation of the mechanic (how a piece moves, not the solution).
- Feedback that is part of a puzzle counts as its rules, not as a hint. Examples: Blitzen's response to a guess, and Nova's sleigh stopping at the point where the player's program goes wrong.
- Puzzles are 2D by default. A puzzle may become simple 3D during the build if it reads better with depth, decided one by one.

## Messages, text and languages

- All text arrives on an in-game phone in the bottom-right corner of the screen, in one group chat with Santa, Pip and Snowall.
- A new message buzzes and shows a preview bubble for a few seconds. Tapping the phone opens the full thread.
- The phone stays visible during minigames. Pip's goal sentence arrives as a preview bubble when a puzzle starts and can be reread on the phone.
- The chat looks like a generic messenger. It does not copy the logo or exact design of any real app.
- A player never reads more than 1–3 sentences at a time. No voice acting.
- English and Russian. The game picks one from the browser's language on first load. An EN/RU switch on the in-game phone changes it, and the choice is remembered.
- All text lives in one file per language.
- The Russian version keeps the same world: Санта (not Дед Мороз), names transliterated in messages (Мэри, Нова, Пип, Сноуволл), the chat name left in Latin (#incident-xmas-eve). Russian title: "Хотфикс для Рождества". The project owner proofreads the Russian text.

## Look

- 3D clay render: smooth matte surfaces and soft, chunky shapes that look like handmade plasticine.
- Palette: festive red, evergreen, cream and gold. Warm and playful.
- The forest is real-time 3D. Each minigame backdrop is a static pre-rendered clay image of the inside of its hangar.
- Hangars share one shape: red arched sheds with cream and gold bands. The roof prop tells them apart.
- A plaque above each hangar shows its state: an exclamation mark while it needs fixing, a check once it is fixed. The two icons differ in shape, so progress is visible without text or colour.

### Animation style

Stop-motion toys: clay-looking figures that move like rigid plastic or cardboard.

- **Interpolation and timing:** stepped interpolation at a low frame rate (8–12 FPS), with snappy pose-to-pose motion and abrupt transitions. There are no smooth in-betweens; a character snaps from one held pose to the next.
- **Rigging and physics:** hinged pivot points, paper-doll rigging, ball-joint articulation and zero mesh deformation. Body parts stay solid, like plastic or cardboard, and never bend like flesh.
- **Character feel:** a static painted face, rigid posture, stiff weight transfer and toy-like inertia.
- **What steps and what stays smooth:** character and prop poses (Mary, Santa, Pip, the reindeer, the sleigh, roof props) step. Mary's position on the ground, the camera and the 2D UI stay smooth, so controls stay responsive and the camera doesn't judder. This is a default the owner can change.

## Sound

- Music and sound effects only.
- The soundtrack starts thin and slightly off-key. Each freed reindeer adds one instrument layer. The full warm tune plays only at takeoff.
- Music and sound effects are composed by Claude as code (a score and synth settings) and synthesized in the browser. There are no audio files and no third-party audio tools or samples. The melody is original; short quotes from public-domain carols are allowed.

## Platform and tech

- A static website. Progress in the browser's local storage. No server, no accounts, no tracking cookies, no visitor counts.
- Desktop-first: WASD or arrow keys to walk, mouse for puzzles and the in-game phone.
- Also playable on a modern phone in landscape: an on-screen joystick in the bottom-left corner (touch devices only), the in-game phone in the bottom-right, and a "rotate to landscape" prompt in portrait.
- AI is used only at build time. Meshy generates the 3D models and textures, on a plan with a private licence, so the owner owns them. Claude composes the music and sound effects as code. Nothing calls an AI service while the game runs.
- Rights: no open-source licence. The source is public to read, all rights are reserved, and anyone may play the game for free, but not copy it.
- Tooling is in [TASKS.md](TASKS.md).

## Comfort and access

- No puzzle relies on color alone or on sound alone. Dancer's sequence shows lights as well as bells.
- A mute button is always available.
- Nothing flashes.

## Open risks

1. **Names not checked against existing works.** The eight reindeer names from the 1823 poem are public domain. The red-nosed reindeer, a later character that is probably still protected, has been replaced by Nova. The title and the names Mary Claus, Snowall, Pip and Nova were invented for this concept and have not been checked for clashes with existing books, games or products.
2. **A stuck player cannot finish.** Every puzzle is mandatory and there are no hints. The mitigation is tuning: watch about five friends or family members play before release and soften any puzzle that turns out to be a wall.
3. **AI-generated assets in one consistent clay style.** Not yet tried. Generating Mary, Santa, Pip, nine reindeer, the forest, the hangars and nine hangar-interior images so they look like one handmade set is unproven. It is tested in a style spike right after gameplay approval, because Meshy work starts only after that. Synthesized music may sound thinner than recorded music, so a short sample is tested early, before the full score.
4. **3D performance on phones.** Not yet measured. A walkable space with a moving camera is heavier than a fixed scene.
5. **"Not free to copy" is only partly enforceable** (unconfirmed). GitHub's terms let other users fork public repositories on GitHub. In some countries, purely AI-generated art and music may not be protected by copyright.

## Out of scope

Multiplayer, accounts, leaderboards, score or rank, timers, hints, voice acting, languages beyond English and Russian, live AI calls, branding, visitor tracking, random or replayable levels, enemies, collectibles, side tasks, a minimap, character customization, dialogue by walking up to characters.
