#!/usr/bin/env bash
# art/office/ship.sh [bake args]: bake, export, pack, then look at it in the real engine (E="cam names")
cd "$(dirname "$0")/../.."; tools/gpu.sh art/office/run.sh "$@" && node art/office/pack.mjs public/world/office.glb && { art/office/eng.sh ${E:-axis office kitchen lobby}; art/office/englift.sh; }; date
