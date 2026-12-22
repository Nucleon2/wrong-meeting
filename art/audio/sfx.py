"""Small sounds. Each entry returns a list of variants (mono float arrays) plus a peak level in dBFS."""
import numpy as np
from lib import *

def thump(f, d, sec=0.18, a=0.003):
    x = t(sec); return np.sin(2 * np.pi * f * x * (1 - 0.25 * x / sec)) * env(sec, a, d)

def click(sec, lo, hi, d):
    return bp(noise(sec), lo, hi) * env(sec, 0.0007, d)

def step(surface):
    out = np.zeros(n(0.32))
    if surface == 'carpet':
        put(out, thump(uni(65, 85), 0.028), 0, 0.7)
        put(out, lp(noise(0.14), uni(900, 1400)) * env(0.14, 0.008, 0.03), 0, 0.55)
        put(out, bp(noise(0.12), 2500, 6000) * env(0.12, 0.02, 0.025), uni(0.02, 0.05), 0.05)
    elif surface == 'wood':
        put(out, click(0.05, 900, 5000, 0.006), 0, 0.55)
        put(out, ring([uni(150, 180), uni(330, 390), uni(690, 760)], [0.045, 0.028, 0.014], [1, .5, .25], 0.22), 0.001, 0.45)
        put(out, click(0.06, 1200, 4000, 0.009), uni(0.075, 0.1), 0.18)
    else:
        put(out, click(0.04, 1800, 9000, 0.004), 0, 0.9)
        put(out, ring([uni(1150, 1350), uni(2300, 2700)], [0.012, 0.007], [.6, .3], 0.08), 0, 0.5)
        put(out, thump(uni(95, 125), 0.022), 0, 0.5)
        put(out, click(0.05, 2000, 7000, 0.008), uni(0.07, 0.095), 0.3)
        out = reverb(out, 0.09, room_ir(0.9, seed=11)).mean(1)
    return fade(out, 0.001, 0.04)

def paper():
    sec = uni(0.55, 0.75); out = np.zeros(n(sec))
    swell = np.interp(t(sec), [0, .05, sec * .45, sec * .7, sec], [0, 1, .25, .8, 0])
    out += bp(noise(sec), 1800, 9000) * swell * np.abs(lp(noise(sec), 35) * 9) * 0.35
    for _ in range(70):
        put(out, click(0.012, uni(1500, 4000), uni(6000, 12000), uni(.0008, .003)), uni(0, sec * .9), uni(.05, .5))
    return fade(out, 0.004, 0.08)

def printer():
    sec = 3.6; out = np.zeros(n(sec)); x = t(sec)
    motor = np.sin(2 * np.pi * np.cumsum(np.interp(x, [0, .4, 3, sec], [40, 190, 190, 30])) / SR)
    motor = np.tanh(motor * 3) * np.interp(x, [0, .2, 3, sec], [0, 1, 1, 0])
    out += lp(motor, 900) * 0.12 + bp(noise(sec), 600, 3500) * np.interp(x, [0, .3, 3, sec], [0, .05, .05, 0])
    for k in range(17):
        at = 0.5 + k * 0.14
        w = t(0.1); sweep = np.sin(2 * np.pi * np.cumsum(np.linspace(uni(800, 900), uni(1150, 1300), len(w))) / SR)
        put(out, np.tanh(sweep * 2) * env(0.1, 0.008, 0.06), at, 0.07)
        put(out, click(0.03, 1500, 6000, 0.004), at + 0.105, 0.35)
    put(out, bp(noise(0.5), 1500, 7000) * np.hanning(n(0.5)), 2.95, 0.22)
    return fade(out, 0.01, 0.1)

