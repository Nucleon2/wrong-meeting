# Lane: office, lobby and lift (Opus)
Own `art/office/**`, `public/world/office*`, the `office`, `lobby` and `lift` entries in `public/world/manifest.json`, `docs/credits/office.md`.

Build the rest of the floor in Blender 4.3.2 by script and bake it: lift cab, lobby, open office, kitchen nook, all in one `office.glb` following the floor plan and asset contract in DESIGN.md. The boardroom lane writes `art/kit/kit.py` (shared materials and bake helpers) in the first 15 minutes: start with your own layout, then use the kit so the floor matches.

- It is after hours: most lights off, a few desk lamps and monitors on, warm kitchen, blue city through the west windows, rain. The boardroom glows through ribbed glass at the end of the axis and pulls you toward it. From inside the lift, the first view through the opening doors must be a great picture.
- It must feel lived in and funny: sticky notes, a cardigan on a chair, a birthday banner half fallen, fridge with passive-aggressive notes, dead plant, trophies, a "Days since last incident" board, a mug collection, one desk that is far too tidy.
- These hotspots must exist as empties named `hotspot.<id>` at eye-comfortable positions, each with its own readable object: `whiteboard`, `printer`, `calendar`, `stickynote`, `fridge`, `bin`, `phone`, `directory`, `deskphoto`, `trophy`, `coffee`, `watercooler`. The game draws live text on some of them: give `whiteboard`, `printer`, `calendar`, `stickynote`, `fridge`, `directory` a flat quad mesh named `paper.<id>` with clean 0..1 UVs.
- Lift: sliding doors as separate nodes, brass rail, mirror, a floor indicator above the door with a flat quad named `lift.indicator`.
- Walls and big furniture need `col.*` collider boxes. Keep a clear walking path on the axis.
- Poly Haven models are allowed as props when they are CC0 and light, but restyle and bevel so everything belongs to one miniature set.
- Render stills from `cam.lift`, `cam.lobby`, `cam.office`, `cam.kitchen`, `cam.axis`, look at them, then check the GLB and baked maps in a tiny three.js page (dev port 5183).
- Order: layout with plain materials exported in 20 minutes, then materials, props, light, bake, repeat. Always overwrite with something better, never break names.
