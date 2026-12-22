"""Small modelling library for the office lane. Everything is authored in three.js axes:
x right, y up, z toward the lift. Meshes are written in world space so zones can be joined."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kitlib as K      # a frozen copy of art/kit/kit.py, so edits there never break a bake here

C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # three -> blender
CI = C.inverted()
rng = random.Random(7)

STACK = [Matrix.Identity(4)]
ZONE = ['office']
OBJS = {'office': [], 'lobby': [], 'lift': []}
TILE = {}            # material -> metres per texture repeat
MATS = {}
CULLED = [0]
PRI = [1.0]          # lightmap density multiplier


def T(x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ \
        Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(rz), 4, 'Z')
    return m @ Matrix.Scale(s, 4) if s != 1 else m


class at:
    """with at(x, y, z, ry): local coordinates"""
    def __init__(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
        self.m = T(x, y, z, ry, rx, rz, s)
    def __enter__(self):
        STACK.append(STACK[-1] @ self.m)
    def __exit__(self, *a):
        STACK.pop()


class zone:
    def __init__(self, z, pri=1.0):
        self.z, self.p = z, pri
    def __enter__(self):
        ZONE.append(self.z); PRI.append(self.p)
    def __exit__(self, *a):
        ZONE.pop(); PRI.pop()


class pri:
    def __init__(self, p): self.p = p
    def __enter__(self): PRI.append(self.p * PRI[-1])
    def __exit__(self, *a): PRI.pop()


def mat(name, color=(0.8, 0.8, 0.8), rough=0.6, metal=0.0, tile=1.0, emit=None, power=0, alpha=1.0):
    m = MATS.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*color, 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        if emit:
            b.inputs['Emission Color'].default_value = (*emit, 1)
            b.inputs['Emission Strength'].default_value = power
        if alpha < 1:
            b.inputs['Alpha'].default_value = alpha
        m.diffuse_color = (*color, 1)
        MATS[name] = m
        TILE.setdefault(name, tile)
    return m


def finish(bm, name, material, grain=None, keep_uv=False, smooth=True, moving=None, sharp=42, uv_seed=True):
    """bm is in local three coordinates."""
    me = bpy.data.meshes.new(name)
    uvl = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
    if not keep_uv:
        tile = TILE.get(material, 1.0) or 1.0
        ou, ov = (rng.random() * 7, rng.random() * 7) if uv_seed else (0, 0)
        if grain is None:
            ex = [max(v.co[i] for v in bm.verts) - min(v.co[i] for v in bm.verts) for i in range(3)]
            g = max(range(3), key=lambda i: ex[i])
        else:
            g = 'xyz'.index(grain)
        for f in bm.faces:
            n = f.normal
            d = max(range(3), key=lambda i: abs(n[i]))
            axes = [i for i in range(3) if i != d]
            if g in axes:
                va = g; ua = [i for i in axes if i != g][0]
            else:
                ua, va = axes
            for l in f.loops:
                l[uvl].uv = (l.vert.co[va] / tile + ou, l.vert.co[ua] / tile + ov)
    for f in bm.faces:
        f.smooth = smooth
    M = STACK[-1]
    if moving is None:
        bm.transform(C @ M)
        if M.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
    else:
        bm.transform(C @ moving.inverted() @ M)
    bm.to_mesh(me); bm.free()
    me.materials.append(MATS[material] if material in MATS else mat(material))
    if smooth: K.soft_normals(me, sharp)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob['zone'] = ZONE[-1]; ob['pri'] = PRI[-1]
    if moving is None:
        OBJS[ZONE[-1]].append(ob)
    return ob


def box(material, c, s, r=0.008, rot=(0, 0, 0), seg=None, grain=None, name='box', **k):
    """centre c, size s in x,y,z. r is the bevel."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    r = min(r, 0.48 * min(s))
    if seg is None:
        seg = 3 if r > 0.03 else 2 if r > 0.012 else 1
    if r > 0.0004:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    k.setdefault('sharp', None if r > 0.0004 else 30)
    with at(*c, rot[1], rot[0], rot[2]):
        return finish(bm, name, material, grain, **k)