def lift_ding():
    out = np.zeros(n(2.6))
    for at, f, g in [(0, 987.8, 1.0), (0.42, 783.99, 0.85)]:
        put(out, ring([f, f * 2.0, f * 2.76, f * 5.4], [0.85, 0.35, 0.28, 0.07], [1, .16, .2, .08], 2.1) * env(2.1, .003, 5), at, g)
        put(out, click(0.02, 2500, 8000, 0.002), at, 0.12)
    return reverb(out, 0.14, room_ir(1.1, seed=3)).mean(1)[:n(2.9)]

def lift_doors(opening):
    sec = 1.7; out = np.zeros(n(sec))
    slide = np.interp(t(sec), [0, .12, .4, 1.25, 1.45, sec], [0, .7, 1, .8, 0, 0])
    out += (lp(noise(sec), 700) * 0.35 + bp(noise(sec), 1400, 2600) * 0.05) * slide
    f = np.interp(t(sec), [0, .4, 1.2, sec], [70, 120, 105, 60] if opening else [60, 110, 122, 70])
    out += np.sin(2 * np.pi * np.cumsum(f) / SR) * slide * 0.09
    end = 1.36
    put(out, ring([92, 210, 640, 1480], [.09, .06, .03, .012], [1, .6, .25, .12], 0.3), end, 0.55 if not opening else 0.28)
    put(out, click(0.03, 800, 4000, 0.006), 0.02, 0.3)
    return fade(out, 0.005, 0.05)

def lift_ride():
    sec = 6.0; x = t(sec)
    shape = np.interp(x, [0, .9, 4.7, sec], [0, 1, 1, 0])
    f = 58 + 46 * shape
    ph = 2 * np.pi * np.cumsum(f) / SR
    out = (np.sin(ph) * .22 + np.sin(2 * ph) * .1 + np.sin(7.03 * ph) * .012) * shape
    out += lp(noise(sec), 260) * shape * 0.5 + bp(noise(sec), 500, 1400) * shape * 0.04
    for at in np.arange(0.9, 4.8, 0.83):
        put(out, ring([180, 520], [.04, .02], [1, .4], 0.12), float(at), 0.1)
    put(out, thump(52, .09, .4), 5.5, 0.5)
    return fade(out, 0.05, 0.2)

def door():
    out = np.zeros(n(1.2))
    put(out, click(0.04, 900, 6000, 0.005), 0, 0.6)
    put(out, ring([1900, 3100], [.02, .012], [.5, .3], 0.1), 0.004, 0.4)
    put(out, click(0.03, 900, 5000, 0.005), 0.09, 0.35)
    x = t(0.55); f = np.interp(x, [0, .2, .55], [240, 330, 280]) * (1 + lp(noise(.55), 30) * .5)
    creak = signal_saw(f) * np.hanning(len(x))
    put(out, bp(creak, 500, 1800), 0.2, 0.07)
    put(out, lp(noise(0.7), 500) * np.hanning(n(0.7)), 0.15, 0.18)
    return reverb(out, 0.1).mean(1)[:n(1.35)]

def signal_saw(f):
    return 2 * ((np.cumsum(f) / SR) % 1) - 1

def creak(sec, base):
    """stick-slip: irregular pulse train through woody resonances"""
    out = np.zeros(n(sec)); at = 0.02; k = 0
    while at < sec - 0.08:
        prog = at / sec
        put(out, ring([base * uni(.97, 1.03), base * 2.34, base * 3.9], [.012, .008, .004], [1, .6, .3], 0.05), at,
            np.sin(np.pi * prog) ** 0.6 * uni(.4, 1))
        at += 1 / (np.interp(prog, [0, .5, 1], [38, 95, 45]) * uni(.8, 1.2)); k += 1
    return out

def chair():
    out = np.zeros(n(1.0))
    put(out, creak(uni(.45, .7), uni(330, 520)), 0.02, 0.7)
    put(out, bp(noise(0.5), 300, 1600) * np.hanning(n(0.5)), uni(0, .3), 0.09)
    return fade(out, 0.004, 0.08)

