# Engine handoff

The public entry point is `createEngine()` in `index.ts`. No new dependencies or changes to contracts. All generated surfaces and city geometry are original. No external downloads.

## Running and capture

Run `npx vite --port 5181 --strictPort` and open `/dev/engine.html`. The default starts in the lift and opens it. W/A/S/D and arrows, drag to look, double click for pointer lock, E or tap to use. On touch, the left side controls movement. Escape exits the test inspection. Keys 1–4 select title, office walk, seated, and drag-out. Keys 5–7 flash, cut power, and restore it.

- `?cast` loads the public cast factory. Use `?standins` for simple light probes or `?greybox` to force both fallback rooms.
- `?shot=hero&cast&q=high` gives a repeatable frame. Other shots include player.seat, spawn.lift, title and all cam.* names with or without the prefix. The dev page exposes window.engine and, with cast loaded, window.cast.
- `?fixed` or `?shot` freezes the clock from frame zero. `window.__step(ms)` advances by a delta, in milliseconds, and renders. Yield between steps when driving chained promises. dragOut uses one 4.52 s tween, including door closure. Calling __step on a live page switches to fixed time.
- `?q=low|medium|high` overrides the game's quality setting. Without a forced quality, auto steps resolution, planar update rate and size, city, water detail, MSAA, and DOF. Current level is in canvas.dataset.quality.

## Files

- director.ts owns the timeline, input, col.* boxes, seat and hotspot state, camera and door motion. The closed boardroom entrance counts as near the seat. Boardroom GLB door pivots swing and lift doors slide.
- greybox.ts provides both fallback zones, all camera and seat defaults, and procedural veneer. room.ts registers GLB names from userData.name, loads shared lightmaps once and applies UV1 warm, cool and optional screen contributions. Moving doors and trays use live lighting to avoid black baked faces. Paper meshes use paper.* where available.
- city.ts projects a separate 3D city pass on the window surfaces. reflection.ts uses a clipped mirrored camera for one active plane. stage.ts handles projector dust and beam, puppet lights, room capture and contact shadows. index.ts refreshes live shadow maps at the puppet pose rate.
- lens.ts does depth focus, edge filtering, bloom, tone mapping, grain and nerves. The bloom pass rejects invalid highlights before they can spread through the mip chain.

## Checks

1600×900 GPU Chromium screenshots in shots/engine include final-* (all 18 model cameras plus spawn.lift and player.seat), tuned-* (moving doors and shadow detail), and real-* (weather, power, panic, drag-out). The boardroom and office assets are still changing. Verify new exports against their matching lightmaps, especially after any UV repack. The 1080p service ran near 60 fps with the cast. This is a short headless sample on the shared GPU, not a midrange laptop benchmark. Tested the W/E route and hotspot callbacks with fixed time. Touch checks use simulated pointer events. Hardware pointer lock, physical phones and sustained frame pacing remain unverified.

## Phase 2 GPU checks

Use ?gpu on the live game. window.__gpu.samples holds delayed GPU timer query results in milliseconds, draw counts and triangles in city, reflection, main (including 12 Hz shadow), bloom, lens order. The timings below include skipped passes in the averages. EXT_disjoint_timer_query_webgl2 on the service's RTX 4080, ANGLE Vulkan, 1920×1080, 72 frames each. Baseline high / medium / low in ms.

| Scene | High | Medium | Low |
| --- | ---: | ---: | ---: |
| Title | 2.246 | 1.836 | 2.525 |
| Explore at cam.office | 4.215 | 3.128 | 3.450 |
| Meeting | 6.671 | 1.960 | 3.400 |

The shared GPU is variable. The baseline meeting high had a p90 of 13.259 ms. Reflection alone averaged 3.13 ms. visibility.ts batches untextured paint by lightmap and room, fixes static transforms, culls rooms, and uses the Three meshopt simplifier to share cheaper index buffers between low detail and reflected draws. Low and medium can reproject the last color buffer between poses when view changes are small. Auto only steps down during a session.

After batching, detail changes, culling and reuse, the same checks gave these means. Pass order is city/reflection/main/bloom/lens, in ms, measured with ?gpu. Each row uses 72 frames at the specified quality. The three moving samples additionally held W from cam.office, ending around z=6.4.

| View | Quality | Pass times | Mean | p90 |
| --- | --- | --- | ---: | ---: |
| Title | high | .020/.629/1.997/.088/.071 | 2.805 | 5.127 |
| | medium | .004/.370/.161/.003/.495 | 1.033 | 3.355 |
| | low | .002/.130/.354/.031/.362 | .879 | 2.840 |
| Office | high | .086/.153/1.695/.019/.067 | 2.020 | 3.002 |
| | medium | .199/.214/1.092/.003/.043 | 1.552 | 2.115 |
| | low | .002/0/.255/.002/.034 | .292 | 1.269 |
| Meeting | high | .019/.270/1.329/.178/.079 | 1.875 | 3.095 |
| | medium | .004/.162/.249/.003/.106 | .525 | 1.579 |
| | low | .009/.064/.400/.006/.034 | .512 | 1.694 |
| Moving | high | .020/.032/1.095/.018/.069 | 1.233 | 2.554 |
| | medium | .006/.054/1.107/.015/.036 | 1.217 | 2.927 |
| | low | .003/0/.787/.007/.025 | .822 | 2.151 |

