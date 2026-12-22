"""Pendant, coves, sconces, picture light, projector, screen, sky for bakes, anchors and cameras."""
import math
from math import sin, cos, pi
import kit as K
from mathutils import Vector
SCR = Vector((-2.91, 7.9, 1.98)); ANG = 22.0; PROJ = Vector((1.9, 3.2, 2.78)); PEND = (2.92, 4.6, 6.28); RIM = 2.27
sn = (sin(math.radians(ANG)), -cos(math.radians(ANG)), 0)   # screen normal
# name: (position, target, vertical fov) in Blender coords
VIEWS = {'hero': ((-.62, .12, 1.62), (.12, 6.2, 1.10), 44), 'player': ((0, 1.35, 1.28), (0, 7.7, 1.22), 50), 'door': ((0, -3.2, 1.6), (0, 6, 1.35), 40),
         'table': ((.62, 2.55, 1.06), (-.12, 4.9, .74), 38), 'seat': ((2.9, 1.3, 1.5), (-1.6, 6.6, 1.1), 48), 'side': ((-3.4, 1.0, 1.55), (3.9, 7.3, 1.2), 50), 'right': ((-1.0, 5.4, 1.5), (4.4, 7.3, 1.4), 45), 'title': ((1.9, .35, 1.15), (-.55, 6.6, 1.35), 46)}
def build(c):
    screen(c); projector(c); sky(c); pendant(c); fill(c); outside(c); anchors(c)
def pendant(c):
    add = c.add; zb = 2.70; y0, y1 = PEND[0]-.42, PEND[-1]+.42
    add(K.tube('pend.bar', [(0, y0, zb), (0, y1, zb)], .016, 'brass', 14))
    for y in (y0, y1): add(K.lathe(f'pend.fin{y:.1f}', [(.0005, -.034), (.012, -.03), (.024, -.012), (.026, 0), (.024, .012), (.012, .03), (.0005, .034)], (0, y, zb), 'brass', 20, (90, 0, 0)))
    for y in (PEND[0]+.78, PEND[-1]-.78):
        add(K.tube(f'pend.rod{y:.1f}', [(0, y, zb), (0, y, 3.10)], .009, 'brass', 10)); add(K.lathe(f'pend.rose{y:.1f}', [(.075, 3.099), (.07, 3.085), (.03, 3.075), (.018, 3.05), (.012, 3.03)], (0, y, 0), 'brass', 28)); add(K.lathe(f'pend.col{y:.1f}', [(.016, -.03), (.026, -.024), (.028, 0), (.026, .024), (.016, .03)], (0, y, zb), 'brass', 20))
    for i, y in enumerate(PEND):
        add(K.tube(f'pend.stem{i}', [(0, y, zb), (0, y, RIM+.27)], .010, 'brass', 10))
        out = [(.285, 0), (.283, .012), (.268, .045), (.235, .10), (.185, .15), (.12, .19), (.062, .21), (.05, .222)]; inn = [(r-.006, z-.002) for r, z in out[1:]]
        add(K.lathe(f'pend.shade{i}', out, (0, y, RIM), 'enamel.green', 56, caps=False)); add(K.lathe(f'pend.in{i}', [(.281, 0)]+inn+[(.001, .215)], (0, y, RIM), 'emit.shade', 56, caps=False)); flip(c.S[-1])
        add(K.lathe(f'pend.lip{i}', [(.279, -.004), (.287, -.005), (.290, .002), (.286, .010)], (0, y, RIM), 'brass', 56, caps=False)); add(K.lathe(f'pend.cap{i}', [(.066, .205), (.070, .212), (.060, .232), (.036, .250), (.022, .285), (.012, .292)], (0, y, RIM), 'brass', 28, caps=False))
        b = K.lathe(f'pend.bulb{i}', [(.0005, 0), (.02, .004), (.034, .018), (.040, .038), (.034, .060), (.02, .085), (.016, .11)], (0, y, RIM+.055), 'emit.bulb', 20, caps=False); add(b)
        K.light(f'pend{i}', 'POINT', (0, y, RIM+.045), 112, '#FFDFB4', 'warm', .035)
def flip(o):
    o.data.flip_normals()
def coves(c):
    K.mat('emit.cove', emit='#FFCE94', strength=64); K.mat('emit.shade', emit='#6F5438', strength=3)
    b = K.mat('emit.bulb', emit='#FFDDB0', strength=4); K.mat('emit.sconce', emit='#CF9860', strength=3); K.mat('emit.spot', emit='#FFE0B4', strength=5); K.mat('emit.led', emit='#7CFFB0', strength=4); K.mat('emit.projector', emit='#DCEBFF', strength=12)
def fill(c):
    """Room bounce: big soft sources nobody sees. Lifts the darkest third without flattening the pools."""
    for n, p, w, aim, sx, sy in (('fill.down', (0, 4.5, 2.95), 34, (0, 4.5, 0), 8, 8), ('fill.up', (0, 4.6, 1.15), 24, (0, 4.6, 3), 7.5, 7.5), ('fill.left', (-1.6, 4.3, 1.5), 16, (-4.5, 4.3, 1.4), 7, 1.6), ('fill.right', (1.6, 5.2, 1.5), 17, (4.5, 5.2, 1.5), 7, 1.6), ('fill.back', (1.6, 7.2, 1.3), 13, (1.8, 9, 1.0), 5, 1.4)):
        o = K.light(n, 'AREA', p, w, '#FFE2C0', 'warm', sx, aim, size_y=sy); hide(o)
