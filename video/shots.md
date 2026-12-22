# Shot list (matched line by line to video/script/narration.txt)

All footage is the real game, recorded by `video/capture.mjs` from `video/scenes.mjs`. No mock-ups, no composited
screens, no speed changes. Cuts and dissolves only. The only thing added in the edit is the narration, the caption
slips and the game's own music.

| # | Narration (or pause) | On screen | Clip : mark |
|---|---|---|---|
| 1 | You know this feeling... | Boardroom wide, two faces, the blackout ring. | `story:open`, `meeting:silence`, `blank:blank` |
| 2 | ...into a game. | Two faces, title screen. | `meeting:silence`, `title:badge` |
| 3 | This is Wrong Meeting... | Badge close-up, visitor slip, four executives. | `title:badge`, `arrive:memo`, `meeting:question` |
| 4 | First, you prepare... | Office walk, whiteboard, notebook. | `explore:*` |
| 5 | Then, the meeting... | Slides, "We sell calm..." typed. | `story:open`, `story:typing` |
| - | pause | The executive's reply in their own voice, verdict card. | `story:reply` to `replyEnd` |
| 6 | It writes down every claim... | The same meeting quotes it back; Zurich against Singapore. | `story:quote`, `contradict:noticed` |
| 7 | When the silence gets loud... | Nerves, blackout ring. | `nerves:closing`, `blank:ring` |
| 8 | So you do what works... | Breathe, sip, ask back, own it. | `moves:*` |
| - | pause | "Security, please." | `caught:drag` to `dragEnd` |
| 9 | Get caught... | Dragged out, report, promotion letter (three answers), next floor. | `caught:*`, `story:letter`, `story:up` |
| 10 | Daily Meeting... | Menu, real topic typed, the question about it. | `modes:*` |
| 11 | And on the top floor?... | Two floor 40 confessions. | `ending:admit` |
| - | pause | "I've been hoping somebody would tell me." | `ending:admit` + 18.8 s |
| 12 | Wrong Meeting. Built in one night... | End card with the address. | rendered by `edit.mjs` |

## Final take
```
export WM_URL=https://wrong-meeting.vercel.app      # no NOAI
node video/capture.mjs video/scenes.mjs             # ONLY=a,b re-records some; a few can run in parallel
node video/edit.mjs --out video/out/wrong-meeting.mp4
```
The capture enlarges the game's own interface with injected CSS (`capture.mjs`) so nothing has to be cropped.
Real replies differ from take to take: `story` fails if the quote back is wrong, `caught` fails if not caught; re-run it.

## Rules for the takes
- Takes with `NOAI=1` are refused by `edit.mjs` without `--draft`.
- No reply is edited or written into the video.
