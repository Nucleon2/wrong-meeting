import type { AudioDirector, Brain, Cast, Engine, ExecId, Mood, Speaker, Ui } from '../contracts';

export interface Parts { engine: Engine; cast: Cast; ui: Ui; brain: Brain; audio: AudioDirector }
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** One spoken line: voice, mouth, caption, camera. Can be skipped, never hangs. */
export class Talk {
  private voices = new Map<string, Promise<Blob | string | null>>();
  private skip: (() => void) | null = null;
  constructor(private p: Parts) {
    let lettered = -1e9;
    addEventListener('keydown', (e) => { if (e.key.length === 1 && e.key !== ' ') lettered = performance.now(); }, true);
    const go = (e: Event) => {
      if (!this.skip) return;
      if (e instanceof KeyboardEvent && !['Enter', ' ', 'Escape'].includes(e.key)) return;
      if (e.target instanceof HTMLElement && e.target.closest('button,textarea,input,a')) return;
      // A space in the middle of a sentence is typing, not "skip".
      if (e instanceof KeyboardEvent && e.key === ' ' && performance.now() - lettered < 700) return;
      this.skip();
    };
    addEventListener('keydown', go); addEventListener('pointerdown', go);
  }
  prepare(exec: ExecId, text: string, recorded?: string) {
    const key = exec + text;
    if (!this.voices.has(key)) this.voices.set(key, this.p.brain.voice(exec, text, recorded).catch(() => null));
    return this.voices.get(key)!;
  }
  async say(exec: ExecId, text: string, mood: Mood, opts: { recorded?: string; hold?: boolean; skippable?: boolean; shown?: () => void; began?: () => void } = {}) {
    const { engine, cast, ui, audio } = this.p;
    cast.setMood(exec, mood);
    cast.look(exec, 'player');
    engine.lookAt(exec, 0.9);
    const src = ui.settings().voices ? await Promise.race([this.prepare(exec, text, opts.recorded), wait(2500).then(() => null)]) : null;
    this.voices.delete(exec + text);
    ui.caption(exec, text);
    opts.shown?.();
    const voice = await audio.speak(exec, { text, src }).catch(() => null);
    const ms = voice?.durationMs ?? 900 + text.length * 55;
    opts.began?.();
    const mouth = cast.speak(exec, { text, durationMs: ms, level: voice ? () => voice.level() : undefined });
    await Promise.race([
      voice ? voice.done : wait(ms), wait(ms + 1500),
      new Promise<void>((r) => { if (opts.skippable !== false) setTimeout(() => (this.skip = r), 350); }),
    ]);
    this.skip = null;
    voice?.stop(); mouth.stop();
    if (!opts.hold) { await wait(260); ui.caption(null, ''); }
  }
  /** Cuts the current line short. */
  hush() { this.skip?.(); }
  /** Asks a question and comes back early, so the answer can start while the last words are still in the air. */
  async ask(exec: ExecId, text: string, mood: Mood, recorded?: string): Promise<{ done: Promise<void>; typed: () => string }> {
    // Eager people start typing the moment they see the question. Keep those letters and open the box at once.
    // Typing that began during the previous line belongs to that line, so it is let go.
    let early = '', shown = false, stray = 0, eager!: () => void;
    const first = new Promise<void>((r) => (eager = r));
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.wm-modal, .wm-breathe')) return;
      if (e.target instanceof HTMLElement && e.target.closest('textarea,input,button')) return;
      if (!early && (!shown || performance.now() - stray < 400)) { if (e.key.length === 1) stray = performance.now(); return; }
      if (e.key === 'Backspace') early = early.slice(0, -1);
      else if (e.key.length === 1 && (early || e.key !== ' ')) early += e.key;
      else return;
      e.preventDefault(); e.stopImmediatePropagation(); eager();
    };
    addEventListener('keydown', key, true);
    const typed = () => { removeEventListener('keydown', key, true); const t = early; early = ''; return t; };
    let began!: () => void;
    const start = new Promise<void>((r) => (began = r));
    const done = this.say(exec, text, mood, { recorded, hold: true, began, shown: () => { shown = true; } });
    await Promise.race([start.then(() => wait(1700)), done, first]);
    return { done, typed };
  }
  /** Somebody without a puppet: the narrator, or Harlow in the doorway behind you. */
  async offstage(speaker: Speaker, text: string, recorded?: string) {
    const { ui, audio } = this.p;
    ui.caption(speaker, text);
    const voice = recorded && ui.settings().voices ? await audio.speak(speaker, { text, src: recorded }).catch(() => null) : null;
    const ms = Math.max(voice?.durationMs ?? 0, 1100 + text.length * 48);
    await Promise.race([wait(ms), new Promise<void>((r) => setTimeout(() => (this.skip = r), 350))]);
    this.skip = null; voice?.stop();
    ui.caption(null, ''); await wait(250);
  }
  async narrate(text: string, ms = 900 + text.length * 48) {
    this.p.ui.caption('narrator', text);
    await Promise.race([wait(ms), new Promise<void>((r) => setTimeout(() => (this.skip = r), 350))]);
    this.skip = null;
    this.p.ui.caption(null, '');
  }
}
