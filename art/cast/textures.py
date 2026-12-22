"""Our own tileable height maps: R clay with fingerprints, G wool twill, B knit. anaconda python, writes public/cast/detail.webp"""
import numpy as np, os
from PIL import Image
from scipy.ndimage import gaussian_filter
N = 1024
rng = np.random.default_rng(3)
y, x = np.mgrid[0:N, 0:N] / N


def noise(s, seed):
    r = np.random.default_rng(seed).normal(size=(N, N))
    g = gaussian_filter(r, s, mode='wrap')
    return g / g.std()


def n01(a, k=2.5):
    return np.clip(a / k * .5 + .5, 0, 1)


def wrap(d):
    return d - np.round(d)


# clay: thumb pressings with ridges, soft dents, fine grain. Tile covers 9 cm.
clay = noise(38, 1) * .30 + noise(9, 2) * .10 + noise(1.2, 3) * .05
for i in range(26):
    cx, cy, a = rng.random(), rng.random(), rng.random() * 6.28
    s = rng.uniform(.075, .115)
    dx, dy = wrap(x - cx), wrap(y - cy)
    u = (dx * np.cos(a) + dy * np.sin(a)) / s
    v = (-dx * np.sin(a) + dy * np.cos(a)) / s / 1.35
    m = np.clip(1.15 - (u * u + v * v), 0, 1)
    m = m * m * (3 - 2 * m)
    k = rng.integers(0, 3)
    if k == 0:
        ph = np.sqrt(u * u + (v * 1.2) ** 2) * 8.5 + np.arctan2(v, u) / 6.283
    elif k == 1:
        ph = np.sqrt(u * u + (np.maximum(v + .15, 0) * .6) ** 2) * 8.5
    else:
        ph = (v + .45 * np.exp(-(u / .45) ** 2)) * 8
    ph = ph + noise(30, 50 + i) * .16
    ridge = np.clip(np.sin(ph * 2 * np.pi) * 1.4, -1, 1)
    clay = clay * (1 - .3 * m) + m * (ridge * .42 * rng.uniform(.5, 1) * np.clip(.7 + .5 * noise(16, 90 + i), 0, 1) - .18)
clay = n01(gaussian_filter(clay, .8, mode='wrap'), 1.3)

# wool: herringbone twill with loose fibres. Tile 5 cm.
c = 32
yy, xx = y * c, x * c
zig = np.abs(((x * 8) % 2) - 1) * 4
w = np.sin((yy + zig * 1.0) * 2 * np.pi)
fib = noise(1.0, 7) * .35 + gaussian_filter(np.random.default_rng(8).normal(size=(N, N)), (6, .8), mode='wrap') * 6 * .10
wool = n01(w * .55 + np.sin(xx * 4 * np.pi) * .18 + fib + noise(20, 9) * .15, 1.7)

# knit: columns of V stitches. Tile 5 cm.
cx_, cy_ = 14, 18
u = (x * cx_) % 1
v = (y * cy_ + np.abs(u - .5) * 1.5) % 1
st = np.sqrt(np.clip(1 - ((np.abs(u - .5) - .25) / .25) ** 2, 0, 1)) * np.sqrt(np.clip(1 - ((v - .5) / .5) ** 2, 0, 1))
knit = n01(st * 2.2 - 1.2 + noise(1.0, 12) * .22 + np.sin((v + u * 2) * 18) * .08, 1.6)
im = np.stack([clay, wool, knit], -1)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/cast/detail.webp')
Image.fromarray((im * 255).astype(np.uint8)).save(out, quality=88, method=6)
print(os.path.getsize(out) // 1024, 'KB')
