#!/usr/bin/env python3
"""Paints the print atlas (papers, cards, keypad, pastry) and the night city used behind the windows in stills."""
import os, math, random, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); I = os.path.join(H, 'img'); FD = os.path.join(H, '..', 'kit', 'fonts')
def font(n, s): return ImageFont.truetype(os.path.join(FD, n+'.ttf'), s)
R = random.Random(3); A = Image.new('RGB', (2048, 2048), '#EFE8D6'); REG = {}
def put(key, im, x, y): A.paste(im, (x, y)); REG[key] = (x/2048, 1-(y+im.height)/2048, (x+im.width)/2048, 1-y/2048)
def paper(w, h, base=(239, 231, 212), seed=0):
    rs = np.random.RandomState(seed); n = rs.randn(h, w)*2.2; b = np.asarray(Image.fromarray((rs.rand(h//16+1, w//16+1)*255).astype('uint8')).resize((w, h), Image.BICUBIC), float)/255*7-3.5
    return Image.fromarray((np.array(base)[None, None]+(n+b)[..., None]).clip(0, 255).astype('uint8'))
class Pen:
    def __init__(s, im, col=(28, 40, 66), w=3, seed=1): s.d = ImageDraw.Draw(im); s.c = col; s.w = w; s.r = random.Random(seed)
    def line(s, pts, w=None, close=False, j=1.3):
        if close: pts = pts+[pts[0]]
        q = []
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b); n = max(1, int(L/9)); dx, dy = s.r.uniform(-j, j), s.r.uniform(-j, j)
            for i in range(n): t = i/n; k = math.sin(t*math.pi); q.append((a[0]+(b[0]-a[0])*t+dx*k+s.r.uniform(-.35, .35), a[1]+(b[1]-a[1])*t+dy*k+s.r.uniform(-.35, .35)))
        q.append(pts[-1]); s.d.line(q, fill=s.c, width=w or s.w, joint='curve')
    def circ(s, x, y, r, turns=1.06, ry=None, w=None): a0 = s.r.uniform(0, 6); s.line([(x+(r+s.r.uniform(-1, 1))*math.cos(a0+t*.3), y+((ry or r)+s.r.uniform(-1, 1))*math.sin(a0+t*.3)) for t in range(int(21*turns)+1)], w, j=.3)
    def text(s, x, y, t, size=44, a='la', col=None): s.d.text((x, y), t, font=font('caveat', size), fill=col or s.c, anchor=a)
    def under(s, x, y, w): s.line([(x, y), (x+w*.5, y+2), (x+w, y-2)])
def ring(im, x, y, r, a=.35, seed=0):
    rs = random.Random(seed); g = Image.new('L', im.size, 0); d = ImageDraw.Draw(g)
    for i in range(140):
        t = i/140*2*math.pi; k = .35+.65*abs(math.sin(t*.5+seed)); d.line([(x+r*math.cos(t), y+r*math.sin(t)), (x+r*math.cos(t+.06), y+r*math.sin(t+.06))], fill=int(255*a*k), width=5+int(3*k))
    g = g.filter(ImageFilter.GaussianBlur(1.1)); im.paste(Image.new('RGB', im.size, (104, 62, 28)), (0, 0), g)
def pad(seed, lines=True):
    im = paper(400, 560, seed=seed); d = ImageDraw.Draw(im); d.rectangle((0, 0, 400, 46), fill=(23, 53, 43)); d.text((200, 23), 'VANTAGE & PELL', font=font('caslon', 22), fill=(200, 168, 104), anchor='mm')
    if lines:
        for y in range(92, 540, 38): d.line((22, y, 378, y), fill=(196, 201, 196), width=1)
    return im
# ---- Marjorie: immaculate and frightening
im = pad(1); p = Pen(im, (20, 24, 30), 3, 1); p.text(30, 58, 'Who invited Harlow?', 40); p.under(30, 100, 260)
for i, t in enumerate(('Smile', 'Wait', 'Ask again, slower')): y = 128+i*50; p.line([(34, y), (58, y), (58, y+24), (34, y+24)], close=True); p.text(74, y-12, t, 40)
p.line([(38, 140), (46, 150), (64, 122)]); p.line([(38, 190), (46, 200), (64, 172)])
for k in range(7): p.line([(60+k*42, 480), (60+k*42+21, 440), (60+k*42+42, 480)], j=.4)
p.line([(56, 484), (356, 484)]); p.text(200, 330, 'H  A  R  L  O  W', 34, 'ma'); p.circ(200, 352, 130, 2.1, 34)
put('pad.marjorie', im, 0, 0)
# ---- Dale: golf, lunch, sunshine
im = pad(2); p = Pen(im, (24, 60, 120), 4, 2); p.text(28, 56, 'BIG quarter!!!', 50); p.under(28, 112, 230); p.under(32, 118, 220)
p.line([(70, 440), (150, 400), (240, 420), (380, 380)]); p.line([(270, 412), (270, 250)]); p.line([(270, 250), (345, 275), (270, 302)], close=True); p.circ(120, 402, 12); p.line([(40, 300), (110, 392)]); p.line([(110, 392), (134, 390)], 7)
p.circ(320, 170, 30); [p.line([(320+42*math.cos(a), 170+42*math.sin(a)), (320+60*math.cos(a), 170+60*math.sin(a))]) for a in [i*math.pi/5 for i in range(10)]]; p.line([(308, 176), (320, 186), (334, 174)])
p.text(40, 160, 'lunch?', 52); p.text(40, 210, 'LUNCH.', 60); p.text(60, 470, 'who is Harlow lol', 40); ring(im, 300, 500, 62, .4, 2); put('pad.dale', im, 400, 0)
# ---- Anika: molecules, a cat, honest statistics
im = pad(3); p = Pen(im, (30, 32, 40), 3, 3); p.text(28, 56, 'n = 3 ???', 48)
def hexa(x, y, r): q = [(x+r*math.cos(math.pi/3*i+math.pi/6), y+r*math.sin(math.pi/3*i+math.pi/6)) for i in range(6)]; p.line(q, close=True, j=.5); return q
a = hexa(110, 200, 44); hexa(110+76, 200, 44); b = hexa(110+38, 200+66, 44); p.line([(224, 178), (262, 156)]); p.text(268, 132, 'OH no', 38); p.circ(110, 200, 24)
p.line([(40, 470), (40, 350)]); p.line([(40, 470), (210, 470)]); p.line([(46, 452), (90, 448), (120, 452), (150, 380), (170, 456), (205, 450)]); p.text(62, 476, 'one good day', 32)
cx, cy = 310, 420; p.circ(cx, cy, 40); p.line([(cx-34, cy-22), (cx-30, cy-62), (cx-8, cy-38)]); p.line([(cx+8, cy-38), (cx+30, cy-62), (cx+34, cy-22)]); p.circ(cx-14, cy-6, 3); p.circ(cx+14, cy-6, 3); p.line([(cx-6, cy+8), (cx, cy+13), (cx+6, cy+8)])
[p.line([(cx+s*18, cy+4+k*5), (cx+s*58, cy-2+k*9)]) for s in (-1, 1) for k in range(2)]; put('pad.anika', im, 800, 0)
# ---- Colin: numbers that go down, a small ship going with them
im = pad(4); p = Pen(im, (38, 38, 42), 2, 4)
for i, (a, b) in enumerate((('biscuits', '412.60'), ('biscuits (again)', '388.15'), ('consultant', '96,000'), ('chairs', '0'), ('hope', '-'))): p.text(30, 60+i*38, a, 34); p.text(372, 60+i*38, b, 34, 'ra')
p.line([(250, 252), (376, 252)]); p.line([(250, 257), (376, 257)]); p.text(372, 258, 'no', 44, 'ra'); p.c = (150, 40, 30); p.circ(350, 286, 34, 1.9, 22); p.c = (38, 38, 42)
p.line([(40+i*24, 470+8*math.sin(i*1.6)) for i in range(14)], j=.2); p.line([(130, 468), (100, 400), (250, 356), (262, 462)]); p.line([(165, 380), (150, 326), (185, 316), (198, 368)]); p.line([(214, 364), (204, 322), (228, 316), (238, 358)]); p.circ(176, 296, 9); p.circ(192, 274, 13); p.circ(214, 250, 17); p.text(250, 486, 'us, Q3', 34)
ring(im, 92, 420, 60, .5, 5); ring(im, 118, 440, 60, .3, 6); put('pad.colin', im, 1200, 0)
put('pad.blank', pad(5), 1600, 0)
# ---- agenda
def agenda(seed, stain):
    im = paper(400, 560, (243, 238, 226), seed); d = ImageDraw.Draw(im); d.text((200, 44), 'VANTAGE & PELL', font=font('caslon', 26), fill='#17352B', anchor='mm'); d.line((60, 68, 340, 68), fill='#B08D4C', width=2); d.text((200, 96), 'AGENDA', font=font('franklin-bold', 24), fill='#14181C', anchor='mm')
    for i, t in enumerate(('Welcome', 'Apologies', 'Harlow presents', 'Questions for Harlow', 'More questions for Harlow', 'Any other blame', 'Lunch (if earned)')): d.text((46, 140+i*42), f'{i+1}.', font=font('franklin', 20), fill='#14181C'); d.text((80, 140+i*42), t, font=font('franklin', 20), fill='#14181C')
    d.text((200, 520), 'Please do not take this document home', font=font('franklin', 13), fill='#6B665A', anchor='mm')
    if stain: ring(im, 300, 420, 66, .5, 3)
    return im
put('agenda', agenda(6, False), 0, 570); put('agenda.ring', agenda(7, True), 400, 570)
# ---- table cards
def card(name, role, strike=False, seed=8):
    im = paper(520, 190, (244, 238, 224), seed); d = ImageDraw.Draw(im); d.rectangle((9, 9, 510, 180), outline='#B08D4C', width=3)
    f = font('caslon', 58)
    while d.textlength(name, font=f) > 450: f = font('caslon', f.size-2)
    d.text((260, 82 if role else 95), name, font=f, fill='#14181C', anchor='mm')
    if role: d.text((260, 142), '  '.join(role.upper()) if len(role) < 9 else role.upper(), font=font('franklin-bold', 19), fill='#7A6234', anchor='mm')
    if strike: p = Pen(im, (150, 36, 28), 7, 9); p.line([(60, 100), (250, 82), (465, 92)]); p.line([(70, 84), (300, 98), (455, 76)])
    return im
for i, (k, n, r, s) in enumerate((('marjorie', 'MARJORIE VOSS', 'Chair', 0), ('dale', 'DALE PRUITT', 'Sales', 0), ('anika', 'DR. ANIKA RAO', 'Science', 0), ('colin', 'COLIN WEBB', 'Finance', 0), ('harlow', 'J. HARLOW', '', 0), ('gone', 'R. TIBBLE', 'Marketing', 1))): put('card.'+k, card(n, r, s, 8+i), 810+(i % 2)*530, 570+(i//2)*200)
# ---- phone keypad
im = Image.new('RGB', (300, 300), '#1A1C1E'); d = ImageDraw.Draw(im); d.rounded_rectangle((40, 20, 260, 84), 8, fill='#26382F'); d.text((150, 52), 'CALL WAITING: 41:07', font=font('franklin', 18), fill='#A9D2B4', anchor='mm')
for i, t in enumerate('123456789*0#'): x, y = 80+(i % 3)*70, 118+(i//3)*46; d.rounded_rectangle((x-26, y-16, x+26, y+16), 7, fill='#D9CDB2'); d.text((x, y), t, font=font('franklin-bold', 20), fill='#14181C', anchor='mm')
put('keypad', im, 0, 1140)
# ---- portrait plaque, award plate, book spines
def brassy(w, h, seed): rs = np.random.RandomState(seed); n = np.repeat(rs.randn(h, 1)*5, w, 1)+rs.randn(h, w)*2; return Image.fromarray((np.array((176, 141, 76))[None, None]+n[..., None]).clip(0, 255).astype('uint8'))
im = brassy(460, 120, 1); d = ImageDraw.Draw(im); d.rectangle((6, 6, 453, 113), outline='#5E4622', width=2); d.text((230, 42), 'AUGUSTUS PELL', font=font('caslon', 38), fill='#2B1D0C', anchor='mm'); d.text((230, 84), 'FOUNDER.  “NEVER LOOK DOWN.”', font=font('franklin-bold', 17), fill='#2B1D0C', anchor='mm'); put('plaque', im, 310, 1140)
put('plate', brassy(300, 120, 2), 310, 1270)
for i, (t, c, g) in enumerate((('SYNERGY', '#17352B', '#C8A868'), ('MORE SYNERGY', '#5A2A1E', '#D8C08A'), ('HOW TO NOD', '#2A2F3A', '#D8C08A'), ('SAY LESS', '#6E4527', '#EFE6D2'), ('PIVOT', '#8A7A56', '#14181C'))):
    im = Image.new('RGB', (420, 60), c); d = ImageDraw.Draw(im); [d.line((x, 0, x, 60), fill=g, width=3) for x in (18, 26, 394, 402)]; d.text((210, 30), t, font=font('caslon', 34), fill=g, anchor='mm'); put(f'book{i}', im, 0, 1450+i*62)
# ---- page edges
rs = np.random.RandomState(5); n = np.repeat(rs.randn(60, 1)*14, 300, 1)+rs.randn(60, 300)*3; put('pages', Image.fromarray((np.array((222, 210, 182))[None, None]+n[..., None]).clip(0, 255).astype('uint8')), 430, 1450)
# ---- croissant glaze: u along, v around (v .5 = top)
w, h = 512, 256; y, x = np.mgrid[0:h, 0:w]; u, v = x/w, y/h; seg = np.abs(((u*9+.18*np.sin(v*6.3)) % 1)-.5)*2; top = np.exp(-((v-.5)/.23)**2); rs = np.random.RandomState(8)
nz = np.asarray(Image.fromarray((rs.rand(32, 64)*255).astype('uint8')).resize((w, h), Image.BICUBIC), float)/255; k = (top*(1-seg**2.2)*.95+.25*nz*top).clip(0, 1)[..., None]
put('crust', Image.fromarray((np.array((226, 176, 98))*(1-k)+np.array((138, 70, 22))*k+(rs.randn(h, w)*4)[..., None]).clip(0, 255).astype('uint8')), 430, 1520)
if os.path.exists(os.path.join(I, 'portrait.png')): put('portrait', Image.open(os.path.join(I, 'portrait.png')).convert('RGB').resize((680, 860), Image.LANCZOS), 1364, 1184)
else: put('portrait', paper(680, 860, (60, 70, 60), 9), 1364, 1184)
A.save(os.path.join(I, 'atlas.png')); json.dump(REG, open(os.path.join(I, 'atlas.json'), 'w'), indent=0)
# ---------------------------------------------------------------- city for stills
def city(W=4096, HH=1600):
    rs = np.random.RandomState(12); y = np.linspace(0, 1, HH)[:, None, None]; top, mid, low = (np.array(c, float) for c in ((10, 20, 44), (34, 60, 104), (92, 104, 126)))
    sky = np.where(y < .6, top+(mid-top)*(y/.6)**1.3, mid+(low-mid)*((y-.6)/.4)); im = Image.fromarray(np.repeat(sky, W, 1).clip(0, 255).astype('uint8')); base = int(HH*.98)
    for layer in range(5):
        d = ImageDraw.Draw(im); t = layer/4; col = tuple(int(a+(b-a)*t) for a, b in zip((58, 80, 116), (9, 15, 26))); x = -50
        glow = Image.new('RGB', im.size, (0, 0, 0)); g = ImageDraw.Draw(glow)
        while x < W:
            w = int(rs.uniform(50, 120)*(1+t*1.3)); h = int(HH*(rs.uniform(.18, .5)+(rs.rand() < .13)*rs.uniform(.12, .26))*(1.12-.32*t)); y0 = base-h; d.rectangle((x, y0, x+w, HH), fill=col); style = rs.rand()
            if style < .35: d.rectangle((x+w*.2, y0-h*.07, x+w*.8, y0), fill=col); d.rectangle((x+w*.38, y0-h*.13, x+w*.62, y0), fill=col)
            if style < .16: d.line((x+w/2, y0-h*.3, x+w/2, y0), fill=col, width=3); g.ellipse((x+w/2-4, y0-h*.3-4, x+w/2+4, y0-h*.3+4), fill=(230, 60, 40))
            s = 5+int(t*6); gx, gy = int(s*1.9), int(s*2.3); lit = rs.uniform(.12, .5); hue = rs.rand()
            for wy in range(y0+gy, HH, gy):
                if rs.rand() < .12: continue
                for wx in range(int(x+s), int(x+w-s), gx):
                    if rs.rand() < lit*(.55+.45*(rs.rand() < .8)):
                        b = rs.uniform(.25, 1)*(.38+.62*t); c = (255, 196, 118) if hue < .62 else (255, 226, 178) if hue < .86 else (170, 205, 255); g.rectangle((wx, wy, wx+s*.9, wy+s*1.1), fill=tuple(int(v*b) for v in c))
            x += int(w*rs.uniform(.86, 1.25))
        ga = np.asarray(glow, float); bl = np.asarray(glow.filter(ImageFilter.GaussianBlur(9)), float)*.8; im = Image.fromarray((np.asarray(im, float)+ga+bl).clip(0, 255).astype('uint8'))
        if layer < 4: haze = np.clip((np.linspace(0, 1, HH)[:, None, None]-.45)/.55, 0, 1)*.34; im = Image.fromarray((np.asarray(im, float)*(1-haze)+np.array((66, 86, 122))*haze).clip(0, 255).astype('uint8'))
    im.save(os.path.join(I, 'city.png'))
if not os.path.exists(os.path.join(I, 'city.png')) or os.environ.get('CITY'): city()
