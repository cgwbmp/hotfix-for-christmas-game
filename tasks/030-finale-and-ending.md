# T-030 Finale and ending

Phase: 1 · Depends on: T-028, T-029, T-016 · Spec: "How a session goes" steps 7–8

## Goal
The story closes with one meaningful action and a short, joyful ending.

## Do
- After `navigation` is solved: the redaction lifts first — black bars on the nameplate and in past chat messages wipe away (slow, no flash), the face blur dissolves, and the name Nova appears for the first time (Snowall: something like "Name declassified. You're welcome."). Then the finale chat (fragments add up, Pip owns up, emoji hugs), then `!` on the cabin door of Santa's office.
- At the door, "Enter" opens the approve-fix screen: a code-review-style card (diff: whitelist Santa) with one "Approve" button. This is the review Pip never asked for. No way to fail.
- Santa walks out of the cabin (placeholder tween), 15 s takeoff cutscene: the nine reindeer leave their hangars and harness up at the sleigh (top-left), Santa boards while Mary waves from the snow (default; confirm at T-042), the sleigh lifts off over the trees, full music mix. Skippable after first viewing only? Spec silent; default: not skippable, it is 15 s. Note for T-042.
- Final card: "You saved Christmas" (i18n), share button (T-031), credits link.
- What happens on reload after the ending: all plaques show checks, ending card reachable from the phone; plus a "start over" option that clears the save (confirm dialog). Mark as a proposal for owner approval at T-042, since the spec does not cover it.

## Acceptance
- [ ] e2e: from 9 solved to final card through real input.
- [ ] Cutscene length 15 s ± 1 s.
