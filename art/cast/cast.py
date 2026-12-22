"""The four executives. blender -b -P art/cast/cast.py -- marjorie dale anika colin [--fast]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from sculpt import *
from puppet import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
os.makedirs(OUT, exist_ok=True)
Z0 = np.zeros(3)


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
        # soft pulls from the button and under the arms
        w = wob(P, .2, 4)
        k = np.exp(-((P[:, 1] - 22) / 9) ** 2) * step(0, 6, P[:, 2])
        d = d - F(.22 * folds) * np.sin(P[:, 1] * .9 + np.abs(P[:, 0]) * .75 + w * 2) * k
        k = np.exp(-((P[:, 1] - 36) / 7) ** 2) * step(8, 14, np.abs(P[:, 0]))
        d = d - F(.25 * folds) * np.sin(P[:, 1] * 1.0 - np.abs(P[:, 0]) * .8 + w * 2) * k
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
    return p.add(mat, f, (-sh - 9, hem - 1, -19), (sh + 9, sy + 11, 24), h, tris, col, torsoskin), f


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
    return p.add(mat, f, (-x1 if sym else x0 + xoff, y0, -20 if back else -4), (x1 + xoff, y1, 4 if back else 26), h, tris, paint, skin)


def tie(p, body, top, bottom, off, w, paint, tris=1500):
    ty, by = top, bottom
    pts = [(-w * .42, ty), (w * .42, ty), (w, by + 5), (0, by), (-w, by + 5)]

    def f(P):
        d = cloth(poly(P[:, 0], P[:, 1], pts), body(P), off, .7, .25)
        d = d + F(.35) * np.exp(-(P[:, 0] / .5) ** 2) * step(ty - 9, ty - 2, P[:, 1])
        return np.maximum(d, -P[:, 2]) * .85
    p.add('silk', f, (-w - 1, by - 1, 0), (w + 1, ty + 1, 26), .2, tris, paint, torsoskin)
    c, n = surfpoint(body, 0, ty + 1.2)
    c = c + n * (off + .5)

    def g(P):
        q = P - c
        d = box(q, (0, 0, 0), (w * .62, 1.7, 1.0), .7)
        d = smax(d, np.abs(q[:, 0]) - F(w * .5) - q[:, 1] * .28, .4)
        d = d + .12 * np.exp(-((q[:, 0] + q[:, 1] * .3) / .3) ** 2) * step(-.2, -1.4, q[:, 1])
        return d
    p.add('silk', g, c - V(w + 1, 3, 2.5), c + V(w + 1, 3, 2.5), .16, 600, paint, 'chest')


# ------------------------------------------------------------------ Marjorie Voss, chair
def marjorie():
    p = Puppet('marjorie')
    S, E, W = (17.5, 47, -1), (21.5, 21, 7), (17.5, 26, 32)
    eye = (3.45, 0, 6.1)
    rig(p, (0, 53, -2), (0, 81, 2.5), S, E, W, eye, hs=.92, browy=3.2)
    H = p.H
    skin = hx('#dfae93')

    def base(q):
        a = mx(q)
        d = ell(q, (0, 5, -1.6), (8.0, 9.5, 9.8))
        d = smin(d, ell(q, (0, -2.2, 1.0), (6.7, 9.6, 8.0)), 2)
        d = smin(d, ell(q, (0, -9.7, 4.6), (2.7, 2.6, 2.7)), 3.6)
        d = smin(d, ell(a, (4.7, -2.9, 4.9), (2.3, 1.5, 2.5)), 2.2)
        d = smax(d, -ell(a, (7.4, -7.2, 5.0), (1.9, 3.2, 2.6)), 3.0)
        d = smin(d, tube(a, [(0, 2.7, 7.2, .9), (3.2, 3.1, 6.9, 1.1), (6.0, 2.0, 4.6, .8)]), 1.8)
        d = smax(d, -ell(a, (3.5, -.2, 9.0), (2.9, 2.0, 1.7)), 1.2)
        d = smin(d, rcone(q, (0, -6, -2.2), (0, -31, -4.6), 3.9, 4.6), 2.5)
        # two long neck cords
        d = smin(d, tube(a, [(4.4, -9, -1.5, .7), (2.4, -18, .4, .75), (.9, -25, 1.6, .7)]), 1.6)
        return d

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 2.6, 7.4, .75), (0, .2, 8.9, .80), (0, -2.0, 10.3, .92), (0, -4.0, 11.2, 1.05)], n=10)
        d = smin(d, ell(q, (0, -4.3, 11.0), (1.05, .95, 1.25)), .5)
        d = smin(d, ell(a, (1.25, -4.5, 9.4), (.75, .8, 1.25)), .6)
        d = smax(d, -ell(a, (.62, -5.35, 10.1), (.34, .5, .75), rot(20, 0, 0)), .25)
        return d
    M = dict(y=-7.2, W=2.3, ru=.52, rl=.62, gap=.9, out=.7, Ru=2.0, Rl=3.0, chin=-12)

    def paint(q, N, lip):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#c9826c'), .55 * blob(a, (5.2, -3.4, 5.5), (2.4, 1.8, 3)))
        c = mixc(c, hx('#c98a74'), .5 * blob(q, (0, -4.6, 11), (1.6, 1.3, 1.8)))
        c = mixc(c, hx('#b98876'), .45 * blob(a, (3.5, -.8, 7), (3.2, 2.4, 3)))
        c = mixc(c, hx('#e9c3aa'), .5 * step(3, 8, q[:, 1]))
        return mixc(c, hx('#7d2230'), lip)
    sh = shapes(2.3, rest=dict(c=-.22, m=.06, W=2.2), k=.8, cheek=(4.8, -3.6, 5.4), cr=(2.0, 1.7, 2.4))
    face(p, base, nose, eye, 2.12, M, sh, paint, 15000, H + V(-9.5, -31, -13), H + V(9.5, 16, 14), (H[1] - 20, H[1] - 9))
    eyes(p, 2.12, '#6f8792', '#dfae93', lidtint='#8f7f86', open_=(12, 16), lash=.55, roll=-4, lidfat=1.6)
    teeth(p, -6.75, 2.2, 1.0, count=6)
    teeth(p, -8.2, 1.9, .8, lower=True, count=6, bend=.1)
    tongue(p, -8.6, 1.4, 5.0)
    brow(p, [(1.5, 3.7, 8.6, .30), (3.3, 4.7, 8.1, .36), (5.2, 4.7, 6.7, .30), (6.7, 3.6, 5.0, .12)], '#8d8c8e', asym=(0, .25, 0))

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
        d = d + strands(phi, 34, .34, .5 * np.sin(y * .22 + phi * 3)) * (.35 + .65 * fall) + strands(phi, 97, .10, .3 * np.sin(y * .3))
        # the part line
        pl = np.abs(q[:, 0] - crown[0] - .12 * (q[:, 2] - 2))
        d = d + .45 * np.exp(-(pl / .35) ** 2) * step(6, 11, y) * step(-5, 1, q[:, 2])
        # hem: longer at the front, tucked under
        hem = -9.2 - .16 * (q[:, 2] + 2)
        d = smax(d, hem - y, .9)
        win = poly(q[:, 0], y, [(-6.6, -20), (-6.9, -4), (-6.7, 1.5), (-5.2, 5.4), (-1.5, 7.9), (1.9, 9.4), (4.4, 7.6), (6.2, 3.6), (6.9, -3), (6.7, -20)], 1)
        d = smax(d, -np.maximum(win, 1.0 - q[:, 2]), 1.1)
        inner = np.minimum(ell(q, (0, 4.4, -1.6), (7.7, 9.0, 9.4)), rcone(q, (0, 0, -1.2), (0, -16, -1.2), 7.4, 8.6))
        return smax(d, -inner, .6)
    silver = hx('#b9bcc0')

    def hairpaint(P, N):
        q = P - H
        phi = np.arctan2(q[:, 0] - 2, q[:, 2] + 1)
        t = .5 + .5 * np.sin(phi * 17 + 1.3 * np.sin(phi * 5))
        c = mixc(np.repeat(silver[None], len(P), 0), hx('#8b8f96'), t * .55)
        return mixc(c, hx('#dfe2e4'), step(4, 14, q[:, 1]) * .45)
    p.add('hair', hair, H + V(-14, -13, -15), H + V(14, 17, 13), .23, 13000, hairpaint, 'head')
    # pearl and brass earrings, just under the hair
    for s in (1, -1):
        c = H + V(7.4 * s, -10.6, 2.2)
        p.add('brass', lambda P, c=c: np.minimum(ball(P, c + V(0, 1.1, 0), .5), smax(ball(P, c, .95), -(P[:, 1] - c[1] - .1), .1) if False else ball(P, c + V(0, 1.1, 0), .5)), c - 2, c + 2, .16, 200, '#c79a4a', 'head')
        p.add('pearl', lambda P, c=c: ball(P, c - V(0, .2, 0), 1.0), c - 2, c + 2, .2, 300, '#efe6d6', 'head')

    # clothes: bottle green suit, strong shoulders, tall cream collar
    body = trunk(17, 48, (15.0, 9.8), (12.2, 8.8), (15, 11.5), slope=1.2)
    pad = ((15.5, 48.4, -1.2), (6.6, 3.2, 6.2))
    green = noisy('#1f4a3a', .07, .7)
    lin = noisy('#17372c', .04)
    vn = [(-5.4, 60), (-5.2, 52), (-3.4, 40), (0, 27), (3.4, 40), (5.2, 52), (5.4, 60)]
    _, jf = jacket(p, body, 1.4, vn, ((0, 40, -1.5), (0, 62, -3)), (6.0, 6.6), green, 17, 48, pad=pad)
    big = lambda P: smin(body(P), ell(mx(P), *pad), 2.5)
    pattern(p, 'wool', [(.2, 25.5), (5.6, 33), (10.8, 44.0), (8.6, 46.2), (10.2, 48.2), (7.6, 54.5), (5.4, 53.5), (4.6, 47), (3.2, 39.5)], big, 1.45, .6, green, torsoskin, tris=2400, h=.24)
    p.add('cotton', lambda P: body(P) - .2, (-13, 20, -4), (13, 53, 16), .5, 1400, '#e9dfc8', torsoskin)
    # funnel collar with a front slit and a rolled edge
    na, nb = V(0, 49, -1.2), V(0, 63.5, -3.4)
    u = (nb - na) / np.linalg.norm(nb - na)

    def collar(P):
        q = P - na
        t = q @ u
        r = norm(q - t[:, None] * u)
        rr = 6.2 - .9 * step(0, 6, t) + 1.3 * step(8.5, 15, t)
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
    sleeve(p, 'wool', S, E, W, (6.2, 4.9, 4.5, 3.6), green, end=.90, folds=.8)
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
    S, E, W = (22, 45, 0), (28, 19, 8), (21.5, 25, 33)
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
        d = smin(d, ell(a, (6.6, -4.2, 5.4), (3.2, 2.7, 3.2)), 2.5)
        d = smin(d, tube(a, [(0, 2.5, 8.2, 1.0), (3.5, 2.9, 7.8, 1.3), (6.8, 1.6, 5.4, .9)]), 1.8)
        d = smax(d, -ell(a, (3.5, -.1, 10.4), (2.5, 1.7, 1.6)), 1.1)
        # chin dimple, thick neck with a fold
        d = smax(d, -ell(q, (0, -10.4, 9.0), (.45, .9, .9)), .8)
        d = smin(d, rcone(q, (0, -7, -1.8), (0, -28, -5), 8.0, 8.6), 3)
        d = smin(d, ell(q, (0, -13.4, 2.4), (7.0, 2.6, 5.2)), 1.6)
        return smin(d, ear(a, (9.4, -1.6, -1.2), 1.0, yaw=-18, tilt=-8), .7)

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 1.6, 8.6, 1.0), (0, -.8, 9.8, 1.25), (0, -2.6, 10.9, 1.7)], n=8)
        d = smin(d, ell(q, (0, -3.0, 11.2), (2.15, 1.75, 1.95)), .8)
        d = smin(d, ell(a, (1.9, -3.4, 9.7), (1.15, 1.1, 1.4)), .6)
        d = smax(d, -ell(a, (.95, -4.55, 10.6), (.5, .5, .8), rot(20, 0, 0)), .3)
        return d
    M = dict(y=-7.3, W=4.9, ru=.50, rl=.72, gap=1.1, out=.65, Ru=2.0, Rl=3.2, chin=-12)

    def paint(q, N, lip):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#c4492f'), .85 * blob(q, (0, -3.0, 11.4), (2.6, 2.0, 2.6)))
        c = mixc(c, hx('#c9583c'), .75 * blob(a, (6.6, -3.8, 6.6), (3.4, 2.6, 3.4)))
        c = mixc(c, hx('#c4553c'), .6 * blob(q, (0, 6.5, 6), (6, 2.6, 5)) + .7 * blob(a, (10.2, -1, -1), (1.6, 4, 3)))
        # the ghost of his sunglasses
        gl = poly(a[:, 0], q[:, 1], [(.7, 1.9), (6.6, 2.1), (6.5, -1.2), (4.6, -2.6), (2.2, -2.3), (1.0, -.6)], 2)
        gl = np.minimum(gl, box(a, (8, .8, 3), (4, .4, 6), .3))
        gl = np.minimum(gl, box(q, (0, 1.2, 9), (1.4, .4, 3), .3))
        c = mixc(c, hx('#eab391'), .85 * step(.35, -.35, gl) * step(-1, 2, q[:, 2]))
        c = mixc(c, hx('#b98467'), .28 * blob(q, (0, -10, 6), (7.5, 2.6, 6)))
        return mixc(c, hx('#a8493c'), lip * .85)
    ck = ((6.4, -4.2, 6.6), (2.8, 2.0, 3.0))
    sh = shapes(4.9, rest=dict(W=5.3, c=.75, m=-.35, brush=((ck[0], ck[1], (.15, .3, .3)),)), k=1.15, cheek=ck[0], cr=ck[1],
                extra=dict(smile=dict(W=6.4, c=1.5, m=-.7), grin=dict(W=6.9, c=1.7, m=-.5, u=.55, l=1.55, pw=3.4, jaw=4), frown=dict(W=4.7, c=-.9, m=.45),
                           open=dict(W=5.2, u=.6, l=2.6, jaw=12, c=.3), wide=dict(W=6.2, u=.5, l=1.0, c=.8, jaw=4), small=dict(W=3.2, u=.3, l=.45), round=dict(W=2.7, u=1.0, l=1.4, pr=.8, jaw=7),
                           smirk=dict(W=5.6, cL=1.6, cR=.3, x=.4), press=dict(W=4.8, c=.1)))
    face(p, base, nose, eye, 1.78, M, sh, paint, 16000, H + V(-13.5, -28, -13), H + V(13.5, 13, 15), (H[1] - 19, H[1] - 9))
    eyes(p, 1.78, '#4f86a8', '#dfa07d', lidtint='#d08a68', open_=(30, 14), roll=5, lidfat=.8, pupil=.46, irisr=.66)
    teeth(p, -6.65, 6.0, 1.75, count=8, bend=.045, tris=1600, inset=1.0, dep=.8)
    teeth(p, -8.9, 5.2, 1.3, lower=True, count=8, bend=.04, inset=1.3)
    tongue(p, -9.2, 2.6, 5.6)
    brow(p, [(1.3, 3.0, 9.7, .52), (3.4, 4.0, 9.3, .66), (5.6, 3.9, 7.7, .52), (7.2, 2.7, 5.7, .2)], noisy('#c98f45', .12, 3), asym=(0, .3, 0), depth=.7, fuzz=.09)

    # swept pompadour: fat combed locks from the part up and over
    locks = []
    for i, z in enumerate(np.linspace(7.8, -8.5, 9)):
        k = i / 8
        top = 13.6 - 3.6 * k ** 1.5
        locks.append(curve([(7.4 - .3 * i * .2, 4.6 - .5 * k, z * .72 - .4, .9), (5.4, 9.2 - k, z + .9, 1.75), (.6, top, z + 1.8 * (1 - k), 2.35), (-4.8, top - 1.2, z + 1.1 * (1 - k), 2.2), (-8.6, 7.9 - k, z * .9, 1.6), (-9.7, 4.4, z * .75 - .6, .7)], 14))

    def hair(P):
        q = P - H
        w = q + np.stack([0 * q[:, 0], .25 * np.sin(q[:, 0] * .5 + q[:, 2]), .5 * np.sin(q[:, 0] * .35)], -1).astype(F)
        d = None
        for L in locks:
            e = tube(w, L, smooth=False)
            d = e if d is None else smin(d, e, .55)
        cap = smax(ell(q, (0, 3.2, -1.0), (9.5, 8.9, 10.2)), 3.6 + .30 * np.maximum(q[:, 2] - 1, 0) - q[:, 1] - 5.2 * step(3.0, -4, q[:, 2]) - 1.2 * step(2, -1, q[:, 2]), .5)
        side = q[:, 1] * .8 + q[:, 2] * .9
        cap = cap + F(.13) * (1 - np.sqrt(np.abs(np.sin(side * 2.3 + .4 * np.sin(q[:, 1])))))
        d = smin(d, cap, .8)
        g = np.abs(np.sin((q[:, 2] * 2.6 + .5 * np.sin(q[:, 0] * .5)) * 1.7))
        return d + F(.12) * (1 - np.sqrt(g)) * step(4, 8, q[:, 1])
    gold = hx('#c08a3e')

    def hairpaint(P, N):
        q = P - H
        t = .5 + .5 * np.sin(q[:, 2] * 3.1 + .7 * np.sin(q[:, 0] * .6))
        c = mixc(np.repeat(gold[None], len(P), 0), hx('#8b5a22'), .55 * t)
        c = mixc(c, hx('#e0b463'), .55 * step(7, 14, q[:, 1]))
        return mixc(c, hx('#8f6c48'), .8 * step(3.5, -1, q[:, 1]))
    p.add('hair', hair, H + V(-13, -7, -13), H + V(13, 19, 14), .24, 11000, hairpaint, 'head')

    # shirt, braces, loud tie, big belly
    body = trunk(21, 45, (19.5, 13.0), (19.5, 15.5), (19, 14), belly=((0, 17, 5.5), (18.0, 14.5, 14.0)), slope=2.4)

    def cloth_(P):
        d = body(P) - .5
        w = wob(P, .2, 3)
        k = np.exp(-((P[:, 1] - 33) / 6) ** 2) * step(9, 18, np.abs(P[:, 0]))
        d = d - .35 * np.sin(P[:, 1] * .9 - np.abs(P[:, 0]) * .8 + 2 * w) * k
        b = np.exp(-(P[:, 0] / 5.) ** 2) * step(2, 6, P[:, 2])
        d = d - .14 * np.sin(P[:, 1] * 1.05 + np.abs(P[:, 0]) * .5) * b
        d = smax(d, -np.maximum(np.maximum(np.abs(np.abs(P[:, 0]) - 1.7) - .07, 2 - P[:, 2]), -(d + .3)), .12)
        return smax(d, -rcone(P, (0, 40, 0), (0, 60, -1), 8.2, 9.0), .5)

    def stripe(P, N):
        c = np.repeat(hx('#c9dbe6')[None], len(P), 0)
        return c
    p.add('cotton', cloth_, (-30, -6, -18), (30, 56, 24), .34, 8500, stripe, torsoskin)
    # collar: stand and two wings
    na, nb = V(0, 46, 0), V(0, 55, -1.5)
    ring(p, 'cotton', na, nb, 9.1, 8.9, .6, '#dce8ee', 'chest', tris=1300, h=.26, extra=lambda P, d: smax(d, -np.maximum(np.abs(P[:, 0]) - .5 - .5 * np.maximum(P[:, 1] - 49.5, 0), -P[:, 2]), .3))
    big = lambda P: np.minimum(body(P), rcone(P, (0, 44, 0), (0, 56, -1.5), 9.1, 8.9))
    pattern(p, 'cotton', [(.9, 50.5), (4.5, 55.2), (9.5, 57.0), (10.4, 52.5), (8.2, 45.6), (6.2, 43.0)], big, .9, .5, '#dce8ee', 'chest', tris=1100, soft=0)

    def tiepaint(P, N):
        t = (P[:, 0] * .8 + P[:, 1]) / 3.1
        f = t - np.floor(t)
        c = np.where((f < .5)[:, None], hx('#d9691e'), hx('#1d6a66'))
        c = np.where(((f > .5) & (f < .58) | (f > .92))[:, None], hx('#f2d27a'), c)
        s = (P[:, 0] * .8 - P[:, 1] * .55) / 2.4
        g = s - np.floor(s)
        return np.where((((f - .25) / .11) ** 2 + ((g - .5) / .14) ** 2 < 1)[:, None], hx('#f2d27a'), c)
    tie(p, body, 48.5, 12, 1.1, 4.3, tiepaint, 2600)
    pattern(p, 'leather', [(10.2, -4), (13.4, -4), (12.8, 30), (11.6, 49), (8.6, 50), (9.8, 30)], body, .75, .4, '#5b2417', torsoskin, tris=1500, soft=0)
    for s in (1, -1):
        c, n = surfpoint(lambda P: body(P) - 1.25, 11.6 * s, 13)
        p.add('brass', lambda P, c=c: box(P, c, (2.1, 1.5, .35), .3), c - 3, c + 3, .2, 260, '#c0913f', 'spine')
    sleeve(p, 'cotton', S, E, W, (8.0, 6.9, 6.4, 5.7), stripe, end=.30, folds=1.0)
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
    p.add('skin', forearm, np.minimum(E, W) - 7.5, np.maximum(E, W) + 7.5, .36, 1500, lambda P, N: mixc(np.repeat(hx('#d6805c')[None], len(P), 0), hx('#c4583c'), .5 * step(-1, 1, N[:, 1])), 'foreL', mirror=True)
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
    S, E, W = (14.2, 42.5, -.5), (18.5, 19, 7), (14.5, 24, 30)
    eye = (3.95, 0, 5.9)
    rig(p, (0, 47, -1), (0, 70, 4), S, E, W, eye, hs=.86, browy=3.6)
    H = p.H
    skin = hx('#8a5437')

    def base(q):
        a = mx(q)
        d = ell(q, (0, 4.2, -1.4), (8.3, 8.6, 9.4))
        d = smin(d, ell(q, (0, -2.4, 1.2), (7.0, 7.9, 7.4)), 2.5)
        d = smin(d, ell(q, (0, -9.0, 5.0), (2.0, 2.0, 2.2)), 3.8)
        d = smin(d, ell(a, (4.9, -3.4, 4.8), (2.3, 1.8, 2.5)), 2.2)
        d = smin(d, tube(a, [(0, 2.9, 7.2, .7), (3.6, 3.3, 6.6, .8), (6.4, 2.0, 4.0, .6)]), 1.8)
        d = smax(d, -ell(a, (4.0, -.2, 8.9), (3.0, 2.3, 1.7)), 1.3)
        d = smin(d, rcone(q, (0, -6, -2.0), (0, -26, -5), 3.5, 4.1), 2.5)
        return smin(d, ear(a, (7.5, -1.6, -1.6), .78, yaw=-15, tilt=-8), .5)

    def nose(q):
        a = mx(q)
        d = tube(q, [(0, 1.8, 7.4, .55), (0, -.8, 8.7, .62), (0, -3.0, 9.9, .85)], n=8)
        d = smin(d, ell(q, (0, -3.5, 9.9), (1.15, .95, 1.1)), .6)
        d = smin(d, ell(a, (1.2, -3.75, 8.8), (.8, .72, 1.05)), .5)
        return smax(d, -ell(a, (.6, -4.4, 9.3), (.34, .4, .6), rot(20, 0, 0)), .22)
    M = dict(y=-6.5, W=2.7, ru=.60, rl=.78, gap=.95, out=.75, Ru=2.0, Rl=2.8, chin=-10.6)

    def paint(q, N, lip):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#a35a3f'), .6 * blob(a, (5.2, -3.4, 5.5), (2.4, 1.8, 3)))
        c = mixc(c, hx('#9a5a3e'), .5 * blob(q, (0, -3.6, 10), (1.6, 1.2, 1.6)))
        c = mixc(c, hx('#6f3d29'), .5 * blob(a, (3.9, -.4, 6.5), (3.0, 2.4, 3)))
        c = mixc(c, hx('#9c6446'), .5 * blob(q, (0, 6, 7), (4, 3, 4)))
        return mixc(c, hx('#8b3440'), lip)
    sh = shapes(2.7, rest=dict(W=2.7, c=.02, m=0), k=.95, cheek=(4.9, -3.7, 5.2), cr=(2.0, 1.7, 2.2))
    face(p, base, nose, eye, 2.35, M, sh, paint, 15000, H + V(-10.5, -26, -13), H + V(10.5, 14, 13), (H[1] - 17, H[1] - 8))
    eyes(p, 2.35, '#5a3216', '#7d4a31', lidtint='#5c3022', open_=(30, 24), lash=.45, roll=4, pupil=.5, irisr=.64)
    teeth(p, -5.95, 2.8, 1.15, count=6)
    teeth(p, -7.7, 2.3, .9, lower=True, count=6, bend=.1)
    tongue(p, -8.1, 1.6, 4.6)
    brow(p, [(1.7, 4.6, 8.0, .34), (3.8, 5.7, 7.5, .42), (6.0, 5.5, 5.8, .32), (7.4, 4.2, 3.9, .12)], '#1d1310', asym=(0, .5, 0))

    # big round glasses
    gc = [H + V(s * 4.15, -.25, 9.6) for s in (1, -1)]
    gn = [V(s * .20, -.05, 1) / np.linalg.norm([.20, .05, 1]) for s in (1, -1)]

    def frame(P):
        d = np.full(len(P), 1e3, F)
        for c, n in zip(gc, gn):
            q = P - c
            t = q @ n.astype(F)
            r = norm(q - t[:, None] * n.astype(F))
            d = np.minimum(d, norm(np.stack([(r - 4.0) / 1.0, t / 1.25], -1)) - .38)
        q = P - H
        d = smin(d, tube(q, [(-.62, .7, 9.75), (0, 1.15, 10.0), (.62, .7, 9.75)], .30, n=6), .25)
        a = mx(q)
        d = smin(d, tube(a, [(8.0, .7, 8.6, .36), (8.9, .8, 6.8, .30), (8.9, .5, 1.0, .26), (8.5, -.4, -2.2, .3)], n=10), .25)
        return d
    p.add('horn', frame, H + V(-10.5, -5.5, -4), H + V(10.5, 5, 11.5), .17, 6000, lambda P, N: mixc(np.repeat(hx('#3a1c0e')[None], len(P), 0), hx('#8a4a1c'), .5 + .5 * wob(P, 1.6, 2)), 'head')
    for c, n in zip(gc, gn):  # lenses, slightly domed
        v, t = lathe([(1e-4, .25), (1.3, .23), (2.6, .15), (3.85, 0)], 40)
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
        line = poly(a[:, 0], q[:, 1], [(0, 8.4), (3.5, 8.2), (6.3, 6.2), (7.6, 3.2), (8.1, .5), (8.2, -20), (0, -20)], 1)
        d = smax(d, -np.maximum(line, -1.5 - q[:, 2]), .55)
        d = smax(d, -np.maximum(ell(a, (9, -3, -.8), (3.5, 4.4, 3.0)), -9), .5)
        d = smax(d, -7.5 - q[:, 1] + .3 * q[:, 2], .7)
        # combed lines converge on the bun
        v = q - bun
        phi = np.arctan2(v[:, 0], v[:, 2] * .8 + 0 * v[:, 1])
        psi = np.arctan2(np.sqrt(v[:, 0] ** 2 + v[:, 2] ** 2), -v[:, 1])
        d = d + strands(phi, 44, .26, .5 * np.sin(psi * 4)) * step(2.0, 5, norm(v)) + strands(phi, 120, .06)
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
    p.add('hair', hair, H + V(-11.5, -10, -14), H + V(11.5, 20, 11), .22, 12000, hairpaint, 'head')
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
    na, nb = V(0, 43.5, -.6), V(0, 54.0, -2.6)

    def roll(P):
        q = P - na
        u = (nb - na) / np.linalg.norm(nb - na)
        t = q @ u
        r = norm(q - t[:, None] * u)
        az = np.arctan2(P[:, 0], P[:, 2] + 1)
        rr = 5.4 - .6 * step(0, 5, t)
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
    sleeve(p, 'knit', S, E, W, (5.4, 4.5, 4.2, 3.4), mus, end=.88, folds=1.25, puff=.2)
    f_ = (V(*W) - V(*E)) / np.linalg.norm(V(*W) - V(*E))
    az = lambda P: np.arctan2(P[:, 0] - W[0], P[:, 1] - W[1])
    ring(p, 'knit', V(*W) - f_ * 5.2, V(*W) - f_ * .2, 3.45, 2.95, .8, noisy('#b97d17', .05), 'foreL', mirror=True, tris=1500, extra=lambda P, d: d + strands(az(P), 30, .16))
    hand(p, W, .86, lambda P, N: handpaint(P, N, W, .86, skin, hx('#a35a3f'), hx('#b9785a')), fat=.86)
    legs(p, 'wool', '#2b2f38', w=7, r=7.0)
    p.export(f'{OUT}/anika.glb')


# ------------------------------------------------------------------ Colin Webb, finance
def colin():
    p = Puppet('colin')
    S, E, W = (14.5, 39.5, 2), (19.5, 16.5, 8), (15.5, 23.5, 30)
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
        for y, w in ((6.0, 4.0), (7.5, 3.6), (9.0, 2.6)):
            d = smax(d, -tube(q, [(-w, y - .3, 7.0 - (y - 6) * .42 - .3), (-w * .4, y + .15, 7.9 - (y - 6) * .5), (w * .4, y - .1, 7.9 - (y - 6) * .5), (w, y - .4, 7.0 - (y - 6) * .42 - .3)], .17, n=9), .35)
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

    def paint(q, N, lip):
        a = mx(q)
        c = np.repeat(skin[None], len(q), 0)
        c = mixc(c, hx('#c98468'), .75 * blob(q, (0, -5.3, 10.4), (1.9, 1.6, 2)))
        c = mixc(c, hx('#9a6a6c'), .62 * blob(a, (3.4, -2.6, 7), (2.4, 1.1, 2.4)))
        c = mixc(c, hx('#b98774'), .4 * blob(a, (3.4, .6, 6.6), (2.8, 1.8, 3)))
        c = mixc(c, hx('#cf8a72'), .7 * blob(a, (8.6, 0, -2), (1.8, 4.5, 3)))
        st = step(-4.8, -7.6, q[:, 1]) * step(-13.2, -11.2, q[:, 1]) * step(-2, 2, q[:, 2])
        c = mixc(c, hx('#a08a7c'), .55 * st * (.85 + .15 * wob(q, 9, 2)))
        c = mixc(c, hx('#e2c0a2'), .5 * step(6, 13, q[:, 1]))
        return mixc(c, hx('#ad7060'), lip * .8)
    sh = shapes(2.7, rest=dict(W=2.8, c=-.35, m=.12), k=.9, cheek=(4.2, -3.8, 5.0), cr=(1.9, 1.6, 2.2), extra=dict(frown=dict(c=-1.1, m=.35), smile=dict(c=.45, m=-.2, W=3.3)))
    face(p, base, nose, eye, 2.2, M, sh, paint, 16000, H + V(-12, -23, -15), H + V(12, 17, 13), (H[1] - 15, H[1] - 7))
    eyes(p, 2.2, '#7d7a5a', '#cda084', lidtint='#a87a72', open_=(8, 20), roll=-9, lidfat=1.8, pupil=.4, irisr=.56, white='#f0e4d4')
    teeth(p, -7.1, 2.7, 1.0, count=6, col='#e4d6b4')
    teeth(p, -8.6, 2.3, .8, lower=True, count=6, bend=.1, col='#e4d6b4')
    tongue(p, -9.0, 1.6, 4.2)
    brow(p, [(1.4, 3.9, 7.9, .26), (3.2, 4.2, 7.7, .34), (5.0, 3.4, 6.2, .30), (6.3, 2.2, 4.4, .14)], '#6d5a48', asym=(0, -.2, 0), fuzz=.10)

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
        d = smin(d, a[:, 0] * 0 + tube(a, [(7.0, 5.0, 1.6, .55), (7.35, 1.5, 2.2, .6), (7.2, -2.6, 2.4, .35)], n=8), .5)
        for i, z in enumerate((4.2, 2.2, .1, -2.2, -4.6)):
            y = 15.55 - .06 * (z + 1.6) ** 2
            r = .34 + .07 * (i % 2)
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
    pad = ((14.8, 39.6, 3.2), (6.2, 3.4, 5.8))
    grey = noisy('#6b7076', .06, .7)
    vn = [(-7.4, 56), (-6.8, 45), (-4.4, 34), (0, 20), (4.4, 34), (6.8, 45), (7.4, 56)]
    _, jf = jacket(p, body, 2.1, vn, ((0, 33, 2.5), (0, 54, 4)), (7.0, 8.2), grey, 14.5, 40, pad=pad, folds=1.9)
    big = lambda P: smin(body(P), ell(mx(P), *pad), 2.5)
    pattern(p, 'wool', [(.2, 18.5), (5.2, 25.5), (10.4, 35.5), (8.4, 37.6), (10.6, 40.0), (8.9, 47.5), (6.6, 47), (6.0, 41.5), (4.0, 33)], big, 2.1, .6, grey, torsoskin, tris=2400, h=.24)
    p.add('cotton', lambda P: body(P) - .4, (-12, 12, -2), (12, 45, 20), .5, 1300, '#d8d3c4', torsoskin)
    na, nb = V(0, 40.5, 4.5), V(0, 48.0, 6.4)
    ring(p, 'cotton', na, nb, 5.9, 5.7, .45, '#ddd8ca', 'chest', tris=1200, h=.22, extra=lambda P, d: smax(d, -np.maximum(np.abs(P[:, 0]) - .3 - .35 * np.maximum(P[:, 1] - 43.5, 0), 4 - P[:, 2]), .3))
    cone = lambda P: np.minimum(body(P), rcone(P, na, nb, 5.9, 5.7))
    pattern(p, 'cotton', [(.5, 43.4), (3.0, 47.0), (6.2, 48.8), (6.9, 45.0), (5.2, 39.0), (3.6, 36.8)], cone, .7, .42, '#ddd8ca', 'chest', tris=900, soft=0)
    tp = lambda P, N: np.where(((np.floor((P[:, 1] - P[:, 0]) / 1.6) % 4) == 0)[:, None], hx('#9a8d74'), hx('#5a2a2c'))
    tie(p, body, 40.6, 10, .8, 2.5, tp, 1300)
    # breast pocket with pens
    pattern(p, 'wool', [(5.6, 29.6), (10.4, 30.4), (10.3, 31.8), (5.5, 31.0)], big, 2.2, .5, grey, torsoskin, tris=300, sym=False, soft=0)
    for i, (x, col) in enumerate(((7.0, '#1c3f8a'), (8.6, '#8a1f1c'))):
        c, n = surfpoint(lambda P: big(P) - 2.5, x, 31.8)
        p.add('lacquer', lambda P, c=c: np.minimum(rcone(P, c - V(0, 2, .2), c + V(.15, 1.9, -.2), .42, .40), box(P, c + V(.1, .8, .5), (.13, 1.0, .12), .1)), c - 3, c + 3.2, .14, 300, col, 'chest')
    c2, n2 = surfpoint(jf, 2.2, 17.5)
    button(p, 'horn', c2 + n2 * .25, 1.1, n2, '#2c2a2a', 'spine')
    sleeve(p, 'wool', S, E, W, (6.4, 5.4, 5.2, 4.5), grey, end=1.02, folds=1.7)
    f_ = (V(*W) - V(*E)) / np.linalg.norm(V(*W) - V(*E))
    ring(p, 'cotton', V(*W) - f_ * 3, V(*W) + f_ * 1.6, 3.2, 3.35, .4, '#ddd8ca', 'foreL', mirror=True, tris=700)
    hand(p, W, .95, lambda P, N: handpaint(P, N, W, .95, skin, hx('#c98a72'), hx('#dcb9a0')), fat=.80)
    legs(p, 'wool', '#5c6167', w=7.2, r=7.4)
    p.export(f'{OUT}/colin.glb')


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for a in args:
        if a in globals():
            globals()[a]()
