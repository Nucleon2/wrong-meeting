import type { Spoken } from './report.ts';
import { similarity, wordsOf, normalise } from './text.ts';

interface RecognitionLike {
  continuous: boolean; interimResults: boolean; lang: string; maxAlternatives: number;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;
const Recognition = (): RecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Listens to the player. Uses the browser's own recognition when it works and shows words as they come.
 * Records at the same time, so if recognition is missing or fails the recording goes to api/listen.
 */
export class Mic {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private samples: Float32Array<ArrayBuffer> = new Float32Array(1024);
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recognition: RecognitionLike | null = null;
  private finalText = '';
  private interim = '';
  private running = false;
  private meter = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private floorLevel = 0.01;
  private firstVoice = 0;
  private lastVoice = 0;
  private pause = 0;
  private recognitionBroken = false;
  /** every spoken answer, newest last */
  readonly log: Spoken[] = [];
  serverListens = false;
  private ending: { done: boolean; text: Promise<string> } | null = null;

  /** What the last stop() heard, for an answer that was sent before the words were ready. Can be asked once. */
  async late(): Promise<string> {
    const e = this.ending;
    this.ending = null;
    if (!e || e.done) return '';
    return Promise.race([e.text.catch(() => ''), wait(4500).then(() => '')]);
  }

  get mode(): 'browser' | 'server' | 'none' {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'none';
    if (Recognition() && !this.recognitionBroken) return 'browser';
    return this.serverListens && typeof MediaRecorder !== 'undefined' ? 'server' : 'none';
  }
  get available(): boolean { return this.mode !== 'none'; }

  level(): number { return this.running ? this.meter : 0; }

  async start(onPartial: (text: string) => void): Promise<void> {
    if (this.running) return;
    if (!this.available) throw new Error('No microphone here. Typing always works.');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.running = true;
    this.ending = null;
    this.finalText = ''; this.interim = ''; this.chunks = [];
    this.firstVoice = 0; this.lastVoice = 0; this.pause = 0; this.floorLevel = 0.01;
    this.listenToLevel(onPartial);

    if (this.serverListens && typeof MediaRecorder !== 'undefined') {
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t));
      try {
        this.recorder = new MediaRecorder(this.stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 24000 });
        this.recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
        this.recorder.start(500);
      } catch { this.recorder = null; }
    }
    const Ctor = Recognition();
    if (Ctor && !this.recognitionBroken) {
      const r = new Ctor();
      r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US';
      r.onresult = (e) => {
        this.interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const piece = e.results[i][0].transcript;
          if (e.results[i].isFinal) this.finalText = `${this.finalText} ${piece}`.trim();
          else this.interim += piece;
        }
        onPartial(this.current());
      };
      r.onerror = (e) => { if (!['no-speech', 'aborted'].includes(e.error)) this.recognitionBroken = true; };
      // Chrome stops by itself after a silence. Keep going until we are told to stop.
      r.onend = () => { if (this.running && !this.recognitionBroken && this.recognition === r) { try { r.start(); } catch { /* already starting */ } } };
      this.recognition = r;
      try { r.start(); } catch { this.recognitionBroken = true; }
    }
  }

  stop(): Promise<string> {
    if (!this.running) return this.ending?.text ?? Promise.resolve(this.current());
    this.running = false;
    const text = this.finish();
    const ending = { done: false, text };
    this.ending = ending;
    void text.catch(() => '').then(() => { ending.done = true; });
    return text;
  }

  private async finish(): Promise<string> {
    if (this.timer) clearInterval(this.timer);
    const r = this.recognition;
    if (r) {
      const ended = new Promise<void>((done) => { r.onend = () => done(); });
      try { r.stop(); } catch { /* not running */ }
      // the last words often arrive just after stop
      await Promise.race([ended, wait(this.interim ? 900 : 350)]);
      this.recognition = null;
    }
    let text = this.current();
    const heard = this.firstVoice > 0;
    const blob = await this.finishRecording();
    if (!text && heard && blob && blob.size > 1200 && this.serverListens) text = await this.askServer(blob);
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.context?.close().catch(() => undefined);
    this.stream = null; this.context = null; this.analyser = null; this.recorder = null; this.meter = 0;
    if (text) {
      const seconds = heard ? (this.lastVoice - this.firstVoice) / 1000 : 0;
      this.log.push({ text, speakingSeconds: seconds, longestPause: heard && this.pause >= 0.25 ? this.pause : heard ? 0 : null, words: wordsOf(normalise(text)).length });
      if (this.log.length > 60) this.log.shift();
    }
    return text;
  }

  /** the measurement that belongs to an answer, if it was spoken */
  measured(text: string): Spoken | undefined {
    for (let i = this.log.length - 1; i >= 0; i--) {
      const s = this.log[i];
      if (s.text === text || similarity(s.text, text) > 0.75) return s;
    }
    return undefined;
  }

  private current(): string { return `${this.finalText} ${this.interim}`.replace(/\s+/g, ' ').trim(); }

  private listenToLevel(onPartial: (text: string) => void): void {
    const context = new AudioContext();
    this.context = context;
    void context.resume().catch(() => undefined);
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 1024;
    context.createMediaStreamSource(this.stream!).connect(this.analyser);
    let voiced = 0, hinted = false;
    this.timer = setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(this.samples);
      let sum = 0;
      for (const v of this.samples) sum += v * v;
      const rms = Math.sqrt(sum / this.samples.length);
      this.meter = this.meter * 0.55 + Math.min(1, rms * 9) * 0.45;
      const speaking = rms > Math.max(0.012, this.floorLevel * 2.6);
      if (!speaking) this.floorLevel = this.floorLevel * 0.95 + rms * 0.05;
      const now = performance.now();
      // two samples in a row, so a click is not speech
      voiced = speaking ? voiced + 1 : 0;
      if (voiced >= 2) {
        if (!this.firstVoice) this.firstVoice = now - 80;
        else this.pause = Math.max(this.pause, (now - 80 - this.lastVoice) / 1000);
        this.lastVoice = now;
        // somebody is talking but no words have come yet: show that we hear it
        if (!hinted && now - this.firstVoice > 700 && !this.current()) { hinted = true; onPartial('...'); }
      }
    }, 40);
  }

  private finishRecording(): Promise<Blob | null> {
    const rec = this.recorder;
    if (!rec || rec.state === 'inactive') return Promise.resolve(null);
    return new Promise((done) => {
      const give = () => done(this.chunks.length ? new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' }) : null);
      rec.onstop = give;
      setTimeout(give, 800);
      try { rec.stop(); } catch { give(); }
    });
  }

  private async askServer(blob: Blob): Promise<string> {
    try {
      const res = await fetch('/api/listen', { method: 'POST', headers: { 'content-type': blob.type.split(';')[0] || 'audio/webm' }, body: blob, signal: AbortSignal.timeout(9000) });
      if (!res.ok) return '';
      const data = (await res.json()) as { text?: string };
      return (data.text ?? '').trim();
    } catch { return ''; }
  }
}
