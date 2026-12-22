#!/usr/bin/env bash
# art/office/ship.sh [bake args]: bake and export into out/stage, pack, move glb and light maps into public/world together, then look in the real engine (E="cam names")
cd "$(dirname "$0")/../.."; S=art/office/out/stage
tools/gpu.sh art/office/run.sh "$@" && node art/office/pack.mjs $S/office.glb && cp $S/office_*.webp $S/office.glb public/world/ && { art/office/eng.sh ${E:-axis office kitchen lobby}; art/office/englift.sh; }; date
