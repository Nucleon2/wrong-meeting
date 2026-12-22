# Wrong Meeting

**You're in the wrong meeting with someone else's badge. Everyone is waiting for you to speak.**

### ▶ [Play it in your browser](https://wrong-meeting.vercel.app)

No install and no account. Talk or type. Best with sound on.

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
| Floor 40 | "Everyone else knows what they're doing" | They don't |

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

If the AI is slow, blocked or out of budget, a written judge and hand-written lines take over, so a meeting never stalls. The title screen says which one you are getting.

Your answers are sent to the models to be judged and are not stored by the game. In Chrome, the browser's own speech recognition sends audio to Google.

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
