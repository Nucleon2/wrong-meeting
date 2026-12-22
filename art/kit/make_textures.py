#!/usr/bin/env python3
"""Turn Poly Haven downloads into the set's own graded textures: art/kit/tex/<name>_{c,n,r}.jpg
Wood grain always runs along U. Colours are graded to the DESIGN.md palette. Run with system python (PIL, numpy)."""
import shutil
import os, sys
import numpy as np
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', 'downloads'); T = os.path.join(H, 'tex'); os.makedirs(T, exist_ok=True)
def lin(c): return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c*12.92, 1.055*c**(1/2.4)-.055)
def hexl(h): h = h.lstrip('#'); return lin(np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)]))
def load(a, k, size, mode='RGB', rot=False):
    im = Image.open(os.path.join(D, a, k+'.jpg')).convert(mode)
    if rot: im = im.transpose(Image.ROTATE_90)
    return im.resize((size, size), Image.LANCZOS)
def save(arr, name, q=92):
    Image.fromarray((np.clip(arr, 0, 1)*255+.5).astype('uint8')).save(os.path.join(T, name+'.jpg'), quality=q, subsampling=0)
def grade(asset, out, target, size=1024, contrast=1.0, hue=.35, ao=.5, rot=False, nstr=1.0, rough=(0.35, 0.65), rsize=512, dark=None, flat=0.0):
    """target: mean colour; dark: colour of the darkest grain; hue: how much of the original hue variation stays."""
    d = lin(np.asarray(load(asset, 'diff', size, rot=rot), float)/255)
    L = d @ [.2126, .7152, .0722]
    if flat:  # remove large blotches so tiling is not visible
        f = np.fft.fftfreq(size); g = np.exp(-2*(np.pi*size*.10)**2*(f[:, None]**2+f[None]**2)); b = np.fft.ifft2(np.fft.fft2(L)*g).real.clip(1e-4)
        L = L/(b/b.mean())**flat; 
    m = np.median(L); r = np.clip((L/m), .02, 6)**contrast
    t = hexl(target)
    if dark:
        k = np.clip(r, 0, 1.0)[..., None]; dk = hexl(dark)
        col = dk*(1-k)+t*k; col *= np.clip(r, 1, 3)[..., None]
    else: col = t*r[..., None]
    chroma = d/(L[..., None]+1e-4) if not flat else d/((d@[.2126, .7152, .0722])[..., None]+1e-4)
    chroma /= np.median(chroma.reshape(-1, 3), 0); col = col*(1-hue)+col*np.clip(chroma, .5, 2)*hue
    p = os.path.join(D, asset, 'ao.jpg')
    if ao and os.path.exists(p):
        a = np.asarray(load(asset, 'ao', size, 'L', rot), float)/255; col *= (1-ao+ao*(a/np.percentile(a, 90)).clip(0, 1.1))[..., None]
    save(srgb(col), out+'_c')
    n = np.asarray(load(asset, 'nor', size, rot=rot), float)/255*2-1
    if rot: n = np.stack([-n[..., 1], n[..., 0], n[..., 2]], -1)
    n[..., :2] *= nstr; n /= np.linalg.norm(n, axis=-1, keepdims=True); save(n*.5+.5, out+'_n', 90)
    p = os.path.join(D, asset, 'rough.jpg')
    if os.path.exists(p):
        g = np.asarray(load(asset, 'rough', rsize, 'L', rot), float)/255
        lo, hi = np.percentile(g, [2, 98]); g = (g-lo)/max(hi-lo, .03); g = rough[0]+(rough[1]-rough[0])*g.clip(0, 1)
        save(np.repeat(g[..., None], 3, -1), out+'_r', 88)
