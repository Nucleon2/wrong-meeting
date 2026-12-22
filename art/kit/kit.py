"""Shared Blender 4.3 kit for the Wrong Meeting set (boardroom + office lanes).

    import sys; sys.path.insert(0, '<repo>/art/kit'); import kit as K
    K.reset()
    K.rbox('desk.top', (1.6, .8, .04), (0, 4, .74), 'walnut', bevel=.008, grain='x')
    ...
    K.export_zone('office', objs)

Coordinates: helpers take BLENDER coords (x right, y = -three.z, z up). K.P(x, y, z) converts a three.js point.
Materials: K.mat(name). Names are listed in MATS. Special engine names (glass.*, screen.slide, top.table,
floor.polished, emit.<name>, mirror) are created on demand by K.mat too.
UV0 is in metres divided by the texture's real size, UV1 ("Lightmap") is made by K.lightmap_unwrap.
"""
import bpy, bmesh, os, math, json, fcntl, random, zlib, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler

KIT = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(KIT, '..', '..'))
TEX = os.path.join(KIT, 'tex'); WORLD = os.path.join(ROOT, 'public', 'world')
UV0, UV1 = 'UVMap', 'Lightmap'
PALETTE = dict(green='#17352B', walnut='#5A3A22', brass='#B08D4C', cream='#EFE6D2', ink='#14181C', projector='#DCEBFF', red='#C8402F')
RANGE, GAMMA = 8.0, 2.2

def P(x, y, z): return Vector((x, -z, y))
def lin(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple([(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4) for v in c])+(a,)
def rnd(name): return random.Random(zlib.crc32(name.encode()))

# ------------------------------------------------------------------ scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.unit_settings.system = 'METRIC'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('World'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    gpu(); return s
def gpu():
    s = bpy.context.scene
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
    except Exception as e: print('gpu setup failed', e)

# ------------------------------------------------------------------ materials
# name: (texture stem or None, metres covered by one tile, colour, roughness, metallic, normal strength)
MATS = {
    'walnut':        ('walnut', 1.4, None, None, 0, .8),
    'walnut.dark':   ('walnut_dark', 1.0, None, None, 0, .8),
    'walnut.table':  ('walnut_table', 1.6, None, None, 0, .5),
    'leather.green': ('leather_green', .55, None, None, 0, 1.0),
    'leather.tan':   ('leather_tan', .55, None, None, 0, 1.0),
    'stone':         ('stone', 1.8, None, None, 0, .7),
    'stone.slab':    ('stone_slab', 1.5, None, None, 0, .5),
    'stone.dark':    ('stone_dark', 1.6, None, None, 0, .6),
    'marble.green':  ('marble_green', 1.3, None, None, 0, .1),
    'plaster.cream': ('plaster', 1.6, None, None, 0, .6),
    'carpet.green':  ('carpet_green', .8, None, None, 0, 1.0),
    'carpet.deco':   ('carpet_deco', 1.6, None, None, 0, 1.0),
    'carpet.cream':  ('carpet_cream', .8, None, None, 0, 1.0),
    'wool.green':    ('wool_green', .35, None, None, 0, 1.0),
    'wool.grey':     ('wool_grey', .35, None, None, 0, 1.0),
    'felt.green':    ('felt', .35, None, None, 0, .8),
    'brass':         (None, 1, '#A3772F', .24, 1, 0),
    'brass.dark':    (None, 1, '#6B4E24', .38, 1, 0),
    'gilt':          (None, 1, '#8F6728', .42, 1, 0),
    'steel':         (None, 1, '#A9ABA8', .28, 1, 0),
    'black.metal':   (None, 1, '#1A1B1C', .45, .6, 0),
    'black.rubber':  (None, 1, '#121314', .62, 0, 0),
    'plastic.cream': (None, 1, '#D9CDB2', .42, 0, 0),
    'plastic.black': (None, 1, '#15171A', .35, 0, 0),
    'enamel.green':  (None, 1, '#1D5442', .18, 0, 0),
    'enamel.cream':  (None, 1, '#EFE3C6', .30, 0, 0),
    'ceramic.cream': (None, 1, '#E9DFC9', .22, 0, 0),
    'ceramic.green': (None, 1, '#24503F', .20, 0, 0),
    'thread':        (None, 1, '#C9A25E', .8, 0, 0),
    'paper':         (None, 1, '#EFE8D6', .85, 0, 0),
    'card':          (None, 1, '#D8CBAE', .88, 0, 0),
    'ink':           (None, 1, '#14181C', .55, 0, 0),
    'red':           (None, 1, '#C8402F', .45, 0, 0),
    'leaf':          (None, 1, '#4B5A2C', .55, 0, 0),
    'leaf.dead':     (None, 1, '#7A5B2E', .7, 0, 0),
    'soil':          (None, 1, '#2A1E16', .95, 0, 0),
    'coffee':        (None, 1, '#2A160B', .12, 0, 0),
}
SPECIAL_LIKE = {'top.table': 'walnut.table', 'floor.polished': 'walnut.dark'}
_img = {}
def image(path, data=False):
    path = os.path.abspath(path)
    if path not in _img:
        im = bpy.data.images.load(path, check_existing=True)
        if data: im.colorspace_settings.name = 'Non-Color'
        _img[path] = im
    return _img[path]
def mat(name, like=None, **kw):
    """Get or create a material. like='walnut' copies another recipe under a new name. kw: color, rough, metal, emit, strength."""
    if isinstance(name, bpy.types.Material): return name
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; I = b.inputs
    if name.startswith('emit.') and not like:
        c = lin(kw.get('emit', '#FFC98A')); I['Base Color'].default_value = (0, 0, 0, 1); I['Emission Color'].default_value = c
        I['Emission Strength'].default_value = kw.get('strength', 6.0); I['Roughness'].default_value = 1; I['Specular IOR Level'].default_value = 0; return m
    if name.startswith('glass'):
        rib = name == 'glass.ribbed'
        I['Base Color'].default_value = lin(kw.get('color', '#EAF4F0')); I['Roughness'].default_value = kw.get('rough', .22 if rib else .02)
        I['Transmission Weight'].default_value = 1; I['IOR'].default_value = 1.45; m.use_backface_culling = False
        # light passes straight through for shadow rays so bakes stay clean
        lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
        tr.inputs[0].default_value = (.92, .95, .93, 1); out = nt.nodes['Material Output']; mm = nt.nodes.new('ShaderNodeMath'); mm.operation = 'MAXIMUM'
        nt.links.new(lp.outputs['Is Shadow Ray'], mm.inputs[0]); nt.links.new(lp.outputs['Is Diffuse Ray'], mm.inputs[1])
        nt.links.new(mm.outputs[0], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
        return m
    if name == 'glass.shade': pass
    if name == 'mirror':
        I['Base Color'].default_value = (.9, .9, .9, 1); I['Metallic'].default_value = 1; I['Roughness'].default_value = .03; return m
    if name == 'screen.slide':
        I['Base Color'].default_value = (.8, .8, .8, 1); I['Roughness'].default_value = .9; return m
    key = like or SPECIAL_LIKE.get(name) or name
    stem, size, col, rough, metal, ns = MATS.get(key, (None, 1, kw.get('color', '#808080'), .5, 0, 0))
    I['Metallic'].default_value = kw.get('metal', metal)
    if stem and 'color' not in kw:
        m['tile'] = size
        def tex(suffix, data):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = image(os.path.join(TEX, f'{stem}_{suffix}.jpg'), data); return t
        nt.links.new(tex('c', False).outputs[0], I['Base Color'])
        n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = ns; n.uv_map = UV0
        nt.links.new(tex('n', True).outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], I['Normal'])
        sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex('r', True).outputs[0], sp.inputs[0]); nt.links.new(sp.outputs['Green'], I['Roughness'])
        if 'rough' in kw: nt.links.remove(I['Roughness'].links[0]); I['Roughness'].default_value = kw['rough']
    else:
        I['Base Color'].default_value = lin(kw.get('color', col)); I['Roughness'].default_value = kw.get('rough', rough); m['tile'] = 1.0
    return m
