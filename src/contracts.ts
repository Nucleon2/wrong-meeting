/**
 * Shared contracts for every lane. Only the director edits this file.
 * Each lane exports one factory from its folder's index.ts and never imports another lane's internals.
 */
import type { Object3D, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

// ---------------------------------------------------------------- people, places, moves
export type ExecId = 'marjorie' | 'dale' | 'anika' | 'colin';
export const EXECS: ExecId[] = ['marjorie', 'dale', 'anika', 'colin'];
export type Speaker = ExecId | 'you' | 'narrator' | 'harlow';
export type Zone = 'lift' | 'lobby' | 'office' | 'boardroom';
export type ModeId = 'climb' | 'daily' | 'right';
/** Coping moves. All of them are things that work in a real meeting. */
export type MoveId = 'breathe' | 'sip' | 'askback' | 'own';
export type HotspotId =
  | 'whiteboard' | 'printer' | 'calendar' | 'stickynote' | 'fridge' | 'bin'
  | 'phone' | 'directory' | 'deskphoto' | 'trophy' | 'coffee' | 'watercooler';
export type SpotId = 'spawn.lift' | 'player.seat' | 'title' | 'lobby' | 'office' | 'door' | (string & {});
export type Mood = 'neutral' | 'listening' | 'notes' | 'suspicious' | 'pleased' | 'amused' | 'shocked' | 'bored' | 'warm';
export type Look = ExecId | 'door' | 'player' | 'slide' | 'notes' | 'window' | 'away';
export type Gesture = 'nod' | 'shake' | 'lean' | 'leanback' | 'write' | 'point' | 'clap' | 'sip' | 'laugh' | 'glance';

export interface Theme {
  id: string;
  label: string;
  /** strength of the two baked light layers */
  warm: number;
  cool: number;
  warmTint: string;
  coolTint: string;
  sky: { top: string; horizon: string; fog: string };
  weather: 'rain' | 'storm' | 'snow' | 'clear';
  /** 0 night .. 1 dawn */
  daylight: number;
}

// ---------------------------------------------------------------- meetings
export type Slide =
  | { kind: 'title'; title: string; subtitle: string; footer?: string }
  | { kind: 'bullets'; title: string; bullets: string[]; footnote?: string }
  | { kind: 'bar' | 'line' | 'pie'; title: string; labels: string[]; values: number[]; unit?: string; callout?: string }
  | { kind: 'matrix'; title: string; x: [string, string]; y: [string, string]; cells: [string, string, string, string] }
  | { kind: 'org'; title: string; nodes: { name: string; role: string; parent?: number }[] }
  | { kind: 'quote'; quote: string; by: string }
  | { kind: 'table'; title: string; columns: string[]; rows: string[][] }
  | { kind: 'venn'; title: string; sets: [string, string]; overlap: string }
  | { kind: 'flow'; title: string; steps: string[]; callout?: string };

export interface Clue {
  id: string;
  spot: HotspotId;
  /** what the object is, e.g. "Printer tray" */
  title: string;
  /** text on the object itself, short lines */
  lines: string[];
  /** what gets written in your notebook, first person, short */
  note: string;
  /** words that show the player used it */
  keywords: string[];
}

export interface Question {
  id: string;
  exec: ExecId;
  text: string;
  /** which slide is on screen */
  slide: number;
  /** what a good answer would deal with, for the judge */
  looksFor: string;
  /** clue that makes this much easier */
  clueId?: string;
  /** 1 gentle, 2 pointed, 3 brutal */
  heat: 1 | 2 | 3;
  /** pre-recorded voice, if there is one */
  audio?: string;
}

export interface Deck {
  id: string;
  floor: number;
  title: string;
  /** who they think Harlow is, e.g. "the consultant from Zurich" */
  youAre: string;
  /** one line the player reads on the way in */
  premise: string;
  slides: Slide[];
  questions: Question[];
  clues: Clue[];
  source: 'script' | 'ai';
}

export interface Claim {
  id: string;
  /** short, as written in the notebook: "I am from the Zurich office" */
  text: string;
  /** stable topic so contradictions can be found: "office", "launch-date" */
  topic: string;
  value: string;
  kind: 'identity' | 'number' | 'date' | 'promise' | 'person' | 'project' | 'opinion';
  floor: number;
  status: 'standing' | 'contradicted' | 'kept';
}

export interface AnswerInput {
  mode: ModeId;
  floor: number;
  deck: Deck;
  question: Question;
  text: string;
  /** seconds before the player started, and in total */
  secondsToStart: number;
  secondsTotal: number;
  move?: MoveId;
  ownUsed: boolean;
  claims: Claim[];
  clues: Clue[];
  nerves: number;
  suspicion: number;
  history: { question: string; answer: string; grade: Grade }[];
}

export type Grade = 'smooth' | 'shaky' | 'busted';

export interface Verdict {
  grade: Grade;
  /** first is the main reaction, a second person may pile on */
  reactions: { exec: ExecId; line: string; mood: Mood }[];
  /** change, roughly -20..+35 on a 0..100 scale */
  suspicion: number;
  /** change, roughly -20..+25 on a 0..100 scale */
  nerves: number;
  claims: Claim[];
  contradiction?: { claimId: string; line: string };
  usedClueIds: string[];
  /** plain one-line reason shown in the results, e.g. "You gave a number and stuck to it." */
  why: string;
  source: 'ai' | 'script';
}

export interface SpeechReport {
  answers: number;
  unanswered: number;
  spokenAnswers: number;
  wordsPerMinute: number | null;
  fillers: { word: string; count: number }[];
  longestPause: number | null;
  averageStart: number | null;
  /** 2-3 pieces of advice based on what they really said */
  notes: string[];
  strongest?: string;
  weakest?: string;
}

export interface Brain {
  init(): Promise<{ ai: boolean; voices: boolean; mic: 'browser' | 'server' | 'none' }>;
  /** Never rejects: falls back to a written deck. */
  getDeck(req: { mode: ModeId; floor: number; seed: number; claims: Claim[]; topic?: string; usedDeckIds: string[] }): Promise<Deck>;
  /** Never rejects: falls back to the local judge. */
  judge(input: AnswerInput): Promise<Verdict>;
  /**
   * A question about something they said earlier in THIS meeting, quoting it word for word, or null if nothing is worth quoting.
   * Used for the last question on floor 12 and in the Daily, so everybody meets their own words within two minutes.
   */
  followUp(req: { mode: ModeId; floor: number; seed: number; claims: Claim[]; answers: RunSummary['answers']; taken: ExecId[]; slide: number; clues: Clue[] }): Question | null;
  /** Audio for a line, or null when there is none. Never rejects. */
  voice(exec: ExecId, text: string, recorded?: string): Promise<Blob | string | null>;
  mic: {
    readonly available: boolean;
    start(onPartial: (text: string) => void): Promise<void>;
    stop(): Promise<string>;
    level(): number;
  };
  /** Right Meeting report, from measured data only. */
  report(answers: AnswerInput[]): Promise<SpeechReport>;
}

// ---------------------------------------------------------------- engine
export interface Engine {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly renderer: WebGLRenderer;
  init(canvas: HTMLCanvasElement, onProgress: (p: number, note: string) => void): Promise<void>;
  /** seconds, honours fixed-step capture mode */
  now(): number;
  onFrame(cb: (dt: number, t: number) => void): () => void;
  start(): void;

  setFloor(floor: number, theme: Theme, seconds?: number): void;
  setMode(mode: 'title' | 'walk' | 'seated' | 'cinematic'): void;
  /** freeze walking and looking while a paper or menu is open */
  setInputEnabled(on: boolean): void;
  teleport(spot: SpotId): void;
  glideTo(spot: SpotId, seconds: number): Promise<void>;
  lookAt(target: Look | HotspotId | null, seconds?: number): void;
  zone(): Zone;

  setSlide(canvas: HTMLCanvasElement): void;
  setPaper(id: HotspotId, canvas: HTMLCanvasElement | null): void;
  /** ids can be used; the ones in `bright` also glint from across the room */
  setHotspots(ids: HotspotId[], bright?: HotspotId[]): void;
  /** Object3D that seats/anchors refer to, e.g. "seat.marjorie" */
  anchor(name: string): Object3D | null;
  /** register a puppet so it gets character light, shadows and depth of field focus */
  addPuppet(object: Object3D, seat: string): void;

  /** 0..1 */
  setNerves(v: number): void;
  setSuspicion(v: number): void;
  powerCut(on: boolean): void;
  lightning(): void;
  lift: { open(): Promise<void>; close(): Promise<void>; ride(from: number, to: number, seconds?: number): Promise<void> };
  openBoardroom(open: boolean): Promise<void>;
  dragOut(): Promise<void>;

  on(event: 'hotspot:focus', cb: (id: HotspotId | null) => void): () => void;
  on(event: 'hotspot:use', cb: (id: HotspotId) => void): () => void;
  on(event: 'seat:near', cb: (near: boolean) => void): () => void;
  on(event: 'seat:use', cb: () => void): () => void;
  on(event: 'zone', cb: (z: Zone) => void): () => void;
  on(event: 'step', cb: (surface: 'carpet' | 'wood' | 'stone') => void): () => void;

  setQuality(q: 'auto' | 'low' | 'medium' | 'high'): void;
}

// ---------------------------------------------------------------- puppets
export interface Cast {
  load(engine: Engine): Promise<void>;
  update(dt: number, t: number): void;
  setMood(id: ExecId, mood: Mood): void;
  look(id: ExecId, target: Look): void;
  gesture(id: ExecId, g: Gesture): void;
  /** drives the mouth: from a live level if given, otherwise from the text */
  speak(id: ExecId, opts: { text: string; durationMs: number; level?: () => number }): { stop(): void };
  setPresent(ids: ExecId[]): void;
}

// ---------------------------------------------------------------- interface
export interface AnswerSession {
  on(event: 'submit', cb: (text: string) => void): void;
  on(event: 'move', cb: (id: MoveId) => void): void;
  on(event: 'mic', cb: (on: boolean) => void): void;
  /** first key press or mic press */
  on(event: 'start', cb: () => void): void;
  setText(text: string): void;
  /** what is in the box right now */
  text(): string;
  setMicLevel(v: number): void;
  /** put the mic button right when the mic starts or stops by itself; fires no event */
  setMic(on: boolean): void;
  setBusy(busy: boolean): void;
  /** 0..1, how unbearable the silence is */
  setSilence(v: number): void;
  setMoves(moves: { id: MoveId; available: boolean }[]): void;
  close(): void;
}

export interface Settings {
  volume: number; music: number; voices: boolean; captions: boolean; reducedMotion: boolean;
  quality: 'auto' | 'low' | 'medium' | 'high'; mic: boolean;
}

export interface RunSummary {
  mode: ModeId;
  floor: number;
  bestFloor: number;
  jobTitle: string;
  deckTitle: string;
  /** one entry per question answered this meeting */
  answers: { exec: ExecId; question: string; answer: string; grade: Grade; why: string }[];
  claims: Claim[];
  /** set when caught: written from their own words */
  caughtBecause?: string;
  /** the player's own best answer of the run, for the result cards */
  bestLine?: string;
  caughtBy?: ExecId;
  suspicion: number;
}

export interface Ui {
  init(root: HTMLElement): void;
  loading(p: number, note: string): void;
  title(data: { bestFloor: number; streak: number; dailyDone: boolean; dailyNumber: number; ai: boolean }): Promise<{ mode: ModeId; topic?: string }>;
  hideTitle(): void;

  /** which parts of the HUD are visible */
  hud(parts: { nerves?: boolean; suspicion?: boolean; clock?: boolean; notebook?: boolean; floor?: boolean }): void;
  setNerves(v: number): void;
  setSuspicion(v: number): void;
  setFloor(floor: number, jobTitle: string): void;
  /** seconds left before the meeting, or null */
  setClock(seconds: number | null, label?: string): void;
  /** one line that stays under the clock while exploring, e.g. "Clues 1 of 3, then sit down"; null hides it */
  setGoal(text: string | null): void;
  /** "Leave the building" in Settings; only offered while a run is on */
  onLeave(cb: () => void): void;
  /** interaction prompt, e.g. "E  Read the printer page" */
  prompt(text: string | null): void;
  /** short line of story or guidance */
  say(text: string, ms?: number): void;
  caption(speaker: Speaker | null, text: string): void;

  answer(opts: { exec: ExecId; question: string; mic: boolean; seconds: number; moves: { id: MoveId; available: boolean }[]; firstTime: boolean }): AnswerSession;
  /** the breathing ring; resolves with how well they followed it, 0..1. onPhase fires as each breath starts */
  breathe(onPhase?: (phase: 'in' | 'out') => void, rounds?: number): Promise<number>;

  /** rubber stamp after an answer, with the one-line reason */
  stamp(grade: Grade, why: string): void;

  notebook: {
    set(clues: Clue[], claims: Claim[]): void;
    write(item: Clue | Claim): void;
    /** now: the words that clash with it, shown beside the old line */
    contradict(claimId: string, now?: string): void;
    toggle(open?: boolean): void;
    readonly isOpen: boolean;
  };
  /** close-up of a found paper; resolves when dismissed */
  inspect(clue: Clue, paper: HTMLCanvasElement): Promise<void>;

  premise(deck: Deck, floor: number): Promise<void>;
  /** 'floor' = try this floor again (the main button when floor > 12), 'retry' = a new climb from floor 12 */
  caught(s: RunSummary): Promise<'floor' | 'retry' | 'title'>;
  promoted(s: RunSummary, nextFloor: number): Promise<'up' | 'title'>;
  ending(s: RunSummary): Promise<'retry' | 'title'>;
  dailyResult(s: RunSummary, info: { dailyNumber: number; streak: number }): Promise<'title'>;
  report(r: SpeechReport, s: RunSummary): Promise<'retry' | 'title'>;
  fade(to: number, seconds: number, colour?: string): Promise<void>;

  drawSlide(slide: Slide, canvas: HTMLCanvasElement, info: { deck: string; index: number; total: number }): void;
  drawPaper(clue: Clue, canvas: HTMLCanvasElement): void;

  settings(): Settings;
  onSettings(cb: (s: Settings) => void): void;
}

// ---------------------------------------------------------------- sound
export type SoundId =
  | 'step.carpet' | 'step.wood' | 'step.stone' | 'paper' | 'printer' | 'lift.ding' | 'lift.open' | 'lift.close' | 'lift.ride'
  | 'door' | 'chair' | 'pour' | 'sip' | 'pen' | 'projector' | 'cough' | 'stamp' | 'keys' | 'thunder' | 'coffee' | 'murmur'
  | 'ui.tick' | 'ui.open' | 'ui.close' | 'breath.in' | 'breath.out' | 'power.down' | 'power.up'
  | 'sting.smooth' | 'sting.shaky' | 'sting.contradiction' | 'sting.caught' | 'sting.promoted' | 'sting.clue';

export interface AudioDirector {
  /** call from the first click */
  unlock(): Promise<void>;
  setZone(zone: Zone, seconds?: number): void;
  setWeather(w: Theme['weather']): void;
  setNerves(v: number): void;
  setSilence(v: number): void;
  setSuspicion(v: number): void;
  play(id: SoundId, opts?: { at?: [number, number, number]; gain?: number; rate?: number }): void;
  music(cue: 'none' | 'title' | 'explore' | 'meeting' | 'caught' | 'promoted' | 'ending'): void;
  /** resolves its duration before playing so the mouth can match */
  speak(exec: Speaker, opts: { text: string; src?: Blob | string | null }): Promise<{ durationMs: number; level(): number; done: Promise<void>; stop(): void }>;
  listener(position: [number, number, number], forward: [number, number, number]): void;
  setVolumes(v: { volume: number; music: number; voices: boolean }): void;
}
