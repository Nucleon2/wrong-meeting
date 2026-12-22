"""Do any light map islands overlap in the shipped GLB? Run out/uv.mjs first. python3 overlap.py"""
import numpy as np, json, os
H = os.path.dirname(os.path.abspath(__file__)); t = np.fromfile(H + '/out/uv.f32', 'f4').reshape(-1, 3, 3); names = json.load(open(H + '/out/uv.json')); uv = t[:, :, 1:].astype('f8') * 4096; k = t[:, 0, 0].astype(int)
a = np.abs((uv[:, 1, 0] - uv[:, 0, 0]) * (uv[:, 2, 1] - uv[:, 0, 1]) - (uv[:, 2, 0] - uv[:, 0, 0]) * (uv[:, 1, 1] - uv[:, 0, 1])) / 2
cnt = np.zeros((4096, 4096), 'u1'); own = np.full((4096, 4096), -1, 'i4'); bad = {}
for i in np.argsort(-a)[:80000]:
    p = uv[i]; lo = np.maximum(np.floor(p.min(0)).astype(int), 0); hi = np.minimum(np.ceil(p.max(0)).astype(int) + 1, 4096)
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5); s = np.ones(X.shape, bool); d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
    if d == 0: continue
    for j in range(3): A, B = p[j], p[(j + 1) % 3]; s &= ((B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0])) * np.sign(d) > .02
    r = cnt[lo[1]:hi[1], lo[0]:hi[0]]; o = own[lo[1]:hi[1], lo[0]:hi[0]]; h = s & (r > 0)
    if h.sum() > 3: key = (names[k[i]], names[k[o[h][0]]]); bad[key] = bad.get(key, 0) + int(h.sum())
    r[s] += 1; o[s] = i
print('overlapping texels', int((cnt > 1).sum()), 'of', int((cnt > 0).sum())); print(sorted(bad.items(), key=lambda x: -x[1])[:8])