def image_mat(name, path, rough=.8, metal=0, alpha=False, emit=0):
    """Material showing a picture (paper, label, screen). alpha=True uses the PNG alpha."""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; m['tile'] = 1.0
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = image(path); t.extension = 'EXTEND'
    nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha: nt.links.new(t.outputs[1], b.inputs['Alpha']); m.surface_render_method = 'BLENDED'
    if emit: nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    return m
def tile(m): return float(m.get('tile', 1.0)) if m else 1.0

# ------------------------------------------------------------------ mesh basics
def _obj(name, bm, material, col=None, smooth=True, sharp=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); (col or bpy.context.scene.collection).objects.link(ob)
    if material is not None: me.materials.append(mat(material))
    if smooth: soft_normals(me, sharp)
    return ob
def soft_normals(me, sharp=None):
    """Area weighted normals: big faces stay flat, bevels catch the light. sharp = angle in degrees that stays a hard edge."""
    n = len(me.polygons)
    if not n: return
    me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    me.update()
    nl = len(me.loops); lv = np.empty(nl, int); me.loops.foreach_get('vertex_index', lv)
    fn = np.empty(n*3); me.polygons.foreach_get('normal', fn); fn = fn.reshape(-1, 3)
    ar = np.empty(n); me.polygons.foreach_get('area', ar); lt = np.empty(n, int); me.polygons.foreach_get('loop_total', lt)
    lf = np.repeat(np.arange(n), lt)
    if sharp: return  # corner normals from sharp edges are enough
    vn = np.zeros((len(me.vertices), 3)); np.add.at(vn, lv, fn[lf]*(ar[lf]**1.0)[:, None])
    ln = np.linalg.norm(vn, axis=1, keepdims=True); vn = np.where(ln > 1e-12, vn/np.maximum(ln, 1e-12), (0, 0, 1))
    me.normals_split_custom_set_from_vertices(vn.tolist())
def uv_box(ob, grain=None, scale=None, offset=None):
    """Box projection in metres. grain: 'x','y','z' axis the texture's U (wood grain) follows."""
    me = ob.data; m = me.materials[0] if me.materials else None; s = 1/(scale or tile(m)); r = rnd(ob.name)
    o = offset if offset is not None else (r.random(), r.random())
    uv = me.uv_layers.get(UV0) or me.uv_layers.new(name=UV0); gi = 'xyz'.index(grain) if grain else None
    n = len(me.polygons); nl = len(me.loops)
    fn = np.empty(n*3); me.polygons.foreach_get('normal', fn); ax = np.abs(fn.reshape(-1, 3)).argmax(1)
    lt = np.empty(n, int); me.polygons.foreach_get('loop_total', lt); la = np.repeat(ax, lt)
    lv = np.empty(nl, int); me.loops.foreach_get('vertex_index', lv); co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[lv]
    out = np.empty((nl, 2))
    for a in range(3):
        t = [i for i in range(3) if i != a]
        if gi is not None and gi in t: t = [gi]+[i for i in t if i != gi]
        elif a != 2: t = [1 if a == 0 else 0, 2]
        k = la == a; out[k, 0] = co[k, t[0]]*s+o[0]; out[k, 1] = co[k, t[1]]*s+o[1]
    uv.data.foreach_set('uv', out.ravel())
    # light map layout: metres, every direction its own island, thin parts widened so they own a few texels
    ext = np.maximum(co.max(0)-co.min(0), 1e-6); w = np.maximum(1, MINW/ext); sg = np.repeat((fn.reshape(-1, 3)[np.arange(n), ax] > 0).astype(int), lt); lm = np.empty((nl, 2))
    for a in range(3):
        t = [i for i in range(3) if i != a]; k = la == a; lm[k, 0] = co[k, t[0]]*w[t[0]]+100*a+40*sg[k]; lm[k, 1] = co[k, t[1]]*w[t[1]]+300*a+60*sg[k]
    set_uv1(ob, lm); return ob
