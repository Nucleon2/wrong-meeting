"""Office, lobby and lift for Wrong Meeting. blender -b -P art/office/build.py -- [plain]"""
import bpy, sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from lib import *
K.reset()
import lib
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
F = lambda n: os.path.join(HERE, 'data', 'fonts', n)
CASLON = F('libre-caslon-display-latin-400-normal.ttf'); FRANK = F('libre-franklin-latin-600-normal.ttf')
if not os.path.exists(FRANK): FRANK = F('libre-franklin-latin-400-normal.ttf')
R = random.Random(12)

import materials; materials.make()
from atlas_uv import UVR   # name -> (u0, v0, u1, v1) in the decal atlas


def dec(name, c, w=None, h=None, rot=(0, 0, 0), curl=0, m='decals', **k):
    u = UVR[name]; asp = u[4]
    if w is None: w = h * asp
    if h is None: h = w / asp
    return quad(m, c, w, h, rot, u[:4], name=name, curl=curl, n=4 if curl else 1, **k)


# ================================================================ furniture
def banker_lamp(c, on=True, ry=0, name=None):
    with at(*c, ry):
        lathe('brass', (0, 0, 0), [(0, 0), (.085, 0), (.088, .006), (.084, .014), (.05, .02), (.018, .03), (.012, .045), (.012, .06)], 28)
        tube('brass', [(0, .05, 0), (0, .2, 0), (0, .27, .01), (0, .31, .03), (0, .325, .06)], .0065, 8)
        ball('brass', (0, .33, .062), .013, seg=10)
        # green glass shade: half cylinder with closed ends
        n = 12; pr = []
        bm = bmesh.new(); L = .13
        prof = [(math.cos(math.radians(a)) * .062, math.sin(math.radians(a)) * .058) for a in range(-8, 189, 14)]
        inner = [(x * .94, y * .94) for x, y in prof[::-1]]
        ring = prof + inner
        A = [bm.verts.new((-L, y, x)) for x, y in ring]; B = [bm.verts.new((L, y, x)) for x, y in ring]
        m_ = len(ring)
        for i in range(m_):
            bm.faces.new((A[i], A[(i + 1) % m_], B[(i + 1) % m_], B[i]))
        k = len(prof)
        for S in (A, B):
            for i in range(k - 1):
                bm.faces.new((S[i], S[i + 1], S[m_ - 2 - i], S[m_ - 1 - i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
        with at(0, .275, .075, 0, 12):
            finish(bm, 'shade', 'emit.shade' if on else 'glass.green')
            cyl('brass', (0, .062, 0), .008, .02)
            cyl('emit.bulb' if on else 'ceramic', (0, .018, 0), .013, .19, seg=8, rot=(0, 0, 90))
        tube('brass', [(.05, .3, .09), (.052, .2, .1)], .0012, 5)
        ball('brass', (.052, .197, .1), .005, seg=8)
        if on and name: LAMPS.append((name, STACK[-1] @ Vector((0, .27, .078)), 'desk'))


LAMPS = []


def mug(c, m='ceramic', ry=0, s=1.0, coffee=True, tag=None):
    with at(*c, ry, s=s):
        lathe(m, (0, 0, 0), [(0, 0), (.034, 0), (.039, .004), (.041, .012), (.042, .09), (.0405, .094), (.038, .09), (.037, .012), (0, .01)], 20, cap=False)
        tube(m, arc((.04, .05, 0), .026, -80, 80, 7), .0055, 6)
        if coffee: cyl('coffee', (0, .074, 0), .0375, .002, seg=16, bev=0)
        if tag: dec(tag, (0, .05, .0428), h=.045)


def pens(c):
    with at(*c, R.random() * 90):
        lathe('walnut' if R.random() < .5 else 'steel_dark', (0, 0, 0), [(0, 0), (.034, 0), (.036, .003), (.036, .09), (.033, .092), (.032, .01), (0, .008)], 14, cap=False)
        for i in range(5):
            a = R.random() * 6.28; k = .012 + R.random() * .012
            tube(R.choice(['wool_red', 'wool_green', 'yellow', 'plastic_dark', 'brass']), [(math.cos(a) * k * .5, .012, math.sin(a) * k * .5), (math.cos(a) * k * 2.1, .13 + R.random() * .03, math.sin(a) * k * 2.1)], .0042, 6)


def papers(c, n=6, w=.21, h=.297, ry=0, face='doc1', messy=6):
    with at(*c, ry):
        y = 0
        for i in range(n):
            t = .0025 + R.random() * .004
            box('paper', (R.uniform(-.006, .006), y + t / 2, R.uniform(-.006, .006)), (w, t, h), r=.0006, seg=1, rot=(0, R.uniform(-messy, messy), 0)); y += t + .0002
        dec(face, (0, y + .0009, 0), w=w * .985, h=h * .985, rot=(-90, R.uniform(-messy, messy), 0))
        return y


def binder(c, m, ry=0, h=.31, w=.06, label=None):
    with at(*c, ry):
        box(m, (0, h / 2, 0), (w, h, .27), r=.006)
        cyl('brass', (0, .07, .1355), .011, .004, rot=(90, 0, 0), seg=12, bev=.001)
        box('paper', (0, h * .66, .1352), (w * .72, .1, .002), r=.0008)
        if label: dec(label, (0, h * .66, .1366), w=w * .68, h=.095)


def monitor(c, ry=0, on=None, w=.56, h=.35, notes=()):
    """chunky cream desktop screen, faces local +z"""
    with at(*c, ry):
        box('plastic_cream', (0, .012, -.02), (.27, .024, .2), r=.012)
        box('plastic_cream', (0, .09, -.045), (.07, .15, .045), r=.014)
        with at(0, .15 + h / 2, 0, 0, -4):
            box('plastic_cream', (0, 0, 0), (w, h, .055), r=.02)
            box('plastic_cream', (0, 0, -.045), (w * .72, h * .7, .06), r=.025)
            for i in range(5): box('plastic_dark', (0, .07 - i * .022, -.0755), (w * .4, .008, .004), r=.001)
            box('plastic_dark', (0, .012, .0262), (w - .05, h - .075, .006), r=.003)
            if on:
                u = UVR[on]; quad('emit.screens', (0, .012, .0296), w - .062, h - .088, uv=u[:4], name='screen')
            else:
                quad('screen_off', (0, .012, .0296), w - .062, h - .088)
            cyl('brass', (w * .42, -h * .43, .028), .006, .004, rot=(90, 0, 0), seg=10, bev=.001)
            dec('logo_small', (0, -h * .432, .0281), h=.012)
            for (n, x, y, r) in notes:
                dec(n, (x, y, .031), w=.075, h=.075, rot=(0, 0, r), curl=.012)


def keycap(m, x, y, z, w, d):
    bm = bmesh.new(); t = .0035; h_ = .009
    lo = [bm.verts.new(p) for p in ((x - w / 2, y, z + d / 2), (x + w / 2, y, z + d / 2), (x + w / 2, y, z - d / 2), (x - w / 2, y, z - d / 2))]
    hi = [bm.verts.new(p) for p in ((x - w / 2 + t, y + h_, z + d / 2 - t), (x + w / 2 - t, y + h_, z + d / 2 - t), (x + w / 2 - t, y + h_, z - d / 2 + t * .6), (x - w / 2 + t, y + h_, z - d / 2 + t * .6))]
    bm.faces.new(hi)
    for i in range(4): bm.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
    bm.normal_update(); finish(bm, 'key', m, sharp=89)


def keyboard(c, ry=0):
    with at(*c, ry):
        with at(0, 0, 0, 0, 4):
            box('plastic_cream', (0, .012, 0), (.43, .022, .15), r=.008)
            for r in range(5):
                x = -.195
                n = [14, 14, 13, 12, 7][r]; tot = .39
                wd = [1] * n
                if r == 4: wd = [1.4, 1.2, 1.2, 6, 1.2, 1.2, 1.4]
                k = tot / sum(wd)
                for i, q in enumerate(wd):
                    ww = q * k
                    if q > 3 or (i in (0, n - 1)): m_ = 'plastic_grey'
                    else: m_ = 'keys'
                    keycap(m_, x + ww / 2, .0225, -.055 + r * .0265, ww - .0035, .0228); x += ww


def mouse(c, ry=0):
    with at(*c, ry):
        ball('plastic_cream', (0, .012, 0), .03, s=(1, .62, 1.6), seg=14)


def drawers(c, ry=0, open_=0):
    with at(*c, ry):
        box('steel_green', (0, .29, 0), (.4, .54, .55), r=.008)
        ys = [.46, .3, .12]; hs = [.14, .14, .2]
        for i, (y, h) in enumerate(zip(ys, hs)):
            z = .278 + (open_ if i == 0 else 0)
            box('steel_green', (0, y, z), (.375, h, .02), r=.006)
            if i == 0 and open_:
                box('steel_green', (0, y - .02, z - open_ / 2), (.35, .09, open_), r=.004)
            box('brass', (0, y + h * .22, z + .014), (.11, .012, .012), r=.004)
            box('brass', (0, y - h * .1, z + .011), (.06, .024, .003), r=.001)
        for x in (-.16, .16):
            for zz in (-.22, .22): cyl('steel_dark', (x, .012, zz), .02, .024, seg=10)


def desk(x, z, ry, draw=1, open_=0):
    """user sits on local +z side, looking toward -z"""
    STACK.append(STACK[-1] @ T(x, 0, z, ry))
    box('walnut', (0, .735, 0), (1.5, .036, .75), r=.012, grain='x')
    box('brass', (0, .7135, 0), (1.44, .008, .69), r=.002)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl('walnut_dark', (sx * .69, .36, sz * .32), .017, .7, r2=.026, seg=12)
            cyl('brass', (sx * .69, .03, sz * .32), .019, .06, r2=.02, seg=12)
    box('walnut_dark', (0, .56, -.3), (1.32, .26, .018), r=.004, grain='x')
    if draw: drawers((draw * .48, 0, -.03), 0, open_)


def end(): STACK.pop()


def chair(x, z, ry, m='leather_green', tall=0):
    """occupant faces local -z"""
    with at(x, 0, z, ry):
        for i in range(5):
            a = i * 72 + 18; 
            with at(0, 0, 0, a):
                box('steel_dark', (0, .085, .15), (.042, .026, .27), r=.01, rot=(6, 0, 0))
                cyl('plastic_dark', (0, .032, .275), .032, .03, seg=14, rot=(0, 0, 90), bev=.006)
                box('steel_dark', (0, .06, .275), (.045, .02, .03), r=.006)
        cyl('steel_dark', (0, .1, 0), .04, .05); cyl('chrome', (0, .25, 0), .02, .28, seg=14); cyl('steel_dark', (0, .39, 0), .07, .04)
        box(m, (0, .455, 0), (.5, .095, .49), r=.042)
        box('walnut_dark', (0, .405, 0), (.46, .02, .45), r=.008)
        tube(m, [(-.235, .474, .22), (-.235, .474, -.22), ], .006, 6); tube(m, [(.235, .474, .22), (.235, .474, -.22)], .006, 6)
        with at(0, .5, .235, 0, 9):
            box(m, (0, .27 + tall / 2, .02), (.46, .42 + tall, .07), r=.034)
            box('walnut', (0, .27 + tall / 2, .06), (.44, .4 + tall, .022), r=.01, grain='y')
            for yy in (.16, .27, .38 + tall):
                for xx in (-.11, .11): cyl(m, (xx, yy, -.0155), .008, .004, rot=(90, 0, 0), seg=8, bev=.0015)
            box('steel_dark', (0, .0, .05), (.06, .26, .014), r=.005)
        for sx in (-1, 1):
            tube('steel_dark', [(sx * .22, .41, .05), (sx * .285, .42, .05), (sx * .29, .5, .05), (sx * .29, .63, .04)], .011, 8)
            box('walnut', (sx * .29, .645, .0), (.045, .026, .25), r=.011, grain='z')


def cardigan():
    import numpy as np
    d = np.load(os.path.join(HERE, 'data', 'cardigan.npz')); co = d['co'].astype(float); bm = bmesh.new(); vs = [bm.verts.new(p) for p in co]
    for f in d['fa']: bm.faces.new([vs[i] for i in f])
    bm.verts.ensure_lookup_table()
    for _ in range(6):      # iron out the pattern's stair steps along hems
        new = {}
        for v in bm.verts:
            if v.is_boundary:
                nb = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                if len(nb) == 2: new[v] = v.co * .5 + (nb[0] + nb[1]) * .25
        for v, c in new.items(): v.co = c
    uvl = bm.loops.layers.uv.new('UVMap'); t = TILE['wool_knit']
    bm.normal_update(); nx = {}
    for f in bm.faces:
        side = abs(f.normal.x) > .75
        for l in f.loops: c = l.vert.co; l[uvl].uv = ((c.z if side else c.x) / t, (c.y + (0 if f.normal.z > 0 else .3)) / t)
    for v in bm.verts: v.co += v.normal * .003
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=.011)
    bm.normal_update(); finish(bm, 'cardigan', 'wool_knit', keep_uv=True, sharp=75)


def side_chair(x, z, ry, m='wool_red'):
    with at(x, 0, z, ry):
        for sx in (-1, 1):
            tube('walnut', [(sx * .2, 0, -.2), (sx * .185, .44, -.17)], [.013, .018], 8)
            tube('walnut', [(sx * .2, 0, .23), (sx * .185, .44, .18), (sx * .18, .82, .24)], [.013, .018, .012], 8)
        box(m, (0, .455, 0), (.42, .05, .42), r=.024)
        box('walnut', (0, .74, .235), (.4, .16, .022), r=.01, rot=(9, 0, 0), grain='x')


def divider(x, z, w, h=.42, y=.76, m='felt_green'):
    box(m, (x, y + h / 2, z), (w, h, .03), r=.01)
    box('walnut', (x, y + h + .006, z), (w + .01, .014, .042), r=.005, grain='x')
    for sx in (-1, 1): box('brass', (x + sx * (w / 2 - .12), y + .01, z), (.05, .05, .05), r=.004)


def plant_pot(c, m, r=.17, h=.3):
    lathe(m, c, [(0, 0), (r * .72, 0), (r * .76, .01), (r, h * .92), (r * 1.04, h * .94), (r * 1.04, h), (r * .95, h), (r * .92, h * .86), (0, h * .86)], 28, cap=False)
    cyl('soil', (c[0], c[1] + h * .87, c[2]), r * .92, .02, seg=20)


def leaf(material, base, d, L, W, droop=.5, fold=.25, n=7, roll=0, split=False):
    """a card leaf growing from base along direction d (three coords)"""
    d = Vector(d).normalized(); up = Vector((0, 1, 0))
    side = d.cross(up); side = side.normalized() if side.length > .05 else Vector((1, 0, 0))
    side = Matrix.Rotation(roll, 3, d) @ side
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); p = Vector(base); prev = None; dirv = d.copy()
    rows = []
    for i in range(n + 1):
        t = i / n
        w = W * (math.sin(math.pi * min(1, (t * .93 + .05)) ** .8)) * .5
        nrm = side.cross(dirv).normalized()
        rows.append([bm.verts.new(p - side * w + nrm * w * fold), bm.verts.new(p), bm.verts.new(p + side * w + nrm * w * fold)])
        ax = side
        dirv = Matrix.Rotation(-droop / n * (1 + t), 3, ax) @ dirv
        p = p + dirv * (L / n)
    for a, b in zip(rows, rows[1:]):
        for i in range(2):
            f = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
            for l in f.loops: l[uvl].uv = (l.vert.co.x * 3, l.vert.co.y * 3)
    # thickness
    r = bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=.0025)
    bm.normal_update()
    return finish(bm, 'leaf', material, keep_uv=True, sharp=80)


