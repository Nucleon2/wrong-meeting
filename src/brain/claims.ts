import type { AnswerInput, Claim } from '../contracts.ts';
import type { QuestionNotes } from '../content/types.ts';
import { bareClaim, capital, clauses, clip, concrete, normalise, numbersIn, quotable, whenIn } from './text.ts';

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
    if ((city || proper) && c) add(/\boffice\b/.test(normalise(c)) || !/\bwas\b|\bworked\b/.test(place[0]) ? 'office' : 'background', city ?? proper!, 'identity', c);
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

/** An earlier claim that this answer cannot live with. */
export function findContradiction(input: AnswerInput, fresh: Claim[], aboutClaim?: string): { claim: Claim; was: string; now: string } | null {
  const n = normalise(input.text);
  if (!n) return null;
  for (const old of input.claims) {
    if (old.status === 'contradicted') continue;
    const same = fresh.find((c) => c.topic === old.topic && c.id !== old.id);
    if (same && ['office', 'tenure', 'name', 'studied'].includes(old.topic) || same && (old.kind === 'number' || old.kind === 'date' || old.kind === 'person') && !old.topic.startsWith('my-')) {
      const a = numbersIn(normalise(old.value))[0], b = numbersIn(normalise(same!.value))[0];
      const differs = a !== undefined && b !== undefined ? Math.abs(a - b) > Math.max(a, b) * 0.03 : !normalise(old.value).includes(normalise(same!.value)) && !normalise(same!.value).includes(normalise(old.value));
      if (differs) return { claim: old, was: quotable(old.text) ?? old.value, now: quotable(same!.text) ?? same!.value };
    }
    // "I have never been to Zurich"
    const keys = concrete(normalise(old.value)).filter((w) => w.length > 3).slice(0, 3);
    for (const k of keys) {
      if (new RegExp(`\\b(never|not|didnt|dont|wasnt|havent|isnt|no)\\b(\\s\\w+){0,4}\\s${k}\\b`).test(n) && !/\b(never|not|didnt|dont|wasnt|havent|isnt|no)\b/.test(normalise(old.text))) {
        return { claim: old, was: old.text, now: clip(input.text, 7) };
      }
    }
    if (aboutClaim === old.id && /\b(i never said|didnt say|never said|i lied|made (that|it) up|wasnt true|isnt true|not true|that was a lie)\b/.test(n)) {
      return { claim: old, was: old.text, now: clip(input.text, 7) };
    }
  }
  return null;
}
