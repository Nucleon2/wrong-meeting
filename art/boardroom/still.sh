#!/usr/bin/env bash
# still.sh "<views>" [opts]: render views, then tile them into out/grid.png
cd "$(dirname "$0")/../.."; tools/gpu.sh blender -b -P art/boardroom/build.py -- $1 ${@:2} 2>&1 | grep -E "bd\]|kit\]|Error|error|line [0-9]" ; cd art/boardroom/out; python3 - $1 <<'P'
import sys
from PIL import Image
v=[Image.open(n+'.png').convert('RGB') for n in sys.argv[1:]]; w,h=v[0].size; c=1 if len(v)==1 else 2; W=Image.new('RGB',(w*c,h*((len(v)+c-1)//c)))
for i,a in enumerate(v): W.paste(a,((i%c)*w,i//c*h))
W.save('grid.png')
P
