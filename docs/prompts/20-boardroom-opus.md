# Lane: boardroom (Opus)
Own `art/kit/**`, `art/boardroom/**`, `public/world/boardroom*`, the `boardroom` entry in `public/world/manifest.json`, `docs/credits/boardroom.md`.

Build the hero room in Blender 4.3.2 by script (`blender -b -P`), light it in Cycles (OptiX), bake it, export it. Follow the floor plan, asset contract and art direction in DESIGN.md exactly. This one room decides whether the game looks expensive.

- First 15 minutes: write `art/kit/kit.py`, the shared material and modelling helpers (walnut veneer, brass, green leather, cream plaster, stone, wool carpet, ribbed glass, paper, ceramic, rounded box, bevel, lightmap unwrap, bake warm/cool, GLB export, manifest update). The office lane imports it, so save a usable version early and keep names stable.
- Real surfaces: Poly Haven 1k-2k textures for wood, stone, leather, fabric. Bevel everything. Miniature-set feel: slightly generous proportions, tiny handmade imperfections, visible wood grain direction, stitched leather, brass screws.
- The table is the star: long soft-cornered walnut boat shape with brass inlay and a leather centre strip, sturdy sculptural base. On it: four water glasses and one jug, notepads with doodles, pens, name cards, half-eaten pastries on a plate, tangled conference phone, a small brass bell, coffee cups with rings.
- Room: ribbed glass front wall with double doors, stone wall with a framed founder portrait and picture light, walnut and leather panels, credenza with a sad plant and an award that says nothing, coffered ceiling with warm coves, pendant light over the table, projector, chairs in green leather, wool carpet with a border.
- Lighting should be motivated and moody: pools of warm light, real darkness between them, deep blue spill from the windows. Not evenly lit.
- Leave seats empty (characters come from another lane) but place the `seat.*` anchors at the hip point with the chair pulled in naturally.
- Text on props must be legible and spelled right: render text with Blender text objects or images made with PIL.
- Render proof stills from `cam.hero`, `cam.player`, `cam.door`, `cam.table` in Cycles and look at them. Then check the exported GLB plus baked maps in a tiny three.js page (dev port 5182), because the game only sees that version.
- Order: layout with plain materials exported in 20 minutes so the engine lane can use it, then materials, props, light, bake, repeat. Always overwrite the GLB with something better, never break names.
