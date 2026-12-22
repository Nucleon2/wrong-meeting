"""The star: a long soft-cornered walnut boat table with brass inlay and a leather centre strip."""
import math
from math import sin, cos, pi
import bmesh
import kit as K
CY, HL, TOP = 4.6, 2.5, .76
N = 160
def outline(hw=.70, bulge=.15, hl=HL, n=5.2):
    out = []
    for i in range(N):
        a = 2*pi*i/N; cs, sn = cos(a), sin(a); y = hl*math.copysign(abs(sn)**(2/n), sn); w = hw+bulge*(1-(y/hl)**2); out.append((w*math.copysign(abs(cs)**(2/n), cs), CY+y))
    # even spacing keeps the bevels clean
    P = out+[out[0]]; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1]+math.dist(a, b))
    res = []; j = 0
    for i in range(N):
        t = L[-1]*i/N
        while L[j+1] < t: j += 1
        k = (t-L[j])/(L[j+1]-L[j]); res.append((P[j][0]+(P[j+1][0]-P[j][0])*k, P[j][1]+(P[j+1][1]-P[j][1])*k))
    return res
def leather_outline(d=0): return K.inset(outline(.205, .045, 1.93, 6), d)
def build(c):
    add = c.add; O = outline(); t = 1.6
    IN = K.inset(O, .012)
    book = lambda x, y: ((abs(y-CY)+.13)/t, (abs(x)*1.0+.31)/t)                 # book-matched from the middle
    band = K.inset(O, .095); line = K.inset(O, .101); L0, L1 = leather_outline(), leather_outline(.006)
    # cross-banded rim: grain runs across the edge
    rim = K.flat('table.rim', [IN, band], TOP, 'top.table')
    me = rim.data; uvl = me.uv_layers[K.UV0]; n = N; per = 0; ds = []
    for i in range(n): ds.append(per); per += math.dist(IN[i], IN[(i+1) % n])
    for p in me.polygons:
        for li in p.loop_indices:
            v = me.loops[li].vertex_index; i = v % n; inner = v >= n; d = ds[i]
            if p.index == n-1 and i == 0: d = per
            uvl.data[li].uv = ((.1 if inner else 0)/t+.2+.13*math.floor(d/.42), d/t)
    add(K.weld([rim, K.flat('table.line', [band, line], TOP, 'brass'), K.flat('table.field', [line, L0], TOP, 'top.table', uv=book), K.flat('table.line2', [L0, L1], TOP, 'brass'), K.flat('table.leather', [L1], TOP, 'leather.green', uv=lambda x, y: (y/.55, x/.55))], 'table.top'), 2.6)
    st = K.inset(L1, .012); add(K.stitches('table.stitch', [(x, y, TOP+.0008) for x, y in st+[st[0]]], 'thread', .008, .005, .0007), 1)
    # edge profile: bullnose, brass band, undercut
    prof = [(.012, TOP), (.0035, TOP-.0035), (0, TOP-.012), (0, TOP-.020), (.003, TOP-.022)]
    add(sweep('table.edge1', O, prof, 'walnut.table'), 1.6)
    add(sweep('table.edge2', O, [(.003, TOP-.022), (-.002, TOP-.024), (-.002, TOP-.032), (.003, TOP-.034)], 'brass'), 1)
    add(sweep('table.edge3', O, [(.003, TOP-.034), (.001, TOP-.037), (.002, TOP-.044), (.03, TOP-.060), (.10, TOP-.072), (.22, TOP-.074)], 'walnut.table'), 1)
    add(K.slab('table.under', K.inset(O, .2), TOP-.12, TOP-.07, 'walnut.dark', .01, 2))
    for i, y in enumerate((CY-1.42, CY+1.42)): pedestal(c, i, y)
    add(K.rbox('table.stretch', (.12, 2.4, .07), (0, CY, .19), 'walnut.dark', .02, 3)); add(K.rbox('table.stretch.b', (.05, 2.4, .012), (0, CY, .231), 'brass', .003, 2))
def sweep(name, outline, prof, material):
    """Carry (inset, z) profile points around the outline."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new(K.UV0); t = K.tile(K.mat(material)); n = len(outline); rows = [[bm.verts.new((x, y, z)) for x, y in K.inset(outline, d)] for d, z in prof]
    P = outline; ds = [0]
    for i in range(n): ds.append(ds[-1]+math.dist(P[i], P[(i+1) % n]))
    v = [0]
    for a, b in zip(prof, prof[1:]): v.append(v[-1]+math.dist(a, b))
    lm = bm.loops.layers.uv.new(K.UV1); uvl = bm.loops.layers.uv[K.UV0]; wv = K._wide(v[-1])
    for r in range(len(rows)-1):
        for i in range(n):
            o, oy = K._strip(ds[i], 2.0); j = (i+1) % n; f = bm.faces.new((rows[r+1][i], rows[r+1][j], rows[r][j], rows[r][i]))
            for l, uv in zip(f.loops, ((ds[i], v[r+1]), (ds[i+1], v[r+1]), (ds[i+1], v[r]), (ds[i], v[r]))): l[uvl].uv = (uv[0]/t, uv[1]/t+.3); l[lm].uv = (uv[0]-o, uv[1]*wv+oy)
    return K._obj(name, bm, material, sharp=50)
def pedestal(c, i, y):
    add = c.add; n = 26; sx, sy = 1.0, 1.25
    prof = [(.255, .055), (.262, .075), (.235, .12), (.205, .22), (.19, .34), (.195, .46), (.225, .56), (.275, .635), (.285, .66)]
    # reeded trunk: fine profile, grooves between rounded staves
    add(K.lathe(f'ped{i}.trunk', prof, (0, y, 0), 'walnut', n*6, None, .026, n, caps=False, sx=sx, sy=sy))
    add(K.lathe(f'ped{i}.foot', [(.30, 0), (.335, .004), (.34, .012), (.34, .03), (.33, .042), (.28, .055), (.2, .057)], (0, y, 0), 'walnut.dark', 64, sx=sx, sy=sy, caps=False))
    add(K.lathe(f'ped{i}.ring', [(.262, .052), (.279, .056), (.283, .066), (.279, .076), (.262, .080)], (0, y, 0), 'brass', 64, sx=sx, sy=sy, caps=False))
    add(K.lathe(f'ped{i}.neck', [(.18, .325), (.197, .329), (.201, .34), (.197, .351), (.18, .355)], (0, y, 0), 'brass', 64, sx=sx, sy=sy, caps=False))
