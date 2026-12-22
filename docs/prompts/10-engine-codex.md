# Lane: engine and look (Codex, gpt-6.3-astra)
Own `src/engine/**` and `dev/engine.html` + `dev/engine.ts` (a standalone test page). Dev port 5181.

Build the real-time side of a stop-motion miniature office at night, in three.js with WebGL2. Implement the `Engine` interface from `src/contracts.ts` and export `createEngine()` from `src/engine/index.ts`.

It must work **now**, before the real models exist: write `src/engine/greybox.ts` that builds the whole floor from the floor plan in DESIGN.md with rounded, nicely proportioned primitives and simple materials, plus all named anchors. When `public/world/manifest.json` exists, load the GLBs instead, and fall back per zone if one is missing.

1. **Light mix.** Baked `warm` and `cool` lightmaps on UV2, blended in the shader with per-theme strength and tint. Must support: theme cross-fade, power cut (warm goes to 0 with a flicker), lightning (cool spikes), dawn.
2. **City and sky.** Seen through the boardroom's back wall and the office's west windows, from the 12th to the 40th floor (parallax and height change with floor). Layered skyline with real depth, hundreds of buildings, lit windows that vary, low cloud and haze, red beacons blinking, tiny traffic streams far below, soft bokeh when out of focus. It should look like a miniature painted city, not flat boxes.
3. **Wet glass.** Refracting rain drops and running streaks on window glass, cheap enough for a laptop. Snow and clear variants.
4. **Table.** `top.table` gets a blurred, Fresnel-weighted planar reflection on top of its walnut texture and baked light. It is the hero surface.
5. **Projector.** Visible beam with drifting dust, the slide canvas as the screen's emissive texture, and slide-coloured light on the puppets and table that changes when the slide changes.
6. **Puppet light.** Live lights and soft shadows for characters only, matched to each seat, plus an environment map captured from the loaded room so they sit in it. Contact shadows under people and movable props.
7. **Camera.** First person, eye 1.6 m. Walk with WASD/arrows + mouse drag or pointer lock, touch joystick on phones, colliders from `col.*`, subtle head bob. Seated mode: mouse gently steers the view within limits, glides to whoever is speaking. Cinematics: lift ride, title shot, `dragOut()` (pulled backwards out of the boardroom, down the axis, into the lift, doors close).
8. **Lens.** Depth of field that focuses on what matters, bloom only on real light sources, gentle filmic grade, fine grain, slight vignette, good anti-aliasing. `setNerves(0..1)` drives tunnel vision, focus breathing, slight sway and a pulse at heart rate. It should feel like panic, and still be readable.
9. **Hotspots.** Objects you can inspect: soft rim highlight when looked at, `hotspot:focus` and `hotspot:use` events, a smooth lean-in camera.
10. **Speed.** 60 fps at 1080p on a mid laptop. Automatic quality steps (pixel ratio, reflection size, DOF, rain). `?q=low|medium|high` and `?shot=<name>` for repeatable screenshots. All time comes from `engine.now()` so a fixed-step capture mode can drive it (`window.__step(ms)`).

Check it with Playwright screenshots of every named camera at 1600x900 (GPU chromium: `--use-angle=vulkan --enable-gpu --ignore-gpu-blocklist`). Look at each picture and keep improving. Work in this order so the game is usable early: greybox + walking + seated view + hotspots + lift first (within 20 minutes), then city, table, projector, lens, rain, polish.
