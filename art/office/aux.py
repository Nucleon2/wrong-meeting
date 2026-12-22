"""aux.py in.npy out.npz: in = baked normals, -9 where no face covers the texel. Out: a flat colour per light map island and, for each texel, the nearest covered texel."""
import sys, numpy as np
from scipy import ndimage as nd
a = np.load(sys.argv[1]); hit = a[..., 0] > -5; lab, n = nd.label(hit)
rgb = np.random.default_rng(1).uniform(.08, .95, (n + 1, 3)).astype('f4')
i = nd.distance_transform_edt(~hit, return_distances=False, return_indices=True); idx = (i[0].astype('i8') * a.shape[1] + i[1]).astype('i4')
np.savez(sys.argv[2], hit=hit, idx=idx, col=rgb[lab].reshape(-1, 3)[idx.ravel()].reshape(a.shape).astype('f2')); print(n, 'islands', round(float(hit.mean()), 3), 'covered')
