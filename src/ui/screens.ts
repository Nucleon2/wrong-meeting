import type { Clue, Deck, ModeId, RunSummary, SpeechReport, ExecId } from '../contracts';
import { el, button, NAMES, typing, keyed } from './dom';

export const masthead = () => el('header', 'wm-masthead',
  el('h1', '', el('span', '', 'Wrong'), el('span', '', 'Meeting')),
  el('p', '', 'For everyone whose mind goes blank when the room turns to look at them.'));

/**
 * A modal sheet laid over the scene. Resolves once. `keys` handles shortcuts;
 * arrows move between buttons, Tab stays native and focus starts on the primary.
 */
export function modal<T>(host: HTMLElement, cls: string, build: (done: (v: T) => void) => { node: Node[]; keys?: (e: KeyboardEvent) => void; focus?: HTMLElement }, onOpen?: () => void): { done: (v: T) => void; close: () => void; promise: Promise<T>; root: HTMLElement } {
  const root = el('div', `wm-modal ${cls}`);
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  let finish!: (v: T) => void;
  const promise = new Promise<T>((r) => { finish = r; });
  const born = performance.now();
  // Result screens arrive while people are still typing an answer: give them longer before a key counts.
  const hold = /wm-(title|premise|inspect|settingsmodal)/.test(cls) ? 250 : 800;
  let over = false;
  /** take the sheet away without answering it */
  const close = () => {
    over = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
  };
  const done = (v: T) => {
    if (over) return;
    close();
    finish(v);
  };
  const built = build(done);
  const sheet = el('div', 'wm-sheet', ...built.node);
  root.append(sheet);
  const onKey = (e: KeyboardEvent) => {
    // only the topmost sheet listens
    const all = host.querySelectorAll('.wm-modal');
    if (all[all.length - 1] !== root) return;
    // a key still held from the game (E, Enter) must not dismiss the sheet by itself
    if (e.repeat || performance.now() - born < hold) { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); e.stopPropagation(); return; }
    const t = e.target as HTMLElement;
    if (e.key.startsWith('Arrow') && !typing(t) && !(t instanceof HTMLInputElement) && !(t instanceof HTMLSelectElement)) {
      const items = [...root.querySelectorAll<HTMLElement>('button:not(:disabled)')];
      if (items.length) {
        const i = items.indexOf(document.activeElement as HTMLElement);
        const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
        items[(i + d + items.length) % items.length].focus();
        e.preventDefault();
      }
    } else built.keys?.(e);
    e.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  host.append(root);
  onOpen?.();
  requestAnimationFrame(() => (built.focus ?? root.querySelector<HTMLElement>('button, textarea'))?.focus({ preventScroll: true }));
  return { done, close, promise, root };
}

const enter = (e: KeyboardEvent) => e.key === 'Enter' && !(e.target instanceof HTMLButtonElement);

