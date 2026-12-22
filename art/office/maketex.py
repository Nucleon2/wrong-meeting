"""Procedural knit texture for the office lane (no outside sources). python3 maketex.py"""
import numpy as np, os
from PIL import Image
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
n = 512; rows, cols = 16, 16
y, x = np.mgrid[0:n, 0:n] / n
u = x * cols % 1; v = y * rows
d = np.abs(u - .5) * 2                      # 0 centre of a stitch column, 1 between
slant = (v + d * .55) % 1
h = np.sqrt(np.clip(1 - ((d - .48) / .5) ** 2, 0, 1)) * (.45 + .55 * np.sqrt(np.clip(1 - ((slant - .5) / .5) ** 2, 0, 1)))
fz = np.random.default_rng(3).normal(0, 1, (n, n)); F = np.fft.fft2(fz); f = np.fft.fftfreq(n); fz = np.fft.ifft2(F * np.exp(-((f[:, None] ** 2 + f[None] ** 2) * 900))).real; fz /= fz.std()
h = h + fz * .035
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 5
N = np.stack([-gx, gy, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
Image.fromarray(((N * .5 + .5) * 255).astype('u1')).save(os.path.join(T, 'knit_n.png'))
lin = lambda s: np.array([((int(s[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)])
c = lin('#A98038') * (.38 + .75 * np.clip(h, 0, 1.2))[..., None]
Image.fromarray((np.clip(1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055, 0, 1) * 255).astype('u1')).save(os.path.join(T, 'knit_c.png'))
# sage loop carpet: the kit's cream carpet, regraded so pools of light read on it (source: Poly Haven dirty_carpet, CC0, via art/kit)
KT = os.path.join(T, '..', '..', 'kit', 'tex')
d = np.asarray(Image.open(os.path.join(KT, 'carpet_cream_c.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS), float) / 255
L = (np.where(d <= .04045, d / 12.92, ((d + .055) / 1.055) ** 2.4)) @ [.2126, .7152, .0722]
row = L.mean(1, keepdims=True); L = L / (row / row.mean()) ** .8; L /= np.median(L)
c = lin('#58655F') * np.clip(L, .1, 2.2)[..., None] ** .85
Image.fromarray((np.clip(1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055, 0, 1) * 255).astype('u1')).save(os.path.join(T, 'carpet_sage_c.jpg'), quality=92)
Image.open(os.path.join(KT, 'carpet_cream_n.jpg')).resize((512, 512), Image.LANCZOS).save(os.path.join(T, 'carpet_sage_n.jpg'), quality=90)
# brushed brass: painted-in reflections (soft bands across, fine streaks along U), because the game light is baked and has little shine
h_, w_ = 512, 512; v = np.arange(h_)[:, None] / h_; uu = np.arange(w_)[None] / w_
def per(shape, sy, sx, seed):           # periodic smooth noise
    z = np.random.default_rng(seed).normal(0, 1, shape); fy, fx = np.fft.fftfreq(shape[0])[:, None] * shape[0], np.fft.fftfreq(shape[1])[None] * shape[1]
    z = np.fft.ifft2(np.fft.fft2(z) * np.exp(-(fy / sy) ** 2 - (fx / sx) ** 2)).real; return (z - z.mean()) / z.std()
band = .5 * np.sin(2 * np.pi * (v * 2 + .1)) + .55 * np.sin(2 * np.pi * (v * 5 + .4)) + .25 * np.sin(2 * np.pi * (v * 9 + .7)) + .12 * per((h_, w_), 9, 1.01, 2)
m = np.exp(.32 * band + .03 * per((h_, w_), 230, 1.01, 5)); m /= m.mean()
base, hot = lin('#9C7C36'), lin('#F0D88E'); k = np.clip((m - 1.0) / .9, 0, 1)[..., None]
c = base * m[..., None] * (1 - k * .5) + hot * k * .5
Image.fromarray((np.clip(1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055, 0, 1) * 255).astype('u1')).save(os.path.join(T, 'brass_c.jpg'), quality=93)
# live paper pictures, stored square: uvs run 0..1 anyway, and Blender's uv packer stretches islands to match a picture that is not square
for n, s in (('whiteboard', 800), ('calendar', 448), ('stickynote', 128), ('printer', 320), ('fridge', 256), ('directory', 640)):
    Image.open(os.path.join(T, '..', 'data', f'paper_{n}.png')).convert('RGB').resize((s, s), Image.LANCZOS).save(os.path.join(T, f'paper_{n}.png'))
# contact shadows: left half round, right half square, black with soft alpha. glow.png is the same for the heater
n = 128; gy, gx = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; ss = lambda e0, e1, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - e0) / (e1 - e0), 0, 1))
rnd = ss(1, .3, np.hypot(gx, gy)); q = np.maximum(np.abs(gx) - .55, 0), np.maximum(np.abs(gy) - .55, 0); sq = ss(.43, 0, np.hypot(*q))
for f, s in (('blob', .74), ('glow', .62)):
    im = np.zeros((n, n * 2, 4), 'u1'); im[..., 3] = np.concatenate([rnd if f == 'blob' else np.clip(1 - np.hypot(gx, gy), 0, 1) ** 1.9, sq], 1) * s * 255; Image.fromarray(im, 'RGBA').save(os.path.join(T, f + '.png'))
