# Puppets: outside assets

This lane downloaded nothing. No Poly Haven assets, no bought or generated models, no scans.

Made by us in code tonight:

- All six puppets: `art/cast/sculpt.py`, `puppet.py`, `cast.py` (sculpted as distance fields in Blender 4.3.2, packed by `pack.mjs`).
- The clay fingerprint, wool and knit surface map `public/cast/detail.webp`: `art/cast/textures.py`.
- Printed cloth (stripes, pinstripe, both ties), eyes and spectacle lenses: shaders in `src/cast/materials.ts`.
- Pens, cups, tumbler and Colin's calculator: `src/cast/props.ts`.
- All performance: `src/cast/acting.ts`, no motion capture and no animation clips.

Libraries already in the project: three.js (MIT), glTF Transform (MIT), meshoptimizer (MIT).
