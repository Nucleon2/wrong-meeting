"""Architecture: floor, walls, windows, ribbed front, ceiling."""
import math
from math import sin, cos, pi
import kit as K
X, Y, H = 4.5, 9.0, 3.2   # half width, depth, ceiling
def build(c):
    add = c.add
    floor(c); left(c); right(c); windows(c); front(c); ceiling(c); colliders(c)
def floor(c):
    add = c.add
    # walnut boards around the edge, two rows of long planks per side, carpet inside
    B = .62; w = B/4
    def row(horizontal, off, a, b, tag):
        r = K.rnd(tag); p = a+0
        while p < b-.01:
            L = min(r.uniform(1.1, 2.1), b-p); L = b-p if b-p-L < .5 else L; m = p+L/2
            size = (L-.0015, w-.0015, .03) if horizontal else (w-.0015, L-.0015, .03); loc = (m, off, -.015) if horizontal else (off, m, -.015)
            add(K.cut(K.rbox(f'plank.{tag}.{p:.2f}', size, loc, 'floor.polished', .0015, 1, grain='x' if horizontal else 'y'), '-z')); p += L
    for i in range(4):
        o = w*(i+.5); row(False, -X+o, 0, Y, f'l{i}'); row(False, X-o, 0, Y, f'r{i}'); row(True, o, -X+B, X-B, f'f{i}'); row(True, Y-o, -X+B, X-B, f'b{i}')
    W, D = 2*(X-B)+.03, Y-2*B+.03; cy = Y/2
    def ro(d): return K.rrect(0, cy, W-2*d, D-2*d, max(.02, .06-d*.1), 5)
    z = .012; seq = [(0, .16, 'carpet.green'), (.16, .20, 'carpet.cream'), (.20, .27, 'carpet.dark'), (.27, .285, 'carpet.cream'), (.285, None, 'carpet.deco')]
    K.mat('carpet.dark', like='carpet.green') if 'carpet.dark' not in K.MATS else None
    K.MATS.setdefault('carpet.dark', K.MATS['carpet.green'])
    add(K.weld([K.flat(f'carpet.{a}', [ro(a), ro(b)] if b else [ro(a)], z, m) for a, b, m in seq], 'carpet'), .9)
    edge = K.ring_wall('carpet.edge', ro(0), 0, z, 'carpet.green'); add(edge)
    add(K.tube('carpet.trim', [(x, y, .004) for x, y in K.rrect(0, cy, W+.012, D+.012, .06, 5)], .006, 'brass', 6, cyclic=True))
def pilaster(c, name, x, y, face, h=2.92, w=.26, d=.09):
    """Fluted walnut pilaster with brass base and cap. face = +1 looks along +x, -1 along -x."""
    add = c.add; back = '-x' if face > 0 else '+x'
    add(K.cut(K.rbox(name+'.body', (d, w, h), (x+face*d/2, y, h/2), 'walnut', .006, 2, grain='z'), back+'-z+z'))
    for i in range(5):
        yy = y+(i-2)*.042; add(K.cut(K.rbox(f'{name}.reed{i}', (.022, .030, h-.62), (x+face*(d+.004), yy, h/2+.02), 'walnut', .0105, 3, grain='z'), back))
    for z, hh, o in ((.13, .26, .022), (h-.1, .2, .018)): add(K.cut(K.rbox(f'{name}.blk{z}', (d+o, w+o*1.2, hh), (x+face*(d+o)/2, y, z), 'walnut.dark', .006, 2, grain='y'), back+'-z'))
    for z in (.272, h-.212): add(K.cut(K.rbox(f'{name}.br{z}', (d+.026, w+.03, .012), (x+face*(d+.026)/2, y, z), 'brass', .003, 2), back))