def slab(size=1024, seed=9):
    """Honed travertine without joints: wavy horizontal strata, small pits. Tileable."""
    rs = np.random.RandomState(seed); f = np.fft.fftfreq(size)*size; fy, fx = f[:, None], f[None]
    def noise(p, ax=1, lo=1, hi=400):
        k = np.hypot(fx*ax, fy); k[0, 0] = 1; kk = np.hypot(fx*ax, fy); a = np.fft.ifft2(np.fft.fft2(rs.randn(size, size))*k**-p*((kk >= lo) & (kk <= hi))).real; return (a-a.mean())/a.std()
    y = np.mgrid[0:size, 0:size][0]/size; w = noise(2.2, 1, 1, 12)*.022+noise(1.6, 2, 6, 60)*.0035; t = (y+w) % 1
    prof = rs.randn(size); F = np.fft.fft(prof); k1 = np.abs(f); k1[0] = 1; strata = np.fft.ifft(F*k1**-.55*((k1 >= 5) & (k1 < 170))).real; strata = (strata-strata.mean())/strata.std(); S = strata[(t*size).astype(int) % size]
    fine = noise(.8, 3, 20, 400); cloud = noise(1.8, 1.5, 2, 30); pit = np.clip(noise(.7, 3.2, 22, 160)*.8+S*-.55-1.9, 0, 1)
    warm = (.52+.20*S+.10*cloud+.05*fine).clip(0, 1)[..., None]; col = hexl('#8A7A55')*(1-warm)+hexl('#CBBF99')*warm; col *= (1+.035*fine)[..., None]*(1-.70*pit[..., None])
    save(srgb(col), 'stone_slab_c'); h = -pit*2.4+.05*fine+.10*S; gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*1.1; gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*1.1; n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); save(n*.5+.5, 'stone_slab_n', 88)
    r = .55+.04*fine-.05*S+.3*pit; save(np.repeat(np.asarray(Image.fromarray((r*255).clip(0, 255).astype('uint8')).resize((512, 512)))[..., None]/255, 3, -1), 'stone_slab_r')
def deco(size=1024, n=3):
    """Woven boardroom carpet: tone on tone art deco fans over the green loop pile. Tileable, n fans per tile."""
    base = lin(np.asarray(Image.open(os.path.join(T, 'carpet_green_c.jpg')), float)/255); y, x = np.mgrid[0:size, 0:size]/size*n; out = np.zeros((size, size)); done = np.zeros((size, size), bool)
    rs = np.random.RandomState(1); j = np.asarray(Image.fromarray((rs.rand(256, 256)*255).astype('uint8')).resize((size, size), Image.NEAREST), float)/255*.02
    for row in range(-1, 2*n+3):   # upper rows are covered by lower ones
        r = 2*n+1-row; cy = r*.5; off = .5*(r % 2)
        cx = np.floor(x-off+.5)+off; d = np.hypot(x-cx, y-cy)+j; m = (d <= .5) & (y <= cy+.001) & ~done
        k = (d/.5); ring = np.exp(-((((k*2.0) % 1)-.5)/.10)**2); a = np.arctan2(cy-y, x-cx); ray = np.exp(-((((a/np.pi*8) % 1)-.5)/.07)**2)*(k > .36)*.5
        rim = np.exp(-((k-.965)/.035)**2); out[m] = np.maximum(np.maximum(ring*.55, ray), rim*1.0)[m]; done |= m
    v = out[..., None]; col = base*(1-.10*(1-v))*(1+.0*v); col = col*(1-v*.62)+(base*1.6+hexl('#9A8450')*.42)*v*.62; save(srgb(col), 'carpet_deco_c')
    for s in ('n', 'r'): shutil.copy(os.path.join(T, f'carpet_green_{s}.jpg'), os.path.join(T, f'carpet_deco_{s}.jpg'))   # same bytes, so the exporter stores one copy
