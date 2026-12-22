# Bugs found by the test lane (most serious first)

Last run 2:35 AM against https://wrong-meeting.vercel.app (real GPU Chromium). After each deploy: `node tests/smoke.mjs <url>`.
Full runs: `WM_URL=<url> node tests/play.mjs [names]` (`NOAI=1` spends no credit), `node tests/perf.mjs`.
AI lines and marks: `tests/AI-REVIEW.md`. Screenshots: `shots/play/`.

## Where these stand now (3:55 AM)

| # | Now |
|---|---|
| 1 | Fixed. Backup judges start after 1.4 s, Right Meeting has longer, and three failures in a row rest it for eight seconds at most. A full Right Meeting on live at 3:36 got five verdicts, each about what was actually said. |
| 2 | Fixed. The notebook checks every contradiction against the exact earlier words. |
| 3 | Better, not gone: about 19 MB before the title (17 s at 10 Mbit/s, about 3 s on a fast line). The wait now shows the room. |
| 4 | Fixed. `tests/brain/check.ts` and `strict.ts` cover both cases. |
| 5 | Better. The prompt varies the shape and recent cards aren't repeated. |
| 6 | Fixed. The seated view is wider. |
| 7 | On purpose. The first floor is there to teach. |

## Third full review, 5:00 AM

| Found | Now |
|---|---|
| The backup judge took "as an aid" and "a prompt reply" for talking to an AI, and "a dumb supplier" for an insult | Fixed, with 25 sentences in `tests/brain/check.ts` |
| Floor 40 answered "Yes" with "Nor do I", and called nonsense honest | Fixed, with cases in `tests/brain/check.ts` |
| The contradiction card stopped in the middle of a sentence | Fixed. It shows the sentence that clashes, and "…" if it is shortened. |
| An answer of only emoji counted as silence | Fixed |
| "We never paid forty pounds" passed as the same story as "We paid forty pounds" | Fixed, with eight cases in `tests/brain/check.ts` |
| A dodge could be written down as a claim | Fixed |
| Right Meeting: a missing comma, and a reply that gave your promise to somebody else | Fixed the comma. That kind of reply is switched off in this mode. |
| The Right Meeting report left out the judge's best advice | Fixed |
| Long job titles made the floor card touch the nerves card | Fixed |

## Second full review, 4:00 AM

| Found | Now |
|---|---|
| After any promise, an ordinary "they never said why" counted as breaking it | Fixed, with four new cases in `tests/brain/check.ts` |
| The contradiction card's "Now" side could show the wrong line | Fixed. It shows the words that clash. |
| They could go on asking about a story they had already taken apart | Fixed |
| Live voices drop when several people play at once (five requests a minute per model) | Dale has one more model. The rest is in the README's known limits. |
| Every card on floor 40 had the same line | Fixed, three lines in turn |
| Enter stopped working on the daily result after "Copy text" or "Save picture" | Fixed |
| Result buttons covered text at 1280 by 720 | Fixed |
| Letters typed in the first moment of a question were lost | Fixed |

## As found at 2:35 AM

- **Contradiction card can pair the wrong lines.** (ui/notebook.ts, 3:53 on live) "Now" shows the last claim written, not the one that contradicts. One answer "I am from the Singapore office, and the launch is in October" showed "I am from the Zurich office" against "The launch is in October". The video uses one claim per answer to avoid it.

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

6. **Seated view crops the slide on the left.** (engine; still so on live at 3:15: the floor 12 and Right Meeting slides read "...ant: Phase Two" / "...viva on how mo...". Only the wide shot in the first second after sitting shows it whole.) Commit bf14f06 ("whole slide in view while you answer") may fix it; my 3:20 captures of the live site still showed it, so check once it is deployed.

7. **You cannot be caught on floor 12 by bad answers alone.** (balance) Three nonsense answers end at about 70-80
   suspicion and you get promoted. Being caught also needs silences (the caught take and test use this or a hook).

## Fixed or gone
- Mic button stuck ON after refusal (passes 2:30). Spoken answers: the fake mic is transcribed by the server and sent.
- Settings button over the clock on phones. "REMOVED" stamp over the title (per director, not re-measured).
- Live speech off at 2:18 (`voices:false`); back on by 2:28.
- Typing landing in the answer box behind the breathing ring (seen live 2:41; `answer.ts` now guards it, not re-tested).
- `tools/shot.mjs` losing the WebGL context. favicon 404. Answer slip covering faces.
- Breathing was silent: `breathe()` now passes `onPhase` through (read in source, not heard).
