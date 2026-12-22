// Harness check only: the real game flow, interface and sound over a fake world, puppets and judge.
// Lets tests/play.mjs be exercised before the other lanes land. Nothing seen here is a game bug by itself.
import * as T from 'three';
import { createUi } from '../../src/ui';
import { createAudio } from '../../src/audio';
import { Game, expose } from '../../src/game/game';
import { MEETINGS } from '../../src/content';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = createUi(); ui.init(document.getElementById('ui')!);
const handlers: Record<string, ((a?: any) => void)[]> = {}, frames: ((dt: number, t: number) => void)[] = [];
const emit = (e: string, a?: unknown) => handlers[e]?.forEach((f) => f(a));
const camera = new T.PerspectiveCamera(); const keys = new Set<string>(); let mode = 'title', focus: string | null = null;
addEventListener('keydown', (e) => { keys.add(e.code); if (mode === 'walk' && e.code === 'KeyE' && focus) emit('hotspot:use', focus); });
addEventListener('keyup', (e) => keys.delete(e.code));
let last = performance.now();
const loop = (t: number) => { const dt = Math.min(0.1, (t - last) / 1000); last = t; if (mode === 'walk' && keys.has('KeyW')) camera.position.z -= dt * 1.6; frames.forEach((f) => f(dt, t / 1000)); requestAnimationFrame(loop); };
const later = (ms = 150) => new Promise<void>((r) => setTimeout(r, ms));
const engine: any = {
  camera, now: () => performance.now() / 1000, onFrame: (f: any) => { frames.push(f); return () => frames.splice(frames.indexOf(f), 1); },
  on: (e: string, f: any) => { (handlers[e] ??= []).push(f); return () => handlers[e].splice(handlers[e].indexOf(f), 1); },
  setFloor() {}, setMode(m: string) { mode = m; }, setInputEnabled() {}, teleport() { camera.position.set(0, 1.6, 17); }, glideTo: () => later(), zone: () => 'office',
  lookAt(id: any) { if (id && mode === 'walk') { focus = id; emit('hotspot:focus', id); } },
  setSlide() {}, setPaper() {}, setHotspots() { focus = null; }, anchor() { return null; }, setNerves() {}, setSuspicion() {}, powerCut() {}, lightning() {},
  lift: { open: () => later(), close: () => later(), ride: () => later(800) }, openBoardroom: () => later(), dragOut: () => later(900), setQuality() {}, renderer: null,
};
const cast: any = { update() {}, setMood() {}, look() {}, gesture() {}, setPresent() {}, speak: () => ({ stop() {} }) };
const brain: any = {
  mic: { available: false, start: async () => {}, stop: async () => '', level: () => 0 }, voice: async () => null,
  getDeck: async (r: any) => ({ ...structuredClone(MEETINGS.find((m) => m.floor === r.floor) ?? MEETINGS[0]), source: 'script' }),
  judge: async (i: any) => { const good = i.text.length > 40; return { grade: good ? 'smooth' : 'busted', reactions: [{ exec: i.question.exec, line: good ? 'Fine.' : 'What?', mood: 'neutral' }], suspicion: good ? -5 : 30, nerves: good ? -3 : 15, claims: [], usedClueIds: [], why: 'stand-in', source: 'script' }; },
  report: async (a: any[]) => ({ answers: a.length, unanswered: 0, spokenAnswers: 0, wordsPerMinute: null, fillers: [], longestPause: null, averageStart: 1, notes: ['stand-in'] }),
};
requestAnimationFrame(loop);
const parts = { engine, cast, brain, ui, audio: createAudio() };
const game = new Game(parts, false); expose(game, parts); void game.start();
