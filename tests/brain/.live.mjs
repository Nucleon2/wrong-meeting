import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { return n(/^\.\/_\w+\.js$/.test(s) ? s.replace(/\.js$/, '.ts') : s, c); } });
const { gateway } = await import('ai'); const before = +(await gateway.getCredits()).totalUsed;
const { POST } = await import('../../api/meeting.ts'), deckApi = await import('../../api/deck.ts');
const { slim, settle } = await import('../../src/brain/index.ts'), { judgeLocally } = await import('../../src/brain/judge.ts'), { MEETINGS } = await import('../../src/content/index.ts');
const base = { mode: 'climb', secondsToStart: 2, secondsTotal: 8, ownUsed: false, claims: [], clues: [], nerves: 20, suspicion: 20, history: [] };
const recent = [], shapes = [], whys = [], ms = []; let you = 0, n = 0;
const say = async (input) => {
  const full = { ...base, ...input }, t = Date.now();
  const r = await POST(new Request('http://localhost/api/meeting', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(slim(full, recent, shapes, whys)) })), j = await r.json(); ms.push(Date.now() - t);
  if (!j.verdict) { console.log('FAILED', r.status, j.error); return; }
  const v = settle(full, j.verdict, judgeLocally(full)); n++; if (/^You\b/.test(v.why)) you++;
  recent.push(v.reactions[0].line); if (recent.length > 2) recent.shift(); if (j.shape) { shapes.push(j.shape); if (shapes.length > 2) shapes.shift(); } whys.push(v.why); if (whys.length > 4) whys.shift();
  console.log(`${full.mode} ${v.grade} ${v.suspicion} | ${full.question.text.slice(0, 60)} | ${full.text}\n    ${v.reactions.map((x) => `${x.exec}: ${x.line}`).join(' / ')}\n    CARD: ${v.why}`);
};
const f = (k) => MEETINGS.find((x) => x.floor === k), Q = (id, exec, text, looksFor = 'any committed answer') => ({ id, exec, text, looksFor, slide: 0, heat: 2 });
const T = [['When do we start?', 'On Tuesday.'], ['What does the winner get?', 'A small cape and a bell.'], ['What do we do about morale?', 'We give everyone a hat, so that nobody feels tall.'], ['How do we know people like it?', 'We tested it on 40 lawyers.'], ['What do we call it?', 'We call it Gerald.'], ['How do we save money this year?', 'I would sell the lift and buy a ladder.'], ['How long will it take?', 'Um, a while, I think, maybe.'], ['What does it cost?', 'I really like the carpet in here.']];
for (let i = 0; i < T.length; i++) await say({ floor: 12, deck: f(12), question: Q(`s${i}`, ['marjorie', 'dale', 'anika', 'colin'][i % 4], T[i][0]), text: T[i][1] });
const rival = MEETINGS.find((m) => m.clues.some((c) => /Holt/.test(c.note)));
for (const text of ['Because Holt Umbrellas has owned that grey since 1987.', 'Pavement is the colour of giving up.']) await say({ floor: 12, deck: rival, question: rival.questions.find((q) => /Pavement/.test(q.text)), text, clues: rival.clues.filter((c) => /Holt/.test(c.note)) });
const topic = 'I am selling my two bedroom flat in Leeds and have to present it to a group of buyers. Asking price 210 thousand. New kitchen in 2023, station 6 minutes away.';
const { deck, error } = await (await deckApi.POST(new Request('http://localhost/api/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'right', floor: 12, topic }) }))).json();
if (!deck) console.log('deck', error); else {
  for (const q of deck.questions) console.log(`  ${q.exec}: ${q.text}`);
  const price = Q('p1', 'colin', 'Sorry, how does 210 thousand compare with other flats nearby?', 'a comparison with nearby prices');
  await say({ mode: 'right', floor: 12, deck, question: price, text: 'I do not know what other flats cost.' });
  await say({ mode: 'right', floor: 12, deck, question: price, text: 'I don\'t know yet, but I will check the sold prices and tell you by Friday.' });
  await say({ mode: 'right', floor: 12, deck, question: price, text: 'Two in the same building sold for 205 and 218 thousand last year, and neither had a new kitchen.' });
  await say({ mode: 'right', floor: 12, deck, question: Q('p2', 'dale', 'Okay, so who would love living here?', 'a kind of person and why'), text: 'A nurse at the hospital, because the station is six minutes away and the last train is at one.' });
  await say({ mode: 'right', floor: 12, deck, question: Q('p3', 'anika', 'What is the biggest problem with the flat?', 'one honest flaw'), text: 'It is a really nice flat and everybody says so.' });
}
ms.sort((a, b) => a - b); console.log(`${n} judged, ${you} cards start with You, median ${ms[ms.length >> 1]} ms, slowest ${ms.at(-1)} ms`);
await new Promise((r) => setTimeout(r, 1500)); console.log('spent', (+(await gateway.getCredits()).totalUsed - before).toFixed(4)); process.exit(0);
