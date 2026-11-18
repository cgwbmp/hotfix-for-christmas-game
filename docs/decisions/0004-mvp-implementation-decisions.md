# ADR 0004: Decisions the spec left open during the grey-box MVP

Status: accepted for the MVP (2026-11-18); everything here can be revisited at the T-042 gate.

| Decision | Choice | Why |
|---|---|---|
| Navigation puzzle's repeat block (T-028) | A **loop** block: "run the program again from the first slot, once". | The task's example, ×2 applied to the next block, never saves a slot (×2 + forward = forward + forward), so no stage could need it. The loop does: the 12-move route fits 7 slots only with it, and the solver proves the stage needs it. |
| Preview bubbles (T-015) | A full queue, one bubble at a time, ~250 ms per word (minimum 3 s). A puzzle's goal line jumps the queue. Over a puzzle a bubble lets taps through. | The spec says queue, never stack. The goal line is what the player needs when a puzzle opens. |
| Mary's turning (T-011) | Smooth turn towards the direction of motion (12 rad/s), not 45° snaps. | It reads well with WASD and the analog joystick; the body pose still steps on the 12 FPS clock. Revisit with real art. |
| Re-entering solved hangars (T-013) | No "Enter" button at solved hangars. | Keeps the forest simple; question for T-042. |
| Wrong attempts in the filter (T-025) | "Check" reports only how many packets are wrong. | Saying which ones would make it trivial (task default). |
| Takeoff cutscene (T-030) | 15 s on the wall clock, not skippable. Santa boards; Mary stays on the ground. | Task defaults; skip is a T-042 question. |
| After the ending (T-030) | All plaques show checks; a star button reopens the final card; "Start over" clears the save after a confirm. | Proposal for T-042. |
| Share (T-031) | Touch devices: share sheet (picture + link). Desktop: copy link and picture; if the browser can't, copy the link and offer a download. | T-031 splits mobile and desktop this way. |
| Rendering under a puzzle (T-014) | The 3D forest stops rendering while a full-screen puzzle is open. | Saves battery and CPU on phones; the puzzle backdrop covers it. |

## Owner decisions (2026-11-18)

| Decision | Replaces |
|---|---|
| Language and sound controls live only in the top-right corner of the screen, always visible (also over puzzles). Language is a select (English / Русский). The phone has neither. | T-015 "settings in the phone header". |
| In the cold open, the chat opens by itself with the first line while the camera is close on Mary. It closes when the camera pulls out (1.8 s after Snowall's line), unless the player already closed it. | T-017 "phone buzzes… three scripted messages" as preview bubbles. |
| The end screen has no Share and no Credits buttons; it keeps "Start over" and "Close". | SPEC "How a session goes" step 8 (share button) and T-031; T-030 "credits link". The share picture renderer and share flow code remain, unused by the UI. |
| Naughty-or-nice filter: packets have three visible features (shape, stripes, picture; no dots). Rule: (round AND striped) OR has a star. The validator covers three-part rules. | T-025's example "has stripes AND an odd number of dots" (too hard), then "round" (too easy), then "round AND striped" (a step up). |
| The hangar (puzzle) screen shows only the system name, not the reindeer's name. | T-014 overlay header with the reindeer name. |
| Gift list: six children and six gifts, only direct clues (✔ gets / ✘ doesn't get) grouped on one card per child, pictures only (the sentence is read by screen readers). Solvable step by step in several rounds; every clue needed. | T-022's 4×4 with "next to" / "left of" picture clues (not obvious), then a 4×4 with direct clues (too simple). |
| No help button and no "how it works" animation in hangars; Pip's goal message is the only introduction. Puzzle modules keep their `MechanicLoop` component, unused. | SPEC "Rules shared by every puzzle" (a short looping animation of the mechanic) and T-014's "?" replay. |
| Hangar Reset and Close buttons sit bottom centre. On short screens (height ≤ 420 px) they sit top centre, between the title and the language/sound corner, so boards with 44 px pieces still fit at 640×360. | T-014's header with close/reset at the top right. |
