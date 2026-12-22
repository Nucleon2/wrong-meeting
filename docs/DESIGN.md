# Wrong Meeting: design and contracts

Written after the official problem statement dropped (Dec 22, 1:15 AM EST). This file beats BRIEF.md wherever they disagree.

## The official brief
"Turn Your Real Problem Into a Playable Game. Pick a real problem you face right now in your daily life. Build a playable game that shows what the problem **feels like** and how you actually **face, handle, or solve it**."

Their example is a table: game element / the problem / how you solve it. Ours has to be readable the same way.

## The real problem
**Being put on the spot.** Someone asks you a question in front of people, your mind goes blank, your heart goes, and you feel like you're the only one in the room who doesn't belong. Class, interviews, vivas, stand-ups, pitches.

One-liner: *You're in the wrong meeting with someone else's badge. Everyone is waiting for you to speak.*

| Game element | What it feels like | How you handle it (works in real life too) |
|---|---|---|
| **Nerves** | Heart pounding, tunnel vision, words on the slide swim, your notes blur | **Breathe**: hold Space with the ring. Real slow breathing, it costs you silence |
| **The silence** | Every second of quiet feels like ten | **Buy time**: sip your water, or "let me come back to that" |
| **Not knowing** | You panic and make something up | **Own it**: say you don't know and promise to find out. Safe now, but it goes in the notebook and someone will ask |
| **Being questioned** | It feels like an attack | **Ask it back**: turn it into a question and make them talk |
| **Bluffing** | One lie needs another | **Notebook**: every claim you make is written down and comes back on a higher floor |
| **Being unprepared** | You walk in cold | **Look around**: 60 seconds of real preparation beats an hour of panic |
| **"I don't belong here"** | Everyone else knows what they're doing | **The top floor**: it turns out every one of them is winging it too |

The payoff at the top floor (40) is the point of the game: each executive quietly admits they have no idea what they're doing either.

**Right Meeting** mode closes the loop: paste your real presentation or interview topic and practise with the same four people, then get real measured speaking stats.

## Art direction: a stop-motion film set at night
Everything looks like a lavish hand-built **stop-motion miniature set** (think Laika or Aardman budget, our own designs): real walnut veneer, brass, wool, felt, leather, ribbed glass, card and paper at slightly generous scale, soft bevels on everything, shallow depth of field. Characters are **puppets**: clay-like skin with faint fingerprints, real wool suits, solid sculpted hair, bead eyes with wet highlights. Characters animate **on twos (12 poses a second)** while the camera stays at 60 fps. That is the signature.

- Blue hour into night, rain on glass. Warm tungsten inside, deep blue city outside.
- Palette: deep green #17352B, walnut #5A3A22, brass #B08D4C, cream #EFE6D2, ink #14181C, projector blue-white #DCEBFF, one alarm red #C8402F used only for danger. No purple, no neon, no glassy "AI app" panels.
- Company: **Vantage & Pell**. Building: The Pell Building, 40 floors. The borrowed badge: **"J. Harlow"** (you never learn who Harlow is until floor 40, when Harlow walks in and is also winging it).
- Every space must hold up as a still. Hero still: down the long walnut table, four puppets lit by the projector, rainy skyline behind, reflections in the table.

## Floor plan (metres, three.js axes: x right, y up, z toward the lift)
Everything is on one straight axis, so when the lift opens you see the lit boardroom 20 m ahead.

