/** Checks the written content and runs the local judge hard. node tests/brain/check.ts */
import type { AnswerInput, Claim, ExecId } from '../../src/contracts.ts';
import { ASKED, ENDING, FLAVOUR, FLOORS, JOB_TITLES, LAST_MEETING, MEETINGS } from '../../src/content/index.ts';
import * as L from '../../src/content/lines.ts';
import { writtenDeck } from '../../src/brain/decks.ts';
import { followUp } from '../../src/brain/followup.ts';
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

// numbers across sentences stay apart
eq(normalise('Forty thousand. One thousand per grey, forty greys'), '40000 1000 per grey 40 greys', 'numbers run together');
eq(normalise('forty thousand one thousand per grey'), '40000 1000 per grey', 'numbers run together without punctuation');

// Same story or a different one? "ok" must never be stamped as a contradiction, "clash" must be caught.
type Old = [text: string, topic: string, value: string, kind: Claim['kind']];
const GREY: Old = ['It is one thousand per grey and there are forty greys', 'cost', '40000', 'number'], STAPLERS: Old = ['We have 412 staplers', 'stapler-count', '412', 'number'];
const ZURICH: Old = ['I\'ve been in the Zurich office for nine years', 'office', 'zurich', 'identity'], MONDAY: Old = ['Stapler Day is Monday the 9th', 'launch-date', 'monday 9', 'date'];
const GREG: Old = ['Greg took the staplers to his boat', 'culprit', 'greg', 'person'], SPENT: Old = ['We spent eighty-four thousand on it', 'budget', '84000', 'number'], TENURE: Old = ['I have worked here for nine years', 'tenure', '9 years', 'identity'];
const STORY: [want: 'ok' | 'clash', old: Old, answer: string, about?: false][] = [
  // the same story in other words
  ['ok', GREY, 'One thousand per grey, forty greys, forty thousand.'],
  ['ok', GREY, 'Forty thousand. It is one thousand per grey and there are forty greys.'],
  ['ok', GREY, '£40k. That is 1,000 for each of the 40 greys.'],
  ['ok', ['Forty thousand', 'cost', '40000', 'number'], 'One thousand per grey, and there are forty of them.'],
  ['ok', STAPLERS, 'Four hundred and twelve. I counted them on a Sunday.'],
  ['ok', STAPLERS, 'About four hundred staplers, and only nine of them work.'],
  ['ok', STAPLERS, 'I counted them twice and it took three hours.'],
  ['ok', STAPLERS, 'We lost sixty along the way, and nobody cried.'],
  ['ok', SPENT, 'Roughly eighty-five thousand, most of it on consultants.'],
  ['ok', SPENT, 'It was 84k. Eleven pounds of that was water.'],
  ['ok', SPENT, 'We hired two consultants and bought one pot.'],
  ['ok', ZURICH, 'Nine years in Zurich, and I never found the canteen.'],
  ['ok', ZURICH, 'I moved from Zurich to the Paris office last spring.'],
  ['ok', ZURICH, 'I flew in from Paris this morning.'],
  ['ok', ZURICH, 'I am not in Zurich any more, they sent me to you.'],
  ['ok', ZURICH, 'My sister lives in Leeds and she has never owned a stapler.'],
  ['ok', TENURE, 'Almost ten years here, and it feels like more.'],
  ['ok', TENURE, 'I spent two years on the plant alone.'],
  ['ok', MONDAY, 'On the ninth. It is a Monday, I checked.'],
  ['ok', MONDAY, 'On Tuesday we melt the old ones and say a few words.'],
  ['ok', GREG, 'He sold them to Dale, one at a time.'],
  ['ok', GREG, 'It was Greg. He has a boat and no shame.'],
  ['ok', STAPLERS, 'Sorry, I misspoke. It is sixty, not 412.'],
  // really different
  ['clash', ZURICH, 'I was in the Paris office for years.', false],
  ['clash', ZURICH, 'Honestly, I have never been to Zurich.', false],
  ['clash', ['I\'m from Zurich', 'home', 'zurich', 'identity'], 'I am from Leeds, born and raised.', false],
  ['clash', STAPLERS, 'About sixty staplers and all of them work.', false],
  ['clash', STAPLERS, 'Sixty.'],
  ['clash', STAPLERS, 'We have no staplers at all.', false],
  ['clash', SPENT, 'We spent two million on it.'],
  ['clash', GREY, 'It is six pounds per grey and there are three greys.'],
  ['clash', TENURE, 'I have only been here for two weeks.', false],
  ['clash', MONDAY, 'It\'s Thursday.'],
  ['clash', MONDAY, 'Stapler Day is Friday the thirteenth.', false],
  ['clash', GREG, 'It was Lorraine. She took them all.'],
  ['clash', GREG, 'I never said that.'],
];
let right = 0;
for (const [want, [text, topic, value, kind], answer, about] of STORY) {
  const d = writtenDeck({ mode: 'climb', floor: 12, seed: 1, claims: [], usedDeckIds: [] });
  const old: Claim = { id: 'old.1', text, topic, value, kind, floor: 12, status: 'standing' };
  const question = { ...d.questions[0], text: `You said "${text}." Tell me more.`, topic, kind, on: [], hit: [], ok: ['Good.'], meh: ['Hm.'], bad: ['No.'], wrong: undefined, accept: undefined, clueId: undefined, aboutClaim: about === false ? undefined : 'old.1' };
  const v = judgeLocally({ mode: 'climb', floor: 12, deck: d, question, text: answer, secondsToStart: 2, secondsTotal: 8, ownUsed: false, claims: [old], clues: [], nerves: 20, suspicion: 20, history: [] });
  const got = v.contradiction ? 'clash' : 'ok';
  if (got !== want || (want === 'ok' && v.grade === 'busted')) fail(`wanted ${want}, got ${got} ${v.grade}: "${text}" then "${answer}" ${v.contradiction?.line ?? ''}`); else right++;
}
console.log(`same story or not: ${right} of ${STORY.length}`);

