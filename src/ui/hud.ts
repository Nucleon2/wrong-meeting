import { el, clamp01 } from './dom';

/** Heart trace, visitor form, floor badge and wall clock. */
export class Hud {
  readonly root = el('div', 'wm-hud');
  private trace = el('canvas');
  private bpm = el('b', '', '72');
  private nervesBox = el('div', 'wm-paper wm-nerves');
  private susBox = el('div', 'wm-paper wm-sus');
  private ticks: HTMLElement[] = [];
  private susWord = el('em', '', 'no concerns');
  private clock = el('div', 'wm-paper wm-clock');
  private floor = el('div', 'wm-paper wm-floor');
  private goal = el('div', 'wm-paper wm-goal');
  private parts = { nerves: false, suspicion: false, clock: false, floor: false };
  private hasClock = false;
  private nerves = 0;
  private phase = 0;
  private x = 0;
  private lastY = 0;
  private last = 0;
  reduced = false;

  constructor() {
    this.trace.width = 220; this.trace.height = 56;
    this.nervesBox.append(el('div', 'wm-cap', el('span', '', 'Nerves'), el('span', '', this.bpm, ' bpm')), this.trace);
    const boxes = el('div', 'wm-ticks');
    for (let i = 0; i < 10; i++) { const t = el('i'); this.ticks.push(t); boxes.append(t); }
    this.susBox.append(el('div', 'wm-cap', el('span', '', 'Security · visitor check'), el('span', '', 'VP-2')), boxes, el('div', 'wm-verdict', 'Guard: ', this.susWord));
    this.goal.hidden = true;
    this.goal.setAttribute('aria-live', 'polite');
    this.root.append(this.nervesBox, this.susBox, el('div', 'wm-topmid', this.clock, this.goal), this.floor);
    this.apply();
    requestAnimationFrame(this.draw);
  }
  show(p: Partial<typeof this.parts>) { Object.assign(this.parts, p); this.apply(); }
  private apply() {
    this.nervesBox.hidden = !this.parts.nerves;
    this.susBox.hidden = !this.parts.suspicion;
    this.floor.hidden = !this.parts.floor;
    this.clock.hidden = !(this.parts.clock && this.hasClock);
  }
  setNerves(v: number) { this.nerves = clamp01(v); this.nervesBox.classList.toggle('high', this.nerves > 0.65); }
  setSuspicion(v: number) {
    const s = clamp01(v);
    const n = Math.round(s * 10);
    this.ticks.forEach((t, i) => t.classList.toggle('on', i < n));
    this.susWord.textContent = s < 0.2 ? 'no concerns' : s < 0.45 ? 'having a look' : s < 0.7 ? 'taking notes' : s < 0.9 ? 'on the radio' : 'on his way up';
    this.susBox.classList.toggle('high', s >= 0.7);
  }
  setGoal(text: string | null) {
    this.goal.textContent = text ?? '';
    this.goal.hidden = !text;
  }
  setFloor(floor: number, job: string) {
    this.floor.replaceChildren(el('b', '', `Floor ${floor}`), el('span', '', job));
  }
  setClock(seconds: number | null, label = 'Meeting starts in') {
    this.hasClock = seconds != null;
    if (seconds != null) {
      const s = Math.max(0, Math.ceil(seconds));
      this.clock.replaceChildren(el('span', '', label), el('b', '', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`));
      this.clock.classList.toggle('high', s <= 10);
    }
    this.apply();
  }
  private draw = (t: number) => {
    requestAnimationFrame(this.draw);
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    if (this.nervesBox.hidden) return;
    const g = this.trace.getContext('2d')!;
    const { width: w, height: h } = this.trace;
    const rate = 68 + this.nerves * 82;
    const bpm = String(Math.round(rate));
    if (this.bpm.textContent !== bpm) this.bpm.textContent = bpm;
    const steps = Math.max(1, Math.round(dt * 90));
    for (let i = 0; i < steps; i++) {
      this.phase = (this.phase + (rate / 60) * (dt / steps)) % 1;
      const p = this.phase;
      const beat = p < 0.06 ? -p * 3 : p < 0.12 ? (p - 0.09) * 30 : p < 0.18 ? (0.18 - p) * 14 : p > 0.35 && p < 0.55 ? Math.sin((p - 0.35) * 5 * Math.PI) * 0.18 : 0;
      const y = h * 0.62 - beat * h * (0.38 + this.nerves * 0.14);
      const nx = this.x + dt * 70 / steps;
      g.clearRect(this.x + 1, 0, 14, h);
      g.strokeStyle = this.nerves > 0.65 ? '#C8402F' : '#17352B';
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(this.x, this.lastY || y); g.lineTo(nx, y); g.stroke();
      this.x = nx >= w ? 0 : nx;
      this.lastY = nx >= w ? 0 : y;
    }
  };
}