export function titleScreen(host: HTMLElement, data: { bestFloor: number; streak: number; dailyDone: boolean; dailyNumber: number; ai: boolean }, openSettings: () => void) {
  return modal<{ mode: ModeId; topic?: string }>(host, 'wm-title', (done) => {
    const badge = el('div', 'wm-badge',
      el('div', 'wm-clip'),
      el('div', 'wm-badgehead', el('b', '', 'HELLO'), el('span', '', 'my name is')),
      el('div', 'wm-badgename', el('s', '', 'J. Harlow')),
      el('div', 'wm-badgefoot', 'Vantage & Pell · Visitor'));
    const main = el('div', 'wm-titlemain');
    const note = data.bestFloor > 0 ? `Highest floor reached: ${data.bestFloor}` : 'First visit? Start with The Climb.';
    const choice = (n: number, name: string, sub: string, go: () => void) => {
      const b = button('wm-choice', el('kbd', '', String(n)), go);
      b.append(el('b', '', name), el('small', '', sub));
      return b;
    };
    const right = () => {
      const ta = el('textarea');
      ta.rows = 4; ta.maxLength = 1200;
      ta.placeholder = 'e.g. “Interview for a summer internship” or “My viva on soil erosion”. Paste notes if you like.';
      ta.setAttribute('aria-label', 'Your real presentation or interview topic');
      const go = () => { if (ta.value.trim()) done({ mode: 'right', topic: ta.value.trim() }); else ta.focus(); };
      const back = () => { main.replaceChildren(...home); (main.querySelector('button') as HTMLElement)?.focus(); };
      main.replaceChildren(el('div', 'wm-paper wm-index',
        el('h2', '', 'What are you really walking into?'),
        el('p', '', 'The same four people will ask you about it.'), ta,
        el('div', 'wm-actions', button('wm-btn', keyed('Walk in', 'Enter'), go), button('wm-btn ghost', keyed('Back', 'Esc'), back))));
      topic = { go, back, ta };
      ta.focus();
    };
    let topic: { go: () => void; back: () => void; ta: HTMLTextAreaElement } | null = null;
    const home: Node[] = [
      el('nav', 'wm-choices',
        choice(1, 'The Climb', 'Bluff your way to floor 40', () => done({ mode: 'climb' })),
        choice(2, 'Daily Meeting', `No. ${data.dailyNumber} · ${data.dailyDone ? 'done today' : 'same for everyone'}${data.streak ? ` · ${data.streak} day streak` : ''}`, () => done({ mode: 'daily' })),
        choice(3, 'Right Meeting', 'Practise your real one', right)),
      el('div', 'wm-titlefoot',
        el('span', '', note),
        el('span', '', data.ai ? 'The executives are listening live.' : 'Offline: the executives are working from a script.'),
        button('wm-link', keyed('Settings', 'Esc'), openSettings)),
    ];
    main.append(...home);
    return {
      node: [
        masthead(),
        el('div', 'wm-titlerow', badge, main),
      ],
      keys: (e) => {
        if (topic?.ta.isConnected) {
          if (e.key === 'Escape') { e.preventDefault(); topic.back(); topic = null; }
          else if (e.key === 'Enter' && !e.shiftKey && e.target === topic.ta) { e.preventDefault(); topic.go(); }
          return;
        }
        if (e.key === 'Escape') { e.preventDefault(); openSettings(); }
        const i = ['1', '2', '3'].indexOf(e.key);
        if (i >= 0) { e.preventDefault(); (main.querySelectorAll('.wm-choice')[i] as HTMLButtonElement)?.click(); }
      },
    };
  });
}

export function inspectScreen(host: HTMLElement, clue: Clue, paper: HTMLCanvasElement) {
  return modal<void>(host, 'wm-inspect', (done) => {
    const copy = el('canvas', 'wm-found');
    copy.width = paper.width; copy.height = paper.height;
    if (paper.width && paper.height) copy.getContext('2d')!.drawImage(paper, 0, 0);
    copy.setAttribute('role', 'img');
    copy.setAttribute('aria-label', `${clue.title}. ${clue.lines.join('. ')}`);
    const ok = button('wm-btn', keyed('Put it back', 'E'), () => done());
    return {
      node: [copy, el('div', 'wm-sticky wm-foundnote', el('b', '', 'In my notes'), el('span', '', clue.note)), ok],
      keys: (e) => { if (e.code === 'KeyE' || e.key === 'Escape' || enter(e)) { e.preventDefault(); done(); } },
      focus: ok,
    };
  }).promise;
}

export function premiseScreen(host: HTMLElement, deck: Deck, floor: number) {
  // long enough to read, short enough to live inside the lift ride
  const right = floor === 1; // your own meeting: no bluffing here
  const words = `${deck.youAre} ${deck.premise} Say anything. Then stick to it.`.split(/\s+/).length;
  const ms = right ? 4000 : Math.min(7500, Math.max(4000, words * 230));
  return modal<void>(host, 'wm-premise', (done) => {
    const ok = button('wm-btn', keyed('Skip', 'Enter'), () => done());
    const left = el('i', 'wm-timeout');
    left.style.animationDuration = `${ms}ms`;
    setTimeout(() => done(), ms);
    return {
      node: [el('div', 'wm-paper wm-memo',
        el('div', 'wm-formhead', el('b', '', 'Visitor slip'), el('span', '', `Vantage & Pell · Floor ${floor}`)),
        el('small', '', right ? 'Tonight you are' : 'They think you are'),
        el('h2', '', deck.youAre),
        el('p', '', deck.premise),
        el('strong', 'wm-rule', el('span', '', right ? 'Answer as yourself.' : 'Say anything.'), ' ', el('span', '', right ? 'They will push back.' : 'Then stick to it.')),
        el('div', 'wm-memofoot', el('span', '', deck.title), ok), left)],
      keys: (e) => { if (enter(e) || e.key === 'Escape') { e.preventDefault(); done(); } },
      focus: ok,
    };
  }).promise;
}

