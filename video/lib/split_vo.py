"""Finds where each narration line starts and ends in a take, checks the words, and cuts one wav per line.
python split_vo.py take1.mp3 [out_dir]"""
import sys, re, json, subprocess, difflib
from faster_whisper import WhisperModel
take, out = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
lines = [l.strip() for l in open('video/script/narration.txt') if l.strip()]
norm = lambda s: re.findall(r"[a-z0-9']+", s.lower().replace('a.i.', 'ai').replace('’', "'"))
m = WhisperModel('large-v3', device='cuda', compute_type='int8_float16')
segs, _ = m.transcribe(take, language='en', word_timestamps=True, beam_size=5, condition_on_previous_text=False)
words = [(w.word.strip(), w.start, w.end, w.probability) for s in segs for w in s.words]
heard, idx = [], []
for i, w in enumerate(words):
    for t in norm(w[0]): heard.append(t); idx.append(i)
want, owner = [], []
for n, l in enumerate(lines):
    for t in norm(l): want.append(t); owner.append(n)
sm = difflib.SequenceMatcher(None, want, heard, autojunk=False)
for tag, a, b, c, d in sm.get_opcodes():
    if tag != 'equal': print('  DIFF', tag, want[a:b], '->', heard[c:d])
hit = {}
for a, b, n in sm.get_matching_blocks():
    for k in range(n): hit[a + k] = idx[b + k]
spans = []
for n in range(len(lines)):
    ks = [hit[i] for i in range(len(want)) if owner[i] == n and i in hit]
    spans.append([words[min(ks)][1], words[max(ks)][2]])
total = 0
for n, (a, b) in enumerate(spans):
    total += b - a
    low = [w[0] for w in words if a <= w[1] <= b and w[3] < .5]
    print(f'{n+1:2d} {a:6.2f} {b:6.2f} {b-a:5.2f}s', 'unsure: ' + ' '.join(low) if low else '', '|', lines[n][:50])
print('speech', round(total, 1))
if out:
    import numpy as np
    sr = 48000
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', take, '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True).stdout, np.float32)
    hop = sr // 100
    db = 20 * np.log10(np.sqrt(np.add.reduceat(pcm ** 2, np.arange(0, len(pcm), hop)) / hop) + 1e-6)
    quiet = db < -44
    # The cut between two lines is the longest quiet stretch near where the transcriber put the join.
    cuts = [(0, 0)]
    for n in range(len(spans) - 1):
        lo, hi = int((spans[n][1] - .9) * 100), int((spans[n + 1][0] + .9) * 100)
        best, i = (0, 0), lo
        while i < hi:
            j = i
            while j < hi and quiet[j]: j += 1
            if j - i > best[1] - best[0]: best = (i, j)
            i = max(j, i + 1)
        cuts.append((best[0] / 100, best[1] / 100)); print(f'join {n+1}-{n+2}: quiet {best[0]/100:.2f} to {best[1]/100:.2f}')
    end = len(db)
    while end > 1 and quiet[end - 1]: end -= 1
    cuts.append((end / 100, end / 100 + .3))
    subprocess.run(['mkdir', '-p', out])
    for n in range(len(spans)):
        lo, hi = max(0, cuts[n][1] - .06), cuts[n + 1][0] + min(.16, max(.05, (cuts[n + 1][1] - cuts[n + 1][0]) / 2))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{lo:.3f}', '-to', f'{hi:.3f}', '-i', take, '-af', f'afade=t=in:d=0.02,afade=t=out:st={hi-lo-.05:.3f}:d=0.05', '-ar', '48000', '-ac', '1', f'{out}/{n+1:02d}.wav'])
        print(f'{n+1:02d}.wav {hi-lo:.2f}s')
