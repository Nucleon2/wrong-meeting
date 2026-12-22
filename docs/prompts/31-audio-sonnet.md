# Lane: sound (Sonnet)
Own `src/audio/**`, `public/audio/**`, `art/audio/**`, `dev/audio.html` + `dev/audio.ts`, `docs/credits/audio.md`. Dev port 5187.

Implement the `AudioDirector` interface from `src/contracts.ts`, exported as `createAudio()` from `src/audio/index.ts`. All sound is made by us tonight: synthesised in Python (numpy/scipy) or with WebAudio. No downloaded samples and no paid generation.

- Beds that cross-fade by zone: rain on glass, distant city, air conditioning, fluorescent hum, fridge, lift motor.
- Small sounds: footsteps on carpet, wood and stone, paper, printer, lift ding and doors, chair creak, water pour and sip, pen scribble, projector click on slide change, throat clear, stamp, keyboard, thunder.
- Feeling: a heartbeat that follows nerves (rate and closeness), the room going muffled as panic rises, and the silence timer as a slowly growing clock and chair creaks instead of a beep.
- Music: sparse, dry, slightly comic corporate-noir. Upright bass, brushed drums, vibraphone, muted. Title theme, exploring, tension layers that build with suspicion, short stings for smooth, shaky, contradiction, caught, promoted, and a warm version for the floor 40 ending. Synthesise the instruments with care: it must not sound like a MIDI demo.
- Voices: `speak()` plays executive audio (static file, or a blob from the brain lane) through a small-room reverb placed at the speaker's seat, exposes a level for the mouth, and ducks everything else. If there is no audio, play soft, characterful murmurs timed to the words, a different voice shape per executive.
- Loudness is consistent, nothing clips, starts only after the first click, total under 4 MB (opus/m4a).

Check with rendered spectrograms and loudness numbers, and a dev page that triggers everything.
