"""Seamless room-tone loops. Periodic by construction (FFT-shaped noise, whole-cycle LFOs, wrapped events)."""
import numpy as np
from lib import *

S = 9.0

def stereo(a, b): return np.stack([a, b], 1)

def rain():
    ch = []
    for c in range(2):
        x = loop_noise(S, lambda f: band(f, 450, 3800) * f ** -0.3) * (1 + .12 * lfo_loop(S, 2, c) + .07 * lfo_loop(S, 7, 2 * c))
        x = x * 0.038 + loop_noise(S, lambda f: band(f, 90, 420)) * 0.022
        for _ in range(1000):  # drops hitting the pane
            f = uni(1400, 5200); d = uni(.0015, .006)
            put(x, ring([f, f * 1.47], [d, d * .6], [1, .4], d * 6), uni(0, S), 0.012 + 0.14 * uni(0, 1) ** 4, wrap=True)
        for _ in range(14):  # fat drips off the frame
            w = t(.06); put(x, np.sin(2 * np.pi * uni(500, 1100) * w * (1 + w * 6)) * env(.06, .001, .012), uni(0, S), uni(.04, .11), wrap=True)
        ch.append(x)
    return stereo(*ch), -29

def city():
    ch = []
    for c in range(2):
        x = loop_noise(S * 1.5, lambda f: band(f, 30, 220) * f ** -0.3)
        swell = np.ones_like(x)
        for at, pos, w in [(1.5, -.7, 1.6), (6.0, .5, 2.2), (10.4, .9, 1.3)]:
            d = (np.arange(len(x)) / SR - at + S * .75) % (S * 1.5) - S * .75
            swell += np.exp(-(d / w) ** 2) * (1.1 if (pos < 0) == (c == 0) else .5)
        x = x * swell * 0.05 + loop_noise(S * 1.5, lambda f: band(f, 300, 1100)) * swell * 0.007
        h = t(.8)
        for at, f, g in [(3.7, 392, .006), (11.6, 311, .004)]:  # a horn, a long way down
            horn = (np.sin(2 * np.pi * f * h) + np.sin(2 * np.pi * f * 1.26 * h)) * np.interp(h, [0, .05, .5, .8], [0, 1, .8, 0])
            put(x, lp(horn, 900), at + c * .02, g, wrap=True)
        ch.append(x)
    return stereo(*ch), -30

def aircon():
    ch = []
    for c in range(2):
        x = loop_noise(S, lambda f: band(f, 60, 700) * f ** -0.35 + 0.02 * band(f, 1500, 4000))
        x = x * (1 + .05 * lfo_loop(S, 3, c))
        x += 0.12 * lfo_loop(S, int(118 * S)) + 0.05 * lfo_loop(S, int(177 * S), c)
        ch.append(x)
    return stereo(*ch), -31

def hum():
    x = sum(a * lfo_loop(S, int(round(f * S)), uni(0, 6)) for f, a in [(120, 1), (240, .5), (360, .22), (480, .12), (600, .07), (1080, .02)])
    buzz = loop_noise(S, lambda f: band(f, 2600, 5200, 8)) * np.clip(lfo_loop(S, int(120 * S)), 0, 1) ** 4
    x = x + buzz * .22
    x *= 1 + .06 * lfo_loop(S, 5) + .03 * lfo_loop(S, 23)
    return x, -33

def fridge():
    x = sum(a * lfo_loop(S, int(round(f * S)), uni(0, 6)) for f, a in [(58, 1), (116, .6), (174, .25), (232, .1), (410, .04)])
    x += loop_noise(S, lambda f: band(f, 100, 600)) * .18 + loop_noise(S, lambda f: band(f, 2000, 6000)) * .025
    for at in (2.1, 2.22, 2.31, 6.4, 6.47):  # coolant gurgle
        w = t(.09); put(x, np.sin(2 * np.pi * uni(160, 340) * w * (1 + w * 5)) * env(.09, .008, .025), at, .8, wrap=True)
    return x, -29

def liftbed():
    x = sum(a * lfo_loop(S, int(round(f * S)), uni(0, 6)) for f, a in [(49, 1), (98, .5), (147, .25), (642, .025)])
    x = x * (1 + .08 * lfo_loop(S, 11))
    x += loop_noise(S, lambda f: band(f, 40, 300)) * .5 + loop_noise(S, lambda f: band(f, 800, 2400)) * .04
    return x, -29

def wind():
    ch = []
    for c in range(2):
        a = loop_noise(S, lambda f: band(f, 250, 500, 6)); b = loop_noise(S, lambda f: band(f, 550, 850, 8))
        g = .6 + .4 * lfo_loop(S, 1, c * 2); h = np.clip(lfo_loop(S, 2, 1 + c), 0, 1)
        ch.append(a * g + b * h * .5)
    return stereo(*ch), -31

def build():
    return {k: fn() for k, fn in [('rain', rain), ('city', city), ('aircon', aircon), ('hum', hum), ('fridge', fridge), ('lift', liftbed), ('wind', wind)]}
