"""What is different on each floor. Every node is floor.<n>.<thing>; the engine shows one floor's set at a time.
Two spots beside the columns hold something on every floor, so they can share colliders. Everything stays off the marble runner."""
FX = []; Q = random.Random(5); SL, SR = (-1.95, 8.9), (1.95, 8.9)
col('dressL', (SL[0], .5, SL[1]), (.8, 1, .8)); col('dressR', (SR[0], .5, SR[1]), (.8, 1, .8))


class node:
    """parts of one dressing node"""
    def __init__(self, n, name, z='office'): self.a = zone(z); self.b = moving(f'floor.{n}.{name}', 0, 0, 0)
    def __enter__(self): self.a.__enter__(); self.b.__enter__()
    def __exit__(self, *e): self.b.__exit__(*e); self.a.__exit__(*e); K.weight(self.b.ob, .62)


def painted(n, spots):
    """soft contact shadows (and the heater's glow) as flat pictures just above the floor. (material, x, z, w, d, square, turn)"""
    keep = {z: len(l) for z, l in OBJS.items()}; got = []
    for m, x, z, w, d, sq, ry in spots: quad(m, (x, .009 + .0006 * len(got), z), w, d, (-90, ry, 0), (.5 * sq, 0, .5 + .5 * sq, 1)); got.append(1)
    l = OBJS[ZONE[-1]]; obs = l[keep[ZONE[-1]]:]; del l[keep[ZONE[-1]]:]
    o = join(obs, f'floor.{n}.shadow'); o['zone'] = 'office'; o.hide_render = True; FX.append(o)


