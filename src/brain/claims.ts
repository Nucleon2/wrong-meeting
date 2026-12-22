import type { AnswerInput, Claim } from '../contracts.ts';
import type { QuestionNotes } from '../content/types.ts';
import { bareClaim, capital, clauses, clip, clipped, concrete, normalise, numbersIn, quotable, whenIn, wordsOf } from './text.ts';

const CITIES = 'zurich london paris berlin geneva tokyo dubai leeds bristol manchester glasgow edinburgh cardiff dublin belfast new york boston chicago toronto milan rome madrid lisbon oslo stockholm copenhagen helsinki vienna prague munich frankfurt amsterdam brussels singapore sydney melbourne mumbai delhi karachi lahore cairo lagos swindon slough croydon luton hull reading basingstoke'.split(' ');
const NAMES = ['dale', 'colin', 'anika', 'marjorie', 'greg', 'lorraine', 'ravi', 'tom', 'gerald', 'deborah'];

export function personIn(raw: string): string | null {
  const n = normalise(raw);
  for (const p of NAMES) if (new RegExp(`\\b${p}\\b`).test(n) && !new RegExp(`\\b(not|isnt|wasnt) ${p}\\b`).test(n)) return p;
  const m = /(?:^|[^.!?]\s)([A-Z][a-z]{2,})\b/.exec(raw.replace(/^\s*\w+/, 'x'));
  return m ? m[1].toLowerCase() : null;
}

const firstPerson = (s: string) => /\b(i|im|ive|id|ill|we|were|weve|well|my|our)\b/.test(normalise(s));
const clauseWith = (raw: string, test: (n: string) => boolean) => clauses(raw).find((c) => test(normalise(c)));

/** Pulls the things worth writing in the notebook out of an answer. At most two. */
export function extractClaims(input: AnswerInput, notes: Partial<QuestionNotes>): Claim[] {
  const raw = input.text.trim();
  if (!raw) return [];
  const n = normalise(raw);
  const out: Claim[] = [];
  const add = (topic: string, value: string, kind: Claim['kind'], text: string) => {
    if (!value || out.length >= 2 || out.some((c) => c.topic === topic)) return;
    out.push({ id: `c${input.floor}.${input.question.id}.${out.length + 1}`, topic, value: value.trim(), kind, text: capital(clip(bareClaim(text), 13)), floor: input.floor, status: 'standing' });
  };

  // about the player, whatever was asked
  const place = /\b(?:im|i am|we are|were|i came|i come|flew|flown|transferred|moved|based|working|i work|i worked|i was)\b[^.?!]{0,24}?\b(?:from|in|at|out of)\s+(?:the\s+)?((?:[a-z]+\s){0,1}[a-z]+)/.exec(n);
  if (place) {
    const words = place[1].split(' ');
    const city = CITIES.find((c) => new RegExp(`\\b${c}\\b`).test(place[1]));
    const proper = words.find((w) => new RegExp(`\\b${w.charAt(0).toUpperCase()}${w.slice(1)}\\b`).test(raw));
    const c = clauseWith(raw, (x) => x.includes(city ?? proper ?? '\u0000'));
    if ((city || proper) && c) add(/\boffice\b/.test(normalise(c)) || /\b(based|transferred|work|working)\b/.test(place[0]) ? 'office' : /^(im|i am|we are|were)\b.*\bfrom\b/.test(place[0]) ? 'home' : 'background', city ?? proper!, 'identity', c);
  }
  const years = /\b(\d+) (years?|months?|weeks?|decades?)\b/.exec(n);
  if (years && firstPerson(raw)) {
    const c = clauseWith(raw, (x) => x.includes(years[0]));
    if (c && /\b(here|been|worked|spent|was|have|for)\b/.test(normalise(c))) add('tenure', `${years[1]} ${years[2].replace(/s$/, '')}`, 'identity', c);
  }
  const called = /\b(?:my name is|im called|call me)\s+([a-z]+)/.exec(n);
  if (called) add('name', called[1], 'identity', clauseWith(raw, (x) => x.includes(called[0])) ?? raw);
  const studied = /\b(?:phd|doctorate|degree|masters|studied|trained)\b[^.?!]{0,12}?\b(?:in|as|at)?\s+([a-z]+)/.exec(n);
  if (studied) add('studied', studied[1], 'identity', clauseWith(raw, (x) => x.includes(studied[0])) ?? raw);
  const mine = /\bmy (wife|husband|dog|cat|mother|mum|mom|father|dad|brother|sister|uncle|aunt|boss|grandmother|horse|lawyer)\b/.exec(n);
  if (mine) { const c = clauseWith(raw, (x) => x.includes(mine[0])); if (c) add(`my-${mine[1]}`, normalise(c), 'person', c); }
  const never = /\bi(?:ve| have)? (never|always)\b/.exec(n);
  if (never) { const c = clauseWith(raw, (x) => x.includes(never[0])); if (c) add(`${never[1]}-${concrete(normalise(bareClaim(c)))[0] ?? 'did'}`, normalise(c), 'identity', c); }
  const will = /\b(?:ill|i will|well|we will|i promise)\b (?!be\b|say\b|be honest)([a-z]+ [a-z0-9 ]+)/.exec(n);
  if (will && /^(send|get|find|have|deliver|bring|do|email|call|ring|fix|cancel|write|build|buy|pay|make|give|show|finish|launch|replace|hire|fire|test|check|put|take|sort|move|sell)/.test(will[1])) {
    const c = clauseWith(raw, (x) => x.includes(will[0].slice(0, 14)));
    if (c) add(`promise:${input.question.id}`, whenIn(n) ?? normalise(will[1]).slice(0, 40), 'promise', c);
  }

  // about the question itself
  const topic = notes.topic;
  if (topic) {
    if (notes.kind === 'number') {
      const v = numbersIn(n)[0];
      if (v !== undefined) add(topic, String(v), 'number', clauseWith(raw, (x) => numbersIn(x).includes(v)) ?? raw);
    } else if (notes.kind === 'date') {
      const v = whenIn(n);
      if (v) add(topic, v, 'date', clauseWith(raw, (x) => x.includes(v)) ?? raw);
    } else if (notes.kind === 'person') {
      const p = personIn(raw);
      if (p) add(topic, p, 'person', clauseWith(raw, (x) => x.includes(p)) ?? raw);
    } else if (!out.length && concrete(n).length >= 2) {
      const c = clauses(raw).sort((a, b) => concrete(normalise(b)).length - concrete(normalise(a)).length)[0];
      add(topic, concrete(normalise(c)).slice(0, 4).join(' '), notes.kind ?? 'opinion', c);
    }
  }
  return out;
}