// their own words come back within the same meeting
type Said = [exec: ExecId, question: string, answer: string, grade?: 'smooth' | 'shaky' | 'busted'];
const SAID: [name: string, answers: Said[], quotes: boolean][] = [
  ['numbers', [['anika', 'How many staplers does this building have?', 'Forty thousand. It is one thousand per grey and there are forty greys.']], true],
  ['plan', [['colin', 'What do we do about Greg?', 'We crown Greg king of the third floor and give him a small cape.'], ['dale', 'Who are we buying from?', 'Um, I am not sure, let me check.', 'shaky']], true],
  ['ghost', [['dale', 'What is it?', 'It is a ghost called Kevin and he wants a desk.'], ['colin', 'What does it cost?', 'About nine pounds a month in candles.']], true],
  ['job', [['marjorie', 'What is it that you actually do?', 'I travel to companies that have lost control of their stationery and I make them choose.']], true],
  ['mother', [['anika', 'What is wrong with the plant?', 'Honestly, my mother told me never to trust a fern, because they gossip.']], true],
  ['no punctuation', [['anika', 'What is wrong with the plant?', 'i think the plant is lonely so we should move it next to finance and let it listen to the printer']], true],
  ['long', [['marjorie', 'What happened on that lake?', 'Well, the boat was rented, the swan was not, and by the time Colin found the oars we had already apologised to the wrong family twice.']], true],
  ['person', [['colin', 'Who took the biscuits?', 'Dale ate all of them in the lift on Tuesday.']], true],
  ['date', [['marjorie', 'When is Stapler Day?', 'It is on Friday the thirteenth, at dawn.']], true],
  ['silence', [['anika', 'How many?', '', 'busted']], false],
  ['dodge', [['anika', 'How many?', 'Good question.', 'busted'], ['dale', 'Who?', 'That depends on a lot of things.', 'shaky']], false],
  ['insult', [['anika', 'How many?', 'You are all idiots and I hate this room.', 'busted']], false],
  ['short', [['marjorie', 'Which grey?', 'Tuesday.']], false],
  ['do not know', [['marjorie', 'What are we apologising for?', 'I don\'t know, I will find out by Friday.']], false],
  ['confession', [['marjorie', 'Who are you?', 'I am not Harlow, I am in the wrong meeting.', 'shaky']], false],
  ['buzzwords', [['dale', 'What is Heron?', 'A holistic framework that leverages synergies across the ecosystem.', 'shaky']], false],
];
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
for (const [name, list, quotes] of SAID) for (let seed = 0; seed < 24; seed++) {
  const answers = list.map(([exec, question, answer, grade]) => ({ exec, question, answer, grade: grade ?? 'smooth' as const, why: '' }));
  const claims = answers.flatMap((a, i) => judgeLocally({ mode: 'daily', floor: 12, deck: writtenDeck({ mode: 'daily', floor: 12, seed: 1, claims: [], usedDeckIds: [] }), question: { id: `t${i}`, exec: a.exec, text: a.question, slide: 0, looksFor: '', heat: 1 }, text: a.answer, secondsToStart: 1, secondsTotal: 5, ownUsed: false, claims: [], clues: [], nerves: 0, suspicion: 0, history: [] }).claims);
  const taken = [answers[answers.length - 1].exec], q = followUp({ mode: 'daily', floor: 12, seed, claims, answers, taken, slide: 2 });
  if (!q) { if (quotes) fail(`follow-up "${name}": nothing quoted`); continue; }
  if (!quotes) { fail(`follow-up "${name}" should stay quiet: ${q.text}`); continue; }
  const quote = /"([^"]+?)[.!]?"/.exec(q.text)?.[1] ?? '';
  if (!answers.some((a) => plain(a.answer).includes(plain(quote))) || quote.split(' ').length < 3) fail(`follow-up "${name}" is not word for word: ${q.text}`);
  if (words(q.text) > 34) fail(`follow-up "${name}" is ${words(q.text)} words: ${q.text}`);
  if (taken.includes(q.exec)) fail(`follow-up "${name}" from somebody who just asked`);
  if ((q.text.match(/\?/g) ?? []).length !== 1) fail(`follow-up "${name}" asks ${(q.text.match(/\?/g) ?? []).length} questions: ${q.text}`);
  const again = judgeLocally({ mode: 'daily', floor: 12, deck: writtenDeck({ mode: 'daily', floor: 12, seed: 1, claims: [], usedDeckIds: [] }), question: q, text: answers.find((a) => plain(a.answer).includes(plain(quote)))!.answer, secondsToStart: 1, secondsTotal: 5, ownUsed: false, claims, clues: [], nerves: 0, suspicion: 0, history: [] });
  if (again.grade !== 'smooth') fail(`follow-up "${name}": saying it again was ${again.grade}: ${again.contradiction?.line ?? again.why}`);
  if (seed < 3) console.log(`  ${q.exec}: ${q.text}`);
}

// a wrong fact only counts against somebody who had the right one, and praise is praise
for (const m of MEETINGS) for (const q of m.questions) if (q.clueId && q.wrong && q.kind === 'number') {
  const base = { mode: 'climb' as const, floor: m.floor, deck: m, question: q, text: 'Seven hundred and thirteen, and I will stand by it.', secondsToStart: 2, secondsTotal: 6, ownUsed: false, claims: [], nerves: 0, suspicion: 0, history: [] };
  const without = judgeLocally({ ...base, clues: [] }), holding = judgeLocally({ ...base, clues: m.clues.filter((c) => c.id === q.clueId) });
  if (without.grade !== 'smooth' || holding.grade !== 'shaky') fail(`${q.id}: wrong number without the clue ${without.grade}, with it ${holding.grade}`);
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
