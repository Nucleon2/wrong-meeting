import * as T from 'three';
import type { ExecId, Gesture, Look, Mood } from '../contracts';
import { Channels, Puppet } from './puppet';

type V3 = [number, number, number];
/** 0 table/root space, 1 chest space, 2 head space */
interface Hand { p: V3; r: V3; curl: V3; thumb: number; space: 0 | 1 | 2; out?: number }
interface FaceSet { up: number; dn: number; bi: number; bo: number; asym?: number; mouth: Record<string, number>; pitch?: number; roll?: number; lean?: number; shrug?: number; L?: string; R?: string }

export interface Style {
  /** table edge distance and height from the hip point, metres */
  edge: number; table: number; hs: number; energy: number; still: number; hands: [string, string]; lean: number; face: Partial<FaceSet>; talkHands: number; mouthScale: number; blink: number; head: number;
  /** where the cheek is from the eye line, and how far the brows travel */
  cheek: V3; brow: number;
  /** where their own notepad and cup really are on the boardroom table (x, z from the hip point), and how far each hand rests out to miss them */
  pad: [number, number]; cup: [number, number]; rest: [number, number]; lefty?: boolean;
}

const flat: V3 = [0.12, 0.14, 0.2];
/** eye line and face plane, measured from the head bone */
const EYES = new T.Vector3(0, 0.075, 0.02);

function handPose(name: string, st: Style, side: 1 | -1, t: number, k: number): Hand {
  const y = st.table + 0.0165 * st.hs, e = st.edge, o = side > 0 ? st.rest[0] : st.rest[1], on = side < 0 && o > 0.06 ? 0.012 : 0;
  switch (name) {
    case 'flat': return { p: [0.15 + o, y + on, e + 0.09], r: [-20, 2, 0], curl: flat, thumb: 0.1, space: 0 };
    case 'edge': return { p: [0.17 + o, y + 0.004 + on, e + 0.02], r: [-32, 6, 0], curl: [0.35, 0.4, 0.45], thumb: 0.3, space: 0 };
    case 'clasp': return { p: [0.062, y + (side > 0 ? 0.004 : 0.034), e + 0.075 + (side > 0 ? 0.02 : 0)], r: [-52, 0, side > 0 ? 8 : -6], curl: side > 0 ? [0.3, 0.34, 0.38] : [0.42, 0.46, 0.5], thumb: 0.3, space: 0, out: 0.55 };
    case 'steeple': return { p: [0.064, y + 0.075, e + 0.05], r: [-24, -52, -62], curl: [0.14, 0.12, 0.14], thumb: 0.1, space: 0, out: 0.5 };
    case 'fist': return { p: [0.17 + o, y + 0.012 + on, e + 0.06], r: [-24, 0, -30], curl: [1, 1, 1], thumb: 0.9, space: 0 };
    case 'fold': return side > 0
      ? { p: [-0.062, 0.272, 0.216], r: [-100, -6, -62], curl: [0.3, 0.32, 0.38], thumb: 0.15, space: 1, out: 0.62 }
      : { p: [-0.045, 0.206, 0.172], r: [-96, 4, -70], curl: [0.2, 0.2, 0.25], thumb: 0.1, space: 1, out: 0.62 };
    case 'write': return { p: [0.096 * st.hs + side * st.pad[0] + 0.02 * Math.sin(t * 1.1) + 0.006 * Math.sin(t * 17), y + 0.0096 + 0.0525 * st.hs + 0.003 * Math.max(0, Math.sin(t * 23)), st.pad[1] - 0.0515 * st.hs + 0.005 * Math.cos(t * 19)], r: [-34, 14, -30], curl: [0.45, 0.62, 1], thumb: 0.75, space: 0 };
    case 'calc': return { p: [0.129 + 0.02 * Math.sin(Math.floor(t * 1.45) * 2.3), y + 0.060 + 0.012 * Math.max(0, Math.sin(t * 9)), e - 0.05 + 0.016 * Math.sin(Math.floor(t * 1.45) * 4.1)], r: [-14, 12, 4], curl: [0.28 + 0.2 * Math.max(0, Math.sin(t * 9)), 0.6, 0.75], thumb: 0.4, space: 0 };
    case 'drum': { const w = (i: number) => 0.22 + 0.32 * Math.max(0, Math.sin(t * 9 - i * 0.9)); return { p: [0.16 + o, y + 0.008 + on, e + 0.08], r: [-18, 8, 0], curl: [w(2), w(1), w(0)], thumb: 0.15, space: 0 }; }
    case 'chin': return { p: [0.018, -0.168, 0.145], r: [-72, -78, 24], curl: [0.75, 0.8, 0.85], thumb: 0.15, space: 2, out: 0.3 };
    case 'cheek': return { p: st.cheek, r: [-10, -92, -18], curl: [1, 1, 1], thumb: 0.8, space: 2, out: 0.7 };
    case 'point': return { p: [0.13, y + 0.16, e + 0.05], r: [4, -14, -40], curl: [0.02, 0.95, 1], thumb: 0.7, space: 0, out: 0.8 };
    case 'open': return { p: [0.21, y + 0.10 + 0.02 * k, e - 0.03], r: [22, -22, -118], curl: [0.18, 0.22, 0.3], thumb: 0.05, space: 0, out: 0.8 };
    case 'chop': return { p: [0.14, y + 0.09 - 0.05 * k, e + 0.02], r: [-6, -6, -78], curl: [0.08, 0.08, 0.1], thumb: 0.1, space: 0, out: 0.8 };
    case 'recoil': return { p: [0.19, y + 0.13, e - 0.09], r: [6, -62, -8], curl: [0.06, 0.02, 0.1], thumb: -0.1, space: 0, out: 1 };
    // solved so the rim meets the lips whatever the hand size
    case 'sip': return { p: [0.005 + 0.0905 * st.hs, -0.115 + 0.0032 * st.hs, 0.134 - 0.0194 * st.hs], r: [-52, -8, -70], curl: [0.62, 0.62, 0.62], thumb: 0.55, space: 2, out: 1.2 };
    case 'cup': return { p: [0.074 - st.cup[0], st.table + 0.045, st.cup[1] - 0.058], r: [-20, 0, -80], curl: [0.62, 0.62, 0.62], thumb: 0.55, space: 0 };
    case 'clap': { const g = 0.028 + 0.055 * Math.abs(Math.sin(t * 9.5)); return { p: [g, y + 0.17, e - 0.05], r: [-8, -34, -84], curl: [0.05, 0.05, 0.08], thumb: 0.05, space: 0, out: 0.8 }; }
    case 'heart': return { p: [-0.005, 0.335, 0.185], r: [-92, -26, -74], curl: [0.12, 0.12, 0.16], thumb: 0.1, space: 1, out: 0.6 };
    case 'glasses': return { p: [0.075, -0.115, 0.165], r: [-34, -82, 10], curl: [0.12, 0.7, 0.8], thumb: 0.4, space: 2, out: 0.8 };
    default: return { p: [0.15, y, e + 0.08], r: [-20, 0, 0], curl: flat, thumb: 0.1, space: 0 };
  }
}