def lathe(material, c, prof, seg=24, rot=(0, 0, 0), name='lathe', cap=True, sharp=42, **k):
    """prof: list of (radius, y) from bottom to top"""
    bm = bmesh.new()
    rings = []
    for r, y in prof:
        if r < 1e-5:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: f = (a[0], b[i], b[j])
            elif len(b) == 1: f = (a[i], b[0], a[j])
            else: f = (a[i], b[i], b[j], a[j])
            bm.faces.new(f)
    if cap:
        if len(rings[0]) > 1: bm.faces.new(rings[0])
        if len(rings[-1]) > 1: bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    # cylindrical uv
    tile = TILE.get(material, 1.0) or 1.0
    uvl = bm.loops.layers.uv.new('UVMap')
    rm = max(p[0] for p in prof)
    for f in bm.faces:
        side = abs(f.normal.y) < 0.9
        angs = []
        for l in f.loops:
            a = math.atan2(l.vert.co.z, l.vert.co.x) / (2 * math.pi)
            angs.append(a)
        for l, a in zip(f.loops, angs):
            if max(angs) - min(angs) > 0.5 and a < 0: a += 1
            if side: l[uvl].uv = (a * 2 * math.pi * rm / tile, l.vert.co.y / tile)
            else: l[uvl].uv = (l.vert.co.x / tile, l.vert.co.z / tile)
    with at(*c, rot[1], rot[0], rot[2]):
        return finish(bm, name, material, keep_uv=True, sharp=sharp, **k)


def cyl(material, c, r, h, r2=None, seg=20, bev=0.004, rot=(0, 0, 0), name='cyl', **k):
    """centre c, along local y"""
    r2 = r if r2 is None else r2
    b = min(bev, h * 0.45, min(r, r2) * 0.6)
    if b > 0.0004:
        p = [(r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2)]
    else:
        p = [(r, -h / 2), (r2, h / 2)]
    return lathe(material, c, p, seg, rot, name, **k)


def ball(material, c, r, s=(1, 1, 1), seg=16, rot=(0, 0, 0), name='ball', **k):
    n = max(6, seg // 2)
    prof = [(r * math.sin(math.pi * i / n) if 0 < i < n else 0, -r * math.cos(math.pi * i / n)) for i in range(n + 1)]
    bmx = at(*c, rot[1], rot[0], rot[2])
    with bmx:
        STACK.append(STACK[-1] @ Matrix.Diagonal((*s, 1)))
        o = lathe(material, (0, 0, 0), prof, seg, name=name, cap=False, **k)
        STACK.pop()
    return o


def tube(material, pts, r, seg=8, name='tube', cap=True, closed=False, **k):
    """sweep a circle along points (three coords); r number or list"""
    pts = [Vector(p) for p in pts]
    bm = bmesh.new()
    rings = []; n = len(pts)
    up = Vector((0, 1, 0)); prev = None
    for i, p in enumerate(pts):
        if closed: t = pts[(i + 1) % n] - pts[i - 1]
        else: t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        t.normalize()
        if prev is None:
            a = up if abs(t.dot(up)) < 0.95 else Vector((1, 0, 0))
            u = t.cross(a).normalized()
        else:
            u = (prev - t * prev.dot(t)).normalized()
        prev = u; v = t.cross(u)
        rr = r[i] if isinstance(r, (list, tuple)) else r
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * j / seg) + v * math.sin(2 * math.pi * j / seg)) * rr) for j in range(seg)])
    uvl = bm.loops.layers.uv.new('UVMap'); tile = TILE.get(material, 1) or 1
    L = 0
    rng_ = range(n if closed else n - 1)
    for i in rng_:
        a, b = rings[i], rings[(i + 1) % n]
        d = (pts[(i + 1) % n] - pts[i]).length
        for j in range(seg):
            jj = (j + 1) % seg
            f = bm.faces.new((a[j], a[jj], b[jj], b[j]))
            w = 2 * math.pi * (r if not isinstance(r, (list, tuple)) else r[0]) / tile
            for l, uv in zip(f.loops, ((j / seg * w, L), ((j + 1) / seg * w, L), ((j + 1) / seg * w, L + d / tile), (j / seg * w, L + d / tile))):
                l[uvl].uv = uv
        L += d / tile
    if cap and not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return finish(bm, name, material, keep_uv=True, sharp=60, **k)


