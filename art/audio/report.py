"""Loudness table and spectrogram sheets from the rendered WAVs (art/audio/out -> shots/audio)."""
import pathlib, subprocess, re, numpy as np
from scipy import signal
from scipy.io import wavfile
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / 'art/audio/out'; SHOTS = ROOT / 'shots/audio'
SHOTS.mkdir(parents=True, exist_ok=True)
files = sorted(OUT.glob('*.wav'))
print(f"{'file':28}{'sec':>6}{'LUFS':>8}{'peak':>7}{'seam':>7}")
for f in files:
    if re.search(r'\.[1-9]\.wav$', f.name): continue
    sr, x = wavfile.read(f); pk = 20 * np.log10(np.abs(x).max() + 1e-9)
    log = subprocess.run(['ffmpeg', '-nostats', '-i', str(f), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lufs = re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1]
    seam = ''
    if f.name.startswith(('bed.', 'mus.')):  # step across the loop point vs typical sample step
        k = int(.25 * sr); body = x[k:-k]
        seam = f"{np.abs(body[0] - body[-1]).max() / (np.percentile(np.abs(np.diff(body, axis=0)), 99.9) + 1e-9):.2f}"
    print(f"{f.stem:28}{len(x)/sr:6.1f}{lufs:>8}{pk:7.1f}{seam:>7}")
def sheet(name, sel, cols):
    rows = int(np.ceil(len(sel) / cols))
    fig, ax = plt.subplots(rows, cols, figsize=(16, 2.1 * rows), squeeze=False)
    for a in ax.flat: a.axis('off')
    for a, f in zip(ax.flat, sel):
        sr, x = wavfile.read(f); x = x.mean(1) if x.ndim == 2 else x
        fr, tt, S = signal.spectrogram(x, sr, nperseg=2048, noverlap=1536)
        a.axis('on'); a.pcolormesh(tt, fr, 10 * np.log10(S + 1e-12), vmin=-120, vmax=-40, shading='auto', cmap='magma')
        a.set_yscale('symlog', linthresh=500); a.set_ylim(30, 12000); a.set_title(f.stem, fontsize=9); a.tick_params(labelsize=7)
    plt.tight_layout(); plt.savefig(SHOTS / f'{name}.png', dpi=100); plt.close()
sheet('spec-music', [f for f in files if f.name.startswith('mus.')], 2)
sheet('spec-beds-stings', [f for f in files if f.name.startswith(('bed.', 'sting.'))], 3)
sheet('spec-sfx', [f for f in files if not f.name.startswith(('bed.', 'mus.', 'sting.')) and not re.search(r'\.[1-9]\.wav$', f.name)], 4)