const moods: Record<Mood, FaceSet> = {
  neutral: { up: 1, dn: 1, bi: 0, bo: 0, mouth: {}, lean: 0 },
  listening: { up: 1.1, dn: 1, bi: 0.25, bo: 0.3, mouth: { smile: 0.12 }, roll: 5, lean: 4, pitch: -1 },
  notes: { up: 1, dn: 1, bi: -0.15, bo: 0.05, mouth: { press: 0.4 }, lean: 6, pitch: 4, L: 'edge', R: 'write' },
  suspicious: { up: 0.66, dn: 0.42, bi: -1.05, bo: 0.05, asym: 1.15, mouth: { press: 0.55, frown: 0.55 }, pitch: 5, roll: -6, lean: 7 },
  pleased: { up: 0.95, dn: 0.72, bi: 0.35, bo: 0.3, mouth: { smile: 1 }, roll: 3, lean: 2, pitch: -2 },
  amused: { up: 0.78, dn: 0.4, bi: 0.5, bo: 0.6, mouth: { grin: 1 }, roll: 7, lean: -5, pitch: -4 },
  shocked: { up: 1.75, dn: 1.55, bi: 1.35, bo: 1.15, mouth: { round: 0.7, open: 0.45 }, lean: -9, pitch: -5, shrug: 1.6, L: 'recoil', R: 'recoil' },
  bored: { up: 0.42, dn: 1, bi: -0.05, bo: -0.4, mouth: { frown: 0.55, smirk: 0.2 }, roll: 11, pitch: 5, lean: 5, L: 'cheek' },
  warm: { up: 0.95, dn: 0.78, bi: 0.8, bo: 0.05, mouth: { smile: 0.75 }, roll: 7, lean: 6, pitch: 1 },
};

