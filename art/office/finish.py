# joins, unwraps, lights, renders, bakes and exports. Arguments after "--": stills=lift,axis samples=64  bake=.5 zones=lobby bsamples=128  export  blend
MODE = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = {a.split('=')[0]: (a.split('=') + [''])[1] for a in MODE} or {'export': ''}
STATIC = {}; STAGE = os.path.join(OUT, 'stage'); os.makedirs(STAGE, exist_ok=True)     # ship.sh packs the new files here and moves them into public/world together
if 'bake' in opt or 'export' in opt:
    boxes = [(C.inverted() @ c.location.to_4d()).to_3d().to_tuple() + tuple(abs(v) for v in (c.dimensions.x, c.dimensions.z, c.dimensions.y)) for c in COLS]
    free = lambda x, z: not any(abs(x - b[0]) < b[3] / 2 + .22 and abs(z - b[2]) < b[5] / 2 + .22 for b in boxes)
    views = [(x * .8, 1.6, .6 + z * .8) for x in range(-9, 10) for z in range(21) if (abs(x * .8) < 4.8 or .6 + z * .8 < 10.8) and free(x * .8, .6 + z * .8)] + [(0, 1.6, 18.3), (.5, 1.6, 18.0), (-.5, 1.6, 18.0), (.4, 1.6, 17.8), (-.4, 1.6, 17.8)]
    for o in bpy.data.objects:
        if o.name.startswith('hotspot.'): n_ = o.matrix_world.to_3x3() @ Vector((0, -1, 0)); p_ = o.matrix_world.translation + n_ * .55; views.append((p_.x, p_.z, -p_.y))
    views += [p for p, _, _ in CAMS.values()]
    importance(OBJS, views, COLS)
for z_, obs in OBJS.items():
    for o in obs:
        if 'lm' not in o.data.attributes: K.weight(o, o['pri'])
    o = K.join(obs, z_ + '.static'); o['zone'] = z_; STATIC[z_] = o
    print('[office] tris', z_, sum(len(p.vertices) - 2 for p in o.data.polygons), 'verts', len(o.data.vertices), 'mats', len(o.data.materials))
bpy.context.view_layer.update()
MOV = {z_: [o for o in moving.ALL if o.get('zone') == z_] for z_ in STATIC}
def only(n):        # which floor's dressing is there for the renderer
    for k, l in DRESS.items():
        for o in l: o.hide_render = k != n
only(int((opt.get('floor') or '12').replace('all', '12')))
if 'nocull' not in opt: cull(list(STATIC.values()), [m for l in MOV.values() for m in l if m.name.startswith('printer')])
if 'nocull' not in opt and ('bake' in opt or 'export' in opt): drop_unseen(list(STATIC.values()), views + [(x, y, z) for x in (-2.2, 0, 2.2) for y in (1.2, 1.7) for z in (-1, -3, -6)])
exec(open(os.path.join(HERE, 'light.py')).read())
if 'blend' in opt: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'office.blend'))
if 'stills' in opt:
    names = list(CAMS) if opt['stills'] in ('', 'all') else opt['stills'].split(',')
    for fl in ([12, 21, 30, 36, 40] if opt.get('floor') == 'all' else [int(opt.get('floor') or 12)]):
        only(fl)
        for n_ in names:
            p_, l_, f_ = CAMS[n_]; cam = K.camera(n_, P3(*p_), P3(*l_), f_)
            K.render(cam, os.path.join(K.ROOT, 'shots', 'office', f'cy_{n_}{fl if opt.get("floor") else ""}.png'), int(opt.get('w') or 1600), int(opt.get('h') or 900), int(opt.get('samples') or 64))
