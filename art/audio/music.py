"""The score: upright bass, brushed kit, vibraphone, felt piano. Sparse, dry, slightly comic corporate-noir."""
import numpy as np
from lib import *

NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'F#': 6, 'G': 7, 'Ab': 8, 'G#': 8, 'A': 9, 'Bb': 10, 'B': 11, 'C#': 1}
def hz(note):
    name, octave = note[:-1], int(note[-1])
    return 440 * 2 ** ((NAMES[name] + 12 * (octave + 1) - 69) / 12)

def bass(note, dur, vel=1.0, slide=0.0):
    """plucked upright bass: stretched partials with their own decays, finger noise, wooden body"""
    f = hz(note); sec = dur + 0.12; x = t(sec)
    bend = 1 + 0.012 * np.exp(-x / 0.035) - slide * np.clip((x - dur * .35) / (dur * .65), 0, 1)
    ph = 2 * np.pi * np.cumsum(f * bend) / SR
    out = np.zeros_like(x)
    pluck = 0.19 * uni(.85, 1.15)  # where the finger is along the string
    for k in range(1, 22):
        fk = k * np.sqrt(1 + 0.00012 * k * k)
        if f * fk > 5000: break
        a = abs(np.sin(np.pi * k * pluck)) / k ** 1.25 * (vel ** (k * .08))
        d = 1.15 / (1 + 0.42 * (k - 1)) * (98 / max(f, 60)) ** 0.35
        out += a * np.sin(fk * ph + uni(0, .5)) * np.exp(-x / d)
    out *= env(sec, .006, 9)
    out += lp(noise(sec), 1100) * env(sec, .001, .012) * .22 * vel
    out = peak(peak(peak(out, 105, 2.0, 5), 230, 2.5, 3.5), 750, 1.5, -4)
    out = lp(out, 2400)
    out *= np.clip((sec - x) / 0.11, 0, 1)  # finger damps the string
    return out * vel * 0.55

def bowed(note, dur, vel=1.0, trem=0.0):
    """bowed bass: two slightly detuned strings, bow hair noise, a bow stroke that swells and lets go, tone that opens with pressure"""
    f = hz(note); sec = dur + .3; x = t(sec)
    vib = 1 + .007 * np.sin(2 * np.pi * uni(4.6, 5.4) * x + uni(0, 6)) * np.clip((x - .35) / .9, 0, 1) + lp(noise(sec), 7) * .05
    out = np.zeros_like(x)
    for det, amp in [(1.0, 1.0), (1.0031, .45)]:
        ph = 2 * np.pi * np.cumsum(f * det * vib) / SR
        out += amp * sum(np.sin(k * ph + uni(0, 6)) / k ** 1.15 for k in range(1, 22) if k * f < 3800)
    out = peak(peak(out, 250, 2, 5), 520, 3, 4)
    stroke = np.interp(x, [0, dur * .12, dur * .45, dur * .82, dur, sec], [0, .55, 1, .5, .12, 0])
    press = np.clip(stroke, 0, 1)
    out = lp(out, 380) * (1 - press) + lp(out, 1500) * press
    out += bp(noise(sec), 500, 2600) * .16 * (.6 + .4 * np.sin(2 * np.pi * f * x))  # hair on string
    a = stroke * (1 + lp(noise(sec), 5) * 1.6)
    if trem: a = a * (1 - trem * (.5 + .5 * np.sin(2 * np.pi * 9.3 * x + lp(noise(sec), 3) * 6)))
    return out * a * vel * 0.19

def vibes(note, dur, vel=1.0, motor=0.18, mute=True):
    """vibraphone bar: 1 : 4 : 10 modes, soft mallet, pedal damping"""
    f = hz(note); sec = dur + (0.35 if mute else 1.6); x = t(sec)
    d = 2.2 * (262 / f) ** 0.45
    out = np.sin(2 * np.pi * f * x) * np.exp(-x / d)
    out += .55 * np.sin(2 * np.pi * f * 1.0017 * x + 1.1) * np.exp(-x / (d * .8))
    out += .2 * vel * np.sin(2 * np.pi * f * 3.98 * x) * np.exp(-x / (d * .16))
    if f * 10.1 < 16000: out += .045 * vel * np.sin(2 * np.pi * f * 10.1 * x) * np.exp(-x / .045)
    out *= 1 - motor * (.5 + .5 * np.sin(2 * np.pi * 4.6 * x + uni(0, 6)))
    out += bp(noise(sec), min(f * 2, 3000), min(f * 7, 9000)) * env(sec, .001, .006) * .1 * vel
    out *= env(sec, .004, 30)
    if mute: out *= np.clip(1 - (x - dur) / 0.3, 0, 1) ** 2
    return out * vel * 0.24

