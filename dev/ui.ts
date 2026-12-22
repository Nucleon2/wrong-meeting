// Every interface state with fake data: dev/ui.html?state=<name>
import { createUi } from '../src/ui/index.ts';
import type { Claim, Clue, Deck, HotspotId, RunSummary, Slide } from '../src/contracts.ts';

const stage = document.getElementById('stage') as HTMLCanvasElement;
function still() {
  const w = (stage.width = innerWidth), h = (stage.height = innerHeight);
  const g = stage.getContext('2d')!;
  const r = (c: string, x: number, y: number, ww: number, hh: number) => { g.fillStyle = c; g.fillRect(x * w, y * h, ww * w, hh * h); };
  r('#2a2018', 0, 0, 1, 1); r('#1b2a48', 0.22, 0.08, 0.56, 0.5);
  for (let i = 0; i < 40; i++) r('#0e1526', 0.22 + i * 0.014, 0.3 + ((i * 7) % 11) / 60, 0.012, 0.28 - ((i * 7) % 11) / 60);
  r('#DCEBFF', 0.06, 0.2, 0.17, 0.2); r('#3a2a1c', 0, 0.58, 1, 0.42); r('#5A3A22', 0.3, 0.55, 0.4, 0.45);
  for (const [x, c] of [[0.3, '#17352B'], [0.43, '#41424a'], [0.56, '#5b2a24'], [0.68, '#2c3a52']] as const) { r(c, x, 0.42, 0.07, 0.2); g.fillStyle = '#c99a76'; g.beginPath(); g.arc((x + 0.035) * w, 0.39 * h, h * 0.04, 0, 7); g.fill(); }
}
still();
addEventListener('resize', still);
(window as any).log = [];

const ui = createUi();
ui.init(document.getElementById('ui')!);
(window as any).ui = ui;