export const styles: Record<ExecId, Style> = {
  marjorie: { edge: 0.45, table: 0.275, hs: 0.92, energy: 0.55, still: 0.35, hands: ['clasp', 'clasp'], lean: 3, face: {}, talkHands: 0.35, mouthScale: 0.85, blink: 1.5, head: 1.13, cheek: [0.07, -0.2, 0.09], brow: 1.1, pad: [0.0, 0.6], cup: [0.05, 0.62], rest: [0, 0] },
  dale: { edge: 0.41, table: 0.275, hs: 1.36, energy: 1.3, still: 1.15, hands: ['flat', 'fist'], lean: 5, face: {}, talkHands: 1.2, mouthScale: 1.05, blink: 0.9, head: 1.06, cheek: [0.098, -0.205, 0.075], brow: 1.1, pad: [-0.27, 0.53], cup: [-0.065, 0.66], rest: [0.01, 0.1] },
  anika: { edge: 0.41, table: 0.275, hs: 0.86, energy: 0.95, still: 0.7, hands: ['fold', 'fold'], lean: 2, face: {}, talkHands: 0.9, mouthScale: 1, blink: 1, head: 1.12, cheek: [0.05, -0.165, 0.075], brow: 1.15, pad: [0.22, 0.53], cup: [0.037, 0.665], rest: [0.13, 0], lefty: true },
  colin: { edge: 0.41, table: 0.275, hs: 0.95, energy: 0.65, still: 0.9, hands: ['edge', 'calc'], lean: 5, face: {}, talkHands: 0.5, mouthScale: 0.9, blink: 0.75, head: 1.1, cheek: [0.052, -0.18, 0.08], brow: 1.7, pad: [-0.2, 0.56], cup: [0.005, 0.693], rest: [0, 0.07] },
};
/** how each of them carries the same mood */
const accents: Record<ExecId, Partial<Record<Mood, Partial<FaceSet>>>> = {
  marjorie: {
    neutral: { L: 'clasp', R: 'clasp' }, notes: { lean: 15 }, suspicious: { L: 'steeple', R: 'steeple', roll: -3, lean: 3, pitch: 7 }, pleased: { mouth: { smile: 0.7, smirk: 0.35 }, L: 'clasp', R: 'clasp' },
    amused: { mouth: { smile: 0.6, smirk: 0.8 }, lean: 0, roll: 5 }, listening: { L: 'steeple', R: 'steeple' }, bored: { L: 'chin', R: 'flat', roll: 6 }, shocked: { L: 'flat', R: 'heart', lean: -6 },
  },
  dale: { suspicious: { L: 'fist', R: 'fist', mouth: { press: 0.9, frown: 0.9 } }, listening: { R: 'drum' }, amused: { mouth: { grin: 1 }, L: 'flat', R: 'flat' }, bored: { R: 'drum', L: 'cheek' }, warm: { R: 'heart' } },
  anika: { suspicious: { L: 'fold', R: 'fold', up: 0.72 }, listening: { L: 'edge', R: 'chin' }, bored: { L: 'cheek', R: 'edge' }, warm: { L: 'clasp', R: 'clasp' }, pleased: { L: 'clasp', R: 'clasp' } },
  colin: { suspicious: { L: 'edge', R: 'calc', pitch: 9 }, bored: { up: 0.3, L: 'cheek', R: 'flat' }, listening: { L: 'edge', R: 'write' }, warm: { L: 'edge', R: 'flat' }, pleased: { L: 'edge', R: 'edge' } },
};

const durations: Record<Gesture | 'glasses', number> = { nod: 1.25, shake: 1.5, lean: 2.6, leanback: 2.8, write: 3.4, point: 1.9, clap: 2.2, sip: 3.4, laugh: 2.1, glance: 1.7, glasses: 1.6 };
type Act = Gesture | 'glasses';

export interface World {
  point(look: Look, from: Actor): T.Vector3 | null;
  /** who is talking, if anyone */
  speaker: ExecId | null;
  neighbour(id: ExecId): ExecId;
}

const bump = (u: number, a = 0.18, b = 0.78) => T.MathUtils.smoothstep(u, 0, a) * (1 - T.MathUtils.smoothstep(u, b, 1));
const vowels: Record<string, string> = { a: 'open', e: 'wide', i: 'wide', o: 'round', u: 'round', w: 'round', y: 'wide', m: 'press', b: 'press', p: 'press', f: 'press', v: 'press', l: 'small', r: 'small', s: 'small', t: 'small', d: 'small', n: 'small', c: 'small', h: 'open' };