const GRADE = { smooth: 'Smooth', shaky: 'Shaky', busted: 'Busted' } as const;
/** what they said; an empty answer that was not a bust is the "Own it" move */
const said = (a: RunSummary['answers'][number]) => (a.answer ? `“${a.answer}”` : a.grade === 'busted' ? '(you said nothing)' : '“I don’t know. I’ll find out.”');
const bestLine = (s: RunSummary) => (s.bestLine ? el('blockquote', 'wm-best', el('small', '', 'Your best line:'), `“${s.bestLine}”`) : null);
/** Enter belongs to the main button again after a side one was pressed. */
const refocus = (from: HTMLElement) => from.closest('.wm-modal')?.querySelector<HTMLElement>('.wm-btn.big')?.focus({ preventScroll: true });
function copyButton(label: string, text: string) {
  const b = button('wm-btn ghost wm-copy', label, () => {
    const fail = () => { b.after(el('pre', 'wm-copytext', text)); b.remove(); };
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText(text).then(() => { b.textContent = 'Copied'; refocus(b); }, fail);
  });
  return b;
}
const resultText = (s: RunSummary, how: string) =>
  [`Wrong Meeting: ${how} floor ${s.floor}.`, s.bestLine ? `My best line: “${s.bestLine}”` : '', 'https://wrong-meeting.vercel.app'].filter(Boolean).join('\n');
function answersList(s: RunSummary) {
  return el('ol', 'wm-answers', ...s.answers.map((a) => el('li', a.grade,
    el('div', 'wm-qline', el('b', '', `${NAMES[a.exec]}:`), ` ${a.question}`),
    el('div', 'wm-aline', said(a)),
    el('div', 'wm-why', el('mark', '', GRADE[a.grade]), ` ${a.why}`))));
}

function twoWay<T>(host: HTMLElement, cls: string, body: Node[], first: [string, T], second: [string, T] | null, onOpen?: () => void, extra: { middle?: [string, T]; also?: HTMLElement } = {}) {
  return modal<T>(host, cls, (done) => {
    const a = button('wm-btn big', keyed(first[0], 'Enter'), () => done(first[1]));
    const { middle, also } = extra;
    const actions = el('div', 'wm-actions', a,
      middle ? button('wm-btn ghost', middle[0], () => done(middle[1])) : null,
      second ? button('wm-btn ghost', second[0], () => done(second[1])) : null,
      also ?? null);
    return {
      node: [...body, actions],
      keys: (e) => {
        if (enter(e)) { e.preventDefault(); done(first[1]); }
        if (e.key === 'Escape' && second) { e.preventDefault(); done(second[1]); }
      },
      focus: a,
    };
  }, onOpen).promise;
}

export function caughtScreen(host: HTMLElement, s: RunSummary) {
  const who: ExecId | undefined = s.caughtBy;
  const again = s.floor > 12;
  return twoWay<'floor' | 'retry' | 'title'>(host, 'wm-result wm-caught', [el('div', 'wm-paper wm-report',
    el('div', 'wm-formhead', el('b', '', 'Incident report'), el('span', '', 'Pell Building security')),
    el('p', 'typed', `The visitor badged “J. Harlow” was walked out of “${s.deckTitle}”${who ? ` after a question from ${NAMES[who]}` : ''}.`),
    el('p', 'reason', s.caughtBecause ?? 'The visitor could not account for themselves.'),
    el('div', 'wm-floors', el('span', '', 'Floor reached ', el('b', '', String(s.floor))), el('span', '', 'Best ', el('b', '', String(Math.max(s.bestFloor, s.floor))))),
    bestLine(s),
    answersList(s),
    el('div', 'wm-stamp', 'Removed'))], again ? [`Try floor ${s.floor} again`, 'floor'] : ['Try again', 'retry'], [keyed('Front desk', 'Esc'), 'title'], undefined,
    { middle: again ? ['New climb from 12', 'retry'] : undefined, also: copyButton('Copy result', resultText(s, 'walked out on')) });
}

