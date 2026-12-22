#!/usr/bin/env python3
"""Fetch CC0 Poly Haven textures: python3 art/kit/fetch.py <asset> [res=1k] -> art/downloads/<asset>/{diff,nor,rough,ao}.jpg"""
import json, os, sys, subprocess
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'downloads')
KEYS = {'diff': ['Diffuse', 'diffuse', 'Color'], 'nor': ['nor_gl'], 'rough': ['Rough', 'rough'], 'ao': ['AO', 'ao'], 'disp': ['Displacement']}
def get(asset, res='1k'):
    out = os.path.join(root, asset); os.makedirs(out, exist_ok=True)
    meta = json.loads(subprocess.check_output(['curl', '-sf', f'https://api.polyhaven.com/files/{asset}']))
    for k, names in KEYS.items():
        for n in names:
            if n in meta and res in meta[n] and 'jpg' in meta[n][res]:
                dst = os.path.join(out, f'{k}.jpg')
                if not os.path.exists(dst):
                    subprocess.check_call(['curl', '-sf', '-o', dst, meta[n][res]['jpg']['url']])
                break
    print(asset, sorted(os.listdir(out)))
if __name__ == '__main__':
    res = '1k'
    args = sys.argv[1:]
    if args and args[-1] in ('1k', '2k', '4k'): res = args.pop()
    for a in args: get(a, res)
