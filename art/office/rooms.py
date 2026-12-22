# ================================================================ the floor plan (three.js coordinates)
import json
X0, X1, H = -8, 8, 3.0
PW, PH = 2.3, 2.62      # portal half width and height
LH = 3.4
WINDOWS = []; MIRRORS = []

# ---------------------------------------------------------------- office shell
with zone('office'):
    with pri(.8):
        grid_floor('floor.polished', -1.25, 1.25, 0, 11.2, 1.25, seed=3, joint='brass', book=True)
        for sx in (-1, 1): box('brass', (sx * 1.262, -.045, 5.6), (.024, .1, 11.2), r=.002)
        box('carpet', (-4.637, -.046, 5.6), (6.726, .1, 11.2), r=0, grain='z')
        box('carpet', (2.88, -.046, 5.6), (3.212, .1, 11.2), r=0, grain='z')
        box('carpet', (6.243, -.046, 3.24), (3.514, .1, 6.48), r=0, grain='z')
    with pri(.9):       # kitchen floor: hand-cut checker tiles
        for i in range(8):
            for j in range(10):
                w = 3.514 / 8; d = 4.5 / 10
                box('tile_cream' if (i + j) % 2 else 'tile_green', (4.486 + (i + .5) * w, -.044 + R.uniform(-.0008, .0008), 6.5 + (j + .5) * d), (w - .006, .1, d - .006), r=.004, seg=1)
        box('rubber', (6.243, -.052, 8.75), (3.514, .1, 4.5), r=0)
        box('brass', (6.243, -.043, 6.49), (3.514, .1, .02), r=.002); box('brass', (4.486, -.043, 8.75), (.02, .1, 4.5), r=.002)
    with pri(.35): box('ceiling', (0, H + .05, 5.5), (16, .1, 11), r=0)
    with pri(.6):       # walnut beams
        for i in range(7):
            z = min(max(i * 11 / 6, .07), 10.86)
            box('walnut', (0, H - .09, z), (15.9, .18, .13), r=.012, grain='x')
        for x in (-5.2, -1.75, 1.75, 5.2): box('walnut', (x, H - .06, 5.5), (.09, .12, 10.8), r=.01, grain='z')
        tube('steel_green', [(3.4, 2.74, .3), (3.4, 2.74, 10.7)], .045, 12)
        for z in (1, 4, 7, 10): tube('brass', arc((3.4, 2.74, z), .055, 0, 360, 12, 'xy')[:-1], .008, 6, closed=True)
        for z in (2.6, 5.6, 8.6): cyl('brass', (3.4, 2.66, z), .016, .09); cyl('brass', (3.4, 2.61, z), .03, .006)

    def wall(cx, cz, w, ry, h=H, dado=1.0):
        """inner face at local z = 0, facing +z: painted panel, walnut rail, plaster above"""
        with at(cx, 0, cz, ry):
            with pri(.7): box('plaster', (0, (dado + h) / 2, -.05), (w, h - dado, .1), r=0)
            box('paint_green', (0, dado / 2, -.045), (w, dado, .11), r=0)
            box('walnut', (0, dado + .012, .012), (w, .05, .05), r=.012, grain='x')
            box('walnut_dark', (0, .07, .012), (w, .14, .035), r=.01, grain='x')
            n = max(1, round(w / .72)); pw = w / n
            for i in range(n):
                x = -w / 2 + (i + .5) * pw
                for yy in (dado - .115, .215): box('paint_green', (x, yy, .014), (pw - .12, .022, .018), r=.006)
                for s in (-1, 1): box('paint_green', (x + s * (pw - .14) / 2, (dado + .1) / 2, .014), (.022, dado - .31, .018), r=.006)
    wall(-6.235, .06, 3.53, 0); wall(6.235, .06, 3.53, 0)                 # beside the boardroom glass
    wall(8, 3.24, 6.48, -90); wall(8, 8.75, 4.5, -90, dado=.9)
    wall(-5.15, 10.88, 5.7, 180); wall(5.15, 10.88, 5.7, 180)
    box('walnut', (7.975, 1.5, 6.5), (.05, 3, .12), r=.01, grain='y')      # covers the joint where the kitchen wall starts
    # window wall on the west: walnut mullions, brass strips, slatted radiator benches
    with at(X0, 0, 5.5, 90):
        box('paint_green', (0, .24, -.08), (11, .5, .16), r=0)
        box('walnut', (0, .5, .05), (11, .05, .36), r=.012, grain='x')
        box('plaster', (0, 2.9, -.08), (11, .22, .16), r=0)
        nb = 6; bw = 11 / nb
        for i in range(nb + 1):
            x = min(max(-5.5 + i * bw, -5.44), 5.44)
            box('walnut', (x, 1.64, -.03), (.1, 2.34, .16), r=.014, grain='y'); box('brass', (x, 1.64, .054), (.018, 2.3, .008), r=.002)
        box('walnut', (0, 2.12, -.04), (11, .055, .1), r=.01, grain='x')
        for i in range(nb):
            cx = -5.5 + (i + .5) * bw
            for s in range(26): box('walnut_dark', (cx - .78 + s * .0625, .25, .215), (.03, .4, .02), r=.005, seg=1)
            box('walnut_dark', (cx, .035, .2), (bw - .02, .07, .05), r=.008)
        # blinds: some down, one has given up
        for i, (dr, tilt) in {0: (.55, 0), 1: (.8, 0), 4: (.95, 7), 5: (.35, 0)}.items():
            with at(-5.5 + (i + .5) * bw, 2.78, .085):
                box('walnut', (0, -.02, 0), (bw - .16, .05, .06), r=.01, grain='x')
                m_ = int(dr / .038); sag = .11 if tilt else 0
                for s in range(m_): box('walnut', (0, -.06 - s * .038 - sag * s / m_, 0), (bw - .18, .004, .042), r=.0012, seg=1, rot=(24, 0, tilt * s / m_), grain='x')
                box('walnut', (0, -.07 - m_ * .038 - sag, 0), (bw - .18, .018, .03), r=.005, rot=(0, 0, tilt), grain='x')
                for s in (-1, 1): tube('felt_cream', [(s * .5, -.03, .024), (s * .5, -.07 - m_ * .038 - sag + s * (.062 if tilt else 0), .024)], .0022, 5)
    WINDOWS.append((X0 - .02, 1.66, 5.5, 11, 2.3, 90))

    # portal: deep walnut lining between lobby and office
    for sx in (-1, 1):
        box('walnut', (sx * (PW + .035), PH / 2, 11.03), (.07, PH, .56), r=.012, grain='y')
        box('walnut', (sx * (PW + .1), PH / 2 + .02, 10.79), (.2, PH + .1, .05), r=.014, grain='y')
        box('brass', (sx * (PW - .004), PH / 2, 11.03), (.008, PH, .02), r=.001)
        box('plaster', (sx * 5.2, 1.7, 11.02), (5.7, 3.4, .2), r=0)
    box('walnut', (0, PH + .035, 11.03), (PW * 2 + .14, .07, .56), r=.012, grain='x')
    box('walnut', (0, PH + .1, 10.79), (PW * 2 + .4, .16, .05), r=.014, grain='x')
    box('plaster', (0, 2.92, 10.93), (PW * 2 + .2, .46, .1), r=0)
    for sx in (-1, 1):  # columns
        box('walnut', (sx * 2.62, H / 2, 7.35), (.36, H, .36), r=.02, grain='y')
        box('floor.polished', (sx * 2.62, .1, 7.35), (.4, .2, .4), r=.012); box('brass', (sx * 2.62, .212, 7.35), (.384, .024, .384), r=.006); box('brass', (sx * 2.62, 2.74, 7.35), (.38, .03, .38), r=.006)
        col('column.' + ('L' if sx < 0 else 'R'), (sx * 2.62, 1.5, 7.35), (.4, 3, .4))
    for sx in (-1, 1):      # brass sconces on the axis side
        box('brass', (sx * 2.43, 1.95, 7.35), (.02, .2, .09), r=.004); cyl('brass', (sx * 2.352, 1.95, 7.35), .042, .15, seg=24, bev=.006); tube('brass', [(sx * 2.43, 1.95, 7.35), (sx * 2.37, 1.95, 7.35)], .012, 8)
        for up in (-1, 1): cyl('emit.warm', (sx * 2.352, 1.95 + up * .0755, 7.35), .034, .002, seg=20, bev=0)
    text('brass', 'V&P', (-2.62, 1.75, 7.536), .13, .008, fnt=CASLON)

    def workstation(x, z, ry, on=None, notes=(), draw=1, open_=0, ch=None, lamp=None, stuff=()):
        desk(x, z, ry, draw, open_)
        monitor((0, .753, -.12), R.uniform(-5, 5), on, notes=notes)
        keyboard((-.02, .753, .15), R.uniform(-3, 3)); mouse((.3, .753, .17), R.uniform(-20, 20))
        if lamp: banker_lamp((lamp[0], .753, lamp[1]), lamp[2], lamp[3], lamp[4])
        for f in stuff: f()
        end()
        if ch:
            with at(x, 0, z, ry): chair(ch[0], ch[1], ch[2], ch[3] if len(ch) > 3 else 'leather_green')

    # ------------------------------------------------------------ island A (west, near the axis)
    workstation(-3.73, 5.4, 0, 's_mail', [('n_kevin', -.2, .1, 5), ('n_mon', -.215, -.02, -6)], draw=-1, ch=(.05, .62, 24), lamp=(.58, -.16, True, -12, 'deskA'),
                stuff=[lambda: mug((-.36, .753, .12), 'ceramic_red', 40), lambda: papers((.5, .753, .16), 9, ry=8, face='doc1'), lambda: pens((-.44, .753, -.2)),
                       lambda: binder((-.6, .753, -.17), 'leather_tan', 0, label='l_3'), lambda: binder((-.67, .753, -.17), 'steel_green', 0, label='l_1')])
    workstation(-5.27, 5.4, 0, None, [('n_smile', .2, .1, 4)], ch=(0, .56, -8, 'leather_tan'), draw=1, open_=.16,
                stuff=[lambda: papers((-.5, .753, .1), 26, ry=-6, face='doc3', messy=9), lambda: papers((-.24, .753, -.24), 12, ry=14, face='doc2', messy=14), lambda: mug((.42, .753, .02), 'ceramic', 100, tag='m_boss'),
                       lambda: mug((.5, .753, -.09), 'ceramic_blue', 200), lambda: mug((.6, .753, .05), 'ceramic_green', 10), lambda: mug((.52, .753, .16), 'ceramic', 300)])
    workstation(-3.73, 4.62, 180, 's_sheet', [('n_pass', .2, .11, -4), ('n_who', .21, -.02, 5)], draw=1, ch=(0, .66, -30),
                stuff=[lambda: papers((.46, .753, .12), 5, ry=-10, face='doc2'), lambda: mug((-.4, .753, .1), 'ceramic', 0, tag='m_mon'), lambda: pens((.45, .753, -.18))])
    workstation(-5.27, 4.62, 180, None, [('n_call', -.2, .1, 3)], draw=-1, ch=(-.1, .5, 12, 'leather_tan'),
                stuff=[lambda: dead_plant((-.52, .753, -.12), 5), lambda: papers((.5, .753, .05), 3, ry=20, face='doc1')])
    with at(-3.73, 0, 5.4), at(.05, 0, .62, 24): cardigan()
    divider(-4.5, 5.01, 3.0); col('islandA', (-4.5, .45, 5.01), (3.06, .9, 1.56))
    with at(-3.73, 0, 5.4):     # live sticky note on the edge of the lit screen
        paper('paper.stickynote', (.235, 1.105, -.076), .125, .125, rot=(-4, 0, -5))
        empty('hotspot.stickynote', (.2, 1.12, .0), title='Sticky note')

    # ------------------------------------------------------------ island B (east)
    workstation(3.43, 3.78, 0, 's_saver', [('n_syn', .2, .1, 4)], draw=1, ch=(-.05, .7, -35), lamp=(-.58, -.14, True, 14, 'deskB'),
                stuff=[lambda: papers((.48, .753, .1), 7, ry=10, face='doc3'), lambda: mug((-.36, .753, .16), 'ceramic', 30, tag='m_not')])
    workstation(4.97, 3.78, 0, None, [], draw=-1, ch=(.1, .58, 15, 'leather_tan'),
                stuff=[lambda: papers((-.5, .753, .08), 14, ry=-8, face='doc1', messy=12), lambda: binder((.55, .753, -.18), 'walnut', 0, label='l_4'), lambda: binder((.62, .753, -.18), 'steel_green', 0, label='l_5'), lambda: binder((.69, .753, -.18), 'leather_tan', 0, label='l_6')])
    workstation(3.43, 3.0, 180, None, [('n_ok', -.2, .1, -4)], draw=-1, ch=(0, .54, 6, 'leather_tan'),
                stuff=[lambda: pens((.42, .753, -.2)), lambda: papers((.5, .753, .12), 4, ry=12, face='doc2'), lambda: mug((-.42, .753, .05), 'ceramic_green', 80)])
    workstation(4.97, 3.0, 180, None, [], draw=1, ch=(.12, .6, -16), stuff=[lambda: papers((-.45, .753, .1), 8, ry=3, face='doc1')])
    divider(4.2, 3.39, 3.0); col('islandB', (4.2, .45, 3.39), (3.06, .9, 1.56))

    # ------------------------------------------------------------ the desk that is far too tidy: J. Harlow
    with at(-4.6, 0, 8.95, 90):       # local +z faces the aisle
        desk(0, 0, 180, 1); end()
        box('leather_green', (0, .7565, -.05), (.62, .006, .4), r=.003)
        for sx in (-1, 1): box('brass', (sx * .3, .7605, -.05), (.012, .002, .39), r=.0005)
        tube('yellow', [(-.09, .7645, .03), (.09, .7645, .03)], .0045, 6); tube('plastic_dark', [(.09, .7645, .03), (.098, .7645, .03)], [.0045, .001], 6)
        with at(.42, .753, .27):
            box('walnut', (0, .012, 0), (.3, .024, .07), r=.006, grain='x'); box('brass', (0, .055, .008), (.28, .062, .012), r=.003, rot=(-14, 0, 0))
            dec('nameplate', (0, .0555, .0152), w=.265, rot=(-14, 0, 0))
        banker_lamp((-.52, .753, .12), True, 160, 'harlow')
        with at(.02, .753, .26, 6):     # framed stock photo with the price still on it
            with at(0, .105, 0, 0, -10):
                box('walnut', (0, 0, -.006), (.29, .215, .014), r=.005); box('brass', (0, 0, .0015), (.262, .187, .003), r=.001)
                dec('stockphoto', (0, 0, .0034), w=.246)
            box('walnut_dark', (0, .06, -.05), (.05, .13, .006), r=.002, rot=(24, 0, 0))
        empty('hotspot.deskphoto', (.02, .87, .28), title='Desk photo')
        chair(0, -.62, 180, 'leather_green', tall=.14)
    col('harlow', (-4.6, .45, 8.95), (.85, .9, 1.55))

    # ------------------------------------------------------------ the boardroom doors, seen from the office: the end of the axis
    with pri(1.3):
        for sx in (-1, 1):
            box('walnut', (sx * 1.0, 1.27, .088), (.15, 2.54, .06), r=.012, grain='y'); box('brass', (sx * .932, 1.27, .112), (.012, 2.44, .014), r=.003); box('brass', (sx * 1.0, .1, .092), (.166, .2, .07), r=.006)
            with at(sx * 1.0, 1.72, .118):      # sconces
                box('brass', (0, 0, .004), (.07, .2, .012), r=.005); cyl('brass', (0, -.075, .05), .036, .15); cyl('emit.bulb', (0, .076, .05), .029, .004, bev=0); cyl('emit.bulb', (0, -.0785, .05), .029, .004, bev=0)
            LAMPS.append((f'door.{"L" if sx < 0 else "R"}', Vector((sx * 1.0, 1.72, .17)), 'sconce'))
        box('walnut', (0, 2.525, .088), (2.15, .15, .06), r=.012, grain='x'); box('walnut', (0, 2.63, .115), (2.3, .07, .13), r=.016, seg=3, grain='x'); box('brass', (0, 2.588, .125), (2.18, .01, .09), r=.003)
        text('brass', 'BOARDROOM', (0, 2.523, .119), .1, .012, fnt=CASLON, bev=.0015, spacing=1.35, res=4)
        for x in (-.55, .55): tube('brass', [(x, 2.66, .12), (x, 2.74, .16), (x, 2.75, .3)], .009, 8)
        box('brass', (0, 2.745, .33), (1.5, .036, .07), r=.014); box('emit.strip', (0, 2.7255, .33), (1.42, .004, .04), r=0)
    LAMPS.append(('door', Vector((0, 2.71, .33)), 'pelmet'))
    def pic(name, y, w, out=.3, pw=30):     # brass picture light, in the local frame of the thing it lights
        tube('brass', [(0, y - .06, .0), (0, y + .02, .05), (0, y + .04, out - .05)], .008, 8); box('brass', (0, y + .03, out), (w, .032, .055), r=.013); box('emit.strip', (0, y + .0125, out), (w * .92, .004, .03), r=0)
        LAMPS.append((name, STACK[-1] @ Vector((0, y, out)), 'pic', STACK[-1] @ Vector((0, y - .62, 0)), w, pw))
    def can(name, p, aim, pw, deg):         # little brass spot hanging from the green pipe
        p = Vector(p); d = (Vector(aim) - p).normalized(); tube('brass', [(3.4, 2.7, p.z), (3.4, p.y + .02, p.z)], .008, 6); q = p + d * .06; tube('brass', [p - d * .07, p + d * .05], .034, 14); tube('emit.bulb', [p + d * .05, p + d * .052], .027, 12)
        LAMPS.append((name, q, 'can', Vector(aim), pw, deg))
    can('bin', (3.4, 2.56, 5.1), (2.42, .3, 4.62), 90, 34); can('printer', (3.4, 2.56, 1.5), (7.15, .95, 1.42), 420, 22); can('cooler', (3.4, 2.56, 8.9), (3.35, 1.0, 10.5), 110, 34)

    # ------------------------------------------------------------ whiteboard, calendar, printer corner
    with at(-6.15, 1.56, .115):
        box('board_white', (0, 0, -.012), (2.1, 1.2, .02), r=.004)
        for s in (-1, 1):
            box('walnut', (0, s * .62, 0), (2.2, .05, .045), r=.01, grain='x'); box('walnut', (s * 1.075, 0, 0), (.05, 1.28, .045), r=.01, grain='y')
            for t in (-1, 1): box('brass', (s * 1.07, t * .615, .005), (.09, .09, .045), r=.006)
        box('walnut', (0, -.655, .06), (1.5, .018, .1), r=.006, grain='x')
        for i, m_ in enumerate(['wool_red', 'wool_green', 'plastic_dark']): cyl(m_, (-.3 + i * .16, -.637, .07), .0085, .125, rot=(0, 0, 90), seg=10)
        box('felt_green', (.4, -.628, .07), (.14, .035, .055), r=.008)
        paper('paper.whiteboard', (0, 0, .0015), 2.04, 1.14)
        empty('hotspot.whiteboard', (0, 0, .1), title='Whiteboard'); pic('whiteboard', .72, 1.1, .34, 26)
    with at(5.3, 1.62, .072):          # calendar
        box('walnut', (0, .3, .006), (.5, .035, .02), r=.006, grain='x')
        for i in range(7): tube('brass', arc((-.2 + i * .066, .285, .008), .011, 0, 330, 8, 'zy'), .0018, 5)
        box('paper', (0, -.01, .001), (.47, .6, .012), r=.002)
        paper('paper.calendar', (0, -.01, .0085), .46, .58)
        empty('hotspot.calendar', (0, 0, .06), title='Calendar'); pic('calendar', .4, .34, .24, 7.5)
    with at(7.05, 2.12, .075):
        box('walnut', (0, 0, 0), (.86, .66, .03), r=.01, grain='x'); dec('incident', (0, 0, .0165), w=.8)
        for sx in (-1, 1): cyl('brass', (sx * .4, .3, .017), .01, .006, rot=(90, 0, 0), seg=10)

    # the printer: a big cream beast. local +z is its face, looking west
    with at(7.38, 0, 1.42, -90):
        box('plastic_grey', (0, .05, 0), (.72, .1, .62), r=.02)
        box('plastic_cream', (0, .42, 0), (.76, .66, .66), r=.035)
        for y in (.2, .38, .56):
            box('plastic_cream', (0, y, .335), (.68, .16, .02), r=.012); box('plastic_grey', (0, y + .05, .347), (.2, .022, .012), r=.005)
            box('plastic_dark', (.27, y - .03, .346), (.06, .03, .003), r=.001)
        box('plastic_dark', (0, .79, -.02), (.7, .1, .56), r=.01)                       # output slot
        for sx in (-1, 1): box('plastic_cream', (sx * .36, .83, 0), (.05, .2, .62), r=.018)
        box('plastic_cream', (0, 1.0, -.02), (.78, .18, .64), r=.035)
        box('plastic_cream', (0, 1.13, -.02), (.74, .07, .6), r=.03); box('plastic_grey', (0, 1.095, -.02), (.75, .012, .61), r=.004)
        with at(.0, 1.04, .32, 0, -38):
            box('plastic_cream', (0, 0, 0), (.6, .13, .05), r=.018); u = UVR['s_lcd']; box('plastic_dark', (-.12, .005, .025), (.22, .09, .006), r=.003); quad('emit.screens', (-.12, .005, .0295), .2, .073, uv=u[:4])
            for i in range(3):
                for j in range(3): cyl('keys', (.09 + i * .034, .035 - j * .03, .027), .011, .008, rot=(90, 0, 0), seg=10, bev=.002)
            cyl('emit.led', (.23, .03, .027), .008, .008, rot=(90, 0, 0), seg=10, bev=.002); cyl('steel_green', (.23, -.015, .027), .02, .01, rot=(90, 0, 0), seg=14, bev=.003)
        dec('prn_note', (.22, .69, .336), w=.17, rot=(0, 0, -5), curl=.015)
        with moving('printer.tray', 0, .765, .36, slide=[0, 0, .1]) as mv:
            box('plastic_grey', (0, 0, .02), (.44, .014, .34), r=.006, rot=(-7, 0, 0)); box('plastic_grey', (0, .035, .185), (.2, .04, .012), r=.004, rot=(-7, 0, 0))
            box('paper', (0, .012, .01), (.23, .006, .32), r=.001, rot=(-7, 0, 0)); box('paper', (.01, .018, .012), (.23, .003, .32), r=.001, rot=(-7, 4, 0))
        with at(0, .765, .36): paper('paper.printer', (0, .0245, .012), .22, .308, rot=(-97, 0, 0), parent=mv.ob)
        empty('hotspot.printer', (0, .84, .42), title='Printer tray')
        for (a, b, r_) in ((-.5, .5, 20), (-.2, .72, -30), (.35, .62, 70)):
            box('paper', (a, .008, b), (.21, .0016, .297), r=.0004, rot=(0, r_, 0)); dec('doc3' if a < 0 else 'doc1', (a, .0094, b), w=.207, rot=(-90, r_, 0))
    col('printer', (7.4, .6, 1.42), (.72, 1.2, .84))
    with at(7.93, 1.5, 2.5, -90): box('walnut', (0, 0, 0), (.42, .52, .025), r=.008); dec('emp', (0, 0, .0135), w=.36)
    for (x, y, z, r_) in ((7.62, .13, 2.15, 5), (7.6, .39, 2.17, -7), (7.6, .13, 2.62, 12)):    # paper boxes
        with at(x, y, z, r_ - 90): box('cork', (0, 0, 0), (.4, .25, .31), r=.01); box('paper', (0, .1265, 0), (.05, .001, .31), r=0); dec('logo_small', (0, .02, .156), w=.2)

    # ------------------------------------------------------------ trophies on the east wall
    with at(7.94, 0, 4.7, -90):
        for y in (1.2, 1.62):
            box('walnut', (0, y, .13), (1.35, .032, .26), r=.008, grain='x')
            for sx in (-1, 1): box('brass', (sx * .52, y - .06, .06), (.016, .1, .12), r=.004)
        def cup(x, y, s, kind, tg):
            with at(x, y, .135, s=s):
                box('walnut_dark', (0, .035, 0), (.13, .07, .11), r=.008); dec(tg, (0, .036, .0565), w=.11)
                if kind == 0:
                    lathe('brass', (0, .07, 0), [(0, 0), (.04, 0), (.042, .006), (.014, .02), (.011, .05), (.018, .065), (.05, .1), (.062, .15), (.066, .19), (.062, .19), (.056, .15), (0, .1)], 24, cap=False)
                    for q in (-1, 1): tube('brass', [(q * .06, .245, 0), (q * .095, .24, 0), (q * .1, .2, 0), (q * .075, .17, 0), (q * .05, .165, 0)], .0055, 6)
                if kind == 1:
                    lathe('brass', (0, .07, 0), [(0, 0), (.03, 0), (.012, .015), (.01, .03)], 16); ball('brass', (0, .13, 0), .035); ball('brass', (0, .195, 0), .024)
                    tube('brass', [(-.03, .145, 0), (-.06, .19, 0), (-.05, .24, 0)], .008, 6); tube('brass', [(.03, .145, 0), (.065, .13, 0), (.08, .1, 0)], .008, 6); cyl('wool_red', (.08, .1, .0), .028, .006, rot=(90, 0, 30))
                if kind == 2:
                    lathe('brass', (0, .07, 0), [(0, 0), (.036, 0), (.014, .02), (.01, .07)], 16)
                    pts = [((.055 if i % 2 == 0 else .024) * math.sin(i * math.pi / 5), .19 + (.055 if i % 2 == 0 else .024) * math.cos(i * math.pi / 5)) for i in range(10)]
                    poly('brass', pts, .016, c=(0, 0, -.008), bev=.003)
        cup(-.45, 1.216, 1.0, 1, 'p_2'); cup(-.1, 1.216, 1.45, 0, 'p_1'); cup(.32, 1.216, 1.05, 2, 'p_4'); cup(.52, 1.216, .8, 1, 'p_3')
        cup(-.48, 1.636, .8, 2, 'p_3'); cup(.38, 1.636, .9, 0, 'p_2')
        x = -.3
        for b_, w_ in (('bookA', .042), ('bookB', .05), ('bookC', .036), ('bookA', .042)):
            box({'bookA': 'paint_green', 'bookB': 'yellow', 'bookC': 'wool_red'}[b_], (x, 1.751, .12), (w_, .23, .16), r=.004); dec(b_, (x, 1.751, .2008), w=w_ * .9, h=.2); x += w_ + .003
        empty('hotspot.trophy', (-.1, 1.4, .25), title='Trophy')
        tube('brass', [(0, 2.05, .01), (0, 2.12, .06), (0, 2.12, .2)], .008, 8); box('brass', (0, 2.11, .22), (.5, .03, .05), r=.012)
    LAMPS.append(('trophy', Vector((7.55, 2.3, 4.7)), 'picture'))

    # ------------------------------------------------------------ bin, floor junk, posters
    crq = random.Random(5)
    def crumple(x, y, z, r_):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r_)
        for v in bm.verts: v.co *= 1 + .56 * noise.noise(v.co * 38 + Vector((x * 9, y * 9, z * 9)))
        bm.normal_update()
        with at(x, y, z, crq.random() * 360, crq.random() * 360): finish(bm, 'crumple', 'paper', sharp=12)
    with at(2.42, 0, 4.62, 15):
        lathe('steel_dark', (0, 0, 0), [(0, 0), (.12, 0), (.125, .006), (.155, .33), (.16, .335), (.16, .345), (.15, .345), (.118, .012), (0, .012)], 26, cap=False)
        for i in range(17):
            a = crq.random() * 6.28; k = crq.random() ** .5 * .105; crumple(math.cos(a) * k, .28 + crq.random() * .13 - k * .2, math.sin(a) * k, crq.uniform(.032, .045))
        for (x, z) in ((.26, .08), (-.24, .22), (.2, .3), (.42, -.12)): crumple(x, .034, z, crq.uniform(.034, .042))
        empty('hotspot.bin', (0, .42, .02), title='Bin')
    col('bin', (2.42, .2, 4.62), (.32, .4, .32))
    for i, (po, x) in enumerate((('po_syn', 4.55), ('po_team', -3.75))):
        with at(x, 1.72, 10.865, 180, 0, 0 if i else -2.5): box('walnut', (0, 0, 0), (.62, .84, .028), r=.008, grain='y'); dec(po, (0, 0, .0148), w=.56)

    rubber_plant((-7.35, 0, 1.0), 1.9, 27, 4); rubber_plant((-2.85, 0, 10.35), 1.55, 21, 9, pot='ceramic')
    dead_plant((2.62, 0, 6.85), 3)
    col('plantA', (-7.35, .5, 1.0), (.5, 1, .5)); col('plantB', (-2.85, .5, 10.35), (.5, 1, .5))

    # birthday banner: one half still pinned, the other half has given up
    def banner():
        msg = 'HAPPYBIRTHDAY'; cs = ['wool_red', 'wool_mustard', 'felt_green', 'felt_cream', 'wool_blue']
        A = Vector((-2.44, 2.62, 7.2)); B_ = Vector((1.72, 2.8, 7.2)); pts = []
        for i in range(31):
            t = i / 30; p = A.lerp(B_, t); p.y -= .34 * math.sin(math.pi * t) * (1 - .1 * t); pts.append(p)
        tail = [Vector((1.74, 2.8 - .1 * i, 7.2 + .02 * math.sin(i * .8))) for i in range(1, 19)]
        tube('felt_cream', pts, .004, 5); tube('felt_cream', [pts[-1]] + tail, .004, 5)
        q = random.Random(2)
        def pennant(p, ang, ch, i):
            with at(p.x, p.y, p.z, q.uniform(-14, 14), q.uniform(-6, 6), ang):
                w, h_ = .25, .31
                poly(cs[i % 5], [(-w / 2, 0), (0, -h_), (w / 2, 0)], .006, c=(0, 0, -.003), bev=.0015)
                text('paper' if cs[i % 5] != 'felt_cream' else 'paint_green', ch, (0, -.105, .006), .15, .004, fnt=FRANK, res=2)
        for i in range(13):
            t = (i + .7) / 13.4 * 30; k = int(t); p = pts[min(29, k)].lerp(pts[min(30, k + 1)], t % 1); d = pts[min(30, k + 1)] - pts[max(0, k - 1)]
            pennant(p, math.degrees(math.atan2(d.y, d.x)), msg[i], i)
        for i, ch in enumerate('KEVIN'): pennant(tail[2 + i * 3], -90 + q.uniform(-12, 12), ch, i + 2)
        box('brass', (1.72, 2.805, 7.2), (.02, .02, .02), r=.004)
    banner()
    with at(-4.45, .753, 5.75, 20): lathe('wool_mustard', (0, 0, 0), [(.062, 0), (.003, .17)], 20, cap=False); ball('wool_red', (0, .172, 0), .016, seg=10)

