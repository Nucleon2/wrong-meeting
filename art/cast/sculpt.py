"""Clay sculpting kit: signed distance shapes -> surface nets -> Blender decimate -> smooth analytic normals.
Units are centimetres while sculpting, metres on export. Axes: +x character's left, +y up, +z forward."""
import numpy as np
F = np.float32


def V(*a):
    return np.array(a, F)


def norm(p):
    return np.sqrt((p * p).sum(-1))


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * F(0.25)


def smax(a, b, k):
    return -smin(-a, -b, k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rot(ax=0, ay=0, az=0):
    ax, ay, az = np.radians([ax, ay, az])
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (Z @ Y @ X).astype(F)


def mx(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    return Q


def ell(P, c, r, R=None):
    p = P - V(*c)
    if R is not None:
        p = p @ R
    r = V(*r)
    k0 = norm(p / r)
    k1 = norm(p / (r * r)) + 1e-9
    return k0 * (k0 - 1) / k1


def ball(P, c, r):
    return norm(P - V(*c)) - F(r)


def box(P, c, h, r=0.2, R=None):
    p = P - V(*c)
    if R is not None:
        p = p @ R
    q = np.abs(p) - (V(*h) - F(r))
    return norm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - F(r)


def rcone(P, a, b, r1, r2):
    a, b = np.asarray(a, np.float64), np.asarray(b, np.float64)
    ba = b - a
    l2 = ba @ ba
    if l2 < 1e-9:
        return ball(P, a, max(r1, r2))
    rr = r1 - r2
    a2 = l2 - rr * rr
    if a2 <= 0:
        return ball(P, a if r1 > r2 else b, max(r1, r2))
    il2 = 1 / l2
    pa = P - a.astype(F)
    y = pa @ ba.astype(F)
    z = y - F(l2)
    x = pa * F(l2) - ba.astype(F) * y[:, None]
    x2 = (x * x).sum(-1)
    y2 = y * y * F(l2)
    z2 = z * z * F(l2)
    k = F(np.sign(rr) * rr * rr) * x2
    d = (np.sqrt(x2 * F(a2 * il2)) + y * F(rr)) * F(il2) - F(r1)
    m1 = np.sign(z) * F(a2) * z2 > k
    m2 = np.sign(y) * F(a2) * y2 < k
    d = np.where(m2, np.sqrt(x2 + y2) * F(il2) - F(r1), d)
    return np.where(m1, np.sqrt(x2 + z2) * F(il2) - F(r2), d).astype(F)


def curve(pts, n=16):
    """Catmull-Rom through the points (any number of columns, extra columns can carry radii)."""
    p = np.asarray(pts, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    m = len(p) - 1
    for t in np.linspace(0, m, n):
        i = min(int(t), m - 1)
        u = t - i
        a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
        out.append(0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


def tube(P, pts, r=None, n=12, smooth=True):
    """pts rows: x y z [r]. Round tube through a smooth curve."""
    c = np.asarray(pts, float)
    if c.shape[1] == 3:
        c = np.hstack([c, np.full((len(c), 1), r)])
    if smooth:
        c = curve(c, n)
    d = None
    for i in range(len(c) - 1):
        e = rcone(P, c[i, :3], c[i + 1, :3], c[i, 3], c[i + 1, 3])
        d = e if d is None else np.minimum(d, e)
    return d


def poly(x, y, pts, soft=0):
    """Signed distance to a 2D polygon. soft>0 rounds it by Chaikin passes."""
    v = np.asarray(pts, float)
    for _ in range(soft):
        w = np.roll(v, -1, 0)
        v = np.stack([v * .8 + w * .2, v * .2 + w * .8], 1).reshape(-1, 2)
    v = v.astype(F)
    d = (x - v[0, 0]) ** 2 + (y - v[0, 1]) ** 2
    s = np.ones_like(x)
    j = len(v) - 1
    for i in range(len(v)):
        ex, ey = v[j] - v[i]
        wx, wy = x - v[i, 0], y - v[i, 1]
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1)
        bx, by = wx - ex * t, wy - ey * t
        d = np.minimum(d, bx * bx + by * by)
        c1, c2, c3 = y >= v[i, 1], y < v[j, 1], ex * wy > ey * wx
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        s = np.where(flip, -s, s)
        j = i
    return s * np.sqrt(d)


def cloth(d2, dbase, off, th, r=0.18):
    """A flat pattern (2D distance) lying on a body offset: real thickness and rounded edges."""
    a = d2 + F(r)
    b = np.abs(dbase - F(off + th / 2)) - F(th / 2 - r) if th / 2 > r else np.abs(dbase - F(off + th / 2)) - F(0.01)
    q = np.stack([a, b], -1)
    return norm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - F(r)


# ------------------------------------------------------------------ noise
_rng = np.random.default_rng(7)
_dirs = _rng.normal(size=(24, 3)).astype(F)
_dirs /= norm(_dirs)[:, None]
_ph = (_rng.random(24) * 6.28).astype(F)


def wob(P, freq, seed=0, n=6):
    """cheap smooth noise, about -1..1"""
    s = 0
    for i in range(n):
        j = (i + seed * 5) % 24
        s = s + np.sin((P @ _dirs[j]) * F(freq * (0.7 + 0.12 * i)) + _ph[j])
    return s / F(n * 0.55)


# ------------------------------------------------------------------ meshing
def evalc(f, P, chunk=400000):
    if len(P) <= chunk:
        return np.asarray(f(P), F)
    return np.concatenate([np.asarray(f(P[i:i + chunk]), F) for i in range(0, len(P), chunk)])


def grad(f, P, e=0.04):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F)
    g = np.zeros_like(P)
    for q in k:
        g += q * evalc(f, P + q * F(e))[:, None]
    return g / F(4 * e)


def surface(f, lo, hi, h):
    """Surface nets with sparse block evaluation. Returns verts, quads."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    B = 8
    nb = np.ceil((hi - lo) / (B * h)).astype(int)
    c = [lo[i] + (np.arange(nb[i]) + 0.5) * B * h for i in range(3)]
    C = np.stack(np.meshgrid(*c, indexing='ij'), -1).reshape(-1, 3).astype(F)
    d = evalc(f, C)
    keep = np.abs(d) < B * h * 1.75
    n = nb * B + 1
    vol = np.repeat(np.repeat(np.repeat(np.where(d < 0, -1e3, 1e3).astype(F).reshape(nb), B, 0), B, 1), B, 2)
    vol = np.pad(vol, ((0, 1), (0, 1), (0, 1)), mode='edge')
    ids = np.argwhere(keep.reshape(nb))
    o = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    I = (ids[:, None, :] * B + o[None]).reshape(-1, 3)
    key = np.unique(np.ravel_multi_index(I.T, n))
    I = np.stack(np.unravel_index(key, n), -1)
    P = (lo + I * h).astype(F)
    vol.reshape(-1)[key] = evalc(f, P)
    s = vol < 0
    cnt = np.zeros(n - 1, np.int8)
    off = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    for a, b, c_ in off:
        cnt += s[a:n[0] - 1 + a, b:n[1] - 1 + b, c_:n[2] - 1 + c_]
    cells = np.argwhere((cnt > 0) & (cnt < 8))
    acc = np.zeros((len(cells), 3))
    num = np.zeros(len(cells))
    edges = [(p, q) for p in off for q in off if sum(np.abs(np.subtract(p, q))) == 1 and p < q]
    for p, q in edges:
        a, b = cells + p, cells + q
        va, vb = vol[tuple(a.T)], vol[tuple(b.T)]
        m = (va < 0) != (vb < 0)
        t = np.where(m, va / np.where(m, va - vb, 1), 0)
        acc += np.where(m[:, None], a + (b - a) * t[:, None], 0)
        num += m
    verts = (lo + acc / num[:, None] * h).astype(F)
    index = -np.ones(n - 1, np.int32)
    index[tuple(cells.T)] = np.arange(len(cells))
    quads = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        sl0 = [slice(None)] * 3
        sl1 = [slice(None)] * 3
        sl0[ax], sl1[ax] = slice(0, -1), slice(1, None)
        ch = s[tuple(sl0)] != s[tuple(sl1)]
        e = np.argwhere(ch)
        e = e[(e[:, u] > 0) & (e[:, w] > 0) & (e[:, u] < n[u] - 1) & (e[:, w] < n[w] - 1)]
        ins = s[tuple(e.T)]
        du, dw = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
        q = np.stack([index[tuple(x.T)] for x in (e - du - dw, e - dw, e, e - du)], -1)
        q[~ins] = q[~ins][:, ::-1]
        quads.append(q)
    quads = np.concatenate(quads)
    quads = quads[(quads >= 0).all(1)]
    for _ in range(3):
        g = grad(f, verts, h * .35)
        dd = evalc(f, verts)
        verts = verts - np.clip(dd / np.maximum((g * g).sum(-1), .2), -h * .6, h * .6)[:, None] * g
    return verts.astype(F), quads


def decimate(verts, quads, tris, density=None):
    """Blender's collapse decimate. density: 0..1 per vertex, higher keeps more detail."""
    import bpy
    me = bpy.data.meshes.new('t')
    me.from_pydata(verts.tolist(), [], quads.tolist())
    ob = bpy.data.objects.new('t', me)
    bpy.context.scene.collection.objects.link(ob)
    have = len(quads) * 2
    if tris < have:
        m = ob.modifiers.new('d', 'DECIMATE')
        m.ratio = tris / have
        m.use_collapse_triangulate = True
        if density is not None:
            g = ob.vertex_groups.new(name='d')
            q = np.round(np.clip(density, 0.0, 1) * 10).astype(int)
            for lv in range(1, 11):
                idx = np.nonzero(q == lv)[0]
                if len(idx):
                    g.add(idx.tolist(), lv / 10, 'REPLACE')
            m.vertex_group = 'd'
            m.invert_vertex_group = True
            m.vertex_group_factor = 1.0
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    em = ev.to_mesh()
    em.calc_loop_triangles()
    v = np.zeros(len(em.vertices) * 3, F)
    em.vertices.foreach_get('co', v)
    t = np.zeros(len(em.loop_triangles) * 3, np.int32)
    em.loop_triangles.foreach_get('vertices', t)
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return v.reshape(-1, 3), t.reshape(-1, 3)


def facenormals(v, t):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    fn = np.cross(b - a, c - a)
    n = np.zeros_like(v)
    for i in range(3):
        np.add.at(n, t[:, i], fn)
    return n / (norm(n)[:, None] + 1e-12)


def sculpt(f, lo, hi, h, tris, density=None):
    v, q = surface(f, lo, hi, h)
    d = density(v) if density else None
    v, t = decimate(v, q, tris, d)
    g = grad(f, v, h * .5)
    dd = evalc(f, v)
    v = v - np.clip(dd / np.maximum((g * g).sum(-1), .2), -h * .5, h * .5)[:, None] * g
    n = grad(f, v, h * .5)
    n /= norm(n)[:, None] + 1e-9
    m = facenormals(v, t)
    bad = (n * m).sum(-1) < 0.2
    n[bad] = m[bad]
    return v.astype(F), n.astype(F), t


def lathe(rings, seg=40, axis=None):
    """rings: list of (radius, height). Revolve about +z. Returns v,t (outward normals when height decreases outward)."""
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    v = np.concatenate([np.stack([r * np.cos(a), r * np.sin(a), np.full(seg, z)], -1) for r, z in rings])
    t = []
    for i in range(len(rings) - 1):
        for j in range(seg):
            k = (j + 1) % seg
            p, q, r, s = i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j
            t += [[p, r, q], [p, s, r]]
    return v.astype(F), np.array(t, np.int32)