const LIFT = [12, 21, 30, 36, 40];
export function promotedScreen(host: HTMLElement, s: RunSummary, nextFloor: number) {
  const floors = [...new Set([...LIFT, s.floor, nextFloor])].sort((a, b) => b - a);
  const shaft = el('div', 'wm-shaft');
  for (const f of floors) {
    shaft.append(el('div', `wm-stop${f === nextFloor ? ' next' : f <= s.floor ? ' done' : ''}`,
      el('div', 'wm-liftbtn', String(f)),
      el('small', '', f === nextFloor ? 'next' : f === s.floor ? 'survived' : f < s.floor ? '✓' : f === 40 ? 'the top' : '')));
  }
  const counter = el('b', '', String(s.floor));
  const top = LIFT[LIFT.length - 1];
  const left = LIFT.filter((f) => f > s.floor).length;
  const panel = el('div', 'wm-liftpanel', el('div', 'wm-indicator', el('i', '', '▲'), counter), shaft,
    el('div', 'wm-togo', nextFloor >= top ? 'Next stop: the top' : `${left} floors to the top`));
  const ride = twoWay<'up' | 'title'>(host, 'wm-result wm-promoted', [el('div', 'wm-promorow',
    panel,
    el('div', 'wm-paper wm-letter',
      el('div', 'wm-formhead', el('b', '', 'You survived'), el('span', '', `${s.deckTitle} · Floor ${s.floor}`)),
      el('p', '', 'Effective immediately, you are our new'),
      el('h2', '', s.jobTitle),
      el('p', 'small', 'Nobody has checked whether this is a real job.'),
      bestLine(s),
      answersList(s)))], [`Ride to floor ${nextFloor}`, 'up'], [keyed('Leave the building', 'Esc'), 'title']);
  // the indicator counts up, then the next button lights
  const t0 = performance.now() + 500;
  const step = (now: number) => {
    const k = Math.min(1, Math.max(0, (now - t0) / 1500));
    counter.textContent = String(Math.round(s.floor + (nextFloor - s.floor) * (1 - (1 - k) ** 2)));
    if (k < 1) requestAnimationFrame(step); else panel.classList.add('arrived');
  };
  requestAnimationFrame(step);
  return ride;
}

export function endingScreen(host: HTMLElement, s: RunSummary) {
  return twoWay<'retry' | 'title'>(host, 'wm-result', [el('div', 'wm-paper wm-letter wm-ending',
    el('div', 'wm-formhead', el('b', '', 'The top floor'), el('span', '', `Floor ${s.floor}`)),
    el('h2', '', 'Nobody up here knows either.'),
    el('p', '', 'Marjorie, Dale, Anika, Colin and the real J. Harlow are all making it up as they go. They have been for years. You were never the only one.'),
    el('p', '', 'Next time your mind goes blank: breathe out slowly, say what you do know, and say you’ll find out the rest.'),
    el('p', 'small', `Your final title: ${s.jobTitle}`),
    bestLine(s),
    answersList(s))], ['Climb again', 'retry'], [keyed('Back to the front desk', 'Esc'), 'title'], undefined,
    { also: copyButton('Copy result', resultText(s, 'made it to')) });
}

