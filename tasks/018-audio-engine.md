# T-018 Audio engine (synthesized music and SFX)

Phase: 1 · Depends on: T-005 · Spec: "Sound", "Comfort and access"

## Goal
A layered music system and SFX bus. Music and SFX are synthesized in the browser from note and parameter data written by Claude (T-070, T-071), so there are no audio files to license or download.

## Do
- Web Audio API directly (no per-track `<audio>` players; they drift). Buses: master → music, sfx. Mute = master gain 0, persisted (T-003).
- Music: a sequencer that reads a score (TS data) and schedules notes ahead on the `AudioContext` clock (lookahead scheduler, ~100 ms window, `setTimeout` only to wake the scheduler, never to time notes). One base track (thin, slightly off-key) + 9 instrument tracks share one clock, so they cannot drift. Each track has its own gain; a track fades in (2–4 s ramp) when a station is solved. A separate takeoff arrangement plays for the cutscene.
- Off-key: per-note detune parameter on the base track that eases towards 0 as layers are added (exact curve set in T-070).
- Instrument voices as small synth patches (oscillators, FM, filtered noise, Karplus-Strong pluck), with a voice cap and voice stealing so phones don't overload. For the MVP a simple placeholder score is enough; the real score is T-070.
- Fallback if T-061 shows phones can't keep up: render each track once with `OfflineAudioContext` at load time into `AudioBuffer`s and loop those (still no downloaded files). Record the decision in an ADR.
- Synth patches are defined in code; nothing to download. Keep audio-thread CPU on reference phones under ~15 % (measure in T-061).
- Pause on `visibilitychange` hidden; resume on visible.
- SFX API: `playSfx(id, { variation })` with small pitch randomisation.

## Acceptance
- [ ] Tracks stay in time after 10 minutes, including after a background tab returns (test: scheduled note times vs clock; manual listen noted in PR).
- [ ] Mute persists across reload and is applied before any sound plays.