def left(c):
    add = c.add; x = -X
    add(K.cut(K.rbox('left.back', (.04, Y, H+.1), (x-.02, Y/2, H/2), 'walnut.dark', 0, grain='z'), '-x-z+z+y-y'), .05)
    ys = [.2, 2.45, 4.7, 6.95, 8.82]
    for i, y in enumerate(ys): pilaster(c, f'pl{i}', x, y, 1)
    for i in range(4):
        a, b = ys[i]+.13, ys[i+1]-.13; m, L = (a+b)/2, b-a
        add(K.cut(K.rbox(f'left.skirt{i}', (.035, L, .2), (x+.0175, m, .1), 'walnut.dark', .006, 2, grain='y'), '-x-z'))
        add(K.cut(K.rbox(f'left.strip{i}', (.04, L, .008), (x+.02, m, .206), 'brass', .002, 1), '-x'))
        add(K.cut(K.rbox(f'left.rail{i}', (.045, L, .07), (x+.0225, m, 2.63), 'walnut', .008, 2, grain='y'), '-x'))
        add(K.cut(K.rbox(f'left.frieze{i}', (.02, L, .25), (x+.01, m, 2.79), 'walnut', .004, 1, grain='y'), '-x'))
        add(K.cut(K.rbox(f'left.fr.br{i}', (.026, L, .008), (x+.013, m, 2.79), 'brass', .002, 1), '-x'))
        n = 3 if L > 1.9 else 2; rows = 3; gap = .012; z0, z1 = .235, 2.58; pw = (L-gap*(n+1))/n; ph = (z1-z0-gap*(rows+1))/rows
        for j in range(n):
            for k in range(rows):
                cy = a+gap+pw/2+j*(pw+gap); cz = z0+gap+ph/2+k*(ph+gap); add(pad(f'pad{i}.{j}.{k}', x+.012, cy, cz, pw, ph))
        pts = [(x+.05, a+gap/2+j*(pw+gap), z0+gap/2+k*(ph+gap)) for j in range(n+1) for k in range(rows+1)]
        add(K.screws(f'left.studs{i}', pts, .011, (1, 0, 0)), .6)
def pad(name, x, y, z, w, h, depth=.042, m='leather.green'):
    """Upholstered leather panel facing +x with a pillow profile and a dimpled button."""
    def f(u, v):
        a, b = 2*u-1, 2*v-1; e = lambda t: (1-abs(t)**7)**.5 if abs(t) < 1 else 0
        s = e(a)*e(b); d = depth*(.55*s+.45*s*(1-.32*(a*a+b*b)/2)); r = math.hypot(a*w/2, b*h/2); d -= .020*math.exp(-(r/.045)**2)+.008*math.exp(-(r/.16)**2)
        return (x+d, y+a*w/2, z+b*h/2)
    # denser rows near the rim so the roll reads
    g = lambda t: .5-.5*math.copysign(abs(cos(pi*t))**.75, cos(pi*t))
    return K.grid(name, lambda u, v: f(g(u), g(v)), 18, 18, m, tile_uv=(w/.55, h/.55))
def right(c):
    add = c.add; x = X
    add(K.cut(K.rbox('right.back', (.04, Y, H+.1), (x+.02, Y/2, H/2), 'black.rubber', 0), '+x-z+z+y-y'), .05)
    cols, rows = 6, 3; w = Y/cols; hs = [1.05, 1.0, .93]; z = 0
    for k in range(rows):
        for j in range(cols):
            h = hs[k]; r = K.rnd(f's{j}{k}'); d = .03+r.uniform(-.002, .003)
            o = K.rbox(f'slab{j}.{k}', (d, w-.007, h-.007), (x-d/2, (j+.5)*w, z+h/2), 'stone.slab', .004, 2, grain='y'); add(K.cut(o, '+x'))
        z += hs[k]
        if k < 2: add(K.cut(K.rbox(f'right.br{k}', (.012, Y, .005), (x-.012, Y/2, z), 'brass', 0), '+x'))
    add(K.cut(K.rbox('right.skirt', (.045, Y, .14), (x-.0225, Y/2, .07), 'marble.green', .008, 2, grain='y'), '+x-z'))
    add(K.cut(K.rbox('right.cornice', (.07, Y, .12), (x-.035, Y/2, 2.96), 'walnut', .01, 2, grain='y'), '+x'))