/** Picture version of the daily result, safe to post: no answer text. */
function shareCard(s: RunSummary, n: number, streak: number) {
  const c = el('canvas', 'wm-sharecard');
  c.width = 1200; c.height = 630;
  const g = c.getContext('2d')!;
  const paint = () => {
    g.fillStyle = '#17352B'; g.fillRect(0, 0, 1200, 630);
    g.fillStyle = '#EFE6D2'; g.fillRect(50, 45, 1100, 540);
    g.fillStyle = '#B08D4C'; g.fillRect(50, 45, 1100, 14);
    g.fillStyle = '#14181C';
    g.textBaseline = 'alphabetic';
    g.font = '72px "Libre Caslon Display", serif'; g.fillText('Wrong Meeting', 100, 160);
    g.font = '32px "Courier Prime", monospace'; g.fillText(`Daily meeting no. ${n}`, 100, 215);
    s.answers.slice(0, 8).forEach((a, i) => {
      const x = 100 + i * 128;
      g.fillStyle = a.grade === 'smooth' ? '#17352B' : a.grade === 'shaky' ? '#B08D4C' : '#C8402F';
      g.fillRect(x, 270, 108, 108);
      g.fillStyle = '#EFE6D2'; g.font = '700 26px "Libre Franklin", sans-serif'; g.textAlign = 'center';
      g.fillText(GRADE[a.grade], x + 54, 334); g.textAlign = 'left';
    });
    g.fillStyle = '#14181C';
    g.font = '40px "Special Elite", monospace';
    g.fillText(s.caughtBecause ? 'Walked out by security.' : `Survived as ${s.jobTitle}.`, 100, 465, 1000);
    g.font = '30px "Courier Prime", monospace';
    g.fillText(streak > 1 ? `${streak} days in a row` : 'Day one', 100, 530);
  };
  paint();
  document.fonts.ready.then(paint);
  return c;
}

export function dailyScreen(host: HTMLElement, s: RunSummary, info: { dailyNumber: number; streak: number }) {
  const marks = s.answers.map((a) => (a.grade === 'smooth' ? '■' : a.grade === 'shaky' ? '◧' : '□')).join('');
  const text = `Wrong Meeting, daily no. ${info.dailyNumber}\n${marks}  ${s.caughtBecause ? 'walked out by security' : `survived as ${s.jobTitle}`}\n${info.streak} day streak\n${location.origin}`;
  const card = shareCard(s, info.dailyNumber, info.streak);
  const copy = button('wm-btn ghost', 'Copy text', () => {
    navigator.clipboard?.writeText(text).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Select the text above'; });
    refocus(copy);
  });
  const save = button('wm-btn ghost', 'Save picture', () => {
    const a = el('a'); a.href = card.toDataURL('image/png'); a.download = `wrong-meeting-${info.dailyNumber}.png`; a.click(); refocus(save);
  });
  return twoWay<'title'>(host, 'wm-result', [el('div', 'wm-paper wm-daily',
    el('div', 'wm-share', card, el('pre', '', text), el('div', 'wm-actions', copy, save)), answersList(s))], ['Done', 'title'], null);
}

export function reportScreen(host: HTMLElement, r: SpeechReport, s: RunSummary) {
  // the report names a question: show what they actually answered to it
  const pick = (label: string, q?: string, advice = false) => {
    const a = q ? s.answers.find((x) => x.question === q || x.answer === q) : undefined;
    if (!q) return null;
    return el('div', 'wm-pick', el('b', '', `${label}:`), a ? el('div', 'wm-aline', said(a)) : null, el('small', '', a ? `to “${a.question}”` : q), advice && a?.why ? el('p', 'wm-advice', a.why) : null);
  };
  const stat = (k: string, v: string) => el('tr', '', el('th', '', k), el('td', '', v));
  const measured = (k: string, v: number | null, unit: string) => (v == null ? null : stat(k, `${Math.round(v * 10) / 10}${unit}`));
  return twoWay<'retry' | 'title'>(host, 'wm-result', [el('div', 'wm-paper wm-report wm-real',
    el('div', 'wm-formhead', el('b', '', 'How you actually did'), el('span', '', s.deckTitle)),
    el('table', '', el('tbody', '',
      stat('Questions answered', `${r.answers} of ${r.answers + r.unanswered}`),
      r.spokenAnswers ? stat('Spoken aloud', String(r.spokenAnswers)) : null,
      measured('Speaking pace', r.wordsPerMinute, ' words a minute'),
      measured('Time before you started', r.averageStart, ' s on average'),
      measured('Longest pause', r.longestPause, ' s'),
      r.fillers.length ? stat('Filler words', r.fillers.map((f) => `“${f.word}” ×${f.count}`).join(', ')) : null)),
    el('h3', '', 'What to try next time'),
    el('ul', '', ...r.notes.map((n) => el('li', '', n))),
    pick('Your best', r.strongest),
    pick('Work on', r.weakest, true),
    el('p', 'small', 'These are measurements from this session only, not a judgement of you.'))], ['Practise again', 'retry'], [keyed('Back to the front desk', 'Esc'), 'title']);
}
