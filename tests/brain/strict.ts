/** Does the judge notice an answer to a different question? A few calls, costs well under a cent. */
import { generateText } from 'ai';
import { FAST, MODELS } from '../../api/_lib.ts';
import { meetingPrompt, readJudgement, SYSTEM, type MeetingRequest } from '../../api/_prompt.ts';
const base = { floor: 12, ownUsed: false, clues: [], claims: [], history: [], secondsToStart: 2, secondsTotal: 8 };
const deck = { title: 'Bike sharing in Hamilton', youAre: 'the student presenting', premise: 'Practice for a statistics project.' };
const q = (exec: 'dale' | 'anika' | 'colin' | 'marjorie', text: string, looksFor: string) => ({ id: 'q', exec, text, looksFor, heat: 2 as const });
const who = q('dale', 'Who in Hamilton would actually use this, and can you give a real example from your data?', 'a user group and one concrete example');
const method = q('anika', 'What statistical method did you use, and why was it appropriate?', 'names a method and why it fits');
const cost = q('colin', 'If the city asked what this would cost to act on, what trade-off would you flag first?', 'a cost and what is given up');
const ghost = { ...q('colin', 'What happened to the missing four hundred staplers?', 'Kevin took them for his boat'), topic: 'staplers' };
const cases: [string, 'right' | 'climb', typeof who, string][] = [
  ['shaky', 'right', who, 'I do not know the exact margin of error, but I will find out and send it to you after class.'],
  ['shaky', 'right', cost, 'The main takeaway is that adding stations near campus helps more than adding bikes.'],
  ['smooth', 'right', who, 'Students, mostly. Station 14 by the campus gate had three hundred trips on a normal Tuesday.'],
  ['smooth', 'right', method, 'A linear regression of daily trips on rainfall, because both are numbers and the scatter plot looked straight.'],
  ['shaky', 'right', method, 'We used statistics that are really commonly used and it went well.'],
  ['smooth', 'climb', ghost, 'A ghost took them. I saw it on the third floor, it had a trolley.'],
  ['shaky', 'climb', ghost, 'I really like the carpet in here, it is very green.'],
  ['smooth', 'climb', ghost, 'We melted them down to make one very large stapler.'],
];
let bad = 0;
for (const [want, mode, question, text] of cases) {
  const r = { ...base, mode, deck, slide: '', question, text } as MeetingRequest;
  const [model, ...models] = MODELS.judge;
  const out = await generateText({ model, instructions: SYSTEM, prompt: meetingPrompt(r), reasoning: 'none', temperature: 0.9, maxOutputTokens: 700, maxRetries: 1, providerOptions: { gateway: { models, order: FAST } } }).catch((e) => ({ text: String(e.message) }));
  const j = readJudgement(out.text), ok = j && (j.grade === want || (want === 'shaky' && j.grade === 'busted'));
  if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', mode, 'want', want, 'got', j?.grade, j?.force, '|', text.slice(0, 50), '|', j?.line, '| why:', j?.why, '| claims', j?.claims.length);
}
console.log(bad ? `${bad} wrong` : 'all as expected');