def pour():
    sec = 2.3; out = np.zeros(n(sec)); x = t(sec)
    amp = np.interp(x, [0, .15, 1.8, 2.05, sec], [0, 1, .85, 0, 0])
    out += bp(noise(sec), 900, 5000) * amp * 0.12
    # bubbles rise in pitch as the glass fills
    for _ in range(420):
        at = uni(0.05, 1.95); base = 380 + 900 * (at / 2) ** 1.4
        f = base * uni(.8, 1.9); d = uni(.006, .018); w = t(d * 5)
        put(out, np.sin(2 * np.pi * f * w * (1 + w * 8)) * env(d * 5, .002, d), at, uni(.04, .17) * np.interp(at, [0, .15, 1.8, 1.95], [0, 1, 1, 0]))
    return fade(out, 0.01, 0.1)

def sip():
    out = np.zeros(n(1.3)); x = t(0.45)
    s = bp(noise(.45), 1100, 4200) * np.interp(x, [0, .1, .3, .45], [0, 1, .7, 0]) * (0.55 + 0.45 * np.abs(lp(noise(.45), 45) * 7))
    put(out, s, 0.05, 0.35)
    for at, f in [(0.68, 210), (0.73, 150)]:
        w = t(0.09); put(out, np.sin(2 * np.pi * f * w * (1 + w * 4)) * env(.09, .006, .022), at, 0.55)
    put(out, ring([2100, 3350, 5200], [.14, .08, .04], [1, .5, .2], 0.4), 0.98, 0.12)  # glass set down
    put(out, thump(130, .02), 0.98, 0.35)
    return fade(out, 0.004, 0.05)

def pen():
    sec = 1.5; out = np.zeros(n(sec)); at = 0.02
    while at < sec - 0.2:
        d = uni(.04, .14)
        s = bp(noise(d), uni(2200, 3200), uni(5500, 8500)) * np.hanning(n(d)) * (0.5 + 0.5 * np.abs(lp(noise(d), 90) * 5))
        put(out, s, at, uni(.25, .5)); put(out, click(.008, 1500, 6000, .001), at, .25)
        at += d + uni(.01, .09)
    return fade(out, 0.004, 0.05)

def projector():
    out = np.zeros(n(1.0))
    for at, g in [(0, 1), (0.075, .6), (0.31, .85)]:
        put(out, click(0.04, 700, 6000, 0.005), at, g * 0.7)
        put(out, ring([420, 1130, 2750], [.02, .012, .006], [1, .5, .3], 0.08), at, g * 0.4)
    put(out, bp(noise(0.3), 300, 2000) * np.hanning(n(0.3)), 0.03, 0.12)
    x = t(0.7); put(out, np.sin(2 * np.pi * 118 * x) * np.hanning(len(x)), 0.25, 0.05)
    return fade(out, 0.002, 0.08)

def voiced(sec, f0, formants, breath):
    """rough vocal tract: pulse train + noise through resonators"""
    x = t(sec); f = np.interp(x, np.linspace(0, sec, len(f0)), f0) * (1 + lp(noise(sec), 40) * 0.9)
    src = signal_saw(f) * (1 - breath) + noise(sec) * breath
    return sum(bp(src, fc - bw / 2, fc + bw / 2, 1) * g for fc, bw, g in formants)

def cough():
    out = np.zeros(n(0.9))
    for at, sec, g in [(0.02, .2, 1.0), (0.34, .26, .72)]:
        s = voiced(sec, [155, 120, 95], [(520, 220, 1), (1250, 300, .6), (2500, 500, .25)], 0.55) * env(sec, .012, .055, .03)
        put(out, s, at, g); put(out, click(.03, 500, 3000, .006), at, .3 * g)
    return fade(reverb(out, .08).mean(1)[:n(1.0)], .002, .1)