# ================================================================ kitchen nook
with zone('office', 1.1):
    with at(7.7, 0, 8.55, -90):
        W_ = 2.7
        box('walnut_dark', (0, .05, -.02), (W_, .1, .5), r=.006)
        for i in range(5):
            x = -W_ / 2 + (i + .5) * W_ / 5
            box('paint_green', (x, .48, 0), (W_ / 5 - .012, .75, .56), r=.008)
            box('paint_green', (x, .48, .284), (W_ / 5 - .11, .62, .014), r=.006); box('brass', (x + (.15 if i % 2 else -.15), .72, .3), (.012, .13, .014), r=.005)
        box('stone_dark', (0, .885, .01), (W_ + .03, .045, .64), r=.01, grain='x')
        with pri(.7):       # glazed tiles, slightly uneven
            for r_ in range(6):
                for c_ in range(27): box('tile_green', (-W_ / 2 + .05 + c_ * .1, .958 + r_ * .1, -.262 + R.uniform(-.0015, .0015)), (.095, .095, .016), r=.0045, seg=1, rot=(R.uniform(-.8, .8), R.uniform(-.8, .8), 0))
        for y in (1.62, 1.98):      # shelves with the mug collection
            box('walnut', (0, y, -.14), (W_, .034, .24), r=.008, grain='x')
            for x in (-1.2, 0, 1.2): box('brass', (x, y - .05, -.2), (.018, .08, .11), r=.004)
        box('emit.strip', (0, 1.597, -.1), (W_ - .3, .008, .03), r=.002)
        tags = ['m_boss', None, 'm_vp', 'm_not', None, 'm_1', 'm_mon', None, 'm_vp', None, 'm_boss', None]
        cm = ['ceramic', 'ceramic_red', 'ceramic_green', 'ceramic', 'ceramic_blue', 'ceramic', 'ceramic', 'yellow', 'ceramic_green', 'ceramic_red', 'ceramic', 'ceramic_blue']
        for i in range(12): mug((-1.22 + i * .135, 1.637, -.13), cm[i], R.uniform(-35, 35), 1.0, False, tags[i])
        for i in range(5): mug((-1.18 + i * .15, 1.997, -.13 + R.uniform(-.02, .02)), cm[(i * 5) % 12], R.uniform(-60, 60), 1.0, False)
        mug((-.95, 2.09, -.13), 'ceramic_blue', 20, 1, False)
        box('walnut_dark', (.62, 1.777, -.13), (.2, .28, .07), r=.003); dec('cereal', (.62, 1.777, -.0945), w=.19, h=.27)
        box('yellow', (.86, 1.697, -.13), (.18, .12, .1), r=.004); dec('tea', (.86, 1.697, -.0795), w=.17)
        for i in range(4): lathe('ceramic', (1.08, 1.637 + i * .022, -.13), [(0, 0), (.05, 0), (.1, .018), (.098, .021), (.05, .006), (0, .006)], 24, cap=False)
        for i in range(3): lathe('glass.green' if i == 1 else 'walnut', (.3 + i * .16, 1.997, -.14), [(0, 0), (.05, 0), (.052, .01), (.052, .15), (.04, .165), (.04, .18)], 20); cyl('brass', (.3 + i * .16, 2.187, -.14), .044, .02)
        box('steel_dark', (.85, .905, .03), (.5, .012, .4), r=.005); box('plastic_dark', (.85, .9125, .03), (.42, .004, .32), r=.002)       # sink
        tube('brass', [(.85, .91, -.19), (.85, 1.14, -.19), (.85, 1.2, -.16), (.85, 1.22, -.1), (.85, 1.2, -.04), (.85, 1.15, -.02)], .012, 10)
        for q_ in (-1, 1): cyl('brass', (.85 + q_ * .09, .93, -.19), .012, .05); box('brass', (.85 + q_ * .09, .96, -.19), (.055, .012, .012), r=.004)
        for i in range(5): mug((.52 + R.uniform(-.05, .05) + i * .13, .915, .15 + R.uniform(-.05, .05)), cm[i + 1], R.uniform(0, 360), .95, i % 2 == 0)
        with at(-.55, .908, .0):        # coffee machine: more pressure gauge than sense
            box('steel_green', (0, .03, .02), (.5, .06, .44), r=.012); box('steel_dark', (0, .064, .09), (.42, .008, .25), r=.003)
            for i in range(9): box('plastic_dark', (-.18 + i * .045, .0685, .09), (.012, .003, .23), r=.001)
            box('steel_green', (0, .24, -.1), (.46, .36, .2), r=.03); box('steel_green', (0, .41, .0), (.5, .15, .4), r=.045)
            box('brass', (0, .335, .01), (.505, .012, .405), r=.004)
            for x in (-.11, .11):
                cyl('brass', (x, .315, .08), .036, .05, seg=20); cyl('chrome', (x, .283, .08), .04, .02, seg=20); tube('walnut_dark', [(x, .283, .12), (x, .272, .24)], [.012, .016], 8)
                tube('chrome', [(x - .008, .275, .08), (x - .012, .245, .08)], .005, 6)
            for x, a in ((-.15, 40), (0, -30)):
                cyl('brass', (x, .42, .203), .042, .014, rot=(90, 0, 0), seg=24); cyl('ceramic', (x, .42, .211), .036, .003, rot=(90, 0, 0), seg=24, bev=0); box('wool_red', (x, .42, .214), (.003, .05, .002), r=0, rot=(0, 0, a))
            u = UVR['s_coffee']; box('plastic_dark', (.14, .42, .2), (.13, .056, .008), r=.003); quad('emit.screens', (.14, .42, .2046), .118, .043, uv=u[:4])
            tube('brass', [(.255, .4, .05), (.3, .38, .06), (.31, .25, .08), (.3, .17, .1)], .006, 8); ball('walnut', (.27, .43, .05), .016, seg=10)
            for i in range(4): mug((-.17 + i * .1, .487, -.03 + (i % 2) * .03), 'ceramic', R.uniform(0, 360), .82, False)
            mug((-.11, .069, .08), 'ceramic', 60, .9, True, 'm_vp')
            dec('cof_note', (.1, .2, .0035), w=.13, rot=(0, 0, 4), curl=.012)
            empty('hotspot.coffee', (0, .36, .28), title='Coffee machine')
        with at(.22, .908, -.02, 8):        # toaster with the last slice
            box('chrome', (0, .1, 0), (.28, .19, .17), r=.04); box('plastic_dark', (0, .192, 0), (.2, .008, .03), r=.003); box('cork', (0, .2, 0), (.12, .06, .014), r=.012)
        lathe('walnut', (-1.12, .908, .02), [(0, 0), (.06, 0), (.13, .05), (.135, .065), (.128, .065), (.06, .012), (0, .01)], 26, cap=False); tube('yellow', [(-1.2, .96, .04), (-1.16, .945, .07), (-1.1, .945, .08), (-1.04, .965, .06)], [.008, .019, .018, .006], 8)
    col('counter', (7.68, .5, 8.55), (.7, 1, 2.78))
    with at(7.62, 0, 10.42, -90):       # fridge
        box('plastic_dark', (0, .04, 0), (.62, .08, .58), r=.01)
        box('enamel_cream', (0, .94, -.03), (.72, 1.78, .6), r=.085, seg=5)
        box('enamel_cream', (0, .69, .285), (.7, 1.2, .07), r=.034, seg=4); box('enamel_cream', (0, 1.565, .285), (.7, .5, .07), r=.034, seg=4)
        for (y, h_) in ((1.02, .34), (1.5, .2)):
            tube('brass', [(.26, y - h_ / 2, .32), (.26, y - h_ / 2 + .02, .365), (.26, y + h_ / 2 - .02, .365), (.26, y + h_ / 2, .32)], .012, 10)
        text('brass', 'Glacier', (-.12, 1.72, .3235), .075, .006, fnt=CASLON)
        paper('paper.fridge', (-.09, 1.06, .3225), .3, .3, rot=(0, 0, 2))
        for n_, x, y, w_, r_ in (('f_dem', -.2, 1.5, .2, -4), ('f_label', .06, 1.45, .19, 5), ('f_mylast', -.21, .8, .18, 3), ('f_milk', .02, .77, .16, -6), ('f_reply', -.16, .62, .13, 8), ('f_photo', .15, 1.62, .13, -7), ('f_yog', .17, .93, .15, -3)):
            dec(n_, (x, y, .3235), w=w_, rot=(0, 0, r_), curl=.008)
        for (x, y, m_) in ((-.09, 1.195, 'wool_red'), (-.2, 1.575, 'brass'), (.06, 1.5, 'yellow'), (-.21, .84, 'wool_red'), (.02, .84, 'steel_green'), (-.16, .66, 'brass'), (.15, 1.66, 'yellow'), (.17, .98, 'steel_green')): cyl(m_, (x, y, .331), .014, .01, rot=(90, 0, 0), seg=14, bev=.003)
        empty('hotspot.fridge', (-.08, 1.12, .42), title='Fridge')
        box('cork', (-.1, 1.9, -.02), (.36, .14, .28), r=.01, rot=(0, 6, 0))
    col('fridge', (7.6, .95, 10.42), (.72, 1.9, .76))
    with at(5.75, 0, 8.75):     # little round table, two chairs, someone's supper
        lathe('walnut', (0, 0, 0), [(0, .715), (.4, .715), (.42, .722), (.425, .735), (.42, .748), (.4, .752), (0, .752)], 40, cap=False); lathe('brass', (0, 0, 0), [(0, 0), (.24, 0), (.245, .008), (.23, .02), (.05, .035), (.03, .06), (.026, .68), (.09, .712)], 28)
        mug((.12, .753, .1), 'ceramic', 30, tag='m_1'); lathe('ceramic', (-.12, .753, -.05), [(0, 0), (.06, 0), (.12, .014), (.118, .018), (.06, .006), (0, .006)], 28, cap=False)
        poly('cork', [(-.055, -.05), (.06, -.05), (-.05, .055)], .03, c=(-.12, .762, -.05), rot=(-90, 30, 0), bev=.004)
        lathe('ceramic_green', (.02, .753, -.2), [(0, 0), (.03, 0), (.045, .03), (.04, .08), (.018, .11), (.02, .13)], 18); tube('stem_dead', [(.02, .85, -.2), (.03, .98, -.2), (.08, 1.03, -.19)], .003, 5); leaf('leaf_dead', (.08, 1.03, -.19), (1, -.6, 0), .06, .035, 1.2, .8)
        side_chair(-.62, .12, -80); side_chair(.36, .6, 28, 'wool_green')
        tube('plastic_dark', [(0, 2.98, 0), (0, 1.98, 0)], .005, 6); cyl('brass', (0, 2.97, 0), .05, .03)      # pendant
        lathe('steel_green', (0, 1.72, 0), [(.21, 0), (.2, .03), (.15, .1), (.06, .16), (.035, .2), (.03, .26)], 36, cap=False); lathe('ceramic', (0, 1.72, 0), [(.206, .002), (.196, .03), (.146, .097), (.05, .155), (0, .158)], 36, cap=False)
        ball('emit.bulb', (0, 1.8, 0), .036, seg=14); tube('brass', arc((0, 1.72, 0), .208, 0, 360, 36, 'xz')[:-1], .005, 6, closed=True)
    LAMPS.append(('kitchen', Vector((5.75, 1.74, 8.75)), 'pendant'))
    col('kitchen.table', (5.75, .4, 8.75), (.84, .8, .84))
    LAMPS.append(('counter', Vector((7.6, 1.5, 8.55)), 'strip'))
    with at(3.35, 0, 10.58, 180):       # water cooler against the south wall
        box('plastic_cream', (.0, .48, 0), (.34, .94, .34), r=.03); box('plastic_grey', (0, .73, .17), (.25, .22, .012), r=.006); box('plastic_grey', (0, .6, .2), (.24, .02, .09), r=.006)
        for x, m_ in ((-.06, 'wool_red'), (.06, 'wool_blue')): cyl(m_, (x, .78, .19), .013, .05, rot=(90, 0, 0), seg=12); cyl('plastic_dark', (x, .755, .21), .008, .03, seg=10)
        cyl('plastic_grey', (0, .965, 0), .11, .04)
        lathe('water', (0, .98, 0), [(.04, 0), (.05, .04), (.13, .09), (.135, .12), (.128, .15), (.135, .18), (.128, .22), (.135, .26), (.135, .38), (.12, .41), (0, .415)], 28)
        lathe('paper', (.215, .62, .02), [(.03, 0), (.038, .3), (.036, .3), (.028, .004)], 16, cap=False)
        dec('cooler', (0, .36, .1715), w=.2, rot=(0, 0, 3), curl=.008)
        empty('hotspot.watercooler', (0, 1.05, .22), title='Water cooler')
        for (x, z, r_) in ((.3, .35, 0), (.42, .22, 60)): cyl('paper', (x, .03, z), .024, .075, r2=.033, rot=(90, r_, 0), seg=14, bev=0)
    col('cooler', (3.35, .7, 10.58), (.4, 1.4, .4))
    rubber_plant((4.95, 0, 6.85), 1.35, 18, 14, pot='terracotta', r=.17, ph=.3); col('plantC', (4.95, .5, 6.85), (.4, 1, .4))