def denoise(a, col, nrm):
    """OpenImageDenoise with a clean guide: one flat colour per island plus normals, so light never smears from one part to another."""
    import numpy as np
    h, w = a.shape[:2]; s2 = bpy.data.scenes.new('dn'); s2.render.resolution_x = w; s2.render.resolution_y = h; s2.render.resolution_percentage = 100; s2.use_nodes = True; s2.render.engine = 'BLENDER_WORKBENCH'; nt = s2.node_tree; nt.nodes.clear(); ims = []
    d = nt.nodes.new('CompositorNodeDenoise'); d.use_hdr = True; d.prefilter = 'NONE'
    for n_, x in (('Image', a), ('Albedo', col), ('Normal', nrm)):
        im = bpy.data.images.new('dn_' + n_, w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([x, np.ones((h, w, 1), 'f')], -1).astype('f').ravel()); im.update()
        p = os.path.join(bpy.app.tempdir, n_ + '.exr'); im.filepath_raw = p; im.file_format = 'OPEN_EXR'; im.save(); bpy.data.images.remove(im); im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'; ims.append(im); i = nt.nodes.new('CompositorNodeImage'); i.image = im; nt.links.new(i.outputs[0], d.inputs[n_])
    o = nt.nodes.new('CompositorNodeComposite'); nt.links.new(d.outputs[0], o.inputs[0]); cam = bpy.data.objects.new('dncam', bpy.data.cameras.new('dncam')); s2.collection.objects.link(cam); s2.camera = cam
    p = os.path.join(bpy.app.tempdir, 'dn_out.exr'); s2.render.image_settings.file_format = 'OPEN_EXR'; s2.render.image_settings.color_depth = '32'; s2.render.filepath = p; s2.view_settings.view_transform = 'Raw'; bpy.ops.render.render(write_still=True, scene=s2.name)
    r = bpy.data.images.load(p); r.colorspace_settings.name = 'Non-Color'; b = np.empty(w * h * 4, 'f'); r.pixels.foreach_get(b); bpy.data.images.remove(r); bpy.data.scenes.remove(s2); bpy.data.objects.remove(cam)
    for im in ims: bpy.data.images.remove(im)
    return np.maximum(b.reshape(h, w, 4)[..., :3], 0).copy()