export class Actor {
  ch = new Channels();
  mood: Mood = 'neutral';
  target: Look = 'player';
  /** when that was asked for */
  since = 0;
  acts: { g: Act; t0: number; who?: ExecId }[] = [];
  talk: { t0: number; dur: number; seq: { t: number; v: string; amp: number }[]; level?: () => number; words: number[]; hand: string } | null = null;
  private seed: number; private seed0: number;
  private nextBlink = 1; private blinkT = -9; private nextDart = 0; private dart: [number, number] = [0, 0];
  private nextShift = 0; private shiftV: [number, number, number, number] = [0, 0, 0, 0];
  private nextIdle = 5; private level = 0; private sideLook: { look: Look; until: number } | null = null; private nextSide = 4;
  aimYaw = 0; aimPitch = 0;
  headWorld = new T.Vector3();
  present = true;
  props: { pen?: T.Object3D; cup?: T.Object3D; /** the same cup in the room model, if it is its own node */ tableCup?: T.Object3D } = {};

  constructor(public id: ExecId, public pup: Puppet, public st: Style, private world: World) {
    this.seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7);
    this.seed0 = Math.abs(this.seed);
  }
  private rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0; return (this.seed >>> 0) / 4294967296; }

  play(g: Act, t: number, who?: ExecId) {
    this.acts = this.acts.filter((a) => a.g !== g);
    this.acts.push({ g, t0: t, who });
  }
  speak(text: string, ms: number, t: number, level?: () => number) {
    const seq: { t: number; v: string; amp: number }[] = [], words: number[] = [];
    let n = 0;
    const clean = text.toLowerCase();
    for (let i = 0; i < clean.length; i++) {
      const c = clean[i];
      if (/[a-z]/.test(c)) {
        const v = vowels[c];
        if (i === 0 || !/[a-z']/.test(clean[i - 1])) words.push(n);
        if (v) seq.push({ t: n, v, amp: /[aeiou]/.test(c) ? 1 : 0.6 });
        n += /[aeiou]/.test(c) ? 1.25 : 0.7;
      } else if (/[.!?;:]/.test(c)) { seq.push({ t: n, v: 'rest', amp: 0 }); n += 5; } else if (/[,—-]/.test(c)) { seq.push({ t: n, v: 'rest', amp: 0 }); n += 2.6; } else n += 0.35;
    }
    const k = ms / 1000 / Math.max(n, 1);
    this.talk = { t0: t, dur: ms / 1000, seq: seq.map((s) => ({ ...s, t: s.t * k })), words: words.map((w) => w * k), level, hand: ['open', 'chop', 'point'][Math.floor(this.rnd() * 3)] };
    const me = this.talk;
    return { stop: () => { if (this.talk === me) this.talk = null; } };
  }
  get speaking() { return !!this.talk; }

  /** smooth time: springs, timers, choices */
  update(dt: number, t: number) {
    const st = this.st, C = this.ch, P = this.pup;
    const f: FaceSet = { ...moods[this.mood], ...(accents[this.id][this.mood] ?? {}) };
    if (this.talk && t - this.talk.t0 > this.talk.dur) this.talk = null;
    this.acts = this.acts.filter((a) => t - a.t0 < durations[a.g]);
    const E = st.energy;

    // ---- timers
    if (t > this.nextBlink) {
      this.blinkT = t;
      this.nextBlink = t + (this.rnd() < 0.16 ? 0.34 : (1.6 + this.rnd() * 3.6) * st.blink * (this.mood === 'shocked' ? 2 : 1));
    }
    if (t > this.nextDart) {
      const big = this.rnd() < 0.2 && this.mood !== 'suspicious' && this.mood !== 'shocked';
      this.dart = [(this.rnd() - 0.5) * (big ? 16 : 4.5), (this.rnd() - 0.5) * (big ? 9 : 3)];
      this.nextDart = t + (big ? 0.35 + this.rnd() * 0.4 : 0.6 + this.rnd() * 1.9);
    }
    if (t > this.nextShift) {
      this.shiftV = [(this.rnd() - 0.5) * 5, (this.rnd() - 0.5) * 7, (this.rnd() - 0.5) * 5, (this.rnd() - 0.5) * 0.03];
      this.nextShift = t + 4 + this.rnd() * 7;
    }
    if (t > this.nextIdle) {
      const calm = !this.talk && !this.acts.length && ['neutral', 'listening', 'notes', 'pleased', 'bored'].includes(this.mood);
      if (calm) {
        const own: Act[] = this.id === 'anika' ? ['glasses', 'write', 'nod'] : this.id === 'colin' ? ['write', 'sip', 'glance'] : this.id === 'dale' ? ['sip', 'nod', 'leanback'] : ['nod', 'write', 'glance'];
        const g = own[Math.floor(this.rnd() * own.length)];
        this.play(g, t, this.world.neighbour(this.id));
      }
      this.nextIdle = t + 8 + this.rnd() * 11;
    }

    // ---- where to look
    let look = this.target;
    const sp = this.world.speaker;
    if (this.sideLook && t > this.sideLook.until) this.sideLook = null;
    if (t > this.nextSide) {
      this.nextSide = t + 5 + this.rnd() * 7;
      if (this.target === 'player' && !this.talk && this.mood !== 'suspicious' && this.mood !== 'shocked') {
        // being stared at is the point: eyes leave the player only for a moment
        const r = this.rnd();
        if (sp && sp !== this.id) { if (r < 0.3) this.sideLook = { look: sp, until: t + 0.7 + this.rnd() * 0.7 }; }
        else if (r < 0.14) this.sideLook = { look: this.world.neighbour(this.id), until: t + 0.8 + this.rnd() * 0.5 };
        else if (r < 0.26) this.sideLook = { look: 'notes', until: t + 0.8 + this.rnd() * 0.8 };
      }
    }
    // told to watch the slide while a colleague talks: a look at it, then back to staring at the newcomer
    if (look === 'slide' && sp && sp !== this.id) {
      const u = t - this.since - 1.5 - (this.seed0 % 5) * 0.22;
      if (u > 0 && u % 6.5 < 5.2) look = 'player';
    }
    if (this.sideLook) look = this.sideLook.look;
    let gPitch = 0, gYaw = 0, gRoll = 0, gLean = 0, gSway = 0, gBrow = 0, shrug = f.shrug ?? 0, up = f.up, dn = f.dn, L = f.L ?? st.hands[0], R = f.R ?? st.hands[1];
    const mouth: Record<string, number> = { ...f.mouth };
    let cup = false, pen = R === 'write', headRate = 1.5;
    for (const a of this.acts) {
      const u = (t - a.t0) / durations[a.g], b = bump(u);
      switch (a.g) {
        case 'nod': gPitch += 10 * bump(u, 0.12, 0.7) * Math.sin(u * Math.PI * 4 - 0.4); break;
        case 'shake': gYaw += 13 * bump(u, 0.12, 0.75) * Math.sin(u * Math.PI * 4.6); mouth.frown = Math.max(mouth.frown ?? 0, 0.4 * b); break;
        case 'lean': gLean += 11 * b; gPitch -= 6 * b; up *= 1 + 0.12 * b; break;
        case 'leanback': gLean -= 13 * b; gPitch += 5 * b; up *= 1 - 0.2 * b; if (b > 0.3) { L = 'edge'; R = 'edge'; } break;
        case 'write': if (u < 0.92) { R = 'write'; L = 'edge'; pen = true; look = u > 0.4 && u < 0.52 ? 'player' : 'notes'; gLean += (this.id === 'marjorie' ? 12 : 5) * b; } break;
        case 'point': if (u < 0.8) { R = 'point'; gLean += 5 * b; } gBrow -= 0.3 * b; break;
        case 'clap': if (u < 0.88) { L = R = 'clap'; } mouth.smile = Math.max(mouth.smile ?? 0, b); break;
        case 'sip': if (u < 0.9) { R = u < 0.16 || u > 0.74 ? 'cup' : 'sip'; cup = u > 0.1; } if (u > 0.3 && u < 0.7) { gPitch -= 7; mouth.small = 0.7; up *= 0.7; } break;
        case 'laugh': { const h = Math.abs(Math.sin(t * 13)) * b; gLean += -8 * b + 2.2 * h; gPitch += -9 * b + 3 * h; shrug += 1.2 * h + 0.5 * b; mouth.grin = b; mouth.open = 0.45 * h; up *= 1 - 0.75 * b; dn *= 1 - 0.8 * b; gBrow += 0.7 * b; break; }
        case 'glance': look = u < 0.78 ? (a.who ?? this.world.neighbour(this.id)) : this.target; gBrow += 0.75 * b; gRoll += 2 * b; mouth.press = 0.5 * b; break;
        case 'glasses': if (u > 0.08 && u < 0.72) R = 'glasses'; gPitch += 4 * b; break;
      }
    }

    // ---- speech
    let beat = 0;
    if (this.talk) {
      const s = this.talk, u = t - s.t0;
      const raw = s.level ? s.level() : 0.62 + 0.3 * Math.sin(u * 7.1) + 0.12 * Math.sin(u * 17);
      this.level += (T.MathUtils.clamp(raw, 0, 1) - this.level) * Math.min(1, dt * 24);
      const last = s.words.filter((w) => w <= u).length;
      const big = last % 4 === 1;
      const since = u - (s.words[last - 1] ?? 0);
      beat = big ? Math.exp(-since * 5) * this.level : 0;
      gPitch += 5.5 * beat * E; gLean += 3 * beat + 3;
      gRoll += Math.sin(u * 1.7 + this.seed % 7) * 3.2 * E; gYaw += Math.sin(u * 1.1) * 4 * E;
      gBrow += 0.55 * beat;
      const hs = Math.floor(last / 5) % 3;
      if (st.talkHands > 0.3 && u < s.dur - 0.4 && last > 1 && hs !== 2) {
        const k = s.hand;
        if (this.id === 'dale') { L = hs ? 'open' : 'flat'; R = hs ? 'open' : 'chop'; } else if (this.id === 'marjorie') { L = 'flat'; R = hs ? 'point' : 'flat'; } else R = hs ? k : 'open';
        if (this.id === 'anika') L = 'edge';
      }
    } else this.level *= Math.exp(-dt * 12);

    if (st.lefty && R === 'write') { L = 'write'; R = 'edge'; }

    // ---- aim
    const from = P.at.head;
    const w = this.world.point(look, this) ?? this.world.point('player', this)!;
    const loc = P.root.worldToLocal(w.clone()).sub(new T.Vector3(0, from.y + 0.075, from.z + 0.06));
    this.aimYaw = T.MathUtils.radToDeg(Math.atan2(loc.x, loc.z));
    this.aimPitch = T.MathUtils.radToDeg(-Math.atan2(loc.y, Math.hypot(loc.x, loc.z)));
    const eyesOnly = this.mood === 'suspicious' ? 0.72 : this.mood === 'bored' ? 0.6 : 0.9;
    const yaw = T.MathUtils.clamp(this.aimYaw * eyesOnly, -82, 82), pit = T.MathUtils.clamp(this.aimPitch * 0.6, -25, 25);

    const S = this.shiftV, k = st.still;
    const set = (n: string, v: number, fr: number, z: number) => { const s = C.get(n, v, fr, z); s.to = v; s.f = fr; s.z = z; };
    set('twist', yaw * 0.24 + S[1] * k, 0.9, 0.8);
    set('lean', st.lean + (f.lean ?? 0) + S[2] * k * 0.6, 1.1 * (0.7 + 0.3 * E), 0.72);
    set('sway', S[0] * k + (f.roll ?? 0) * 0.18, 0.8, 0.8);
    set('yaw', yaw * 0.76, headRate, 0.74);
    set('pitch', pit + (f.pitch ?? 0), 1.5, 0.76);
    set('roll', f.roll ?? 0, 1.2, 0.72);
    set('up', up, 5, 1); set('dn', dn, 5, 1);
    set('bi', f.bi + gBrow, 4, 0.7); set('bo', f.bo + gBrow, 4, 0.7); set('asym', f.asym ?? 0, 3.5, 0.75);
    set('shrug', shrug, 3, 0.7);
    for (const m of ['smile', 'grin', 'frown', 'smirk', 'open', 'small', 'wide', 'round', 'press']) set('m.' + m, (mouth[m] ?? 0), 4.2, 0.85);
    this.add = { gPitch, gYaw, gRoll, gLean, gSway, beat };
    for (const [n, name, s] of [['L', L, 1], ['R', R, -1]] as const) {
      const h = handPose(name, st, s, t, beat);
      const H = this.hold[n];
      if (H.name !== name) { H.name = name; H.since = t; }
      if (H.space !== h.space) this.rebase(n, s, h);
      const quick = name === 'recoil' ? 3.4 : name === 'clap' || name === 'write' || name === 'calc' || name === 'drum' ? 1.7 + 2.8 * T.MathUtils.smoothstep(t - H.since, 0.35, 1) : 1.45 + 0.4 * E;
      const jit = h.space === 0 ? S[3] * k : 0;
      set(n + 'x', h.p[0] + jit, quick, 0.78); set(n + 'y', h.p[1], quick, 0.82); set(n + 'z', h.p[2] + jit * 0.7, quick, 0.8);
      set(n + 'yaw', h.r[0], quick, 0.85); set(n + 'pit', h.r[1], quick, 0.85); set(n + 'rol', h.r[2], quick, 0.85);
      for (let i = 0; i < 3; i++) set(n + 'c' + i, h.curl[i], 5, 0.9);
      set(n + 'th', h.thumb, 4, 0.9); set(n + 'out', h.out ?? 0.7, 1.6, 0.9);
    }
    this.cup = cup; this.pen = pen;
    C.step(dt);
  }
  private hold: Record<'L' | 'R', { name: string; since: number; space: 0 | 1 | 2; p: T.Vector3 | null; q: T.Quaternion }> = {
    L: { name: '', since: 0, space: 0, p: null, q: new T.Quaternion() }, R: { name: '', since: 0, space: 0, p: null, q: new T.Quaternion() },
  };
  private mChest = new T.Matrix4(); private mHead = new T.Matrix4();
  /** a hand that leaves the table for the face carries on from where it is, measured from the face */
  private rebase(n: 'L' | 'R', s: number, h: Hand) {
    const H = this.hold[n], C = this.ch;
    H.space = h.space;
    if (!H.p) return;
    const p = H.p.clone(), q = H.q.clone();
    if (h.space) {
      const m = h.space === 1 ? this.mChest : this.mHead;
      p.applyMatrix4(m.clone().invert());
      if (h.space === 1) p.add(this.pup.at.chest); else p.sub(EYES);
      q.premultiply(new T.Quaternion().setFromRotationMatrix(m).invert());
    }
    const e = new T.Euler().setFromQuaternion(q, 'YXZ'), d = T.MathUtils.radToDeg;
    const near = (v: number, to: number) => v + 360 * Math.round((to - v) / 360);
    const sets = [[d(e.y) * s, d(e.x), d(e.z) * s], [d(e.y) * s + 180, 180 - d(e.x), d(e.z) * s + 180]].map((o) => o.map((v, i) => near(v, h.r[i])));
    const far = (o: number[]) => o.reduce((x, v, i) => x + Math.abs(v - h.r[i]), 0);
    const r = far(sets[0]) <= far(sets[1]) ? sets[0] : sets[1];
    [[n + 'x', p.x * s], [n + 'y', p.y], [n + 'z', p.z], [n + 'yaw', r[0]], [n + 'pit', r[1]], [n + 'rol', r[2]]].forEach(([k, v]) => C.get(k as string, v as number).set(v as number));
  }
  private add = { gPitch: 0, gYaw: 0, gRoll: 0, gLean: 0, gSway: 0, beat: 0 };
  private cup = false; private pen = false;

  private viseme(t: number) {
    const s = this.talk;
    if (!s) return null;
    const u = t - s.t0;
    // hold the strongest sound inside this frame, like picking a replacement mouth
    let best: { v: string; amp: number } | null = null, prev: { v: string; amp: number; t: number } | null = null;
    for (const q of s.seq) {
      if (q.t <= u) prev = q;
      if (q.t >= u - 0.02 && q.t < u + 0.084 && (!best || q.amp > best.amp || q.v === 'press')) best = q;
    }
    return best ?? (prev && u - prev.t < 0.16 ? prev : { v: 'rest', amp: 0 });
  }

  /** one pose, called twelve times a second */
  pose(t: number, boil: number) {
    const c = this.ch, P = this.pup, A = this.add, st = this.st;
    const g = (n: string) => c.s[n]?.x ?? 0;
    const br = Math.sin(t * 1.55 + this.seed % 9);
    const j = (n: number) => Math.sin(boil * (12.9898 + n * 3.1) + n * 7.7) * 0.22;
    const lean = g('lean') + A.gLean + br * 0.55, twist = g('twist') + j(1) * 0.5, sway = g('sway');
    P.rot('spine', lean * 0.45, twist * 0.4, sway * 0.5);
    P.rot('chest', lean * 0.55 - br * 0.35, twist * 0.6, sway * 0.5);
    const yaw = g('yaw') + A.gYaw, pitch = g('pitch') + A.gPitch - lean * 0.82, roll = g('roll') + A.gRoll - sway * 0.6;
    P.rot('neck', pitch * 0.35 + 1, yaw * 0.35, roll * 0.35);
    P.rot('head', pitch * 0.65 + j(2), yaw * 0.65 + j(3), roll * 0.65 + j(4) * 0.7);
    const sh = (g('shrug') + br * 0.18) * 0.01;
    P.shift('clavL', 0, sh, 0); P.shift('clavR', 0, sh, 0);
    // eyes finish what the head did not
    const headYaw = twist + yaw, headPitch = lean + pitch;
    const ey = T.MathUtils.clamp(this.aimYaw - headYaw + this.dart[0], -30, 30), ep = T.MathUtils.clamp(this.aimPitch - headPitch + this.dart[1], -20, 24);
    P.rot('eyeL', ep, ey, 0); P.rot('eyeR', ep, ey, 0);
    // blink: half, shut, shut, half
    const bt = Math.floor((t - this.blinkT) * 12 + 1e-3);
    const bl = bt === 0 ? 0.45 : bt === 1 ? 0 : bt === 2 ? 0.12 : bt === 3 ? 0.7 : 1;
    const up = g('up') * bl, dn = g('dn') * (bl < 0.3 ? 0.8 : 1);
    const as = g('asym'), bi = g('bi'), bo = g('bo');
    P.lids('L', up * (1 + as * 0.22), dn, -bi * 5 + bo * 3, ep); P.lids('R', up * (1 - as * 0.12), dn, -bi * 5 + bo * 3, ep);
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const lift = s > 0 ? as * 1.1 : -as * 0.25;
      const w = st.brow, i = (bi * w + lift * 0.75) * 0.01, o = (bo * w + lift) * 0.01;
      P.shift('browI' + n, bi < 0 ? s * bi * 0.0028 * w : 0, i, -Math.max(0, i) * 0.32); P.shift('browO' + n, 0, o, -Math.max(0, o) * 0.4);
    }
    // mouth
    const m: Record<string, number> = {};
    for (const k of ['smile', 'grin', 'frown', 'smirk', 'open', 'small', 'wide', 'round', 'press']) m[k] = Math.max(0, g('m.' + k));
    const vis = this.viseme(t);
    let jaw = 0;
    if (vis) {
      const quiet = vis.v === 'round' ? 0.1 : vis.v === 'small' || vis.v === 'press' ? 0.3 : 0.55;
      for (const k of ['smile', 'grin', 'frown', 'smirk']) m[k] *= k === 'grin' ? 0.35 : quiet;
      for (const k of ['open', 'small', 'wide', 'round', 'press']) m[k] = 0;
      if (vis.v !== 'rest') {
        const amp = T.MathUtils.clamp(0.25 + this.level * 0.95, 0, 1.15) * st.mouthScale;
        m[vis.v] = vis.v === 'press' ? 0.8 : vis.amp * amp * (vis.v === 'open' ? 0.85 : 1);
        if (vis.v === 'round' || vis.v === 'wide') m.open = 0.25 * amp;
      }
    }
    jaw = 10 * m.open + 6 * m.round + 3 * m.wide + 3 * m.grin;
    if (this.id === 'dale') m.round *= 0.72; // his mouth is too wide to purse all the way
    P.rot('jaw', jaw, 0, 0);
    P.morph(m);
    // hands
    P.root.updateWorldMatrix(true, true);
    const inv = new T.Matrix4().copy(P.root.matrixWorld).invert();
    const chest = this.mChest.multiplyMatrices(inv, P.bones.chest.matrixWorld), head = this.mHead.multiplyMatrices(inv, P.bones.head.matrixWorld);
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const raw = new T.Vector3(g(n + 'x') * s, g(n + 'y'), g(n + 'z'));
      const q = P.handQuat(n, g(n + 'yaw'), g(n + 'pit'), g(n + 'rol'));
      const p = raw.clone(), H = this.hold[n];
      if (H.space === 1) { p.sub(P.at.chest).applyMatrix4(chest); q.premultiply(new T.Quaternion().setFromRotationMatrix(chest)); }
      if (H.space === 2) { p.add(EYES).applyMatrix4(head); q.premultiply(new T.Quaternion().setFromRotationMatrix(head)); }
      if (H.space === 0) p.y = Math.max(p.y, st.table + 0.013 * st.hs);
      p.x += j(5 + s) * 0.002; p.y += Math.max(0, j(7 + s)) * 0.002;
      const curl = [g(n + 'c0'), g(n + 'c1'), g(n + 'c2')];
      P.arm(n, p, q, g(n + 'out'), curl, g(n + 'th'));
      // fingers rest on the table, never in it
      for (let k = 0; k < 3; k++) {
        const sunk = P.sunk(n, inv, st.table, st.edge, st.hs);
        if (sunk < 0.002) break;
        p.y += sunk; P.arm(n, p, q, g(n + 'out'), curl, g(n + 'th'));
      }
      H.p = p; H.q = q;
    }
    if (this.props.cup) this.props.cup.visible = this.cup;
    if (this.props.tableCup) this.props.tableCup.visible = !this.cup;
    if (this.props.pen) this.props.pen.visible = this.pen;
    P.bones.head.getWorldPosition(this.headWorld);
    this.headWorld.y += 0.07;
  }
}
