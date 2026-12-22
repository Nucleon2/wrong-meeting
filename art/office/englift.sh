#!/usr/bin/env bash
# the view through the opening lift doors, in the real engine
cd "$(dirname "$0")/../.."; js='(async()=>{engine.lift.open();for(let i=0;i<30;i++){window.__step?__step(100):0;await new Promise(r=>setTimeout(r,30))}return !!window.__step})()'
curl -s -G "localhost:5199/" --data-urlencode "url=http://127.0.0.1:5183/dev/engine.html?shot=cam.lift&q=high${X:-}" --data-urlencode "out=shots/office/en_liftopen.png" -d w=1600 -d h=900 -d wait=${WAIT:-2500} --data-urlencode "js=$js" | grep -v "GPU stall\|vite" | head -8
