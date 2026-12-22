"""Everything small: table clutter, credenza, portrait, sad plant, award that says nothing."""
import math, os, json
from math import sin, cos, pi
import bmesh
import kit as K
from mathutils import Vector, Matrix, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); REG = json.load(open(os.path.join(HERE, 'img', 'atlas.json'))); T = .7605
CUP = ('.b', '.g', '.f', '.h'); GLASS = ('.w', '.r', '.r2', '.r3', '#')   # pieces that leave the table with the hand
def pic(name, key, w, h, loc, rot=None, up='z', bend=0):
    """Picture from the print atlas. up='y' lies flat, bend lifts one corner like real paper."""
    K.image_mat('print', os.path.join(HERE, 'img', 'atlas.png'), rough=.82)
    a = REG[key]; e = .002; a = (a[0]+e*.3, a[1]+e*.3, a[2]-e*.3, a[3]-e*.3)
    n = 8 if bend else 1
    def f(u, v):
        x, y = (u-.5)*w, (v-.5)*h; z = bend*(max(0, u+v-1.15)**2) if bend else 0; return (x, y, z) if up == 'y' else (x, -z, y)
    o = K.grid(name, f, n, n, 'print', tile_uv=(1, 1))
    uv = o.data.uv_layers[K.UV0].data
    for l in uv: l.uv = (a[0]+(a[2]-a[0])*l.uv[0], a[1]+(a[3]-a[1])*l.uv[1])
    return K.place(o, loc, rot)