def outside(c):
    """A little office light on the corridor side of the doors."""
    for n, p, w in (('out.l', (-2.4, -1.7, 2.75), 16), ('out.r', (2.4, -1.7, 2.75), 16), ('out.c', (0, -1.3, 2.85), 12)): hide(K.light(n, 'AREA', p, w, '#FFDDB0', 'warm', .7, (p[0]*.7, 0, 1.5)))
def screen(c):
    rot = (0, 0, ANG); at = lambda x, y, z: (SCR.x+x*cos(math.radians(ANG))-y*sin(math.radians(ANG)), SCR.y+x*sin(math.radians(ANG))+y*cos(math.radians(ANG)), z)
    s = K.quad('screen.slide', 3.2, 1.8, tuple(SCR), 'screen.slide', rot); K.pivot(s, tuple(SCR)); c.SEP['screen.slide'] = s
    # slide spill, its own light layer
    K.light('spill', 'AREA', (SCR.x+sn[0]*.02, SCR.y+sn[1]*.02, SCR.z), 60, '#DCEBFF', 'screen', 3.1, (SCR.x+sn[0], SCR.y+sn[1], SCR.z), size_y=1.7)
    add = c.add; add(K.rbox('scr.back', (3.3, .03, 1.9), at(0, .02, SCR.z), 'walnut.dark', .006, 2, rot, grain='x'))
    for z in (-.945, .945): add(K.rbox(f'scr.f{z}', (3.34, .055, .07), at(0, .003, SCR.z+z), 'walnut', .01, 3, rot, grain='x'))
    for x in (-1.645, 1.645): add(K.rbox(f'scr.s{x}', (.07, .055, 1.9), at(x, .003, SCR.z), 'walnut', .01, 3, rot, grain='z'))
    for x in (-1.05, 1.05):
        add(K.tube(f'scr.leg{x}', [at(x, .07, .03), at(x, .07, 2.5)], .016, 'brass', 12)); add(K.rbox(f'scr.foot{x}', (.07, .62, .035), at(x, .05, .032), 'walnut', .012, 3, rot, grain='y'))
    add(K.rbox('scr.bar', (2.1, .028, .055), at(0, .07, .46), 'walnut', .008, 2, rot, grain='x'))
def projector(c):
    p = PROJ; d = (SCR-p).normalized(); add = c.add; yaw = math.degrees(math.atan2(-d.x, d.y))
    R = lambda x, y, z: (p.x+x*cos(math.radians(yaw))-y*sin(math.radians(yaw)), p.y+x*sin(math.radians(yaw))+y*cos(math.radians(yaw)), p.z+z); rot = (0, 0, yaw)
    add(K.rbox('proj.body', (.30, .40, .13), R(0, 0, 0), 'plastic.cream', .028, 4, rot)); add(K.rbox('proj.band', (.304, .404, .016), R(0, 0, -.02), 'walnut', .006, 2, rot, grain='y'))
    add(K.tube('proj.lens', [R(.06, .19, .005), R(.06, .255, .0)], .045, 'brass', 28)); add(K.tube('proj.lens2', [R(.06, .25, .0), R(.06, .27, -.002)], .052, 'brass.dark', 28)); add(K.tube('proj.glass', [R(.06, .268, 0), R(.06, .273, 0)], .038, 'emit.projector', 24))
    add(K.cyl('proj.pole', .018, 3.26-p.z-.05, R(0, 0, .05), 'brass', 16)); add(K.cyl('proj.rose', .06, .02, R(0, 0, 3.24-p.z), 'brass', 24))
    for i in range(7): add(K.rbox(f'proj.v{i}', (.003, .1, .05), R(.151, -.12+i*.018, .02), 'plastic.black', .001, 1, (0, 0, yaw)))
    K.empty('light.projector', R(.06, .28, 0), tuple(d), 'seat')
def hide(o):
    o.visible_camera = o.visible_transmission = o.visible_glossy = False
def sky(c):
    """Blue hour for bakes and stills. Not exported."""
    for i, (x, w) in enumerate(((-3.55, 1.4), (-2.0, 1.4), (0, 2.3), (2.0, 1.4), (3.2, .9))): o = K.light(f'sky{i}', 'AREA', (x, 9.12, 1.75), 58*w/1.4, '#4E7BD0', 'cool', w, (x*.8, 5, .1), size_y=2.1); hide(o)
    import os
    m = K.image_mat('backdrop', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'img', 'city.png'), emit=1.1); m['layer'] = 'cool'; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = 0; m.node_tree.links.remove(b.inputs['Base Color'].links[0]); b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    q = K.quad('backdrop', 46, 18, (0, 30, 2.6), 'backdrop'); q['nobake'] = 1; q.visible_diffuse = False
def anchors(c):
    for v, (p, t, f) in VIEWS.items(): K.empty('cam.'+v, p, Vector(t)-Vector(p), fov=f)
    K.empty('player.seat', (0, 1.35, 1.28), (0, 1, 0)); K.empty('hotspot.seat', (0, 1.5, .9), (0, 1, 0))
    for i, y in enumerate(PEND): K.empty(f'light.pendant{i}', (0, y, RIM+.04), (0, 0, -1), 'seat')
    K.empty('light.screen', tuple(SCR), sn, 'seat')
