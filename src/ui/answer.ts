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
  private frozen = false;
  private pending: string | null = null;
  /** a lone 1..4 is a move, unless the question is asking for a number */
  private numeric: boolean;

  constructor(opts: Opts, private onClose: () => void) {
    const head = el('div', 'wm-q', el('b', '', `${NAMES[opts.exec]} asks`), el('span', '', opts.question), this.silenceText);
    this.numeric = /how many|how much|how long|\bwhen\b|what year|\bcost|\bprice|\bspend|\btotal|percent/i.test(opts.question);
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
      this.micBtn = button('wm-mic', micIcon(), () => this.toggleMic());
      this.micBtn.append(el('span', '', 'Mic'));
      this.micBtn.setAttribute('aria-label', 'Microphone');
      this.micBtn.title = 'Speak your answer (Alt+M)';
      this.micBtn.setAttribute('aria-pressed', 'false');
      this.micBtn.append(el('span', 'wm-level', this.meter));
      row.append(this.micBtn);
    }
    row.append(this.send);

    const moves = el('div', 'wm-moves');
    MOVES.forEach((m, i) => {
      const b = button('wm-move', el('kbd', '', `F${i + 1}`), () => this.move(m.id));
      b.title = this.numeric ? `F${i + 1}` : `F${i + 1}, or type ${i + 1} and press Enter`;
      b.append(el('b', '', m.label), el('small', '', m.hint));
      this.moveButtons.set(m.id, b);
      moves.append(b);
    });
    this.setMoves(opts.moves);

    this.root.append(el('div', 'wm-paper wm-slip', el('div', 'wm-bar wm-silencebar', this.silenceBar), head, row, moves));
    if (opts.firstTime) {
      this.hint = el('div', 'wm-sticky wm-help', touch()
        ? 'Type anything and send it. The four tabs are your moves.'
        : this.numeric
          ? 'Type anything, press Enter. Moves: click one, or press F1–F4.'
          : 'Type anything, press Enter. Moves: click, F1–F4, or a lone 1–4 then Enter.');
      this.root.prepend(this.hint);
      this.root.addEventListener('pointerdown', () => this.dropHint());
    }
    this.tick = window.setInterval(() => {
      if (this.busy) return;
      const s = Math.floor((performance.now() - this.born) / 1000);
      this.silenceText.textContent = this.started && (this.micOn || this.input.value.trim()) ? 'You are talking' : `Silence ${s}s`;
    }, 250);
    window.addEventListener('keydown', this.key);
    // on a phone, wait for a tap so the keyboard does not cover the room unasked
    if (!touch()) requestAnimationFrame(() => this.focus());
  }

  focus() { if (!this.closed && !this.busy && !this.frozen && !document.querySelector('.wm-breathe')) this.input.focus({ preventScroll: true }); }
  freeze(on: boolean) {
    this.frozen = on;
    this.root.inert = on;
    if (on) { this.input.blur(); return; }
    if (this.pending !== null) { this.setText(this.pending); this.pending = null; }
    this.refocus();
  }
  private refocus() { if (!touch()) this.focus(); }

  private dropHint() { this.hint?.remove(); this.hint = null; }

  private key = (e: KeyboardEvent) => {
    this.dropHint();
    if (this.closed || this.busy || this.root.closest('[inert]') || document.querySelector('.wm-modal, .wm-breathe')) return;
    const f = /^F([1-4])$/.exec(e.key)?.[1];
    if (f && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (!e.repeat) this.move(MOVES[Number(f) - 1].id);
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
    if (!t || this.busy || this.closed || this.frozen) return;
    if (!this.numeric && /^[1-4]$/.test(t)) {
      this.input.value = ''; // the digit chose a move, it is not something they said
      this.move(MOVES[Number(t) - 1].id);
      return;
    }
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
  setText(text: string) {
    if (this.frozen) { this.pending = text; return; }
    this.input.value = text; this.input.scrollTop = this.input.scrollHeight;
    if (text && text !== '...') this.begin();
  }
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

function micIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8 21h8');
  svg.append(path);
  return svg;
}
