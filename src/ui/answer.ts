import type { AnswerSession, ExecId, MoveId } from '../contracts';
import { el, button, MOVES, NAMES, clamp01, touch } from './dom';

type Opts = { exec: ExecId; question: string; mic: boolean; seconds: number; moves: { id: MoveId; available: boolean }[]; firstTime: boolean };
type Events = { submit: (t: string) => void; move: (id: MoveId) => void; mic: (on: boolean) => void; start: () => void };

export class Answer implements AnswerSession {
  readonly root = el('section', 'wm-answer');
  private input = el('textarea', 'wm-input');
  private cbs: { [K in keyof Events]: Events[K][] } = { submit: [], move: [], mic: [], start: [] };
  private moveButtons = new Map<MoveId, HTMLButtonElement>();
  private micBtn: HTMLButtonElement | null = null;
  private meter = el('i');
  private silenceBar = el('i');
  private silenceText = el('span', '', 'They are waiting');
  private send: HTMLButtonElement;
  private micOn = false;
  private busy = false;
  private started = false;
  private closed = false;
  private born = performance.now();
  private tick: number;
  private hint: HTMLElement | null = null;

  constructor(opts: Opts, private onClose: () => void) {
    const head = el('div', 'wm-q', el('b', '', `${NAMES[opts.exec]} asks`), el('span', '', opts.question), this.silenceText);
    this.input.rows = 1;
    this.input.maxLength = 600;
    this.input.placeholder = touch() ? 'Tap and say something.' : 'Just start typing. Enter to say it.';
    this.input.setAttribute('aria-label', 'Your answer');
    this.input.addEventListener('input', () => this.begin());
    // keys typed in the box are ours: keep them away from walking controls
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' || e.key === 'Escape') return;
      this.key(e);
      e.stopPropagation();
    });
    this.send = button('wm-btn wm-say', 'Say it', () => this.submit());

    const row = el('div', 'wm-line', this.input);
    if (opts.mic) {
      this.micBtn = button('wm-mic', el('span', '', 'Mic'), () => this.toggleMic());
      this.micBtn.title = 'Speak your answer (Alt+M)';
      this.micBtn.setAttribute('aria-pressed', 'false');
      this.micBtn.append(el('span', 'wm-level', this.meter));
      row.append(this.micBtn);
    }
    row.append(this.send);

    const moves = el('div', 'wm-moves');
    MOVES.forEach((m, i) => {
      const b = button('wm-move', el('kbd', '', String(i + 1)), () => this.move(m.id));
      b.append(el('b', '', m.label), el('small', '', m.hint));
      this.moveButtons.set(m.id, b);
      moves.append(b);
    });
    this.setMoves(opts.moves);

    this.root.append(el('div', 'wm-paper wm-slip', el('div', 'wm-bar wm-silencebar', this.silenceBar), head, row, moves));
    if (opts.firstTime) {
      this.hint = el('div', 'wm-sticky wm-help', touch()
        ? 'Type anything and send it. The four tabs are your moves.'
        : 'Type anything, press Enter. Empty box: keys 1–4 are your moves (or Alt + number).');
      this.root.prepend(this.hint);
      this.root.addEventListener('pointerdown', () => this.dropHint());
    }
    this.tick = window.setInterval(() => {
      if (this.busy) return;
      const s = Math.floor((performance.now() - this.born) / 1000);
      this.silenceText.textContent = this.started ? 'You are talking' : `Silence ${s}s`;
    }, 250);
    window.addEventListener('keydown', this.key);
    // on a phone, wait for a tap so the keyboard does not cover the room unasked
    if (!touch()) requestAnimationFrame(() => this.focus());
  }

  focus() { if (!this.closed && !this.busy) this.input.focus({ preventScroll: true }); }
  private refocus() { if (!touch()) this.focus(); }

  private dropHint() { this.hint?.remove(); this.hint = null; }

  private key = (e: KeyboardEvent) => {
    this.dropHint();
    if (this.closed || this.busy || this.root.closest('[inert]') || document.querySelector('.wm-modal, .wm-breathe')) return;
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
    if (n && (e.altKey || this.input.value === '') && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (!e.repeat) this.move(MOVES[Number(n) - 1].id);
    } else if (e.altKey && e.code === 'KeyM' && this.micBtn) {
      e.preventDefault();
      this.toggleMic();
    } else if (e.key === 'Enter' && !e.shiftKey && (e.target === this.input || e.target === document.body)) {
      e.preventDefault();
      if (!e.repeat) this.submit();
    } else if (e.target === document.body && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      this.input.focus(); // focus moves first, so the letter still lands in the box
    }
  };
  private begin() {
    if (this.started) return;
    this.started = true;
    for (const cb of this.cbs.start) cb();
  }
  private submit() {
    const t = this.input.value.trim();
    if (!t || this.busy || this.closed) return;
    for (const cb of this.cbs.submit) cb(t);
  }
  private move(id: MoveId) {
    const b = this.moveButtons.get(id);
    if (!b || b.disabled || this.busy || this.closed) return;
    for (const cb of this.cbs.move) cb(id);
    this.refocus();
  }
  private toggleMic(on = !this.micOn) {
    if (this.busy || this.closed || on === this.micOn) return;
    this.micOn = on;
    this.micBtn?.classList.toggle('on', on);
    this.micBtn?.setAttribute('aria-pressed', String(on));
    if (on) this.begin(); else this.setMicLevel(0);
    for (const cb of this.cbs.mic) cb(on);
    this.refocus();
  }

  on(event: 'submit', cb: (text: string) => void): void;
  on(event: 'move', cb: (id: MoveId) => void): void;
  on(event: 'mic', cb: (on: boolean) => void): void;
  on(event: 'start', cb: () => void): void;
  on(event: keyof Events, cb: any): void { this.cbs[event].push(cb); }

  text() { return this.input.value; }
  setText(text: string) { this.input.value = text; this.input.scrollTop = this.input.scrollHeight; }
  setMic(on: boolean) {
    this.micOn = on;
    this.micBtn?.classList.toggle('on', on);
    this.micBtn?.setAttribute('aria-pressed', String(on));
    if (!on) this.setMicLevel(0);
  }
  setMicLevel(v: number) { this.meter.style.height = `${clamp01(v) * 100}%`; }
  setBusy(busy: boolean) {
    this.busy = busy;
    this.input.readOnly = busy;
    this.send.disabled = busy;
    this.root.classList.toggle('busy', busy);
    if (busy) this.silenceText.textContent = 'They are thinking about it…';
    else this.refocus();
  }
  setSilence(v: number) {
    const s = clamp01(v);
    this.silenceBar.style.width = `${s * 100}%`;
    this.root.classList.toggle('dire', s > 0.7);
  }
  setMoves(moves: { id: MoveId; available: boolean }[]) {
    for (const [id, b] of this.moveButtons) b.disabled = !moves.find((m) => m.id === id)?.available;
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.tick);
    window.removeEventListener('keydown', this.key);
    this.root.remove();
    this.onClose();
  }
}