// ---------------------------------------------------------------- does the new answer clash with an old one?
// The rule of the house: accusing somebody wrongly is far worse than missing a real slip.
const LOOSELY = /\b(about|around|roughly|nearly|almost|approximately|over|under|more than|less than|give or take|or so|close to|just shy|at least)\b/;
const near = (a: number, b: number, slack: number) => Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * slack + 1e-9;
const slackFor = (a: string, b: string) => (LOOSELY.test(a) || LOOSELY.test(b) ? 0.15 : 0.03);
/** every number said, and what two of them make together: a thousand per grey and forty greys is also forty thousand */
function amounts(n: string): number[] {
  const all = numbersIn(n);
  return all.length > 8 ? all : [...all, ...all.flatMap((a, i) => all.slice(i + 1).map((b) => a * b))];
}
const NO = '(?:no|not|never|isnt|wasnt|arent|werent|dont|didnt|havent|hasnt|cant|without)';
const DATEWORD = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|tomorrow|tonight|today|week|month|year|morning|afternoon|evening|day|christmas|easter)$/;
const DAYS = 'monday tuesday wednesday thursday friday saturday sunday'.split(' '), MONTHS = 'january february march april may june july august september october november december'.split(' ');
const stem = (w: string) => w.replace(/(ings?|ed|es|s)$/, '').slice(0, 6);
const words = (n: string) => concrete(n).filter((w) => !/^\d/.test(w) && !DATEWORD.test(w));
const sharesWord = (a: string, b: string) => { const x = new Set(words(a).map(stem)); return words(b).some((w) => x.has(stem(w))); };
const citiesIn = (n: string) => CITIES.filter((c) => new RegExp(`\\b${c}\\b`).test(n) && c !== 'new' && c !== 'reading' && c !== 'york');
function namesIn(raw: string): string[] {
  const n = normalise(raw), out = NAMES.filter((p) => new RegExp(`\\b${p}\\b`).test(n));
  for (const m of raw.matchAll(/(?<=[a-z,]\s)([A-Z][a-z]{2,})\b/g)) { const w = m[1].toLowerCase(); if (!DATEWORD.test(w) && !CITIES.includes(w)) out.push(w); }
  return [...new Set(out)];
}
/** what the number counts: "412 staplers" gives staplers */
function counted(n: string): { v: number; of: string }[] {
  const w = wordsOf(n);
  return w.flatMap((x, i) => (/^\d+(\.\d+)?$/.test(x) ? [{ v: Number(x), of: stem(words(w.slice(i + 1, i + 3).join(' '))[0] ?? '') }] : []));
}
function dateParts(n: string): { day?: string; month?: string; date?: number } {
  const day = DAYS.find((d) => new RegExp(`\\b${d}\\b`).test(n)), month = MONTHS.find((d) => new RegExp(`\\b${d}\\b`).test(n) && (d !== 'may' && d !== 'march' || new RegExp(`(in|on|by|\\d|of) ${d}\\b`).test(n)));
  const m = /\b(?:the|day|january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2})\b(?! (?:year|week|month|day|hour|minute))|\b(\d{1,2}) (?:of )?(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/.exec(n);
  return { day, month, date: m ? Number(m[1] ?? m[2]) : undefined };
}