def stamp():
    out = np.zeros(n(0.7))
    put(out, thump(72, .05, .3), 0.02, 1.0)
    put(out, ring([190, 410, 930], [.05, .03, .012], [1, .5, .25], 0.25), 0.02, 0.6)
    put(out, click(0.05, 600, 4000, .008), 0.02, 0.5)
    put(out, bp(noise(.15), 1200, 5000) * np.hanning(n(.15)), 0.27, 0.07)
    put(out, click(0.02, 900, 5000, .003), 0.36, 0.2)
    return fade(out, .002, .1)

def keys():
    sec = 1.6; out = np.zeros(n(sec)); at = 0.01
    while at < sec - 0.1:
        put(out, click(.02, uni(1200, 2200), uni(4500, 8000), .0025), at, uni(.4, .9))
        put(out, ring([uni(180, 260), uni(900, 1500)], [.012, .006], [1, .4], .05), at, uni(.2, .4))
        put(out, click(.012, 2000, 7000, .0015), at + uni(.045, .07), uni(.1, .25))
        at += uni(.06, .19)
    return fade(out, .002, .05)

def thunder():
    sec = 5.5; x = t(sec)
    crack = bp(noise(sec), 300, 3000) * env(sec, .01, .12) * 0.35
    body = lp(noise(sec), 180, 3); body /= np.std(body)
    rum = lp(noise(sec), 6); rum = np.abs(rum) / (np.abs(rum).max() + 1e-9)
    body *= (0.3 + rum) * np.interp(x, [0, .15, .9, 1.4, 3, sec], [0, .8, .5, .75, .25, 0])
    return fade(np.tanh(body * 0.35 + crack), .005, .8)

def coffee():
    sec = 4.0; x = t(sec); out = np.zeros(n(sec))
    grind = np.interp(x, [0, .05, 1.1, 1.3, sec], [0, 1, 1, 0, 0])
    out += bp(noise(sec), 250, 3200) * grind * (0.6 + 0.4 * np.sin(2 * np.pi * 47 * x)) * 0.2
    pump = np.interp(x, [0, 1.5, 1.7, 3.4, 3.9, sec], [0, 0, 1, 1, 0, 0])
    out += lp(np.tanh(np.sin(2 * np.pi * 100 * x) * 4), 600) * pump * 0.07 + bp(noise(sec), 2500, 8000) * pump * 0.035
    for _ in range(160):
        at = uni(2.0, 3.6); w = t(.04)
        put(out, np.sin(2 * np.pi * uni(350, 900) * w * (1 + w * 9)) * env(.04, .002, .008), at, uni(.03, .1))
    return fade(out, .01, .1)

def murmur_crowd():
    """a low huddle of people saying nothing in particular"""
    sec = 2.2; out = np.zeros(n(sec))
    for v in range(5):
        base = uni(95, 210); at = uni(0, .35)
        while at < sec - .3:
            d = uni(.09, .2); vow = [(uni(350, 750), 160, 1), (uni(900, 1900), 240, .35)]
            put(out, voiced(d, [base * uni(.9, 1.15), base * uni(.85, 1.1)], vow, .12) * np.hanning(n(d)), at, uni(.3, 1))
            at += d + uni(.0, .14)
    return fade(reverb(lp(out, 1700), .35).mean(1)[:n(sec)], .15, .4)

def breath(inward):
    sec = 3.4 if inward else 4.2; x = t(sec)
    a = np.interp(x, [0, sec * (.6 if inward else .15), sec * .9, sec], [0, 1, .35 if inward else .12, 0])
    lo = bp(noise(sec), 350, 900); hi = bp(noise(sec), 1400, 3800)
    mix = np.interp(x, [0, sec], [.2, .8] if inward else [.6, .1])
    return fade((lo * (1 - mix) + hi * mix * .6) * a, .05, .2)

