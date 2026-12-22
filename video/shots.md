# Shot list (matched line by line to video/script/narration.txt)

All footage is the real game, recorded by `video/capture.mjs` from `video/scenes.mjs`. No mock-ups, no composited
screens, no speed changes. Cuts and dissolves only. The only thing added in the edit is the narration, the caption
slips and the game's own music.

| # | Narration | On screen | Clip : mark |
|---|---|---|---|
| 1 | You know this feeling... mind goes completely blank. | Boardroom wide with all four, close on a face, the scripted blackout ring. | `meeting:question`, `meeting:silence`, `blank:blank` |
| 2 | That's the problem I picked... into a game. | Close on two faces, then the title screen. | `meeting:silence`, `title:badge` |
| 3 | This is Wrong Meeting. You're wearing someone else's badge... | Badge close-up (struck-out J. Harlow), visitor slip, four executives seated. | `title:badge`, `arrive:memo`, `meeting:question` |
| 4 | First, you prepare... notebook. | Walk, paper close-up, notebook with the clue written. | `explore:walk`, `explore:paper`, `explore:notebook` |
| 5 | Then, the meeting... what you actually said. | Slide close-up, answer typed live, verdict card. | `meeting:question`, `meeting:typing`, `meeting:verdict` |
| 6 | It writes down every claim... they notice. | A question that quotes the player's earlier words; "That doesn't match" card. | `quoted:quote`, `contradict:noticed` |
| 7 | When the silence gets loud... blank. | Nerves trace red, silence bar; blackout ring. | `nerves:closing`, `blank:ring` |
| 8 | So you do what works... I'll find out. | Breathe ring, sip, ask it back (F3), "I don't know. I'll find out." typed then F4. | `moves:breathe`, `moves:sip`, `moves:askback`, `moves:own` |
| 9 | Get caught... your story comes with you. | Security, incident report, promotion letter, visitor slip on the floor above. | `caught:drag`, `caught:report`, `promoted:letter`, `promoted:up` |
| 10 | There's a new Daily Meeting... your own real topic. | Menu on Daily, topic being typed, the first question about it. | `modes:daily`, `modes:topic`, `modes:question` |
| 11 | And on the top floor?... winging it too. | Floor 40: two executives' and Harlow's confessions. | `ending:admit` |
| 12 | Wrong Meeting. Built in one night, with Codex and Claude. | End card: name, wrong-meeting.vercel.app, over the blurred title screen. | rendered by `edit.mjs` |

## Final take
```
export WM_URL=https://wrong-meeting.vercel.app      # no NOAI
node video/capture.mjs video/scenes.mjs             # about 7 min; ONLY=a,b re-records some
node video/edit.mjs --out video/out/wrong-meeting.mp4   # about 80 s
```
Punch-ins and shot lengths are in `CUT` in `edit.mjs`. They were chosen from dry-run frames; real AI replies vary in
length and timing, so look at a contact sheet of the final render before sending it.

## Rules for the takes
- Line 5 says the A.I. reacts: the final takes must be recorded with `/api` live (`edit.mjs` refuses NOAI takes).
- Line 6 needs the quoted-back question and the contradiction to fire with the real judge. Check both.
- Line 11 starts at `?mode=climb&floor=40&noexplore` (the game's own URL parameters).
- Captured with game music off; `edit.mjs` lays the game's own music tracks as one ducked bed.
