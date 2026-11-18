# T-017 Cold open

Phase: 1 · Depends on: T-015, T-016, T-011, T-019 · Spec: "How a session goes" step 1

## Goal
Player is walking within 30 s of the page becoming interactive, with no title menu or tutorial screen.

## Do
- Camera starts zoomed in on Mary beside the sleigh; phone buzzes "Santa added you to #incident-xmas-eve"; three scripted messages; camera eases out to play view; pulsing WASD (desktop) or joystick (touch) hint until the player first moves.
- Audio is locked until first user gesture (T-019). The cold open must still read well silently; the first tap/key also unlocks sound.
- First visit only. Returning players (any saved progress) start beside the sleigh in play view with chat history intact. Assumption: a player who finished the game and reloads also skips it — confirm at T-042.
- Player can move as soon as the camera starts zooming out; skipping the rest is implicit.

## Acceptance
- [ ] e2e: from load to movement-enabled ≤ 30 s, measured; movement hint disappears after first move.
- [ ] Reload after first move → no cold open.
