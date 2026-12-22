"""Oil paint filter: layers of oriented brush strokes over portrait_raw.png, then craquelure and varnish."""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
I = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'img'); src = Image.open(os.path.join(I, 'portrait_raw.png')).convert('RGB').resize((1020, 1290), Image.LANCZOS); W, H = src.size; rs = np.random.RandomState(2)
g = np.asarray(src.convert('L').filter(ImageFilter.GaussianBlur(5)), float); gy, gx = np.gradient(g); J = [np.asarray(Image.fromarray(a.astype('float32')).resize((W//4, H//4), Image.BOX).resize((W, H), Image.BICUBIC)) for a in (gx*gx, gy*gy, gx*gy)]; ang = .5*np.arctan2(2*J[2], J[0]-J[1])+np.pi/2; mag = np.hypot(gx, gy)
cv = Image.new('RGB', (W, H), (36, 44, 34)); hgt = Image.new('L', (W, H), 128)
for size, n, blur in ((44, 2600, 14), (22, 9000, 6), (11, 24000, 2.5), (6, 30000, 1)):
    ref = np.asarray(src.filter(ImageFilter.GaussianBlur(blur)), float); d = ImageDraw.Draw(cv); dh = ImageDraw.Draw(hgt); cur = np.asarray(cv, float)
    xs, ys = rs.randint(0, W, n), rs.randint(0, H, n)
    for x, y in zip(xs, ys):
        c = ref[y, x]
        if size <= 11 and np.abs(cur[y, x]-c).sum() < (30 if size == 11 else 36) and rs.rand() < .9: continue
        a = ang[y, x]+rs.normal(0, .18) if mag[y, x] > .35 else .7+rs.normal(0, .5); L = size*rs.uniform(1.4, 3.2); col = tuple(int(v) for v in (c*rs.uniform(.93, 1.07)+rs.normal(0, 4, 3)).clip(0, 255)); dx, dy = np.cos(a)*L/2, np.sin(a)*L/2
        for k in range(-2, 3):
            o = k*size/5; ox, oy = -np.sin(a)*o, np.cos(a)*o; s = rs.uniform(.94, 1.06); d.line((x-dx+ox, y-dy+oy, x+dx+ox, y+dy+oy), fill=tuple(int(min(255, v*s)) for v in col), width=max(1, int(size/4.4))); dh.line((x-dx+ox, y-dy+oy, x+dx+ox, y+dy+oy), fill=int(128+rs.uniform(-60, 60)), width=max(1, int(size/5)))
h = np.asarray(hgt.filter(ImageFilter.GaussianBlur(.8)), float); hy, hx = np.gradient(h); lit = 1+(-hx-hy)*.0035; a = np.asarray(cv, float)*lit[..., None]; yy, xx = np.mgrid[0:H, 0:W]; v = 1-.42*(((xx/W-.5)*1.7)**2+((yy/H-.5)*1.6)**2); a = a*v[..., None]*np.array((1.04, 1.0, .88))
Image.fromarray(a.clip(0, 255).astype('uint8')).save(os.path.join(I, 'portrait.png'))
