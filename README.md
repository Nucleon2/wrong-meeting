# Wrong Meeting

**You're in the wrong meeting with someone else's badge. Everyone is waiting for you to speak.**

### ▶ [Play it in your browser](https://wrong-meeting.vercel.app)

No install and no account. Talk or type. Best with sound on.

[Watch the 78 second demo](https://youtu.be/6gTcnZIOers)

![The boardroom of Vantage & Pell at night, four puppet executives waiting for you to speak](docs/img/title.jpg)

## The real problem

Somebody asks you a question, the whole room turns to look at you, and your mind goes blank. It happens in class, in interviews, in stand-ups and on calls. Being put on the spot is a skill problem that nobody lets you practise.

Wrong Meeting is a place to practise it. The things that save you in the game are the things that save you in a real room.

| In the game | The real problem | How you handle it |
|---|---|---|
| Four executives stop talking and look at you | Everyone is waiting for your answer | **Breathe** on the ring until your heart rate drops |
| The silence meter fills and the room closes in | Silence feels much longer than it is | **Sip water** to buy a few seconds without looking lost |
| A question about a slide you have never seen | You don't understand what was asked | **Ask it back** so they explain it and you get time to think |
| A number you can't possibly know | Bluffing a fact you don't have | **Own it:** "I don't know, I'll find out" |
| Less than a minute alone in the office before each meeting | Walking in cold | Look around first. Clues go in your notebook |
| They write down every claim and compare | Losing track of your own story | Keep it short and keep it consistent |
| Floor 40 | "Everyone else knows what they're doing" | You find out that they don't |

## The twist

**Your own words are the level.** There are no answers to pick from. You say anything you like, the executives write it down, and the building remembers. The staplers you blamed on a swan on floor 12 can be the question that sinks you on floor 30. And the moves that get you out are real ones: breathe, buy time, ask it back, admit you don't know.

## How to play

1. The lift opens. You have less than a minute to look around and find out what the meeting is about. Brass markers float over the clues.
2. Sit down. Each floor asks you three or four questions about slides you have never seen.
3. Answer in your own words, out loud or on the keyboard. The executives judge what you actually said, and quote it back at you.
4. Survive and you are promoted. Your story follows you up: floors 12, 21, 30, 36 and 40.

![Sitting in the meeting: a chart on the screen, a question from Anika, and four faces waiting](docs/img/meeting.jpg)

| Control | Key |
|---|---|
| Walk, look | `W A S D` or arrows, mouse. Touch works too |
| Pick up, read, sit | `E` |
| Notebook | `Tab` |
| Send an answer | `Enter` |
| Breathe, Sip water, Ask it back, Own it | click them, or `F1` to `F4` |
| Microphone | the Mic button. It sends itself when you stop talking |
| Settings (quality, volume, captions, reduced motion) | `Esc` |

**The Climb** is the story. **Daily Meeting** is one meeting a day, the same for everyone, with a result you can share. **Right Meeting** is the useful one: type the thing you really have to talk about tomorrow, and the board will question you on it and give you a report.

## What the AI does

- **Judges your answer.** A language model reads the question, the slide, the notes and everything you have claimed so far. It returns a verdict, a reason, an in-character reaction and any new claims, usually in one to two seconds.
- **Remembers your story.** Every claim goes on a list that travels up the building with you. Contradict one and somebody brings it up.
- **Speaks.** The executives answer in stock synthetic voices. No real person was cloned for the game.
- **Listens.** Speech recognition runs in the browser where it exists, and on the server where it doesn't.
- **Builds a meeting about your subject** in Right Meeting.

| Job | Models, first choice first |
|---|---|
| Judge | `meta/muse-ember`, `alibaba/qwen4-35b-a3b`, `meta/muse-glimmer-1.5`, `nvidia/nemotron-3-ultra-550b-a55b` |
| Right Meeting | `meta/muse-ember`, `meta/muse-glimmer-1.5`, `google/gemini-2.5-flash` |
| Voices | `microsoft/mai-voice-2.1-flash`, `microsoft/mai-voice-2.1`, `microsoft/mai-voice-2`, and `microsoft/mai-voice-2-flash` for Dale |
| Listening | `microsoft/mai-transcribe-2`, `microsoft/mai-transcribe-2.5`, `spacexai/grok-stt` |

All of them run through Vercel AI Gateway. If the first judge hasn't answered after 1.4 seconds the next one starts too, and the first good answer wins.

If the AI is slow, blocked or out of budget, a rule-based judge and lines written in advance take over, so a meeting never stalls. The title screen says which one you are getting.

Your answers are sent to the models to be judged and are not stored by the game. In Chrome, the browser's own speech recognition sends audio to Google.

## Scoring

Every answer is graded, and the grade moves two meters.

| Grade | What earns it | Security's suspicion | Your nerves |
|---|---|---|---|
| **Smooth** | You answered the question with something specific, believable or not | down about 6 to 17 | down |
| **Shaky** | You hedged, or answered a different question | up about 5 to 15 | up |
| **Busted** | You contradicted your own story, dodged the question, or gave them nothing | up about 18 to 31 | up a lot |

- Using a clue you found makes a smooth answer worth more. A wrong fact only counts against you if you had found the right one.
- Floor 40 is written in advance and kind to everybody. Nothing you say up there can sink you.
- Long silences raise both meters. If your nerves reach 100 you go blank and have to breathe before you can speak.
- **Own it** works once per meeting. The second time they notice.
- The higher the floor, the less sure of you they are before each question, and a bad answer counts for up to half as much again. At 100, security walks you out, and you can try that floor again. If your first three answers are all Busted, they don't wait for 100.

## How the meetings are made and checked

There are 12 written meetings with 60 questions and 48 clues, plus the last one on floor 40. They were written with Claude Opus 5.6 and live in `src/content` as plain data. The Daily Meeting is picked by the date, so everybody gets the same one. Right Meeting is written on the spot by the AI from your topic.

- `node tests/brain/check.ts` needs no AI. It checks that every meeting has its questions and enough clues, that reading a clue out loud really does win its question, that the same story in other words is never called a contradiction and that a real one is, and it plays four kinds of player through every floor.
- `tests/brain/strict.ts` asks the live judge about answers with a known right grade, such as a good answer to the wrong question.
- `node tests/smoke.mjs` opens the live site, sits down and gets a real answer judged.
- **The notebook has the last word.** When the AI says you contradicted yourself, the game compares it with your exact earlier words first. If they don't clash, the accusation is dropped.

## Known limits

- English only.
- The microphone hasn't been tested on Safari or on a real phone. Typing works everywhere.
- The first visit downloads about 19 MB, and the game needs WebGL 2.
- Each voice model takes five requests a minute. The questions are recorded, so they always speak, but when several people play at the same moment some of the live replies come as a murmur with a caption.
- The AI has a daily budget. When it runs out, the written judge takes over until the next day, and it understands less.

## How it was built

Made in one night, on December 22, 2026, from an empty repository. The commit history shows the order.

| Part | Made with |
|---|---|
| Rendering engine: baked-light mixing, rain on the windows, table reflections, lens, camera, speed | Codex (Astra), with small edits by Claude |
| Direction, game flow, rules, contracts between the parts | Claude Opus 5.6 |
| Boardroom, office, lobby and lift, modelled and lit by script in Blender | Claude Opus 5.6 |
| The six puppets, their faces and their acting | Claude Opus 5.6 |
| Meetings, executive AI, voices, server functions | Claude Opus 5.6 |
| Interface, and all sound and music (synthesised in code) | Claude Sonnet 5.6 |

The briefs each one worked from are in [`docs/prompts`](docs/prompts), and the design they shared is in [`docs/DESIGN.md`](docs/DESIGN.md).

**Speed:** 60 frames a second on high quality with no graphics card (Intel UHD 770, 1440 by 810). Tested in Chrome and Firefox.

**Stack:** three.js, TypeScript, Vite, Vercel Functions, AI SDK through Vercel AI Gateway, Blender Cycles for the light.

**Outside assets:** a few CC0 textures from [Poly Haven](https://polyhaven.com) and open-licence fonts. Everything is listed in [`docs/credits`](docs/credits).

## Run it

```bash
npm install
npm run dev        # the game with written lines, no AI
npm run build      # type check, build, compress the models
vercel dev         # the game with the AI, needs a linked Vercel project
```

`src/engine` draws, `src/cast` acts, `src/audio` sounds, `src/ui` is the paper, `src/brain` and `api` think, `src/content` is the writing, `src/game` runs the evening. `art` rebuilds every model, texture and sound.