MINW = .022   # metres: about 4 texels in a 4096 atlas for one room
def set_uv1(ob, arr):
    me = ob.data; l = me.uv_layers.get(UV1) or me.uv_layers.new(name=UV1); l.data.foreach_set('uv', np.asarray(arr, 'f').ravel()); me.uv_layers.active = me.uv_layers[UV0]; return ob
def lm_box(ob):
    """Replace the light map layout by a plain box projection (for pillows and pebbles whose poles pinch)."""
    me = ob.data; keep = np.empty(len(me.loops)*2, 'f'); me.uv_layers[UV0].data.foreach_get('uv', keep); uv_box(ob); me.uv_layers[UV0].data.foreach_set('uv', keep); return ob
def _wide(total): return max(1.0, MINW/max(total, 1e-6))
def _strip(d, L=3.6): k = int(d/L+1e-6); return k*L, k*7.0
def place(ob, loc=None, rot=None):
    """Move into place and bake the transform into the mesh."""
    M = Matrix.Translation(Vector(loc or (0, 0, 0)))
    if rot is not None: M = M @ (rot.to_matrix().to_4x4() if hasattr(rot, 'to_matrix') else Euler([math.radians(a) for a in rot]).to_matrix().to_4x4())
    me = ob.data
    has = me.has_custom_normals; cn = np.empty(len(me.loops)*3) if has else None
    if has: me.corner_normals.foreach_get('vector', cn)
    me.transform(M)
    if has: R = np.array(M.to_3x3()); me.normals_split_custom_set((cn.reshape(-1, 3) @ R.T).tolist())
    me.update(); return ob