def felt(note, dur, vel=1.0):
    """felt piano: detuned string pairs, dull hammer"""
    f = hz(note); sec = dur + .4; x = t(sec); out = np.zeros_like(x)
    for k in range(1, 12):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 6000: break
        d = 2.0 * (220 / f) ** .4 / (1 + .5 * (k - 1))
        a = 1 / k ** 1.7
        out += a * (np.sin(2 * np.pi * fk * x + uni(0, 6)) + np.sin(2 * np.pi * fk * 1.0012 * x + uni(0, 6))) * np.exp(-x / d)
    out += lp(noise(sec), 600) * env(sec, .002, .02) * .5
    out = lp(out, 1800) * env(sec, .009, 30) * np.clip(1 - (x - dur) / 0.35, 0, 1)
    return out * vel * 0.14

# ---- brushes
def tap(vel=1.0):
    sec = .2
    x = bp(noise(sec), 700, 6500) * env(sec, .006, .04) + bp(noise(sec), 180, 420) * env(sec, .003, .03) * 1.4
    return x * vel * .09
def swish(sec, vel=1.0):
    x = t(sec); a = np.sin(np.pi * np.clip(x / sec, 0, 1)) ** 1.6
    grain = .75 + .25 * np.abs(lp(noise(sec), 120) * 6)
    return bp(noise(sec), 900 * uni(.9, 1.1), 3800) * a * grain * vel * .03
def hat(vel=1.0):
    return hp(noise(.07), 7000) * env(.07, .001, .012) * vel * .045
def kick(vel=1.0):
    x = t(.25); return np.sin(2 * np.pi * 58 * x) * env(.25, .006, .06) * vel * .22
def ride(vel=1.0, sec=1.2):
    x = ring([523, 781, 1157, 1693, 2417, 3391, 4733], [.5, .7, .6, .5, .4, .3, .2], [.1, .2, .3, .4, .4, .35, .3], sec)
    return (hp(x, 900) * .25 + hp(noise(sec), 6000) * env(sec, .001, .18) * .5) * vel * .045 * env(sec, .002, 4)

class Song:
    def __init__(self, bpm, bars, loop=True, swing=0.64, tail=2.5):
        self.beat = 60 / bpm; self.bars = bars; self.loop = loop; self.swing = swing
        self.length = bars * 4 * self.beat
        self.buf = np.zeros((n(self.length + (0 if loop else tail)), 2))
    def at(self, bar, beat):
        """beat is 0..4; an x.5 is a swung off-beat"""
        whole = int(beat); frac = beat - whole
        if abs(frac - .5) < 1e-6: frac = self.swing
        return (bar * 4 + whole + frac) * self.beat
    def add(self, x, bar, beat, gain=1.0, pan=0.0, jit=0.008):
        at = self.at(bar, beat) + uni(-jit, jit)
        if self.loop: at %= self.length
        else: at = max(0, at)
        put(self.buf, x, at, gain * uni(.92, 1.06), pan, wrap=self.loop)
    def b(self, note, bar, beat, beats=1.0, vel=.85, **kw):
        self.add(bass(note, beats * self.beat * .95, vel, **kw), bar, beat, 1.0, -0.12)
    def v(self, note, bar, beat, beats=1.0, vel=.7, **kw):
        self.add(vibes(note, beats * self.beat, vel, **kw), bar, beat, 1.0, 0.28)
    def p(self, notes, bar, beat, beats=1.0, vel=.6, roll=.012):
        for i, note in enumerate(notes):
            at = (self.at(bar, beat) + i * roll) % self.length
            put(self.buf, felt(note, beats * self.beat, vel * uni(.85, 1.1)), at, 1.0, -.3 + i * .08, wrap=self.loop)
    def brush_bar(self, bar, vel=1.0, taps=True, hats=True):
        for beat in range(4):
            self.add(swish(self.beat * 1.05, vel * (1.15 if beat % 2 else .85)), bar, beat, 1, 0.1 if beat % 2 else -0.1)
        if taps:
            self.add(tap(vel), bar, 1, 1, .15); self.add(tap(vel * .9), bar, 3, 1, .15)
            self.add(tap(vel * .4), bar, 3.5, 1, .15)
        if hats:
            self.add(hat(vel), bar, 1, 1, .4); self.add(hat(vel), bar, 3, 1, .4)
    def render(self, wet=0.14):
        dry = self.buf
        dry = hp(np.concatenate([dry, dry]), 32)[len(dry):] if self.loop else hp(dry, 32)  # circular: keeps the seam clean
        y = reverb(dry, wet, room_ir(0.9, seed=21), wrap=self.loop)
        return y

