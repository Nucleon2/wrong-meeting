import * as T from 'three';
import type { Engine } from '../contracts';
import { Puppet } from './puppet';

/** the two people still in the office. No brain, just habits. */
export class Night {
  constructor(private pup: Puppet, private kind: 'desk1' | 'desk2', private engine: Engine) {
    for (const s of ['L', 'R'] as const) pup.lids(s, kind === 'desk1' ? 0.85 : 0, kind === 'desk1' ? 1 : 0.6, 0, 0);
  }
  /** table height and keyboard distance are fixed by the office desks */
  pose(t: number) {
    const P = this.pup;
    if (this.engine.camera.position.z < -0.5) return;
    const hand = (n: 'L' | 'R', x: number, y: number, z: number, r: [number, number, number], curl: number[], th = 0.2, out = 0.7) =>
      P.arm(n, new T.Vector3(x * (n === 'L' ? 1 : -1), y, z), P.handQuat(n, ...r), out, curl, th);
    if (this.kind === 'desk1') {
      const beat = t * 2 * Math.PI * 0.9, nod = Math.pow(Math.max(0, Math.sin(beat)), 2);
      const look = Math.sin(t * 0.37) > 0.8 ? 14 : 0;
      P.rot('spine', 7 + nod * 1.2, Math.sin(beat / 2) * 2.2, Math.sin(beat / 2) * 1.6);
      P.rot('chest', 5, Math.sin(beat / 2) * 2, 0);
      P.rot('neck', 2 + nod * 4, 0, -Math.sin(beat / 2) * 2.5);
      P.rot('head', 1 + nod * 5 + look * 0.6, look, -Math.sin(beat / 2) * 4);
      P.rot('eyeL', 4, Math.sin(t * 0.9) * 7, 0); P.rot('eyeR', 4, Math.sin(t * 0.9) * 7, 0);
      const bl = (t % 3.4) < 0.16 ? 0 : 0.85;
      P.lids('L', bl, 1, 0, 4); P.lids('R', bl, 1, 0, 4);
      P.morph({ smile: 0.55 });
      const k = (i: number) => 0.25 + 0.28 * Math.max(0, Math.sin(t * 13 + i * 2.1)) * (Math.sin(t * 0.8) > -0.4 ? 1 : 0);
      hand('L', 0.085, 0.272 + 0.006 * Math.sin(t * 7), 0.345, [-10, 6, 0], [k(0), k(1), k(2)]);
      hand('R', 0.085, 0.272 + 0.006 * Math.sin(t * 8), 0.345, [-10, 6, 0], [k(3), k(4), k(5)]);
    } else {
      const br = Math.sin(t * 1.25), twitch = Math.max(0, Math.sin(t * 0.41) - 0.985) * 40;
      P.rot('hips', 0, 0, 0);
      P.rot('spine', 31 + br * 1.1, 0, 0);
      P.rot('chest', 30 + br * 1.4, 6, 4);
      P.rot('neck', 16, 26, 14);
      P.rot('head', 3 - br * 0.8, 38, 24 + twitch);
      P.morph({});
      P.rot('jaw', 5 + br * 2, 0, 0);
      hand('L', 0.20, 0.272, 0.50, [-62, 4, 6], [0.4, 0.42, 0.5], 0.2, 1.4);
      hand('R', 0.24, 0.272, 0.52, [-20, 4, 0], [0.3 + twitch * 0.3, 0.32, 0.4], 0.2, 1.4);
    }
  }
}
