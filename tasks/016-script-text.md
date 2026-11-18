# T-016 Script: all game text in EN and RU

Phase: 1 · Depends on: T-004, T-005 · Spec: "Story", "Cast", "Messages, text and languages"

## Goal
Write every line the player reads, in both languages, as data.

## Do
- `src/game/script.ts`: ordered message definitions `{ id, sender, textKey, delayMs, trigger }` for: cold open (added to channel + 3 messages: Santa locked in, Pip panics, Snowall reports intruder contained); a Pip goal sentence per puzzle (one sentence each); a Snowall reaction per solve (cheerful, overconfident, never mean); a log fragment per reindeer (9 fragments that together reveal the accident: AI-written code, no review, Santa matched "stranger who enters homes at night"); the finale (fragments add up, Pip owns up unprompted, emoji hugs from Santa/Mary/Snowall, door marker appears); approve-fix screen text; ending card; UI strings (buttons, prompts, rotate screen, errors).
- Redacted lead reindeer (T-008): until `navigation` is solved, every mention of its name renders as a redaction (`████` in text, read as "name redacted" by screen readers). Write a short running gag: Snowall classified the name as sensitive personal data; Pip: "boss, even I can't see her name"; one or two in-between jokes (e.g. Santa trying to guess it and Snowall blanking that too). Never hint at the old name (no "R████", no red nose). The reveal line comes right after the navigation solve (T-030). The revealed name is Nova (RU: Нова); she navigates by her star-tipped antlers.
- Tone: cozy, comic, 10+, nothing scary or cynical; nobody blamed. Pip calls Mary "boss".
- Each message 1–3 sentences.
- RU draft follows `docs/text-style.md` naming rules; mark the RU file as "draft, pending owner proofread" (final in T-084).
- Reindeer names come from i18n keys so a T-008 rename is a text-only change.

## Acceptance
- [ ] Sentence-count and key-parity tests pass.
- [ ] A dev page `?debug=script` lists the whole script in order for review in both languages.
- [ ] Owner reviewed EN story beats (record in PR).
