# Augustus Pell: generous moustache, no ideas. Sculpted from blobs, voxel remeshed.
def _bust():
    bm = bmesh.new()
    def b(c, r, s=(1, 1, 1), rx=0, rz=0, ry=0, sub=3):
        m = Matrix.Translation(c) @ Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_matrix().to_4x4() @ Matrix.Diagonal((s[0] * r, s[1] * r, s[2] * r, 1))
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1, matrix=m)
    # socle, chest cut like a classical bust, shoulders, coat
    b((0, .02, 0), .085, (1, .38, .9)); b((0, .075, .0), .06, (.9, 1, .8)); b((0, .165, .0), .15, (1.18, .6, .66)); b((0, .13, .01), .11, (1.1, .75, .8))
    for s in (-1, 1):
        b((s * .135, .18, -.005), .068, (1.05, .85, 1)); b((s * .05, .185, .088), .06, (.55, 1.25, .28), rz=s * 26, ry=s * 12)    # shoulder, lapel
        b((s * .036, .243, .088), .03, (1.15, .78, .55), rz=s * 8)      # bow tie
    b((0, .243, .096), .015); b((0, .265, -.004), .07, (1, .95, 1))      # knot, neck
    # head: egg skull, wide jaw, double chin
    b((0, .425, -.012), .118, (.92, 1.08, 1.04)); b((0, .35, .02), .092, (1.05, .85, .98)); b((0, .305, .045), .052, (1.25, .7, 1)); b((0, .327, .088), .026, (1.15, .8, .8))
    for s in (-1, 1):
        b((s * .062, .372, .072), .036, (1, .9, .8))          # cheeks
        b((s * .058, .354, .108), .03, (1.55, .62, .62), rz=s * -16); b((s * .102, .35, .092), .02, (1.35, .75, .7), rz=s * 20); b((s * .126, .366, .076), .012, (1, 1.2, .8), rz=s * -30)    # handlebar moustache
        b((s * .043, .452, .098), .017, (1.75, .55, .8), rz=s * 16)        # brow
        b((s * .043, .418, .092), .0155, (1.05, 1, .8))        # eye
        b((s * .112, .405, -.008), .028, (.42, 1.2, .8), ry=s * 18); b((s * .1, .37, .026), .03, (.5, 1.5, .85)); b((s * .098, .45, -.03), .045, (.62, 1.15, 1.1))     # ear, whiskers, side hair
    b((0, .4, .118), .021, (.8, 1.8, .9), rx=-16); b((0, .378, .136), .025, (1.12, .92, .95)); b((0, .42, -.085), .075, (1.15, 1, .7)); b((.02, .543, -.0), .02, (2.0, .5, .9), rz=-12)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0036
    m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .5
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .12
    dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me2); bpy.data.meshes.remove(me2); bm.normal_update()
    with at(0, 1.07, 0, s=1.12):
        finish(bm, 'bust', 'bust_stone', sharp=80)
        for s in (-1, 1): tube('brass', arc((s * .043, .418, .1145), .0235, 0, 360, 18)[:-1], .0024, 6, closed=True); tube('brass', [(s * .066, .422, .113), (s * .102, .424, .06), (s * .112, .42, .01)], .002, 5)
        tube('brass', [(-.02, .421, .117), (0, .427, .135), (.02, .421, .117)], .0024, 6)
_bust()