class Table:
    """Local frame on the table: x right, y away from the person sitting there."""
    def __init__(s, c, x, y, a): s.c, s.x, s.y, s.a = c, x, y, a
    def p(s, x, y, z=0): a = math.radians(s.a); return (s.x+x*cos(a)-y*sin(a), s.y+x*sin(a)+y*cos(a), T+z)
    def add(s, o, k=1.6): return s.c.add(o, k)
    def pad(s, key, x, y, rot=0, thick=.011):
        n = f'pad.{key}.{s.x:.1f}{s.y:.1f}'; o = K.rbox(n, (.165, .231, thick), s.p(x, y, thick/2), 'card', .0015, 1, (0, 0, s.a+rot)); s.add(o, 1)
        s.add(pic(n+'.p', key, .160, .224, s.p(x, y, thick+.0006), (0, 0, s.a+rot), 'y', .014), 3.5)
        q = s.a+rot; b = Euler((0, 0, math.radians(q))).to_matrix() @ Vector((0, .110, 0)); X, Y, Z = s.p(x, y, thick+.001); s.add(K.rbox(n+'.b', (.168, .014, .004), (X+b.x, Y+b.y, Z), 'leather.green', .0015, 2, (0, 0, q)), 1)
    def sheet(s, key, x, y, rot=0, z=0): s.add(pic(f'sheet.{key}.{x}{y}{s.x}', key, .155, .217, s.p(x, y, z+.0010), (0, 0, s.a+rot), 'y', .02), 3)
    def card(s, key, x, y, rot=0, flat=False):
        w, h = .215, .0785; q = s.a+rot
        if flat: s.add(pic('card.'+key, key, w, h, s.p(x, y, .0016), (0, 0, q), 'y', .01), 3); return
        L = 24
        for side in (0, 1):
            R = Euler((0, 0, math.radians(q+180*side))).to_matrix().to_4x4() @ Matrix.Translation((0, -h*sin(math.radians(L))*.5, h*cos(math.radians(L))/2)) @ Euler((math.radians(-L), 0, 0)).to_matrix().to_4x4()
            for back in (0, 1):
                o = pic(f'card.{key}.{side}{back}', key if not back else 'plate', w, h, (0, 0, 0)) if not back else K.quad(f'card.{key}.{side}{back}', w, h, (0, .0009, 0), 'paper', (0, 0, 180))
                o.data.transform(Matrix.Translation(Vector(s.p(x, y, .001))) @ R); s.add(o, 3.5 if not back else 1)
    def pen(s, x, y, rot, m='black.metal'):
        a = math.radians(s.a+rot); d = Vector((cos(a), sin(a), 0)); c = Vector(s.p(x, y, .0052)); prof = [(-.070, .0008), (-.062, .0032), (-.052, .0044), (0, .0050), (.030, .0050), (.066, .0046), (.070, .0030)]
        s.add(K.tube(f'pen{x}{y}{s.x}', [c+d*u for u, r in prof], .005, m, 12, radii=[r for u, r in prof]), 1)
        s.add(K.tube(f'pen.r{x}{y}{s.x}', [c+d*.002, c+d*.006], .0056, 'brass', 12), 1); s.add(K.tube(f'pen.t{x}{y}{s.x}', [c-d*.0705, c-d*.058], .003, 'brass', 10, radii=[.0008, .0036]), 1); u = Vector((0, 0, .0062)); s.add(K.tube(f'pen.c{x}{y}{s.x}', [c+d*.066+u*.6, c+d*.060+u, c+d*.034+u], .0011, 'brass', 6), 1)
    def pencil(s, x, y, rot, m='pencil'):
        a = math.radians(s.a+rot); d = Vector((cos(a), sin(a), 0)); c = Vector(s.p(x, y, .004)); s.add(K.tube(f'pcl{x}{y}', [c-d*.07, c+d*.075], .0038, m, 6), 1); s.add(K.tube(f'pcl.t{x}{y}', [c+d*.075, c+d*.093], .0038, 'pastry.in', 6, radii=[.0038, .0007]), 1); s.add(K.tube(f'pcl.f{x}{y}', [c-d*.082, c-d*.07], .0041, 'brass', 8), 1)
    def glass(s, x, y, fill=.6, name=None):
        p = s.p(x, y); n = f'gl{p[0]:.2f}{p[1]:.2f}'; H = .118; prof = [(.0005, .010), (.026, .010), (.0285, .014), (.0345, H), (.0353, H+.0008), (.0362, H), (.0305, .006), (.029, .001), (.0005, .0008)]
        s.c.add(K.lathe(n+'#', prof, p, 'glass.water', 36, caps=False)); hh = .014+(H-.02)*fill; r = .0284+(.0345-.0284)*fill
        s.c.add(K.lathe(n+'.w', [(.0005, .0115), (.0262, .0115), (.0283, .0145), (r-.0004, hh), (r-.0012, hh-.0006), (.0005, hh-.0006)], p, 'crystal.water', 36, caps=False)); s.c.add(K.lathe(n+'.r', [(.0344, H-.0006), (.0353, H+.0012), (.0363, H-.0006)], p, 'crystal.edge', 36, caps=False)); s.c.add(K.lathe(n+'.r2', [(.0292, .0010), (.0312, .0050), (.0300, .0100)], p, 'crystal.edge', 36, caps=False)); s.c.add(K.lathe(n+'.r3', [(r-.0006, hh-.0004), (r-.003, hh)], p, 'crystal.edge', 36, caps=False))
        s.add(K.lathe(n+'.c', [(.044, 0), (.046, .001), (.046, .004), (.044, .005), (.0005, .005)], (p[0], p[1], p[2]-.0035), 'leather.tan', 32, caps=False), 1.5)
    def cup(s, x, y, rot=20, m='ceramic.cream', spoon=True, fill=.75):
        p = s.p(x, y); n = f'cup{p[0]:.2f}{p[1]:.2f}'; A = s.add
        A(K.lathe(n+'.s', [(.0005, .003), (.022, .003), (.024, 0), (.030, 0), (.031, .003), (.052, .0095), (.069, .014), (.0705, .0156), (.069, .0165), (.050, .0122), (.030, .0075), (.0005, .007)], p, m, 40, caps=False), 1.4)
        A(K.lathe(n+'.b', [(.018, .008), (.021, .009), (.0225, .013), (.033, .030), (.0392, .052), (.0408, .070), (.0402, .0712), (.0393, .070), (.0376, .053), (.031, .031), (.0005, .020)], p, m, 40, caps=False), 1.4)
        A(K.lathe(n+'.g', [(.0408, .0694), (.0412, .0706), (.0402, .0717), (.0392, .0706)], p, 'brass', 40, caps=False), .7); A(K.lathe(n+'.f', [(.0405*.92*(.6+.4*fill), .030+.034*fill), (.0005, .030+.034*fill)], p, 'coffee', 32, caps=False), 1); K_flip(s.c.S[-1])
        a = math.radians(s.a+rot); d = Vector((cos(a), sin(a), 0)); c = Vector(p); z = Vector((0, 0, 1)); A(K.tube(n+'.h', [c+d*.036+z*.060, c+d*.052+z*.064, c+d*.063+z*.052, c+d*.056+z*.036, c+d*.034+z*.030], .0042, m, 10, smooth_path=6), 1.2)
        if spoon: b = math.radians(s.a+rot+75); e = Vector((cos(b), sin(b), 0)); g = Vector((-e.y, e.x, 0)); A(K.tube(n+'.sp', [c+e*.048-g*.055+z*.0165, c+e*.050+g*.0+z*.016, c+e*.052+g*.040+z*.0185], .0022, 'steel', 8, smooth_path=4), 1); A(K.lathe(n+'.sb', [(.0005, 0), (.007, .001), (.010, .004), (.0095, .0045), (.006, .002), (.0005, .0012)], c+e*.0475-g*.063+z*.0145, 'steel', 16, caps=False, sy=1.4), 1)
    def stain(s, x, y, r=.031, seed=1):
        q = K.rnd(f'st{seed}'); p = s.p(x, y); a0 = q.uniform(0, 6); n = 44; bm = bmesh.new(); bm.loops.layers.uv.new(K.UV0); V = []
        for i in range(n+1): t = a0+i/n*5.3; w = .0009+.0011*abs(sin(t*1.7+seed)); V.append((bm.verts.new((p[0]+(r-w)*cos(t), p[1]+(r-w)*sin(t), T+.00035)), bm.verts.new((p[0]+(r+w)*cos(t), p[1]+(r+w)*sin(t), T+.00035))))
        for a, b in zip(V, V[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
        s.add(K.uv_box(K._obj(f'stain{seed}', bm, 'coffee.dry', smooth=False)), 1)
def K_flip(o):
    if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
def croissant(c, name, loc, rot, scale=1, bitten=False):
    n = 40; end = .60 if bitten else 1.0; pts, rad = [], []
    for i in range(n+1):
        t = i/n*end; a = -1.25+2.5*t; pts.append((.062*sin(a), -.050*cos(a)+.03, .021)); seg = abs(((t*7) % 1)-.5)*2; rad.append((.0050+.0225*sin(pi*(t*.94+.03))**.8)*(1+.13*(1-seg**2.5)))
    o = K.tube(name, pts, .02, 'print', 20, radii=rad); u = o.data.uv_layers[K.UV0]; a = REG['crust']; me = o.data
    for p in me.polygons:
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; t = (math.atan2(v.x, .03-v.y)+1.25)/2.5; cx, cy = .062*sin(-1.25+2.5*t), -.050*cos(-1.25+2.5*t)+.03; w = math.atan2(v.z-.021, math.hypot(v.x-0, v.y-.03)-math.hypot(cx, cy-.03)); w = ((w/(2*pi)+.25) % 1)
            u.data[li].uv = (a[0]+(a[2]-a[0])*(.02+.96*max(0, min(1, t))), a[1]+(a[3]-a[1])*(.03+.94*w))
    parts = [o]
    if bitten:
        e = Vector(pts[-1]); d = (e-Vector(pts[-2])).normalized(); q = Vector((0, 0, 1)).rotation_difference(d); f = K.lathe(name+'.in', [(rad[-1]*.93, -.001), (rad[-1]*.80, .003), (rad[-1]*.5, -.002), (rad[-1]*.25, .003), (.0005, 0)], (0, 0, 0), 'pastry.in', 20, caps=False); K.displace(f, .003, 120); K.place(f, e, q); parts.append(f)
    for p in parts:
        for v in p.data.vertices: v.co *= scale; v.co.z = max(v.co.z, .001)
        K.place(p, loc, (0, 0, rot)); c.add(p, 1.6)
def materials():
    M = K.MATS; M.update({'pastry.in': (None, 1, '#EBCF97', .85, 0, 0), 'pastry': (None, 1, '#B9752F', .42, 0, 0), 'jam': (None, 1, '#B8641A', .12, 0, 0), 'pencil': (None, 1, '#C79A34', .4, 0, 0), 'coffee.dry': (None, 1, '#24110A', .3, 0, 0), 'book.green': (None, 1, '#17352B', .6, 0, 0), 'book.red': (None, 1, '#5A2A1E', .6, 0, 0), 'book.blue': (None, 1, '#2A2F3A', .6, 0, 0), 'book.tan': (None, 1, '#6E4527', .6, 0, 0), 'book.sand': (None, 1, '#8A7A56', .6, 0, 0), 'spirit': (None, 1, '#8A4210', .08, 0, 0), 'enamel.shade': (None, 1, '#0F5A3C', .08, 0, 0), 'umbrella': (None, 1, '#15191E', .35, 0, 0)})
    crystal('crystal.water', '#CFE0DC', .20); crystal('crystal.edge', '#F2F6F2', .62); crystal('crystal.spirit', '#8A4210', .8); K.mat('glass.green', color='#1F6B4C', rough=.08)
def crystal(name, col, alpha):
    m = K.mat(name, color=col, rough=.08); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'; return m
def build(c):
    materials(); tabletop(c); credenza(c); portrait(c); sconces(c); downlights(c); corner(c); telescope(c); clock(c)
def apart(c, name, make, parts):
    """Run make(), then lift the pieces whose names end in one of parts out of the room into their own node. Saucer, spoon and coaster stay on the table."""
    i = len(c.S); make(); new = c.S[i:]; mine = [o for o in new if o.name.endswith(parts)]; assert len(mine) == len(parts), (name, [o.name for o in new])
    c.S[i:] = [o for o in new if o not in mine]; mine.sort(key=lambda o: o.data.materials[0].name.startswith('glass'))
    lo = [min(v.co[k] for o in mine for v in o.data.vertices) for k in range(3)]; hi = [max(v.co[k] for o in mine for v in o.data.vertices) for k in range(3)]
    o = K.join(mine, name); K.pivot(o, ((lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2])); c.SEP[name] = o
def tabletop(c):
    M, D, A, W, H = Table(c, 0, 7.02, 180), Table(c, .80, 5.70, 90), Table(c, -.788, 5.92, -90), Table(c, .79, 3.70, 90), Table(c, 0, 2.16, 0)
    M.pad('pad.marjorie', 0, .165, 0); M.pen(.125, .165, 90); M.card('card.marjorie', 0, .44, 0); apart(c, 'cup.marjorie', lambda: M.glass(-.24, .24, .75), GLASS); bell(c, M.p(.25, .28))
    D.pad('pad.dale', .03, .15, 9); D.pen(-.105, .19, 62, 'enamel.green'); D.card('card.dale', -.02, .36, 6); D.glass(.27, .20, .35); apart(c, 'cup.dale', lambda: D.cup(-.24, .17, 200, 'ceramic.green'), CUP); D.stain(-.20, .33, .031, 2)
    A.pad('pad.anika', -.02, .15, -4); A.pencil(.115, .16, 100); A.pencil(.135, .175, 78); A.card('card.anika', .02, .36, -5); A.glass(-.25, .18, .55); apart(c, 'cup.anika', lambda: A.cup(.27, .16, -30), CUP); folders(c, A.p(-.36, .32), -78)
    W.pad('pad.colin', .02, .14, -6); W.pen(.13, .13, 84); W.card('card.colin', .0, .36, 4); apart(c, 'cup.colin', lambda: W.cup(-.25, .19, 160, fill=.2), CUP); W.stain(-.16, .27, .031, 4); W.stain(-.135, .30, .031, 5); W.stain(-.30, .33, .031, 7); W.sheet('agenda.ring', .23, .20, 14); receipts(c, W)
    H.pad('pad.blank', -.02, .17, 0); H.pen(.10, .18, 68); H.card('card.harlow', -.01, .42, 0); H.glass(.25, .30, .85); H.sheet('agenda', -.235, .19, 5)
    E = Table(c, -.79, 3.72, -90); E.card('card.gone', .02, .30, 17, flat=True); E.sheet('agenda', .04, .13, -3)
    # shared middle: jug on a brass tray, pastries, conference phone
    jug(c, (-.33, 4.76, T)); pastries(c, (.33, 4.55, T)); phone(c, (-.04, 4.02, T))
def bell(c, p):
    a = c.add; a(K.lathe('bell.base', [(.036, 0), (.038, .002), (.038, .008), (.035, .011), (.0005, .012)], p, 'black.metal', 36, caps=False), 1.5); a(K.lathe('bell.dome', [(.0335, .013), (.0345, .0145), (.034, .018), (.0325, .028), (.027, .0385), (.018, .0455), (.008, .0485), (.0005, .049)], p, 'brass', 40, caps=False), 1.5); a(K.lathe('bell.btn', [(.0028, .048), (.0028, .056), (.006, .057), (.0068, .0595), (.0045, .062), (.0005, .0626)], p, 'brass', 16, caps=False))
def jug(c, p):
    a = c.add; a(K.lathe('tray', [(.0005, .0035), (.150, .0035), (.156, .006), (.160, .016), (.163, .0165), (.1635, .0145), (.160, .003), (.152, 0), (.0005, 0)], p, 'brass', 64, caps=False), 1.6)
    n = 48; prof = [(.0005, .012), (.052, .012), (.058, .016), (.066, .045), (.068, .085), (.060, .125), (.046, .160), (.043, .185), (.050, .212), (.0525, .212), (.0465, .185), (.0495, .160), (.0635, .125), (.0715, .085), (.0695, .045), (.062, .008), (.050, .0045), (.0005, .0045)]
    q = (p[0]-.02, p[1], p[2]); j = K.lathe('jug', prof, (0, 0, 0), 'glass.water', n, caps=False)
    for v in j.data.vertices:
        k = max(0, (v.co.z-.175)/.037); an = math.atan2(v.co.y, v.co.x+1e-9)-(-2.2); an = (an+pi) % (2*pi)-pi; f = math.exp(-(an/.42)**2)*k*k; v.co.x += cos(-2.2)*.026*f; v.co.y += sin(-2.2)*.026*f; v.co.z += .010*f
    K.place(j, q); c.add(j); c.add(K.lathe('jug.water', [(.0005, .013), (.0515, .013), (.0572, .0165), (.0652, .045), (.0672, .085), (.0612, .118), (.0600, .1172), (.0005, .1172)], q, 'crystal.water', n, caps=False)); rimj(c, q, n)
    u = Vector(q); d = Vector((cos(.94), sin(.94), 0)); z = Vector((0, 0, 1)); c.add(K.tube('jug.h', [u+d*.047+z*.200, u+d*.085+z*.203, u+d*.112+z*.170, u+d*.108+z*.115, u+d*.070+z*.085], .0065, 'glass.water', 12, smooth_path=8))
    for i, (x, y) in enumerate(((.095, .05), (.085, -.065))): lemon(c, i, (p[0]+x, p[1]+y, p[2]+.004))
def rimj(c, q, n):
    a = c.add; o = K.lathe('jug.rim', [(.0498, .2115), (.0512, .2140), (.0528, .2115)], (0, 0, 0), 'crystal.edge', n, caps=False)
    for v in o.data.vertices:
        an = math.atan2(v.co.y, v.co.x+1e-9)+2.2; an = (an+pi) % (2*pi)-pi; f = math.exp(-(an/.42)**2); v.co.x += cos(-2.2)*.026*f; v.co.y += sin(-2.2)*.026*f; v.co.z += .010*f
    a(K.place(o, q)); a(K.lathe('jug.r2', [(.050, .0046), (.0625, .0080), (.0640, .0150)], q, 'crystal.edge', n, caps=False)); a(K.lathe('jug.r3', [(.0612, .1180), (.0575, .1184)], q, 'crystal.edge', n, caps=False))
def lemon(c, i, p):
    a = c.add; a(K.lathe(f'cube.r{i}', [(.0347, .0995), (.0357, .1012), (.0367, .0995)], p, 'crystal.edge', 32, caps=False))
    c.add(K.lathe(f'cube{i}', [(.0005, 0), (.030, 0), (.0345, .100), (.0357, .100), (.0368, .099), (.032, .003), (.031, .001)], (p[0], p[1], p[2]), 'glass.water', 32, caps=False))
def pastries(c, p):
    a = c.add; a(K.lathe('plate', [(.0005, .004), (.060, .004), (.075, .007), (.112, .017), (.1145, .0185), (.113, .0195), (.075, .0098), (.060, .0072), (.0005, .0070)], p, 'ceramic.cream', 64, caps=False), 1.6); a(K.lathe('plate.g', [(.1125, .0190), (.1148, .0190), (.1140, .0202), (.1115, .0194)], p, 'brass', 64, caps=False))
    croissant(c, 'crois1', (p[0]-.035, p[1]+.032, p[2]+.008), 25, .95); croissant(c, 'crois2', (p[0]+.045, p[1]-.02, p[2]+.008), 200, .98, True)
    # danish with apricot, one bite gone
    x, y = p[0]-.036, p[1]-.052; pts = [((.006+.030*t)*cos(t*13), (.006+.030*t)*sin(t*13), .009+.003*(1-t)) for t in [i/60 for i in range(61)]]; o = K.tube('danish', pts, .0085, 'pastry', 10); K.place(o, (x, y, p[2]+.007)); a(o, 1.6); o = K.lathe('danish.j', [(.017, .012), (.013, .019), (.0005, .021)], (x, y, p[2]+.007), 'jam', 20, caps=False); a(K.displace(o, .002, 90))
    r = K.rnd('crumb'); obs = []
    for i in range(34):
        t, d = r.uniform(0, 6.28), abs(r.gauss(0, .085))+.02; on = d < .10; s = r.uniform(.0012, .0032); q = (p[0]+.05+d*cos(t), p[1]-.03+d*sin(t), T+(.0095 if on else .0008)); obs.append(K.rbox(f'crumb{i}', (s*1.5, s, s*.8), q, 'pastry' if i % 3 else 'pastry.in', s*.3, 1, (r.uniform(0, 40), 0, r.uniform(0, 90))))
    for o in obs: a(o, .5)
def phone(c, p):
    a = c.add; n = 72; R = lambda t, r: r*(1+.26*cos(3*(t-pi/2)))
    ring = lambda r: [(p[0]+R(2*pi*i/n, r)*cos(2*pi*i/n), p[1]+R(2*pi*i/n, r)*sin(2*pi*i/n)) for i in range(n)]
    a(K.slab('ph.body', ring(.112), T+.006, T+.034, 'plastic.black', .013, 4), 1.4); a(K.slab('ph.base', ring(.098), T, T+.008, 'black.rubber', .002, 1)); a(K.slab('ph.top', ring(.060), T+.033, T+.0385, 'plastic.cream', .003, 2), 1.4); a(pic('ph.keys', 'keypad', .062, .062, (p[0], p[1]-.004, T+.0392), None, 'y'), 3)
    for k in range(3):  # speaker slots on each lobe
        t = pi/2+k*2*pi/3; d = Vector((cos(t), sin(t), 0)); s = Vector((-d.y, d.x, 0))
        for i in range(5): m = Vector((p[0], p[1], T+.0345))+d*(.088+.0085*i); w = .024-.0035*abs(i-1); a(K.tube(f'ph.s{k}{i}', [m-s*w, m+s*w], .0018, 'black.rubber', 6), .5)
    c.add(K.lathe('ph.led', [(.0032, 0), (.0025, .002), (.0005, .003)], (p[0]+.041, p[1]-.045, T+.038), 'emit.led', 12, caps=False))
    # short straight cable from the far lobe into a brass grommet, hidden behind the phone from the player's seat
    x, y = p[0], p[1]+.112*1.26; g = y+.135
    a(K.lathe('ph.grom', [(.0135, .0006), (.0135, .0036), (.0155, .0048), (.0225, .0044), (.0255, .0022), (.0260, 0)], (x, g, T), 'brass', 36, caps=False), 1.5); a(K.lathe('ph.hole', [(.0136, .0010), (.0005, .0010)], (x, g, T), 'black.rubber', 24, caps=False), .6)
    a(K.tube('ph.boot', [(x, y-.010, T+.016), (x, y+.012, T+.0145)], .0052, 'black.rubber', 12, radii=[.0058, .0040]), .8)
    a(K.tube('ph.cable', [(x, y+.008, T+.0145), (x, y+.045, T+.0062), (x, g-.040, T+.0062), (x, g-.012, T+.0110), (x, g-.001, T+.0075), (x, g, T+.0012)], .0031, 'black.rubber', 10, smooth_path=8), .8)
def folders(c, p, rot):
    for i, (m, t) in enumerate((('felt.green', 0), ('card', 5), ('leather.tan', -3))): c.add(K.rbox(f'folder{i}', (.17, .235, .009), (p[0], p[1], T+.005+i*.0098), m, .002, 2, (0, 0, rot+t)), 1.3)
    a = math.radians(rot-3); c.add(K.rbox('folder.band', (.174, .009, .030), (p[0], p[1], T+.0152), 'brass', .001, 1, (0, 0, rot-3)))
def receipts(c, W):
    r = K.rnd('rec')
    for i in range(6): x, y = W.p(.37+r.uniform(-.03, .03), .14+r.uniform(-.035, .035))[:2]; W.add(pic(f'rec{i}', 'pages' if i % 2 else 'agenda', .042, .105, (x, y, T+.0010+i*.0011), (0, 0, r.uniform(0, 70)), 'y', .012), 1.5)
    q = W.p(.37, .14); c.add(K.lathe('spike.b', [(.026, 0), (.026, .004), (.022, .007), (.0005, .008)], q, 'brass', 28, caps=False)); c.add(K.tube('spike', [Vector(q), Vector(q)+Vector((0, 0, .125))], .0016, 'steel', 8))
CX, CY, CL, CD, CH = X0 = 4.20, 7.25, 2.3, .50, .80
def credenza(c):
    a = c.add; x0 = 4.45-CD; f = x0
    a(K.cut(K.rbox('cr.carc', (CD, CL, .60), (4.45-CD/2, CY, .44), 'walnut', .008, 2, grain='y'), '+x')); a(K.cut(K.rbox('cr.top', (CD+.035, CL+.05, .035), (4.45-CD/2-.012, CY, .7575), 'marble.green', .008, 3, grain='y'), '+x'), 1.5); a(K.cut(K.rbox('cr.line', (CD+.006, CL+.01, .010), (4.45-CD/2, CY, .735), 'brass', .002, 1), '+x'))
    a(K.cut(K.rbox('cr.plinth', (CD-.08, CL-.12, .10), (4.45-CD/2+.03, CY, .09), 'walnut.dark', .004, 1), '+x-z'))
    for y in (CY-CL/2+.07, CY, CY+CL/2-.07): a(K.cyl(f'cr.leg{y:.1f}', .018, .14, (x0+.05, y, 0), 'brass', 18, .004))
    n = 4; w = (CL-.06)/n
    for i in range(n):
        y = CY-CL/2+.03+(i+.5)*w; a(K.rbox(f'cr.fr{i}', (.012, w-.008, .54), (x0-.004, y, .44), 'walnut.dark', .003, 1, grain='z'))
        m = 15
        for j in range(m): yy = y-w/2+.028+(w-.056)*j/(m-1); a(K.cut(K.rbox(f'cr.rd{i}{j}', (.020, .0335, .50), (x0-.012, yy, .44), 'walnut', .0098, 3, grain='z'), '+x'))
        s = 1 if i % 2 == 0 else -1; k = y+s*(w/2-.014); a(K.tube(f'cr.hd{i}', [(x0-.022, k, .36), (x0-.040, k, .37), (x0-.040, k, .51), (x0-.022, k, .52)], .0058, 'brass', 10, smooth_path=3))
    top = .775; plant(c, (4.17, 8.14, top)); award(c, (4.10, 7.24, top)); lamp(c, (4.18, 6.34, top)); books(c, (4.24, 6.68, top)); decanter(c, (4.16, 7.70, top))
def plant(c, p):
    """It has been in that corner since the merger."""
    a = c.add; a(K.lathe('pl.pot', [(.060, 0), (.075, .002), (.079, .010), (.098, .085), (.108, .150), (.112, .156), (.112, .176), (.108, .180), (.100, .178), (.097, .150)], p, 'ceramic.green', 44, None, .004, 22, caps=False), 1.4); s = K.lathe('pl.soil', [(.099, .150), (.05, .160), (.0005, .158)], p, 'soil', 28, caps=False); a(K.displace(s, .005, 40)); a(K.lathe('pl.sauc', [(.0005, .002), (.10, .002), (.115, .008), (.117, .014), (.110, .010), (.0005, .006)], p, 'ceramic.green', 40, caps=False))
    r = K.rnd('sadplant'); P = Vector(p)+Vector((0, 0, .155))
    for i in range(11):
        t = i*2.4+r.uniform(-.3, .3); d = Vector((cos(t), sin(t), 0)); d.x = d.x*.8-.15; h = r.uniform(.16, .40)*(1.25 if i < 3 else 1); o = r.uniform(.10, .20); dead = i % 4 == 1; m = 'leaf.dead' if dead else 'leaf'
        tip = P+d*(o+.05)+Vector((0, 0, h*.42)); stem = [P, P+d*.018+Vector((0, 0, h*.6)), P+d*(o*.55)+Vector((0, 0, h)), P+d*o+Vector((0, 0, h*.86)), tip]; a(K.tube(f'pl.st{i}', stem, .003, m, 7, smooth_path=6, radii=[.0042-.0024*k/24 for k in range(25)]), .6)
        L = r.uniform(.13, .19); w = L*.27; side = Vector((-d.y, d.x, 0)); droop = Vector((d.x*.30, d.y*.30, -1)).normalized(); up = side.cross(droop); cur = r.uniform(.4, 1.0); tw = r.uniform(-.5, .5)
        def f(u, v, tip=tip, L=L, w=w, side=side, droop=droop, up=up, cur=cur, tw=tw):
            s = (u-.5)*2; ww = w*sin(pi*min(1, v*.93+.035))**.8*(1-.35*v); b = tip+Vector((0, 0, .012)); g = side*cos(tw*v)+up*sin(tw*v); q = b+droop*(L*v)+g*(s*ww)+up*(-abs(s)*ww*.45+cur*L*.35*v*v+.004*sin(v*16)*abs(s)); return tuple(q)
        a(K.grid(f'pl.lf{i}', f, 6, 12, m, thickness=.0012), .8)
    # fallen leaves
    for i, (x, y, q) in enumerate(((-.17, -.10, 40), (-.13, .13, 150))): L = .13; a(K.grid(f'pl.fall{i}', lambda u, v: (((u-.5)*2)*.03*sin(pi*(v*.93+.035)), (v-.5)*L, .004+.018*(v-.5)**2*4+.008*abs(u-.5)*2), 6, 10, 'leaf.dead', thickness=.0012)); K.place(c.S[-1], (p[0]+x, p[1]+y, p[2]), (0, 0, q))
def award(c, p):
    """An award that says nothing."""
    a = c.add; a(K.rbox('aw.base', (.10, .15, .035), (p[0], p[1], p[2]+.0175), 'walnut.dark', .005, 3, grain='y'), 1.5); a(K.rbox('aw.b2', (.085, .13, .012), (p[0], p[1], p[2]+.041), 'brass', .003, 2)); a(K.quad('aw.none', .085, .020, (p[0]-.0504, p[1], p[2]+.0175), 'brass', (0, 0, -90)))
    # faceted star-topped spire
    a(K.lathe('aw.spire', [(.026, .047), (.030, .055), (.012, .075), (.010, .14), (.016, .17), (.034, .185), (.036, .19), (.030, .196), (.008, .20)], p, 'brass', 32, caps=False), 1.2); bm = bmesh.new(); bm.loops.layers.uv.new(K.UV0); C = Vector((p[0], p[1], p[2]+.268)); rim = []
    for i in range(10): t = pi/2+i*pi/5; r = .072 if i % 2 == 0 else .032; rim.append(bm.verts.new(C+Vector((0, r*cos(t), r*sin(t)))))
    for s in (-.019, .019):
        m = bm.verts.new(C+Vector((s, 0, 0)))
        for i in range(10): bm.faces.new((m, rim[i], rim[(i+1) % 10]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); a(K.uv_box(K._obj('aw.star', bm, 'brass', smooth=False)), 1.5)
def lamp(c, p):
    """Banker's lamp, the only warm thing on that side of the room."""
    a = c.add; a(K.lathe('lm.base', [(.0005, .018), (.05, .017), (.085, .012), (.092, .006), (.093, 0)][::-1], p, 'brass', 44, caps=False), 1.2); a(K.lathe('lm.col', [(.022, .014), (.012, .03), (.009, .07), (.013, .10), (.009, .13), (.0085, .30), (.014, .31), (.014, .33), (.006, .34)], p, 'brass', 24, caps=False))
    n = 16; L = .17
    def sh(u, v, r=0): t = pi*(.02+.86*v)-.12; return (p[0]+.012-(.072-r)*cos(t), p[1]+(u-.5)*2*L*(1-.05*sin(pi*v)), p[2]+.300+(.066-r)*sin(t))
    a(K.grid('lm.shade', lambda u, v: sh(1-u, v), 10, n, 'enamel.shade'), 1.4); a(K.grid('lm.in', lambda u, v: sh(u, v, .004), 10, n, 'emit.shade'), 1)
    for s in (0, 1): a(K.tube(f'lm.end{s}', [sh(s, v/16, .002) for v in range(17)], .004, 'brass', 8), .7)
    a(K.tube('lm.bulb', [(p[0]+.005, p[1]-.11, p[2]+.315), (p[0]+.005, p[1]+.11, p[2]+.315)], .012, 'emit.bulb', 12)); a(K.tube('lm.chain', [(p[0]-.04, p[1]+.08, p[2]+.31), (p[0]-.041, p[1]+.081, p[2]+.21)], .0014, 'brass', 6)); a(K.lathe('lm.pull', [(.0005, -.008), (.005, -.004), (.005, .004), (.0005, .008)], (p[0]-.041, p[1]+.081, p[2]+.205), 'brass', 12))
    K.light('lamp', 'AREA', (p[0]-.01, p[1], p[2]+.297), 34, '#FFD9A4', 'warm', .30, (p[0]-.06, p[1], p[2]-1), size_y=.05)
def books(c, p):
    z = p[2]; r = K.rnd('bk')
    for i, (m, w, h) in enumerate((('book.green', .24, .034), ('book.red', .225, .030), ('book.blue', .21, .036), ('book.tan', .20, .026))):
        t = r.uniform(-7, 7); d = .165-.01*i; o = [K.rbox(f'bk{i}.a', (d, w, .004), (0, 0, .002), m, .001, 1), K.rbox(f'bk{i}.b', (d, w, .004), (0, 0, h-.002), m, .001, 1), K.rbox(f'bk{i}.p', (d-.012, w-.012, h-.007), (.003, 0, h/2), 'paper', 0), pic(f'bk{i}.s', f'book{i}', w, h, (-d/2-.0005, 0, h/2), (0, 0, -90))]
        o = K.join(o, f'bk{i}'); K.place(o, (p[0], p[1], z), (0, 0, t)); c.add(o, 1.5); z += h+.0004
def decanter(c, p):
    a = c.add; a(K.rbox('dc.tray', (.20, .30, .008), (p[0], p[1], p[2]+.004), 'brass', .003, 2)); q = (p[0]+.02, p[1]+.03, p[2]+.008); n = 24
    a(K.lathe('dc.b', [(.0005, .006), (.048, .006), (.052, .012), (.056, .06), (.050, .10), (.020, .135), (.015, .17), (.024, .185), (.026, .185), (.0185, .168), (.0235, .137), (.055, .104), (.061, .06), (.057, .008), (.052, 0), (.0005, 0)], q, 'glass.water', n, None, .004, 12, caps=False)); a(K.lathe('dc.w', [(.0005, .007), (.046, .007), (.0505, .013), (.0535, .055), (.0005, .055)], q, 'crystal.spirit', n, caps=False)); a(K.lathe('dc.s', [(.012, .172), (.013, .19), (.020, .196), (.026, .213), (.018, .232), (.0005, .238)], q, 'crystal.edge', 12, caps=False))
    for i, (x, y) in enumerate(((-.05, -.05), (-.045, .125))): a(K.lathe(f'dc.g{i}', [(.0005, .008), (.028, .008), (.031, .075), (.033, .075), (.031, .002), (.0005, .001)], (p[0]+x, p[1]+y-.03, p[2]+.008), 'glass.water', 24, None, .002, 10, caps=False))
def portrait(c):
    a = c.add; x, y, z = 4.462, 7.36, 1.94; w, h = .86, 1.09; a(pic('por.pic', 'portrait', w, h, (x-.022, y, z), (0, 0, -90)), 2.2)
    def fr(name, w, h, prof, m):  # mitred frame: profile (outwards, off the wall)
        bm = bmesh.new(); uvl = bm.loops.layers.uv.new(K.UV0); t = K.tile(K.mat(m)); rows = []
        for o, d in prof: rows.append([bm.verts.new((x-d, y+sy*(w/2+o), z+sz*(h/2+o))) for sy, sz in ((1, -1), (1, 1), (-1, 1), (-1, -1))])
        L = [0]; lm = bm.loops.layers.uv.new(K.UV1); uvl = bm.loops.layers.uv[K.UV0]
        for q, r in zip(prof, prof[1:]): L.append(L[-1]+math.dist(q, r))
        for i in range(len(rows)-1):
            for k in range(4):
                j = (k+1) % 4; f = bm.faces.new((rows[i][k], rows[i][j], rows[i+1][j], rows[i+1][k]))
                for l, vv in zip(f.loops, (L[i], L[i], L[i+1], L[i+1])): l[uvl].uv = (((l.vert.co.z if k % 2 == 0 else l.vert.co.y))/t, vv/t+.13*k); l[lm].uv = ((l.vert.co.z if k % 2 == 0 else l.vert.co.y)+20*k, vv*K._wide(L[-1])+5*k)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); ob = K._obj(name, bm, m, sharp=30)
        if sum(p.normal.x*p.area for p in ob.data.polygons) > 0: ob.data.flip_normals()
        a(ob, 1.5)
    fr('por.f1', w, h, [(-.004, .024), (.004, .036), (.012, .038), (.018, .032)], 'gilt'); fr('por.f2', w+.036, h+.036, [(0, .030), (.010, .044), (.040, .058), (.062, .054), (.074, .040), (.078, .032)], 'walnut.dark'); fr('por.f3', w+.192, h+.192, [(0, .032), (.006, .050), (.014, .054), (.022, .048), (.026, .0)], 'gilt')
    # little carved beads
    obs = []; W2, H2 = w/2+.058, h/2+.058
    for s in (-1, 1):
        for i in range(27): obs.append(K.lathe(f'bd{s}{i}', [(.0105, 0), (.009, .006), (.0005, .009)], (0, 0, 0), 'gilt', 8, caps=False)); K.place(obs[-1], (x-.056, y+(i/26-.5)*2*W2, z+s*H2), (0, -90, 0))
        for i in range(1, 34): obs.append(K.lathe(f'be{s}{i}', [(.0105, 0), (.009, .006), (.0005, .009)], (0, 0, 0), 'gilt', 8, caps=False)); K.place(obs[-1], (x-.056, y+s*W2, z+(i/34-.5)*2*H2), (0, -90, 0))
    a(K.join(obs, 'por.beads'), .5); a(pic('por.plq', 'plaque', .30, .078, (x-.012, y, z-h/2-.185), (0, 0, -90)), 3); a(K.rbox('por.plqb', (.010, .312, .090), (x-.004, y, z-h/2-.185), 'walnut.dark', .003, 2)); a(K.screws('por.scr', [(x-.0135, y+s*.139, z-h/2-.185) for s in (-1, 1)], .005, (-1, 0, 0)), .5)
    # picture light
    zt = z+h/2+.15; L = .27
    for s in (-1, 1): a(K.tube(f'pl.arm{s}', [(x-.0, y+s*.10, zt-.02), (x-.10, y+s*.10, zt+.045), (x-.20, y+s*.10, zt+.03)], .007, 'brass', 10, smooth_path=6))
    g = lambda u, v, r=.030: (x-.20+r*cos(pi*v*1.15-.35), y+(u-.5)*2*L, zt+.012+r*sin(pi*v*1.15-.35)); a(K.grid('pl.sh', g, 2, 14, 'brass')); a(K.grid('pl.shi', lambda u, v: g(1-u, v, .028), 2, 14, 'enamel.cream'))
    for s in (0, 1): a(K.lathe(f'pl.cap{s}', [(.031, 0), (.028, .006), (.0005, .009)], (0, 0, 0), 'brass', 20, caps=False)); K.place(c.S[-1], (x-.20, y+(s-.5)*2*L, zt+.012), (90*(1 if s == 0 else -1), 0, 0))
    a(K.tube('pl.bulb', [(x-.20, y-L*.85, zt+.012), (x-.20, y+L*.85, zt+.012)], .009, 'emit.bulb', 10)); K.light('picture', 'AREA', (x-.200, y, zt+.004), 30, '#FFE2BC', 'warm', .46, (x-.05, y, z-.25), size_y=.03)
def sconces(c):
    import room
    for i, y in enumerate((2.45, 4.7, 6.95)):
        x = -4.5+.115; z = 1.96; a = c.add; a(K.rbox(f'sc.pl{i}', (.014, .085, .30), (x+.004, y, z), 'brass', .005, 3)); a(K.screws(f'sc.sc{i}', [(x+.011, y, z+s*.128) for s in (-1, 1)], .006, (1, 0, 0)), .5)
        a(K.tube(f'sc.arm{i}', [(x, y, z-.05), (x+.05, y, z-.075), (x+.095, y, z-.045)], .008, 'brass', 10, smooth_path=5)); P = (x+.095, y, z-.05)
        a(K.lathe(f'sc.cup{i}', [(.006, -.02), (.018, -.012), (.03, .0), (.047, .02), (.050, .034), (.046, .034), (.03, .012), (.0005, .006)], P, 'brass', 28, caps=False)); a(K.lathe(f'sc.gl{i}', [(.043, .025), (.047, .06), (.052, .13), (.054, .165), (.0525, .165), (.046, .06), (.040, .03)], P, 'emit.sconce', 48, None, .004, 16, caps=False))
        K.light(f'sc{i}', 'POINT', (P[0], y, z+.16), 20, '#FFD39C', 'warm', .035); K.light(f'scd{i}', 'POINT', (P[0]+.02, y, z-.11), 5, '#FFD39C', 'warm', .03)
def downlights(c):
    for i, (x, y, w) in enumerate(((-3.98, 1.32, 1), (-3.98, 3.57, 1), (-3.98, 5.82, .8), (3.98, 1.5, 1), (3.98, 3.75, 1), (3.98, 5.6, .9), (3.62, 8.12, .9))):
        a = c.add; z = 3.10; a(K.lathe(f'dl{i}', [(.052, -.005), (.052, .001), (.046, .012), (.0005, .013)][::-1] if 0 else [(.036, -.004), (.050, -.006), (.054, -.002), (.054, .004)], (x, y, z), 'brass', 28, caps=False)); a(K.lathe(f'dl.e{i}', [(.0005, 0), (.036, 0)], (x, y, z-.0025), 'emit.spot', 20, caps=False))
        n = c.S[-1].data.polygons[0].normal.z
        if n > 0: c.S[-1].data.flip_normals()
        K.light(f'down{i}', 'SPOT', (x, y, z-.03), 330*w, '#FFDAAA', 'warm', .03, (x+(-.12 if x < 0 else .12 if x > 3.5 else 0), y, 0), 62, .85)
def telescope(c):
    """Brass telescope at the window, aimed at the building opposite."""
    a = c.add; P = Vector((3.02, 8.02, 0)); head = P+Vector((0, 0, 1.22)); d = Vector((-.32, .86, -.10)).normalized(); s = Vector((d.y, -d.x, 0)).normalized()
    for i in range(3):
        t = math.radians(30+120*i); f = P+Vector((cos(t)*.36, sin(t)*.36, 0)); top = head+Vector((cos(t)*.035, sin(t)*.035, -.10)); e = top+(f-top)*.52
        for k in (-1, 1): w = Vector((-sin(t), cos(t), 0))*.013*k; a(K.tube(f'te.l{i}{k}', [top+w, e+w*1.1], .0095, 'walnut', 10))
        a(K.tube(f'te.lo{i}', [top+(f-top)*.44, f+(top-f)*.04], .0115, 'walnut', 12, radii=[.013, .010])); a(K.tube(f'te.tip{i}', [f+(top-f)*.045, f], .009, 'brass', 10, radii=[.0125, .003])); a(K.tube(f'te.c{i}', [e+(top-e)*.03, e-(top-e)*.05], .021, 'brass', 14))
        a(K.tube(f'te.st{i}', [P+Vector((0, 0, .52)), top+(f-top)*.56], .0045, 'brass', 8))
    a(K.lathe('te.hub', [(.0005, -.13), (.03, -.128), (.05, -.11), (.05, -.085), (.022, -.075), (.018, -.03), (.03, -.02), (.0005, -.015)], head, 'brass', 28, caps=False))
    a(K.tube('te.fk', [head-s*.052+Vector((0, 0, .03)), head-s*.048-Vector((0, 0, .015)), head+s*.048-Vector((0, 0, .015)), head+s*.052+Vector((0, 0, .03))], .009, 'brass', 10, smooth_path=5)); c0 = head+Vector((0, 0, .035))
    prof = [(-.44, .0005), (-.44, .017), (-.425, .019), (-.41, .012), (-.40, .012), (-.40, .021), (-.33, .021), (-.33, .027), (-.12, .027), (-.12, .033), (-.105, .036), (-.09, .033), (-.09, .036)]; pr2 = [(.33, .036), (.33, .042), (.345, .046), (.42, .046), (.425, .042), (.42, .039), (.40, .036), (.40, .0005)]
    a(K.tube('te.b1', [c0+d*u for u, r in prof], .03, 'brass', 24, radii=[r for u, r in prof], caps=False)); a(K.tube('te.b2', [c0+d*-.09, c0+d*.33], .0375, 'leather.green', 24)); a(K.tube('te.b3', [c0+d*u for u, r in pr2], .03, 'brass', 24, radii=[r for u, r in pr2], caps=False))
    for u in (-.085, .10, .325): a(K.tube(f'te.r{u}', [c0+d*(u-.005), c0+d*(u+.005)], .040, 'brass', 24))
def clock(c):
    """Deco wall clock on the stone. Eight minutes to midnight, and everyone is still here."""
    a = c.add; x, y, z = 4.465, 4.62, 2.02; R = .29; face = lambda o: K.place(o, (x, y, z), (0, -90, 0))
    a(face(K.lathe('ck.case', [(R-.02, 0), (R, .004), (R+.004, .02), (R-.004, .042), (R-.022, .050), (R-.034, .046), (R-.038, .030)], (0, 0, 0), 'brass', 72, caps=False)), 1.4); a(face(K.lathe('ck.ring', [(R-.036, .030), (R-.040, .036), (R-.048, .030)], (0, 0, 0), 'walnut.dark', 72, caps=False)))
    a(face(K.lathe('ck.dial', [(R-.044, .030), (.0005, .030)], (0, 0, 0), 'enamel.cream', 72, caps=False)), 1.6)
    # the dial looks along -x: 'right' on the dial is -y in the room as seen from the table
    def bar(name, ang, r0, r1, w, m, d, h=.004): t = math.radians(ang); r = (r0+r1)/2; a(K.rbox(name, (h, w, r1-r0), (x-d, y-sin(t)*r, z+cos(t)*r), m, min(w, h)*.3, 1, (t, 0, 0) if 0 else (math.degrees(t), 0, 0), grain='z'), 1)
    for i in range(12): big = i % 3 == 0; bar(f'ck.t{i}', i*30, R-.088 if big else R-.076, R-.056, .014 if big else .007, 'brass.dark', .032)
    hh, mm = 11, 52; bar('ck.h', (hh+mm/60)*30, -.03, .125, .015, 'ink', .038); bar('ck.m', mm*6, -.035, .195, .010, 'ink', .042); bar('ck.s', 17*6, -.05, .200, .003, 'brass', .046, .002)
    a(face(K.lathe('ck.cap', [(.013, .034), (.013, .048), (.009, .052), (.0005, .053)], (0, 0, 0), 'brass', 20, caps=False)))
    for i in range(24):  # sunburst rays
        L = .13 if i % 2 == 0 else .075; bar(f'ck.ray{i}', i*15, R+.012, R+.012+L, .011 if i % 2 == 0 else .007, 'brass', .012, .010)
def corner(c):
    """Front right: umbrella stand with one wet umbrella. Front left: a lonely spare chair is already there."""
    a = c.add; p = (3.98, .48, 0); a(K.lathe('um.st', [(.0005, .01), (.105, .01), (.11, .004), (.118, 0), (.120, .02), (.112, .05), (.118, .30), (.128, .54), (.134, .548), (.131, .555), (.122, .548), (.112, .30), (.106, .05), (.0005, .03)], p, 'brass', 40, None, .003, 20, caps=False))
    P = Vector(p); o = K.lathe('um.cl', [(.005, .02), (.012, .05), (.040, .45), (.046, .56), (.030, .60), (.014, .62)], (0, 0, 0), 'umbrella', 32, None, .012, 8, caps=False); K.MATS.setdefault('umbrella', (None, 1, '#15191E', .35, 0, 0)); K.place(o, P+Vector((.02, .01, .03)), (6, 9, 0)); a(o); q = P+Vector((.02, .01, .03)); R = Euler((math.radians(6), math.radians(9), 0)).to_matrix(); a(K.tube('um.h', [q+R @ Vector(v) for v in ((0, 0, .6), (0, 0, .78), (.0, 0, .83), (.03, 0, .865), (.065, 0, .85), (.075, 0, .815))], .0105, 'walnut', 12, smooth_path=6))
