# Lane: puppets (Opus)
Own `art/cast/**`, `src/cast/**`, `public/cast/**`, `dev/cast.html` + `dev/cast.ts`, `docs/credits/cast.md`. Dev port 5184.

Make four stop-motion puppet executives and two background workers in Blender 4.3.2 by script, and the runtime that performs them. Implement the `Cast` interface from `src/contracts.ts`, exported as `createCast()` from `src/cast/index.ts`.

People look at faces first, so this lane makes or breaks the game. Aim for a high-end stop-motion feature puppet: strong simple shapes, big readable silhouettes, appealing asymmetry, clay skin with soft subsurface look and faint fingerprints, wool and cotton clothes with real thickness (lapels, collars, cuffs, buttons, tie), solid sculpted hair with grooves, proper eyelids, bead eyes with wet highlights, brows as separate felt pieces, noses and ears that are designed rather than spheres stuck on. No uncanny realism, no low-poly, no generic balloon people.

- **Marjorie Voss**, chair. Tall, still, silver bob cut like a helmet, high collar, long neck, small mouth, heavy eyelids, brass brooch.
- **Dale Pruitt**, sales. Wide, sunburnt, huge hands, swept hair, loud tie, enormous smile, rolled sleeves.
- **Dr. Anika Rao**, science. Slim, big round glasses that catch the slide light, dark hair in a bun with a pencil in it, mustard cardigan, folded arms.
- **Colin Webb**, finance. Narrow, hunched, tired eyes, thinning hair, grey suit slightly too big, calculator.
- Background workers: one with headphones, one asleep on a keyboard. Keep them cheap.

Seated at `seat.<id>` (hip point, facing the table). Body seen from the lap up, but include legs. Skeleton with spine, neck, head, eyes, jaw, arms, hands with simple fingers. Morph targets: blink L/R, brows up/down/worried, smile, frown, mouth shapes (closed, small, wide, round), squint.

Runtime: poses snap to 12 per second while the camera stays smooth. Idle breathing, weight shifts, blinks, eye darts, head and eye tracking of `player`, `slide`, `notes` or each other, taking notes, sipping, leaning in, nodding, exchanging a glance when you say something odd. Mouth driven by an audio level or by text timing. Moods must be readable from across the table with the sound off. Use `engine.now()` time passed into `update`.

Order: a complete simple version of all four exported and performing in 35 minutes, then sculpt quality, then acting. Render turntables and close-ups, look at them hard, compare silhouettes in pure black. Also check them in three.js with the light described in DESIGN.md. Under 2.5 MB each.
