"""Shared DSP for the Wrong Meeting sound build. Everything is synthesised here; no samples."""
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
RNG = np.random.default_rng(1962)

def n(sec): return int(round(sec * SR))
def t(sec): return np.arange(n(sec)) / SR
def noise(sec): return RNG.standard_normal(n(sec))
def uni(a, b): return float(RNG.uniform(a, b))

def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, min(hi, SR * .49)], 'bandpass', fs=SR, output='sos'), x, axis=0)
def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'lowpass', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'highpass', fs=SR, output='sos'), x, axis=0)
def peak(x, f, q, db):
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)

def env(sec, attack, decay, hold=0.0):
    """attack ramp, optional hold, exponential decay with time constant `decay`."""
    x = t(sec)
    e = np.exp(-np.maximum(0, x - attack - hold) / decay)
    return e * np.clip(x / max(attack, 1e-4), 0, 1)

def fade(x, a=0.002, r=0.01):
    x = x.copy(); na, nr = max(1, n(a)), max(1, n(r))
    ra = np.linspace(0, 1, na); rr = np.linspace(1, 0, nr)
    if x.ndim == 2: ra = ra[:, None]; rr = rr[:, None]
    x[:na] *= ra; x[-nr:] *= rr
    return x

def ring(freqs, decays, amps, sec):
    """modal synthesis: sum of damped sines"""
    x = t(sec); out = np.zeros_like(x)
    for f, d, a in zip(freqs, decays, amps):
        out += a * np.sin(2 * np.pi * f * x + uni(0, 6.28)) * np.exp(-x / d)
    return out

def put(buf, x, at, gain=1.0, pan=0.0, wrap=False):
    """mix mono x into buf at time `at` (s). wrap=True folds the tail back to the start (seamless loops)."""
    i = n(at); L = len(buf)
    if buf.ndim == 2:
        g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
        x = x[:, None] * g[None, :]
    x = x * gain
    if wrap:
        np.add.at(buf, (np.arange(len(x)) + i) % L, x)
    else:
        if i < 0: x = x[-i:]; i = 0
        m = min(len(x), L - i)
        if m > 0: buf[i:i + m] += x[:m]

def room_ir(rt=0.7, pre=0.012, bright=5200, seed=5):
    """stereo small-room impulse response: early reflections + diffuse tail"""
    r = np.random.default_rng(seed)
    L = n(rt * 1.1); x = np.arange(L) / SR
    ir = r.standard_normal((L, 2)) * np.exp(-x * 6.9 / rt)[:, None]
    ir = lp(hp(ir, 180), bright, 1)
    ir[:n(pre)] = 0
    for _ in range(9):
        i = n(uni(0.004, 0.038)); ir[i, int(r.integers(2))] += uni(-7, 7)
    return ir / np.sqrt((ir ** 2).sum(axis=0).mean())

def reverb(x, wet=0.2, ir=None, wrap=False):
    ir = room_ir() if ir is None else ir
    if x.ndim == 1: x = np.stack([x, x], 1)
    if wrap:  # circular convolution keeps a loop seamless
        L = len(x); h = np.zeros((L, 2)); m = min(L, len(ir)); h[:m] = ir[:m]
        y = np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(h, axis=0), L, axis=0)
        return x + wet * y
    y = np.stack([signal.fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)
    out = wet * y
    out[:len(x)] += x
    return out

def loop_noise(sec, shape):
    """periodic noise with an arbitrary magnitude spectrum shape(f) -> gain"""
    L = n(sec); f = np.fft.rfftfreq(L, 1 / SR)
    X = (RNG.standard_normal(len(f)) + 1j * RNG.standard_normal(len(f))) * shape(np.maximum(f, 1))
    X[0] = 0
    y = np.fft.irfft(X, L)
    return y / (np.std(y) + 1e-12)

def band(f, lo, hi, slope=4):
    return 1 / np.sqrt(1 + (lo / f) ** slope) / np.sqrt(1 + (f / hi) ** slope)

def lfo_loop(sec, cycles, phase=0.0):
    """sine with a whole number of cycles over the loop"""
    return np.sin(2 * np.pi * cycles * np.arange(n(sec)) / n(sec) + phase)

def norm_peak(x, db):
    return x * (10 ** (db / 20) / (np.abs(x).max() + 1e-12))
def norm_rms(x, db, ceil=-3.0):
    y = x * (10 ** (db / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-12))
    c = 10 ** (ceil / 20)
    if np.abs(y).max() > c:  # soft limit the few spikes rather than turning the whole thing down
        k = c * 0.7
        over = np.abs(y) > k
        y[over] = np.sign(y[over]) * (k + (c - k) * np.tanh((np.abs(y[over]) - k) / (c - k)))
    return y

def write(path, x):
    wavfile.write(path, SR, np.clip(x, -1, 1).astype(np.float32))
