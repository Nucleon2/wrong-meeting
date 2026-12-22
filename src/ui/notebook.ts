import type { Claim, Clue } from '../contracts';
import { el, button, keyed } from './dom';

const isClaim = (i: Clue | Claim): i is Claim => 'topic' in i;

export class Notebook {
  readonly root = el('aside', 'wm-pad');
  readonly tab: HTMLButtonElement;
  private list = el('div', 'wm-padbody');
  private clues: Clue[] = [];
  private claims: Claim[] = [];
  private fresh = new Set<string>();
  private open = false;
  private peek = el('div', 'wm-peek');
  private beat: { bad?: Claim; now?: string; lines: string[]; head: string } | null = null;
  private noteTimer = 0;
  onSound: (open: boolean) => void = () => {};

  constructor() {
    this.tab = button('wm-padtab', 'Notebook', () => this.toggle());
    this.tab.append(el('kbd', '', 'Tab'));
    this.root.append(el('header', '', el('b', '', 'My notes'), button('wm-x', keyed('Close', 'Tab'), () => this.toggle(false))), this.list);
    this.root.inert = true;
    this.render();
  }
  get isOpen() { return this.open; }
  elements() { return [this.root, this.tab, this.peek]; }

  set(clues: Clue[], claims: Claim[]) {
    this.clues = [...clues];
    this.claims = claims.map((c) => ({ ...c }));
    this.fresh.clear();
    this.hidePeek();
    this.render();
  }
  write(item: Clue | Claim) {
    if (isClaim(item)) {
      const i = this.claims.findIndex((c) => c.id === item.id);
      if (i < 0) this.claims.push({ ...item }); else this.claims[i] = { ...item };
    } else if (!this.clues.some((c) => c.id === item.id)) this.clues.push(item);
    this.fresh.add(item.id);
    this.render();
    this.show(isClaim(item) ? item.text : item.note);
  }
  contradict(claimId: string, now?: string) {
    const c = this.claims.find((x) => x.id === claimId);
    if (!c) return;
    c.status = 'contradicted';
    this.fresh.add(claimId);
    this.render();
    this.showContradiction(c, now);
  }
  toggle(open = !this.open) {
    if (open === this.open) return;
    this.open = open;
    this.root.classList.toggle('open', open);
    this.root.inert = !open;
    if (open) this.hidePeek();
    this.onSound(open);
    if (!open) this.fresh.clear();
  }
  /** A corner of the yellow pad comes up and the line writes itself. Never takes input. */
  private show(text: string) {
    // the two lines that clash are already side by side: nothing else belongs there
    if (this.open || this.beat?.now) return;
    this.beat ??= { head: 'Written down', lines: [] };
    this.beat.lines = [...this.beat.lines.filter((l) => l !== text), text].slice(-2);
    this.paint(this.beat.bad ? 3400 : 2500);
  }
  private showContradiction(old: Claim, now?: string) {
    if (this.open) return;
    // without the exact words, the line that replaces it is written straight after and lands beside it
    this.beat = { head: 'That doesn’t match', bad: old, now, lines: now ? [now] : [] };
    this.paint(3400);
  }
  private paint(ms: number) {
    const b = this.beat!;
    const ink = (t: string) => { const s = el('span', 'wm-ink', t); s.style.setProperty('--chars', String(t.length)); return s; };
    const written = b.lines.map((t) => el('p', 'writing', ink(t)));
    this.peek.replaceChildren(el('b', 'wm-peekhead', b.head), b.bad
      ? el('div', 'wm-versus',
          el('div', '', el('small', '', `Floor ${b.bad.floor} you said`), el('p', 'old', ink(b.bad.text))),
          written.length ? el('div', '', el('small', '', 'Now'), ...written.slice(-1)) : null)
      : el('div', '', ...written));
    this.peek.classList.toggle('bad', !!b.bad);
    this.peek.classList.add('show');
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => this.hidePeek(), ms);
  }
  private hidePeek() {
    clearTimeout(this.noteTimer);
    this.peek.classList.remove('show');
    this.beat = null;
  }
  private line(id: string, text: string, meta: string, cls = '') {
    const t = el('span', 'wm-ink', text);
    const p = el('p', cls, t, meta ? el('small', '', meta) : null);
    if (this.fresh.has(id)) { p.classList.add('writing'); t.style.setProperty('--chars', String(text.length)); }
    return p;
  }
  private render() {
    this.list.replaceChildren(
      el('h4', '', 'Things I found'),
      ...(this.clues.length ? this.clues.map((c) => this.line(c.id, c.note, c.title)) : [this.line('', 'Nothing yet. Look around.', '', 'empty')]),
      el('h4', '', 'Things I have said'),
      ...(this.claims.length
        ? this.claims.map((c) => this.line(c.id, c.text,
            `floor ${c.floor}${c.status === 'contradicted' ? ' · they noticed' : c.status === 'kept' ? ' · kept it' : c.kind === 'promise' ? ' · I promised' : ''}`, c.status))
        : [this.line('', 'Nothing. Good.', '', 'empty')]),
    );
  }
}