const clue = (spot: HotspotId, title: string, lines: string[], note: string): Clue => ({ id: `c-${spot}`, spot, title, lines, note, keywords: [] });
const clues: Clue[] = [
  clue('printer', 'Printer tray', ['RE: Project Lantern', 'Launch moved to 14 March.', 'Do NOT tell the client yet.', 'Budget frozen at £240k.'], 'Lantern launch moved to 14 March.'),
  clue('whiteboard', 'Whiteboard', ['Q3: churn UP 12%', 'why?? ask Zurich', 'pricing page = broken', 'Dale owes biscuits'], 'Churn is up 12% this quarter.'),
  clue('calendar', 'Dale’s week', ['Mon  “Synergy” (2 hrs)', 'Tue  dentist, do not move', 'Thu  Board: Harlow to present', 'Fri  hide'], 'Harlow is meant to present on Thursday.'),
  clue('stickynote', 'Sticky note', ['Marjorie HATES', 'the word', '“pivot”'], 'Never say “pivot” to Marjorie.'),
  clue('fridge', 'Fridge note', ['Whoever took my oat milk:', 'I have your mug.', '— Anika'], 'Anika holds grudges about oat milk.'),
  clue('bin', 'Crumpled page', ['Speech draft 4', 'Good morning. I have', 'absolutely no idea', 'what Lantern is.'], 'Someone else here doesn’t know what Lantern is.'),
  clue('phone', 'Voicemail', ['1 new message', '“Harlow, it’s Colin.', 'The number is forty,', 'not fourteen.”'], 'The number is forty, not fourteen.'),
  clue('directory', 'Staff directory', ['40  The Board', '12  Strategy', '7  Facilities', '3  Snacks'], 'Strategy is on floor 12.'),
  clue('deskphoto', 'Desk photo', ['Zurich away day', 'never again'], 'The Zurich away day went badly.'),
  clue('trophy', 'Trophy', ['Most Improved Meeting', 'Colin P. Ashworth', 'Third place'], 'Colin came third at meetings.'),
  clue('coffee', 'Coffee card', ['Colin: 6 stamps', 'do not let him near 8'], 'Colin is on his sixth coffee.'),
  clue('watercooler', 'Water cooler', ['FIRE DRILL', 'Thursday 10am', 'Meetings will NOT', 'be interrupted.'], 'There is a fire drill on Thursday.'),
];
const claims: Claim[] = [
  { id: 'k1', text: 'I am from the Zurich office', topic: 'office', value: 'zurich', kind: 'identity', floor: 3, status: 'contradicted' },
  { id: 'k2', text: 'Lantern launches in March', topic: 'launch', value: 'march', kind: 'date', floor: 4, status: 'standing' },
  { id: 'k3', text: 'I will send the churn figures', topic: 'churn', value: 'promise', kind: 'promise', floor: 5, status: 'standing' },
];
const slides: Slide[] = [
  { kind: 'title', title: 'Project Lantern: Lighting the Way Forward', subtitle: 'Quarterly steering committee' },
  { kind: 'bullets', title: 'Our strategic priorities', bullets: ['Leverage core synergies across verticals', 'Move the needle on customer delight', 'Operationalise the north star', 'Circle back to the low-hanging fruit'], footnote: 'Fruit not audited' },
  { kind: 'bar', title: 'Engagement is up and to the right', labels: ['Q1', 'Q2', 'Q3', 'Q4 (hope)'], values: [12, 18, 15, 44], unit: '%', callout: 'Q4 is a forecast!' },
  { kind: 'line', title: 'Churn (please do not ask)', labels: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct'], values: [4, 6, 9, 13, 16], unit: '%' },
  { kind: 'pie', title: 'Where the budget went', labels: ['Consultants', 'Consultants’ consultants', 'Away day', 'Product'], values: [48, 27, 20, 5], unit: '%', callout: 'Product: 5%' },
  { kind: 'matrix', title: 'The Priority Matrix', x: ['Low effort', 'High effort'], y: ['Low impact', 'High impact'], cells: ['Quick wins', 'Big bets', 'Why not', 'Dale’s idea'] },
  { kind: 'org', title: 'New reporting lines', nodes: [{ name: 'Marjorie', role: 'Chief Executive' }, { name: 'Dale', role: 'Growth', parent: 0 }, { name: 'Anika', role: 'Finance', parent: 0 }, { name: 'Colin', role: 'Operations', parent: 0 }, { name: 'J. Harlow', role: '???', parent: 1 }, { name: 'Intern', role: 'Everything', parent: 3 }] },
  { kind: 'quote', quote: 'A vision without a slide is just a feeling.', by: 'The Founder, 1987' },
  { kind: 'table', title: 'Scorecard', columns: ['Metric', 'Target', 'Actual', 'Status'], rows: [['Revenue', '£4.2m', '£3.1m', 'Amber'], ['Churn', '5%', '16%', 'Green?'], ['Morale', 'High', 'Low', 'Amber'], ['Biscuits', '200', '14', 'Red']] },
  { kind: 'venn', title: 'Our unique position', sets: ['What we sell', 'What people want'], overlap: 'Lanyards' },
  { kind: 'flow', title: 'The Lantern roadmap', steps: ['Ideate', 'Align', 'Re-align', 'Workshop', 'Launch?'], callout: 'We are at step 2' },
];
const deck: Deck = { id: 'd', floor: 7, title: 'Project Lantern steering', youAre: 'the consultant from Zurich', premise: 'They have waited three weeks for your view on Lantern. You first heard of Lantern on the way up.', slides, questions: [], clues, source: 'script' };
const run: RunSummary = {
  mode: 'climb', floor: 21, bestFloor: 30, jobTitle: 'Interim Head of Forward Momentum', deckTitle: deck.title, claims, suspicion: 1, caughtBy: 'anika', bestLine: 'Twelve percent, and rising. I will send the breakdown.',
  caughtBecause: 'You said Lantern launches in March. On floor 3 you said you had never heard of Zurich. You are from Zurich.',
  answers: [
    { exec: 'marjorie', question: 'What is your honest view of Lantern?', answer: 'Honestly I think it is well lit.', grade: 'shaky', why: 'Confident, but said nothing.' },
    { exec: 'dale', question: 'Can you give me a number on churn?', answer: 'Twelve percent, and rising. I will send the breakdown.', grade: 'smooth', why: 'You gave a number and stuck to it.' },
    { exec: 'colin', question: 'Do you know the Lantern budget?', answer: '', grade: 'shaky', why: 'Honest. Now you owe them a number.' },
    { exec: 'anika', question: 'Which office did you say you were from?', answer: 'The… other one.', grade: 'busted', why: 'It did not match what you said before.' },
  ],
};

const moves = [{ id: 'breathe', available: true }, { id: 'sip', available: true }, { id: 'askback', available: true }, { id: 'own', available: false }] as const;
function meeting(first: boolean) {
  ui.hud({ nerves: true, suspicion: true, clock: true, notebook: true, floor: true });
  ui.setFloor(7, 'Acting Visionary'); ui.setNerves(first ? 0.3 : 0.85); ui.setSuspicion(first ? 0.2 : 0.75); ui.setClock(42);
  ui.notebook.set(clues.slice(0, 3), claims);
  ui.caption('marjorie', 'So. Harlow. We are all very keen to hear it.');
  const s = ui.answer({ exec: 'marjorie', question: 'What, in one sentence, should we do about churn before the board meets on Thursday?', mic: true, seconds: 30, moves: [...moves], firstTime: first });
  s.on('submit', (t) => { console.log('submit', t); s.setBusy(true); });
  s.on('move', (id) => { console.log('move', id, s.text()); if (id === 'breathe') void ui.breathe((ph) => console.log('phase', ph)).then((v) => console.log('breathed', v)); });
  s.on('mic', (on) => { console.log('mic', on); s.setMicLevel(on ? 0.7 : 0); });
  s.setSilence(first ? 0.2 : 0.85);
  return s;
}
function paper(c: Clue) { const cv = document.createElement('canvas'); ui.drawPaper(c, cv); return cv; }
function sheet(items: HTMLCanvasElement[], cols: number) {
  const box = document.createElement('div');
  box.style.cssText = `position:fixed;inset:0;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:6px;align-content:center;background:#222;overflow:auto`;
  for (const c of items) { c.style.cssText = 'width:100%;height:auto;max-height:32vh;object-fit:contain'; box.append(c); }
  document.body.append(box);
}

ui.onLeave(() => console.log('leave'));
const states: Record<string, () => void> = {
  goal: () => { states.walk(); ui.setGoal('Clues 1 of 3, then sit down'); },
  seated: () => { meeting(false); ui.setClock(null); ui.stamp('busted', 'It did not match what you said before.'); },
  mathq: () => { ui.hud({ nerves: true }); const s = ui.answer({ exec: 'dale', question: 'How many customers did we lose?', mic: true, seconds: 30, moves: [...moves], firstTime: true }); s.on('submit', (t) => console.log('submit', t)); s.on('move', (id) => console.log('move', id, JSON.stringify(s.text()))); },
  loading: () => ui.loading(0.6, 'Polishing the walnut…'),
  title: () => void ui.title({ bestFloor: 12, streak: 3, dailyDone: false, dailyNumber: 14, ai: true }).then((r) => console.log(r)),
  topic: () => { states.title(); setTimeout(() => (document.querySelectorAll('.wm-choice')[2] as HTMLButtonElement).click(), 400); },
  settings: () => { states.title(); setTimeout(() => (document.querySelector('.wm-link') as HTMLButtonElement).click(), 400); },
  meeting: () => void meeting(false),
  first: () => void meeting(true),
  walk: () => { ui.hud({ clock: true, notebook: true, floor: true }); ui.setFloor(7, 'Acting Visionary'); ui.setClock(54); ui.say('Sixty seconds. Look around: something here knows the answer.', 0); ui.prompt('Printer tray'); ui.notebook.set([], []); setTimeout(() => ui.notebook.write(clues[0]), 100); },
  notebook: () => { meeting(false); ui.notebook.toggle(true); setTimeout(() => ui.notebook.write({ ...claims[1], id: 'k9', text: 'Churn is mostly the pricing page' }), 100); },
  breathe: () => { meeting(false); setTimeout(() => void ui.breathe(), 300); },
  inspect: () => void ui.inspect(clues[0], paper(clues[0])),
  premise: () => void ui.premise(deck, 7),
  caught: () => void ui.caught(run).then((r) => console.log(r)),
  promoted: () => void ui.promoted({ ...run, caughtBecause: undefined }, 8),
  ending: () => void ui.ending({ ...run, floor: 40, caughtBecause: undefined }),
  daily: () => void ui.dailyResult({ ...run, mode: 'daily', caughtBecause: undefined }, { dailyNumber: 14, streak: 3 }),
  report: () => void ui.report({ answers: 4, unanswered: 1, spokenAnswers: 3, wordsPerMinute: 171, fillers: [{ word: 'um', count: 7 }, { word: 'like', count: 4 }], longestPause: null, averageStart: 2.1, notes: ['You start answering with “um”. Try one silent breath instead.', 'Slow down a little: aim for about 150 words a minute.'], strongest: 'Can you give me a number on churn?', weakest: 'Which office did you say you were from?' }, { ...run, deckTitle: 'Internship interview' }),
  slides: () => void document.fonts.ready.then(() => setTimeout(() => sheet(slides.map((s, i) => { const c = document.createElement('canvas'); ui.drawSlide(s, c, { deck: deck.title, index: i, total: slides.length }); return c; }), innerWidth > 800 ? 3 : 1), 500)),
  papers: () => void setTimeout(() => sheet(clues.map(paper), innerWidth > 800 ? 4 : 2), 800),
  slide: () => void setTimeout(() => sheet([(() => { const c = document.createElement('canvas'); const i = Number(new URLSearchParams(location.search).get('i') ?? 2); ui.drawSlide(slides[i], c, { deck: deck.title, index: i, total: slides.length }); return c; })()], 1), 600),
};

const name = new URLSearchParams(location.search).get('state');
if (name && states[name]) states[name]();
else document.getElementById('index')!.innerHTML = Object.keys(states).map((s) => `<a href="?state=${s}">${s}</a>`).join('');
