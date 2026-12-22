Greybox geometry, colliders, specials and fallback anchors are in greybox.ts. No third-party assets. Next up controller, renderer, and dev harness on port 5181.

Director handles WASD, arrows, touch, drag, pointer lock, E/click, anchor lookup, seated gaze, doors and cinematics. Door proximity also counts as seat proximity for the director's explore loop. Pending scene hookup and checks.

Working createEngine(), dev/engine.html, per-zone GLTF load and UV1 warm/cool decode, fallback procedural lighting, paper and slide maps, lift, theme controls, deterministic step. No packages needed. Vite on 5181. At 1600x900 the first seated shot rendered, and a fixed-step W from lift + E triggered lobby, office, seat:near/use and boardroom ending at (0,1.28,-1.35). Still to do city, reflections, projector effects, character lights, lens, weather and performance. No production models present yet.

city.ts and reflection.ts active. Skyline is an instanced, height-adjusted city pass projected onto glass.window. Table and lobby floor use an oblique clipped planar render with blurred mip taps. Checked title and player.seat as PNGs, opened sky in central sightline.

stage.ts contains visible projection volume/dust, puppet-only shadow casters, seat lights, contact planes and a room PMREM cube. Dev ?standins uses simple test shapes. New public/world/boardroom.glb without bakes loaded with greybox office. Adapted slide orientation, hinged doors, cam.* transforms/fov and .485 m seat anchor heights to that GLB. ?greybox forces both fallbacks. Lens and wet glass next.

lens.ts adds HDR, bloom threshold, depth-aware focus, nerves, grain and edge filtering. City window pass now includes refracting beads, trails and snow. Dev server is responding on 5181.

Tested all 12 original named views, W/E and focus/use for each hotspot. Auto quality active, q overrides. The screenshot GPU measured ~60 fps at 1920x1080 with stand-ins. Office GLB has appeared. Fixed spawn.lift floor-level anchor via extras.eye. Next inspect new cameras and adapt to paper.* and separate lobby/lift bakes.

Both GLBs working together. Meshopt decoder enabled. Tested shared office/lobby/lift GLB with synthetic textures, 110 mapped meshes, three separate atlases. Mapped paper.* nodes, verified upright printer and whiteboard. Dev ?cast loads the public cast and animates via onFrame. Boardroom real warm/cool/screen bakes now work. Invalid highlights guarded in bloom. Cast lane clamped vertex alpha as well. Re-run the camera and speed checks when final bakes are in.
