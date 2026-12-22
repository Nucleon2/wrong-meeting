# Two light layers. warm: lamps, screens, the boardroom glow. cool: city and sky through the windows.
def P3(x, y, z): return Vector((x, -z, y))
def L(name, kind, p, power, color='#FFDDB2', layer='warm', aim=None, **k):
    o = K.light('L.' + name, kind, P3(*p), power, color, layer, aim=P3(*aim) if aim else None, **k); o.visible_camera = False; o.visible_transmission = False; return o
for m in bpy.data.materials:
    if m.name.startswith('emit.') or m.name == 'lift.digits': m['layer'] = 'warm'
for n_, p_, kind in LAMPS:
    x, y, z = p_; pw = 1.0
    if kind == 'desk':
        L(n_, 'SPOT', (x, y - .02, z), 55, '#FFD3A0', aim=(x, 0, z), spot=132, blend=.9, size=.05); L(n_ + '.up', 'POINT', (x, y + .02, z), 4.5, '#FFD6A6', size=.05)
    if kind == 'picture': L(n_, 'SPOT', (x, y, z), 30, '#FFDDB2', aim=(x, 1.5, z - .5) if n_ == 'directory' else (7.9, 1.3, z), spot=95, blend=.8, size=.08); pw = .8
    if kind == 'pendant': L(n_, 'SPOT', (x, y, z), 95, '#FFD6A4', aim=(x, 0, z), spot=138, blend=.7, size=.06); L(n_ + '.up', 'POINT', (x, y + .02, z), 5, '#FFDDB2', size=.05); pw = 1.4
    if kind == 'strip': L(n_, 'AREA', (x + .02, 1.57, z), 22, '#FFD9AA', aim=(x + .1, 0, z), size=.05, size_y=2.2)
    if kind == 'spot': L(n_, 'SPOT', (x, y, z), 260, '#FFE4C0', aim=(1.78, 1.42, 13.55), spot=30, blend=.6, size=.05); pw = .7
    if kind == 'globe': L(n_, 'POINT', (x, y, z), 70, '#FFDDB2', size=.17)
    empty('light.' + n_, (x, y, z), color='#FFBE78', intensity=pw, kind=kind)
# boardroom glow: a big soft light behind the ribbed glass, plus a pool on the runner
L('glow', 'AREA', (0, 1.45, .14), 210, '#FFD8A8', aim=(0, 1.2, 9), size=8.6, size_y=2.5)
L('glow.floor', 'AREA', (0, 2.0, .2), 110, '#FFDFB8', aim=(0, .0, 3.4), size=1.8, size_y=1.6)
empty('light.boardroom', (0, 1.6, .3), color='#FFD8A8', intensity=1.6, kind='glow')
L('logo', 'AREA', (0, 3.3, 11.95), 40, '#FFDDB0', aim=(0, 2.95, 11.33), size=4.8, size_y=.06); empty('light.logo', (0, 3.2, 11.8), color='#FFDDB0', intensity=.8, kind='strip')
L('wing.w', 'SPOT', (-3.6, 3.25, 12.0), 45, '#FFDAAA', aim=(-3.6, .6, 11.3), spot=80, blend=.9, size=.05)
L('lift', 'AREA', (0, 2.5, 18.12), 14, '#FFDDB2', aim=(0, 0, 18.12), size=1.25, size_y=.9); empty('light.lift', (0, 2.4, 18.1), color='#FFDDB2', intensity=1.0, kind='panel')
# light falls out of the lift, and small sconces wash the two columns
L('lift.spill', 'AREA', (0, 2.05, 17.0), 38, '#FFDDB2', aim=(0, .2, 12.6), size=1.2, size_y=.25)
for sx in (-1, 1):
    for up in (-1, 1): L(f'sconce.{sx}.{up}', 'SPOT', (sx * 2.35, 1.95 + up * .09, 7.35), 16, '#FFD6A4', aim=(sx * 2.42, 1.95 + up * 2, 7.35), spot=95, blend=.9, size=.03)
    empty('light.sconce' + ('L' if sx < 0 else 'R'), (sx * 2.32, 1.95, 7.35), color='#FFD6A4', intensity=.6, kind='sconce')
L('banner', 'SPOT', (0, 2.45, 10.6), 30, '#FFDDB2', aim=(-.2, 2.45, 7.2), spot=80, blend=.9, size=.2)
for n_, (x, y, z), d_, pw in (('mail', (-3.73, 1.1, 5.32), 1, 4.5), ('sheet', (-3.73, 1.1, 4.70), -1, 4.5), ('saver', (3.43, 1.1, 3.70), 1, 2.2), ('login', (-3.4, 1.4, 12.76), -1, 4.5)):
    L('screen.' + n_, 'AREA', (x, y, z), pw, '#B9D8FF', aim=(x, y - .25, z + d_ * 2), size=.48, size_y=.28)
# ---- cool: a painted blue hour outside
L('sky.office', 'AREA', (-12.5, 4.6, 5.5), 1700, '#9DC0F5', 'cool', aim=(-6, .6, 5.5), size=13, size_y=5)
L('city.office', 'AREA', (-14, .4, 3), 500, '#B5CFF6', 'cool', aim=(-4, 2.2, 6), size=9, size_y=2)
L('beam.a', 'SPOT', (-19, 9.5, 12.5), 32000, '#B0CEFF', 'cool', aim=(-3.5, .2, 4.6), spot=34, blend=.3, size=.35)
L('sky.lobby', 'AREA', (-8.6, 4.2, 15.35), 520, '#9DC0F5', 'cool', aim=(-3, .6, 15.2), size=5, size_y=4)
L('beam.b', 'SPOT', (-15, 8.0, 19.2), 15000, '#B0CEFF', 'cool', aim=(-1.4, .2, 14.2), spot=20, blend=.3, size=.3)
L('glow.cool', 'AREA', (0, 1.45, .14), 14, '#A9C6F2', 'cool', aim=(0, 1.2, 9), size=8.6, size_y=2.5)
L('lift.cool', 'AREA', (0, 2.5, 18.12), 1.2, '#B5CFF6', 'cool', aim=(0, 0, 18.12), size=1.25, size_y=.9)
if 'stills' in opt:     # borrow the real boardroom and a plain sky, only for stills
    bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.012, .028, .075, 1); bg.inputs[1].default_value = 1
    before = set(bpy.data.objects)
    try: bpy.ops.import_scene.gltf(filepath=os.path.join(K.WORLD, 'boardroom.glb'))
    except Exception as e: print('no boardroom', e)
    for o in set(bpy.data.objects) - before:
        if o.type == 'MESH' and (o.name.startswith('col.') or 'collider' in [m.name.split('.')[0] for m in o.data.materials if m]): o.hide_render = True
    L('pv.pendant', 'AREA', (0, 2.6, -4.6), 160, '#FFC27A', aim=(0, 0, -4.6), size=1.2, size_y=4.5); L('pv.fill', 'POINT', (0, 2.0, -2.2), 40, '#FFC58A', size=.5); L('pv.sky', 'AREA', (0, 1.8, -10.5), 300, '#9DC0F5', 'cool', aim=(0, 1.2, 0), size=9, size_y=3)
def doors_open(on):
    for o in moving.ALL:
        if o.name.startswith('lift.door'): o.location.x = (-1 if o.name.endswith('L') else 1) * (.97 if on else .33)
    bpy.context.view_layer.update()
doors_open('stills' in opt)