These are averages, not upper bounds. Title high went up in this sample despite a large reduction in triangles. The baseline office test used the walk mode at a fixed viewpoint. The separate moving pass was added after tuning. New exports and shared GPU contention can affect results.

The seated camera reads a head transform at the start of each spoken line, then uses a 1.5 s quintic ease to 30–34 degrees. The live game's answer view was checked at 41.7 degrees with all four faces above the HUD. No contract change. In the absence of a turn signal, the camera uses the HUD's answering class to trigger the pullback.

Panic tested in the real meeting with engine nerves and suspicion both forced to .95 (panic-live.png). Screen edges lose color, focus and light while the center holds the two far faces. A compensating push-in, variable focus, double heartbeat at the HUD rate and a stronger overhead key respond independently to nerves and suspicion.

Live game exit checks use the cast and world from port 5180, starting on Marjorie. The camera jolts out of the chair, dips at the threshold and settles into the lift before the doors meet. See exit-910, exit-2050, exit-3860 and exit-4522 in shots/engine. The outer faces disappear behind the doorframe as the boardroom recedes. The live title uses a new position for landscape with the menu at left. Portrait uses the center strip above its bottom menu. Checked at 1600×900 and 390×844.

Preload compiles for the linear HDR target, uploads material and baked textures with initTexture, compiles actor programs against the room, then draws all visible geometry into a tiny target in start() under the loader. Clues and slide canvases become available later and upload when supplied. The live service lacks KHR_parallel_shader_compile, so it uses compile on this path. The port 5180 cold tour at 1080p high held 69 programs, 108 textures and 229 geometries across spawn.lift, lobby, office, printer, axis and player.seat. CPU submission from __step was 1.4–2.6 ms for those first visits. This does not measure display latency. The full run also reached floor 36's meeting.

## Final retest

The title screen dims the projector behind the menu and holds focus across both rows of faces. Added five more stepped towers at the far edge of town and raised the visibility of their obstruction lights to give the higher floors a horizon.

Fresh 1920×1080 live profiling after the camera, lens, skyline and preload work, same GPU and 72-frame method as above. Mean timings are below budget. Individual frames on low still exceed 1.2 ms. Rounded component sums may differ from totals.

| View | Quality | City / reflection / main / bloom / lens (ms) | Mean | p90 |
| --- | --- | --- | ---: | ---: |
| Title | high | .080/.351/1.370/.087/.120 | 2.008 | 2.755 |
| | medium | .005/.055/.205/.004/.216 | .486 | 1.707 |
| | low | .002/.033/.243/.030/.167 | .475 | 1.744 |
| Office | high | .021/.086/1.487/.018/.057 | 1.669 | 2.002 |
| | medium | .004/.059/.365/.005/.047 | .481 | 1.481 |
| | low | .002/0/.450/.143/.045 | .640 | 1.549 |
| Meeting | high | .078/.127/.895/.024/.108 | 1.231 | 1.480 |
| | medium | .006/.078/.180/.167/.156 | .586 | 1.389 |
| | low | .054/.038/.129/.151/.277 | .649 | 2.502 |

### Moving office retest

One medium walk reached 3.446 ms. To reduce that cost, medium can reproject short forward steps with minimal side motion. Low allows 10.3 cm of forward motion between renders. Sampled five consecutive fresh page runs of 72 GPU frames per quality holding W from cam.office, same seed 9. Each run resets the camera before measuring the next quality. See office-pass-3 through office-pass-7. The average meets all three targets. Runs 5 and 6 were much slower and exceed some budgets. GPU load on this shared machine is unknown. Do not treat these numbers as a frame time guarantee.

| Quality | City / reflection / main / bloom / lens (ms) | Mean | Five run means (ms) | Worst run p90 |
| --- | --- | ---: | --- | ---: |
| High | 0.054/0.095/2.841/0.117/0.110 | 3.217 | 1.080, 2.326, 5.837, 5.403, 1.441 | 12.644 |
| Medium | 0.063/0.064/1.768/0.028/0.106 | 2.028 | 0.716, 2.269, 3.287, 3.021, 0.847 | 8.823 |
| Low | 0.004/0.002/0.808/0.007/0.132 | 0.951 | 0.475, 0.575, 2.746, 0.537, 0.424 | 9.949 |

Auto quality steps down only and finishes sampling after 2.8 seconds of active play. With every other RAF skipped in the live game, it stepped from high to low once at 1.26 s and stayed there after normal pacing resumed. Latest title references are menu-landscape.png and menu-portrait.png. See skyline-36.png for the distant tower group.

Last integration check forced dragOut during live dialogue to check camera ownership. Speaker cues are ignored for the duration of the pull. Office at .617 s, lobby at 2.283 s, lift at 3.217 s, doors shut and promise resolved by the 4.533 s render (exit-guard.png). This was a directed engine test in the game, not a full losing playthrough. answer-dawn.png shows the actual floor 40 answer UI with run nerves set to 74 and suspicion to 84. The cast still controls independent idle glances and gestures.