def walk(s, line, vel=.8, start=0):
    for i, bar in enumerate(line):
        for beat, note in enumerate(bar.split()):
            if note != '-':
                s.b(note, i + start, beat, 1.0, vel * (1.08 if beat == 0 else .9) * uni(.93, 1.05))

def title():
    s = Song(100, 12)
    walk(s, ['D2 F2 A2 C#2', 'D2 A1 B1 F2', 'G2 Bb1 D2 G#1', 'A1 C#2 E2 Eb2', 'D2 F2 A2 B1', 'Bb1 D2 F2 F#2',
             'E2 G2 Bb1 B1', 'A1 E2 G2 C#2', 'D2 A2 F2 B1', 'Bb1 F2 D2 Bb1', 'A1 C#2 E2 A1', 'D2 - A1 C#2'])
    for bar in range(12):
        s.brush_bar(bar, 1.0, taps=bar != 11, hats=bar >= 4)
        if bar % 2 == 0: s.add(ride(.5), bar, 0, 1, .45)
    # the theme: a polite little question with one wrong note in it
    for note, bar, beat, beats, vel in [
        ('A4', 0, 1, .5, .7), ('D5', 0, 1.5, .5, .75), ('F5', 0, 2, 1, .8), ('E5', 0, 3, .5, .6), ('Eb5', 0, 3.5, 1.5, .72),
        ('D5', 1, 2.5, 1.2, .6),
        ('Bb4', 2, 1, .5, .65), ('D5', 2, 1.5, .5, .7), ('G5', 2, 2, 1, .8), ('F5', 2, 3, .5, .6), ('D5', 2, 3.5, .5, .6),
        ('C#5', 3, 0, 1.5, .75), ('Bb4', 3, 2.5, .5, .55),
        ('A4', 4, 1, .5, .7), ('D5', 4, 1.5, .5, .75), ('F5', 4, 2, 1, .8), ('G5', 4, 3, .5, .65), ('Ab5', 4, 3.5, .5, .8),
        ('A5', 5, 0, 2, .72), ('F5', 5, 2.5, .5, .5), ('D5', 5, 3, 1, .55),
        ('E5', 6, 0, .5, .65), ('G5', 6, .5, .5, .65), ('Bb5', 6, 1, 1.5, .75), ('A5', 6, 3, 1, .55),
        ('G5', 7, 0, .5, .65), ('E5', 7, .5, .5, .6), ('C#5', 7, 1, 2, .7),
        ('F5', 8, 2, .5, .55), ('E5', 8, 2.5, .5, .55), ('D5', 8, 3, 1, .65),
        ('D5', 9, 1, .5, .6), ('F5', 9, 1.5, .5, .65), ('Ab5', 9, 2, 1.5, .75),
        ('G5', 10, 0, 1, .6), ('E5', 10, 1.5, 1, .6), ('C#5', 10, 3, 1, .65),
        ('D5', 11, 0, 3, .75)]:
        s.v(note, bar, beat, beats, vel)
    for bar, beat, chord in [(1, 1.5, ['F3', 'B3', 'E4']), (3, 1.5, ['G3', 'C#4', 'Bb4']), (5, 1.5, ['A3', 'D4', 'F4']),
                             (7, 3, ['G3', 'C#4', 'F4']), (9, 0, ['Ab3', 'D4', 'F4']), (11, 1, ['F3', 'B3', 'E4'])]:
        s.p(chord, bar, beat, .6, .55)
    return s.render(), -19

