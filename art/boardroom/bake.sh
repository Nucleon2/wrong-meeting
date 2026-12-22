#!/usr/bin/env bash
# bake.sh [samples] : full bake + export, then screenshots in the real engine page (port 5181) into shots/boardroom/
cd "$(dirname "$0")/../.."; tools/gpu.sh blender -b -P art/boardroom/build.py -- bake res=4096 samples=${1:-128} 2>&1 | grep -E "kit\]|bd\]|rror|line [0-9]|packed"
python3 art/boardroom/check.py
for c in ${2:-cam.hero player.seat cam.door cam.right}; do curl -s "localhost:5199/?url=http://127.0.0.1:5181/dev/engine.html?shot=$c%26q=high&out=shots/boardroom/e-$c.png&w=1600&h=900&wait=5000" | grep -iE "error|fail|warn"; done
cd shots/boardroom; python3 - ${2:-cam.hero player.seat cam.door cam.right} <<'P'
import sys
from PIL import Image
v=[Image.open(f'e-{n}.png').convert('RGB') for n in sys.argv[1:]]; W=Image.new('RGB',(3200,900*((len(v)+1)//2)))
for i,a in enumerate(v): W.paste(a,((i%2)*1600,i//2*900))
W.save('engine.png')
P
date