def arc(c, r, a0, a1, n=8, plane='xy'):
    out = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        p, q = r * math.cos(a), r * math.sin(a)
        d = {'xy': (p, q, 0), 'xz': (p, 0, q), 'zy': (0, q, p)}[plane]
        out.append((c[0] + d[0], c[1] + d[1], c[2] + d[2]))
    return out


def quad(material, c, w, h, rot=(0, 0, 0), uv=(0, 0, 1, 1), name='quad', curl=0.0, n=1, **k):
    """faces local +z, uv = (u0, v0, u1, v1). curl lifts the lower edge like paper."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    rows = []
    for i in range(n + 1):
        t = i / n
        y = -h / 2 + h * t
        z = curl * (1 - t) ** 2
        rows.append([bm.verts.new((-w / 2, y, z)), bm.verts.new((w / 2, y, z))])
    for i in range(n):
        f = bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
        v0 = uv[1] + (uv[3] - uv[1]) * i / n; v1 = uv[1] + (uv[3] - uv[1]) * (i + 1) / n
        for l, p in zip(f.loops, ((uv[0], v0), (uv[2], v0), (uv[2], v1), (uv[0], v1))):
            l[uvl].uv = p
    bm.normal_update()
    with at(*c, rot[1], rot[0], rot[2]):
        return finish(bm, name, material, keep_uv=True, **k)


def poly(material, pts, depth, c=(0, 0, 0), rot=(0, 0, 0), bev=0.0, name='poly', **k):
    """extrude an xy outline along +z by depth"""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in pts]
    f = bm.faces.new(vs)
    if f.normal.z > 0 or True:
        bm.normal_update()
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co.z += depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev:
        es = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=es, offset=bev, segments=1, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    with at(*c, rot[1], rot[0], rot[2]):
        return finish(bm, name, material, **k)


FONTS = {}
def font(path):
    if path not in FONTS: FONTS[path] = bpy.data.fonts.load(path)
    return FONTS[path]


def text(material, s, c, size, depth=0.01, rot=(0, 0, 0), fnt=None, align='CENTER', bev=0.0, name='text', spacing=1.0, res=3, **k):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth / 2
    cu.align_x = align; cu.align_y = 'CENTER'; cu.resolution_u = res; cu.space_character = spacing
    if bev: cu.bevel_depth = bev; cu.bevel_resolution = 0
    if fnt: cu.font = font(fnt)
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bm = bmesh.new(); bm.from_mesh(me)
    bpy.data.objects.remove(o); bpy.data.curves.remove(cu); bpy.data.meshes.remove(me)
    for u in list(bm.loops.layers.uv): bm.loops.layers.uv.remove(u)
    bm.normal_update()
    with at(*c, rot[1], rot[0], rot[2]):
        return finish(bm, name, material, sharp=30, **k)


# ------------------------------------------------------------- nodes
def empty(name, c, look=None, **extras):
    M = STACK[-1]
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.15
    p = M @ Vector(c)
    pb = (C @ p.to_4d()).to_3d()
    q = None
    if look is not None:
        l = M @ Vector(look)
        d = (C @ l.to_4d()).to_3d() - pb
        q = d.to_track_quat('Y', 'Z')
        o['look'] = [round(v, 4) for v in l]
    if q: o.matrix_world = Matrix.Translation(pb) @ q.to_matrix().to_4x4()
    else:       # keep the local frame: +z points out of the object's face
        R3 = (C @ M @ CI).to_3x3().normalized(); o.matrix_world = Matrix.Translation(pb) @ R3.to_4x4()
    for a, b in extras.items(): o[a] = b
    bpy.context.scene.collection.objects.link(o)
    return o


COLS = []
def col(name, c, s, ry=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    with at(*c, ry):
        M = STACK[-1]
        bm.transform(C @ M)
    # keep node origin at the centre so engines can read a box per node
    pc = (C @ (M @ Vector((0, 0, 0))).to_4d()).to_3d()
    bmesh.ops.translate(bm, vec=-pc, verts=bm.verts)
    me = bpy.data.meshes.new('col.' + name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('col.' + name, me); o.location = pc
    bpy.context.scene.collection.objects.link(o)
    o.hide_render = True; o.display_type = 'WIRE'
    COLS.append(o)
    return o


class moving:
    """collect parts into one separate node with its origin at (x, y, z)"""
    ALL = []
    def __init__(self, name, x, y, z, ry=0, **extras):
        self.name = name; self.m = STACK[-1] @ T(x, y, z, ry); self.parts = []; self.extras = extras
    def __enter__(self):
        STACK.append(self.m); self.n = {z: len(l) for z, l in OBJS.items()}
        return self
    def __exit__(self, *a):
        STACK.pop()
        got = []
        for z, l in OBJS.items():
            got += l[self.n[z]:]; del l[self.n[z]:]
        W = C @ self.m @ CI
        for o in got:
            o.data.transform(W.inverted())
        o = join(got, self.name)
        o.matrix_world = W
        o['zone'] = ZONE[-1]
        for k, v in self.extras.items(): o[k] = v
        self.ob = o
        moving.ALL.append(o)


def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name; o.data.name = name
    return o


def paper(name, c, w, h, rot=(0, 0, 0), parent=None, **k):
    """flat quad with clean 0..1 uvs, its own node with origin at the centre"""
    M = STACK[-1] @ T(*c, rot[1], rot[0], rot[2])
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    vs = [bm.verts.new(p) for p in ((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0))]
    f = bm.faces.new(vs)
    for l, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uvl].uv = uv
    bm.transform(C)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    mt = k.pop('material', 'paper_' + name.split('.')[-1]); me.materials.append(MATS[mt])
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.matrix_world = C @ M @ CI
    o['size'] = [w, h]; o['zone'] = ZONE[-1]; K.weight(o, 1.3 if w > 1 else 2.6)
    if parent:
        mw = o.matrix_world.copy(); o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted(); o.matrix_world = mw
    moving.ALL.append(o)
    return o


def cull(statics, movers, reach=.035, big=.12):
    """Drop faces nobody can ever see: buried in other parts, or looking out of the set. Saves triangles and lightmap space."""
    import numpy as np, time
    from mathutils.bvhtree import BVHTree
    t0 = time.time(); vs = []; fs = []
    for o in statics + movers:
        mw = o.matrix_world; b = len(vs); vs += [mw @ v.co for v in o.data.vertices]; fs += [[b + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(vs, fs, all_triangles=False); cast = tree.ray_cast
    dirs = [Vector((0, 0, 1))] + [Vector((math.cos(a) * s, math.sin(a) * s, math.cos(math.asin(s)))) for s, k, off in ((.6, 5, .2), (.93, 7, .6)) for a in [off + 2 * math.pi * i / k for i in range(k)]]
    total = gone = 0
    for o in statics:
        me = o.data; vco = [v.co for v in me.vertices]; flag = np.zeros(len(me.polygons), bool)
        soft = {i for i, m in enumerate(me.materials) if m and any(k in m.name for k in ('knit', 'bust', 'leaf', 'glass', 'mirror'))}      # folds sit close together but are still seen
        for f in me.polygons:
            if f.material_index in soft: continue
            n = f.normal; Q = n.to_track_quat('Z', 'Y'); c = f.center; pts = [c]
            if f.area > .0025: pts += [c.lerp(vco[i], .92) for i in f.vertices]
            seen = False; lim = big if f.area > .06 else reach
            for p in pts:
                for d in dirs:
                    h = cast(p + n * .0004, Q @ d)
                    if h[0] is not None and h[3] > lim: seen = True; break
                if seen: break
            flag[f.index] = not seen
        total += len(flag); gone += int(flag.sum())
        me.polygons.foreach_set('select', flag); me.vertices.foreach_set('select', np.zeros(len(vco), bool)); me.edges.foreach_set('select', np.zeros(len(me.edges), bool))
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='OBJECT'); me.polygons.foreach_set('select', flag)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
    print(f'[office] culled {gone} of {total} faces in {time.time() - t0:.1f}s')


def grid_floor(material, x0, x1, z0, z1, size, y=0.0, seed=1, name='floor', joint=None, book=False, centre=True):
    """polished slabs: one connected surface, every slab with its own turn of the marble. joint = material for thin inlay lines, book = book-matched: slabs mirror each other about the centre line, centre = joint on that line too"""
    q = random.Random(seed); nx = max(1, round((x1 - x0) / size)); nz = max(1, round((z1 - z0) / size)); t = TILE.get(material, 1.3)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); V_ = [[bm.verts.new((x0 + (x1 - x0) * i / nx, y, z0 + (z1 - z0) * j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
    turn = {}
    for j in range(nz):
        for i in range(nx):
            f = bm.faces.new((V_[j][i], V_[j + 1][i], V_[j + 1][i + 1], V_[j][i + 1])); flip = book and i >= nx / 2; key = (j, nx - 1 - i if flip else i)
            if key not in turn: turn[key] = (q.randrange(4), q.random(), q.random())
            r, ou, ov = turn[key]; c = f.calc_center_median()
            for lo in f.loops:
                a, b = (lo.vert.co.x - c.x) * (-1 if flip else 1), lo.vert.co.z - c.z
                for _ in range(r): a, b = -b, a
                lo[uvl].uv = (a / t + ou, b / t + ov)
    bm.normal_update(); o = finish(bm, name, material, keep_uv=True, sharp=30)
    if joint:
        for i in range(1, nx):
            if not centre and i * 2 == nx: continue
            box(joint, (x0 + (x1 - x0) * i / nx, y - .0036, (z0 + z1) / 2), (.006, .01, z1 - z0), r=0)
        for j in range(1, nz): box(joint, ((x0 + x1) / 2, y - .0037, z0 + (z1 - z0) * j / nz), (x1 - x0, .01, .006), r=0)
    return o


def importance(objs, views, cols):
    """Give each part lightmap density by how close a player can get to it. objs: {zone: [parts]} before joining."""
    import numpy as np, time
    from mathutils.bvhtree import BVHTree
    t0 = time.time(); vs = []; fs = []
    for l_ in objs.values():
        for o in l_: b = len(vs); vs += [v.co.copy() for v in o.data.vertices]; fs += [[b + i for i in p.vertices] for p in o.data.polygons]
    cast = BVHTree.FromPolygons(vs, fs).ray_cast; P_ = np.array([(C @ Vector(v).to_4d()).to_3d() for v in views]); q = random.Random(4); unseen = 0; hist = []
    for l_ in objs.values():
        for o in l_:
            me = o.data
            if len(me.polygons) == 0: continue
            co = np.array([v.co for v in me.vertices]); dim = (co.max(0) - co.min(0)); big = max(dim) > 1.6
            fc = sorted(me.polygons, key=lambda p: -p.area)[:8] + [me.polygons[q.randrange(len(me.polygons))] for _ in range(6)]
            best = None
            for f in fc:
                c = f.center; n = f.normal; d = P_ - np.array(c); ds = np.linalg.norm(d, axis=1); fac = (d @ np.array(n)) > .08 * ds
                for i in np.argsort(ds)[:70]:
                    if not fac[i] or (best and ds[i] >= best): continue
                    h = cast(c + n * .001, Vector(d[i]).normalized(), ds[i])
                    if h[0] is None: best = float(ds[i]); break
            if best is None: w = .3 if not big else .45; unseen += 1
            elif big: w = 1.0
            else: w = min(1.9, max(.6, 1.9 / best))
            hist.append(w); K.weight(o, w * o['pri'])
    print(f'[office] importance: {unseen} of {len(hist)} parts never seen, mean weight {np.mean(hist):.2f}, {time.time() - t0:.1f}s')


def drop_unseen(statics, views, amin=.02):
    """Delete larger faces that no reachable view point can see (outer shells, backs, undersides)."""
    import numpy as np, time
    from mathutils.bvhtree import BVHTree
    t0 = time.time(); vs = []; fs = []; n_ = 0; area = 0; q_ = random.Random(2)
    for o in statics: b = len(vs); vs += [v.co.copy() for v in o.data.vertices]; fs += [[b + i for i in p.vertices] for p in o.data.polygons]
    cast = BVHTree.FromPolygons(vs, fs).ray_cast; P_ = np.array([(C @ Vector(v).to_4d()).to_3d() for v in views])
    for o in statics:
        me = o.data; dead = []; keep = {i for i, m in enumerate(me.materials) if m and (m.name.startswith('glass') or m.name.startswith('mirror'))}
        for f in me.polygons:
            if f.area < amin or f.material_index in keep: continue
            q = [me.vertices[i].co for i in f.vertices]; c = f.center; n = np.array(f.normal); pts = [c] + [c.lerp(v, t) for v in q for t in (.5, .94)] + [c.lerp((q[i] + q[i - 1]) / 2, .94) for i in range(len(q))]
            if f.area > 1.5: pts += [q[0].lerp(q[1], a).lerp(q[-1].lerp(q[-2], a), b) for a in (.12, .3, .5, .7, .88) for b in (.12, .3, .5, .7, .88)]
            if f.area > .25:        # walls behind slats show only through thin gaps, so try many random spots
                for _ in range(160): a, b = q_.random(), q_.random(); pts.append(q[0].lerp(q[1], a).lerp(q[-1].lerp(q[-2], a), b))
            seen = False
            for p in pts:
                d = P_ - np.array(p); ds = np.linalg.norm(d, axis=1); ok = np.nonzero((d @ n) > .01 * ds)[0]; ok = ok[np.argsort(ds[ok])]
                for i in list(ok[:40]) + list(ok[40::7]):
                    if cast(p + f.normal * .001, Vector(d[i]).normalized(), ds[i])[0] is None: seen = True; break
                if seen: break
            if not seen: dead.append(f.index); area += f.area
        if dead:
            bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in dead], context='FACES'); bm.to_mesh(me); bm.free(); n_ += len(dead)
    print(f'[office] dropped {n_} unseen faces, {area:.0f} m2, {time.time() - t0:.1f}s')


def fatten(obs, res, px=3.0):
    """Light map islands thinner than a couple of texels catch no bake samples. Stretch those across their thin side, then pack again."""
    import numpy as np, time
    t0 = time.time(); thin = tot = 0
    for o in obs:
        me = o.data; nl = len(me.loops); lay = me.uv_layers[K.UV1]; a = np.empty(nl * 2, 'f'); lay.data.foreach_get('uv', a); uv = a.reshape(-1, 2).astype('f8'); vi = np.empty(nl, 'i'); me.loops.foreach_get('vertex_index', vi); ls = np.empty(len(me.polygons), 'i'); me.polygons.foreach_get('loop_start', ls)
        q = np.round(uv * 2 ** 18).astype('i8'); key = (vi.astype('i8') << 40) | (q[:, 0] << 20) | q[:, 1]; _, node = np.unique(key, return_inverse=True); face = np.repeat(np.arange(len(ls)), np.diff(np.append(ls, nl))); lab = np.arange(len(ls))
        for _ in range(500):
            nmin = np.full(node.max() + 1, 1 << 40); np.minimum.at(nmin, node, lab[face]); new = np.minimum.reduceat(nmin[node], ls); new = new[new]
            if (new == lab).all(): break
            lab = new
        _, isl = np.unique(lab, return_inverse=True); li = isl[face]; n = isl.max() + 1; lo = np.full((n, 2), 9e9); hi = np.full((n, 2), -9e9); np.minimum.at(lo, li, uv); np.maximum.at(hi, li, uv)
        s = (hi - lo) * res; k = np.maximum(1, px / np.maximum(s, .05)); thin += int((k.max(1) > 1).sum()); tot += n; c = (lo + hi) / 2; uv = (uv - c[li]) * k[li] + c[li]; lay.data.foreach_set('uv', uv.astype('f').ravel())
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers[K.UV1]
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=2 / res, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    for o in obs: o.data.uv_layers.active = o.data.uv_layers[K.UV0]; o.data.uv_layers[K.UV0].active_render = True
    print(f'[office] {thin} of {tot} islands were thinner than {px} px, {time.time() - t0:.1f}s')
