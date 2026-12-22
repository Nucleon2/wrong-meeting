# Bugs found by the test lane (most serious first)

Last run 2:16 AM, real GPU, Vite dev on :5188 (no `/api`, so the written script and local judge).
Rerun: `node tests/play.mjs [names]`, `node tests/perf.mjs`. Screenshots: `shots/play/`.

## Open

1. **Build is 46 MB, budget is 25 MB; about 11 s to the title at 20 Mbit/s.** (world, cast, audio owners)
   `node tests/perf.mjs`: world 22.87 MB, audio 14.93 MB (up from 13.56 during the night), cast 5.76 MB, assets 2.41 MB.
   19.5 MB is transferred before the title appears. Lever: stream music after the title; compress world textures.

2. **No AI on any local server, and nothing tested with it.** (director / brain) `api/*.ts` are Vercel functions; Vite
   does not run them, so the title says "Offline: the executives are working from a script". Needs a deployed URL
   (`WM_URL=https://...`) before the footage for narration line 5 ("the A.I. reacts to what you actually said") can
   be recorded honestly, and before the AI paths can be tested.

3. **Mic button stays ON after the microphone is refused.** (interface + director) Repro: `node tests/play.mjs micdenied`
   (permission denied, press Mic). The "microphone is not available" line shows, but `.wm-mic` keeps class `on` /
   `aria-pressed=true`; the next click only turns it "off". `run.ts` sets its own `micOn=false`, but `AnswerSession`
   has no way to tell the box. Shot: `shots/play/micdenied-*FAILED.png`.

4. **A microphone that hears you but returns no words fails silently.** (brain / interface) `node tests/play.mjs micfake`:
   level meter reaches 99%, no live text, nothing submitted on stop, no message. Seen in headless Chromium, where
   browser speech recognition has no service; a real player on Firefox, offline or a blocked network may see the same.
   Suggest: on stop with empty text, say "I didn't catch that. Typing works too." Not checked in desktop Chrome.

5. **Breathing has no sound.** (interface) `run.ts` calls `ui.breathe(phase => audio.play('breath.in'/'breath.out'))`, but
   `src/ui/index.ts` `breathe()` takes no argument and passes `() => {}` to `breatheRing`. Found by reading; confirm
   after the UI lane's next save.

6. **Seated view crops the slide.** (engine) At 16:9 some seated poses show only the right part of the screen
   ("...ant: Phase Two", "Leaves, trailing twelve months" cut at the left). Frames from `video/capture.mjs`, ONLY=meeting.

7. **Settings button covers the clock at 390x844.** (interface) `.wm-clock` / `.wm-gear` overlap 68x21 px during the
   walk. Shot: `shots/play/touch-*touch-explore.png`.

8. **"REMOVED" stamp covers the meeting title on the incident report.** (interface) "Rebranding the Colour Grey": the
   stamp sits on "Colour". Shot: `shots/play/caught-*caught-screen.png`.

## Fixed or gone since first seen
- `tools/shot.mjs` flags lose the WebGL context (sent to the director at 1:38; `--enable-features=Vulkan` is the cause).
- favicon 404 (gone 2:14).
- Caption, hint and answer slip covering the puppets' faces (answer slip made compact ~2:05).
