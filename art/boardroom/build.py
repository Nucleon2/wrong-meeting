"""Builds the boardroom. blender -b -P art/boardroom/build.py -- [steps...]
steps: export (glb + manifest)  bake  hero player door table seat side  (stills), samples=NN res=NNNN w=1600"""
import sys, os, math, random, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import kit as K, bpy
from mathutils import Vector, Matrix, Euler
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['export']
OPT = {a.split('=')[0]: a.split('=')[1] for a in args if '=' in a}; STEPS = [a for a in args if '=' not in a]
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); IMG = os.path.join(HERE, 'img'); F = os.path.join(K.KIT, 'fonts')
CASLON, FRANK = os.path.join(F, 'caslon.ttf'), os.path.join(F, 'franklin-bold.ttf')
sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
K.reset(); S = []   # static pieces
SEP = {}            # separate nodes: name -> object
def add(o, k=None):
    if k: K.weight(o, k)
    S.append(o); return o
sys.path.insert(0, HERE)
import room, table, chairs, props, lights
ctx = sys.modules[__name__]
lights.coves(ctx)
for m in (room, table, chairs, props, lights): m.build(ctx)
print('[bd] pieces', len(S), 'separate', len(SEP), 'polys', sum(len(o.data.polygons) for o in S))
# ---------------------------------------------------------------- finish
glass = [o for o in S if o.data.materials[0].name.startswith(('glass', 'emit', 'decal'))]
lit = [o for o in S if o not in glass]
room_ob = K.join(lit, 'room'); glass_ob = K.join(glass, 'glass') if glass else None
seps = list(SEP.values()); baked = [room_ob]+[o for o in seps if not o.data.materials[0].name.startswith(('glass', 'emit', 'screen'))]
if 'bake' in STEPS or 'unwrap' in STEPS:
    # objects with several materials are baked together, glass parts of doors simply come out unused
    res = int(OPT.get('res', 4096)); K.lightmap_unwrap(baked, res, margin_px=4)
files = {}
if 'bake' in STEPS:
    K.set_layer({'warm', 'cool', 'screen'})
    hidden = [o for o in bpy.data.objects if o.get('nobake')]
    for o in hidden: o.hide_render = True
    glb0 = os.path.join(K.WORLD, 'boardroom.glb')
    # Cups leave the table during a sip: they throw half a shadow, so the saucer looks right with and without them
    swaps = []
    for n, o in SEP.items():
        if not n.startswith('cup.'): continue
        for k, m in enumerate(o.data.materials):
            if m.name.startswith(('glass', 'crystal')): continue
            q = m.copy(); nt = q.node_tree; lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); a = nt.nodes.new('ShaderNodeMath'); a.operation = 'MAXIMUM'; h = nt.nodes.new('ShaderNodeMath'); h.operation = 'MULTIPLY'; h.inputs[1].default_value = .5
            nt.links.new(lp.outputs['Is Shadow Ray'], a.inputs[0]); nt.links.new(lp.outputs['Is Diffuse Ray'], a.inputs[1]); nt.links.new(a.outputs[0], h.inputs[0]); nt.links.new(h.outputs[0], mx.inputs[0])
            nt.links.new(nt.nodes['Principled BSDF'].outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs[0]); o.data.materials[k] = q; swaps.append((o, k, m))
    files = K.bake_layers(baked, 'boardroom', ('warm', 'cool', 'screen'), res, int(OPT.get('samples', 96)), out=OUT, bounces=int(OPT.get('bounces', 5)))
    for o in hidden: o.hide_render = False
    for o, k, m in swaps: o.data.materials[k] = m
K.set_layer({'warm', 'cool', 'screen'})
VIEWS = lights.VIEWS
sl = SEP['screen.slide']; keep = sl.data.materials[0]
if any(v in STEPS for v in VIEWS): sl.data.materials[0] = K.image_mat('slide.proof', os.path.join(IMG, 'slide.png'), emit=1.25)
for v, (loc, tgt, fov) in VIEWS.items():
    if v in STEPS:
        w = int(OPT.get('w', 1600)); K.render(K.camera(v, loc, tgt, fov), os.path.join(OUT, f'{v}.png'), w, w*9//16, int(OPT.get('samples', 96)), float(OPT.get('ev', 0)))
sl.data.materials[0] = keep
if 'save' in STEPS: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'boardroom.blend'))
if 'export' in STEPS or 'bake' in STEPS:
    for l in [l for l in (glass_ob.data.uv_layers if glass_ob else []) if l.name == K.UV1]: glass_ob.data.uv_layers.remove(l)
    for o in bpy.data.objects:
        if o.get('collider') or o.data and getattr(o.data, 'materials', None) and o.data.materials[0] and o.data.materials[0].name.startswith('screen'):
            for l in list(o.data.uv_layers):
                if l.name == K.UV1: o.data.uv_layers.remove(l)
    for k, v in (('cove', 2.5), ('bulb', 3), ('spot', 3), ('sconce', 3), ('shade', 3), ('projector', 6), ('led', 3)):
        m = bpy.data.materials.get('emit.'+k)
        if m: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
    for n in ('carpet_cream_c', 'carpet_green_c', 'leather_tan_c', 'leather_tan_n', 'leather_tan_r'):   # thin bands and coasters: half size here, the shared files stay as they are
        for i in bpy.data.images:
            if i.name.startswith(n): i.scale(512, 512); i.update()
    parts = K.by_material(room_ob, 'bd'); g = K.by_material(glass_ob, 'bd') if glass_ob else []
    anchors = [o for o in bpy.data.objects if o.type == 'EMPTY']; cols = [o for o in bpy.data.objects if o.get('collider')]
    K.export_glb(os.path.join(K.WORLD, 'boardroom.glb'), parts+g+seps+anchors+cols, pack=os.path.join(HERE, 'pack.mjs'))
    import shutil
    for f in files.values(): shutil.copy(os.path.join(OUT, f), os.path.join(K.WORLD, f+'.part')); os.replace(os.path.join(K.WORLD, f+'.part'), os.path.join(K.WORLD, f))
    e = {'glb': 'boardroom.glb', 'range': K.RANGE, 'gamma': K.GAMMA, 'meshes': [o.name for o in parts]+[o.name for o in baked[1:]],
         'note': 'lightmap texel = (diffuse light / range)^(1/gamma): colour out = albedo * light. three.js divides by PI, so use lightMapIntensity PI. GLTFLoader strips dots from node.name, the original is in userData.name.'}
    if files: e.update({k: v for k, v in files.items()})
    K.update_manifest('boardroom', e)