const THEN: Record<string, string> = { pay: 'paid', buy: 'bought', sell: 'sold', spend: 'spent', have: 'had', go: 'went', take: 'took', make: 'made', lose: 'lost', find: 'found', meet: 'met', run: 'ran', send: 'sent', give: 'gave', get: 'got', eat: 'ate', see: 'saw', keep: 'kept', build: 'built', bring: 'brought', drive: 'drove', write: 'wrote', steal: 'stole', break: 'broke', tell: 'told', win: 'won', hold: 'held', leave: 'left', teach: 'taught', fly: 'flew' };
/** "We never paid forty pounds for the biscuits", after "We paid forty pounds for the biscuits". The verb has to be the same one, with the same things after it. */
function takesBack(o: string, n: string): boolean {
  const key = [...new Set(words(o).map(stem))], verbs = new Set(o.split(' ').map(stem));
  if (key.length < 2) return false;
  for (const m of n.matchAll(/\b(?:never|didnt|did not|dont|do not|havent|have not|hasnt|has not) (?:(?:actually|really|even|ever|once|have|had) )*((\w+)(?: \w+){1,9})/g)) {
    if (!verbs.has(stem(m[2])) && !verbs.has(stem(THEN[m[2]] ?? '-'))) continue;
    // "never paid more than forty" and "don't regret" still stand by it
    if (/\b(more|less|over|under|only|just|until|again|enough|never|not|didnt|dont)\b/.test(m[1])) continue;
    const after = new Set([...words(m[1]).map(stem), stem(THEN[m[2]] ?? m[2])]);
    if (key.filter((w) => after.has(w)).length / key.length >= 0.7) return true;
  }
  return false;
}

/** "I have never been to Zurich", "there are no staplers" */
function denies(old: Claim, n: string): boolean {
  const o = normalise(old.text);
  if (new RegExp(`\\b${NO}\\b`).test(o)) return false;
  if (takesBack(o, n)) return true;
  for (const c of citiesIn(`${o} ${normalise(old.value)}`)) {
    if (new RegExp(`\\b${NO}(?: \\w+){0,3} (?:been|from|in|at|to|worked|work|lived|visited|seen|know|near|heard)(?: \\w+){0,2} ${c}\\b(?! (?:any ?more|now|today|currently|at the moment|this))`).test(n)) return true;
    if (new RegExp(`\\b(?:no such place as|there is no|theres no) ${c}\\b(?! \\w+ without)`).test(n)) return true;
  }
  if (old.kind === 'number') return counted(o).some((x) => x.of.length > 2 && new RegExp(`\\b(?:have|has|got|are|is|theres|were) (?:no|0|zero) ${x.of}`).test(n));
  if (old.kind === 'promise') return /\b(i|we) (never|didnt|did not) (promised?|agreed?|said|say|offered?)(?: (?:that|it|so|such|any\w*)\b|$)/.test(n) && !/\b(never|didnt|did not) (said|say) (it|that) (would|was)\b/.test(n);
  if (old.kind === 'person' && !old.topic.startsWith('my-')) return namesIn(old.text).some((p) => new RegExp(`\\b(?:it|that) (?:wasnt|isnt|was not|is not|was never) ${p}\\b|\\b${p} (?:didnt|did not|never|had nothing)\\b`).test(n));
  return false;
}

