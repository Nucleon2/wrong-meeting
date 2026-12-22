/** Checks the written content and runs the local judge hard. node tests/brain/check.ts */
import type { AnswerInput, Claim, ExecId } from '../../src/contracts.ts';
import { ASKED, ENDING, FLAVOUR, FLOORS, JOB_TITLES, LAST_MEETING, MEETINGS } from '../../src/content/index.ts';
import * as L from '../../src/content/lines.ts';
import { writtenDeck } from '../../src/brain/decks.ts';
import { judgeLocally } from '../../src/brain/judge.ts';
import { matchAny, normalise, quotable } from '../../src/brain/text.ts';

let bad = 0;
const fail = (m: string) => { bad++; console.log('  x', m); };
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${m}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`); };
const words = (s: string) => s.replace(/\{\w+\}/g, 'x x').split(/\s+/).length;

// numbers in words
eq(normalise('forty-one thousand six hundred'), '41600', 'words to number');
eq(normalise('two point three million'), '2300000', 'decimal words');
eq(normalise('Four hundred and twelve, and nine work'), '412 and 9 work', 'and inside a number');
eq(normalise('£84k on the 9th'), '84000 on the 9', 'digits');
eq(normalise('one of them came second'), 'one of them came second', 'lonely words stay words');

for (const m of [...MEETINGS, LAST_MEETING]) {
  if (m.questions.length !== 5) fail(`${m.id}: ${m.questions.length} questions`);
  const asked = m.questions.slice(0, ASKED[m.floor]);
  if (m.floor !== 40 && asked.filter((q) => q.clueId).length < 2) fail(`${m.id}: under two clue questions in the first ${asked.length}`);
  if (new Set(m.clues.map((c) => c.spot)).size !== m.clues.length) fail(`${m.id}: two clues share a spot`);
  for (const q of m.questions) {
    if (!m.slides[q.slide]) fail(`${q.id}: no slide ${q.slide}`);
    if (q.clueId && !m.clues.some((c) => c.id === q.clueId)) fail(`${q.id}: clue ${q.clueId} missing`);
    if (q.clueId && !q.accept) fail(`${q.id}: a clue but nothing to accept`);
    if (words(q.text) > 30) fail(`${q.id}: question is ${words(q.text)} words`);
    for (const l of [...q.hit, ...q.ok, ...q.meh, ...q.bad, q.give, q.wrong ?? '']) if (words(l) > 22) fail(`${q.id}: ${words(l)} words: ${l}`);
    // reading the clue out must win the question
    const clue = m.clues.find((c) => c.id === q.clueId);
    if (clue && !matchAny(normalise(clue.note), q.accept)) fail(`${q.id}: reading out the clue note does not count`);
  }
  if (m.floor !== 40) for (const c of m.clues) for (const l of c.lines) if (l.length > 26) fail(`${m.id}.${c.id}: long line "${l}"`);
}
for (const [name, bank] of Object.entries(L)) for (const [k, v] of Object.entries(bank as Record<string, string[] | Record<ExecId, string[]>>)) {
  for (const l of Array.isArray(v) ? v : Object.values(v).flat()) if (words(l) > 22) fail(`${name}.${k}: ${words(l)} words: ${l}`);
}
if (MEETINGS.length < 12 || JOB_TITLES.length !== 20 || ENDING.length < 6 || ENDING.length > 9 || Object.keys(FLAVOUR).length !== 12) fail('counts');
const all = JSON.stringify([MEETINGS, LAST_MEETING, L, ENDING, FLAVOUR, JOB_TITLES]);
if (/[\u2014\u2013]/.test(all)) fail('long dash in the text');

// the daily is the same for everybody
const day = (claims: Claim[]) => writtenDeck({ mode: 'daily', floor: 12, seed: 20261222, claims, usedDeckIds: claims.length ? ['heron'] : [] });
const promise: Claim = { id: 'p1.own', text: 'I\'ll find out how many staplers actually work by Friday', topic: 'promise:staplers.q2', value: 'by Friday', kind: 'promise', floor: 12, status: 'standing' };
eq(day([]), day([promise]), 'daily changes');
console.log('daily decks for a week:', Array.from({ length: 7 }, (_, i) => writtenDeck({ mode: 'daily', floor: 12, seed: 20261222 + i, claims: [], usedDeckIds: [] }).id).join(', '));

// a promise comes back, word for word
for (const f of [21, 30, 36]) for (let s = 0; s < 30; s++) {
  const d = writtenDeck({ mode: 'climb', floor: f, seed: s, claims: [promise], usedDeckIds: [] });
  const first = d.questions.slice(0, ASKED[f]);
  if (!first.some((q) => q.text.includes(promise.text))) fail(`floor ${f}: promise did not come back`);
  if (first.filter((q) => q.clueId).length < 2) fail(`floor ${f} ${d.id}: under two clue questions once a promise is added`);
  for (const q of first) if (q.clueId && !d.clues.some((c) => c.id === q.clueId)) fail(`${q.id}: clue was cleared away`);
}

// four kinds of player, every floor
const players: Record<string, (q: AnswerInput['question'], d: AnswerInput['deck'], i: number) => { text: string; clues: boolean }> = {
  prepared: (q, d, i) => ({ text: q.clueId ? d.clues.find((c) => c.id === q.clueId)!.note : ['I spent nine years fixing this exact problem in Leeds, because nobody else would.', 'Yes, because it worked the last time we tried it.'][i % 2], clues: true }),
  bluffer: (_q, _d, i) => ({ text: ['We ring them on Tuesday and tell them it was the wind.', 'Forty, because I counted them on the way in.', 'It is Colin, and he knows why.', 'We sell it to a farmer and never speak of it.'][i % 4], clues: false }),
  waffler: (_q, _d, i) => ({ text: ['I think it is generally going quite well overall.', 'It depends on various things, to be honest.', 'We are looking at a range of options.', 'Good question.'][i % 4], clues: false }),
  mute: () => ({ text: '', clues: false }),
};
for (const [name, play] of Object.entries(players)) {
  const row: string[] = [];
  for (const f of FLOORS) {
    let sum = 0, runs = 0;
    for (let s = 0; s < 12; s++) {
      const d = writtenDeck({ mode: 'climb', floor: f, seed: s, claims: [], usedDeckIds: [] });
      const history: AnswerInput['history'] = [];
      d.questions.slice(0, ASKED[f]).forEach((question, i) => {
        const a = play(question, d, i);
        const v = judgeLocally({ mode: 'climb', floor: f, deck: d, question, text: a.text, secondsToStart: 4, secondsTotal: 12, ownUsed: false, claims: [], clues: a.clues ? d.clues : [], nerves: 40, suspicion: 30, history });
        if (v.reactions.some((r) => /\{|\}|undefined|""/.test(r.line))) fail(`unfilled line: ${v.reactions[0].line}`);
        if (words(v.reactions[0].line) > 34) fail(`${words(v.reactions[0].line)} words spoken: ${v.reactions[0].line}`);
        history.push({ question: question.text, answer: a.text, grade: v.grade });
        sum += v.suspicion;
      });
      runs++;
    }
    row.push(`${f}: ${sum / runs > 0 ? '+' : ''}${Math.round(sum / runs)}`);
  }
  console.log(`suspicion per floor, ${name.padEnd(9)} ${row.join('   ')}`);
}
for (const t of ['We crown Greg king of the third floor and give him a small cape.', 'I was raised by staplers in the Alps', 'No.', 'It\'s a barrier in the car park', 'my mother told me never to trust a fern']) console.log('quote:', t, '->', quotable(t));
console.log(bad ? `${bad} problems` : 'all good');
process.exitCode = bad ? 1 : 0;