def bake_all(layers, res, samples, quality):
    """Everything with the lift doors open, then the doors and the cab again with the doors shut, composited, denoised per island, encoded."""
    import numpy as np, time, subprocess
    s = bpy.context.scene; c = s.cycles; c.use_adaptive_sampling = False; c.use_denoising = False; c.max_bounces = c.diffuse_bounces = 6; c.sample_clamp_indirect = 5; c.caustics_reflective = c.caustics_refractive = False
    K._bake_mats(True); out = {}; dressed = [o for l in DRESS.values() for o in l]; base = [o for o in ALL if o not in dressed]; doors = [o for o in ALL if o.name.startswith(('lift.door', 'lift.button'))] + [STATIC['lift']]
    def one(obs, kind='DIFFUSE', n=samples):
        c.samples = n; im = bpy.data.images.new('b_', res, res, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.full(res * res * 4, -9, 'f')); im.update()
        for m in {m for o in obs for m in o.data.materials if m}:
            n = m.node_tree.nodes.get('BAKE') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = im; m.node_tree.nodes.active = n
            for x in m.node_tree.nodes: x.select = x is n
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers[K.UV1]
        bpy.context.view_layer.objects.active = obs[0]
        if kind == 'NORMAL': bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT', use_clear=False, margin=0, uv_layer=K.UV1)
        else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=False, margin=0, uv_layer=K.UV1)
        a = np.empty(res * res * 4, 'f'); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(res, res, 4)[..., :3].copy()
    now = ['warm']; lump = {}       # every object baked costs a full scene sync, so each floor's things are baked as one joined copy
    for n_, l_ in DRESS.items():
        cp = []
        for o in l_: c_ = o.copy(); c_.data = o.data.copy(); s.collection.objects.link(c_); c_.parent = None; c_.matrix_world = o.matrix_world.copy(); cp.append(c_)
        bpy.context.view_layer.update(); lump[n_] = join(cp, f'lump.{n_}')
    def show(k):
        only(0)
        for n_, o in lump.items(): o.hide_render = n_ != k
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.name.startswith('L.dress.'): o.hide_render = k is None or o.get('layer', 'warm') != now[0]
    try:
        doors_open(True); show(None); [setattr(o, 'hide_render', False) for o in dressed]; nrm = one(ALL, 'NORMAL', 1); show(None); p = os.path.join(OUT, 'nrm.npy'); np.save(p, nrm); env = {k: v for k, v in os.environ.items() if not k.startswith('PYTHON')}
        print('[office]', subprocess.check_output(['python3', os.path.join(HERE, 'aux.py'), p, os.path.join(OUT, 'aux.npz')], env=env, text=True).strip()); X = np.load(os.path.join(OUT, 'aux.npz')); idx = X['idx'].ravel(); hit = X['hit']; col = X['col'].astype('f'); near = lambda a: a.reshape(-1, 3)[idx].reshape(res, res, 3)
        nrm = near(nrm) * 2 - 1
        for layer in layers:
            t = time.time(); K.set_layer(layer); now[0] = layer; show(None); doors_open(True); a = one(base)
            for n_, o_ in lump.items(): show(n_); b = one([o_]); m = b.min(-1) > -5; a[m] = b[m]     # each floor's things are lit with only that floor's things around
            show(None); doors_open(False); b = one(doors); m = b.min(-1) > -5; a[m] = b[m]; bad = hit & (a.min(-1) < 0); a[bad] = 0; a = near(a)
            print(f'[office] bake {layer} {time.time() - t:.1f}s mean {a[hit].mean():.3f} p50 {np.percentile(a[hit], 50):.3f} p99 {np.percentile(a[hit], 99):.2f} bad {int(bad.sum())}')
            d = near(denoise(a, col, nrm)); p = os.path.join(OUT, layer + '.npy'); np.save(p, d.astype('float16')); out[layer] = f'office_{layer}.webp'
            K.encode_webp(p, os.path.join(STAGE, out[layer]), quality); print('[office]', out[layer], round(os.path.getsize(os.path.join(STAGE, out[layer])) / 1e6, 2), 'MB', f'{time.time() - t:.0f}s')
    finally:
        for o in lump.values(): bpy.data.objects.remove(o)
        K._bake_mats(False); K.set_layer({'warm', 'cool'})
        for m in bpy.data.materials:
            if m.use_nodes and m.node_tree.nodes.get('BAKE'): m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
        for o in ALL: o.data.uv_layers.active = o.data.uv_layers[K.UV0]
    return out
# one light atlas for the whole file, so a renderer only needs one pair of maps
RES = 4096; ALL = list(STATIC.values()) + [m for l in MOV.values() for m in l]
if 'bake' in opt or 'export' in opt: K.lightmap_unwrap(ALL, res=RES, margin_px=2); fatten(ALL, RES)
if 'bake' in opt:
    f_ = float(opt['bake'] or 1); doors_open(True)
    fs = bake_all(tuple((opt.get('layers') or 'warm,cool').split(',')), int(RES * f_), int(opt.get('bsamples') or 128), int(opt.get('q') or 86))
    for z_ in STATIC: K.update_manifest(z_, {'glb': 'office.glb', 'range': K.RANGE, 'gamma': K.GAMMA, **fs})
    doors_open(False)
if 'export' in opt:
    parts = []; names = {}; empties = [o for o in bpy.data.objects if o.type == 'EMPTY']
    for z_, o in STATIC.items():
        ps = K.by_material(o, z_); names[z_] = [p.name for p in ps] + [m.name for m in MOV[z_]]; parts += ps
    movs = [m for z_ in MOV for m in MOV[z_]]; cm_ = bpy.data.materials.get('collider') or bpy.data.materials.new('collider')
    for c_ in COLS: c_.data.materials.clear(); c_.data.materials.append(cm_); c_['collider'] = 1
    K.export_glb(os.path.join(STAGE, 'office.glb'), parts + movs + GLASS + MIRRORS + FX + COLS + empties)
    for z_ in STATIC: K.update_manifest(z_, {'glb': 'office.glb', 'meshes': names[z_]})