/** The sentence that did the denying, not whatever came first. */
const denial = (old: Claim, text: string) => clipped(text.split(/(?<=[.!?])\s+/).find((s) => denies(old, normalise(s))) ?? text, 12);

/** "I have never worked in Zurich in my life", after the Zurich office. No judge has to agree with that one. */
export function flatDenial(claims: Claim[], text: string): Claim | undefined {
  const n = normalise(text);
  return n ? claims.find((c) => c.status !== 'contradicted' && denies(c, n)) : undefined;
}

/**
 * The live judge says these two clash. Which part of the answer does? It has to share a topic, a number of the same
 * thing, a place, a date or a name with the old claim. If nothing does, there is no contradiction.
 */
export function clashingPart(old: Claim, text: string, fresh: Claim[]): string | null {
  const n = normalise(text), o = normalise(`${old.text} ${old.value}`);
  if (!n) return null;
  if (denies(old, n)) return denial(old, text);
  // saying a promise again is keeping it, unless the day moved
  const was = dateParts(o), now = dateParts(n), moved = (!!was.day && !!now.day && was.day !== now.day) || (!!was.month && !!now.month && was.month !== now.month) || (was.date !== undefined && now.date !== undefined && was.date !== now.date);
  if (old.kind === 'promise' && !moved && !/\b(cant|cannot|wont|will not|not going to|no plan|there is no|theres no|forget it|cancel\w*)\b/.test(n)) return null;
  const twin = fresh.find((c) => c.id !== old.id && c.topic === old.topic && !['other', '', 'open'].includes(c.topic));
  if (twin) return twin.text;
  const cities = citiesIn(o), names = namesIn(old.text), counts = counted(o);
  const part = clauses(text).find((raw) => {
    const c = normalise(raw);
    return sharesWord(o, c) || (cities.length > 0 && citiesIn(c).length > 0) || names.some((p) => new RegExp(`\\b${p}\\b`).test(c))
      || (moved && Object.values(dateParts(c)).some((x) => x !== undefined)) || (old.kind === 'number' && counted(c).some((x) => !x.of || counts.some((y) => !y.of || y.of === x.of)));
  });
  return part ? clipped(part, 12) : null;
}

/** Everything that could be checked in the old claim turns up again in the new answer, so it is the same story. */
export function stillStands(old: Claim, text: string): boolean {
  const n = normalise(text), o = normalise(old.text);
  if (!n || denies(old, n)) return false;
  const facts = [...numbersIn(o)], cities = citiesIn(o), names = namesIn(old.text), when = dateParts(o), now = dateParts(n), slack = slackFor(o, n), said = amounts(n);
  if (!facts.length && old.kind === 'number') facts.push(...numbersIn(normalise(old.value)));
  if (facts.length || cities.length || names.length || when.day || when.month) {
    return facts.every((a) => said.some((b) => near(a, b, slack))) && cities.every((c) => n.includes(c)) && names.every((p) => new RegExp(`\\b${p}\\b`).test(n))
      && (!when.day || when.day === now.day) && (!when.month || when.month === now.month);
  }
  const key = words(o).map(stem), here = new Set(words(n).map(stem));
  return key.length >= 2 && key.filter((w) => here.has(w)).length / key.length >= 0.7 && new RegExp(`\\b${NO}\\b`).test(n) === new RegExp(`\\b${NO}\\b`).test(o);
}