def windows(c):
    add = c.add; y = Y; z0, z1 = .52, 2.72; posts = [-4.32, -2.78, -1.24, 1.24, 2.78, 4.32]
    # low bench with brass grille
    add(K.cut(K.rbox('win.bench', (9, .34, .05), (0, y-.17, z0-.025), 'marble.green', .01, 3, grain='x'), '+y'))
    add(K.cut(K.rbox('win.kick', (9, .03, z0-.05), (0, y-.27, (z0-.05)/2), 'walnut.dark', .004, 1, grain='x'), '+y-z'))
    for a, b in zip(posts, posts[1:]):
        m = (a+b)/2; L = b-a-.16
        add(K.cut(K.rbox(f'win.gr.fr{m:.1f}', (L, .02, .3), (m, y-.29, .25), 'walnut', .006, 2, grain='x'), '+y'))
        n = int(L/.034)
        for i in range(n): add(K.cut(K.rbox(f'win.gr{m:.1f}.{i}', (.012, .012, .23), (m-L/2+.03+(L-.06)*i/(n-1), y-.302, .25), 'brass', .004, 1), '+y'), 1.4)
    # posts with stepped deco faces
    for i, p in enumerate(posts):
        big = abs(p) > 4
        add(K.cut(K.rbox(f'win.post{i}', (.36 if big else .15, .16, z1-z0+.02), (p, y-.06, (z0+z1)/2), 'walnut', .008, 2, grain='z'), '+y-z+z'))
        if not big:
            add(K.cut(K.rbox(f'win.post.s{i}', (.08, .03, z1-z0), (p, y-.15, (z0+z1)/2), 'walnut.dark', .008, 2, grain='z'), '+y-z+z'))
            add(K.cut(K.rbox(f'win.post.b{i}', (.012, .012, z1-z0), (p, y-.168, (z0+z1)/2), 'brass', .003, 1), '+y-z+z'))
    for a, b in zip(posts, posts[1:]):
        m = (a+b)/2; L = b-a; zt = 2.26
        add(K.rbox(f'win.tr{m:.1f}', (L, .05, .035), (m, y-.03, zt), 'black.metal', .005, 2, grain='x'))
        k = 4 if L > 2 else 3
        for i in range(1, k): add(K.rbox(f'win.mv{m:.1f}.{i}', (.022, .04, z1-zt), (a+L*i/k, y-.03, (z1+zt)/2), 'black.metal', .004, 1))
        q = K.quad(f'win.glass{m:.1f}', L, z1-z0, (m, y-.012, (z0+z1)/2), 'glass.window')
        for l in q.data.loops: v = q.data.vertices[l.vertex_index].co; q.data.uv_layers[K.UV0].data[l.index].uv = (v.x, v.z)
        add(q)
    add(K.cut(K.rbox('win.head', (9, .2, .5), (0, y-.08, z1+.25), 'walnut', .008, 2, grain='x'), '+y+z'))
    add(K.cut(K.rbox('win.head.b', (9, .02, .01), (0, y-.186, z1+.06), 'brass', .003, 1), '+y')); add(K.cut(K.rbox('win.head.b2', (9, .02, .01), (0, y-.186, z1+.085), 'brass', .003, 1), '+y'))
    # curtains
    for side, xa, xb in ((1, 3.62, 4.42), (-1, -4.44, -3.9)):
        n = 7 if side > 0 else 5; r = K.rnd(f'cur{side}'); ph = [r.uniform(-.5, .5) for _ in range(12)]
        def f(u, v, xa=xa, xb=xb, n=n, ph=ph):
            z = .03+v*2.66; k = u*n*2*pi; fl = 1+.18*(1-v)
            wob = .25*sin(3*v+ph[int(u*n) % 12]*4); d = .055*fl*sin(k+wob)+.012*sin(2*k+1+2*v)
            cx = (xa+xb)/2; x = cx+(xa+(xb-xa)*u-cx)*(1-.10*math.exp(-((v-.36)/.12)**2))
            return (x+.012*cos(k)*fl, y-.40+d*(1-.25*math.exp(-((v-.36)/.1)**2)), z)
        add(K.grid(f'curtain{side}', f, 120 if side > 0 else 80, 24, 'wool.green'), .8)
    add(K.tube('curtain.rod', [(-4.45, y-.40, 2.71), (4.45, y-.40, 2.71)], .014, 'brass', 12))
