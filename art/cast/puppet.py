"""Shared puppet construction: rig, face with replacement-style mouth morphs, eyes, lids, hands, sleeves, export."""
import json, struct, time
import numpy as np
from sculpt import *


def hx(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)


def mixc(a, b, t):
    t = np.asarray(t)[:, None]
    return a * (1 - t) + b * t


def blob(P, c, r):
    """soft 0..1 spot"""
    r = np.broadcast_to(np.asarray(r, F), (3,))
    return np.exp(-(((P - V(*c)) / r) ** 2).sum(-1))


def col_const(c):
    return lambda P, N: c


class Puppet:
    def __init__(s, id):
        s.id, s.bones, s.parts, s.sdfs, s.extra = id, {}, [], [], {}
        s.t0 = time.time()

    def bone(s, name, parent, pos):
        s.bones[name] = (parent, np.asarray(pos, float))

    def pos(s, n):
        return s.bones[n][1]

    def log(s, *a):
        print(f'[{s.id} {time.time() - s.t0:5.1f}s]', *a, flush=True)

    # -------------------------------------------------------------- adding geometry
    def raw(s, mat, v, n, t, paint, skin, uv=None, morph=None, ao=None, face=False):
        c = np.asarray(paint(v, n) if callable(paint) else np.repeat(hx(paint)[None], len(v), 0), F)
        if isinstance(skin, str):
            skin = {skin: np.ones(len(v), F)}
        elif callable(skin):
            skin = skin(v)
        s.parts.append(dict(mat=mat, v=v, n=n, t=t, c=c, skin=skin, uv=uv if uv is not None else np.zeros((len(v), 2), F), morph=morph or {}, ao=ao, face=face))
        return s.parts[-1]

    def add(s, mat, f, lo, hi, h, tris, paint, skin, density=None, uv=None, ao=True, mirror=False):
        v, n, t = sculpt(f, lo, hi, h, tris, density)
        if ao:
            s.sdfs.append((f, np.array(lo, F), np.array(hi, F)))
        s.log(mat, len(v), 'v', len(t), 't')
        p = s.raw(mat, v, n, t, paint, skin, uv(v) if uv else None)
        if mirror:
            m = V(-1, 1, 1)
            sk = {(k[:-1] + 'R' if k.endswith('L') else k): w for k, w in p['skin'].items()}
            s.parts.append(dict(p, v=v * m, n=n * m, t=t[:, ::-1], skin=sk))
            if ao:
                s.sdfs.append((lambda P, f=f: f(P * m), np.array([-hi[0], lo[1], lo[2]], F), np.array([-lo[0], hi[1], hi[2]], F)))
        return p

    def bake_ao(s):
        for p in s.parts:
            if p['ao'] is not None:
                continue
            v, n = p['v'], p['n']
            occ = np.zeros(len(v), F)
            buried = np.zeros(len(v), bool)
            for dist, w in ((.35, .30), (.9, .35), (2.0, .38), (4.5, .34)):
                q = v + n * F(dist)
                d = np.full(len(v), dist, F)
                for f, lo, hi in s.sdfs:
                    m = ((q > lo - dist) & (q < hi + dist)).all(1)
                    if m.any():
                        d[m] = np.minimum(d[m], evalc(f, q[m]))
                if dist < .4:
                    buried = d < -.15
                occ += w * np.clip((dist - d) / dist, 0, 1.25)
            a = np.where(buried, .62, np.clip(1 - occ, .16, 1)).astype(F)
            if p['mat'] == 'face':  # no dirty line along the hair edge
                a = np.maximum(a, .66 * step(1.5, 4, v[:, 1] - F(s.H[1])))
            if p['mat'] in ('face', 'skin', 'hair'):  # even out what thin triangles pick up
                t = p['t']
                e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
                n_ = np.bincount(e.ravel(), minlength=len(v)) + 1e-6
                for _ in range(4 if p['mat'] == 'face' else 2):
                    m = np.bincount(e[:, 0], a[e[:, 1]], len(v)) + np.bincount(e[:, 1], a[e[:, 0]], len(v))
                    a = a * .4 + .6 * m / n_
            p['ao'] = a.astype(F)
        s.log('ao')

    # -------------------------------------------------------------- glb
    def export(s, path):
        s.bake_ao()
        names = list(s.bones)
        ji = {n: i for i, n in enumerate(names)}
        buf = bytearray()
        views, accs = [], []

        def acc(a, ctype, typ, target=None, mm=False, normalized=False):
            a = np.ascontiguousarray(a)
            while len(buf) % 4:
                buf.append(0)
            views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': target} if target else {})})
            buf.extend(a.tobytes())
            d = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a), 'type': typ}
            if typ == 'SCALAR':
                d['count'] = a.size
            if mm:
                d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
            if normalized:
                d['normalized'] = True
            accs.append(d)
            return len(accs) - 1
        q = lambda x: (np.round(np.asarray(x, float) / 100 * 16384) / 16384).astype(F)
        groups = {}
        for p in s.parts:
            groups.setdefault((p['mat'], p['face']), []).append(p)
        meshes, mats, nodes = [], [], []
        tot = 0
        for (mat, isface), ps in groups.items():
            v = np.concatenate([p['v'] for p in ps])
            n = np.concatenate([p['n'] for p in ps])
            n = n / (norm(n)[:, None] + 1e-9)
            c = np.concatenate([p['c'] for p in ps])
            c = np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
            ao = np.concatenate([np.broadcast_to(np.asarray(p['ao'], F), (len(p['v']),)) for p in ps])
            c = np.concatenate([np.clip(c, 0, 1), ao[:, None]], 1)
            uv = np.concatenate([p['uv'] for p in ps]).astype(F)
            W = np.zeros((len(v), len(names)), F)
            o = 0
            tr = []
            for p in ps:
                for b, w in p['skin'].items():
                    W[o:o + len(p['v']), ji[b]] += w
                tr.append(p['t'] + o)
                o += len(p['v'])
            tr = np.concatenate(tr)
            tot += len(tr)
            J = np.argsort(-W, 1)[:, :4]
            w = np.take_along_axis(W, J, 1)
            w = w / w.sum(1, keepdims=True)
            wi = np.round(w * 255).astype(int)
            wi[:, 0] += 255 - wi.sum(1)
            J = np.where(wi > 0, J, 0)
            at = {'POSITION': acc(q(v), 5126, 'VEC3', 34962, True), 'NORMAL': acc(n.astype(F), 5126, 'VEC3', 34962),
                  'COLOR_0': acc(np.round(c * 65535).astype(np.uint16), 5123, 'VEC4', 34962, normalized=True),
                  'JOINTS_0': acc(J.astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': acc(wi.astype(np.uint8), 5121, 'VEC4', 34962, normalized=True)}
            if np.abs(uv).max() > 0:
                at['TEXCOORD_0'] = acc(uv, 5126, 'VEC2', 34962)
            prim = {'attributes': at, 'indices': acc(tr.astype(np.uint32).reshape(-1), 5125, 'SCALAR', 34963), 'material': len(mats)}
            mesh = {'name': mat + ('_face' if isface else ''), 'primitives': [prim]}
            keys = list(dict.fromkeys(k for p in ps for k in p['morph']))
            if keys:
                prim['targets'] = []
                for k in keys:
                    dp = np.concatenate([p['morph'][k][0] if k in p['morph'] else np.zeros_like(p['v']) for p in ps])
                    dn = np.concatenate([p['morph'][k][1] if k in p['morph'] else np.zeros_like(p['v']) for p in ps])
                    dp = np.where(norm(dp)[:, None] < .004, 0, dp)
                    dn = np.where(norm(dn)[:, None] < .02, 0, dn)
                    prim['targets'].append({'POSITION': acc(q(dp), 5126, 'VEC3', 34962, True), 'NORMAL': acc((np.round(dn * 256) / 256).astype(F), 5126, 'VEC3', 34962)})
                mesh['extras'] = {'targetNames': keys}
                mesh['weights'] = [0] * len(keys)
            mats.append({'name': mat, 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': .7}})
            meshes.append(mesh)
        for b in names:
            par, pos = s.bones[b]
            pp = s.bones[par][1] if par else np.zeros(3)
            nodes.append({'name': b, 'translation': ((pos - pp) / 100).tolist()})
        for i, b in enumerate(names):
            ch = [ji[c] for c in names if s.bones[c][0] == b]
            if ch:
                nodes[i]['children'] = ch
        ibm = np.repeat(np.eye(4, dtype=F)[None], len(names), 0)
        for i, b in enumerate(names):
            ibm[i, 3, :3] = -s.bones[b][1] / 100
        skin = {'joints': list(range(len(names))), 'inverseBindMatrices': acc(ibm.reshape(-1, 16), 5126, 'MAT4'), 'skeleton': 0}
        roots = [0]
        for i, m in enumerate(meshes):
            nodes.append({'name': s.id + '_' + m['name'], 'mesh': i, 'skin': 0})
            roots.append(len(nodes) - 1)
        nodes.append({'name': s.id, 'children': roots, 'extras': s.extra})
        while len(buf) % 4:
            buf.append(0)
        g = {'asset': {'version': '2.0', 'generator': 'wrong-meeting cast'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes,
             'materials': mats, 'skins': [skin], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
        js = json.dumps(g, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as fh:
            fh.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
        s.log('wrote', path, tot, 'tris', len(buf) // 1024, 'KB raw')


# ------------------------------------------------------------------ rig
# hand local frame: wrist origin, +z fingers, +y back of hand, thumb towards -x (for the +x hand)
FINGERS = [((-2.35, .15, 7.6), (-2.6, .35, 11.0), (-2.6, -.7, 14.0)), ((.05, .3, 8.0), (.1, .55, 11.8), (.1, -.6, 15.0)), ((2.4, .1, 7.3), (2.8, .25, 10.5), (2.95, -.8, 13.2)),
           ((-2.7, -.6, 2.4), (-5.0, -.9, 5.6), (-5.7, -1.2, 8.7))]


def rig(p, neck, head, S, E, W, eye, chest=30, hs=1.0, browy=3):
    """neck: neck base, head: eye-line centre, S/E/W: shoulder, elbow, wrist of the +x arm, eye: offset of +x eye from head."""
    p.H = V(*head)
    p.bone('hips', None, (0, 0, 0))
    p.bone('spine', 'hips', (0, 12, 0))
    p.bone('chest', 'spine', (0, chest, 0))
    p.bone('neck', 'chest', neck)
    p.bone('head', 'neck', (0, head[1] - 7.5, head[2] - 2))
    p.bone('jaw', 'head', (0, head[1] - 3, head[2] - 1))
    for s, n in ((1, 'L'), (-1, 'R')):
        m = np.array([s, 1, 1])
        e = np.asarray(head) + np.asarray(eye) * m
        for b in ('eye', 'lidU', 'lidD'):
            p.bone(b + n, 'head', e)
        p.bone('browI' + n, 'head', e + [-1.5 * s, browy, 1])
        p.bone('browO' + n, 'head', e + [1.5 * s, browy, 0])
        S_, E_, W_ = np.asarray(S) * m, np.asarray(E) * m, np.asarray(W) * m
        p.bone('clav' + n, 'chest', (S_[0] * .2, S_[1], S_[2]))
        p.bone('arm' + n, 'clav' + n, S_)
        p.bone('fore' + n, 'arm' + n, E_)
        p.bone('hand' + n, 'fore' + n, W_)
        for i, (a, b, c) in enumerate(FINGERS):
            p.bone(f'f{i}a' + n, 'hand' + n, W_ + np.asarray(a) * hs * m)
            p.bone(f'f{i}b' + n, f'f{i}a' + n, W_ + np.asarray(b) * hs * m)


def hand(p, W, hs, paint, tris=4200, fat=1.0, h=.2, arm=None, lo=None):
    """arm: a bare forearm to model in one piece with the hand"""
    W = V(*W)

    def f(P):
        q = (P - W) / F(hs)
        d = box(q, (0, 0, 4.4), (3.5, 1.35, 3.7), 1.25)
        d = smin(d, ell(q, (.2, .5, 5.2), (3.3, 1.35, 3.6)), 1.0)
        d = smin(d, rcone(q, (0, .1, -5), (0, 0, 1.5), 2.0 * fat, 2.15), 2.2)
        d = smin(d, ell(q, (-2.3, -.5, 3.0), (1.9, 1.5, 2.8)), 1.2)
        for i, (a, b, c) in enumerate(FINGERS):
            r = np.array([1.02, .95, .80]) * fat * (1.12 if i == 3 else 1)
            e = np.minimum(rcone(q, a, b, r[0], r[1]), rcone(q, b, c, r[1], r[2]))
            c, b = np.array(c), np.array(b)
            u = (c - b) / np.linalg.norm(c - b)
            top = np.cross(u, [1, 0, 0])
            top = top if top[1] > 0 else -top
            nc = c + top * r[2] * 1.02 + u * .05
            e = smax(e, -(ell(q, nc, (.66, .3, .92))), .12)
            d = smin(d, e, .55 if i < 3 else 1.0)
            d = smax(d, -ell(q, b + [0, r[1] * .95, 0], (.5, .12, .10)), .25)
        return d * F(hs) if arm is None else smin(d * F(hs), arm(P), 2.6)
    return p.add('skin', f, W + V(-8.2, -4, -5) * hs if lo is None else lo, W + V(5.4, 4, 17) * hs, h, tris, paint, lambda v: handskin(p, v), mirror=True)


def seg(v, a, b):
    a, b = np.asarray(a, F), np.asarray(b, F)
    ba = b - a
    t = np.clip((v - a) @ ba / (ba @ ba), 0, 1)
    return norm(v - a - t[:, None] * ba), t


def handskin(p, v):
    W = p.pos('handL')
    w = {'handL': np.ones(len(v), F)}
    ds = []
    for i, (a, b, c) in enumerate(FINGERS):
        A, B = p.pos(f'f{i}aL'), p.pos(f'f{i}bL')
        hs = np.linalg.norm(B - A) / np.linalg.norm(np.subtract(b, a))
        C = W + np.asarray(c) * hs
        ds.append((np.minimum(seg(v, A, B)[0], seg(v, B, C)[0]), A, B, C, hs))
    best = np.stack([d[0] for d in ds], -1).argmin(1)
    for i, (_, A, B, C, hs) in enumerate(ds):
        m = best == i
        u1, u2 = (B - A) / np.linalg.norm(B - A), (C - B) / np.linalg.norm(C - B)
        ta = step(-1.0 * hs, 1.0 * hs, (v - A.astype(F)) @ u1.astype(F)) * m
        bis = (u1 + u2) / np.linalg.norm(u1 + u2)
        tb = step(-.7 * hs, .7 * hs, (v - B.astype(F)) @ bis.astype(F)) * m
        w['handL'] = w['handL'] * (1 - ta)
        w[f'f{i}aL'] = ta * (1 - tb)
        w[f'f{i}bL'] = ta * tb
    k = step(-3.4, 1.4, v[:, 2] - F(W[2]))
    w['foreL'] = w['handL'] * (1 - k)
    w['handL'] = w['handL'] * k
    return w


def armskin(p, v):
    S, E, W = [p.pos(b + 'L') for b in ('arm', 'fore', 'hand')]
    u, f = (E - S) / np.linalg.norm(E - S), (W - E) / np.linalg.norm(W - E)
    n = (u + f) / np.linalg.norm(u + f)
    t = step(-3.2, 3.2, (v - E.astype(F)) @ n.astype(F))
    return {'armL': 1 - t, 'foreL': t}


def torsoskin(v, lo=12, hi=34):
    a = step(4, 18, v[:, 1])
    b = step(lo + 8, hi + 4, v[:, 1])
    return {'hips': 1 - a, 'spine': a * (1 - b), 'chest': a * b}


def sleeve(p, mat, S, E, W, r, paint, tris=3600, end=1.0, h=.3, folds=1.0, th=.55, puff=0):
    """r: radius at shoulder, mid upper arm, elbow, wrist. end: how far down the forearm the sleeve goes (0..1)."""
    S, E, W = [np.asarray(x, float) for x in (S, E, W)]
    Z = E + (W - E) * end
    f_ = (W - E) / np.linalg.norm(W - E)
    M = (S + E) / 2 + np.array([.8, 0, -.6])
    G = (E + Z) / 2 + np.array([0, -.5, 0])
    rz = r[2] + (r[3] - r[2]) * end
    L = np.linalg.norm(E - S)
    uu = ((E - S) / L).astype(F)

    def f(P):
        d = np.minimum(rcone(P, S, M, r[0], r[1]), rcone(P, M, E, r[1], r[2]))
        rm = (r[2] + rz) / 2 + puff
        d = smin(d, np.minimum(rcone(P, E, G, r[2], rm), rcone(P, G, Z + f_ * 3, rm, rz)), 2.0)
        a = (P - E.astype(F)) @ f_.astype(F)
        u = (P - S.astype(F)) @ uu
        w = wob(P, .16, 2) * 1.5
        # creases fan out from the inside of the elbow, plus a few long drapes
        side = (P - E.astype(F)) @ V(-.35, .75, .45)
        near = np.exp(-((a - .5) / 4.6) ** 2)
        m1 = near * step(-2.5, 3.5, side)
        d = d + F(.62 * folds) * m1 * crease(((a - .35 * side) - (u - F(L)) * .6) * .85 + w)
        d = d - F(.35 * folds) * m1 * .6
        m2 = step(3, 9, u) * step(L - 1, L - 8, u) * step(-.5, .5, wob(P, .19, 3))
        d = d + F(.36 * folds) * m2 * crease(u * .42 + side * .30 + w * 1.6)
        m3 = step(5, 9, a) * step(-.4, .6, wob(P, .2, 1))
        d = d + F(.34 * folds) * m3 * crease(a * .55 - side * .35 + w * 1.7 + 1)
        d = smax(d, a - F(np.linalg.norm(Z - E)), th * .7)
        return smax(d, -rcone(P, Z - f_ * 2.2, Z + f_ * 4, rz - th - .7, rz - th), th * .5)
    pts = np.stack([S, M, E, G, Z])
    R = max(r) + 1.5 + puff

    def uv(v):
        t = armskin(p, v)['foreL'][:, None]
        ax = (1 - t) * uu + t * f_.astype(F)
        ax /= norm(ax)[:, None]
        s1, t1 = seg(v, S, E)
        s2, t2 = seg(v, E, Z)
        c = np.where((s1 < s2)[:, None], S + t1[:, None] * (E - S), E + t2[:, None] * (Z - E)).astype(F)
        o = v - c
        k = V(1, .15, 0) - ax * (ax @ V(1, .15, 0))[:, None]
        k /= norm(k)[:, None]
        m = np.cross(ax, k)
        a = np.arctan2((o * m).sum(1), (o * k).sum(1))
        return np.stack([a * F(round(r[1] / 1.65 * 6.2832) * 1.65 / 6.2832) / 100, t[:, 0]], -1).astype(F)
    return p.add(mat, f, pts.min(0) - R, pts.max(0) + R, h, tris, paint, lambda v: armskin(p, v), mirror=True, uv=uv)


def ring(p, mat, a, b, r1, r2, th, paint, skin, tris=900, h=.2, mirror=False, extra=None):
    """open tube (cuff, band) from a to b"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    u = (b - a) / L

    def f(P):
        q = P - a.astype(F)
        t = q @ u.astype(F)
        rad = norm(q - t[:, None] * u.astype(F))
        rr = r1 + (r2 - r1) * np.clip(t / L, -.5, 1.5)
        d = smax(np.abs(rad - rr) - F(th / 2), np.abs(t - F(L / 2)) - F(L / 2), th * .5)
        return d if extra is None else extra(P, d)
    R = max(r1, r2) + th + .4
    return p.add(mat, f, np.minimum(a, b) - R, np.maximum(a, b) + R, h, tris, paint, skin, mirror=mirror)


def leaf(p, mat, na, nb, r0, pts, paint, skin, flare=.5, th=.5, tris=1500, h=.2, squash=.92, bump=None):
    """collar leaf cut flat (arc length from centre front, height up the neck) and wrapped round the neck.
    It rolls outwards below its top edge, the way a pressed collar falls."""
    na, nb = np.asarray(na, float), np.asarray(nb, float)
    L = np.linalg.norm(nb - na)
    Y = (nb - na) / L
    X_ = np.array([1., 0, 0])
    R = np.stack([X_, Y, np.cross(X_, Y)], 1).astype(F)
    top = max(y for _, y in pts)

    def f(P):
        q = (P - na.astype(F)) @ R
        z = q[:, 2] / F(squash)
        r = np.sqrt(q[:, 0] ** 2 + z ** 2)
        s = np.arctan2(np.abs(q[:, 0]), z) * F(r0)
        t = q[:, 1]
        dn = np.maximum(top - t, 0)
        rr = F(r0) + F(flare) * (dn - F(1.1) * (1 - np.exp(-dn / 1.1)))
        e = np.stack([poly(s, t, pts) + F(.16), np.abs(r - rr) - F(th / 2 - .16)], -1)
        d = norm(np.maximum(e, 0)) + np.minimum(e.max(-1), 0) - F(.16)
        if bump is not None:
            d = bump(P, d)
        return d * F(.8)
    lo_t = min(y for _, y in pts)
    R1 = r0 + flare * (top - lo_t) + 1.2
    c0, c1 = na + Y * (lo_t - .8), na + Y * (top + .8)
    lo, hi = np.minimum(c0, c1) - [R1, 1.5, R1], np.maximum(c0, c1) + [R1, 1.5, R1]
    return p.add(mat, f, lo, hi, h, tris, paint, skin)


# ------------------------------------------------------------------ eyes
def eyes(p, r, iris, skin, pupil=.42, irisr=.62, lidtint=None, open_=(26, 20), thick=.13, lash=0, white='#fbf6ea', roll=0, lidfat=1.0, liner='#2a1613'):
    """Bead eyes with a separate painted iris, plus rolled clay lids that really turn over them."""
    er = r
    for s, n in ((1, 'L'), (-1, 'R')):
        c = p.pos('eye' + n).astype(F)
        ai, ap = np.arcsin(irisr), np.arcsin(irisr * pupil)
        rows = [0, ap * .5, ap, ap + .02, ap + (ai - ap) * .5, ai - .10, ai - .06, ai, ai + .025, .9, 1.15, 1.4, 1.7, 2.1, 2.6, np.pi]
        v, t = lathe([(max(np.sin(a), 1e-4) * er, np.cos(a) * er) for a in rows], 40)
        nn = v / (norm(v)[:, None] + 1e-9)
        ang = np.repeat(np.array(rows), 40)
        az = np.arctan2(v[:, 1], v[:, 0])
        col = np.repeat(hx(white)[None], len(v), 0)
        col = mixc(col, hx('#d99a80'), step(1.0, 1.7, ang) * .7)
        ic = hx(iris)
        m = ang <= ai + 1e-6
        light = .75 + .55 * step(.5, -.9, np.sin(az))
        col[m] = ic * light[m][:, None]
        col[(ang > ai - .08) & m] = ic * .28
        m = ang <= ap + 1e-6
        col[m] = hx('#0b0a0c')
        ao = np.where(m, 1, .72 + .28 * step(.95, .1, nn[:, 1])).astype(F)
        p.raw('eye', v + c, nn, t, col_const(col), 'eye' + n, ao=ao)
        lid(p, c, er, n, s, True, thick, lidtint, skin, lash, lidfat, liner)
        lid(p, c, er, n, s, False, thick, lidtint, skin, 0, lidfat, None)
        p.sdfs.append((lambda P, c=c: ball(P, c, er), c - er, c + er))
    p.extra['eye'] = dict(r=er / 100, up=open_[0], down=open_[1], roll=roll)


def orient(v, t, want):
    """flip the winding if normals disagree with the wanted directions"""
    n = facenormals(v, t)
    if (n * want).sum() < 0:
        return t[:, ::-1], -n
    return t, n


def lid(p, c, er, n, s, upper, thick, tint, skin, lash, fat, liner=None):
    nb = 25
    R0, R1 = er * 1.025, er * (1.025 + thick)
    prof = [(a, R0) for a in (60, 30, 10)]  # (angle from the lid edge, radius): inside, round the rim, outside
    half, mid = (R1 - R0) / 2, (R1 + R0) / 2
    for k in np.radians(np.linspace(-90, 90, 7)):
        prof.append((-np.degrees(np.cos(k) * half * 1.1 / mid), mid + np.sin(k) * half))
    for a in (3, 6, 10, 15, 21, 28, 37, 48, 62, 80, 105, 140, 170):
        bump = .035 * np.exp(-((a - 12) / 9) ** 2) * fat - .03 * np.exp(-((a - 36) / 6) ** 2) * fat
        prof.append((a, R1 + er * bump))
    b = np.radians(np.linspace(-89, 89, nb))
    v = []
    for a, R in prof:
        a = np.radians(a) * (1 if upper else -1)
        k = np.cos(b) ** .35  # thinner towards the corners
        RR = R0 + (R - R0) * (.55 + .45 * k)
        v.append(np.stack([np.sin(b) * RR, np.cos(b) * np.sin(a) * RR, np.cos(b) * np.cos(a) * RR], -1))
    v = np.concatenate(v).astype(F)
    m = len(prof)
    i, j = [x.ravel() for x in np.meshgrid(np.arange(m - 1), np.arange(nb - 1), indexing='ij')]
    q = np.stack([i * nb + j, i * nb + j + 1, (i + 1) * nb + j + 1, (i + 1) * nb + j], -1)
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int32)
    want = v.copy()
    want[:9 * nb] = 0
    t, nn = orient(v, t, want)
    ang = np.repeat(np.array([a for a, _ in prof]), nb)
    col = np.repeat(hx(skin)[None], len(v), 0)
    if tint is not None:
        col = mixc(col, hx(tint), step(46, 8, np.abs(ang)) * (1 if upper else .55))
    inner = np.repeat(np.arange(m) < 6, nb)
    col[inner] = col[inner] * V(.80, .55, .52)
    if liner:
        row = np.repeat(np.arange(m), nb)
        col = mixc(col, hx(liner), np.where((row >= 3) & (row <= 9), .92, np.where(row == 10, .35, 0)))
    ao = np.where(inner, .55, 1).astype(F)
    ao = ao * step(95, 34, np.abs(ang)) * .55 + ao * .45
    p.raw('skin', v + c, nn, t, col_const(col), ('lidU' if upper else 'lidD') + n, ao=ao)
    if lash and upper:
        # one solid swept lash strip, like cut felt
        K = 28
        e = np.radians(np.linspace(-80, 86, K))
        out = step(-80, 80, np.degrees(e))
        rows = []
        for k, (ro, da) in enumerate(((1.02 + thick * .3, 2), (1.05 + thick, 0), (1.05 + thick, -3), (1.02 + thick * .3, -4))):
            le = lash * (.25 + .75 * out) * (1 if k in (1, 2) else 0)
            R = er * ro + le * .8
            a = np.radians(-3 + da) + le / er * .35
            rows.append(np.stack([(np.sin(e) * R + le * .35 * step(0, 80, np.degrees(e))) * s, np.cos(e) * np.sin(a) * R + le * .15, np.cos(e) * np.cos(a) * R], -1))
        lv = np.concatenate(rows).astype(F)
        i, j = [x.ravel() for x in np.meshgrid(np.arange(4), np.arange(K - 1), indexing='ij')]
        i2 = (i + 1) % 4
        q = np.stack([i * K + j, i * K + j + 1, i2 * K + j + 1, i2 * K + j], -1)
        lt = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int32)
        lt, ln = orient(lv, lt, lv - np.tile(lv.reshape(4, K, 3).mean(0), (4, 1)))
        p.raw('lash', lv + c, ln, lt, '#15110f', 'lidU' + n, ao=1.0)


def brow(p, pts, paint, tris=900, asym=(0, 0, 0), h=.16, depth=.55, fuzz=.06):
    """pts in head space for the +x side, rows x y z r (r = half height)."""
    for s, n in ((1, 'L'), (-1, 'R')):
        c = np.asarray(pts, float).copy()
        if s < 0:
            c[:, :3] += np.asarray(asym) * np.linspace(1, .4, len(c))[:, None]
        c[:, 0] *= s
        c[:, :3] += p.H
        fine = curve(c, 16)
        o = np.argsort(fine[:, 0])

        def f(P, fine=fine, o=o):
            zc = np.interp(P[:, 0], fine[o, 0], fine[o, 2]).astype(F)
            Q = P.copy()
            Q[:, 2] = (P[:, 2] - zc) / F(depth) + zc
            d = tube(Q, fine, smooth=False)
            return (d - F(fuzz) * wob(P * V(1, .5, 1), 9, 3)) * F(max(depth, .6))
        x0, x1 = fine[0, 0] * s, fine[-1, 0] * s

        def sk(v, n=n, s=s):
            t = step(x0 + .15 * (x1 - x0), x0 + .9 * (x1 - x0), v[:, 0] * s)
            return {'browI' + n: 1 - t, 'browO' + n: t}
        R = fine[:, 3].max() + .5
        p.add('felt', f, fine[:, :3].min(0) - R, fine[:, :3].max(0) + R, h, tris, paint, sk)


# ------------------------------------------------------------------ face
class Heights:
    """front surface depth of the head as a map z(x, y)"""
    def __init__(s, f, x=11, y0=-16, y1=8, st=.25):
        s.x0, s.y0, s.st = -x, y0, st
        X, Y = np.meshgrid(np.arange(-x, x + st, st), np.arange(y0, y1 + st, st), indexing='ij')
        P = np.stack([X.ravel(), Y.ravel(), np.full(X.size, 16.)], -1).astype(F)
        for _ in range(60):
            P[:, 2] = np.maximum(P[:, 2] - np.clip(f(P), -1, 2) * .85, -2)
        s.g = P[:, 2].reshape(X.shape)

    def __call__(s, x, y):
        a = np.clip((x - s.x0) / s.st, 0, s.g.shape[0] - 1.001)
        b = np.clip((y - s.y0) / s.st, 0, s.g.shape[1] - 1.001)
        i, j = a.astype(int), b.astype(int)
        u, w = a - i, b - j
        return ((s.g[i, j] * (1 - u) + s.g[i + 1, j] * u) * (1 - w) + (s.g[i, j + 1] * (1 - u) + s.g[i + 1, j + 1] * u) * w).astype(F)


MOUTH = dict(W=None, c=0, cL=0, cR=0, u=0, l=0, m=0, pr=0, pw=2.0, jaw=0, x=0, brush=())


def face(p, base, nose, eye, er, M, shapes, paint, tris, lo, hi, neckw, h=.21, nk=1.0, socket=1.17, skew=0.0, lipedge=.10):
    """M: mouth layout dict(y,W,ru,rl,gap). shapes: name -> mouth params, 'rest' is the neutral closed face.
    The head is sculpted with the mouth slightly open, then every expression is a new lip curve the flesh follows."""
    H = p.H
    hts = Heights(base)
    y0, W0, g0 = M['y'], M['W'], M.get('gap', 1.0)
    s_ = np.linspace(-1, 1, 15)
    yU = lambda s: y0 + g0 * .5 * (1 - s * s)
    yL = lambda s: y0 - g0 * .5 * (1 - s * s)

    def lipcurve(up):
        x = s_ * W0
        r = (M['ru'] if up else M['rl']) * (1 - .62 * np.abs(s_) ** 2.4)
        if up:  # cupid's bow
            r = r * (1 - .16 * np.exp(-(s_ / .16) ** 2) + .1 * np.exp(-((np.abs(s_) - .33) / .2) ** 2))
        y = (yU(s_) + r * .72) if up else (yL(s_) - r * .72)
        z = hts(x, y) - r * (1 - M.get('out', .75))
        return np.stack([x, y, z, r], -1)
    LU, LL = lipcurve(True), lipcurve(False)

    def bend(q):
        """nobody is symmetrical: the jaw and nose drift to one side"""
        q = q.copy()
        q[:, 0] -= F(skew) * step(0, -11, q[:, 1]) * step(-24, -13, q[:, 1])
        return q

    def f(P):
        r_ = P - H
        q = bend(r_)
        d = smin(base(q), nose(q), nk)
        d = smax(d, -(ball(mx(r_), eye, er * socket)), .35)
        near = (np.abs(q[:, 0]) < W0 + 4) & (np.abs(q[:, 1] - y0) < 5) & (q[:, 2] > -1)
        if near.any():
            k = q[near]
            e = smin(d[near], tube(k, LU, smooth=False), .45)
            e = smin(e, tube(k, LL, smooth=False), .45)
            s = k[:, 0] / F(W0)
            dep = hts(k[:, 0], np.full(len(k), y0, F)) - k[:, 2]
            wid = F(.9) * step(.8, 2.6, dep)
            g = F(g0 * .5) * (1 - s * s) + wid * (s * s < 1.3)
            cav = np.maximum(k[:, 1] - y0 - g, y0 - g - k[:, 1])
            cav = smax(cav, dep - F(5.0), .6)
            cav = smax(cav, np.abs(k[:, 0]) - F(W0 + .1) - wid * .5, .4)
            d[near] = smax(e, -cav, .28)
        return d

    zl = hts(np.zeros(1, F), np.full(1, y0, F))[0]
    dens = lambda v: np.clip(.38 + .75 * blob(v - H, (0, y0, zl), (W0 + 2.2, 3.0, 4)) + .55 * blob(mx(v - H), (0, -2, 9), (2.5, 4.5, 4)) + .3 * blob(mx(v - H), eye, er * 1.7), 0, 1)
    v, n, t = sculpt(f, lo, hi, h, tris, dens)
    p.log('face', len(v), len(t))
    p.sdfs.append((f, np.array(lo, F), np.array(hi, F)))
    q = bend(v - H)
    ch = M.get('chin', y0 - 5)
    hinge = V(0, -3, -1)
    s = np.clip(q[:, 0] / W0, -1, 1)
    up = q[:, 1] >= y0
    ybase = np.where(up, yU(s), yL(s))
    dy = np.where(up, np.maximum(q[:, 1] - yU(s), 0), np.maximum(yL(s) - q[:, 1], 0))
    dx = np.maximum(np.abs(q[:, 0]) - W0, 0)
    r = np.sqrt(dx * dx + dy * dy)
    Rr = np.where(up, M.get('Ru', 2.6), M.get('Rl', 3.6))
    Rr = np.where(dx > 0, np.maximum(Rr, 3.4), Rr)
    flat = M['ru'] * 1.3
    wlip = (1 - step(0, 1, (r - flat) / np.maximum(Rr - flat, .3))) * step(-1.5, 2.5, q[:, 2])
    wjaw = step(y0 + 1.8, y0 - 2.2, q[:, 1]) * step(-2.5, 3.5, q[:, 2]) * step(ch - 5.5, ch - .5, q[:, 1] + .25 * q[:, 2])

    def warp(sp):
        a = dict(MOUTH, **sp)
        W1 = a['W'] or W0
        cc = a['c'] + np.where(s > 0, a['cL'], a['cR'])
        g = 1 - np.abs(s) ** a['pw']
        mid = y0 + a['m'] * (1 - s * s) + cc * np.abs(s) ** 1.7
        yt = np.where(up, mid + a['u'] * g, mid - a['l'] * g)
        xt = s * W1 + a['x']
        dz = hts(xt, yt) - hts(s * W0, ybase) + a['pr'] * (1 - .6 * s * s)
        dl = np.stack([xt - s * W0, yt - ybase, dz], -1)
        th = np.radians(a['jaw'])
        e = q - hinge
        J = np.stack([np.zeros(len(q)), e[:, 1] * np.cos(th) - e[:, 2] * np.sin(th) - e[:, 1], e[:, 1] * np.sin(th) + e[:, 2] * np.cos(th) - e[:, 2]], -1)
        out = dl * wlip[:, None] + J * (wjaw * (1 - wlip))[:, None]
        for c, rad, disp in a['brush']:
            for sgn in (1, -1):
                out = out + blob(q * V(sgn, 1, 1), c, rad)[:, None] * V(disp[0] * sgn, disp[1], disp[2])
        return (v + out).astype(F)
    b = warp(shapes['rest'])
    nb = facenormals(b, t)
    n0 = n + (nb - facenormals(v, t))
    n0 /= norm(n0)[:, None] + 1e-9
    morph = {}
    for k, sp in shapes.items():
        if k != 'rest':
            m = warp(sp)
            morph[k] = (m - b, facenormals(m, t) - nb)
    dep = hts(q[:, 0], np.full(len(q), y0, F)) - q[:, 2]
    gapm = (np.abs(q[:, 1] - y0) < g0 * .5 * (1 - s * s) + 1.2) & (np.abs(q[:, 0]) < W0 + .6)
    inside = np.where(gapm & (dep < 7), step(.75, 1.7, dep), 0)
    # distance to the painted lip edge goes to the shader, so the line stays crisp at any distance
    ld = np.minimum(tube(q, LU, smooth=False), tube(q, LL, smooth=False)) - F(lipedge)
    ld = np.where((np.abs(q[:, 0]) < W0) & (dep < 2.2) & (np.abs(q[:, 1] - y0) < g0 * .5 * (1 - s * s) + .12), np.minimum(ld, -.42), ld)
    col = mixc(paint(q, n0), hx('#3a0f10'), inside)
    uv = np.stack([np.clip(ld, -1, 1), np.clip(inside, 0, 1)], -1)
    ny, hy = neckw

    def sk(v_):
        w = step(ny, hy, v_[:, 1] + .35 * (v_[:, 2] - H[2]))
        return {'neck': 1 - w, 'head': w}
    p.raw('face', b, n0, t, col_const(col), sk, morph=morph, face=True, uv=uv)
    p.hts = hts
    return hts


def teeth(p, y, W, hgt, lower=False, count=8, col='#efe4cc', bend=.35, dep=.7, tris=1100, inset=1.1):
    """one bent slab with grooves: reads as teeth, stays stylised"""
    H = p.H
    xs = np.linspace(-W, W, 13)
    zz = p.hts(xs, np.full(13, y, F)) - inset

    def f(P):
        q = P - H
        zc = np.interp(q[:, 0], xs, zz).astype(F)
        yy = q[:, 1] - F(y) - F(bend) * (q[:, 0] / F(W)) ** 2
        g = np.abs(np.sin(q[:, 0] / F(W) * F(np.pi * count / 2))) ** .35
        d = np.stack([np.abs(q[:, 0]) - F(W), np.abs(yy) - F(hgt / 2), np.abs(q[:, 2] - zc) - F(dep / 2)], -1) + F(.22)
        return (norm(np.maximum(d, 0)) + np.minimum(d.max(-1), 0) - F(.22) + F(.10) * (1 - g)) * F(.8)
    p.add('teeth', f, H + V(-W - .5, y - hgt - 1, zz.min() - 1), H + V(W + .5, y + hgt + 1.5, zz.max() + 1), .13, tris, col, 'jaw' if lower else 'head', ao=False)
    p.parts[-1]['ao'] = .8


def tongue(p, y, W, z):
    c = p.H + V(0, y, z)
    p.add('skin', lambda P: ell(P, c, (W, .8, 2.4)), c - V(W + .5, 1.5, 3), c + V(W + .5, 1.5, 3), .25, 300, '#a8443f', 'jaw', ao=False)
    p.parts[-1]['ao'] = .6


def ear(q, c, sc, yaw=-20, tilt=-12):
    """designed ear on the +x side, q already mirrored: plate, rolled rim, bowl, lobe, tragus"""
    k = ((q - V(*c)) @ rot(0, yaw, tilt)) / F(sc)
    d = ell(k, (0, .2, -.2), (.55, 3.0, 1.9))
    d = smin(d, ell(k, (-.1, -2.5, .35), (.6, 1.15, .95)), .8)
    rim = curve([(.25, .3, 1.35, .30), (.45, 2.2, 1.3, .42), (.5, 3.0, -.3, .5), (.45, 1.9, -1.9, .48), (.35, -.4, -1.95, .42), (.2, -2.2, -.9, .35)], 14)
    d = smin(d, tube(k, rim, smooth=False), .35)
    d = smax(d, -ell(k, (.75, .1, .1), (.75, 1.5, .95)), .4)
    d = smax(d, -tube(k, [(.75, 1.9, .6, .28), (.8, 2.1, -.5, .3), (.75, .9, -1.2, .25)], n=8), .3)
    d = smin(d, ell(k, (.35, -.3, 1.25), (.4, .7, .4)), .4)
    return d * F(sc)


def crease(phi):
    """0 on the full cloth, 1 in a narrow valley: thick wool folds, not balloon rings"""
    return 1 - np.sqrt(np.abs(np.sin(phi)) + F(.015))


def strands(phi, n, depth, warp=0):
    """convex ribs with sharp valleys, added to a distance"""
    g = np.abs(np.sin(phi * F(n / 2) + warp))
    return F(depth) * (1 - np.sqrt(g + F(.02)))


def button(p, mat, c, r, nrm, col, skin, th=.35):
    nrm = np.asarray(nrm, float)
    nrm /= np.linalg.norm(nrm)
    v, t = lathe([(1e-4, 0), (r * .30, 0), (r * .62, 0), (r * .72, .10 * r), (r * .9, .12 * r), (r, 0), (r, -th)], 18)
    x = np.cross([0, 1, 0], nrm)
    x /= np.linalg.norm(x)
    M = np.stack([x, np.cross(nrm, x), nrm]).astype(F)
    v = v @ M
    t, n = orient(v, t, v + M[2] * r)
    p.raw(mat, v + V(*c), n, t, col, skin)


def surfpoint(f, x, y, z0=30):
    """point and normal on the front of a shape"""
    P = np.array([[x, y, z0]], F)
    for _ in range(80):
        P[0, 2] -= f(P)[0] * .8
    g = grad(f, P)[0]
    return P[0], g / np.linalg.norm(g)