def explore():
    s = Song(84, 16)
    roots = [('D2', 'A1'), ('D2', 'F2'), ('G2', 'D2'), ('G2', 'G#1'), ('A1', 'E2'), ('Bb1', 'F2'), ('E2', 'Bb1'), ('A1', 'C#2')] * 2
    for i, (a, b) in enumerate(roots):
        s.b(a, i, 0, 1.6, .75); s.b(b, i, 2, 1.3, .62)
        if i % 4 == 3: s.b('C#2', i, 3.5, .5, .45)
        s.brush_bar(i, .72, taps=i % 2 == 1, hats=i >= 8)
    for note, bar, beat, beats, vel in [
        ('F5', 1, 1.5, .5, .45), ('A5', 1, 2, 1.5, .5), ('D5', 3, 2.5, .5, .4), ('Eb5', 3, 3, .5, .45), ('D5', 3, 3.5, 1, .35),
        ('C#5', 4, 2, 2, .42), ('A4', 6, 1, .5, .45), ('Bb4', 6, 1.5, .5, .45), ('D5', 6, 2, 1, .5),
        ('D5', 9, 1, .5, .45), ('F5', 9, 1.5, 1, .5), ('E5', 9, 3, .5, .35), ('Bb4', 11, 2, 1.5, .4),
        ('E5', 13, 0, .5, .45), ('D5', 13, .5, .5, .4), ('Bb4', 13, 1, 2, .45), ('A4', 15, 2, .5, .4), ('C#5', 15, 2.5, 1.5, .45)]:
        s.v(note, bar, beat, beats, vel)
    for bar, chord in [(0, ['F3', 'B3', 'E4']), (2, ['F3', 'Bb3', 'D4']), (5, ['D3', 'A3', 'C4']), (8, ['F3', 'A3', 'E4']),
                       (10, ['F3', 'Bb3', 'A4']), (12, ['G3', 'C#4', 'F4']), (14, ['G3', 'Bb3', 'D4'])]:
        s.p(chord, bar, 1.5, .5, .38)
    return s.render(.17), -22

def meeting():
    """four stems of identical length; the game brings them in as suspicion rises"""
    base = Song(84, 8)
    for i in range(8):
        base.b('D2', i, 0, 1.4, .6)
        if i % 2: base.b('D2', i, 1.5, .5, .38); base.b('C#2' if i % 4 == 1 else 'Eb2', i, 3, 1, .45)
    for note, bar, beat in [('A4', 1, 2), ('F4', 3, 2.5), ('G#4', 5, 2), ('A4', 7, 1)]:
        base.v(note, bar, beat, 2, .35)
    pulse = Song(84, 8)
    for i in range(8):
        pulse.brush_bar(i, .9, taps=False, hats=True)
        for k in range(8):
            pulse.add(tap(.22 if k % 2 == 0 else .12), i, k * .5, 1, .2)
        pulse.add(kick(.55), i, 0, 1); pulse.add(kick(.4), i, 2.5, 1)
    nag = Song(84, 8, swing=.5)
    for i in range(8):
        cell = ['D5', 'G#4', 'D5', 'A4'] if i % 4 < 2 else ['Eb5', 'A4', 'Eb5', 'Bb4']
        for k in range(8):
            nag.v(cell[k % 4], i, k * .5, .3, .34 + .12 * (k % 4 == 0), motor=0)
        if i >= 4: nag.b('A1', i, 2, .5, .4); nag.b('Bb1', i, 2.5, .5, .4)
    dread = Song(84, 8)
    for i in range(0, 8, 2):
        dread.add(bowed('D2' if i % 4 == 0 else 'Eb2', dread.beat * 7.3, .9), i, 0, 1, -.2)
        dread.add(bowed('Ab4' if i % 4 == 0 else 'A4', dread.beat * 7, .2, trem=.8), i, 1, 1, .35)
        for k in range(3): dread.add(kick(.8 - k * .2), i + 1, 2 + k * .66, 1)
    return {'meeting0': (base.render(.12), -24), 'meeting1': (pulse.render(.1), -28),
            'meeting2': (nag.render(.16), -28), 'meeting3': (dread.render(.2), -26)}