def surface(material, fn, nu, nv, flip=False, **k):
    """grid of points fn(u, v) with u, v in 0..1"""
    bm = bmesh.new(); V_ = [[bm.verts.new(fn(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu): q = (V_[j][i], V_[j + 1][i], V_[j + 1][i + 1], V_[j][i + 1]); bm.faces.new(q[::-1] if flip else q)
    bm.normal_update(); return finish(bm, 'surface', material, sharp=k.pop('sharp', 100), **k)


def tablecloth(w, d, h, drop, e=2.0, folds=11, amp=.022, m='cloth', n=66):
    """cloth over a round (e=2) or square (e=6) top, hanging in folds"""
    def ring(a, k): c, s = math.cos(a), math.sin(a); return (math.copysign(abs(c) ** (2 / e), c) * w / 2 * k, math.copysign(abs(s) ** (2 / e), s) * d / 2 * k)
    bm = bmesh.new(); mid = bm.verts.new((0, h, 0)); rows = []
    for k, t in ((.6, 0), (.97, 0), (1.0, .03), (1.0, .3), (1.0, .65), (1.0, 1)):
        row = []
        for i in range(n): a = 2 * math.pi * i / n; x, z = ring(a, k + t * (.05 + amp / w * 2 * math.sin(a * folds + .6 * math.sin(a * 3)))); row.append(bm.verts.new((x, h - drop * t, z)))
        rows.append(row)
    for i in range(n): bm.faces.new((mid, rows[0][(i + 1) % n], rows[0][i]))
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); finish(bm, 'cloth', m, sharp=70)


def bunting(n, words, cs, A, B_, sag, gap=.6, fall=None, seed=2, tilt=6):
    """letters on pennants across the lobby opening. fall = last word has come loose and hangs straight down"""
    q = random.Random(seed); hang = ''.join(words[:-1]) if fall else None; slots = []; s = 0
    for w_ in (words[:-1] if fall else words):
        for ch in w_: slots.append((s + .5, ch)); s += 1
        s += gap
    total = s - gap; A, B_ = Vector(A), Vector(B_); pitch = (B_ - A).length / (total + .7); w = min(.31, pitch * .9); h_ = w * 1.24
    pt = lambda t: A.lerp(B_, t) - Vector((0, sag * math.sin(math.pi * t), 0))
    def pennant(p, ang, ch, i):
        c = cs[i % len(cs)]
        with at(p.x, p.y, p.z, q.uniform(-9, 9), q.uniform(-4, 4), ang):
            poly(c, [(-w / 2, 0), (0, -h_), (w / 2, 0)], .006, c=(0, 0, -.003))
            text('paint_green' if c in ('felt_cream', 'yellow', 'paper') else 'paper', ch, (0, -h_ * .335, .0042), w * .66, 0, fnt=FRANK, res=2)
    with node(n, 'banner', 'lobby'):
        tube('felt_cream', [pt(i / 26) for i in range(27)], .004, 4)
        for i, (x, ch) in enumerate(slots):
            t = (x + (.35 if not fall else .2)) / (total + .7); d = pt(min(1, t + .01)) - pt(max(0, t - .01)); pennant(pt(t), math.degrees(math.atan2(d.y, d.x)) + q.uniform(-tilt, tilt) * .4, ch, i)
        for p in (A, B_): cyl('brass', (p.x, p.y, p.z), .012, .02, rot=(90, 0, 0), seg=10)
        if fall:
            tl = [Vector((B_.x + .012 * math.sin(i * .9), B_.y - .1 * i, B_.z)) for i in range(int(fall * 10) + 1)]; tube('felt_cream', tl, .004, 4)
            for i, ch in enumerate(words[-1]): pennant(tl[3] + Vector((0, -(i * pitch * 1.0), 0)), -90 + q.uniform(-10, 10), ch, i + 2)


def balloon(p, r, m, knot):
    with at(*p, Q.uniform(0, 90), 0, Q.uniform(-7, 7)):
        lathe(m, (0, 0, 0), [(0, -r * 1.22), (r * .1, -r * 1.2), (r * .07, -r * 1.1)] + [(r * math.cos(b_) * (1 if b_ > 0 else 1 - .1 * math.sin(-b_)), r * math.sin(b_) * (1.05 if b_ > 0 else 1.1)) for b_ in [math.radians(v) for v in (-78, -62, -45, -28, -10, 8, 26, 44, 61, 77)]] + [(0, r * 1.05)], 20, cap=False, sharp=180)
    a = Vector(p) - Vector((0, r * 1.2, 0)); b = Vector(knot); tube('felt_cream', [a.lerp(b, t) + Vector((.03 * math.sin(3 * t), -.06 * math.sin(math.pi * t), 0)) for t in (0, .3, .6, 1)], .0022, 3)


BY, BZ = 2.66, 11.345
# ---------------------------------------------------------------- 12: the party nobody came to
bunting(12, ['HAPPY', 'BIRTHDAY', 'KEVIN'], ['wool_red', 'wool_mustard', 'felt_green', 'felt_cream', 'wool_blue'], (-2.3, BY - .05, BZ), (2.02, BY, BZ), .2, fall=1.8)
with node(12, 'party'):
    with at(SR[0], 0, SR[1]):
        tablecloth(.84, .84, .76, .7)
        with at(0, .762, 0):
            lathe('ceramic', (0, 0, 0), [(0, 0), (.21, 0), (.215, .006), (.05, .012), (.04, .07), (.2, .08), (.205, .088), (0, .088)], 28, cap=False)
            lathe('ceramic', (0, .088, 0), [(0, 0), (.17, 0), (.175, .012), (.175, .115), (.165, .125), (0, .125)], 32, cap=False); lathe('wool_mustard', (0, .118, 0), [(.176, 0), (.18, .006), (.18, .02), (.176, .026)], 32, cap=False)
            lathe('ceramic', (0, .213, 0), [(0, 0), (.11, 0), (.114, .01), (.114, .085), (.105, .095), (0, .095)], 28, cap=False)
            for i in range(11): a = i * 2 * math.pi / 11; ball('wool_red', (math.cos(a) * .145, .222, math.sin(a) * .145), .014, seg=8)
            for i in range(6): a = i * math.pi / 3; cyl('yellow', (math.cos(a) * .07, .345, math.sin(a) * .07), .005, .075, seg=6, bev=0); ball('emit.led', (math.cos(a) * .07, .394, math.sin(a) * .07), .0085, s=(1, 1.9, 1), seg=6)
        for x, z, m_ in ((-.3, .2, 'wool_red'), (.3, .16, 'wool_mustard')): lathe(m_, (x, .762, z), [(.062, 0), (.003, .17)], 16, cap=False); ball('ceramic', (x, .934, z), .015, seg=8)
        for i in range(5): cyl('ceramic', (-.08, .767 + i * .006, .31), .075, .004, seg=18, bev=0)
def gift(x, y, z, w, h_, d, ry, m, rib):
    with at(x, y, z, ry):
        box(m, (0, h_ / 2, 0), (w, h_, d), r=.006); box(rib, (0, h_ / 2, 0), (w * .13, h_ + .006, d + .006), r=.001); box(rib, (0, h_ / 2, 0), (w + .006, h_ + .006, w * .13), r=.001)
        for s in (-1, 1): tube(rib, [(0, h_, 0), (s * w * .13, h_ + w * .17, .01), (s * w * .27, h_ + w * .12, 0), (s * w * .2, h_ + .012, -.01), (0, h_ + .004, 0)], [.006, .014, .016, .012, .006], 5)
with node(12, 'presents'):
    with at(SL[0], 0, SL[1]):
        gift(-.03, 0, -.02, .62, .4, .56, 8, 'felt_green', 'wool_mustard'); gift(-.06, .4, 0, .44, .3, .4, -14, 'wool_red', 'felt_cream'); gift(-.03, .7, .01, .28, .2, .26, 21, 'wool_mustard', 'felt_green'); gift(.27, 0, .42, .26, .2, .24, -28, 'wool_blue', 'felt_cream')
        text('paper', 'KEVIN', (-.03, .19, .272), .13, .002, rot=(0, 8, 0), fnt=FRANK, res=2)
painted(12, [('shadow', *SR, 1.35, 1.35, 0, 0), ('shadow', SL[0], SL[1] + .02, 1.1, 1.05, 1, 8), ('shadow', SL[0] + .27, SL[1] + .42, .5, .46, 1, -28)])

# ---------------------------------------------------------------- 21: the storm is coming in
bunting(21, ['GOOD', 'LUCK', 'KEVIN'], ['felt_green', 'felt_cream', 'wool_mustard'], (-2.3, BY, BZ), (2.3, BY - .04, BZ), .2, seed=4)
def bucket(x, z, m, r=.15, h_=.27, y=.02, water=True):
    lathe(m, (x, y, z), [(0, 0), (r * .74, 0), (r * .76, .01), (r, h_ - .012), (r * 1.06, h_ - .008), (r * 1.06, h_), (r * .97, h_), (r * .74, .02), (0, .018)], 24, cap=False)
    if water: cyl('ceramic_blue', (x, y + h_ * .72, z), r * .9, .004, seg=20, bev=0)
    tube('chrome', [(x + r * 1.03 * math.cos(a), y + h_ * .95 - .1 * math.sin(a) * .9, z + r * 1.05 * math.sin(a) + .02) for a in [math.pi * i / 8 for i in range(9)]], .004, 5)
with node(21, 'leak'):
    def spread(u, v):       # tarpaulin on the carpet
        x, z = 1.36 + u * 1.2, 7.75 + v * 2.35; e = min(u, 1 - u, v, 1 - v); return (x + .03 * math.sin(v * 17), .016 + .02 * (noise.noise(Vector((x * 5, z * 4, 1))) + .6) * (1 if e > .01 else .4) + (.035 * max(0, math.sin(u * 9 + v * 13)) if e < .06 else 0), z + .03 * math.sin(u * 14))
    surface('tarp', spread, 18, 30)
    c_ = (1.95, 8.85); top = 2.97
    def sagging(u, v):      # and another one nailed under the hole, full of rain
        a, b = u * 2 - 1, v * 2 - 1; k = max(0, (1 - a * a)) * max(0, (1 - b * b)); pin = abs(a * b) ** 1.5; return (c_[0] + a * .84 * (1 - .12 * (1 - abs(b))), top - .22 * (1 - pin) * (1 - k) - .86 * k ** 1.55 + .02 * math.sin(6 * math.atan2(b, a)) * k * (1 - k) * 4, c_[1] + b * .84 * (1 - .1 * (1 - abs(a))))
    surface('tarp', sagging, 18, 18, flip=True)
    for sx in (-1, 1):
        for sz in (-1, 1): cyl('brass', (c_[0] + sx * .84, 2.975, c_[1] + sz * .84), .02, .03, seg=10)
    tube('ceramic', [(c_[0], 2.11, c_[1]), (c_[0], .24, c_[1])], .0045, 5); [ball('ceramic', (c_[0], y, c_[1]), .013, s=(1, 1.6, 1), seg=8) for y in (1.8, 1.2, .75)]
    bucket(c_[0], c_[1], 'chrome', .18, .31); bucket(1.62, 9.42, 'yellow', .15, .26); bucket(2.28, 9.3, 'enamel_cream', .13, .24)
    lathe('brass', (1.66, .02, 8.35), [(0, 0), (.06, 0), (.06, .02), (.018, .035), (.016, .09), (.05, .12), (.085, .2), (.09, .26), (.082, .26), (.045, .13), (0, .12)], 22, cap=False)       # the Synergy Cup, finally useful
def stacker(y, dz, m, tw):
    with at(0, y, dz, tw):
        box(m, (0, .45, 0), (.44, .022, .42), r=.01); box(m, (0, .7, -.215), (.43, .3, .02), r=.009, rot=(-9, 0, 0))
        for sx in (-1, 1): tube('steel_dark', [(sx * .235, 0, .2), (sx * .215, .44, .17), (sx * .21, .44, -.18), (sx * .21, .62, -.2)], .0105, 6); tube('steel_dark', [(sx * .235, 0, -.24), (sx * .21, .44, -.18)], .0105, 6)
with node(21, 'chairs'):
    with at(SL[0] - .02, 0, SL[1] + .2, 14): [stacker(i * .115, i * .014, 'enamel_cream' if i % 2 else 'wool_mustard', Q.uniform(-3, 3)) for i in range(6)]
    with at(SL[0] + .02, 0, SL[1] - .36, -10): [stacker(i * .115, i * .014, 'wool_mustard' if i % 2 else 'enamel_cream', Q.uniform(-3, 3)) for i in range(3)]
painted(21, [('shadow', 1.95, 8.9, 1.7, 2.8, 1, 0), ('shadow', SL[0], SL[1] + .2, .95, .95, 1, 14), ('shadow', SL[0], SL[1] - .38, .95, .95, 1, -10)])

# ---------------------------------------------------------------- 30: snow, and the budget for Christmas
bunting(30, ['GET', 'WELL', 'SOON', 'KEVIN'], ['wool_blue', 'felt_cream', 'felt_green'], (-2.3, BY - .06, BZ), (2.3, BY, BZ), .17, seed=6)
def frond(p, d, L, W):
    d = Vector(d).normalized(); s = d.cross(Vector((0, 1, 0))).normalized(); bm = bmesh.new(); n = 7; P0 = Vector(p); at_ = lambda t: P0 + d * L * t - Vector((0, L * .34 * t * t, 0)); mid = [bm.verts.new(at_(i / n)) for i in range(n + 1)]
    for sg in (-1, 1):
        for i in range(n): w = W * (1 - i / n) ** .8 + .012; tip = bm.verts.new(at_(min(1, (i + 1.25) / n)) + s * sg * w - Vector((0, w * .3, 0))); f = (mid[i], tip, mid[i + 1]); bm.faces.new(f if sg > 0 else f[::-1])
    bm.normal_update(); [f.normal_flip() for f in bm.faces if f.normal.y < 0]; bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=.004); bm.normal_update(); finish(bm, 'frond', 'fir', sharp=80)
with node(30, 'tree'):
    with at(SL[0], 0, SL[1]):
        plant_pot((0, 0, 0), 'terracotta', .17, .27); tr = [Vector((.0, .2, 0)), Vector((.012, .55, 0)), Vector((-.01, .95, .01)), Vector((.03, 1.3, .02)), Vector((.13, 1.52, .04)), Vector((.29, 1.585, .06)), Vector((.41, 1.48, .08))]
        tube('stem_dead', tr, [.024, .021, .017, .013, .009, .006, .004], 8)
        for i in range(30):
            t = i / 29; y = .42 + t * .98; k = min(range(len(tr) - 1), key=lambda j: abs((tr[j].y + tr[j + 1].y) / 2 - y)); b = tr[k].lerp(tr[k + 1], max(0, min(1, (y - tr[k].y) / (tr[k + 1].y - tr[k].y)))); a = i * 2.4; L = (.52 - t * .38) * Q.uniform(.78, 1.05)
            if i in (4, 9, 15): L *= .35
            frond(b, (math.cos(a), .32, math.sin(a)), L, L * .32)
        tube('brass', [(.41, 1.482, .08), (.413, 1.42, .08)], .002, 4); cyl('brass', (.413, 1.412, .08), .015, .02, seg=10); ball('ceramic_red', (.413, 1.33, .08), .078, seg=20)
        for i in range(26): a = Q.random() * 6.28; r_ = .2 + Q.random() * .3; box('fir', (math.cos(a) * r_, .006, math.sin(a) * r_), (.03, .003, .004), r=0, rot=(0, Q.random() * 180, 0))
def flake(x, y, z, r, ry=0, rz=0, kind=0):
    with at(x, y, z, ry, 0, rz):
        for s in range(6):
            with at(0, 0, 0, 0, 0, s * 60):
                B = lambda pts: poly_flat([(a * r, b * r) for a, b in pts])
                B([(-.035, .0), (.035, .0), (.028, .96), (0, 1), (-.028, .96)]); B([(-.17, 0), (.17, 0), (.1, .3), (-.1, .3)])
                for sg in (-1, 1):
                    for y0, l in ((.42, .3), (.66, .2)) if kind == 0 else ((.5, .36), (.8, .13)): p = [(sg * .02, y0), (sg * l, y0 + l * .62), (sg * l * .98, y0 + l * .62 + .075), (sg * .02, y0 + .085)]; B(p if sg > 0 else p[::-1])
def poly_flat(pts):
    bm = bmesh.new(); bm.faces.new([bm.verts.new((a, b, .0)) for a, b in pts]); bm.normal_update()
    if bm.faces[:][0].normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update(); finish(bm, 'flat', 'paper', sharp=30)
with node(30, 'snowflakes'):
    for i, (x, y, r) in enumerate(((-3.95, 1.95, .3), (-3.35, 1.15, .24), (-2.55, .82, .27), (-1.55, .86, .22), (-3.9, .8, .17), (1.55, 1.95, .24), (2.35, 1.3, .32), (3.2, 2.0, .27), (3.85, 1.2, .3), (1.6, .95, .18), (3.0, .75, .2))): flake(x, y, .1, r, 0, i * 17, i % 2)
    for i, (x, y, z, r) in enumerate(((-1.75, 2.12, 7.6, .21), (1.62, 2.25, 6.6, .23), (-1.5, 2.3, 4.6, .24), (1.55, 2.05, 9.7, .17), (2.3, 2.2, 4.0, .24), (-2.25, 2.0, 9.9, .17))): flake(x, y, z, r, Q.uniform(-22, 22), i * 13, i % 2); tube('felt_cream', [(x, y + r * .9, z), (x, 2.98, z)], .0018, 3)
with node(30, 'heater'):
    with at(SR[0], 0, SR[1], -6):
        box('enamel_cream', (0, .37, -.05), (.74, .58, .13), r=.03); box('steel_dark', (0, .385, .019), (.62, .42, .012), r=.004)
        for i in range(4): cyl('emit.heater', (0, .235 + i * .1, .045), .014, .58, rot=(0, 0, 90), seg=10); [cyl('ceramic', (s * .3, .235 + i * .1, .045), .02, .03, rot=(0, 0, 90), seg=10) for s in (-1, 1)]
        for i in range(12): tube('chrome', [(-.29 + i * .0527, .165, .03), (-.29 + i * .0527, .18, .085), (-.29 + i * .0527, .59, .085), (-.29 + i * .0527, .605, .03)], .0032, 4)
        for s in (-1, 1): box('steel_dark', (s * .27, .04, -.03), (.05, .08, .34), r=.012); cyl('plastic_dark', (.18 * s, .672, -.05), .022, .024, seg=14)
        tube('plastic_dark', [(.36, .14, -.08), (.5, .012, -.12), (.62, .01, -.4), (.5, .01, -.8), (.8, .01, -1.2)], .006, 5)
        for x, r_ in ((.5, 8), (.63, -12)):        # somebody's wet boots
            with at(x, 0, .16, r_): box('rubber', (0, .035, -.05), (.1, .07, .27), r=.03); lathe('rubber', (0, .05, .03), [(.05, 0), (.052, .1), (.06, .24), (.056, .24), (.045, .06)], 14, cap=False)
painted(30, [('shadow', *SL, .85, .85, 0, 0), ('shadow', SR[0], SR[1] - .03, 1.1, .62, 1, -6), ('emit.heatglow', SR[0] + .04, SR[1] + .5, 1.9, 1.75, 0, 0), ('shadow', SR[0] + .57, SR[1] + .06, .42, .46, 1, 0)])

# ---------------------------------------------------------------- 36: three in the morning, everything packed
bunting(36, ['WHERE', 'IS', 'KEVIN'], ['felt_cream', 'paper'], (-2.3, BY - .3, BZ), (2.3, BY, BZ), .14, seed=9, tilt=26)
def dust_sheet(x0, x1, z0, z1, step=.088):
    """one sheet over desks, screens and chairs: find what is under it, then let the cloth relax onto it"""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    vs, fs = [], []
    for o in OBJS['office']:
        c = np.array([v.co[:] for v in o.data.vertices]); lo, hi = c.min(0), c.max(0)
        if hi[0] < x0 or lo[0] > x1 or -lo[1] < z0 or -hi[1] > z1 or lo[2] > 1.7 or hi[0] - lo[0] > 4: continue
        b = len(vs); vs += [Vector(v) for v in c]; fs += [[b + i for i in p.vertices] for p in o.data.polygons]
    t = BVHTree.FromPolygons(vs, fs); nx, nz = round((x1 - x0) / step), round((z1 - z0) / step); H_ = np.zeros((nz + 1, nx + 1)); X = np.linspace(x0, x1, nx + 1); Z = np.linspace(z0, z1, nz + 1)
    for j in range(nz + 1):
        for i in range(nx + 1):
            for a, b in ((0, 0), (.4, .4), (-.4, .4), (.4, -.4), (-.4, -.4)):
                h_ = t.ray_cast(Vector((X[i] + a * step, -(Z[j] + b * step), 1.75)), Vector((0, 0, -1)))[0]
                if h_ is not None and h_.z > .3: H_[j, i] = max(H_[j, i], h_.z)
    P = np.pad(H_, 1); H_ = np.max([P[1 + a:P.shape[0] - 1 + a, 1 + b:P.shape[1] - 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)], 0) + .012; H_[H_ < .1] = 0; H_[[0, -1]] = 0; H_[:, [0, -1]] = 0; y = H_.copy()
    for _ in range(500): q = (y[:-2, 1:-1] + y[2:, 1:-1] + y[1:-1, :-2] + y[1:-1, 2:]) / 4 - .0035; y[1:-1, 1:-1] = np.maximum(np.maximum(H_[1:-1, 1:-1], q), .012)
    gz, gx = np.gradient(y, step); sl = np.minimum(np.hypot(gx, gz), 2) / 2
    def pt(u, v):
        i, j = round(u * nx), round(v * nz); s = sl[j, i]; k = .035 * s if 0 < i < nx and 0 < j < nz else .05; return (X[i] + k * math.sin(Z[j] * 23 + X[i] * 5), max(.012, y[j, i]) + .01 * s * math.sin(X[i] * 31), Z[j] + k * math.sin(X[i] * 21 + Z[j] * 4))
    surface('cloth', pt, nx, nz, sharp=70)
with node(36, 'sheets'): dust_sheet(2.66, 6.08, 1.72, 5.05)
def carton(x, y, z, w, h_, d, ry, label=None, open_=False):
    with at(x, y, z, ry):
        if not open_: box('carton', (0, h_ / 2, 0), (w, h_, d), r=.006); box('felt_cream', (0, h_ / 2, 0), (.055, h_ + .003, d + .003), r=.001) if not label else box('felt_cream', (0, h_ + .0005, 0), (.055, .002, d), r=0)
        else:
            for s in (-1, 1): box('carton', (s * (w / 2 - .004), h_ / 2, 0), (.008, h_, d), r=.001); box('carton', (0, h_ / 2, s * (d / 2 - .004)), (w, h_, .008), r=.001); box('carton', (s * (w / 2 + .07), h_ + .03, 0), (.17, .006, d), r=.001, rot=(0, 0, s * 24)); box('carton', (0, h_ + .05, s * (d / 2 + .05)), (w, .006, .15), r=.001, rot=(s * -40, 0, 0))
            box('carton', (0, .02, 0), (w, .01, d), r=0)
        if label: text('plastic_dark', label, (0, h_ * .5, d / 2 + .0035), min(.15, w * .27), .001, fnt=FRANK, res=2)
with node(36, 'boxes'):
    with at(SL[0], 0, SL[1]):
        carton(-.12, 0, 0, .56, .42, .46, 5, 'KEVIN'); carton(-.1, .42, -.01, .5, .38, .42, -7, 'KEVIN?'); carton(.0, 0, .46, .4, .3, .34, 16, 'MISC'); carton(-.12, .8, 0, .42, .3, .36, 12, open_=True); carton(.24, 0, -.42, .46, .5, .4, -12)
        rubber_plant((-.14, .84, 0), .52, 9, 8, pot='terracotta', r=.09, ph=.14)
        tube('brass', [(.0, .86, .06), (.05, 1.22, .08), (.12, 1.32, .1)], .007, 6); lathe('ceramic_green', (.15, 1.27, .11), [(.075, 0), (.03, .075), (.0, .08)], 16, cap=False, rot=(0, 0, 24))
with node(36, 'ladder'):
    with at(-1.86, 0, 6.35, 24):
        for sz, w0, w1 in ((1, .25, .17), (-1, .23, .16)):
            for sx in (-1, 1): tube('yellow', [(sx * w0, 0, sz * .52), (sx * w1, 2.12, sz * .05)], .02, 6); cyl('rubber', (sx * w0, .02, sz * .52), .028, .04, seg=10)
            for i in range(7 if sz > 0 else 3): t = (i + 1) / 8 if sz > 0 else (i + 1) / 4; w = w0 + (w1 - w0) * t; box('chrome' if sz > 0 else 'yellow', (0, 2.12 * t, sz * (.52 - .47 * t)), (w * 2, .022, .075 if sz > 0 else .02), r=.003)
        box('yellow', (0, 2.14, 0), (.4, .03, .17), r=.008); cyl('chrome', (.06, 2.21, 0), .05, .11, seg=16)
    tube('plastic_dark', [(-1.9, 2.98, 6.1), (-1.88, 2.7, 6.12), (-1.8, 2.52, 6.1), (-1.72, 2.6, 6.08)], .007, 5); box('ceiling', (-2.2, 1.0, 6.98), (.6, .6, .03), r=.004, rot=(-14, 24, 0))
with node(36, 'trolley'):
    with at(SR[0], 0, SR[1], -16):
        for sx in (-1, 1):
            for sz in (-1, 1): tube('chrome', [(sx * .35, .1, sz * .21), (sx * .35, .92, sz * .21)], .012, 6); cyl('rubber', (sx * .35, .045, sz * .21), .045, .028, rot=(0, 0, 90), seg=14)
        for y in (.16, .56, .9): box('plastic_grey', (0, y, 0), (.74, .03, .46), r=.01)
        with at(-.19, 0, .02): lathe('yellow', (0, .2, 0), [(0, 0), (.13, 0), (.165, .12), (.175, .4), (.16, .62), (.185, .7), (.18, .715), (.15, .64), (0, .6)], 18, cap=False)
        bucket(.17, .0, 'ceramic_blue', .13, .25, y=.18, water=False)
        for i, m_ in enumerate(('ceramic', 'wool_red', 'ceramic_green', 'ceramic')): x = .06 + i * .083; cyl(m_, (x, .985, -.1 + .05 * (i % 2)), .03, .14, seg=12, bev=.01); box('plastic_dark', (x, 1.075, -.09 + .05 * (i % 2)), (.022, .045, .06), r=.006)
        for i in range(3): cyl('paper', (.12 + i * .11, .64, .1), .055, .11, seg=14)
        tube('walnut', [(.3, .25, .02), (.42, 1.62, -.12)], .012, 6)
        for i in range(12): a = i * .524; tube('felt_cream', [(.425, 1.63, -.125), (.425 + math.cos(a) * .07, 1.68, -.125 + math.sin(a) * .07), (.425 + math.cos(a) * .13, 1.46 + .03 * (i % 3), -.125 + math.sin(a) * .12)], .013, 4)
        tube('chrome', [(-.36, .9, -.2), (-.47, 1.0, -.2), (-.47, 1.0, .2), (-.36, .9, .2)], .012, 6)
    with at(1.62, 0, 9.98, -14):
        for s, r_ in ((1, 0), (-1, 180)):
            with at(0, 0, s * .13, r_, -12): box('yellow', (0, .29, 0), (.31, .58, .014), r=.006); dec('wet', (0, .3, .0078), w=.29)
        cyl('yellow', (0, .572, 0), .014, .3, rot=(0, 0, 90), seg=10)
painted(36, [('shadow', SL[0] - .02, SL[1] + .05, 1.25, 1.35, 1, 0), ('shadow', -1.86, 6.35, .95, 1.5, 1, 24), ('shadow', *SR, 1.15, .85, 1, -16), ('shadow', 1.62, 9.98, .55, .5, 1, -14), ('shadow', 4.37, 3.38, 3.9, 3.9, 1, 0)])

# ---------------------------------------------------------------- 40: dawn, and he is back
bunting(40, ['WELCOME', 'BACK', 'KEVIN'], ['yellow', 'ceramic_green', 'ceramic_red', 'paper', 'wool_mustard'], (-2.3, BY, BZ), (2.3, BY, BZ), .16, seed=11)
with node(40, 'plants'):
    rubber_plant((SL[0], 0, SL[1]), 1.75, 24, 21, pot='ceramic', r=.21, ph=.36); rubber_plant((-1.72, 0, 9.72), .95, 15, 22, pot='terracotta', r=.15, ph=.25); rubber_plant((2.0, 0, 6.2), 1.5, 21, 23, pot='ceramic', r=.19, ph=.33)
with node(40, 'flowers', 'lobby'):
    with at(-1.74, 1.075, 12.92):
        lathe('ceramic', (0, 0, 0), [(0, 0), (.055, 0), (.075, .05), (.08, .12), (.05, .2), (.058, .24), (.05, .24), (.04, .2), (0, .18)], 22, cap=False)
        for i in range(17):
            a = i * 2.4; r_ = .045 * math.sqrt(i); p = Vector((math.cos(a) * r_ * 1.15, .43 + .13 * (1 - r_ / .19) + .03 * (i % 3), math.sin(a) * r_ * 1.15)); tube('stem', [(math.cos(a) * .015, .2, math.sin(a) * .015), p * .6 + Vector((0, .14, 0)), p], .0035, 4)
            m_ = ('yellow', 'paper', 'terracotta', 'yellow', 'wool_mustard')[i % 5]; lathe(m_, tuple(p), [(0, -.02), (.022, -.008), (.036, .02), (.034, .05), (.018, .066), (.0, .05)], 9, cap=False, rot=(math.sin(a) * 16, 0, -math.cos(a) * 16))
            if i % 2: leaf('leaf', p * .55 + Vector((0, .13, 0)), (math.cos(a + 1), .7, math.sin(a + 1)), .2, .045, droop=.9, n=4)
with node(40, 'breakfast'):
    with at(SR[0], 0, SR[1], -8):
        for sx in (-1, 1):
            for sz in (-1, 1): cyl('rubber', (sx * .34, .05, sz * .2), .05, .03, rot=(0, 0, 90), seg=14)
        tablecloth(.86, .56, .84, .68, e=7, folds=13, amp=.018)
        tube('brass', [(-.43, .8, -.2), (-.55, .98, -.2), (-.55, .98, .2), (-.43, .8, .2)], .012, 8)
        with at(-.24, .842, -.06):      # coffee urn
            lathe('chrome', (0, 0, 0), [(0, 0), (.1, 0), (.1, .015), (.085, .03), (.105, .06), (.11, .3), (.1, .34), (.06, .375), (.015, .385), (.015, .41), (0, .415)], 24, cap=False); tube('brass', [(0, .09, .1), (0, .09, .15), (0, .06, .155)], .01, 7)
        lathe('enamel_cream', (.2, .842, -.03), [(0, 0), (.06, 0), (.05, .012), (.014, .02), (.012, .1), (.17, .115), (.175, .122), (0, .12)], 26, cap=False)
        def croissant(x, y, z, ry):
            with at(x, y, z, ry): tube('cork', [(math.cos(t) * .055, .02 + .008 * math.sin(t), math.sin(t) * .055) for t in [math.radians(200 - i * 27.5) for i in range(9)]], [.006, .014, .021, .026, .028, .026, .021, .014, .006], 7)
        for i in range(6): a = i * 1.047; croissant(.2 + math.cos(a) * .1, .965, -.03 + math.sin(a) * .1, i * 60)
        croissant(.2, .998, -.03, 20); croissant(.19, 1.0, .02, 130)
        for i, (x, z) in enumerate(((-.05, .16), (.04, .19), (-.12, .2))): mug((x, .842, z), ('ceramic', 'ceramic_green', 'yellow')[i], i * 70, .85)
        lathe('yellow', (.0, .842, -.15), [(0, 0), (.05, 0), (.055, .1), (.035, .17), (.045, .2), (0, .19)], 18, cap=False)
with node(40, 'balloons'):
    k_ = (SR[0] - .5, .98, SR[1] + .08)
    for p, r, m_ in (((1.52, 2.05, 8.75), .17, 'yellow'), ((1.86, 2.26, 8.98), .18, 'ceramic'), ((1.42, 2.42, 9.1), .16, 'ceramic_green'), ((1.78, 1.88, 9.16), .155, 'ceramic_red'), ((2.14, 2.02, 8.72), .16, 'ceramic_green'), ((2.12, 2.44, 9.2), .16, 'yellow')): balloon(p, r, m_, k_)
    k_ = (SL[0], .36, SL[1] + .2)
    for p, r, m_ in (((-2.2, 2.2, 9.05), .17, 'ceramic_red'), ((-1.74, 2.34, 9.15), .17, 'yellow'), ((-1.98, 2.52, 8.8), .16, 'ceramic')): balloon(p, r, m_, k_)
painted(40, [('shadow', *SL, 1.0, 1.0, 0, 0), ('shadow', -1.72, 9.72, .7, .7, 0, 0), ('shadow', 2.0, 6.2, .9, .9, 0, 0), ('shadow', *SR, 1.25, .95, 1, -8)])
DRESS = {n: [o for o in moving.ALL if o.name.startswith(f'floor.{n}.')] for n in (12, 21, 30, 36, 40)}
for n, l in DRESS.items(): print('[office] floor', n, {o.name.split('.')[-1]: len(o.data.vertices) for o in l}, 'verts', sum(len(o.data.vertices) for o in l), 'mats', sum(len(o.data.materials) for o in l))
