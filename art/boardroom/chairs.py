"""Channel-tufted green leather tub chairs with walnut shells, brass rims and turned walnut legs."""
import math
from math import sin, cos, pi, radians as rad
import kit as K
SEATS = {  # hip point (x, y), direction faced (Blender)
    'marjorie': ((0, 7.75), (0, -1)), 'anika': ((-1.438, 5.92), (1, 0)), 'dale': ((1.45, 5.7), (-1, 0)), 'colin': ((1.45, 3.7), (-1, 0))}
SEAT_Z = .485
def smooth(t): t = max(0, min(1, t)); return t*t*(3-2*t)
def chair(name, tall=0.0):
    """Local space: hip at the origin, faces -Y."""
    ob = []; A = rad(112); n = 11
    top = lambda a: .69+(.33+tall)*smooth((cos(a)+.18)/1.05)      # rim height by angle: high back, low arms
    def base(a, r): return (sin(a)*(r+.012), .03+cos(a)*(r-.0)*1.02 if cos(a) > 0 else .03+cos(a)*(r+.02)*1.25)
    z0 = .40
    def inner(u, v):
        a = -A+2*A*u; k = abs(sin(pi*n*u)); puff = .030*(k**.55)*min(1, (1-v)*9+.25)**.5; lean = .055*v*max(0, cos(a)); r = .285-puff+.0
        x, y = base(a, r); e = smooth(v); z = z0+(top(a)-z0)*v
        roll = max(0, (v-.86)/.14); x2, y2 = base(a, r+roll**2*.05); return (x2+sin(a)*lean, y2+cos(a)*lean*1.6, z+.012*sin(pi*min(1, roll))-.004*roll)
    ob.append(K.grid(name+'.tuft', inner, n*8, 14, 'leather.green', tile_uv=(1.25/.55, .6/.55)))
    def outer(u, v):
        a = A-2*A*u; lean = .055*v*max(0, cos(a)); x, y = base(a, .333-.03*(1-v)**2); return (x+sin(a)*lean, y+cos(a)*lean*1.6, z0-.06+(top(a)-z0+.055)*v)
    ob.append(K.grid(name+'.shell', outer, 40, 10, 'walnut', tile_uv=(1.4/1.4, .6/1.4)))
    rim = []
    for i in range(41): a = -A+2*A*i/40; lean = .055*max(0, cos(a)); x, y = base(a, .333); rim.append((x+sin(a)*lean, y+cos(a)*lean*1.6, top(a)-.002))
    ob.append(K.tube(name+'.rim', rim, .0085, 'brass', 8))
    for s in (0, 1):  # arm fronts
        u = s; pts = [inner(u, v/8) for v in range(9)]; q = [outer(1-u, v/8) for v in range(9)]
        ob.append(K.tube(f'{name}.arm{s}', [((a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2) for a, b in zip(pts, q)], .031, 'leather.green', 10, radii=[.030]*8+[.024]))
    # seat cushion: fat pillow with piping
    def cushion(u, v):
        a = 2*pi*u; e = .5; cs, sn = cos(a), sin(a); m = 4.2; r = (abs(cs)**m+abs(sn)**m)**(-1/m); ph = -pi/2+pi*v; k = abs(cos(ph))**.45; h = math.copysign(abs(sin(ph))**.8, sin(ph))
        x, y = cs*r*.262*k, sn*r*.262*k-.055; dome = .016*(1-min(1, (x/.26)**2+((y+.055)/.26)**2)) if v > .5 else 0; return (x, y, .425+.052*h+dome)
    ob.append(K.lm_box(K.grid(name+'.seat', cushion, 48, 16, 'leather.green', tile_uv=(1.9/.55, .7/.55))))
    pipe = []
    for i in range(48): a = 2*pi*i/48; cs, sn = cos(a), sin(a); r = (abs(cs)**4.2+abs(sn)**4.2)**(-1/4.2); pipe.append((cs*r*.2555, sn*r*.2555-.055, .4585))
    ob.append(K.tube(name+'.pipe', pipe, .0048, 'leather.green', 6, cyclic=True))
    ob.append(K.slab(name+'.frame', K.rrect(0, -.03, .52, .50, .12, 5), .325, .375, 'walnut', .012, 2, grain='x'))
    ob.append(K.slab(name+'.fline', K.rrect(0, -.03, .526, .506, .122, 5), .345, .353, 'brass', .002, 1))
    for sx in (-1, 1):
        for sy in (-1, 1):
            t = (sx*.255, .0-.03+sy*.235, 0); prof = [(.0105, .0), (.012, .03), (.0125, .058), (.0145, .06), (.0215, .33)]
            leg = K.lathe(f'{name}.leg{sx}{sy}', prof[2:], (0, 0, 0), 'walnut.dark', 14); fer = K.lathe(f'{name}.fer{sx}{sy}', prof[:3]+[(.0145, .058)], (0, 0, 0), 'brass', 14)
            for o in (leg, fer):
                for v in o.data.vertices: k = 1-v.co.z/.33; v.co.x += sx*(.255-.035+.035*k); v.co.y += -.03+sy*(.235-.03+.035*k)
                o.data.update(); ob.append(o)
    # brass studs along the shell's lower edge
    pts = []
    for i in range(1, 20): a = -A+2*A*i/20; x, y = base(a, .318); pts.append((x, y, .385))
    o = K.join(ob, name); return o
def build(c):
    proto = chair('chair'); boss = chair('boss', .17); r = K.rnd('chairs')
    def put(name, x, y, face, turn=0, sep=False):
        a = math.degrees(math.atan2(face[0], -face[1]))+turn; o = K.clone(boss if name == 'chair.marjorie' else proto, name, (x, y, 0), (0, 0, a)); K.weight(o, .8)
        if sep: K.pivot(o, (x, y, 0)); c.SEP[name] = o
        else: c.add(o)
    for k, ((x, y), f) in SEATS.items(): put('chair.'+k, x, y, f, r.uniform(-3, 3))
    put('chair.empty', -1.56, 3.62, (1, 0), 13)
    put('chair.player', 0, 1.35, (0, 1), 0, sep=True)
    import bpy; bpy.data.objects.remove(proto); bpy.data.objects.remove(boss)
    for k, ((x, y), f) in SEATS.items(): K.empty('seat.'+k, (x, y, SEAT_Z), (f[0], f[1], 0), 'seat')