def rubber_plant(c, H=1.7, n=22, seed=1, m='leaf', pot='ceramic_green', r=.2, ph=.34):
    q = random.Random(seed)
    with at(*c, q.random() * 360):
        plant_pot((0, 0, 0), pot, r, ph)
        for s in range(3):
            a = s * 2.1; k = .05
            pts = [(math.cos(a) * k * (1 + 2.2 * t), ph * .85 + (H - ph) * t * (1 - s * .16), math.sin(a) * k * (1 + 2.2 * t + math.sin(t * 5 + s) * .5)) for t in [0, .2, .4, .6, .8, 1]]
            tube('stem', pts, [.012, .011, .01, .009, .007, .004], 7)
            for i in range(n // 3):
                t = .25 + .75 * (i + q.random() * .5) / (n / 3); t = min(t, .99)
                j = min(4, int(t * 5)); f = t * 5 - j
                b = Vector(pts[j]).lerp(Vector(pts[j + 1]), f); an = i * 2.4 + s + q.random()
                d = (math.cos(an), .55 + t * .5, math.sin(an)); L = .2 + .12 * q.random()
                e = b + Vector(d).normalized() * .06
                tube('stem', [b, e], .004, 5)
                leaf(m, e, d, L, L * .5, droop=.9 + q.random() * .5, roll=q.uniform(-.4, .4))


def dead_plant(c, seed=3):
    q = random.Random(seed)
    with at(*c):
        plant_pot((0, 0, 0), 'terracotta', .13, .24)
        for i in range(7):
            a = i * .9 + q.random() * .4; h = .28 + q.random() * .25; k = .16 + q.random() * .16
            pts = [(math.cos(a) * .03, .2, math.sin(a) * .03)]
            for t in (.3, .6, .85, 1.0, 1.15, 1.3):
                y = .2 + h * math.sin(min(t, 1.3) * 1.75); rr = .03 + k * t ** 1.4
                pts.append((math.cos(a) * rr, max(y, .1), math.sin(a) * rr))
            tube('stem_dead', pts, [.005, .005, .004, .004, .003, .0025, .002], 5)
            leaf('leaf_dead', pts[-1], (math.cos(a) * .3, -1, math.sin(a) * .3), .12, .045, droop=1.6, fold=.9, roll=q.random() * 3)
            leaf('leaf_dead', pts[3], (math.cos(a + .8), -.5, math.sin(a + .8)), .1, .04, droop=1.8, fold=.8, roll=q.random() * 3)
        for i in range(6):
            a = q.random() * 6.28; rr = .17 + q.random() * .16
            leaf('leaf_dead', (math.cos(a) * rr, .012, math.sin(a) * rr), (math.cos(a * 3), .12, math.sin(a * 3)), .09, .04, droop=.5, fold=.7)


exec(open(os.path.join(HERE, 'rooms.py')).read())
exec(open(os.path.join(HERE, 'dressing.py')).read())
exec(open(os.path.join(HERE, 'finish.py')).read())
