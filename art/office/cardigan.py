"""Drapes a cardigan over the office chair with a real cloth simulation, saved as out/cardigan.npz (chair local, three.js axes). blender -b -P cardigan.py"""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np
K.reset(); import materials; materials.make()
exec(open(os.path.join(HERE := os.path.dirname(os.path.abspath(__file__)), 'build.py')).read().split('# ================================================================ furniture')[1].split('exec(open')[0], globals())
globals()['R'] = random.Random(1)
with zone('office'): chair(0, 0, 0)
chairo = K.join(OBJS['office'], 'chair'); OBJS['office'].clear()
with zone('office'):
    with at(0, .5, .235, 0, 9): box('steel_dark', (0, .235, .035), (.47, .52, .1), r=.03, seg=4)
    box('steel_dark', (0, .455, -.02), (.62, .1, .44), r=.03)
for o_ in OBJS['office']: o_.hide_render = True
body = K.join(OBJS['office'], 'proxy'); body.hide_render = True; body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .008; body.collision.cloth_friction = 30
# garment outline as a grid mask: x across the shoulders, v from front hem to back hem
step = .017; bm = bmesh.new(); V_ = {}
def inside(x, v):
    ax = abs(x)
    if ax < .235 + .03 * abs(v) / .5:
        if v < -.02 and ax < .012 + .05 * (1 - min(1, abs(v) / .3)) : return False      # open front
        return -.40 < v < .47 and not (ax < .07 and -.02 < v < .05)          # neck hole
    if ax < .74: return abs(v - .02) < .098 - .035 * (ax - .235) / .5         # sleeves
    return False
n = 50; idx = {}
for i in range(-n, n + 1):
    for j in range(-32, 33):
        x, v = i * step, j * step
        if inside(x, v): idx[i, j] = bm.verts.new((x, -(v + .27), 1.022))
for (i, j) in idx:
    q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
    if all(k in idx for k in q): bm.faces.new([idx[k] for k in q])
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
me = bpy.data.meshes.new('cardigan'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('cardigan', me); bpy.context.scene.collection.objects.link(o)
c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 15; s.mass = .45; s.tension_stiffness = 12; s.compression_stiffness = 12; s.shear_stiffness = 6; s.bending_stiffness = .9; s.air_damping = 2
c.collision_settings.collision_quality = 5; c.collision_settings.distance_min = .006; c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .007; c.collision_settings.friction = 25
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = 110; c.point_cache.frame_end = 110
for f in range(1, 111): sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
co = np.array([(v.co.x, v.co.z, -v.co.y) for v in m2.vertices], 'f'); fa = np.array([list(p.vertices) for p in m2.polygons], 'i')
np.savez(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'cardigan.npz'), co=co, fa=fa); print('[office] cardigan', co.shape, fa.shape, co.min(0), co.max(0))
o.modifiers.clear(); o.data = m2; sd = o.modifiers.new('t', 'SOLIDIFY'); sd.thickness = .01; sb = o.modifiers.new('s', 'SUBSURF'); sb.render_levels = 1; o.data.materials.append(MATS['wool_knit']); K.soft_normals(o.data)
K.light('a', 'AREA', (1.5, -1.5, 2.2), 160, aim=(0, 0, .6), size=1); K.light('b', 'AREA', (-2, 1.5, 1.6), 160, '#8fb4ff', aim=(0, 0, .6), size=1)
for nm, p in (('back', (.9, -1.7, 1.25)), ('front', (-.9, 1.7, 1.25))): K.render(K.camera(nm, p, (0, 0, .62), 38), os.path.join(K.ROOT, 'shots/office', f'cardigan_{nm}.png'), 700, 700, 48)