def power(up):
    sec = 2.2 if up else 2.6; x = t(sec)
    if up:
        f = np.interp(x, [0, .9, sec], [25, 100, 100]); a = np.interp(x, [0, .2, 1, 1.5, sec], [0, .4, 1, .3, 0])
    else:
        f = np.interp(x, [0, 1.4, sec], [100, 18, 14]); a = np.interp(x, [0, .02, .8, 1.8, sec], [0, 1, .5, 0, 0])
    ph = 2 * np.pi * np.cumsum(f) / SR
    out = (np.sin(ph) + .4 * np.sin(2 * ph) + .2 * np.sin(3 * ph)) * a * .25
    at = 0.0 if not up else 0.05
    put(out, ring([140, 380, 2100], [.06, .03, .008], [1, .5, .3], .3), at, .6)
    put(out, click(.04, 500, 6000, .006), at, .6)
    if up:
        for k in (0.95, 1.12, 1.2):  # tubes flickering on
            put(out, click(.03, 2000, 8000, .003), k, .25)
            put(out, ring([2400, 4100], [.05, .03], [.5, .3], .2), k, .15)
    return fade(out, .002, .15)

def ui(kind):
    out = np.zeros(n(0.22))
    if kind == 'tick':
        put(out, ring([1750, 3900], [.012, .006], [1, .3], .08), 0); put(out, click(.01, 2000, 7000, .001), 0, .4)
    else:
        a, b = (520, 780) if kind == 'open' else (780, 520)
        for at, f in [(0, a), (.055, b)]:
            put(out, ring([f, f * 3.1], [.035, .01], [1, .2], .15), at, .8)
        put(out, bp(noise(.12), 2000, 7000) * np.hanning(n(.12)), 0, .08)
    return fade(out, .001, .03)

def tock(kind):
    """the clock that replaces a countdown beep: wooden escapement"""
    out = np.zeros(n(0.4)); f = 1.0 if kind == 0 else 0.78
    put(out, click(.02, 1500, 7000, .0018), 0, .6)
    put(out, ring([880 * f, 1430 * f, 2600 * f], [.028, .016, .008], [1, .6, .25], .2), .001, .6)
    put(out, ring([240 * f], [.05], [1], .2), .001, .25)
    return fade(reverb(out, .12).mean(1)[:n(.55)], .0005, .1)

def heart():
    out = np.zeros(n(0.6))
    for at, f, g in [(0, 52, 1.0), (0.17, 66, 0.68)]:
        put(out, thump(f, .05, .25, .012), at, g)
        put(out, thump(f * 2.1, .028, .18, .006), at, g * .45)
        put(out, lp(noise(.08), 220) * env(.08, .008, .018), at, g * .5)
    return fade(out, .004, .08)

def build():
    v = lambda fn, k: [fn() for _ in range(k)]
    return {
        'step.carpet': (v(lambda: step('carpet'), 5), -9), 'step.wood': (v(lambda: step('wood'), 5), -8),
        'step.stone': (v(lambda: step('stone'), 5), -8), 'paper': (v(paper, 3), -8), 'printer': ([printer()], -7),
        'lift.ding': ([lift_ding()], -7), 'lift.open': ([lift_doors(True)], -8), 'lift.close': ([lift_doors(False)], -7),
        'lift.ride': ([lift_ride()], -8), 'door': ([door()], -6), 'chair': (v(chair, 4), -10), 'pour': ([pour()], -8),
        'sip': ([sip()], -8), 'pen': (v(pen, 2), -13), 'projector': (v(projector, 2), -7), 'cough': (v(cough, 3), -9),
        'stamp': ([stamp()], -4), 'keys': (v(keys, 3), -12), 'thunder': (v(thunder, 2), -3), 'coffee': ([coffee()], -9),
        'murmur': (v(murmur_crowd, 2), -13), 'ui.tick': ([ui('tick')], -16), 'ui.open': ([ui('open')], -13),
        'ui.close': ([ui('close')], -14), 'breath.in': ([breath(True)], -13), 'breath.out': ([breath(False)], -13),
        'power.down': ([power(False)], -5), 'power.up': ([power(True)], -7),
        'clock': ([tock(0), tock(1)], -8), 'heart': ([heart()], -4),
    }
