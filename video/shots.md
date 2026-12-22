# Shot list (matched line by line to video/script/narration.txt)

All footage is the real game, recorded by `video/capture.mjs` from `video/scenes.mjs`. No mock-ups, no composited
screens, no speed changes. Cuts and dissolves only. The only thing added in the edit is the narration, the caption
slips and the game's own music.

| # | Narration | On screen | Clip : mark |
|---|---|---|---|
| 1 | You know this feeling. Someone asks you a question... mind goes completely blank. | Seated. Marjorie asks. All four turn to the camera. Answer box empty, silence bar filling. Nobody types. | `meeting:question` |
| 2 | That's the problem I picked: being put on the spot. So I turned it into a game. | Same silence: a cough, somebody looks at the clock, nerves trace climbing. | `meeting:silence` |
| 3 | This is Wrong Meeting. You're wearing someone else's badge... | Title with the struck-out "J. Harlow" badge, then the lift opening on the lit boardroom. | `title:badge`, `arrive:lift` |
| 4 | First, you prepare... every clue goes in your notebook. | Walking the office, E on a clue, the paper close-up, the note written in the notebook. | `explore:walk`, `explore:paper`, `explore:notebook` |
| 5 | Then, the meeting... the A.I. reacts to what you actually said. | Slide on the screen, an answer typed live, an executive replies about those words. | `meeting:typing`, `meeting:reaction` |
| 6 | It writes down every claim... when you contradict yourself, they notice. | "Written down" slip, then a second answer that conflicts: "That doesn't match", struck line. | `contradict:claim`, `contradict:noticed` |
| 7 | When the silence gets loud, your nerves climb, and the room closes in. | Nerves high: red trace, blur and vignette closing. | `nerves:closing` |
| 8 | So you do what works in real life. Breathe. Sip. Ask back. I don't know. | Breathing ring followed, sip, ask it back, own it. One beat each, in the order spoken. | `moves:breathe`, `moves:sip`, `moves:askback`, `moves:own` |
| 9 | Get caught, and security walks you out. Survive, and you go up a floor... | Security drags the camera out, incident report; then "You survived", lift panel. | `caught:drag`, `caught:report`, `promoted:letter` |
| 10 | There's a new Daily Meeting every day, and in Right Meeting... your own real topic. | Title menu on Daily, then the topic card being typed, first question about that topic. | `modes:daily`, `modes:topic`, `modes:question` |
| 11 | And on the top floor? It turns out everyone else was winging it too. | Floor 40 at dawn, the executives admit it, Harlow arrives. | `ending:admit` |
| 12 | Wrong Meeting. Built in one night, with Codex and Claude. | Hero still: the long table, four puppets, rain. Title card is the game's own title screen. | `title:badge` |

## Rules for the takes
- Line 5 says the A.I. reacts: record with `/api` reachable and check the title footer says the executives are
  listening live. If it cannot be, tell the director: the line would not be true of the footage.
- Line 6 needs a real contradiction from the real judge. If it does not fire, the line has no honest picture.
- Line 11 may start at `?mode=climb&floor=40&noexplore` (the game's own URL parameters). The footage is the real
  floor 40; it just skips the four floors before it.
- Captured with game music off; `edit.mjs` lays the game's own music tracks as one continuous bed.
