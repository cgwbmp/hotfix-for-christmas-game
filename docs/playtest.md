# Playtest guide (T-034)

Goal: learn where people get stuck, without tracking anyone. Watch about five friends or family members play the whole game (spec, open risk 2).

## Build

```sh
pnpm build:playtest            # writes dist-playtest/, with the ?playtest stats mode
pnpm preview --outDir dist-playtest
```

Open the game with `?playtest` at the end of the URL. The stats (time in each puzzle, wrong attempts, resets, opens) stay in that browser only. At the end, the final card shows them with a **Copy results** button; the tester pastes them to you. Nothing is sent anywhere.

The release build (`pnpm build`) never contains this mode; CI fails if it does (`pnpm check-bundle`).

Where the playtest build is hosted follows your T-009 decision (private repo, public Pages, or a separate `playtest` path).

## How to observe

- Give one sentence: "It's a short puzzle game; play it however you like." Then stay quiet.
- Don't help, hint or explain. If someone is stuck for 3 minutes, note it and ask "what are you thinking?"
- Ask them to think aloud.
- Note where they hesitate: finding a hangar, entering, reading Pip's goal, the mechanic, the phone.
- Note anything they say out loud about the story or Snowall.

## After the run

1. Which puzzle was hardest? Which was most fun?
2. Was anything confusing about where to go next?
3. Did you read the chat? What happened in the story, in your words?
4. Did you notice the lead reindeer's name was hidden? How did the reveal feel?
5. Anything you wanted to do but couldn't?

## Results template (one per tester)

```
Tester: (first name or initial)   Age group:   Device / browser:
Language: EN / RU                 Finished: yes / no (where stopped)
Copied stats:
  (paste)
Stuck points (puzzle, minutes, what they tried):
Quotes:
Answers to the five questions:
```

## Known issues for testers

- Placeholder visuals: shapes and colours, not the final clay art.
- Music and sounds are placeholders (the final score is T-070).
- On small phone screens, Pip's message bubble can cover a corner of a puzzle for a few seconds; taps pass through it.
- The takeoff cutscene can't be skipped (15 s).
