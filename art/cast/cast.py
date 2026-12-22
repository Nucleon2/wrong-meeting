"""The four executives. blender -b -P art/cast/cast.py -- marjorie dale anika colin [--fast]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from sculpt import *
from puppet import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
os.makedirs(OUT, exist_ok=True)
XUV = lambda v: np.stack([v[:, 0] / 100, 0 * v[:, 0]], -1).astype(F)


# ------------------------------------------------------------------ shared tailoring
def trunk(sh, sy, chest, waist, hip, zc=0, belly=None, slope=2.0):
    def f(P):
        q = mx(P)
        d = ell(P, (0, sy - 12, zc), (chest[0], 16, chest[1]))
        d = smin(d, rcone(q, (0, sy + .5, zc - 1.5), (sh - 4, sy - slope, zc - 1), 5.6, 5.0), 5)
        d = smin(d, ell(P, (0, 13, 0), (waist[0], 17, waist[1])), 7)
        d = smin(d, ell(P, (0, 0, 1), (hip[0], 10, hip[1])), 6)
        if belly:
            d = smin(d, ell(P, belly[0], belly[1]), 5)
        return d
    return f


def shapes(W, rest=None, k=1.0, cheek=(4.6, -3.6, 6.0), cr=(2.4, 1.9, 2.4), extra=None):
    ck = lambda a: ((cheek, cr, (.22 * a, .5 * a, .42 * a)),)
    chin = lambda a: (((0, 0, 0), (1, 1, 1), (0, 0, 0)),)
    d = dict(
        rest=dict(W=W, c=-.05),
        smile=dict(W=W * 1.30, c=.75 * k, m=-.22 * k, brush=ck(1)),
        grin=dict(W=W * 1.50, c=.95 * k, m=-.1, u=.35 * k, l=.85 * k, pw=3.0, jaw=2, brush=ck(1.4)),
        frown=dict(W=W * .98, c=-.75 * k, m=.3 * k, pr=.1),
        smirk=dict(W=W * 1.12, cL=.95 * k, cR=-.1, x=.35 * k, brush=()),
        open=dict(W=W * .98, u=.45 * k, l=1.9 * k, jaw=10, pw=2.4),
        small=dict(W=W * .62, u=.22 * k, l=.35 * k, pr=.35, jaw=1),
        wide=dict(W=W * 1.22, c=.25 * k, u=.35 * k, l=.7 * k, jaw=3, pw=3.2),
        round=dict(W=W * .55, u=.75 * k, l=1.05 * k, pr=.75, jaw=6),
        press=dict(W=W * .93, u=-.16, l=-.16, pr=-.25),
    )
    if rest:
        d['rest'].update(rest)
    for a, b in (extra or {}).items():
        d.setdefault(a, {}).update(b)
    return d


def legs(p, mat, col, w=9, r=8.2, shoe='#1a1512', knee=43):
    def f(P):
        q = mx(P)
        d = rcone(q, (w - 1, -1, 0), (w + 1.5, .5, knee), r + .8, r - 1.4)
        d = smin(d, rcone(q, (w + 1.5, .5, knee), (w + 1, -40, knee + 2), r - 1.6, r - 2.4), 1.5)
        d = smin(d, ell(P, (0, 0, -2), (w + r - 1, 8.5, 11)), 3)
        return d - .25 * wob(P, .5, 1)
    p.add(mat, f, (-22, -43, -15), (22, 12, knee + 10), .7, 2600, col, lambda v: {'hips': np.ones(len(v), F)})

    def g(P):
        q = mx(P)
        d = smin(ell(q, (w + 1, -44, knee + 3), (3.6, 4, 5)), ell(q, (w + 1.6, -46, knee + 11), (4.1, 2.8, 8)), 2.5)
        return smax(d, -47.5 - P[:, 1], .5)
    p.add('leather', g, (-18, -49, knee - 4), (18, -39, knee + 21), .5, 900, shoe, 'hips')


def noisy(h, amt=.05, f=.8, seed=0):
    c = hx(h)
    return lambda P, N: np.clip(c * (1 + amt * wob(P, f, seed)[:, None]), 0, 1)


def jacket(p, body, off, vneck, neck, nr, col, sh, sy, hem=-6, mat='wool', xoff=0, tris=9000, pad=None, pockets=True, extra=None, folds=1.0, h=.32):
    na, nb = np.asarray(neck[0], float), np.asarray(neck[1], float)

    def f(P):
        d = body(P)
        if pad:
            d = smin(d, ell(mx(P), pad[0], pad[1]), 2.5)
        d = d - F(off)
        # pulls from the button, and drag lines from the armpit
        ax = np.abs(P[:, 0])
        w = wob(P, .17, 4)
        k = np.exp(-((P[:, 1] - 20) / 7) ** 2) * step(0, 5, P[:, 2]) * step(1.5, 5, ax)
        d = d + F(.38 * folds) * k * crease((P[:, 1] - 20) * .42 + w * 1.4) - F(.08 * folds) * k
        k = np.exp(-((P[:, 1] - sy + 13) / 6) ** 2) * step(sh * .5, sh * .9, ax)
        d = d + F(.42 * folds) * k * crease(P[:, 1] * .5 - ax * .5 + w * 1.6)
        v = poly(P[:, 0] - xoff, P[:, 1], vneck)
        d = smax(d, -np.maximum(v, 1 - P[:, 2]), .5)
        d = smax(d, -rcone(P, na, nb, nr[0], nr[1]), .5)
        # front edge under the button
        yb = min(y for _, y in vneck)
        e = np.maximum(np.abs(P[:, 0] - xoff - .9) - F(.10), P[:, 1] - F(yb))
        near = np.maximum(e, 2 - P[:, 2])
        d = smax(d, -np.maximum(near, -(d + .45)), .15)
        d = smax(d, F(hem) - P[:, 1], .5)
        return d if extra is None else extra(P, d)
    return p.add(mat, f, (-sh - 9, hem - 1, -19), (sh + 9, sy + 11, 24), h, tris, col, torsoskin, uv=XUV), f


def pattern(p, mat, pts, body, off, th, paint, skin, h=.22, tris=900, sym=True, soft=1, back=False, r=.18, xoff=0, bump=None):
    """cut a flat pattern piece and lay it on the body"""
    a = np.asarray(pts, float)
    x1, y0, y1 = np.abs(a[:, 0]).max() + 1, a[:, 1].min() - 1, a[:, 1].max() + 1
    x0 = a[:, 0].min() - 1

    def f(P):
        q = mx(P) if sym else P
        d = cloth(poly(q[:, 0] - xoff, P[:, 1], a, soft), body(P), off, th, r)
        if bump is not None:
            d = bump(P, d)
        return np.maximum(d, (P[:, 2] - 2) if back else (-2 - P[:, 2]))
    return p.add(mat, f, (-x1 if sym else x0 + xoff, y0, -20 if back else -4), (x1 + xoff, y1, 4 if back else 26), h, tris, paint, skin, uv=XUV)


def tie(p, body, top, bottom, off, w, paint, tris=1500, mat='silk', knot=1.2):
    ty, by = top, bottom
    pts = [(-w * .42, ty), (w * .42, ty), (w, by + 5), (0, by), (-w, by + 5)]

    def f(P):
        d = cloth(poly(P[:, 0], P[:, 1], pts), body(P), off, .7, .25)
        d = d + F(.16) * np.exp(-(P[:, 0] / .7) ** 2) * step(ty - 9, ty - 2, P[:, 1])
        return np.maximum(d, -P[:, 2]) * .85
    p.add(mat, f, (-w - 1, by - 1, 0), (w + 1, ty + 1, 26), .2, tris, paint, torsoskin)
    c, n = surfpoint(body, 0, ty + knot)
    c = c + n * (off + .5)

    def g(P):
        q = P - c
        d = box(q, (0, 0, 0), (w * .62, 1.7, 1.0), .7)
        d = smax(d, np.abs(q[:, 0]) - F(w * .5) - q[:, 1] * .28, .4)
        d = d + .12 * np.exp(-((q[:, 0] + q[:, 1] * .3) / .3) ** 2) * step(-.2, -1.4, q[:, 1])
        return d
    p.add(mat, g, c - V(w + 1, 3, 2.5), c + V(w + 1, 3, 2.5), .16, 600, paint, 'chest')


# ------------------------------------------------------------------ Marjorie Voss, chair
def marjorie():
    p = Puppet('marjorie')
    S, E, W = (16.8, 45.0, -1), (21.0, 20, 7), (17.0, 25, 32)
    eye = (3.5, 0, 6.0)
    rig(p, (0, 53, -2), (0, 81, 2.5), S, E, W, eye, hs=.92, browy=3.2)
    H = p.H
    skin = hx('#dfae93')

    def base(q):
        a = mx(q)
        d = ell(q, (0, 5, -1.6), (8.0, 9.5, 9.8))
        d = smin(d, ell(q, (0, -2.2, 1.0), (6.7, 9.6, 8.0)), 2)
        d = smin(d, ell(q, (0, -9.7, 4.6), (2.7, 2.6, 2.7)), 3.6)
        d = smin(d, tube(a, [(1.6, -1.95, 7.5, .4), (3.5, -2.45, 7.8, .55), (5.2, -1.95, 6.4, .3)]), 1.3)
        d = smin(d, ell(a, (4.7, -2.9, 4.9), (2.3, 1.5, 2.5)), 2.2)
        d = smax(d, -ell(a, (7.4, -7.2, 5.0), (1.9, 3.2, 2.6)), 3.0)
        d = smin(d, tube(a, [(0, 2.7, 7.2, .9), (3.2, 3.1, 6.9, 1.1), (6.0, 2.0, 4.6, .8)]), 1.8)
        d = smax(d, -ell(a, (3.5, -.2, 9.0), (2.9, 2.0, 1.7)), 1.2)
        return smin(d, rcone(q, (0, -6, -2.0), (0, -31, -4.6), 3.5, 4.0), 2.8)

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 2.6, 7.4, .75), (0, .2, 8.9, .80), (0, -2.0, 10.3, .92), (0, -4.0, 11.2, 1.05)], n=10)
        d = smin(d, ell(q, (0, -4.3, 11.0), (1.05, .95, 1.25)), .5)
        d = smin(d, ell(a, (1.25, -4.5, 9.4), (.75, .8, 1.25)), .6)
        d = smax(d, -ell(a, (.62, -5.35, 10.1), (.34, .5, .75), rot(20, 0, 0)), .25)
        return d
    M = dict(y=-7.3, W=2.25, ru=.46, rl=.58, gap=.9, out=.72, Ru=1.9, Rl=3.0, chin=-12)

    def paint(q, N):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#c9826c'), .55 * blob(a, (5.2, -3.4, 5.5), (2.4, 1.8, 3)))
        c = mixc(c, hx('#c98a74'), .5 * blob(q, (0, -4.6, 11), (1.6, 1.3, 1.8)))
        c = mixc(c, hx('#b98876'), .45 * blob(a, (3.5, -.8, 7), (3.2, 2.4, 3)))
        c = mixc(c, hx('#e9c3aa'), .5 * step(3, 8, q[:, 1]))
        return c
    sh = shapes(2.3, rest=dict(c=-.22, m=.06, W=2.2), k=.8, cheek=(4.8, -3.6, 5.4), cr=(2.0, 1.7, 2.4))
    face(p, base, nose, eye, 2.25, M, sh, paint, 19000, H + V(-9.5, -31, -13), H + V(9.5, 16, 14), (H[1] - 20, H[1] - 9), skew=-.25)
    p.extra['lip'] = '#7c1524'
    eyes(p, 2.25, '#7fa3b4', '#dfae93', lidtint='#6d5a68', open_=(15, 17), lash=.6, roll=-4, lidfat=1.6)
    teeth(p, -6.75, 2.2, 1.0, count=6)
    teeth(p, -8.2, 1.9, .8, lower=True, count=6, bend=.1)
    tongue(p, -8.6, 1.4, 5.0)
    brow(p, [(1.5, 3.8, 8.7, .30), (3.3, 5.0, 8.2, .42), (5.3, 5.0, 6.8, .36), (6.9, 3.7, 5.0, .13)], '#45434a', asym=(0, .3, 0), depth=.7)

    # silver bob: a helmet with a side part, blunt hem, combed grooves
    crown = V(2.4, 14.5, -1)

    def hair(P):
        q = P - H
        y = q[:, 1]
        sx = 10.4 + 1.5 * step(4, -8, y)
        sz = 11.2 + .6 * step(4, -6, y)
        cy = np.where(y > 3.5, (y - 3.5) / 12.2, 0)
        k = np.sqrt((q[:, 0] / sx) ** 2 + ((q[:, 2] + 1.2) / sz) ** 2 + cy ** 2)
        d = (k - 1) * 9.5
        phi = np.arctan2(q[:, 0] - crown[0] * step(2, 13, y), q[:, 2] + 1.0)
        fall = step(15.5, 8, y)
        win = poly(q[:, 0], y, [(-6.6, -20), (-6.9, -4), (-6.7, 1.5), (-5.2, 5.4), (-1.5, 7.9), (1.9, 9.4), (4.4, 7.6), (6.2, 3.6), (6.9, -3), (6.7, -20)], 1)
        calm = np.where(q[:, 2] > 0, step(.1, 1.9, win), 1)  # smooth rolled edge round the face
        d = d + (strands(phi, 30, .36, .5 * np.sin(y * .22 + phi * 3)) * (.35 + .65 * fall) + strands(phi, 90, .09, .3 * np.sin(y * .3))) * (.12 + .88 * calm)
        # the part line
        pl = np.abs(q[:, 0] - crown[0] - .12 * (q[:, 2] - 2))
        d = d + .45 * np.exp(-(pl / .35) ** 2) * step(6, 11, y) * step(-5, 1, q[:, 2])
        # hem: longer at the front, tucked under
        hem = -9.2 - .16 * (q[:, 2] + 2)
        d = smax(d, hem - y, .9)
        d = smax(d, -np.maximum(win, 1.0 - q[:, 2]), 1.5)
        inner = np.minimum(ell(q, (0, 4.4, -1.6), (7.7, 9.0, 9.4)), rcone(q, (0, 0, -1.2), (0, -16, -1.2), 7.4, 8.6))
        return smax(d, -inner, .6)
    silver = hx('#b9bcc0')

    def hairpaint(P, N):
        q = P - H
        phi = np.arctan2(q[:, 0] - 2, q[:, 2] + 1)
        t = .5 + .5 * np.sin(phi * 17 + 1.3 * np.sin(phi * 5))
        c = mixc(np.repeat(silver[None], len(P), 0), hx('#8b8f96'), t * .55)
        return mixc(c, hx('#dfe2e4'), step(4, 14, q[:, 1]) * .45)
    p.add('hair', hair, H + V(-14, -13, -15), H + V(14, 17, 13), .23, 16000, hairpaint, 'head')
    # pearl and brass earrings, just under the hair
    for s in (1, -1):
        c = H + V(7.4 * s, -10.6, 2.2)
        p.add('brass', lambda P, c=c: np.minimum(ball(P, c + V(0, 1.1, 0), .5), smax(ball(P, c, .95), -(P[:, 1] - c[1] - .1), .1) if False else ball(P, c + V(0, 1.1, 0), .5)), c - 2, c + 2, .16, 200, '#c79a4a', 'head')
        p.add('pearl', lambda P, c=c: ball(P, c - V(0, .2, 0), 1.0), c - 2, c + 2, .2, 300, '#efe6d6', 'head')

    # clothes: bottle green suit, strong shoulders, tall cream collar
    body = trunk(17, 48, (15.0, 9.8), (12.2, 8.8), (15, 11.5), slope=1.2)
    pad = ((13.4, 48.6, -1.2), (8.0, 2.8, 5.0))
    green = noisy('#1f4a3a', .07, .7)
    lin = noisy('#17372c', .04)
    vn = [(-5.4, 60), (-5.2, 52), (-3.4, 40), (0, 27), (3.4, 40), (5.2, 52), (5.4, 60)]
    _, jf = jacket(p, body, 1.4, vn, ((0, 40, -2), (0, 62, -1)), (6.1, 6.8), green, 17, 48, pad=pad)
    big = lambda P: smin(body(P), ell(mx(P), *pad), 2.5)
    pattern(p, 'wool', [(.2, 25.5), (5.6, 33), (10.8, 44.0), (8.6, 46.2), (10.2, 48.2), (7.6, 54.5), (5.4, 53.5), (4.6, 47), (3.2, 39.5)], big, 1.45, .6, green, torsoskin, tris=2400, h=.24)
    p.add('cotton', lambda P: body(P) - .3 + .16 * crease(P[:, 0] * np.pi / 1.15) * step(5, 3.4, np.abs(P[:, 0])) * step(48, 45, P[:, 1]), (-13, 20, 0), (13, 53, 16), .3, 2600, '#e9dfc8', torsoskin)
    # funnel collar with a front slit and a rolled edge
    na, nb = V(0, 48.5, -2.3), V(0, 63.5, -.6)
    u = (nb - na) / np.linalg.norm(nb - na)

    def collar(P):
        q = P - na
        t = q @ u
        r = norm(q - t[:, None] * u)
        rr = 6.0 - 1.0 * step(0, 6, t) + 1.1 * step(8.5, 15, t)
        d = smax(np.abs(r - rr) - .33, np.abs(t - 6.8) - 7.6 - .9 * step(-1, 6, P[:, 2]), .35)
        d = smin(d, np.maximum(norm(np.stack([r - rr - .2, t - 14.2 - .9 * step(-1, 6, P[:, 2])], -1)) - .42, -50), .3)
        slit = np.maximum(np.abs(P[:, 0]) - .10 - .13 * np.maximum(t - 7, 0), 1 - P[:, 2])
        d = d - .12 * np.sin(np.arctan2(P[:, 0], P[:, 2] + 2) * 22) * step(7, 2, t) * step(-1, 1, t)
        return smax(d, -slit, .3)
    p.add('cotton', collar, (-9.5, 46, -13), (9.5, 68, 8), .2, 4200, noisy('#efe6d2', .02), lambda v: {'neck': step(52, 60, v[:, 1]) * .7, 'chest': 1 - step(52, 60, v[:, 1]) * .7})
    # brooch: brass sunburst with a green stone
    c, n = surfpoint(lambda P: big(P) - 2.0, 7.0, 41.5)
    c = c + n * .15
    R = np.stack([np.cross([0, 1, 0], n) / np.linalg.norm(np.cross([0, 1, 0], n)), np.cross(n, np.cross([0, 1, 0], n) / np.linalg.norm(np.cross([0, 1, 0], n))), n], 1).astype(F)

    def brooch(P):
        q = (P - c.astype(F)) @ R
        r = np.sqrt(q[:, 0] ** 2 + q[:, 1] ** 2)
        a = np.arctan2(q[:, 1], q[:, 0])
        rad = 1.75 + .42 * np.abs(np.cos(a * 6)) ** 2
        d = smax(r - rad, np.abs(q[:, 2]) - (.42 - .12 * r + .10 * np.cos(a * 12)), .15)
        return smin(d, np.maximum(np.abs(norm(np.stack([r - .85, q[:, 2] - .35], -1))) - .16, -9), .1)
    p.add('brass', brooch, c - 2.8, c + 2.8, .11, 2200, '#c0913f', 'chest')
    p.add('gem', lambda P: ell((P - c.astype(F)) @ R, (0, 0, .35), (.72, .72, .5)), c - 1.5, c + 1.5, .12, 400, '#0d5a43', 'chest')
    for y in (24.5, 17.5):
        c2, n2 = surfpoint(jf, 2.4, y)
        button(p, 'brass', c2 + n2 * .3, 1.05, n2, '#b98a3d', 'spine')
    sleeve(p, 'wool', S, E, W, (5.7, 4.9, 4.5, 3.5), green, end=.90, folds=.42)
    f_ = (V(*W) - V(*E)) / np.linalg.norm(V(*W) - V(*E))
    ring(p, 'cotton', V(*W) - f_ * 4.5, V(*W) + f_ * .3, 3.0, 3.15, .4, '#efe6d2', 'foreL', mirror=True, tris=700)
    hand(p, W, .92, lambda P, N: handpaint(P, N, W, .92, skin, hx('#c98a74'), hx('#8c2434')), fat=.86)
    legs(p, 'wool', '#183b2e', w=7.5, r=7.4)
    p.export(f'{OUT}/marjorie.glb')


def handpaint(P, N, W, hs, skin, warm, nail):
    q = (P - V(*W)) / F(hs)
    c = np.repeat(np.asarray(skin, F)[None], len(P), 0)
    for i, (a, b, d) in enumerate(FINGERS):
        a, b, d = np.array(a), np.array(b), np.array(d)
        u = (d - b) / np.linalg.norm(d - b)
        c = mixc(c, warm, .45 * blob(q, d, 1.5) + .4 * blob(q, b + [0, .7, 0], .8) + .35 * blob(q, a + [0, .8, 0], 1.0))
        top = np.cross(u, [1, 0, 0])
        top = top if top[1] > 0 else -top
        if nail is not None:
            nc = d + top * .8 + u * .05
            c = mixc(c, nail, step(1.0, .86, norm((q - V(*nc)) / V(.62, .5, .86))))
    return c


# ------------------------------------------------------------------ Dale Pruitt, sales
def dale():
    p = Puppet('dale')
    S, E, W = (20.6, 42.2, 0), (27.5, 18, 8), (21.5, 25, 33)
    eye = (3.5, 0, 7.6)
    hs = 1.36
    rig(p, (0, 48, 0), (0, 70.5, 5), S, E, W, eye, hs=hs, browy=2.8)
    H = p.H
    skin = hx('#d6805c')

    def base(q):
        a = mx(q)
        d = ell(q, (0, 3.2, -1.0), (8.9, 8.2, 9.6))
        d = smin(d, ell(q, (0, -5.0, .8), (10.9, 7.6, 8.8)), 3)
        d = smin(d, box(q, (0, -9.6, 5.4), (4.8, 2.6, 3.0), 2.4), 4)
        d = smin(d, tube(a, [(2.4, -2.1, 9.0, .5), (3.9, -2.35, 9.2, .65), (5.7, -1.7, 7.5, .4)]), 1.5)
        d = smin(d, ell(a, (6.6, -4.2, 5.4), (3.2, 2.7, 3.2)), 2.5)
        d = smin(d, tube(a, [(0, 2.5, 8.2, 1.0), (3.5, 2.9, 7.8, 1.3), (6.8, 1.6, 5.4, .9)]), 1.8)
        d = smax(d, -ell(a, (3.5, -.1, 10.4), (2.5, 1.7, 1.6)), 1.1)
        # chin dimple, thick neck with a fold
        d = smax(d, -ell(q, (0, -10.6, 10.2), (.6, .8, 1.2)), 1.6)
        d = smin(d, rcone(q, (0, -7, -1.8), (0, -28, -5), 7.4, 7.4), 3)
        d = smin(d, ell(q, (0, -13.4, 2.4), (7.0, 2.6, 5.2)), 1.6)
        return smin(d, ear(a, (9.4, -1.6, -1.2), 1.0, yaw=-18, tilt=-8), .7)

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 1.6, 8.6, 1.0), (0, -.8, 9.8, 1.25), (0, -2.6, 10.9, 1.7)], n=8)
        d = smin(d, ell(q, (0, -3.0, 11.2), (2.15, 1.75, 1.95)), .8)
        d = smin(d, ell(a, (1.9, -3.4, 9.7), (1.15, 1.1, 1.4)), .6)
        d = smax(d, -ell(a, (.95, -4.55, 10.6), (.5, .5, .8), rot(20, 0, 0)), .3)
        return d
    M = dict(y=-7.3, W=4.9, ru=.40, rl=.62, gap=1.1, out=.6, Ru=2.0, Rl=3.2, chin=-12)

    def paint(q, N):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#c4492f'), .85 * blob(q, (0, -3.0, 11.4), (2.6, 2.0, 2.6)))
        c = mixc(c, hx('#c9583c'), .75 * blob(a, (6.6, -3.8, 6.6), (3.4, 2.6, 3.4)))
        c = mixc(c, hx('#c4553c'), .6 * blob(q, (0, 6.5, 6), (6, 2.6, 5)) + .7 * blob(a, (10.2, -1, -1), (1.6, 4, 3)))
        # the ghost of his sunglasses
        gl = poly(a[:, 0], q[:, 1], [(.5, 2.6), (7.4, 2.9), (7.6, -1.6), (5.4, -4.0), (2.4, -3.6), (1.0, -1.0)], 2)
        gl = np.minimum(gl, box(a, (8, .8, 3), (4, .4, 6), .3))
        gl = np.minimum(gl, box(q, (0, 1.2, 9), (1.4, .4, 3), .3))
        c = mixc(c, hx('#eab391'), .85 * step(.35, -.35, gl) * step(-1, 2, q[:, 2]))
        c = mixc(c, hx('#b98467'), .28 * blob(q, (0, -10, 6), (7.5, 2.6, 6)))
        return c
    ck = ((6.4, -4.2, 6.6), (2.8, 2.0, 3.0))
    sh = shapes(4.9, rest=dict(W=5.9, c=1.25, m=-.45, u=.42, l=.62, pw=3.2, jaw=1, brush=((ck[0], ck[1], (.25, .5, .4)),)), k=1.15, cheek=ck[0], cr=ck[1],
                extra=dict(smile=dict(W=6.6, c=1.6, m=-.6, u=.5, l=1.2, pw=3.4), grin=dict(W=7.0, c=1.8, m=-.4, u=.62, l=1.9, pw=3.6, jaw=5), frown=dict(W=4.7, c=-.9, m=.45),
                           open=dict(W=5.2, u=.6, l=2.6, jaw=12, c=.3), wide=dict(W=6.2, u=.5, l=1.0, c=.8, jaw=4), small=dict(W=3.2, u=.3, l=.45), round=dict(W=2.7, u=1.0, l=1.4, pr=.8, jaw=7),
                           smirk=dict(W=5.6, cL=1.6, cR=.3, x=.4), press=dict(W=4.8, c=.1)))
    face(p, base, nose, eye, 1.95, M, sh, paint, 20000, H + V(-13.5, -28, -13), H + V(13.5, 13, 15), (H[1] - 19, H[1] - 9), skew=.3)
    p.extra['lip'] = '#b04f3a'
    eyes(p, 1.95, '#4f93bd', '#e2a582', lidtint='#cf8461', open_=(31, 15), roll=5, lidfat=.8, pupil=.46, irisr=.64, liner='#4a2114')
    teeth(p, -6.75, 6.3, 2.0, count=8, bend=.045, tris=1700, inset=.95, dep=.8)
    teeth(p, -9.75, 5.0, 1.3, lower=True, count=8, bend=.045, inset=1.5)
    tongue(p, -9.2, 2.6, 5.6)
    brow(p, [(1.3, 3.2, 9.8, .55), (3.4, 4.4, 9.4, .74), (5.7, 4.2, 7.8, .58), (7.4, 2.9, 5.7, .2)], noisy('#8a5520', .12, 3), asym=(0, .3, 0), depth=.7, fuzz=.09)

    # pompadour: fat combed locks climb off the forehead, roll over and run to the back
    locks = []
    for i, x in enumerate((-6.7, -5.2, -3.1, -1.2, 1.3, 3.0, 5.0, 6.6)):
        k = x / 6.6
        up = (1.06, 1.12, 1.16, 1.02, 1.0, .88, .78, .60)[i]
        r = (.85, 1.08, 1.12, .92, 1.15, .85, .95, .7)[i]
        locks.append(curve([(x * .98, 6.3 - 1.5 * k * k, 7.4 - 2.6 * k * k, .75 * r), (x * 1.0 - .5, 8.8, 9.2 - 2.6 * k * k, 1.35 * r), (x * 1.02 - .2, 7.4 + 5.2 * up, 8.6 - 2.4 * k * k, 1.75 * r),
                            (x * 1.02 + .7, 7.6 + 6.6 * up, 4.2 - 1.2 * k * k, 1.9 * r), (x * 1.0 + 1.0, 7.6 + 5.2 * up, -1.6, 1.8 * r), (x * .92 + .7, 7.4 + 2.6 * up, -6.8, 1.5 * r), (x * .8, 4.4, -9.6, .9 * r)], 18))

    def hair(P):
        q = P - H
        up = np.maximum(q[:, 1] - 7, 0)
        w = q + np.stack([.30 * np.sin(q[:, 1] * .45 + 1) - .26 * up - .012 * up * up, .10 * up, .13 * up], -1).astype(F)
        d = None
        for L in locks:
            e = tube(w, L, smooth=False)
            d = e if d is None else smin(d, e, .38)
        a = mx(q)
        cap = ell(q, (0, 3.4, -1.3), (9.7, 9.0, 10.2))
        cap = smax(cap, 5.2 - q[:, 1] - 11.0 * step(3.2, -3.5, q[:, 2]) - 1.6 * step(6, 2, q[:, 2]), .5)
        cap = smax(cap, -ell(a, (10, -1.4, -1.0), (2.8, 3.6, 2.4)), .5)
        cap = cap + F(.26) * crease((q[:, 1] * .9 + q[:, 2] * .42) * 1.7 + .3 * np.sin(q[:, 2]))
        d = smin(d, cap, .6)
        d = smin(d, tube(a, [(9.5, 1.6, 1.9, .55), (9.9, -1.2, 2.0, .5), (9.9, -3.4, 2.2, .25)], n=6), .5)
        return d + F(.10) * crease(q[:, 0] * 3.1 + .6 * np.sin(q[:, 2] * .4)) * step(6, 9, q[:, 1])
    gold = hx('#b9812f')

    def hairpaint(P, N):
        q = P - H
        t = .5 + .5 * np.sin(q[:, 0] * 3.4 + .7 * np.sin(q[:, 2] * .5))
        c = mixc(np.repeat(gold[None], len(P), 0), hx('#7d4d18'), .5 * t)
        c = mixc(c, hx('#e6b95e'), .6 * step(9, 14, q[:, 1]))
        return mixc(c, hx('#8a6238'), .75 * step(4.5, 0, q[:, 1]))
    p.add('hair', hair, H + V(-13, -7, -13.5), H + V(13, 19.5, 13.5), .22, 15000, hairpaint, 'head')

    # shirt, braces, loud tie, big belly
    body = trunk(21, 45, (19.5, 13.0), (19.5, 15.5), (19, 14), belly=((0, 17, 5.5), (18.0, 14.5, 14.0)), slope=2.4)

    def cloth_(P):
        d = body(P) - .5
        w = wob(P, .17, 3)
        ax = np.abs(P[:, 0])
        k = np.exp(-((P[:, 1] - 32) / 6) ** 2) * step(9, 18, ax)
        d = d + F(.45) * crease(P[:, 1] * .45 - ax * .45 + 1.6 * w) * k
        k = np.exp(-((P[:, 1] - 5) / 5) ** 2) * step(2, 8, ax)
        d = d + F(.4) * crease(ax * .5 + P[:, 1] * .15 + 1.5 * w) * k
        b = np.exp(-(P[:, 0] / 5.) ** 2) * step(2, 6, P[:, 2])
        d = d - .14 * np.sin(P[:, 1] * 1.05 + np.abs(P[:, 0]) * .5) * b
        d = smax(d, -np.maximum(np.maximum(np.abs(np.abs(P[:, 0]) - 1.7) - .07, 2 - P[:, 2]), -(d + .3)), .12)
        return smax(d, -rcone(P, (0, 40, 0), (0, 60, -1), 8.2, 9.0), .5)

    def stripe(P, N):
        c = np.repeat(hx('#dfeaf0')[None], len(P), 0)
        return c
    p.add('cotton.stripe', cloth_, (-30, -6, -18), (30, 56, 24), .34, 8500, stripe, torsoskin, uv=XUV)
    # collar: stand, then two pressed leaves
    na, nb = V(0, 45.5, .3), V(0, 55, 1.9)
    ring(p, 'cotton', na, nb, 8.5, 8.3, .5, '#e3edf2', 'chest', tris=1000, h=.26)
    leaf(p, 'cotton', na, nb, 8.8, [(.45, 7.6), (6, 9.4), (28, 9.8), (28, 5.2), (13.5, 3.6), (8.6, -1.6), (1.5, 6.0)], '#e3edf2', 'chest', flare=.36, th=.55, tris=1700)

    def tiepaint(P, N):
        t = (P[:, 0] * .8 + P[:, 1]) / 3.1
        f = t - np.floor(t)
        c = np.where((f < .5)[:, None], hx('#d9691e'), hx('#1d6a66'))
        c = np.where(((f > .5) & (f < .58) | (f > .92))[:, None], hx('#f2d27a'), c)
        s = (P[:, 0] * .8 - P[:, 1] * .55) / 2.4
        g = s - np.floor(s)
        return np.where((((f - .25) / .11) ** 2 + ((g - .5) / .14) ** 2 < 1)[:, None], hx('#f2d27a'), c)
    tie(p, lambda P: np.minimum(body(P), rcone(P, (0, 42, .5), (0, 55, 1.9), 9.0, 8.8)), 48.6, 12, .9, 4.3, '#ffffff', 2400, mat='silk.loud', knot=1.6)
    pattern(p, 'leather', [(10.2, -4), (13.4, -4), (12.8, 30), (11.6, 49), (8.6, 50), (9.8, 30)], body, .75, .4, '#5b2417', torsoskin, tris=1500, soft=0)
    for s in (1, -1):
        c, n = surfpoint(lambda P: body(P) - 1.25, 11.6 * s, 13)
        p.add('brass', lambda P, c=c: box(P, c, (2.1, 1.5, .35), .3), c - 3, c + 3, .2, 260, '#c0913f', 'spine')
    sleeve(p, 'cotton.stripe', S, E, W, (7.3, 6.8, 6.4, 5.8), stripe, end=.30, folds=1.0)
    f_ = (V(*W) - V(*E)) / np.linalg.norm(V(*W) - V(*E))
    L = np.linalg.norm(V(*W) - V(*E))
    for k, r in ((.22, 6.9), (.30, 7.15), (.36, 6.9)):  # rolled cuff
        c = V(*E) + f_ * L * k

        def roll(P, c=c, r=r):
            q = P - c
            t = q @ f_
            return norm(np.stack([norm(q - t[:, None] * f_) - r + .35, t], -1)) * .95 - .95 - .12 * wob(P, .5, 2)
        p.add('cotton', roll, c - 9, c + 9, .3, 900, '#bdd2df', lambda v: armskin(p, v), mirror=True)

    def forearm(P):
        d = tube(P, [tuple(V(*E) + f_ * 1) + (5.3,), tuple(V(*E) + f_ * 9 + V(.6, .2, 0)) + (5.5,), tuple(V(*E) + f_ * 18) + (4.4,), tuple(V(*W) + f_ * 1.0) + (3.55,)], n=9)
        return d
    p.add('skin', forearm, np.minimum(E, W) - 7.5, np.maximum(E, W) + 7.5, .36, 1500, '#d6805c', 'foreL', mirror=True)
    hand(p, W, hs, lambda P, N: handpaint(P, N, W, hs, hx('#d6805c'), hx('#c0503a'), hx('#eebf9f')), fat=1.22, tris=4600, h=.26)
    # watch
    wc = V(*W) - f_ * 3.0
    ring(p, 'brass', wc - f_ * 1.1, wc + f_ * 1.1, 4.45, 4.3, .55, '#b98a3d', 'foreL', tris=900, h=.24)
    up = V(0, 1, -.1)
    p.add('brass', lambda P: box(P, wc + up * 4.6, (2.0, .6, 2.0), .5), wc - 7, wc + 7, .24, 500, '#d0a24e', 'foreL')
    legs(p, 'wool', '#4a3a2c', w=10.5, r=9.6)
    p.export(f'{OUT}/dale.glb')


# ------------------------------------------------------------------ Dr. Anika Rao, science
def anika():
    p = Puppet('anika')
    S, E, W = (13.0, 40.4, -.5), (17.6, 18, 7), (14.2, 23.5, 30)
    eye = (3.95, 0, 5.9)
    rig(p, (0, 46.5, -1), (0, 67.8, 4), S, E, W, eye, hs=.86, browy=3.6)
    H = p.H
    skin = hx('#b27a55')

    def base(q):
        a = mx(q)
        d = ell(q, (0, 4.2, -1.4), (8.3, 8.6, 9.4))
        d = smin(d, ell(q, (0, -2.4, 1.2), (7.0, 7.9, 7.4)), 2.5)
        d = smin(d, ell(q, (0, -9.0, 5.0), (2.0, 2.0, 2.2)), 3.8)
        d = smin(d, tube(a, [(2.4, -2.5, 7.0, .3), (4.2, -3.0, 7.1, .5), (6.0, -2.4, 5.6, .3)]), 2.2)
        d = smin(d, ell(a, (4.9, -3.4, 4.8), (2.3, 1.8, 2.5)), 2.2)
        d = smin(d, tube(a, [(0, 2.9, 7.2, .7), (3.6, 3.3, 6.6, .8), (6.4, 2.0, 4.0, .6)]), 1.8)
        d = smax(d, -ell(a, (4.0, -.2, 8.9), (3.0, 2.3, 1.7)), 1.3)
        d = smin(d, rcone(q, (0, -6, -2.0), (0, -26, -5), 3.8, 4.2), 2.5)
        return smin(d, ear(a, (7.5, -1.6, -1.6), .78, yaw=-15, tilt=-8), .5)

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 1.8, 7.4, .55), (0, -.8, 8.7, .62), (0, -3.0, 9.9, .85)], n=8)
        d = smin(d, ell(q, (0, -3.5, 9.9), (1.15, .95, 1.1)), .6)
        d = smin(d, ell(a, (1.2, -3.75, 8.8), (.8, .72, 1.05)), .5)
        return smax(d, -ell(a, (.6, -4.4, 9.3), (.34, .4, .6), rot(20, 0, 0)), .22)
    M = dict(y=-6.6, W=2.6, ru=.50, rl=.68, gap=.95, out=.75, Ru=1.9, Rl=2.8, chin=-10.6)

    def paint(q, N):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#b9684a'), .6 * blob(a, (5.2, -3.4, 5.5), (2.4, 1.8, 3)))
        c = mixc(c, hx('#b06a49'), .5 * blob(q, (0, -3.6, 10), (1.6, 1.2, 1.6)))
        c = mixc(c, hx('#8a5038'), .32 * blob(a, (3.9, -.1, 6.5), (3.0, 2.4, 3)))
        c = mixc(c, hx('#b67b56'), .5 * blob(q, (0, 6, 7), (4, 3, 4)))
        return c
    sh = shapes(2.7, rest=dict(W=2.7, c=.02, m=0), k=.95, cheek=(4.9, -3.7, 5.2), cr=(2.0, 1.7, 2.2))
    face(p, base, nose, eye, 2.35, M, sh, paint, 19000, H + V(-10.5, -26, -13), H + V(10.5, 14, 13), (H[1] - 17, H[1] - 8), skew=.18)
    p.extra['lip'] = '#a8433f'
    eyes(p, 2.35, '#5a3216', '#a86f4b', lidtint='#693626', open_=(31, 24), lash=.5, roll=4, pupil=.5, irisr=.62)
    teeth(p, -5.95, 2.8, 1.15, count=6)
    teeth(p, -7.7, 2.3, .9, lower=True, count=6, bend=.1)
    tongue(p, -8.1, 1.6, 4.6)
    brow(p, [(1.7, 5.0, 8.2, .36), (3.9, 6.2, 7.6, .50), (6.2, 5.9, 5.7, .38), (7.6, 4.4, 3.8, .13)], '#1a0f0c', asym=(0, .5, 0), depth=.7)

    # big round glasses
    gc = [H + V(s * 4.7, -.35, 9.9) for s in (1, -1)]
    gn = [V(s * .17, -.06, 1) / np.linalg.norm([.17, .06, 1]) for s in (1, -1)]

    def frame(P):
        d = np.full(len(P), 1e3, F)
        for c, n in zip(gc, gn):
            q = P - c
            t = q @ n.astype(F)
            r = norm(q - t[:, None] * n.astype(F))
            d = np.minimum(d, norm(np.stack([(r - 4.35) / 1.0, t / 1.3], -1)) - .36)
        q = P - H
        d = smin(d, tube(q, [(-.62, .7, 10.3), (0, 1.15, 10.6), (.62, .7, 10.3)], .30, n=6), .25)
        a = mx(q)
        d = smin(d, tube(a, [(8.9, .7, 9.2, .36), (9.5, .8, 7.4, .32), (9.2, .5, 1.0, .28), (8.6, -.4, -2.2, .3)], n=10), .25)
        return d
    p.add('horn', frame, H + V(-10.8, -6, -4), H + V(10.8, 5.4, 12), .16, 6500, lambda P, N: mixc(np.repeat(hx('#3a1c0e')[None], len(P), 0), hx('#8a4a1c'), .5 + .5 * wob(P, 1.6, 2)), 'head')
    for c, n in zip(gc, gn):  # lenses, slightly domed
        v, t = lathe([(1e-4, .45), (1.4, .40), (2.8, .25), (4.2, 0)], 40)
        x = np.cross([0, 1, 0], n)
        x /= np.linalg.norm(x)
        M3 = np.stack([x, np.cross(n, x), n]).astype(F)
        t, nn = orient(v, t, np.repeat(V(0, 0, 1)[None], len(v), 0))
        p.raw('lens', v @ M3 + c, nn @ M3, t, '#ffffff', 'head', ao=1.0)

    # hair pulled back tight to a bun with a pencil through it
    bun = V(.6, 13.2, -5.2)

    def hair(P):
        q = P - H
        a = mx(q)
        d = ell(q, (0, 4.4, -1.5), (9.2, 9.5, 10.4))
        line = poly(a[:, 0], q[:, 1], [(-6, 7.6), (0, 8.6), (3.5, 8.3), (6.3, 6.4), (7.6, 3.2), (8.1, .5), (8.2, -20), (-6, -20)], 1)
        d = smax(d, -np.maximum(line, -1.5 - q[:, 2]), .55)
        d = smax(d, -np.maximum(ell(a, (9, -3, -.8), (3.5, 4.4, 3.0)), -9), .5)
        d = smax(d, -7.5 - q[:, 1] + .3 * q[:, 2], .7)
        # combed lines converge on the bun
        v = q - bun
        phi = np.arctan2(v[:, 0], v[:, 2] * .8 + 0 * v[:, 1])
        psi = np.arctan2(np.sqrt(v[:, 0] ** 2 + v[:, 2] ** 2), -v[:, 1])
        calm = step(.0, 1.6, line) * .85 + .15
        d = d + (strands(phi, 38, .28, .5 * np.sin(psi * 4)) * step(2.0, 5, norm(v)) + strands(phi, 110, .05)) * calm
        b = ell(q, bun, (4.9, 4.3, 4.7))
        w = np.arctan2(v[:, 1] + .3 * v[:, 0], np.sqrt(v[:, 0] ** 2 + v[:, 2] ** 2))
        az = np.arctan2(v[:, 0], v[:, 2])
        b = b + strands(w * 1.0 + az * .55, 16, .42) + strands(w + az * .55, 56, .10)
        d = smin(d, b, .5)
        # one loose strand by the temple
        return np.minimum(d, tube(q, [(-7.2, 5.2, 4.6, .32), (-8.2, 2.5, 5.0, .30), (-8.35, -1.0, 4.4, .24), (-7.7, -4.2, 4.6, .10)], n=10))

    def hairpaint(P, N):
        q = P - H
        v = q - bun
        phi = np.arctan2(v[:, 0], v[:, 2] * .8)
        t = .5 + .5 * np.sin(phi * 22)
        return mixc(np.repeat(hx('#2a1a16')[None], len(P), 0), hx('#4a2c20'), .6 * t)
    p.add('hair', hair, H + V(-11.5, -10, -14), H + V(11.5, 20, 11), .21, 15000, hairpaint, 'head')
    a, b = H + V(-7.2, 11.6, -3.2), H + V(9.2, 16.4, -4.6)
    u = (b - a) / np.linalg.norm(b - a)

    def pencil(P):
        q = P - a
        t = q @ u
        L = np.linalg.norm(b - a)
        r = norm(q - t[:, None] * u)
        return smax(r - np.minimum(.5, .06 + np.maximum(t, 0) * .28), np.abs(t - L / 2) - L / 2, .08)

    def pencilpaint(P, N):
        t = (P - a) @ u
        c = np.repeat(hx('#d99a1c')[None], len(P), 0)
        c[t < 1.7] = hx('#e2bf8c')
        c[t < .5] = hx('#1b1b1d')
        L = np.linalg.norm(b - a)
        c[t > L - 2.0] = hx('#b9b9b4')
        c[t > L - 1.1] = hx('#c56b62')
        return c
    p.add('lacquer', pencil, np.minimum(a, b) - 1, np.maximum(a, b) + 1, .11, 900, pencilpaint, 'head')

    # mustard cardigan over a teal roll neck
    body = trunk(14, 42.5, (13.0, 8.6), (11.0, 7.8), (13.5, 11), slope=2.2)
    mus = noisy('#c98d1f', .06, .6)
    teal = noisy('#24504f', .04)
    p.add('knit', lambda P: body(P) - .3, (-12, 10, -4), (12, 48, 14), .45, 1700, teal, torsoskin)
    na, nb = V(0, 43.0, -1.3), V(0, 54.0, .4)

    def roll(P):
        q = P - na
        u = (nb - na) / np.linalg.norm(nb - na)
        t = q @ u
        r = norm(q - t[:, None] * u)
        az = np.arctan2(P[:, 0], P[:, 2] + 1)
        rr = 5.5 - .5 * step(0, 5, t)
        d = smax(np.abs(r - rr) - .55, np.abs(t - 5) - 5.2, .5)
        d = smin(d, norm(np.stack([(r - rr - .45) / 1.0, (t - 8.0) / 2.5], -1)) - .75, .5)
        return (d + strands(az, 52, .16)) * .8
    p.add('knit', roll, (-8.5, 41, -10), (8.5, 57, 7.5), .2, 3600, teal, lambda v: {'neck': step(46, 53, v[:, 1]) * .8, 'chest': 1 - step(46, 53, v[:, 1]) * .8})
    vn = [(-6.6, 58), (-6.2, 46), (-4.0, 36), (0, 24), (4.0, 36), (6.2, 46), (6.6, 58)]
    _, jf = jacket(p, body, 1.25, vn, ((0, 38, -.5), (0, 58, -2)), (6.4, 7.0), mus, 14, 42.5, mat='knit', folds=1.3, xoff=0)
    band = pattern(p, 'knit', [(-.2, -5), (1.5, -5), (1.5, 24.5), (5.5, 36), (7.9, 46.5), (8.1, 51), (6.3, 51), (6.1, 46), (3.9, 36.5), (-.2, 25)], body, 1.2, .75, noisy('#b97d17', .05), torsoskin, tris=2600, soft=0, h=.24,
                   bump=lambda P, d: d + .07 * np.sin(P[:, 1] * 5.2))
    for y in (22.5, 14.5, 6.5):
        c2, n2 = surfpoint(lambda P: body(P) - 1.95, .65, y)
        button(p, 'horn', c2 + n2 * .2, .85, n2, '#4a2a16', 'spine')
    sleeve(p, 'knit', S, E, W, (5.0, 4.5, 4.2, 3.4), mus, end=.88, folds=.95, puff=.2)
    f_ = (V(*W) - V(*E)) / np.linalg.norm(V(*W) - V(*E))
    az = lambda P: np.arctan2(P[:, 0] - W[0], P[:, 1] - W[1])
    ring(p, 'knit', V(*W) - f_ * 5.2, V(*W) - f_ * .2, 3.45, 2.95, .8, noisy('#b97d17', .05), 'foreL', mirror=True, tris=1500, extra=lambda P, d: d + strands(az(P), 22, .14))
    hand(p, W, .86, lambda P, N: handpaint(P, N, W, .86, skin, hx('#a35a3f'), hx('#b9785a')), fat=.86)
    legs(p, 'wool', '#2b2f38', w=7, r=7.0)
    p.export(f'{OUT}/anika.glb')


# ------------------------------------------------------------------ Colin Webb, finance
def colin():
    p = Puppet('colin')
    S, E, W = (15.0, 37.4, 2.4), (20.0, 15.5, 8), (15.5, 22.5, 30)
    eye = (3.35, 0, 5.6)
    rig(p, (0, 43, 4), (0, 62, 12.5), S, E, W, eye, hs=.95, browy=3.0)
    H = p.H
    skin = hx('#d3ab8b')

    def base(q):
        a = mx(q)
        d = ell(q, (0, 6.0, -1.6), (7.5, 9.6, 9.0))
        d = smin(d, ell(q, (0, -3.0, .8), (6.0, 8.8, 7.2)), 3)
        d = smin(d, ell(q, (0, -9.2, 3.8), (2.6, 1.9, 2.2)), 3.0)
        d = smin(d, ell(a, (4.1, -3.4, 4.6), (1.9, 1.5, 2.2)), 2.0)
        d = smax(d, -ell(a, (6.6, -6.6, 4.8), (1.7, 2.8, 2.4)), 2.6)
        d = smin(d, tube(a, [(0, 2.8, 6.9, .8), (3.2, 2.9, 6.5, 1.0), (5.6, 1.6, 4.0, .8)]), 1.8)
        d = smax(d, -ell(a, (3.4, -.4, 8.6), (2.7, 2.2, 1.7)), 1.2)
        # bags under the eyes: two soft rolls
        d = smin(d, tube(a, [(1.5, -2.3, 7.35, .30), (3.3, -3.15, 7.45, .48), (5.2, -2.5, 6.0, .30)]), .7)
        # worry lines
        for y, w in ((5.9, 4.2), (7.4, 3.7), (8.9, 2.8)):
            e = (q[:, 1] - y + .035 * q[:, 0] ** 2 - .22 * np.sin(q[:, 0] * .8 + y)) / F(.40)
            d = d + F(.30) * np.exp(-e * e) * step(w, w * .45, a[:, 0]) * step(1, 4, q[:, 2])
        # stringy neck
        d = smin(d, rcone(q, (0, -6, -2.6), (0, -23, -10), 3.5, 4.0), 2.2)
        d = smin(d, ell(q, (0, -13.2, -1.6), (1.0, 1.4, 1.5)), .9)
        d = smin(d, tube(a, [(3.8, -8, -2.5, .6), (2.2, -14, -2.4, .7), (1.0, -20, -4.6, .6)]), 1.4)
        return smin(d, ear(a, (7.0, -.8, -1.4), 1.12, yaw=-38, tilt=-10), .6)

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 2.0, 7.0, .65), (0, -.6, 8.6, .80), (0, -3.2, 9.9, 1.0), (0, -5.0, 10.1, 1.25)], n=10)
        d = smin(d, ell(q, (0, -5.3, 9.9), (1.4, 1.35, 1.4)), .6)
        d = smin(d, ell(a, (1.35, -5.0, 8.6), (.85, .85, 1.2)), .6)
        return smax(d, -ell(a, (.68, -6.05, 9.1), (.38, .45, .7), rot(15, 0, 0)), .25)
    M = dict(y=-7.6, W=2.7, ru=.36, rl=.50, gap=.9, out=.6, Ru=1.6, Rl=2.6, chin=-11.2)

    def paint(q, N):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#c98468'), .75 * blob(q, (0, -5.3, 10.4), (1.9, 1.6, 2)))
        c = mixc(c, hx('#9a6a6c'), .62 * blob(a, (3.4, -2.6, 7), (2.4, 1.1, 2.4)))
        c = mixc(c, hx('#b98774'), .4 * blob(a, (3.4, .6, 6.6), (2.8, 1.8, 3)))
        c = mixc(c, hx('#cf8a72'), .7 * blob(a, (8.6, 0, -2), (1.8, 4.5, 3)))
        st = step(-4.8, -7.6, q[:, 1]) * step(-13.2, -11.2, q[:, 1]) * step(-2, 2, q[:, 2])
        c = mixc(c, hx('#a08a7c'), .55 * st * (.85 + .15 * wob(q, 9, 2)))
        c = mixc(c, hx('#e2c0a2'), .5 * step(6, 13, q[:, 1]))
        return c
    sh = shapes(2.7, rest=dict(W=2.8, c=-.35, m=.12), k=.9, cheek=(4.2, -3.8, 5.0), cr=(1.9, 1.6, 2.2), extra=dict(frown=dict(c=-1.1, m=.35), smile=dict(c=.45, m=-.2, W=3.3)))
    face(p, base, nose, eye, 2.25, M, sh, paint, 21000, H + V(-12, -23, -15), H + V(12, 17, 13), (H[1] - 15, H[1] - 7), skew=-.35)
    p.extra['lip'] = '#93574a'
    eyes(p, 2.25, '#7d7a5a', '#cda084', lidtint='#8f5c5c', open_=(11, 21), roll=-9, lidfat=1.8, pupil=.42, irisr=.56, white='#f6ecdc')
    teeth(p, -7.1, 2.7, 1.0, count=6, col='#e4d6b4')
    teeth(p, -8.6, 2.3, .8, lower=True, count=6, bend=.1, col='#e4d6b4')
    tongue(p, -9.0, 1.6, 4.2)
    brow(p, [(1.3, 4.3, 8.1, .36), (3.2, 4.5, 7.9, .50), (5.2, 3.5, 6.3, .42), (6.6, 2.1, 4.4, .16)], '#43352a', asym=(0, -.2, 0), fuzz=.13, depth=.75)

    # what is left of his hair: a horseshoe, and five strands doing their best
    def hair(P):
        q = P - H
        a = mx(q)
        d = ell(q, (0, 5.6, -1.9), (8.35, 9.3, 9.8))
        top = 6.4 + .10 * q[:, 2] - .8 * step(-3, -9, q[:, 2])
        d = smax(d, q[:, 1] - top, 1.2)
        d = smax(d, q[:, 2] - 2.6 + .28 * (q[:, 1] - 3), .8)
        d = smax(d, -4.5 - q[:, 1], .8)
        d = smax(d, -ell(a, (9, -.5, -.6), (2.6, 4.2, 2.6)), .5)
        az = np.arctan2(a[:, 0], -q[:, 2])
        d = d + strands(q[:, 1] * .9 + az * 2.0 + .3 * np.sin(az * 7), 6.4, .28) + strands(q[:, 1] + az * 2.0, 19, .07)
        for i, z in enumerate((4.2, 2.2, .1, -2.2, -4.6)):
            y = 15.55 - .06 * (z + 1.6) ** 2
            r = .44 + .09 * (i % 2)
            d = np.minimum(d, tube(q, [(7.35, 5.6, z * .7 - .8, .5), (6.1, 10.6, z * .9 - .2, r + .1), (2.2, y - .55, z + .3 + .3 * i % 2, r), (-2.6, y - .65, z + .5, r), (-6.0, 10.7, z * .9 + .3, r * .8), (-7.4, 7.2, z * .8, .14)], n=16))
        return d

    def hairpaint(P, N):
        q = P - H
        t = .5 + .5 * np.sin(q[:, 1] * 6 + np.arctan2(np.abs(q[:, 0]), -q[:, 2]) * 13)
        return mixc(np.repeat(hx('#75614c')[None], len(P), 0), hx('#a39482'), .5 * t)
    p.add('hair', hair, H + V(-10.5, -6, -13), H + V(10.5, 18, 8), .2, 9000, hairpaint, 'head')

    # a grey suit one size up
    hunch = lambda P: P - np.stack([0 * P[:, 0], 0 * P[:, 0], 5.5 * step(18, 46, P[:, 1])], -1).astype(F)
    b0 = trunk(14.5, 40, (13.0, 9.2), (11.5, 8.2), (13.5, 11), slope=3.6)
    body = lambda P: b0(hunch(P))
    pad = ((11.6, 40.4, 3.0), (7.0, 2.6, 4.6))
    grey = noisy('#565c66', .05, .7)
    light = noisy('#646b76', .04, .7)
    vn = [(-7.4, 56), (-6.8, 45), (-4.4, 34), (0, 20), (4.4, 34), (6.8, 45), (7.4, 56)]
    _, jf = jacket(p, body, 1.9, vn, ((0, 33, 2.5), (0, 54, 5.5)), (6.8, 7.6), grey, 14.5, 40, pad=pad, folds=1.15, mat='wool.pin')
    big = lambda P: smin(body(P), ell(mx(P), *pad), 2.5)
    # notch lapels, cut wide, with a real step between lapel and collar
    pattern(p, 'wool.pin', [(.2, 18.5), (4.6, 23.5), (11.6, 35.0), (8.0, 36.6), (7.2, 40), (5.8, 41), (4.2, 33.5)], big, 1.95, .8, light, torsoskin, tris=2400, h=.2, soft=0, r=.14)
    pattern(p, 'wool.pin', [(6.0, 41), (7.6, 37.6), (10.9, 38.6), (10.2, 43.5), (8.8, 48.5), (6.8, 48.5)], big, 2.05, .8, light, torsoskin, tris=1300, h=.2, soft=0, r=.14)
    leaf(p, 'wool.pin', (0, 41, 3.4), (0, 48.5, 6.0), 7.6, [(8.5, 6.6), (24.5, 7.6), (24.5, 2.4), (8.5, .8)], light, 'chest', flare=.45, th=.7, tris=1000)
    p.add('cotton', lambda P: smax(body(P) - .4, -rcone(P, (0, 38.4, 2.4), (0, 50, 7.2), 6.7, 7.4), .3), (-12, 12, -2), (12, 45, 20), .4, 1700, '#efeade', torsoskin)
    na, nb = V(0, 40.0, 3.0), V(0, 48.0, 6.4)
    ring(p, 'cotton', na, nb, 5.6, 5.4, .45, '#efeade', 'chest', tris=900, h=.22)
    leaf(p, 'cotton', na, nb, 5.8, [(.35, 6.6), (4, 8.2), (19, 8.6), (19, 4.6), (9, 3.2), (6.6, -1.2), (1.3, 5.2)], '#f4efe4', 'chest', flare=.42, th=.45, tris=1500)
    tp = lambda P, N: np.where(((np.floor((P[:, 1] - P[:, 0]) / 1.6) % 4) == 0)[:, None], hx('#9a8d74'), hx('#5a2a2c'))
    tie(p, lambda P: np.minimum(body(P), rcone(P, (0, 36, 2.6), (0, 45, 5.6), 6.2, 6.0)), 39.4, 10, .8, 2.5, '#ffffff', 1400, mat='silk.dull', knot=1.5)
    # breast pocket with pens
    pattern(p, 'wool.pin', [(5.6, 29.6), (10.4, 30.4), (10.3, 31.8), (5.5, 31.0)], big, 2.0, .5, light, torsoskin, tris=300, sym=False, soft=0)
    for i, (x, col) in enumerate(((7.0, '#1c3f8a'), (8.6, '#8a1f1c'))):
        c, n = surfpoint(lambda P: big(P) - 2.5, x, 31.8)
        p.add('lacquer', lambda P, c=c: np.minimum(rcone(P, c - V(0, 2, .2), c + V(.15, 1.9, -.2), .42, .40), box(P, c + V(.1, .8, .5), (.13, 1.0, .12), .1)), c - 3, c + 3.2, .14, 300, col, 'chest')
    c2, n2 = surfpoint(jf, 2.2, 17.5)
    button(p, 'horn', c2 + n2 * .25, 1.1, n2, '#2c2a2a', 'spine')
    sleeve(p, 'wool.pin', S, E, W, (5.6, 5.2, 5.0, 4.3), grey, end=.95, folds=1.15)
    f_ = (V(*W) - V(*E)) / np.linalg.norm(V(*W) - V(*E))
    ring(p, 'cotton', V(*W) - f_ * 2.1, V(*W) + f_ * 1.4, 3.1, 3.4, .45, '#f4efe4', 'foreL', mirror=True, tris=700)
    hand(p, W, .95, lambda P, N: handpaint(P, N, W, .95, skin, hx('#c98a72'), hx('#dcb9a0')), fat=.80)
    legs(p, 'wool', '#5c6167', w=7.2, r=7.4)
    p.export(f'{OUT}/colin.glb')


# ------------------------------------------------------------------ night shift: two cheap background people
def night(id, skin, hair, clothes, eye_open):
    p = Puppet(id)
    S, E, W = (14.0, 40.5, 0), (18.5, 18, 7), (14.5, 23.5, 30)
    eye = (3.4, 0, 6.4)
    rig(p, (0, 46, 0), (0, 66, 4), S, E, W, eye, hs=.98, browy=3)
    H = p.H
    sk = hx(skin)

    def base(q):
        a = mx(q)
        d = ell(q, (0, 3, -1.2), (8.6, 8.6, 9.4))
        d = smin(d, ell(q, (0, -4, 1.2), (7.9, 7.2, 7.8)), 3)
        d = smin(d, ell(a, (5.0, -4, 5.0), (2.6, 2.2, 2.6)), 2.4)
        d = smax(d, -ell(a, (3.4, 0, 9.4), (2.5, 1.9, 1.6)), 1.2)
        d = smin(d, rcone(q, (0, -6, -2), (0, -24, -4.5), 4.6, 4.9), 2.5)
        return smin(d, ear(a, (8.3, -1.4, -1.4), .9), .6)

    def nose(q):
        d = tube(q, [(0, .8, 8.0, .7), (0, -1.6, 9.4, 1.1), (0, -2.8, 9.9, 1.35)], n=6)
        return smin(d, ell(mx(q), (1.3, -3.0, 8.9), (.8, .8, 1.1)), .5)
    M = dict(y=-6.6, W=2.9, ru=.36, rl=.5, gap=.9, out=.65, Ru=1.8, Rl=2.8, chin=-11)

    def paint(q, N):
        c = np.repeat(sk[None], len(q), 0)
        return mixc(c, sk * V(.92, .62, .55), .6 * blob(mx(q), (5, -3.6, 6), (2.6, 2, 3)) + .5 * blob(q, (0, -2.8, 10), (1.7, 1.4, 2)))
    sh = shapes(2.9, rest=dict(c=.2) if eye_open else dict(W=2.0, u=.5, l=.75, jaw=4))
    face(p, base, nose, eye, 1.95, M, {'rest': sh['rest'], 'smile': sh['smile']}, paint, 6500, H + V(-11.5, -24, -13), H + V(11.5, 13, 13), (H[1] - 15, H[1] - 8), h=.26)
    p.extra['lip'] = '#8f5145'
    eyes(p, 1.95, '#4a3320', skin, lidtint=None, open_=(26, 18))
    brow(p, [(1.5, 3.4, 8.6, .36), (3.4, 4.1, 8.2, .46), (5.4, 3.4, 6.6, .3)], hair, tris=300, h=.22)
    teeth(p, -6.2, 2.4, 1.0, count=6, tris=300)
    body = trunk(15, 41, (14.0, 9.6), (13.0, 9.6), (14.5, 11.5), slope=2.4)
    col = noisy(clothes, .06, .6)

    def top(P):
        w = wob(P, .17, 4)
        d = body(P) - 1.2 + F(.4) * crease(P[:, 1] * .42 + w * 1.8) * step(8, 14, np.abs(P[:, 0]))
        d = smax(d, -rcone(P, (0, 38, 0), (0, 60, 0), 5.9, 7.4), .5)
        return smax(d, -6 - P[:, 1], .5)
    return p, H, S, E, W, sk, body, col, top


def desk1():
    """headphones on, dancing very slightly at a spreadsheet"""
    p, H, S, E, W, sk, body, col, top = night('desk1', '#c08a63', '#2a1a14', '#3f6478', True)
    p.add('knit', top, (-22, -7, -15), (22, 50, 17), .42, 3200, col, torsoskin)

    def hood(P):  # hood folded down round the neck
        c = curve([(0, 45.5, 8.5, 1.5), (7.5, 47.5, 4, 2.2), (9.0, 48.5, -4, 3.2), (0, 47.5, -10.5, 4.4)], 12)
        return tube(mx(P), c, smooth=False) + .15 * wob(P, .5, 2)
    p.add('knit', hood, (-15, 40, -17), (15, 54, 12), .36, 1700, col, 'chest')
    r = np.random.default_rng(4)
    n = r.normal(size=(210, 3))
    n /= np.linalg.norm(n, axis=1)[:, None]
    n = n[(n[:, 1] > -.35) & ~((n[:, 2] > .25) & (n[:, 1] < .42))][:120]

    def hair(P):
        q = P - H
        d = smax(ell(q, (0, 4.2, -1.8), (9.3, 9.0, 9.9)), -ell(q, (0, -2.5, 9), (8.6, 9.2, 8.0)), .8)
        for i, k in enumerate(n):
            c = k * [10.0, 9.6, 10.4] + [0, 4.4, -1.9]
            d = smin(d, ball(q, c, 1.9 + .5 * (i % 3) / 2), .35)
        return d
    p.add('hair', hair, H + V(-14, -6, -16), H + V(14, 18, 13), .32, 6500, lambda P, N: mixc(np.repeat(hx('#2b1a15')[None], len(P), 0), hx('#5a3a2a'), .5 + .5 * wob(P, .9, 2)), 'head')

    def cups(P):
        a = mx(P - H)
        d = np.maximum(norm((a - V(10.6, -1, -.8)) * V(0, 1, 1)) - 4.3, np.abs(a[:, 0] - 11.0) - 1.7) - .5
        return d * .9
    p.add('leather', cups, H + V(-14.5, -7, -7), H + V(14.5, 5, 5), .3, 1300, '#d9cbb0', 'head')
    p.add('felt', lambda P: norm(np.stack([norm((mx(P - H) - V(9.5, -1, -.8)) * V(0, 1, 1)) - 3.6, mx(P - H)[:, 0] - 9.4], -1)) - 1.2, H + V(-12, -7, -7), H + V(12, 5, 5), .35, 900, '#9a3f2c', 'head')
    p.add('leather', lambda P: tube(mx(P - H), [(12.2, .5, -.8, .8), (12.6, 7, -1, .8), (9.0, 14.2, -1.2, .9), (0, 16.6, -1.4, 1.1)], n=12), H + V(-14.5, -1, -4), H + V(14.5, 19, 3), .3, 1000, '#d9cbb0', 'head')
    sleeve(p, 'knit', S, E, W, (5.6, 5.0, 4.7, 3.9), col, tris=1500, end=.95, h=.4, folds=1.1)
    hand(p, W, .98, lambda P, N: np.repeat(sk[None], len(P), 0), tris=1700, h=.26)
    legs(p, 'wool', '#2b3038')
    p.export(f'{OUT}/desk1.glb')


def desk2():
    """asleep on the keyboard since Tuesday"""
    p, H, S, E, W, sk, body, col, top = night('desk2', '#dba88c', '#a4552a', '#c9bfa8', False)
    p.add('cotton.stripe', top, (-22, -7, -15), (22, 50, 17), .42, 3200, col, torsoskin, uv=XUV)

    def beanie(P):
        q = P - H
        d = ell(q, (0, 5.0, -1.8), (9.5, 10.6, 10.2))
        d = smax(d, 3.4 - .20 * q[:, 2] - q[:, 1], .5)
        d = smin(d, norm(np.stack([norm(q * V(1, 0, .95) + V(0, 0, 1.7)) - 9.4, (q[:, 1] - 4.6 + .2 * q[:, 2]) / 1.7], -1)) - 1.1, .4)
        return d + strands(np.arctan2(q[:, 0], q[:, 2] + 1.8), 56, .22)
    p.add('knit', beanie, H + V(-12.5, -1, -14), H + V(12.5, 17.5, 11), .28, 4200, '#8a5b1f', 'head')

    def beard(P):
        q = P - H
        d = ell(q, (0, -8.4, 3.6), (7.6, 6.6, 6.0))
        d = smax(d, -ell(q, (0, -3.2, 9.0), (4.6, 4.2, 5.0)), .8)
        d = smin(d, tube(mx(q), [(8.0, 2.5, 1.0, .8), (8.2, -2.5, 1.6, 1.2), (6.4, -7, 4, 1.6)], n=6), 1.2)
        d = smin(d, tube(mx(q), [(.3, -4.9, 9.2, .8), (2.4, -5.2, 8.6, .95), (4.6, -6.8, 7.0, .4)], n=6), .3)
        return d + strands(np.arctan2(q[:, 0], q[:, 2]) + .1 * np.sin(q[:, 1]), 34, .32)
    p.add('hair', beard, H + V(-11, -17, -4), H + V(11, 5, 12), .28, 4200, lambda P, N: mixc(np.repeat(hx('#9c4f25')[None], len(P), 0), hx('#c97b3f'), .5 + .5 * wob(P * V(1, .3, 1), 1.6, 1)), 'head')
    sleeve(p, 'cotton.stripe', S, E, W, (5.6, 5.0, 4.6, 3.8), col, tris=1500, end=.95, h=.4, folds=1.2)
    hand(p, W, 1.0, lambda P, N: np.repeat(sk[None], len(P), 0), tris=1700, h=.26, fat=1.1)
    legs(p, 'wool', '#3a3a30')
    p.export(f'{OUT}/desk2.glb')


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for a in args:
        if a in globals():
            globals()[a]()
