#!/usr/bin/env python3
"""Contract check for public/world/boardroom.glb: every mesh 'bd.<material>' must still carry <material>, and all names must exist."""
import json, struct, sys, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'world'); b = open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'boardroom.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); bad = []
for m in j['meshes']:
    if m['name'].startswith('bd.'):
        for p in m['primitives']:
            got = j['materials'][p['material']]['name']
            if got != m['name'][3:]: bad.append((m['name'], got))
names = {x.get('name') for x in j['nodes']}; mats = {m['name'] for m in j['materials']}
need = ['seat.marjorie', 'seat.anika', 'seat.dale', 'seat.colin', 'player.seat', 'door.L', 'door.R', 'cam.hero', 'cam.player', 'cam.door', 'cam.table', 'light.projector', 'col.table', 'screen.slide', 'cup.marjorie', 'cup.anika', 'cup.dale', 'cup.colin']; miss = [x for x in need if x not in names]+[x for x in ('top.table', 'floor.polished', 'glass.ribbed', 'glass.window', 'screen.slide') if x not in mats]
print('nodes', len(names), 'materials', len(mats), 'MB', round(len(b)/1e6, 2)); print('wrong material:', bad or 'none'); print('missing:', miss or 'none'); sys.exit(bool(bad or miss))
