# Sound credits
All sound and music in Wrong Meeting was synthesised for this game on the night, with our own code.
No samples, no downloaded audio, no generated-audio services.

- Effects, room tones and score: `art/audio/*.py` (numpy/scipy), encoded to Ogg/Opus with ffmpeg into `public/audio/`.
- Wordless executive voices: a small formant synthesiser in `src/audio/murmur.ts` (runs in the browser).
- Rebuild: `python3 art/audio/build.py`. Levels and spectrograms: `python3 art/audio/report.py`.
- Live check: dev server on 5187, open `dev/audio.html`, or `node art/audio/measure.mjs [checks]`.
