"""Augustus Pell, founder: a clay puppet lit like an old master, then turned into brush strokes by paint.py."""
import sys, os, math
from math import sin, cos, pi
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit')); import kit as K, bpy
from mathutils import Vector, noise
K.reset(); s = bpy.context.scene
def clay(name, col, rough=.55, sss=.15):
    m = K.mat(name, color=col, rough=rough); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.06, .025, .015); return name
skin = clay('skin', '#C98B68'); hair = clay('hair', '#CFC6B4', .7, .05); coat = clay('coat', '#15181A', .8, 0); shirt = clay('shirt', '#E9DFC8', .8, .05); tie = clay('tie', '#1D4A38', .5, 0); eye = clay('eye', '#E8E0CF', .15, 0); iris = clay('iris', '#15100C', .08, 0)
def ball(name, c, r, m, rot=None, f=None, seg=48):
    def g(u, v):
        a, b = 2*pi*u, -pi/2+pi*v; p = Vector((cos(a)*cos(b), sin(a)*cos(b), sin(b))); p = f(p) if f else p; return (p.x*r[0], p.y*r[1], p.z*r[2])
    o = K.grid(name, g, seg, seg//2, m); K.place(o, c, rot); K.displace(o, .006, 5); return o
def head(p):  # long jowly egg
    q = p.copy(); j = max(0, -p.z); q.x *= 1+.16*j-.10*max(0, p.z); q.y *= 1+.05*j; q.z *= 1.0; q.y -= .10*max(0, -p.z)*max(0, -p.y); return q
ball('head', (0, 0, 0), (.50, .54, .68), skin, f=head, seg=96)
ball('nose', (0, -.60, -.06), (.115, .16, .13), skin); ball('bridge', (0, -.53, .10), (.06, .10, .20), skin, (-12, 0, 0))
for x in (-1, 1):
    ball(f'nos{x}', (x*.085, -.56, -.10), (.06, .08, .055), skin); ball(f'ear{x}', (x*.53, .02, .02), (.07, .13, .19), skin, (0, x*8, 0)); ball(f'cheek{x}', (x*.27, -.40, -.17), (.17, .14, .14), skin)
    ball(f'eye{x}', (x*.19, -.455, .15), (.095, .085, .095), eye); ball(f'iris{x}', (x*.19+.045, -.532, .160), (.036, .018, .040), iris)   # glancing sideways, not sure at all
    ball(f'lid{x}', (x*.19, -.452, .172), (.108, .098, .086), skin, (-26, 0, x*4)); ball(f'bag{x}', (x*.19, -.462, .055), (.10, .06, .04), skin)
    n = 7
    for i in range(n): t = i/(n-1); ball(f'brow{x}{i}', (x*(.08+.24*t), -.545+.06*t, .305+.07*sin(t*2.4)-(.02 if x > 0 else -.03)*(1-t)), (.055, .045, .038), hair, (0, x*(30-60*t), 0))
    # walrus moustache, fat sculpted locks
    for i in range(9):
        t = i/8; pts = [(x*(.015+.03*i), -.60+.03*t, -.17), (x*(.05+.045*i), -.66+.08*t, -.24-.02*t), (x*(.07+.052*i), -.62+.12*t, -.36+.05*t), (x*(.08+.062*i), -.57+.14*t, -.43+.16*t*t)]
        K.tube(f'mo{x}{i}', pts, .04, hair, 10, smooth_path=6, radii=[.022+.034*sin(pi*min(1, k/18*.9+.1)) for k in range(19)])
    for i in range(8):  # side tufts
        a = i/7; K.tube(f'tuft{x}{i}', [(x*.47, .0+.15*a, .28-.34*a), (x*(.60+.03*sin(i*2)), .04+.15*a, .34-.33*a), (x*(.66+.05*sin(i*3)), .12+.15*a, .22-.36*a)], .05, hair, 10, smooth_path=6, radii=[.02+.045*sin(pi*(k/12*.85+.12)) for k in range(13)])
ball('mouth', (0, -.50, -.44), (.10, .06, .025), skin); ball('chin', (0, -.40, -.60), (.15, .11, .085), skin); K.light('low', 'AREA', (-.6, -3.2, -2.4), 70, '#FFE0B8', size=1.6, aim=(0, 0, -.5))
K.tube('monocle', [(.21+.125*cos(a), -.56+.01*sin(a), .15+.125*sin(a)) for a in [i*2*pi/40 for i in range(40)]], .012, 'brass', 10, cyclic=True); K.tube('chain', [(.33, -.55, .12), (.42, -.50, -.25), (.36, -.52, -.6), (.28, -.62, -.95)], .006, 'brass', 8, smooth_path=8)
K.lathe('neck', [(.26, -.9), (.27, -.55), (.30, -.4)], (0, .02, 0), skin, 40)
for x in (-1, 1): K.grid(f'collar{x}', lambda u, v, x=x: (x*(.03+.33*u), -.36+.36*u*u-.05*v, -.60-.24*v*(1-.5*u)+.05*u), 12, 8, shirt, thickness=.02)
K.grid('shirt', lambda u, v: ((u-.5)*.8*(.35+.65*v), -.40-.16*cos((u-.5)*3)*v, -.66-.75*v), 16, 16, shirt)
ball('knot', (0, -.47, -.74), (.10, .08, .09), tie); K.grid('tie', lambda u, v: ((u-.5)*(.13+.16*v), -.52-.10*v-.02*cos((u-.5)*3), -.80-.6*v), 8, 12, tie, thickness=.02)
ball('body', (0, .08, -1.55), (1.02, .56, .95), coat, f=lambda p: Vector((p.x*(1-.12*max(0, p.z)), p.y, math.copysign(abs(p.z)**.75, p.z))))
for x in (-1, 1): K.grid(f'lapel{x}', lambda u, v, x=x: (x*(.10+.20*u+.16*(1-v)*(.4+u)), -.40-.17*v-.05*u*(1-u)*4+.12*u*u, -.72-.72*v+.10*u*(1-v)), 10, 14, coat, thickness=.03)
K.lathe('pin', [(.03, 0), (.028, .015), (.001, .022)], (0, -.56, -.78), 'brass', 16, (90, 0, 0)); K.text('lbl', '', .1, (0, 0, 0)) if False else None
K.grid('bg', lambda u, v: ((u-.5)*7, 1.6, (v-.5)*6), 2, 2, clay('bg', '#26382C', .9, 0))
K.light('key', 'AREA', (-2.3, -2.6, 2.2), 230, '#FFDCA8', size=.9, aim=(0, 0, 0)); K.light('fill', 'AREA', (2.8, -2, .2), 90, '#C9B89A', size=2.4, aim=(0, 0, -.5)); K.light('rim', 'AREA', (1.8, 1.2, 1.7), 90, '#FFC98A', size=.6, aim=(0, 0, 0)); K.light('bgl', 'AREA', (-1.2, .9, -.3), 14, '#E8D9A0', size=.8, aim=(-.6, 1.6, .2))
K.render(K.camera('p', (0, -6.6, -.14), (0, 0, -.32), 19.5), os.path.join(os.path.dirname(os.path.abspath(__file__)), 'img', 'portrait_raw.png'), 1360, 1720, 64, .2)