def marble(size=1024, seed=4):
    """Verde marble: warped veins on deep green, tileable."""
    rs = np.random.RandomState(seed); f = np.fft.fftfreq(size)*size; k = np.hypot(f[:, None], f[None]); k[0, 0] = 1
    def noise(p, lo=1, hi=300):
        a = np.fft.fft2(rs.randn(size, size))*k**-p*((k >= lo) & (k <= hi)); a = np.fft.ifft2(a).real; return (a-a.mean())/a.std()
    y, x = np.mgrid[0:size, 0:size]/size; w1, w2 = noise(1.9), noise(1.9)
    def warp(a, amt): xi = ((x+amt*w1) % 1*size).astype(int) % size; yi = ((y+amt*w2) % 1*size).astype(int) % size; return a[yi, xi]
    v = np.exp(-np.abs(warp(noise(1.7, 1, 24), .05))*16)*.9+np.exp(-np.abs(warp(noise(1.5, 3, 60), .03))*22)*.45; cloud = noise(1.5)*.18
    v = (v*np.clip(.55+.5*noise(1.8, 1, 8), .05, 1.2))[..., None].clip(0, 1); base = hexl('#16302A')*(1+cloud)[..., None].clip(.4, 1.8)
    save(srgb(base*(1-v)+hexl('#B9C4AE')*v), 'marble_green_c'); flat = np.zeros((64, 64, 3)); flat[...] = (.5, .5, 1); save(flat, 'marble_green_n'); flat[...] = .16; save(flat, 'marble_green_r')
if __name__ == '__main__':
    grade('smoked_walnut_veneer', 'walnut_table', '#664A2B', 2048, 1.15, .22, .3, dark='#2C190E', rough=(.16, .30), nstr=.5)
    grade('walnut_veneer', 'walnut', '#6A4C2D', 1024, 1.1, .3, .4, rot=True, dark='#30190D', rough=(.32, .52), nstr=.8)
    grade('walnut_veneer_02', 'walnut_dark', '#4A3521', 1024, 1.1, .25, .4, dark='#20130B', rough=(.34, .55), nstr=.8)
    grade('leather_white', 'leather_green', '#2B483B', 1024, 1.4, .1, .8, rough=(.34, .58), nstr=1.3)
    grade('leather_white', 'leather_tan', '#6E4527', 1024, 1.6, .15, .8, rough=(.36, .6), nstr=1.3)
    grade('marble_01', 'stone', '#A8977A', 1024, 1.2, .5, .5, rough=(.38, .62), nstr=.8)
    grade('granite_tile', 'stone_dark', '#2A3330', 1024, 1.0, .2, .4, rough=(.2, .4), nstr=.6)
    grade('dirty_carpet', 'carpet_green', '#2A483A', 1024, .55, .12, .9, rough=(.88, 1.), nstr=1.2, flat=.9)
    grade('dirty_carpet', 'carpet_cream', '#B9A67E', 1024, .5, .1, .9, rough=(.88, 1.), nstr=1.2, flat=.9)
    grade('caban', 'wool_green', '#2A4F40', 1024, 1.0, .1, .9, rough=(.85, 1.), nstr=1.4, flat=.7)
    grade('caban', 'wool_grey', '#55565A', 1024, 1.0, .1, .9, rough=(.85, 1.), nstr=1.4, flat=.7)
    grade('plastered_wall', 'plaster', '#E4D7BC', 1024, .6, .2, .5, rough=(.7, .9), nstr=.6, flat=.8)
    marble(); slab(); deco()
    # wool felt / paper fibres reuse caban at low contrast
    grade('caban', 'felt', '#2C5141', 512, .7, .1, .7, rough=(.9, 1.), nstr=.8, flat=.8)
    names = sorted({f.rsplit('_', 1)[0] for f in os.listdir(T) if f.endswith('_c.jpg')})
    W = Image.new('RGB', (4*300, 300*((len(names)+3)//4)))
    for i, n in enumerate(names): W.paste(Image.open(os.path.join(T, n+'_c.jpg')).resize((296, 296)), ((i % 4)*300, i//4*300))
    os.makedirs(os.path.join(H, 'out'), exist_ok=True); W.save(os.path.join(H, 'out', 'sheet.png')); print(names)
