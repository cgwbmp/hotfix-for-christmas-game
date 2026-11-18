# T-070 Layered soundtrack

Phase: 4 Audio · Depends on: T-018 · Spec: "Sound", "Platform and tech", "Open risks" #3

## Goal
A cozy festive tune that splits cleanly into a thin off-key base, nine instrument layers, and a full warm mix for takeoff.

## Do
- **Composed by Claude as code**, no third-party music tool or samples (owner decision, T-008). The score lives in `src/audio/score.ts`: tempo, key, bars, and per-track note lists, played by the T-018 synth.
- Original melody. Do not use or imitate the song about the red-nosed reindeer or any carol still under copyright. Short quotes from public-domain carols (e.g. "Jingle Bells", "Deck the Halls") are fine.
- Suggested tracks: base (sparse plucked melody, off-key), then sleigh bells, bass, glockenspiel counter-melody, soft pad, pizzicato strings, woodwind-like lead, kick/brush rhythm, choir-like pad, brass-like swells. Order follows how many stations are solved, not which ones.
- Dev page `?debug=music` with track toggles and a "stations solved" slider for the owner's listening review.
- Caveat: synthesized instruments sound less rich than recorded ones. The owner judges by ear; if the result isn't good enough, the fallback is the owner commissioning or licensing recorded audio (new decision in T-008).
- Spike first (can run before the T-042 gate: it costs nothing and isn't Meshy): 16 bars with base + 3 tracks, for the owner to approve the sound direction.
- Deliver: a 60–90 s loop (base + 9 tracks) and a ~15 s takeoff arrangement in full warmth, matched to the cutscene (T-060).
- Off-key curve: how much detune at 0 stations and how it resolves; tune with the owner by ear.
- Loudness: integrated −16 LUFS for the full mix; each layer combination never clips.

## Acceptance
- [ ] Owner approves the tune at 0, 4 and 9 layers and the takeoff mix.
- [ ] Seamless loop (no click or timing hiccup) at the loop point.