def rbox(name, size, loc, material='walnut', bevel=.008, segs=2, rot=None, grain=None, wobble=0):
    """Rounded box centred on loc. size = (x, y, z)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    if wobble:
        r = rnd(name)
        for v in bm.verts: v.co += Vector([(r.random()-.5)*2*wobble for _ in range(3)])
    b = min(bevel, min(size)*.45)
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=segs, profile=.5, affect='EDGES', clamp_overlap=True)
    ob = _obj(name, bm, material)
    if grain is None: grain = 'xyz'[max(range(3), key=lambda i: size[i])]
    uv_box(ob, grain); return place(ob, loc, rot)
def slab(name, outline, z0, z1, material='walnut', bevel=.006, segs=2, grain='y', holes=(), bottom=True):
    """Extrude a 2D outline [(x, y)...] (counter clockwise) between z0 and z1 with bevelled rims."""
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z0)) for x, y in outline]; f = bm.faces.new(vs); f.normal_update()
    if f.normal.z > 0: f.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); top = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
    for v in top: v.co.z = z1
    if bevel:
        rim = [e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z) < 1e-7]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=segs, profile=.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = _obj(name, bm, material); uv_box(ob, grain); return ob
def lathe(name, profile, loc=(0, 0, 0), material='brass', segs=32, rot=None, flute=0, flutes=0, caps=True, arc=None, sx=1, sy=1):
    """Spin [(radius, z)...] bottom to top around Z. flute/flutes add vertical grooves. sx, sy squash into an ellipse."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); m = mat(material); t = tile(m); full = arc is None; n = segs if full else segs+1
    L = [0]; [L.append(L[-1]+math.dist(profile[i], profile[i-1])) for i in range(1, len(profile))]
    rmax = max(p[0] for p in profile); rings = []
    for r, z in profile:
        ring = []
        for i in range(n):
            a = (2*math.pi if full else math.radians(arc))*i/segs; rr = r-(flute*(.5+.5*math.cos(a*flutes))*(r/rmax) if flutes else 0)
            ring.append(bm.verts.new((rr*math.cos(a)*sx, rr*math.sin(a)*sy, z)))
        rings.append(ring)
    k = 2*math.pi*rmax/t; C = 2*math.pi*rmax*(1 if full else arc/360)*max(sx, sy); wu, wv = _wide(C), _wide(L[-1]); lm = bm.loops.layers.uv.new(UV1); uvl = bm.loops.layers.uv[UV0]
    for j in range(len(rings)-1):
        for i in range(segs):
            i2 = (i+1) % n if full else i+1
            q = [rings[j][i], rings[j][i2], rings[j+1][i2], rings[j+1][i]]
            try: f = bm.faces.new(q)
            except ValueError: continue
            for l, (u, v) in zip(f.loops, ((i, j), (i+1, j), (i+1, j+1), (i, j+1))): l[uvl].uv = (u/segs*k, L[v]/t); l[lm].uv = (u/segs*C*wu, L[v]*wv)
    if caps and full:
        for ring, flip in ((rings[0], True), (rings[-1], False)):
            if (ring[0].co.xy.length > 1e-4):
                f = bm.faces.new(ring[::-1] if flip else ring)
                for l in f.loops: l[uvl].uv = (l.vert.co.x/t, l.vert.co.y/t); l[lm].uv = (l.vert.co.x*wu+50, l.vert.co.y*wu+50+(9 if flip else 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    if full and profile[0][0] < .001 and profile[-1][0] < .001: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = _obj(name, bm, material, sharp=38); return place(ob, loc, rot)
def cyl(name, r, h, loc, material='brass', segs=24, bevel=.003, rot=None):
    """Cylinder standing on loc (loc = centre of the bottom)."""
    b = min(bevel, r*.45, h*.45)
    return lathe(name, [(r-b, 0), (r-b*.3, b*.3), (r, b), (r, h-b), (r-b*.3, h-b*.3), (r-b, h)], loc, material, segs, rot)
def tube(name, pts, r, material='brass', segs=10, cyclic=False, smooth_path=0, caps=True, radii=None):
    """Round tube along points. smooth_path = Catmull-Rom subdivisions per span."""
    pts = [Vector(p) for p in pts]
    if smooth_path:
        q = []; n = len(pts); rng = range(n if cyclic else n-1)
        for i in rng:
            g = (lambda k: pts[k % n]) if cyclic else (lambda k: pts[max(0, min(n-1, k))]); a, b, c, d = g(i-1), g(i), g(i+1), g(i+2)
            for s in range(smooth_path):
                t = s/smooth_path; q.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
        if not cyclic: q.append(pts[-1])
        pts = q
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); t = tile(mat(material)); rings = []; n = len(pts); up = None; d = 0; ds = []
    for i, p in enumerate(pts):
        a = pts[(i-1) % n] if cyclic or i else p; b = pts[(i+1) % n] if cyclic or i < n-1 else p; tan = (b-a).normalized()
        if up is None: up = tan.orthogonal().normalized()
        up = (up-tan*up.dot(tan)).normalized(); side = tan.cross(up); rr = radii[i] if radii else r
        rings.append([bm.verts.new(p+(up*math.cos(k)+side*math.sin(k))*rr) for k in (2*math.pi*j/segs for j in range(segs))]); ds.append(d)
        if i < n-1: d += (pts[i+1]-p).length
    lm = bm.loops.layers.uv.new(UV1); uvl = bm.loops.layers.uv[UV0]; ds.append(d+(pts[0]-pts[-1]).length); R0 = 2*math.pi*(max(radii) if radii else r); wv = _wide(R0); wu = _wide(ds[-1 if cyclic else -2])
    for i in range(n if cyclic else n-1):
        A, B = rings[i], rings[(i+1) % n]; o, oy = _strip(ds[i]*wu)
        for j in range(segs):
            f = bm.faces.new((A[j], A[(j+1) % segs], B[(j+1) % segs], B[j]))
            for l, (u, v) in zip(f.loops, ((ds[i], j), (ds[i], j+1), (ds[i+1], j+1), (ds[i+1], j))): l[uvl].uv = (u/t, v/segs*2*math.pi*r/t); l[lm].uv = (u*wu-o, v/segs*R0*wv+oy)
    if caps and not cyclic:
        for e, ring in enumerate((rings[0][::-1], rings[-1])):
            f = bm.faces.new(ring)
            for q, l in enumerate(f.loops): l[lm].uv = (90+e*9+MINW*.5*math.cos(2*math.pi*q/segs), 90+MINW*.5*math.sin(2*math.pi*q/segs))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _obj(name, bm, material, sharp=60)
def quad(name, w, h, loc, material, rot=None, up='z'):
    """Flat picture plane with 0..1 UVs. Default stands upright facing -Y (toward the lift); up='y' lies flat facing +Z."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); c = [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)]
    f = bm.faces.new([bm.verts.new((x, 0, y) if up == 'z' else (x, y, 0)) for x, y in c])
    for l, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uvl].uv = uv
    ob = _obj(name, bm, material, smooth=False); set_uv1(ob, [c for x, y in ((0, 0), (1, 0), (1, 1), (0, 1)) for c in (x*max(w, MINW), y*max(h, MINW))]); return place(ob, loc, rot)
def grid(name, fn, nu, nv, material, tile_uv=None, thickness=0, sharp=None):
    """Surface from fn(u, v) -> (x, y, z), u and v in 0..1. For cushions, curtains, page curls."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); V = [[bm.verts.new(fn(i/nu, j/nv)) for i in range(nu+1)] for j in range(nv+1)]
    t = tile(mat(material)); w = tile_uv or (sum((V[0][i+1].co-V[0][i].co).length for i in range(nu))/t, sum((V[j+1][nu//2].co-V[j][nu//2].co).length for j in range(nv))/t)
    m = lambda P: [0]+list(np.cumsum([(b.co-a.co).length for a, b in zip(P, P[1:])]))
    gu = max((m(V[j]) for j in {0, nv//4, nv//2, 3*nv//4}), key=lambda q: q[-1]); gv = max((m([V[j][i] for j in range(nv+1)]) for i in {0, nu//4, nu//2, 3*nu//4}), key=lambda q: q[-1]); wu, wv = _wide(gu[-1]), _wide(gv[-1]); lm = bm.loops.layers.uv.new(UV1); uvl = bm.loops.layers.uv[UV0]
    for j in range(nv):
        for i in range(nu):
            f = bm.faces.new((V[j][i], V[j][i+1], V[j+1][i+1], V[j+1][i]))
            for l, (u, v) in zip(f.loops, ((i, j), (i+1, j), (i+1, j+1), (i, j+1))): l[uvl].uv = (u/nu*w[0], v/nv*w[1]); l[lm].uv = (gu[u]*wu, gv[v]*wv)
    if thickness:
        nf = len(bm.faces); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thickness); bm.faces.ensure_lookup_table()
        for f in bm.faces[nf:]:
            for l in f.loops: l[lm].uv.x += 70
    return _obj(name, bm, material, sharp=sharp)
def text(name, body, size, loc, material='brass', rot=(90, 0, 0), depth=.004, font=None, align='CENTER', bevel=.0006):
    """Raised letters. Default stands upright facing -Y."""
    c = bpy.data.curves.new(name, 'FONT'); c.body = body; c.size = size; c.extrude = depth/2; c.bevel_depth = bevel; c.bevel_resolution = 1; c.resolution_u = 4
    c.align_x = align; c.align_y = 'CENTER'
    if font: c.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(mat(material)); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for l in list(me.uv_layers): me.uv_layers.remove(l)
    me.update(); uv_box(ob); me.polygons.foreach_set('use_smooth', [False]*len(me.polygons)); return place(ob, loc, rot)
def screws(name, pts, r=.006, normal=(0, -1, 0), material='brass'):
    """Little domed screws with a slot, one object. pts = positions, normal = direction the heads face."""
    q = Vector((0, 0, 1)).rotation_difference(Vector(normal)); obs = []
    for i, p in enumerate(pts):
        o = lathe(f'{name}.{i}', [(r, 0), (r, r*.25), (r*.75, r*.5), (0.0002, r*.6)], (0, 0, 0), material, 12)
        place(o, p, q); obs.append(o)
    return join(obs, name)
def stitches(name, pts, material='paper', length=.007, gap=.005, r=.0009, lift=.0005, normal=None):
    """Row of thread stitches along a polyline."""
    pts = [Vector(p) for p in pts]; obs = []; d = 0; nxt = 0
    bm = bmesh.new(); bm.loops.layers.uv.new(UV0); nrm = Vector(normal) if normal else Vector((0, 0, 1))
    for a, b in zip(pts, pts[1:]):
        L = (b-a).length; t = (b-a).normalized() if L > 1e-9 else Vector((1, 0, 0))
        while nxt < d+L:
            c = a+t*(nxt-d+length/2)+nrm*lift; M = Matrix.Translation(c) @ Matrix((t, nrm.cross(t).normalized(), nrm)).transposed().to_4x4() @ Matrix.Diagonal((length, r*2.2, r*2, 1))
            bmesh.ops.create_cube(bm, size=1, matrix=M); nxt += length+gap
        d += L
    ob = _obj(name, bm, material, smooth=False); return uv_box(ob)
def cut(ob, dirs):
    """Delete faces nobody sees, so they cost no lightmap space. dirs like '-z' or '-z+x' (world axes, after placing)."""
    vs = [Vector([(1 if dirs[i] == '+' else -1) if 'xyz'[k] == dirs[i+1] else 0 for k in range(3)]) for i in range(0, len(dirs), 2)]
    me = ob.data; kill = {p.index for p in me.polygons if any(p.normal.dot(v) > .985 for v in vs)}
    if not kill: return ob
    cn = np.empty(len(me.loops)*3); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); keep = np.concatenate([np.arange(p.loop_start, p.loop_start+p.loop_total) for p in me.polygons if p.index not in kill] or [np.empty(0, int)])
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in kill], context='FACES'); bm.to_mesh(me); bm.free()
    if len(me.loops) == len(keep) and len(keep): me.normals_split_custom_set(cn[keep].tolist())
    return ob
def flat(name, rings, z, material, uv=None):
    """Flat inlay facing +Z between two outlines with the same point count (outer, inner), or one filled outline."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); t = tile(mat(material)); uv = uv or (lambda x, y: (y/t, x/t)); o = [bm.verts.new((x, y, z)) for x, y in rings[0]]
    if len(rings) == 1: bm.faces.new(o)
    else:
        i = [bm.verts.new((x, y, z)) for x, y in rings[1]]; n = len(o)
        for k in range(n): bm.faces.new((o[k], o[(k+1) % n], i[(k+1) % n], i[k]))
    for f in bm.faces:
        f.normal_update()
        if f.normal.z < 0: f.normal_flip()
        for l in f.loops: l[uvl].uv = uv(l.vert.co.x, l.vert.co.y)
    ob = _obj(name, bm, material, smooth=False); return set_uv1(ob, [c for l in ob.data.loops for c in ob.data.vertices[l.vertex_index].co.xy])
def ring_wall(name, outline, z0, z1, material):
    """Vertical band along a closed outline, facing outwards."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); t = tile(mat(material)); n = len(outline); a = [bm.verts.new((x, y, z0)) for x, y in outline]; b = [bm.verts.new((x, y, z1)) for x, y in outline]; d = 0
    for i in range(n):
        j = (i+1) % n; L = (a[j].co-a[i].co).length; f = bm.faces.new((a[i], a[j], b[j], b[i]))
        o, oy = _strip(d); lm = bm.loops.layers.uv.get(UV1) or bm.loops.layers.uv.new(UV1); uvl = bm.loops.layers.uv[UV0]; hh = _wide(z1-z0)
        for l, uv in zip(f.loops, ((d, z0), (d+L, z0), (d+L, z1), (d, z1))): l[uvl].uv = (uv[0]/t, uv[1]/t); l[lm].uv = (uv[0]-o, (uv[1]-z0)*hh+oy)
        d += L
    return _obj(name, bm, material, sharp=40)
def ledge(name, outer, inner, z0, z1, material):
    """Frame between two outlines seen from below: underside at z0 plus the inner upright face."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(UV0); t = tile(mat(material)); n = len(outer)
    o = [bm.verts.new((x, y, z0)) for x, y in outer]; i0 = [bm.verts.new((x, y, z0)) for x, y in inner]; i1 = [bm.verts.new((x, y, z1)) for x, y in inner]
    lm = bm.loops.layers.uv.new(UV1); uvl = bm.loops.layers.uv[UV0]; w = max(math.dist(a, b) for a, b in zip(outer, inner)); h = abs(z1-z0); ww, wh = _wide(w), _wide(h); d = 0
    for k in range(n):
        j = (k+1) % n; L = math.dist(outer[k], outer[j]); oo, oy = _strip(d); f = bm.faces.new((o[j], o[k], i0[k], i0[j])); g = bm.faces.new((i0[j], i0[k], i1[k], i1[j]))
        for l, q in zip(f.loops, ((d+L, 0), (d, 0), (d, w*ww), (d+L, w*ww))): l[lm].uv = (q[0]-oo, q[1]+oy)
        for l, q in zip(g.loops, ((d+L, 0), (d, 0), (d, h*wh), (d+L, h*wh))): l[lm].uv = (q[0]-oo, q[1]+oy+3)
        d += L
    for f in bm.faces:
        along = abs(f.verts[0].co.x-f.verts[1].co.x) > abs(f.verts[0].co.y-f.verts[1].co.y)
        for l in f.loops: p = l.vert.co; l[uvl].uv = ((p.x if along else p.y)/t, ((p.y if along else p.x)+p.z)/t)
    return _obj(name, bm, material, smooth=False)
def cove(name, cx, cy, w, d, z, material='emit.cove', width=.02):
    """Thin glowing rectangle (4 strips facing up) hidden on top of a ceiling panel."""
    return flat(name, [rrect(cx, cy, w, d, .02, 2), rrect(cx, cy, w-2*width, d-2*width, .01, 2)], z, material)
def rrect(cx, cy, w, h, r, n=8):
    """Rounded rectangle outline, counter clockwise, 4*(n+1) points."""
    out = []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(n+1):
            a = math.pi/2*(k+i/n); out.append((cx+sx*(w/2-r)+r*math.cos(a), cy+sy*(h/2-r)+r*math.sin(a)))
    return out
def inset(outline, d):
    """Move a smooth counter clockwise outline inwards by d."""
    n = len(outline); out = []
    for i in range(n):
        a = Vector(outline[i-1]); b = Vector(outline[(i+1) % n]); t = (b-a).normalized(); out.append((outline[i][0]-t.y*d, outline[i][1]+t.x*d))
    return out
def weld(obs, name):
    """Join coplanar inlays (made with flat) into one light map island."""
    o = join(obs, name); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=2e-5); bm.to_mesh(o.data); bm.free(); return o
def pivot(ob, p):
    """Put the object's origin at p (for doors, drawers) without moving it."""
    ob.data.transform(Matrix.Translation(-Vector(p))); ob.location = Vector(p); return ob
def join(obs, name):
    obs = [o for o in obs if o and o.type == 'MESH']
    if not obs: return None
    for o in obs:
        for l in [l for l in o.data.uv_layers if l.name not in (UV0, UV1)]: o.data.uv_layers.remove(l)
        if UV0 not in o.data.uv_layers: o.data.uv_layers.new(name=UV0)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o
def clone(ob, name, loc=(0, 0, 0), rot=None):
    o = bpy.data.objects.new(name, ob.data.copy()); bpy.context.scene.collection.objects.link(o); return place(o, loc, rot)
def displace(ob, amount=.0015, scale=9.0):
    """Tiny handmade unevenness."""
    from mathutils import noise
    for v in ob.data.vertices: v.co += noise.noise_vector(v.co*scale)*amount
    ob.data.update(); return ob

# ------------------------------------------------------------------ anchors and colliders
def empty(name, loc, facing=None, kind='camera', **extras):
    """Anchor. facing = direction it looks (Blender coords).
    kind 'camera' (cam.*, player.seat, spawn.*, hotspot.*): three.js local -Z looks along facing, like a camera.
    kind 'seat' (seat.*, light.*): three.js local +Z looks along facing, like a character."""
    o = bpy.data.objects.new(name, None); o.empty_display_size = .15; bpy.context.scene.collection.objects.link(o); o.location = loc
    if facing is not None:
        f = Vector(facing).normalized(); f = f if kind == 'camera' else -f  # Blender +Y -> three -Z, Blender -Y -> three +Z
        x = f.cross(Vector((0, 0, 1))); x = x.normalized() if x.length > 1e-6 else Vector((1, 0, 0)); o.matrix_world = Matrix.Translation(Vector(loc)) @ Matrix((x, f, x.cross(f))).transposed().to_4x4()
    for k, v in extras.items(): o[k] = v
    return o
def collider(name, centre, size, rot=None):
    """Invisible box: exported as mesh 'col.<name>' with material 'collider'."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    o = _obj('col.'+name, bm, None, smooth=False); m = bpy.data.materials.get('collider') or bpy.data.materials.new('collider'); o.data.materials.append(m)
    place(o, centre, rot); o.hide_render = True; o['collider'] = 1; return o

# ------------------------------------------------------------------ lights (tag each with 'warm', 'cool' or any other layer name)
def light(name, kind, loc, power, color='#FFC98A', layer='warm', size=.1, aim=None, spot=60, blend=.6, size_y=None, kelvin=None):
    d = bpy.data.lights.new(name, kind); d.energy = power; d.color = lin(color)[:3]
    if kind == 'AREA':
        d.size = size
        if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    elif kind == 'SUN': d.angle = size
    else: d.shadow_soft_size = size
    if kind == 'SPOT': d.spot_size = math.radians(spot); d.spot_blend = blend
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o); o.location = loc; o['layer'] = layer
    if aim is not None: o.rotation_euler = (Vector(aim)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
def set_layer(active, emit_layers=None):
    """Only lights of the layer(s) shine. Emissive objects/materials need obj['layer'] or mat['layer'] (default warm)."""
    if isinstance(active, str): active = {active}
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = o.get('layer', 'warm') not in active
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if b and ('s0' in m or b.inputs['Emission Strength'].default_value > 0):
            if 's0' not in m: m['s0'] = b.inputs['Emission Strength'].default_value
            b.inputs['Emission Strength'].default_value = m['s0'] if m.get('layer', 'warm') in active else 0

# ------------------------------------------------------------------ lightmap
def lightmap_unwrap(obs, res=4096, margin_px=4, density=None):
    """One shared UV1 atlas over all objects. Kit shapes already carry a UV1 layout in metres; foreign meshes get smart project.
    density(ob) -> texel weight (1 = normal, 2 = twice as sharp). K.weight() / ob['lm'] also work."""
    t = time.time()
    for o in obs:
        if UV1 in o.data.uv_layers: continue
        bpy.ops.object.select_all(action='DESELECT'); o.data.uv_layers.new(name=UV1); o.data.uv_layers.active = o.data.uv_layers[UV1]; o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        me = o.data; a = np.empty(len(me.loops)*2); me.uv_layers[UV1].data.foreach_get('uv', a); uv = a.reshape(-1, 2); A3 = sum(p.area for p in me.polygons); A2 = 0
        for p in me.polygons: q = uv[p.loop_start:p.loop_start+p.loop_total]; A2 += abs(np.dot(q[:, 0], np.roll(q[:, 1], -1))-np.dot(q[:, 1], np.roll(q[:, 0], -1)))/2
        me.uv_layers[UV1].data.foreach_set('uv', a*math.sqrt(A3/max(A2, 1e-9)))
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        k = (density(o) if density else 1.0)*float(o.get('lm', 1.0)); lay = o.data.uv_layers[UV1]; a = np.empty(len(lay.data)*2); lay.data.foreach_get('uv', a); at = o.data.attributes.get('lm')
        if at:
            fw = np.empty(len(o.data.polygons)); at.data.foreach_get('value', fw); lt = np.empty(len(fw), int); o.data.polygons.foreach_get('loop_total', lt); a *= np.repeat(np.repeat(np.where(fw > 0, fw, 1), lt), 2)
        lay.data.foreach_set('uv', a*k*.1); o.data.uv_layers.active = lay; o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=margin_px/res, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT'); lo, hi = 9e9, -9e9; tot = 0
    for o in obs:
        lay = o.data.uv_layers[UV1]; a = np.empty(len(lay.data)*2, 'f'); lay.data.foreach_get('uv', a); lo, hi = min(lo, a.min()), max(hi, a.max()); o.data.uv_layers.active = o.data.uv_layers[UV0]; o.data.uv_layers[UV0].active_render = True
        uv = a.reshape(-1, 2); ls = np.empty(len(o.data.polygons), int); o.data.polygons.foreach_get('loop_start', ls); x, y = uv[:, 0], uv[:, 1]; nx = np.arange(len(x))+1; e = np.append(ls[1:], len(x))-1; nx[e] = ls; tot += np.abs(np.add.reduceat(x*y[nx]-x[nx]*y, ls)).sum()/2
    print(f'[kit] unwrap {time.time()-t:.1f}s range {lo:.3f}..{hi:.3f} used {tot*100:.0f}%')
def weight(ob, k):
    """Give this object's faces lightmap weight k; survives join()."""
    a = ob.data.attributes.get('lm') or ob.data.attributes.new('lm', 'FLOAT', 'FACE'); a.data.foreach_set('value', np.full(len(ob.data.polygons), k, 'f')); return ob
def _bake_mats(on):
    """Metals bake as diffuse and normal maps are off while baking, so the light map is clean irradiance."""
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
        if not b: continue
        if on:
            m['m0'] = b.inputs['Metallic'].default_value; b.inputs['Metallic'].default_value = 0
            if b.inputs['Normal'].is_linked: m['nl'] = b.inputs['Normal'].links[0].from_node.name; nt.links.remove(b.inputs['Normal'].links[0])
        else:
            if 'm0' in m: b.inputs['Metallic'].default_value = m['m0']; del m['m0']
            if 'nl' in m: nt.links.new(nt.nodes[m['nl']].outputs[0], b.inputs['Normal']); del m['nl']
def bake_layers(obs, prefix, layers=('warm', 'cool'), res=4096, samples=96, out=None, bounces=5, quality=88):
    """Bake light only (no surface colour) for each light layer into <world>/<prefix>_<layer>.webp, denoised. Returns file names."""
    out = out or WORLD; tmp = os.path.join(ROOT, 'art', prefix.split('_')[0], 'out'); os.makedirs(tmp, exist_ok=True); s = bpy.context.scene; c = s.cycles
    c.samples = samples; c.use_adaptive_sampling = False; c.use_denoising = False; c.max_bounces = bounces; c.diffuse_bounces = bounces; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False
    s.render.bake.margin = 6; s.render.bake.margin_type = 'EXTEND'; s.render.bake.use_clear = True; _bake_mats(True); files = {}
    try:
        for layer in layers:
            t = time.time(); set_layer(layer); im = bpy.data.images.new('bake_'+layer, res, res, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
            ms = {m for o in obs for m in o.data.materials if m}
            for m in ms:
                nt = m.node_tree if m.use_nodes else None
                if not nt: m.use_nodes = True; nt = m.node_tree
                n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = im; nt.nodes.active = n
                for x in nt.nodes: x.select = x is n
            bpy.ops.object.select_all(action='DESELECT')
            for o in obs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers[UV1]
            bpy.context.view_layer.objects.active = obs[0]
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, margin=6, uv_layer=UV1)
            a = np.empty(res*res*4, 'f'); im.pixels.foreach_get(a); a = a.reshape(res, res, 4)[..., :3]
            print(f'[kit] bake {layer} {time.time()-t:.1f}s mean {a.mean():.3f} p99 {np.percentile(a[::8, ::8], 99):.2f} max {a.max():.1f}')
            a = denoise(a); f = f'{prefix}_{layer}.webp'; np.save(os.path.join(tmp, f'{layer}.npy'), a.astype('float16')); encode_webp(os.path.join(tmp, f'{layer}.npy'), os.path.join(out, f), quality); files[layer] = f
            bpy.data.images.remove(im); print(f'[kit] {f} {os.path.getsize(os.path.join(out, f))/1e6:.2f} MB')
    finally:
        _bake_mats(False); set_layer(set(layers))
        for m in bpy.data.materials:
            if m.use_nodes and m.node_tree.nodes.get('BAKE'): m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
        for o in obs: o.data.uv_layers.active = o.data.uv_layers[UV0]
    return files
def denoise(a):
    """OpenImageDenoise through the compositor. a: float (h, w, 3), bottom row first like Blender images."""
    s = bpy.context.scene; h, w = a.shape[:2]; keep = (s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, s.use_nodes, s.render.filepath, s.render.image_settings.file_format, s.camera)
    im = bpy.data.images.new('dn_in', w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), 'f')], -1).astype('f').ravel()); im.update()
    tmp = os.path.join(bpy.app.tempdir, 'dn_in.exr'); im.filepath_raw = tmp; im.file_format = 'OPEN_EXR'; im.save(); bpy.data.images.remove(im)
    im = bpy.data.images.load(tmp); im.colorspace_settings.name = 'Non-Color'
    s2 = bpy.data.scenes.new('denoise'); s2.render.resolution_x = w; s2.render.resolution_y = h; s2.render.resolution_percentage = 100; s2.use_nodes = True; s2.render.engine = 'BLENDER_WORKBENCH'
    nt = s2.node_tree; nt.nodes.clear(); i = nt.nodes.new('CompositorNodeImage'); i.image = im; d = nt.nodes.new('CompositorNodeDenoise'); d.use_hdr = True; o = nt.nodes.new('CompositorNodeComposite')
    nt.links.new(i.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], o.inputs[0]); cam = bpy.data.objects.new('dncam', bpy.data.cameras.new('dncam')); s2.collection.objects.link(cam); s2.camera = cam
    f = os.path.join(bpy.app.tempdir, 'dn_out.exr'); s2.render.image_settings.file_format = 'OPEN_EXR'; s2.render.image_settings.color_depth = '32'; s2.render.filepath = f; s2.view_settings.view_transform = 'Raw'
    bpy.ops.render.render(write_still=True, scene=s2.name); r = bpy.data.images.load(f); r.colorspace_settings.name = 'Non-Color'
    b = np.empty(w*h*4, 'f'); r.pixels.foreach_get(b); b = b.reshape(h, w, 4)[..., :3].copy()
    bpy.data.images.remove(r); bpy.data.images.remove(im); bpy.data.scenes.remove(s2); bpy.data.objects.remove(cam)
    if abs(b.mean()-a.mean()) > .25*max(a.mean(), 1e-3): print('[kit] WARNING denoise changed the mean', a.mean(), b.mean())
    return np.maximum(b, 0)