def caught():
    s = Song(66, 4, swing=.6)
    for i, note in enumerate(['D2', 'C#2', 'C2', 'B1']):
        s.add(bowed(note, s.beat * 3.3, .75), i, 0, 1, -.15)
        s.b(note, i, 0, 2, .6)
        s.add(swish(s.beat * 2, .8), i, 2, 1)
    for note, bar, beat in [('F5', 0, 1), ('E5', 0, 2), ('Eb5', 1, 2), ('D5', 2, 1), ('Ab4', 3, 1.5)]:
        s.v(note, bar, beat, 2, .4, motor=.4, mute=False)
    return s.render(.22), -22

def promoted():
    s = Song(112, 8)
    walk(s, ['D2 F#2 A2 B2', 'G2 B1 D2 G#2', 'A2 G2 E2 C#2', 'D2 A1 B1 C#2'] * 2, .8)
    for i in range(8):
        s.brush_bar(i, 1.05); s.add(ride(.7), i, 0, 1, .4); s.add(ride(.4), i, 2, 1, .4)
        s.add(kick(.5), i, 0)
    for note, bar, beat, beats, vel in [
        ('A4', 0, 1, .5, .7), ('D5', 0, 1.5, .5, .75), ('F#5', 0, 2, 1, .82), ('A5', 0, 3.5, 1, .8),
        ('B5', 1, 1.5, .5, .65), ('A5', 1, 2, .5, .6), ('G5', 1, 2.5, 1, .65), ('E5', 2, 1, .5, .6), ('G5', 2, 1.5, .5, .65),
        ('C#5', 2, 2.5, 1, .6), ('D5', 3, 0, 1.5, .75),
        ('F#5', 4, 1, .5, .65), ('A5', 4, 1.5, .5, .7), ('D6', 4, 2, 1.5, .75), ('B5', 5, 1, 1, .6), ('D5', 5, 3, .5, .55),
        ('E5', 6, 0, .5, .6), ('F#5', 6, .5, .5, .6), ('G5', 6, 1, .5, .65), ('A5', 6, 1.5, 1.5, .7), ('F#5', 7, 0, 1, .7), ('D5', 7, 1.5, 2, .7)]:
        s.v(note, bar, beat, beats, vel)
    for i, ch in enumerate([['F#3', 'B3', 'E4'], ['F3', 'B3', 'D4'], ['G3', 'C#4', 'F#4'], ['F#3', 'A3', 'E4']] * 2):
        s.p(ch, i, 1.5, .4, .55); s.p(ch, i, 3.5, .3, .4)
    return s.render(.16), -19

def ending():
    """floor 40: the same question, this time in a major key and in no hurry"""
    s = Song(72, 12, swing=.6)
    bars = [('D2', 'A2', ['F#3', 'A3', 'C#4', 'E4']), ('B1', 'F#2', ['F#3', 'A3', 'D4']), ('G1', 'D2', ['F#3', 'B3', 'D4']),
            ('A1', 'E2', ['G3', 'B3', 'D4']), ('D2', 'A1', ['F#3', 'A3', 'E4']), ('F#2', 'C#2', ['A3', 'C#4', 'E4']),
            ('G2', 'B1', ['F#3', 'B3', 'D4']), ('G2', 'A1', ['F3', 'Bb3', 'D4']), ('F#2', 'A2', ['A3', 'D4', 'F#4']),
            ('B1', 'D2', ['A3', 'D4', 'F#4']), ('E2', 'A1', ['G3', 'B3', 'D4', 'F#4']), ('D2', 'A1', ['F#3', 'A3', 'E4'])]
    for i, (a, b, ch) in enumerate(bars):
        s.b(a, i, 0, 2, .7); s.b(b, i, 2, 1.7, .55)
        s.p(ch, i, 0, 3.6, .62, roll=.03)
        s.brush_bar(i, .6, taps=i >= 4, hats=False)
    for note, bar, beat, beats, vel in [
        ('A4', 0, 1, .5, .55), ('D5', 0, 1.5, .5, .6), ('F#5', 0, 2, 1, .68), ('E5', 0, 3, 1, .5), ('D5', 1, 1, 2.5, .55),
        ('B4', 2, 1, .5, .5), ('D5', 2, 1.5, .5, .55), ('G5', 2, 2, 1, .65), ('F#5', 2, 3, 1, .5), ('E5', 3, 0, 3, .55),
        ('A4', 4, 1, .5, .55), ('D5', 4, 1.5, .5, .6), ('F#5', 4, 2, 1, .68), ('A5', 4, 3, 1, .65), ('C#6', 5, 0, 2, .55), ('A5', 5, 2, 2, .5),
        ('B5', 6, 0, 2, .6), ('A5', 6, 2, 1, .5), ('G5', 6, 3, 1, .5), ('F5', 7, 0, 3, .55),
        ('F#5', 8, 1, 1, .6), ('D5', 8, 2, 2, .55), ('F#5', 9, 0, 1, .5), ('A5', 9, 1, 2.5, .6),
        ('G5', 10, 0, 1, .55), ('F#5', 10, 1, 1, .5), ('E5', 10, 2, 2, .55), ('D5', 11, 0, 3.5, .62)]:
        s.v(note, bar, beat, beats, vel, motor=.3, mute=False)
    return s.render(.24), -20

