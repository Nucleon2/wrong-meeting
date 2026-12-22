"""Office materials: the shared kit where it has one, plain colours otherwise."""
from lib import mat, MATS, TILE, K
import bpy, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')


def h(s):
    s = s.lstrip('#'); f = lambda c: (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return tuple(f(int(s[i:i + 2], 16) / 255) for i in (0, 2, 4))


def img(name, file, emit=0):
    m = mat(name, (1, 1, 1), .75 if not emit else .3)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(file, check_existing=True)
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if emit:
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
        b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    return m


def make():
    P = [  # name, colour, rough, metal, tile
        ('walnut', '#6b4527', .42, 0, 1.2), ('walnut_dark', '#3d2616', .45, 0, 1.2), ('walnut_wall', '#5A3A22', .5, 0, 1.6),
        ('brass', '#B08D4C', .28, 1, 1), ('chrome', '#b9bcbd', .22, 1, 1), ('steel_dark', '#3a3d3f', .42, .8, 1), ('steel_green', '#2c4d40', .5, 0, 1),
        ('leather_green', '#1d4234', .48, 0, .6), ('leather_tan', '#8a5a34', .5, 0, .6),
        ('plaster', '#d9ceb6', .9, 0, 2), ('ceiling', '#b9ae98', .95, 0, 2), ('paint_green', '#27503F', .6, 0, 2),
        ('stone_wall', '#8f8676', .55, 0, 1.6), ('stone_dark', '#23282a', .3, 0, 1.6), ('floor.polished', '#1f2b28', .18, 0, 2),
        ('carpet', '#5E7564', .97, 0, .9), ('carpet_edge', '#7d6a44', .97, 0, 1), ('enamel_cream', '#EFE3C6', .3, 0, 1), ('rug', '#5f4a34', .97, 0, 1),
        ('tile_cream', '#e2d8c0', .25, 0, 1), ('tile_green', '#1f4d3d', .22, 0, 1),
        ('felt_green', '#2f5a49', .98, 0, .5), ('felt_cream', '#cdbf9f', .98, 0, .5), ('wool_red', '#8f5534', .98, 0, .5), ('wool_green', '#3d6b55', .98, 0, .5),
        ('wool_mustard', '#b98a35', .98, 0, .5), ('wool_blue', '#35566b', .98, 0, .5), ('wool_knit', '#b7683c', .98, 0, .25),
        ('plastic_cream', '#d9cba9', .5, 0, 1), ('plastic_grey', '#a59a80', .55, 0, 1), ('keys', '#e6dcc2', .5, 0, 1), ('plastic_dark', '#1d2022', .5, 0, 1),
        ('ceramic', '#ece3cf', .22, 0, 1), ('ceramic_green', '#23493b', .25, 0, 1), ('ceramic_red', '#a33d2b', .25, 0, 1), ('ceramic_blue', '#34586b', .25, 0, 1),
        ('terracotta', '#a4583a', .8, 0, 1), ('soil', '#2a1c12', 1, 0, 1), ('coffee', '#24120a', .15, 0, 1), ('yellow', '#E2B53A', .55, 0, 1),
        ('paper', '#efe8d8', .9, 0, 1), ('paper.live', '#f1ebdc', .85, 0, 1), ('board_white', '#eef0ec', .25, 0, 1), ('cork', '#a87848', .95, 0, .5),
        ('leaf', '#2f5b34', .55, 0, 1), ('leaf_dead', '#7a5a2c', .9, 0, 1), ('stem', '#4a5a2c', .7, 0, 1), ('stem_dead', '#6a4c28', .9, 0, 1),
        ('screen_off', '#0c0f11', .12, 0, 1), ('bust_stone', '#D8CDB4', .5, 0, 1), ('felt_black', '#101a16', .95, 0, 1), ('rubber', '#22211f', .9, 0, 1),
        ('glass.window', '#9db7c4', .05, 0, 1), ('glass.clear', '#dfeaea', .05, 0, 1), ('glass.ribbed', '#cfe0dc', .2, 0, 1), ('glass.green', '#0f5a3e', .15, 0, 1), ('water', '#8fc3d6', .08, 0, 1),
        ('cloth', '#d3ccbc', .95, 0, 1), ('carton', '#e1ae74', .9, 0, 1), ('tarp', '#4c7c9b', .5, 0, 1), ('fir', '#76b071', .85, 0, 1),
        ('mirror', '#c8ccd0', .02, 1, 1), ('white', '#ffffff', .8, 0, 1),
    ]
    kit = {'walnut': 'walnut', 'walnut_dark': 'walnut.dark', 'walnut_wall': 'walnut', 'leather_green': 'leather.green', 'leather_tan': 'leather.tan', 'plaster': 'plaster.cream',
           'stone_wall': 'stone', 'stone_dark': 'stone.dark', 'carpet_edge': 'carpet.cream', 'felt_green': 'felt.green', 'wool_green': 'wool.green', 'wool_grey': 'wool.grey',
           'brass': 'brass', 'plastic_cream': 'plastic.cream', 'ceramic': 'ceramic.cream', 'ceramic_green': 'ceramic.green', 'paper': 'paper', 'soil': 'soil', 'coffee': 'coffee', 'mirror': 'mirror',
           'steel_green': 'enamel.green', 'enamel_cream': 'enamel.cream', 'glass.window': 'glass.window', 'glass.clear': 'glass.clear', 'chrome': 'steel', 'plastic_dark': 'plastic.black'}
    MATS['floor.polished'] = K.mat('floor.polished', like='marble.green', rough=.3); TILE['floor.polished'] = 1.7
    for n, k in kit.items(): MATS[n] = K.mat(k); TILE[n] = K.tile(MATS[n])
    for n, c, r, m, t in P:
        if n not in MATS: mat(n, h(c), r, m, t)
    for n, a in (('glass.ribbed', .5), ('water', .55)):
        MATS[n].node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = a; MATS[n].surface_render_method = 'BLENDED'
    E = [('emit.shade', '#1f8a5c', 1.6), ('emit.bulb', '#ffd9a0', 14), ('emit.warm', '#ffc987', 6), ('emit.strip', '#ffcf94', 8), ('emit.led', '#ffb648', 5), ('emit.opal', '#ffe0b0', 4), ('emit.heater', '#ff6a1e', 3)]
    for n, c, p in E: mat(n, h(c), .4, 0, 1, emit=h(c), power=p)
    img('decals', os.path.join(HERE, 'data', 'decals.png')); img('emit.screens', os.path.join(HERE, 'data', 'screens.png'), .85)
    k = MATS['brass'] = K.mat('brass.brushed', like='brass'); TILE['brass'] = .5; nt = k.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = K.image(os.path.join(HERE, 'tex', 'brass_c.jpg'), False); nt.links.new(t.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    for n in ('whiteboard', 'calendar', 'stickynote', 'printer', 'fridge', 'directory'): img('paper_' + n, os.path.join(HERE, 'tex', f'paper_{n}.png'))
    for nm, tl, fs in (('wool_knit', .16, ('knit_c.png', 'knit_n.png')), ('carpet', .9, ('carpet_sage_c.jpg', 'carpet_sage_n.jpg'))):
        k = MATS[nm]; TILE[nm] = tl; nt = k.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .97
        for d, f in enumerate(fs):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = K.image(os.path.join(HERE, 'tex', f), bool(d))
            if d: n = nt.nodes.new('ShaderNodeNormalMap'); n.uv_map = 'UVMap'; nt.links.new(t.outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], b.inputs['Normal'])
            else: nt.links.new(t.outputs[0], b.inputs['Base Color'])
    for n, e in (('shadow', None), ('emit.heatglow', h('#ff7a2c'))):     # soft black or orange pictures laid on the floor
        k = mat(n, (0, 0, 0), 1, 0, 1, emit=e, power=1.2 if e else 0); nt = k.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(HERE, 'tex', 'glow.png' if e else 'blob.png'), check_existing=True)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); k.surface_render_method = 'BLENDED'
    mat('lift.digits', (0.02, .015, .01), .4, emit=h('#ffb648'), power=.6)