def encode_webp(npy, dst, quality=88):
    """texel = (light / RANGE) ** (1 / GAMMA). Flipped so that glTF UVs (v down) read it with flipY = false."""
    import subprocess
    code = ("import sys,numpy as np;from PIL import Image;a=np.load(sys.argv[1]).astype('f4')[::-1];"
            f"e=np.clip(a/{RANGE},0,1)**(1/{GAMMA});e=(e*255+.5).astype('u1');Image.fromarray(e).save(sys.argv[2],quality=int(sys.argv[3]),method=5)")
    env = {k: v for k, v in os.environ.items() if not k.startswith('PYTHON')}
    subprocess.check_call(['python3', '-c', code, npy, dst, str(quality)], env=env)

# ------------------------------------------------------------------ export
def by_material(ob, prefix):
    """Split a joined mesh into one object per material named '<prefix>.<material>'. Returns the objects."""
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    res = list(bpy.context.selected_objects)
    for o in res:
        used = {p.material_index for p in o.data.polygons}; m = o.data.materials[next(iter(used))] if used else None
        o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index', [0]*len(o.data.polygons)); o.name = f'{prefix}.{m.name}'; o.data.name = o.name
    return res
def export_glb(path, obs, quality=90, pack=None):
    """Selected objects to GLB: +Y up, WebP textures, custom props as extras."""
    bpy.ops.object.select_all(action='DESELECT')
    hidden = [o for o in obs if o.hide_render]
    for o in obs: o.hide_render = False; o.select_set(True)
    tmp = path+'.tmp.glb'
    bpy.ops.export_scene.gltf(filepath=tmp, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_extras=True, export_image_format='WEBP', export_image_quality=quality,
                              export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT', export_animations=False, export_lights=False, export_cameras=False, export_attributes=False)
    if pack:
        import subprocess
        print(subprocess.run(['node', pack, tmp, path], cwd=ROOT, capture_output=True, text=True, env={k: v for k, v in os.environ.items() if not k.startswith('PYTHON')}).stdout)
        os.remove(tmp)
    else: os.replace(tmp, path)
    for o in hidden: o.hide_render = True
    print(f'[kit] {os.path.basename(path)} {os.path.getsize(path)/1e6:.2f} MB')
def update_manifest(zone, entry):
    """Read-merge-write public/world/manifest.json under a file lock so lanes do not clobber each other."""
    os.makedirs(WORLD, exist_ok=True); p = os.path.join(WORLD, 'manifest.json')
    with open(os.path.join(ROOT, 'art', 'kit', '.manifest.lock'), 'w') as l:
        fcntl.flock(l, fcntl.LOCK_EX)
        try: d = json.load(open(p))
        except Exception: d = {}
        d.setdefault('zones', {}); e = d['zones'].get(zone, {}); e.update(entry); d['zones'][zone] = e
        json.dump(d, open(p+'.tmp', 'w'), indent=1); os.replace(p+'.tmp', p)
    print('[kit] manifest', zone)
def camera(name, loc, target, fov=40):
    """Render camera; fov = vertical degrees, like three.js."""
    c = bpy.data.cameras.new(name); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); o = bpy.data.objects.new('render.'+name, c); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def render(cam, path, w=1600, h=900, samples=96, exposure=0.0):
    s = bpy.context.scene; s.camera = cam; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 8; s.cycles.transmission_bounces = 8; s.cycles.sample_clamp_indirect = 8; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = path; os.makedirs(os.path.dirname(path), exist_ok=True); t = time.time(); bpy.ops.render.render(write_still=True); print(f'[kit] {path} {time.time()-t:.1f}s')
