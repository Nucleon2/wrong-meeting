# Engine handoff

The public entry point is `createEngine()` in `index.ts`. No new dependencies or changes to contracts. All generated surfaces and city geometry are original. No external downloads.

## Running and capture

Run `npx vite --port 5181 --strictPort` and open `/dev/engine.html`. The default starts in the lift and opens it. W/A/S/D and arrows, drag to look, double click for pointer lock, E or tap to use. On touch, the left side controls movement. Escape exits the test inspection. Keys 1–4 select title, office walk, seated, and drag-out. Keys 5–7 flash, cut power, and restore it.

- `?cast` loads the public cast factory. Use `?standins` for simple light probes or `?greybox` to force both fallback rooms.
- `?shot=hero&cast&q=high` gives a repeatable frame. Other shots include player.seat, spawn.lift, title and all cam.* names with or without the prefix. The dev page exposes window.engine and, with cast loaded, window.cast.
- `?fixed` or `?shot` freezes the clock from frame zero. `window.__step(ms)` advances by a delta, in milliseconds, and renders. Yield between steps when driving chained promises such as dragOut(). Calling __step on a live page switches to fixed time.
- `?q=low|medium|high` overrides the game's quality setting. Without a forced quality, auto steps resolution, planar update rate and size, city, water detail, MSAA, and DOF. Current level is in canvas.dataset.quality.

## Files

- director.ts owns the timeline, input, col.* boxes, seat and hotspot state, camera and door motion. The closed boardroom entrance counts as near the seat. Boardroom GLB door pivots swing and lift doors slide.
- greybox.ts provides both fallback zones, all camera and seat defaults, and procedural veneer. room.ts registers GLB names from userData.name, loads shared lightmaps once and applies UV1 warm, cool and optional screen contributions. Moving doors and trays use live lighting to avoid black baked faces. Paper meshes use paper.* where available.
- city.ts projects a separate 3D city pass on the window surfaces. reflection.ts uses a clipped mirrored camera for one active plane. stage.ts handles projector dust and beam, puppet lights, room capture and contact shadows. index.ts refreshes live shadow maps at the puppet pose rate.
- lens.ts does depth focus, edge filtering, bloom, tone mapping, grain and nerves. The bloom pass rejects invalid highlights before they can spread through the mip chain.

## Checks

1600×900 GPU Chromium screenshots in shots/engine include final-* (all 18 model cameras plus spawn.lift and player.seat), tuned-* (moving doors and shadow detail), and real-* (weather, power, panic, drag-out). The boardroom and office assets are still changing. Verify new exports against their matching lightmaps, especially after any UV repack. The 1080p service ran near 60 fps with the cast. This is a short headless sample on the shared GPU, not a midrange laptop benchmark. Tested the W/E route and hotspot callbacks with fixed time. Touch checks use simulated pointer events. Hardware pointer lock, physical phones and sustained frame pacing remain unverified.