# ================================================================ lobby
with zone('lobby'):
    with pri(.9): grid_floor('floor.polished', -5, 5, 11.2, 17.2, 1.25, seed=8, joint='walnut_dark', book=True, centre=False)
    box('brass', (0, -.0488, 12.42), (.01, .1, 2.44), r=0)       # a brass line from the monogram all the way to the boardroom doors
    for x in (-1.25, 1.25): box('brass', (x, -.0488, 14.1), (.024, .1, 6.2), r=0)
    for x in (-3.75, 3.75): box('brass', (x, -.0488, 14.1), (.014, .1, 6.2), r=0)
    for z in (12.4, 16.0): box('brass', (0, -.0487, z), (7.5, .1, .014), r=0)
    for r_ in (.56, .49): tube('brass', arc((0, -.003, 14.2), r_, 0, 360, 48, 'xz')[:-1], .0065, 6, closed=True)     # monogram set into the stone
    text('brass', 'V&P', (0, .0004, 14.2), .38, .002, rot=(-90, 0, 0), fnt=CASLON)
    with pri(.4): box('ceiling', (0, LH + .05, 14.1), (10, .1, 6.2), r=0)
    with pri(.6):
        for sz in (11.5, 16.75): box('plaster', (0, LH - .06, sz), (10, .12, .5), r=.02)
        for sx in (-1, 1): box('plaster', (sx * 4.75, LH - .06, 14.12), (.5, .12, 4.75), r=.02)
        for sz in (11.76, 16.49): box('walnut', (0, LH - .1, sz), (9.1, .07, .035), r=.01, grain='x')
        for sx in (-1, 1): box('walnut', (sx * 4.49, LH - .1, 14.12), (.035, .07, 4.7), r=.01, grain='z')
    for sx in (-1, 1): box('brass', (sx * 1.78, -.0455, 11.2), (1.02, .1, .03), r=.002)
    with pri(.7):       # a shallow stepped tray in the ceiling, so the first view has something overhead
        for (x0, x1, z0, z1, y, h_) in ((-2.9, 2.9, 12.45, 15.8, LH - .035, .07), (-2.55, 2.55, 12.8, 15.45, LH - .02, .04)):
            for z in (z0, z1): box('plaster', ((x0 + x1) / 2, y, z), (x1 - x0 + .14, h_, .14), r=.012, grain='x')
            for x in (x0, x1): box('plaster', (x, y, (z0 + z1) / 2), (.14, h_, z1 - z0 - .14), r=.012, grain='z')
        for z in (12.55, 15.7): box('walnut', (0, LH - .062, z), (5.62, .02, .035), r=.006, grain='x')
        for x in (-2.8, 2.8): box('walnut', (x, LH - .062, 14.125), (.035, .02, 3.12), r=.006, grain='z')
        for z in (12.9, 15.35): box('brass', (0, LH - .036, z), (4.92, .012, .016), r=.003)
        for x in (-2.45, 2.45): box('brass', (x, LH - .036, 14.125), (.016, .012, 2.45), r=.003)
    # portal wall in stone with the brass name
    for sx in (-1, 1):
        box('stone_wall', (sx * (PW + 1.415), 1.7, 11.24), (2.57, 3.4, .16), r=0, grain='x')
        box('walnut', (sx * (PW + .07), PH / 2 + .035, 11.335), (.14, PH + .07, .06), r=.016, grain='y'); box('brass', (sx * (PW + .146), PH / 2 + .04, 11.33), (.012, PH + .08, .05), r=.002)
        box('walnut_dark', (sx * 3.72, .08, 11.33), (2.55, .16, .03), r=.008, grain='x')
    # deep walnut lining, so the cut edges of both walls never show, and a casing on the office side
    for sx in (-1, 1): box('walnut', (sx * (PW + .005), PH / 2, 11.1), (.05, PH, .5), r=.004, grain='y'); box('walnut', (sx * (PW + .07), PH / 2 + .035, 10.862), (.14, PH + .07, .05), r=.014, grain='y'); box('brass', (sx * (PW + .146), PH / 2 + .04, 10.866), (.012, PH + .08, .04), r=.002)
    box('walnut', (0, PH + .02, 11.1), (PW * 2, .05, .5), r=.004, grain='x'); box('walnut', (0, PH + .07, 10.862), (PW * 2 + .28, .14, .05), r=.014, grain='x'); box('plaster', (0, (PH + 3) / 2 + .02, 10.94), (PW * 2 + .1, 3 - PH, .12), r=0)
    box('stone_wall', (0, (PH + LH) / 2 + .07, 11.24), (PW * 2 + .28, LH - PH, .16), r=0, grain='x')
    box('walnut', (0, PH + .07, 11.335), (PW * 2 + .28, .14, .06), r=.016, grain='x'); box('brass', (0, PH + .146, 11.33), (PW * 2 + .3, .012, .05), r=.002)
    text('brass', 'VANTAGE & PELL', (0, 3.03, 11.36), .36, .035, fnt=CASLON, bev=.0025, spacing=1.12, res=5)
    def fluted(cx, cz, w, ry, h=LH, y0=.16):
        with at(cx, 0, cz, ry):
            box('walnut', (0, h / 2, -.06), (w, h, .06), r=0, grain='y')
            n = int(w / .115)
            for i in range(n): box('walnut', (-w / 2 + (i + .5) * w / n, (h + y0) / 2 - .02, -.022), (w / n - .018, h - y0 - .06, .045), r=.016, seg=2, grain='y')
            box('walnut_dark', (0, .08, -.01), (w, .16, .05), r=.01, grain='x'); box('brass', (0, .168, -.005), (w, .014, .05), r=.003)
    fluted(-5, 12.78, 2.95, 90); fluted(-5, 16.72, .56, 90); fluted(5, 14.15, 5.65, -90)
    with at(-5, 0, 15.35, 90):      # tall rainy window
        W2 = 2.2
        box('walnut', (0, .2, -.05), (W2, .4, .14), r=0, grain='x'); box('walnut', (0, .42, .03), (W2 + .04, .05, .26), r=.012, grain='x'); box('walnut', (0, 3.12, -.05), (W2, .56, .14), r=0, grain='x')
        for x in (-1.06, -.36, .36, 1.06): box('walnut', (x, 1.65, -.04), (.075, 2.45, .13), r=.014, grain='y'); box('brass', (x, 1.65, .028), (.014, 2.4, .006), r=.001)
        box('walnut', (0, 2.35, -.04), (W2, .05, .1), r=.01, grain='x')
    WINDOWS.append((-5.05, 1.65, 15.35, 2.2, 2.45, 90))
    # south wall: stone around the lift with a brass floor dial
    for sx in (-1, 1): box('stone_wall', (sx * 2.96, 1.7, 17.08), (4.08, 3.4, .16), r=0, grain='x')
    box('stone_wall', (0, 2.95, 17.08), (1.84, 1.1, .16), r=0, grain='x')
    for sx in (-1, 1):
        box('walnut', (sx * .79, 1.12, 17.02), (.26, 2.24, .1), r=.016, grain='y'); box('brass', (sx * .665, 1.1, 17.05), (.03, 2.2, .14), r=.004)
        box('walnut_dark', (sx * 2.96, .08, 16.985), (4.05, .16, .03), r=.008, grain='x')
    box('walnut', (0, 2.34, 17.02), (1.84, .24, .1), r=.016, grain='x'); box('brass', (0, 2.215, 17.05), (1.36, .03, .14), r=.004)
    with at(0, 2.5, 16.995, 180):
        pts = [(math.cos(math.radians(a)) * .42, math.sin(math.radians(a)) * .42) for a in range(0, 181, 9)]
        poly('walnut', pts, .02, bev=.004); poly('brass', [(x * .93, y * .93 + .008) for x, y in pts], .024, bev=.002)
        for a in range(10, 171, 16): c_, s_ = math.cos(math.radians(a)), math.sin(math.radians(a)); tube('walnut_dark', [(c_ * .33, s_ * .33 + .008, .025), (c_ * .37, s_ * .37 + .008, .025)], .004, 5)
        box('wool_red', (.1, .13, .032), (.012, .28, .004), r=.001, rot=(0, 0, -38)); cyl('walnut_dark', (0, .02, .03), .025, .012, rot=(90, 0, 0))
    with at(1.25, 1.1, 16.985, 180): box('brass', (0, 0, 0), (.1, .2, .014), r=.006); cyl('emit.led', (0, .035, .009), .018, .008, rot=(90, 0, 0)); cyl('ceramic', (0, -.035, .009), .018, .008, rot=(90, 0, 0))

    # reception desk, off axis on the left; faces the lift
    with at(-2.85, 0, 13.1):
        box('walnut_dark', (0, .05, 0), (2.3, .1, .62), r=.01)
        box('walnut', (0, .55, 0), (2.36, .92, .66), r=.012, grain='y')
        n = 22
        for i in range(n): box('walnut', (-1.18 + (i + .5) * 2.36 / n, .55, .345), (2.36 / n - .014, .88, .05), r=.018, seg=2, grain='y')
        for i in range(6):
            for sx in (-1, 1): box('walnut', (sx * 1.195, .55, -.27 + i * .108), (.05, .88, .094), r=.018, seg=2, grain='y')
        box('brass', (0, .115, .01), (2.44, .022, .74), r=.004); box('stone_dark', (0, 1.045, .03), (2.56, .06, .86), r=.018, grain='x'); box('brass', (0, 1.006, .02), (2.5, .014, .8), r=.003)
        banker_lamp((.86, 1.075, .08), True, 20, 'reception')
        with at(.2, 1.075, .14, -18):       # telephone: solid, black, rings for nobody
            box('plastic_dark', (0, .035, 0), (.23, .06, .2), r=.02); box('plastic_dark', (0, .075, -.02), (.17, .04, .12), r=.018)
            cyl('brass', (0, .072, .058), .058, .008, rot=(24, 0, 0), seg=28); cyl('ceramic', (0, .076, .059), .024, .006, rot=(24, 0, 0), seg=20)
            for i in range(10): a = i * .55 + .3; cyl('plastic_dark', (math.cos(a) * .042, .0785 - math.sin(a) * .0185, .06 + math.sin(a) * .038), .008, .004, rot=(24, 0, 0), seg=10, bev=0)
            tube('plastic_dark', [(-.1, .118, -.02), (-.05, .132, -.02), (.05, .132, -.02), (.1, .118, -.02)], [.014, .012, .012, .014], 10)
            for sx in (-1, 1): cyl('plastic_dark', (sx * .108, .1, -.02), .03, .035, seg=20, bev=.008); box('brass', (sx * .06, .1, -.02), (.02, .03, .05), r=.004)
            tube('plastic_dark', [(-.12, .09, -.02)] + [(-.13 - .022 * math.cos(i * 1.1) - i * .002, .012 + .008 * math.sin(i * 1.1) + .07 * max(0, 1 - i / 5), -.02 + i * .0055) for i in range(34)], .0035, 5)
            cyl('emit.led', (.085, .068, .085), .006, .005, seg=10)
            empty('hotspot.phone', (0, .14, .02), title='Reception phone')
        with at(-.32, 1.075, .2, 8): dec('back5', (0, .062, .024), w=.18, rot=(-14, 0, 0)); box('walnut', (0, .06, .014), (.2, .14, .014), r=.004, rot=(-14, 0, 0)); box('walnut', (0, .008, .0), (.2, .016, .07), r=.004)
        lathe('brass', (-.02, 1.075, .3), [(0, 0), (.04, 0), (.042, .006), (.036, .012), (.034, .016), (.026, .034), (.008, .042), (.006, .05), (.008, .054), (0, .056)], 24)
        lathe('ceramic_green', (-.62, 1.075, .2), [(0, 0), (.04, 0), (.085, .035), (.088, .04), (.082, .04), (.04, .008), (0, .008)], 24, cap=False)
        for i in range(12): a = i * 2.4; ball(['wool_red', 'ceramic', 'paper'][i % 3], (-.62 + math.cos(a) * .012 * (i % 6), 1.1 + .006 * (i % 3), .2 + math.sin(a) * .012 * (i % 6)), .011, seg=8)
        with at(-.92, 1.075, .12, 14):      # visitor badges
            box('walnut', (0, .012, 0), (.26, .024, .34), r=.006)
            for i in range(4): p_ = (-.05 + (i % 2) * .1, .027 + i * .004, -.08 + (i // 2) * .1); box('paper', p_, (.07, .004, .1), r=.001, rot=(0, i * 13 - 20, 0)); dec('badge', (p_[0], p_[1] + .0026, p_[2]), w=.069, rot=(-90, i * 13 - 20, 0))
        monitor((-.35, 1.075, -.2), 184, 's_login', .5, .32)
        chair(-.2, -.85, 178, 'leather_green', .1)
    col('reception', (-2.85, .55, 13.13), (2.6, 1.1, .9))
    with at(-3.55, 2.15, 11.325):       # wall clock, stopped at 11:47
        cyl('walnut', (0, 0, .02), .23, .05, rot=(90, 0, 0), seg=48, bev=.014); cyl('ceramic', (0, 0, .046), .2, .006, rot=(90, 0, 0), seg=48, bev=.001); tube('brass', arc((0, 0, .05), .203, 0, 360, 48)[:-1], .007, 6, closed=True)
        for i in range(12): a = math.radians(i * 30); box('walnut_dark', (math.sin(a) * .172, math.cos(a) * .172, .0505), (.008, .03 if i % 3 else .042, .003), r=.001, rot=(0, 0, -i * 30))
        for a, l, w_ in ((-(11 + 47 / 60) * 30, .1, .011), (-47 * 6, .155, .007)): ar = math.radians(-a); box('plastic_dark', (math.sin(ar) * l / 2, math.cos(ar) * l / 2, .053), (w_, l, .003), r=.001, rot=(0, 0, a))
        cyl('brass', (0, 0, .055), .011, .008, rot=(90, 0, 0))
    with at(3.62, 1.62, 11.335):        # directory board: black felt, brass frame
        box('brass', (0, 0, .012), (1.32, 1.66, .05), r=.012); box('felt_black', (0, 0, .034), (1.24, 1.58, .014), r=.002)
        dec('dir_head', (0, .67, .0415), w=.95); box('brass', (0, .555, .042), (1.05, .006, .004), r=.001)
        paper('paper.directory', (0, -.115, .0425), 1.14, 1.26); empty('hotspot.directory', (0, 0, .12), title='Directory')
        for sx in (-1, 1):
            for sy in (-1, 1): cyl('brass', (sx * .635, sy * .805, .039), .012, .008, rot=(90, 0, 0), seg=12)
        tube('brass', [(0, .84, .02), (0, .93, .05), (0, .95, .2)], .009, 8); box('brass', (0, .94, .24), (.7, .035, .06), r=.014)
        LAMPS.append(('directory', STACK[-1] @ Vector((0, .92, .26)), 'picture'))
    with at(1.78, 0, 13.55, -30):       # founder bust on a plinth, right foreground
        box('stone_dark', (0, .05, 0), (.46, .1, .46), r=.012); box('walnut', (0, .56, 0), (.38, .92, .38), r=.014, grain='y'); box('stone_dark', (0, 1.04, 0), (.45, .06, .45), r=.014)
        dec('p_bust', (0, .82, .1925), w=.24)
        exec(open(os.path.join(HERE, 'bust.py')).read())
    col('bust', (1.78, .8, 13.55), (.55, 1.6, .55))
    LAMPS.append(('bust', Vector((.75, 3.2, 14.75)), 'spot'))
    with at(-4.42, 0, 15.35, 90):       # sofa under the window, rug, table with magazines
        box('walnut', (0, .2, 0), (1.95, .09, .78), r=.02, grain='x')
        for sx in (-1, 1):
            for sz in (-1, 1): cyl('brass', (sx * .88, .08, sz * .3), .013, .16, r2=.02, seg=12)
            box('leather_green', (sx * .91, .42, .02), (.15, .36, .78), r=.06, seg=4)
            box('leather_green', (sx * .42, .33, .06), (.82, .19, .66), r=.055, seg=4)
            box('leather_green', (sx * .42, .6, -.27), (.82, .44, .18), r=.06, seg=4, rot=(-8, 0, 0))
            for xx in (.22, .42, .62): cyl('brass', (sx * xx, .63, -.168), .011, .008, rot=(82, 0, 0), seg=10)
        box('wool_mustard', (-.58, .56, -.06), (.4, .38, .13), r=.055, seg=4, rot=(-22, 14, 8))
        box('rug', (0, .006, 1.05), (2.3, .012, 1.35), r=.004, grain='x')
        for s in (-1, 1):
            box('felt_cream', (0, .0135, 1.05 + s * .58), (2.3, .002, .04), r=0)
            for i in range(31): box('felt_cream', (s * 1.17, .004, .42 + i * .042), (.05, .004, .012), r=.001)
        with at(0, 0, 1.08):
            box('walnut', (0, .37, 0), (1.05, .032, .52), r=.012, grain='x')
            for sx in (-1, 1):
                for sz in (-1, 1): cyl('walnut_dark', (sx * .44, .18, sz * .19), .012, .36, r2=.018, seg=10)
            for i, (g, x, z, r_) in enumerate((('g_1', -.24, .02, 12), ('g_2', -.2, .04, -8), ('g_3', .06, -.05, 24))): box('paper', (x, .392 + i * .008, z), (.21, .008, .27), r=.001, rot=(0, r_, 0)); dec(g, (x, .3968 + i * .008, z), w=.208, rot=(-90, r_, 0))
            mug((.36, .387, .08), 'ceramic', 50, tag='m_vp')
    col('sofa', (-4.45, .45, 15.35), (.9, .9, 2.0)); col('lobby.table', (-3.34, .25, 15.35), (.56, .5, 1.1))
    with at(1.72, 0, 15.75, -24):       # wet floor sign
        for s, r_ in ((1, 0), (-1, 180)):
            with at(0, 0, s * .13, r_, -12): box('yellow', (0, .29, 0), (.31, .58, .014), r=.006); dec('wet', (0, .3, .0078), w=.29)
        cyl('yellow', (0, .572, 0), .014, .3, rot=(0, 0, 90), seg=12)
    col('wetsign', (1.72, .3, 15.75), (.36, .6, .36))
    with at(1.62, 0, 16.68):            # umbrella stand
        lathe('brass', (0, 0, 0), [(0, 0), (.12, 0), (.125, .01), (.115, .02), (.115, .5), (.125, .51), (.125, .52), (.108, .52), (.108, .03), (0, .03)], 28, cap=False)
        for m_, a in (('wool_red', .5), ('plastic_dark', 2.4), ('wool_blue', 4.4)):
            d = Vector((math.cos(a) * .07, 0, math.sin(a) * .07)); up_ = lambda y: Vector((0, y, 0))
            tube(m_, [d * .3 + up_(.04), d * .7 + up_(.3), d * 1.1 + up_(.66)], [.008, .034, .012], 9)
            e = d * 1.1 + up_(.66); tube('walnut', [e, e + up_(.1), e + d * .3 + up_(.14), e + d * .8 + up_(.13), e + d * .9 + up_(.09)], .009, 8)
    rubber_plant((4.45, 0, 11.85), 2.1, 33, 21, pot='ceramic_green', r=.24, ph=.42); rubber_plant((-4.5, 0, 16.6), 1.7, 24, 8, pot='ceramic', r=.2, ph=.36)
    col('plantD', (4.45, .5, 11.85), (.55, 1, .55)); col('plantE', (-4.5, .5, 16.6), (.5, 1, .5))
    with at(4.62, 0, 14.4, -90):        # east bench
        box('leather_tan', (0, .43, .02), (1.7, .1, .46), r=.04, seg=3); box('walnut', (0, .36, .02), (1.72, .05, .48), r=.012, grain='x')
        for sx in (-1, 1): tube('brass', [(sx * .72, .34, -.16), (sx * .74, .01, -.18), (sx * .74, .01, .2), (sx * .72, .34, .18)], .012, 8)
    col('bench', (4.65, .3, 14.4), (.55, .6, 1.8))
    for po, z in (('po_grow', 13.75), ('po_team', 15.05)):
        with at(4.97, 1.75, z, -90): box('brass', (0, 0, .006), (.76, 1.04, .03), r=.008); dec(po, (0, 0, .0222), w=.72)
    for x, z, on in ((-2.85, 13.1, True), (3.0, 14.8, False), (-3.05, 15.6, False)):        # opal globes, only one still awake
        cyl('brass', (x, 3.38, z), .06, .03); tube('brass', [(x, 3.37, z), (x, 2.62, z)], .008, 8); cyl('brass', (x, 2.61, z), .05, .05, r2=.03)
        ball('emit.opal' if on else 'ceramic', (x, 2.45, z), .15, seg=28); tube('brass', arc((x, 2.45, z), .153, 0, 360, 32, 'xz')[:-1], .006, 6, closed=True)
        if on: LAMPS.append(('globe', Vector((x, 2.45, z)), 'globe'))

# ================================================================ lift cab
CW, CZ0, CZ1, CH = 1.1, 17.24, 19.0, 2.55
with zone('lift'):
    grid_floor('floor.polished', -1.15, 1.15, 17.2, 19.05, 1.16, seed=5, book=True); box('brass', (0, -.049, 17.17), (1.36, .1, .09), r=.001)
    for r_ in (.42, .37): tube('brass', arc((0, -.003, 18.12), r_, 0, 360, 40, 'xz')[:-1], .005, 4, closed=True)
    box('ceiling', (0, CH + .05, 18.1), (2.3, .1, 1.9), r=0)
    box('emit.opal', (0, CH - .012, 18.12), (1.3, .02, .95), r=.004)        # opal ceiling panel in a brass grid
    for x in (-.65, -.217, .217, .65): box('brass', (x, CH - .03, 18.12), (.022, .03, .99), r=.005)
    for z in (-.485, 0, .485): box('brass', (0, CH - .03, 18.12 + z), (1.32, .03, .022), r=.005)
    def cabwall(cx, cz, w, ry, n, mir=False):
        with at(cx, 0, cz, ry):
            box('walnut_dark', (0, CH / 2, -.04), (w, CH, .05), r=0, grain='y'); box('brass', (0, .08, -.005), (w, .16, .02), r=.004)
            for i in range(n):
                x = -w / 2 + (i + .5) * w / n; pw = w / n - .03
                box('walnut', (x, .54, -.008), (pw, .7, .024), r=.01, grain='y')
                if not mir: box('walnut', (x, 1.72, -.008), (pw, 1.5, .024), r=.01, grain='y')
            if mir:
                box('brass', (0, 1.72, -.012), (w - .1, 1.48, .02), r=.008)
                q_ = quad('mirror', (0, 1.72, .0005), w - .15, 1.43, name='lift.mirror'); OBJS['lift'].remove(q_); MIRRORS.append(q_)
            tube('brass', [(-w / 2 + .1, .97, .0), (-w / 2 + .1, .97, .05), (-w / 2 + .13, .97, .065), (w / 2 - .13, .97, .065), (w / 2 - .1, .97, .05), (w / 2 - .1, .97, 0)], .016, 12)
            for x in (-w / 4, w / 4): tube('brass', [(x, .97, 0), (x, .97, .06)], .008, 8); cyl('brass', (x, .97, .006), .024, .008, rot=(90, 0, 0), seg=16)
    cabwall(-CW, 18.12, 1.76, 90, 3); cabwall(CW, 18.12, 1.76, -90, 3); cabwall(0, CZ1, 2.2, 180, 3, mir=True)
    for sx in (-1, 1):
        box('walnut', (sx * .925, CH / 2, 17.2), (.51, CH, .08), r=.012, grain='y'); box('brass', (sx * .675, 1.1, 17.2), (.03, 2.2, .1), r=.004)
        box('brass', (sx * .885, .08, 17.245), (.43, .16, .012), r=.003)
    box('walnut', (0, 2.385, 17.205), (1.4, .33, .07), r=.012, grain='x'); box('brass', (0, 2.215, 17.2), (1.38, .03, .1), r=.004)
    with at(0, 2.385, 17.243):          # floor indicator above the door
        box('brass', (0, 0, .008), (.44, .2, .03), r=.01); box('plastic_dark', (0, 0, .02), (.4, .16, .012), r=.004)
        paper('lift.indicator', (0, 0, .0268), .38, .14, material='lift.digits')
    with at(.885, 1.3, 17.243):         # forty little buttons
        box('brass', (0, 0, .006), (.27, .78, .014), r=.006)
        for i in range(40): cyl('emit.led' if i == 11 else 'ceramic', (-.081 + (i % 4) * .054, -.29 + (i // 4) * .054, .016), .0165, .012, rot=(90, 0, 0), seg=14, bev=.003)
        text('walnut_dark', 'V&P', (0, .32, .0135), .055, .002, fnt=CASLON)
        for sx in (-1, 1):
            for sy in (-1, 1): cyl('brass', (sx * .12, sy * .375, .0145), .006, .004, rot=(90, 0, 0), seg=8, bev=.001)
    with at(-.885, 1.55, 17.243): box('brass', (0, 0, .004), (.25, .33, .01), r=.004); dec('liftrules', (0, 0, .0096), w=.235)
    for nm, sx in (('lift.door.L', -1), ('lift.door.R', 1)):        # sliding doors: brass with walnut inlay
        with moving(nm, sx * .33, 0, 17.14, slide=[sx * .64, 0, 0]):
            box('brass', (0, 1.1, 0), (.66, 2.2, .035), r=.004)
            for sf in (-1, 1):
                box('walnut', (0, 1.1, sf * .014), (.56, 2.06, .014), r=.005, grain='y')
                for k_ in range(5): box('brass', (-sx * (.05 + k_ * .05) + sx * .16, 1.1, sf * .02), (.006, 2.0 - k_ * .22, .008), r=.002)
                for y in (.16, 2.04): box('brass', (0, y, sf * .02), (.54, .008, .008), r=.002)

for (c_, s_, nm) in (((-1.2, 1.3, 18.1), (.14, 2.6, 2), 'lift.w'), ((1.2, 1.3, 18.1), (.14, 2.6, 2), 'lift.e'), ((0, 1.3, 19.1), (2.4, 2.6, .16), 'lift.s'), ((-.9, 1.3, 17.12), (.5, 2.6, .28), 'lift.nw'), ((.9, 1.3, 17.12), (.5, 2.6, .28), 'lift.ne'),
                     ((-8.1, 1.5, 5.5), (.2, 3, 11), 'office.w'), ((-7.85, .3, 5.5), (.4, .6, 11), 'office.sill'), ((8.1, 1.5, 5.5), (.2, 3, 11), 'office.e'), ((-6.25, 1.5, 0), (3.5, 3, .2), 'office.nw'), ((6.25, 1.5, 0), (3.5, 3, .2), 'office.ne'),
                     ((-2.7, 1.5, 0), (3.6, 3, .2), 'glass.w'), ((2.7, 1.5, 0), (3.6, 3, .2), 'glass.e'), ((-5.2, 1.6, 11.05), (5.8, 3.2, .6), 'portal.w'), ((5.2, 1.6, 11.05), (5.8, 3.2, .6), 'portal.e'),
                     ((-5.1, 1.7, 14.1), (.2, 3.4, 6.2), 'lobby.w'), ((5.1, 1.7, 14.1), (.2, 3.4, 6.2), 'lobby.e'), ((-2.95, 1.7, 17.1), (4.2, 3.4, .25), 'lobby.sw'), ((2.95, 1.7, 17.1), (4.2, 3.4, .25), 'lobby.se')): col(nm, c_, s_)

# ================================================================ glass, anchors, cameras
GLASS = []
for i, (x, y, z, w, h_, ry) in enumerate(WINDOWS):
    ob = quad('glass.window', (x, y, z), w, h_, (0, ry, 0), name='glass.window.office' if i == 0 else 'glass.window.lobby')
    OBJS['office'].remove(ob); GLASS.append(ob)
empty('spawn.lift', (0, 0, 18.35), (0, 0, 0), eye=1.6)
empty('spot.lobby', (0, 0, 15.6), (0, 0, 0)); empty('spot.office', (0, 0, 8.6), (0, 0, 0)); empty('spot.door', (0, 0, 1.25), (0, 0, 0))
CAMS = {'cab': ((0, 1.6, 17.45), (.25, 1.3, 19), 62), 'exit': ((.4, 1.6, 2.2), (0, 1.5, 12), 56), 'east': ((2.2, 1.6, 6.2), (7.2, 1.1, 1.6), 56), 'board': ((-3.6, 1.6, 3.2), (-6.2, 1.35, .1), 50), 'doors': ((.5, 1.6, 5.6), (0, 1.35, 0), 50), 'reception': ((-3.9, 1.6, 12.3), (0, 1.2, 17), 60), 'bust': ((.95, 1.62, 14.75), (1.78, 1.52, 13.55), 34), 'lift': ((0, 1.56, 18.62), (0, 1.5, 0), 52), 'lobby': ((1.75, 1.6, 16.5), (-1.55, 1.42, 11.4), 52), 'office': ((1.35, 1.62, 9.9), (-3.9, 1.0, 3.2), 54), 'kitchen': ((4.55, 1.6, 7.35), (7.5, 1.12, 9.35), 56),
        'axis': ((0, 1.5, 11.6), (0, 1.42, 0), 46), 'harlow': ((-2.75, 1.5, 9.35), (-4.75, .85, 8.9), 42), 'printer': ((5.7, 1.5, 2.6), (7.4, 1.25, .9), 50), 'back': ((0, 1.55, 11.9), (0, 1.5, 19), 52), 'lobby2': ((-1.6, 1.6, 16.6), (2.2, 1.5, 11.4), 52), 'windows': ((.4, 1.6, 6.6), (-8, 1.3, 4.6), 56)}
for n_, (p_, l_, f_) in CAMS.items(): empty('cam.' + n_, p_, l_, fov=f_)
