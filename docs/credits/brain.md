# Brain: credits and sources

**Writing.** Every meeting, question, reaction, clue and slide text in `src/content` was written for this game tonight. No text was taken from anywhere else.

**Models, all through the Vercel AI Gateway.**

| Job | Model | Notes |
|---|---|---|
| Judging an answer | `meta/muse-ember`, then `alibaba/qwen4-35b-a3b`, `meta/muse-glimmer-1.5`, `nvidia/nemotron-3-ultra-550b-a55b` | The first one with room answers. If none does in 2.7 seconds, the written judge in `src/brain/judge.ts` takes over. |
| Meetings from the player's own subject | `meta/muse-ember`, then `meta/muse-glimmer-1.5`, `google/gemini-2.5-flash` | Right Meeting only. The climb and the daily are written by hand. |
| Voices | Microsoft MAI-Voice 2.1 Flash and its siblings | Stock voices offered by Microsoft: Emily (Marjorie), Grant (Dale), Priya (Anika), Harry (Colin), Jasper (the real Harlow), Sage (narrator). No real person was cloned. |
| Speech to text, only if the browser cannot do it | Microsoft MAI-Transcribe 2, then 2.5, then `spacexai/grok-stt` | |

**Recordings.** The files in `public/audio/lines` were made with the same Microsoft voices by `tests/brain/record.ts`. `fish-audio/transcribe-2-pro` was used to find where each line starts and ends, and to check the finished files.

**Sound, pictures, code from others.** None in these folders. Libraries: `ai`, `zod`, `@vercel/functions`.

**What happens to a player's words.** A typed or spoken answer goes to the models above to be judged, and is not stored by the game. The speech made for an improvised reaction is kept for up to a week so the same line is not paid for twice; it holds the executive's words, which may quote the player. With browser recognition, the browser's own maker does the listening (Chrome sends audio to Google). Otherwise the recording goes to `api/listen` and is dropped after the reply. Visitor limits use a one-way code of the address that changes every day.
