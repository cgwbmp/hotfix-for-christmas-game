# T-015 In-game phone

Phase: 1 · Depends on: T-004, T-005 · Spec: "Messages, text and languages", "Comfort and access"

## Goal
The only channel for story and instructions: a group chat on a phone in the bottom-right.

## Do
- Collapsed phone icon always visible bottom-right, including during puzzles; unread badge.
- New message: buzz animation (+ SFX hook for T-018), preview bubble with sender avatar/name and text for ~4 s (longer for longer text; ~ 250 ms per word, min 3 s). Queue multiple previews; never stack more than one on screen.
- Tap/click → full thread in a group chat `#incident-xmas-eve` with Santa, Pip, Snowall, and system messages (e.g. "Santa added you…", log fragments as distinct "file/log" cards).
- Typing indicator before scripted messages; per-message delays come from the script data (T-016).
- Settings in the phone header: EN/RU switch (T-004), and the mute toggle (T-018). Separately, a mute button stays visible in the HUD at all times (spec: always available).
- Generic messenger look; must not resemble any real app's logo or exact design.
- Redaction rendering: text segments marked as redacted (from the script) render as a black bar of matching width, with `aria-label` "name redacted" (i18n). When the redaction lifts (T-030), bars in past messages wipe away to reveal the name.
- Phone history persists (delivered message ids in T-003) and re-renders in the current language.
- Max 1–3 sentences per message: enforce with a unit test over `en.json`/`ru.json` script keys (sentence count ≤ 3).

## Acceptance
- [ ] Previews never cover the joystick or the "Enter station" button on 640×360.
- [ ] Opening the thread pauses walking input; closing restores it.
- [ ] Switching language mid-thread re-renders all past messages.
