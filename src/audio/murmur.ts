/** Wordless speech: a tiny formant synth that follows the words, with a different throat for each executive. */
import type { ExecId } from '../contracts';

interface Voice {
  f0: number; tract: number; syllable: number; breath: number; swing: number; wobble: number; muffle: number;
  /** pitch drift over a sentence, fraction */
  fall: number;
}
const VOICES: Record<ExecId, Voice> = {
  marjorie: { f0: 168, tract: 1.08, syllable: 0.185, breath: 0.1, swing: 0.07, wobble: 0.004, muffle: 2300, fall: 0.22 },
  dale: { f0: 96, tract: 0.88, syllable: 0.165, breath: 0.05, swing: 0.22, wobble: 0.008, muffle: 2100, fall: 0.12 },
  anika: { f0: 225, tract: 1.2, syllable: 0.135, breath: 0.09, swing: 0.13, wobble: 0.006, muffle: 3000, fall: 0.06 },
  colin: { f0: 134, tract: 1.0, syllable: 0.2, breath: 0.22, swing: 0.11, wobble: 0.028, muffle: 1800, fall: -0.04 },
};
const VOWELS: Record<string, [number, number, number]> = {
  a: [740, 1180, 2600], e: [500, 1850, 2550], i: [320, 2200, 2900], o: [480, 880, 2500], u: [350, 1000, 2350], y: [360, 2000, 2700],
};

interface Syl { t: number; d: number; vowel: [number, number, number]; pitch: number; amp: number; hiss: number }

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

function plan(exec: ExecId, text: string): { syls: Syl[]; duration: number } {
  const v = VOICES[exec];
  let seed = hash(exec + text);
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const words = text.trim().split(/\s+/).filter(Boolean).slice(0, 80);
  const syls: Syl[] = [];
  let t = 0.04, inSentence = 0;
  words.forEach((word, wi) => {
    const groups = word.toLowerCase().match(/[aeiouy]+/g) ?? ['u'];
    const count = Math.min(4, groups.length);
    const question = /\?/.test(words.slice(wi, wi + 2).join(' '));
    const stress = rnd() < 0.3 ? 1 : 0;
    for (let k = 0; k < count; k++) {
      const d = v.syllable * (0.8 + rnd() * 0.45) * (k === count - 1 ? 1.15 : 1);
      const drift = 1 - v.fall * Math.min(1, inSentence / 9) + (question ? 0.22 : 0);
      syls.push({
        t, d, vowel: VOWELS[groups[k][0]] ?? VOWELS.u,
        pitch: v.f0 * drift * (1 + (rnd() - 0.5) * 2 * v.swing + (stress && k === 0 ? v.swing : 0)),
        amp: k === 0 ? 1 : 0.75, hiss: k === 0 && /^[sfthckpx]/i.test(word) ? 1 : 0,
      });
      t += d * 0.92;
    }
    inSentence++;
    if (/[.?!]["')]*$/.test(word)) { t += 0.32; inSentence = 0; } else if (/[,;:—-]$/.test(word)) t += 0.17;
    else t += 0.025 + (exec === 'colin' && rnd() < 0.12 ? 0.22 : 0);
  });
  return { syls, duration: Math.max(0.5, t + 0.12) };
}

export const murmurDuration = (exec: ExecId, text: string) => plan(exec, text).duration;

export function murmur(ctx: BaseAudioContext, exec: ExecId, text: string): AudioBuffer {
  const v = VOICES[exec];
  const { syls, duration } = plan(exec, text);
  const sr = 24000;
  const buffer = ctx.createBuffer(1, Math.ceil(duration * sr), sr);
  const out = buffer.getChannelData(0);
  const state = [[0, 0], [0, 0], [0, 0]];
  const current = [500, 1500, 2500];
  let phase = 0, lowSrc = 0, lowOut = 0, lowOut2 = 0, noise = 0x2545f491;
  const k = 1 - Math.exp((-2 * Math.PI * v.muffle) / sr);
  for (const s of syls) {
    const from = Math.floor(s.t * sr), len = Math.floor(s.d * sr);
    let coef: number[][] = [];
    for (let i = 0; i < len && from + i < out.length; i++) {
      const x = i / len;
      if (i % 48 === 0) {
        coef = current.map((f, j) => {
          current[j] = f + (s.vowel[j] * v.tract - f) * 0.22;
          const bw = [90, 130, 200][j];
          const c = -Math.exp((-2 * Math.PI * bw) / sr);
          const b = 2 * Math.exp((-Math.PI * bw) / sr) * Math.cos((2 * Math.PI * current[j]) / sr);
          return [1 - b - c, b, c];
        });
      }
      noise ^= noise << 13; noise ^= noise >>> 17; noise ^= noise << 5;
      const white = (noise | 0) / 2147483648;
      const pitch = s.pitch * (1.04 - 0.08 * x) * (1 + v.wobble * Math.sin((2 * Math.PI * 6.2 * (from + i)) / sr));
      phase = (phase + pitch / sr) % 1;
      lowSrc += (2 * phase - 1 - lowSrc) * 0.35;
      const envl = Math.min(1, x / 0.18) * Math.min(1, (1 - x) / 0.3);
      const src = (lowSrc * (1 - v.breath) + white * v.breath) * envl * s.amp;
      let y = 0;
      for (let j = 0; j < 3; j++) {
        const [a, b, c] = coef[j];
        const r = a * src + b * state[j][0] + c * state[j][1];
        state[j][1] = state[j][0]; state[j][0] = r;
        y += r * [1, 0.55, 0.2][j];
      }
      if (s.hiss && x < 0.16) y += white * 0.05 * Math.sin((Math.PI * x) / 0.16);
      lowOut += (y - lowOut) * k; lowOut2 += (lowOut - lowOut2) * k;
      out[from + i] += lowOut2;
    }
  }
  let sum = 0, peak = 1e-6;
  for (let i = 0; i < out.length; i++) { sum += out[i] * out[i]; peak = Math.max(peak, Math.abs(out[i])); }
  const gain = Math.min(0.075 / Math.sqrt(sum / out.length + 1e-9), 0.6 / peak);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return buffer;
}
