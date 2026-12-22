#!/usr/bin/env bash
# the five floors through the open lift doors in the real engine, each with its own weather, then one contact sheet: shots/office/floors.png. S=cam.name looks from elsewhere
cd "$(dirname "$0")/../.."; S=${S:-cam.lift}; T=${T:-fl}
for n in 12 21 30 36 40; do
js="(async()=>{const {FLOORS}=await import('/src/game/floors.ts');const f=FLOORS.find(f=>f.floor===$n);engine.setFloor($n,f.theme,0);engine.lift.open();for(let i=0;i<30;i++){window.__step?__step(100):0;await new Promise(r=>setTimeout(r,30))}return f.theme.label})()"
curl -s -G "localhost:5199/" --data-urlencode "url=http://127.0.0.1:5183/dev/engine.html?shot=$S&q=high" --data-urlencode "out=shots/office/${T}_$n.png" -d w=1600 -d h=900 -d wait=2500 --data-urlencode "js=$js" | grep "js\|rror"; done
python3 - $T <<'E'
import sys
from PIL import Image
t = sys.argv[1]; W = Image.new('RGB', (2400, 2025))
for i, n in enumerate((12, 21, 30, 36, 40)): W.paste(Image.open(f'shots/office/{t}_{n}.png').convert('RGB').resize((1200, 675), Image.LANCZOS), ((i % 2) * 1200, (i // 2) * 675))
W.save('shots/office/floors.png' if t == 'fl' else f'shots/office/floors_{t}.png')
E