function clashes(old: Claim, input: AnswerInput, fresh: Claim[], about: boolean): { was: string; now: string } | null {
  const n = normalise(input.text), o = normalise(old.text), parts = clauses(input.text);
  const twin = fresh.find((c) => c.topic === old.topic && c.id !== old.id && !['other', '', 'open'].includes(c.topic));
  const sameThing = about || !!twin;
  // a clause that talks about the old subject, or about nothing else ("It's Tuesday.")
  const onIt = (c: string) => sharesWord(o, normalise(c)) || (sameThing && words(normalise(c)).length <= (/^(it|its|that|thats|there|theres|no|actually|only|just)\b/.test(normalise(c)) ? 1 : 0));
  const was = quotable(old.text) ?? old.value, hit = (c: string | undefined) => ({ was, now: quotable(c ?? input.text) ?? clip(input.text, 7) });

  const cities = citiesIn(`${o} ${normalise(old.value)}`);
  if (cities.length && ['office', 'home', 'tenure', 'background', 'place', 'location', 'origin', 'identity'].includes(old.topic)) {
    const place = fresh.find((c) => ['office', 'home'].includes(c.topic));
    const same = place && (place.topic === old.topic || (/\boffice\b|\bbased\b/.test(o) ? 'office' : 'home') === place.topic);
    if (same && citiesIn(normalise(place.value)).length && !cities.some((c) => n.includes(c))) return hit(place.text);
  }
  if (['name', 'studied'].includes(old.topic) && twin && !normalise(old.value).includes(normalise(twin.value)) && !normalise(twin.value).includes(normalise(old.value))) return hit(twin.text);

  const before = numbersIn(o).length ? amounts(o) : numbersIn(normalise(old.value)), now = amounts(n), slack = slackFor(o, n);
  if (old.topic === 'tenure' || /\b\d+ (year|month|week)/.test(o) && old.kind === 'identity') {
    const here = /\b(here|the company|this company|vantage|pell|the firm|this job|the job|the office|office)\b/;
    const line = parts.find((c) => /\b\d+ (year|month|week)/.test(normalise(c)));
    if (line && before.length && here.test(o) && (here.test(normalise(line)) || cities.some((c) => normalise(line).includes(c))) && !now.some((a) => before.some((b) => near(a, b, slack)))) return hit(line);
    return null;
  }
  if (old.kind === 'number' && before.length && numbersIn(n).length && !now.some((a) => before.some((b) => near(a, b, slack)))) {
    const olds = counted(o);
    for (const c of parts) for (const x of counted(normalise(c))) {
      const match = olds.some((y) => y.of && y.of === x.of), open = !x.of || olds.every((y) => !y.of);
      if (match && !/^(year|month|week|day|hour|minute|percen|people|time|pound|dollar|euro)$/.test(x.of) || sameThing && (match || open) && onIt(c)) return hit(c);
    }
  }
  if (old.kind === 'date') {
    const a = dateParts(`${o} ${normalise(old.value)}`);
    for (const c of parts) {
      const b = dateParts(normalise(c)), both = [[a.day, b.day], [a.month, b.month], [a.date, b.date]].filter(([x, y]) => x !== undefined && y !== undefined);
      if (both.length && both.every(([x, y]) => x !== y) && onIt(c) && !(a.day && dateParts(n).day === a.day)) return hit(c);
    }
  }
  if (old.kind === 'person' && !old.topic.startsWith('my-') && sameThing) {
    const olds = namesIn(old.text), news = namesIn(input.text);
    if (olds.length && news.length && !olds.some((p) => new RegExp(`\\b${p}\\b`).test(n))) {
      const c = parts.find((x) => namesIn(`x, ${x}`).length && (/^(no |actually |sorry )*(it was|its|it is|that was|thats) [a-z]+\b/.test(normalise(x)) || sharesWord(o, normalise(x))));
      if (c) return hit(c);
    }
  }
  return null;
}

/** An earlier claim that this answer cannot live with. */
export function findContradiction(input: AnswerInput, fresh: Claim[], aboutClaim?: string): { claim: Claim; was: string; now: string } | null {
  const n = normalise(input.text);
  if (!n) return null;
  for (const old of input.claims) {
    if (old.status === 'contradicted' || stillStands(old, input.text)) continue;
    const about = aboutClaim === old.id;
    if (denies(old, n) || (about && /\b(i never said|didnt say|never said|i lied|made (that|it) up|wasnt true|isnt true|not true|that was a lie)\b/.test(n))) return { claim: old, was: old.text, now: denial(old, input.text) };
    const c = clashes(old, input, fresh, about);
    if (c) return { claim: old, ...c };
  }
  return null;
}
