# Bugs found by the test lane (most serious first)

Last run 2:35 AM against https://wrong-meeting.vercel.app (real GPU Chromium). After each deploy: `node tests/smoke.mjs <url>`.
Full runs: `WM_URL=<url> node tests/play.mjs [names]` (`NOAI=1` spends no credit), `node tests/perf.mjs`.
AI lines and marks: `tests/AI-REVIEW.md`. Screenshots: `shots/play/`.

## Open

1. **Judge calls time out and Right Meeting can end up with no AI at all.** (brain) Live: 3 of 26 judge calls failed
   (server gave up at 2.7 s / client at 3.4 s; one surfaced as HTTP 502). In the Right Meeting run both of the first
   two answers timed out, the client then rested 45 s, and all 5 answers were judged locally: 0 of 5 by AI, in the
   mode about the player's real problem. One run only (2 calls), so it may be bad luck or the longer prompt.
   Suggest: longer timeout for `mode: 'right'`, and rest less than 45 s.

2. **Wrong contradiction note.** (brain) Floor 21: "Then: 'I am from the Zurich office'. Now: 'You will have the plan
   by Friday'." The two statements are unrelated; the answer was "You will have the plan by Friday, as I promised."
   The player is told they contradicted themselves when they kept a promise. `verdictFrom` in `api/meeting.ts` pairs the
   claim the model named with whatever the first new claim is, without checking the topic matches.

3. **Build is 46 MB, budget is 25 MB; about 11 s to the title at 20 Mbit/s.** (world, audio, cast; measured 2:12 local)
   world 22.9, audio 14.9, cast 5.8, assets 2.4 MB. 19.5 MB arrives before the title.

4. **Grading slips.** (brain) "What did we spend on Phase One?" answered with "I promise you a written plan" graded
   smooth; a reply graded shaky gave the reason "You gave a number and stuck to it."

5. **Executives' lines follow one formula** (14 of 23 are "I will ... it"). (brain prompt) See AI-REVIEW.md.

6. **Breathing may be silent.** (interface) At 2:00 `src/ui/index.ts` `breathe()` ignored the `onPhase` callback.
   Not re-checked by ear or in code since.

7. **Seated view crops the slide on the left in some poses.** (engine; still so on live, 2:45: "...ant: Phase Two")

8. **Narration line 4 does not match the game.** (director) "You get less than a minute to look around", but floor 12
   gives 80 s and the clock on screen reads 1:20 in that very shot.

9. **You cannot be caught on floor 12 by bad answers alone.** (balance) Three nonsense answers end at about 70-80
   suspicion and you get promoted. Being caught also needs silences (the caught take and test use this or a hook).

10. **The answer box takes focus back while the breathing ring is up.** (interface) Press 1: `Answer.move()` calls
    `this.focus()`, so keys typed during the ring land in the box; after that the number keys stop being moves.

## Fixed or gone
- Mic button stuck ON after refusal (passes 2:30). Spoken answers: the fake mic is transcribed by the server and sent.
- Settings button over the clock on phones. "REMOVED" stamp over the title (not re-measured, per director).
- Live speech off at 2:18 (`voices:false`); back on by 2:28.
- `tools/shot.mjs` losing the WebGL context. favicon 404. Answer slip covering faces.