def front(c):
    add = c.add; y = 0; T = .09; posts = [-4.44, -3.27, -2.1, -.97, .97, 2.1, 3.27, 4.44]; zt = 2.46
    for i, p in enumerate(posts): add(K.rbox(f'fr.post{i}', (.11 if abs(p) < 4 else .12, T+.02, H), (p, y, H/2), 'walnut', .008, 2, grain='z'), .8)
    add(K.rbox('fr.head', (9, T, .16), (0, y, H-.12), 'walnut', .008, 2, grain='x')); add(K.rbox('fr.mid', (8.9, T+.03, .1), (0, y, zt+.05), 'walnut', .008, 2, grain='x'))
    for s in (1, -1):
        for q in (-.040, .040): add(K.cut(K.rbox(f'fr.mid.br{s}{q}', (8.9, .008, .005), (0, y+s*(T/2+.016), zt+.05+q), 'brass', .001, 1), '+y' if s < 0 else '-y'))
    for a, b in zip(posts, posts[1:]):
        m = (a+b)/2; L = b-a-.1
        n = 1 if abs(m) > .1 else 2
        for i in range(n):
            q = K.quad(f'fr.tr{m:.1f}.{i}', L/n, .44, (m+(i-(n-1)/2)*L/n, y, 2.76), 'glass.ribbed'); metres(q); add(q)
        if abs(m) < .1: add(K.rbox('fr.tr.mv', (.05, T, .46), (0, y, 2.76), 'walnut', .006, 2, grain='z')); continue
        add(K.rbox(f'fr.base{m:.1f}', (L+.02, T, .34), (m, y, .17), 'walnut', .008, 2, grain='x'))
        for s in (1, -1): add(K.cut(K.rbox(f'fr.base.p{m:.1f}{s}', (L-.16, .012, .2), (m, y+s*(T/2+.004), .185), 'walnut.dark', .005, 2, grain='x'), '+y' if s < 0 else '-y'))
        q = K.quad(f'fr.gl{m:.1f}', L, zt-.34, (m, y, (zt+.34)/2), 'glass.ribbed'); metres(q); add(q)
        for z in (1.02,): add(K.rbox(f'fr.bar{m:.1f}', (L, .035, .03), (m, y, z), 'brass.dark', .006, 2, grain='x'))
    # brass letters over the doors, read from the office
    add(K.cut(K.text('fr.sign', 'BOARDROOM', .072, (0, y-T/2-.020, zt+.05), 'brass', depth=.008, font=c.CASLON), '+y'))
    for side, name in ((-1, 'door.L'), (1, 'door.R')):
        w, h, t = .902, zt-.012, .055; cx = side*(w/2+.002); ob = []
        for dx in (-1, 1): ob.append(K.rbox(f'{name}.st{dx}', (.1, t, h), (cx+dx*(w/2-.05), 0, h/2+.006), 'walnut', .008, 2, grain='z'))
        for z, hh in ((.16, .3), (h-.05, .11), (1.0, .1)): ob.append(K.rbox(f'{name}.r{z:.1f}', (w-.19, t-.004, hh), (cx, 0, z+.006), 'walnut', .008, 2, grain='x'))
        for s in (1, -1):
            ob.append(K.rbox(f'{name}.kick{s}', (w-.06, .003, .2), (cx, s*(t/2+.002), .13), 'brass', .0012, 1))
            hx = side*.075; ob.append(K.tube(f'{name}.h{s}', [(hx, s*.028, .78), (hx, s*.085, .80), (hx, s*.085, .84), (hx, s*.085, 1.5), (hx, s*.085, 1.54), (hx, s*.028, 1.56)], .013, 'brass', 12, smooth_path=3))
            for z in (.78, 1.56): ob.append(K.cyl(f'{name}.ros{s}{z}', .026, .01, (hx, s*.027, z), 'brass', 20, .003, rot=(-90*s, 0, 0)))
        ob.append(K.cut(K.text(f'{name}.txt', 'BOARD' if side < 0 else 'ROOM', .078, (cx, -t/2-.002, 1.004), 'brass', depth=.007, font=c.CASLON), '+y'))
        for z in (.3, 1.25, 2.2): ob.append(K.cyl(f'{name}.hin{z}', .009, .09, (side*(w+.004), .035, z), 'brass', 10, .002))
        for z, hh in ((.31, .64), (1.05, h-1.05-.105)): q = K.quad(f'{name}.g{z}', w-.19, hh, (cx, 0, z+hh/2+.006), 'glass.ribbed'); metres(q); ob.append(q)
        d = K.join(ob, name); K.pivot(d, (side*.904, 0, 0)); c.SEP[name] = d