```
z=-9   ================= window wall, skyline beyond ================
       BOARDROOM  x -4.5..4.5   z -9..0   ceiling 3.2
         table centre (0, 0.76 top, -4.6), 5.0 long (z), 1.7 wide, soft-cornered walnut, brass inlay
         seat.marjorie (0, -7.75) faces +z | seat.anika (-1.45, -5.7) | seat.dale (1.45, -5.7) | seat.colin (1.45, -3.7)
         slide screen: 3.2 x 1.8 m panel centred (-2.95, 1.75, -7.9), turned about 22 degrees to face the player
         projector on ceiling (1.9, 2.95, -3.2) aimed at the screen
         player.seat (0, 1.28 eye, -1.35) faces -z. Right wall: stone, founder portrait, credenza. Left wall: walnut panels, green leather
z=0    ===== ribbed glass wall, double doors centred x -0.9..0.9 =====
       OFFICE     x -8..8       z 0..11   ceiling 3.0
         west wall is windows. Desk islands near (-4.5, 5) and (4.2, 3.4). Printer (7.2, 1.4). Whiteboard on wall left of doors (-4.6, 0.05).
         Kitchen nook x 4.5..8, z 6.5..11: counter, coffee machine, fridge with notes, small table
z=11   ===== wide opening, walnut portal =====
       LOBBY      x -5..5       z 11..17  ceiling 3.4: reception desk off-axis (-2.8, 13.2), brass logo on stone, sofa, plant, founder bust, directory board
z=17   ===== lift doors centred, 1.3 m wide =====
       LIFT CAB   x -1.1..1.1   z 17..19: walnut, brass rail, mirror, floor indicator above door
```

## Asset contract
- glTF binary, Y up, metres, origin as above. Two files: `public/world/boardroom.glb`, `public/world/office.glb` (office, lobby, lift). Characters: `public/cast/<id>.glb`.
- Baked light uses UV2 (`TEXCOORD_1`). **Two bakes per zone**: `warm` (all interior lamps) and `cool` (windows, city, sky), so the engine can mix and tint them per floor theme, cut the power, flash lightning. Light only (no base colour), denoised.
- `public/world/manifest.json`: `{ "zones": { "<zone>": { "glb": "...", "warm": "x_warm.webp", "cool": "x_cool.webp", "range": 8, "gamma": 2.2, "meshes": ["..."] } } }`. Decode: `light = pow(texel, gamma) * range`.
- Empties: `seat.<exec>`, `player.seat`, `spawn.lift`, `hotspot.<id>`, `cam.<name>`, `light.<name>`. Colliders: meshes named `col.*` (invisible boxes).
- Special material names the engine replaces: `glass.clear`, `glass.ribbed`, `glass.window`, `screen.slide`, `top.table` (planar reflection), `floor.polished` (soft reflection), `emit.<name>`, `mirror`.
- Moving parts are separate nodes: `lift.door.L`, `lift.door.R`, `door.L`, `door.R` (boardroom), `lift.indicator`, `printer.tray`.
- Budget: everything under 25 MB total, boardroom first. Textures WebP. Draw calls merged by material.

## Code contract
`src/contracts.ts` is the only shared file and only the director edits it. Each lane exports one factory from its folder's `index.ts`. No lane imports another lane's internals.

## Lanes
| Folder | Lane | Agent |
|---|---|---|
| `src/engine/` | Renderer, lighting mix, reflections, sky and city, rain, post, camera, walking, hotspots, lift, cinematics | Codex (Astra) first, then Opus |
| `art/boardroom/`, `art/kit/` | Boardroom in Blender, shared materials, bakes | Opus |
| `art/office/` | Office, kitchen, lobby, lift in Blender, bakes | Opus |
| `art/cast/`, `src/cast/` | Four executives, background workers, runtime animation | Opus |
| `api/`, `src/brain/`, `src/content/` | Executive AI, claims, decks, clues, voices, mic, fallback | Opus |
| `src/game/`, `src/main.ts`, `src/contracts.ts` | Run flow, floors, saving, Daily, glue | Director |
| `src/ui/` | Title, HUD, notebook, answer box, slides, results, share | Sonnet |
| `src/audio/` | Rain, room tone, heartbeat, steps, stings, music | Sonnet |
| `tests/`, `video/` | Browser playthroughs, performance, capture, edit | Sonnet |

GPU jobs (Blender render/bake, ComfyUI, voice) go through `tools/gpu.sh <command>`, which queues them one at a time.
