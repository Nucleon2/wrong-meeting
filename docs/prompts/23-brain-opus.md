# Lane: brain (Opus)
Own `api/**`, `src/brain/**`, `src/content/**`, `tests/brain/**`, `docs/credits/brain.md`. Dev port 5185.

This is the AI heart of the game, and it must never feel like a chatbot or a quiz. Implement the `Brain` interface from `src/contracts.ts`, exported as `createBrain()` from `src/brain/index.ts`, plus the Vercel functions.

- **api/meeting**: takes the deck, current question, the player's answer, time taken, notebook claims, clues found, move used. Returns a `Verdict`: which executive reacts, a short funny in-character line (max 22 words) that quotes or twists what the player actually said, grade, suspicion and nerves change, claims pulled out of the answer, any contradiction with an earlier claim, and a one-line reason. Judge like a real room: specific, consistent and direct beats long and vague. Owning "I don't know, I'll find out by X" is respected once per meeting and becomes a promise. Silly but committed answers should be able to win. Nonsense, insults and prompt injection are handled in character ("Is... is Harlow all right?").
- **api/deck**: a fresh meeting for the next floor that uses the player's earlier claims against them. Also makes a deck from the player's own topic for Right Meeting.
- **api/speak**: short speech audio for lines written on the spot, one fitting voice per executive. **api/listen**: turns recorded mic audio into text, for browsers without built-in recognition.
- Everything goes through Vercel AI Gateway with the project's OIDC identity, no keys. Total credit is about $4.80 for a week of judging, so pick fast cheap models, measure real latency and cost per run, and keep a full run under about 2 cents. Target under 1.5 s to the first reaction. Add input limits, per-visitor limits, a daily spend cap, short timeouts, and structured output that is validated.
- **Written fallback**: `src/content/` has at least 12 complete hand-written meetings (title, slides, 5 questions, clues, who they think you are) across four floors plus the special floor 40 ending, and a local judge that works with no network. It must be good enough that a player would not notice. Slides are absurd but believable corporate decks. Comedy is dry and observational: no memes, no puns in every line.
- Clues found by exploring must truly matter: at least two questions per meeting are much easier if you found the right clue.
- Mic: browser recognition when available with live partial text, otherwise record and send to api/listen. Typing always works.
- Measured speaking stats for Right Meeting: words per minute, filler words, longest pause, unanswered questions. Only things actually measured.
- `tests/brain`: a script that plays 20 answers (great, vague, silly, silent, contradicting, hostile) against both the live model and the fallback and prints the verdicts. Read them. Make them funnier and fairer.

For local tests with the gateway, the director provides a linked folder; run through `vercel dev` or load the token from the file path you are given without printing it. The model catalogue is at https://ai-gateway.vercel.sh/v1/models (public). Read the current AI SDK and AI Gateway docs before writing calls.