def metres(q):
    for l in q.data.loops: v = q.data.vertices[l.vertex_index].co; q.data.uv_layers[K.UV0].data[l.index].uv = (v.x, v.z)
def ceiling(c):
    add = c.add; zb, zs = 3.0, 3.26; xs = [-4.42, -1.5, 1.5, 4.42]; ys = [.12, 2.32, 4.6, 6.88, 8.86]
    add(K.cut(K.rbox('ceil.slab', (9.1, 9.1, .04), (0, 4.5, zs+.02), 'plaster.cream', 0), '+z+x-x+y-y'), .5)
    for i, x in enumerate(xs): add(K.cut(K.rbox(f'ceil.bx{i}', (.2, 9, zs-zb), (x, 4.5, (zs+zb)/2), 'walnut', .012, 2, grain='y'), '+z'))
    for j, y in enumerate(ys):
        for i in range(3): add(K.cut(K.rbox(f'ceil.by{j}{i}', (xs[i+1]-xs[i]-.19, .18, zs-zb-.02), ((xs[i]+xs[i+1])/2, y, (zs+zb)/2+.01), 'walnut', .012, 2, grain='x'), '+z+x-x'))
    for i in range(3):
        for j in range(4):
            cx, cy = (xs[i]+xs[i+1])/2, (ys[j]+ys[j+1])/2; w, d = xs[i+1]-xs[i]-.2, ys[j+1]-ys[j]-.18
            # inner moulding steps
            for k, (ins, z, m) in enumerate(((.0, 3.06, 'walnut.dark'),)):
                o1 = K.rrect(cx, cy, w-.003, d-.003, .004, 1); o2 = K.rrect(cx, cy, w-.09, d-.09, .004, 1)
                add(K.ledge(f'ceil.mo{i}{j}{k}', o1, o2, z, z+.035, m), 2.5)
            mid = i == 1; pw, pd = w-.52, d-.52
            add(K.slab(f'ceil.pan{i}{j}', K.rrect(cx, cy, pw, pd, .05, 4), 3.10, 3.135, 'walnut' if mid else 'plaster.cream', .008, 2, grain='x'), 1)
            add(K.ledge(f'ceil.panb{i}{j}', K.rrect(cx, cy, pw-.12, pd-.12, .03, 4), K.rrect(cx, cy, pw-.136, pd-.136, .03, 4), 3.0965, 3.101, 'brass'))
            if True:
                add(K.cove(f'cove{i}{j}', cx, cy, pw-.14, pd-.14, 3.15, 'emit.cove', .02 if mid else .008))
def colliders(c):
    k = K.collider
    k('left', (-X-.1, Y/2, 1.6), (.4, Y, 3.2)); k('right', (X+.1, Y/2, 1.6), (.4, Y, 3.2)); k('window', (0, Y-.12, 1.6), (9, .5, 3.2))
    k('front.L', (-2.72, 0, 1.6), (3.5, .16, 3.2)); k('front.R', (2.72, 0, 1.6), (3.5, .16, 3.2))
    k('table', (0, 4.6, .4), (1.75, 5.05, .8)); k('screen', (-2.95, 7.95, 1), (3.3, .5, 2), (0, 0, 22)); k('credenza', (4.2, 7.25, .5), (.56, 2.4, 1))