def sting(fn, sec, level=-18):
    s = Song(100, 1, loop=False, tail=0); s.buf = np.zeros((n(sec), 2))
    fn(s.buf)
    s.buf = fade(s.buf, .001, .45)
    return fade(reverb(hp(s.buf, 32), .22, room_ir(1.1, seed=9))[:n(sec + .6)], .002, .5), level

def _p(buf, x, at, g=1.0, pan=0.0): put(buf, x, at, g, pan)

def stings():
    def smooth(b):
        for i, (note, at) in enumerate([('F#5', 0), ('A5', .11), ('C#6', .22), ('E6', .34)]):
            _p(b, vibes(note, 1.0, .5, mute=False), at, 1, .2)
        _p(b, bass('D2', .9, .8), .02); _p(b, swish(.5, 2), 0)
    def shaky(b):
        _p(b, bass('F2', 1.1, .85, slide=.07), 0)
        _p(b, vibes('B4', .5, .6, motor=.6), .12, 1, .25); _p(b, vibes('Bb4', 1.0, .55, motor=.7), .48, 1, .25)
        _p(b, tap(.8), .48)
    def contradiction(b):
        for i, note in enumerate(['D5', 'Eb5', 'Ab5', 'A5']):
            _p(b, vibes(note, 1.3, .75, motor=.5, mute=False), i * .012, 1, .1 * i)
        _p(b, bass('D2', .3, 1.0), 0); _p(b, bass('Ab1', 1.6, .9), .3)
        _p(b, ride(1.6, 2.0), 0); _p(b, kick(1.3), 0); _p(b, bowed('Eb2', 1.8, .8, trem=.6), .1)
    def caughtS(b):
        for note, at, dur in [('D2', 0, .42), ('C#2', .46, .42), ('C2', .92, .42)]:
            _p(b, bass(note, dur, .9), at); _p(b, vibes({'D2': 'F4', 'C#2': 'E4', 'C2': 'Eb4'}[note], dur, .45), at, 1, .2)
        _p(b, bass('B1', 1.6, 1.0, slide=.11), 1.38); _p(b, bowed('B1', 1.6, .9, trem=.4), 1.38)
        _p(b, kick(1.2), 1.38); _p(b, swish(1.4, 1.6), 1.4)
    def promo(b):
        run = ['D5', 'F#5', 'A5', 'B5', 'D6']
        for i, note in enumerate(run): _p(b, vibes(note, .2 if i < 4 else 1.4, .55 + .06 * i, mute=i < 4), i * .1, 1, -.2 + .1 * i)
        _p(b, bass('A1', .35, .8), 0); _p(b, bass('D2', 1.3, 1.0), .4)
        _p(b, ride(1.5, 2.0), .4); _p(b, kick(.9), .4); _p(b, tap(1.4), .4)
        for note in ['F#3', 'B3', 'E4']: _p(b, felt(note, 1.2, .9), .4)
    def clue(b):
        _p(b, vibes('A5', .5, .5, mute=False), 0, 1, .2); _p(b, vibes('E6', .9, .45, mute=False), .14, 1, .3)
        _p(b, swish(.35, 1.4), 0)
    return {'sting.smooth': sting(smooth, 1.8), 'sting.shaky': sting(shaky, 1.8), 'sting.contradiction': sting(contradiction, 2.6, -16),
            'sting.caught': sting(caughtS, 3.3, -17), 'sting.promoted': sting(promo, 2.4, -17), 'sting.clue': sting(clue, 1.4, -23)}

def loops():
    out = {'title': title(), 'explore': explore(), **meeting(), 'caught': caught(), 'promoted': promoted(), 'ending': ending()}
    return out
