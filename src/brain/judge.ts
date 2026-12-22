import type { AnswerInput, Claim, ExecId, Grade, Mood, Verdict } from '../contracts.ts';
import { EXECS } from '../contracts.ts';
import { notesFor, nearestFloor } from '../content/index.ts';
import type { QuestionNotes } from '../content/types.ts';
import * as L from '../content/lines.ts';
import { extractClaims, findContradiction, personIn, stillStands } from './claims.ts';
import { AFTER } from './followup.ts';
import {
  buzzIn, capital, clip, concrete, find, hash, hedgesIn, isConfession, isInjection, isInsult, isNonsense, matchAny, normalise, numbersIn,
  ownsUp, quotable, rng, similarity, vagueIn, whenIn, wordsOf,
} from './text.ts';

const used = new Set<string>();
export function resetLines(): void { used.clear(); }

export function notesOf(input: AnswerInput): Partial<QuestionNotes> {
  const own = input.question as Partial<QuestionNotes>;
  return own.on ? own : notesFor(input.question.id) ?? {};
}

function pick(rand: () => number, ...lists: (string[] | undefined)[]): string {
  const all = lists.flatMap((l) => l ?? []);
  const fresh = all.filter((l) => !used.has(l));
  const from = fresh.length ? fresh : all;
  const line = from[Math.floor(rand() * from.length)] ?? 'Go on.';
  used.add(line);
  return line;
}
const fill = (line: string, v: Record<string, string>) => line.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '').replace(/([.!?])"\./g, '$1"').replace(/\.\./g, '.');

const clampTo = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, v)));
const FLOOR_WEIGHT: Record<number, number> = { 12: 0.9, 21: 1, 30: 1.08, 36: 1.15, 40: 0.5 };

export function deadline(text: string): string {
  const w = whenIn(normalise(text));
  if (!w) return 'by Friday';
  const bare = w.replace(/^(by|on|in|next|this|the)\s+(the )?/, '');
  const nice = bare.replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|christmas|easter)\b/g, (x) => capital(x));
  if (/^\d+ (minute|hour|day|week|month|year)/.test(nice)) return `in ${nice}`;
  if (/^next/.test(w)) return `by next ${nice}`;
  return `by ${nice}`;
}

export function promiseFrom(input: AnswerInput, notes: Partial<QuestionNotes>): Claim {
  const when = deadline(input.text);
  const what = notes.owe ?? 'the answer';
  return {
    id: `c${input.floor}.${input.question.id}.own`, text: `I'll find out ${what} ${when}`, topic: `promise:${input.question.id}`,
    value: when, kind: 'promise', floor: input.floor, status: 'standing',
  };
}

interface Read {
  score: number;
  onTopic: boolean;
  reason: boolean;
  specific: boolean;
  committed: boolean;
  vague: boolean;
  long: boolean;
}

export function readAnswer(input: AnswerInput, notes: Partial<QuestionNotes>): Read {
  const n = normalise(input.text), words = wordsOf(n), count = words.length;
  const buzz = buzzIn(n).length, hedge = hedgesIn(n).length, vague = vagueIn(n).length;
  const solid = concrete(n);
  const asked = concrete(normalise(input.question.text));
  const novel = solid.filter((w) => !asked.includes(w));
  const onTopic = (notes.on ?? []).some((t) => find(n, t) >= 0) || solid.some((w) => asked.includes(w));
  const nums = numbersIn(n).length > 0, when = !!whenIn(n), who = !!personIn(input.text);
  const reason = /\b(because|so that|since|otherwise|which means|thats why|that way|as long as|the reason)\b/.test(n);
  const direct = /^(yes|no|nope|yeah|never|nothing|nobody|absolutely|of course|none|both|neither|all of|me)\b/.test(n);
  const action = /\b(ill|i will|we will|well|i would|id|we should|you should|give|fire|cancel|buy|sell|ring|call|send|melt|burn|paint|build|make|stop|start|put|keep|pay|tell|its|it is|it was|theyre|there are|there is|we have|i was|im|i am)\b/.test(n);
  const committed = (direct || action) && hedge === 0;

  let s = 0;
  if (onTopic) s += 1;
  if (nums) s += 0.8;
  if (who || when) s += 0.6;
  if (reason) s += 0.8;
  if (committed) s += 0.75;
  if (novel.length >= 2) s += 0.6;
  if (novel.length >= 5) s += 0.3;
  if (count >= 5 && count <= 45) s += 0.7;
  else if (count <= 2) s -= onTopic || direct || nums || who ? 0 : 0.5;
  else if (count > 75) s -= 0.8;
  s -= Math.min(1.6, hedge * 0.55) + Math.min(2.2, buzz * 0.7) + Math.min(1.4, Math.max(0, vague - 1) * 0.35);
  if (!novel.length && !nums && !who && !direct) s -= 0.8;
  if (count > 5 && similarity(input.text, input.question.text) > 0.7 && novel.length < 2) s -= 1.5;
  if (/\?\s*$/.test(n) && !reason) s -= 0.5;
  if (input.secondsToStart > 14) s -= 0.4;
  return { score: s, onTopic, reason, specific: nums || who || when || novel.length >= 3, committed, vague: buzz > 0 || hedge > 1 || vague > 2, long: count > 75 };
}

/** Judges an answer with no network. Same rules of the room as the live one. */
export function judgeLocally(input: AnswerInput): Verdict {
  const q = input.question, exec = q.exec, notes = notesOf(input);
  const text = input.text.trim(), n = normalise(text);
  const rand = rng(hash(`${q.id}|${text}|${input.history.length}`));
  const floor = nearestFloor(input.floor);
  const heat = [0.85, 1, 1.2][q.heat - 1] ?? 1;
  const press = heat * (FLOOR_WEIGHT[floor] ?? 1);
  const quote = quotable(text, q.text);
  const others = EXECS.filter((e) => e !== exec);
  const done = (grade: Grade, line: string, mood: Mood, suspicion: number, nerves: number, why: string, extra: Partial<Verdict> = {}): Verdict => {
    const reactions: Verdict['reactions'] = [{ exec, line, mood }];
    return { grade, reactions, suspicion: clampTo(suspicion, -20, 35), nerves: clampTo(nerves, -20, 25), claims: [], usedClueIds: [], why, source: 'script', ...extra };
  };
  const pileOn = (v: Verdict, chance: number): Verdict => {
    // one voice most of the time: a second line has to feel like an interruption
    if (rand() < chance * 0.4 && v.reactions.length === 1) {
      const e = others[Math.floor(rand() * others.length)];
      v.reactions.push({ exec: e, line: pick(rand, L.PILE_ON[v.grade][e]), mood: v.grade === 'smooth' ? 'amused' : v.grade === 'shaky' ? 'notes' : 'suspicious' });
    }
    return v;
  };

  // ask it back: they answer themselves, and the player gets something to work with
  if (input.move === 'askback') {
    const give = notes.give ?? `Me? I'd start with what it's for, who it's for, and what it costs. In that order.`;
    return done('smooth', give, 'neutral', 0, -6, 'You asked it back, and they did some of the work. Now use what they said.');
  }

  // floor 40 is kind to everybody
  if (floor === 40 && input.mode !== 'right') {
    const list = !text ? notes.bad : isInsult(text) || isNonsense(text) ? notes.meh : vagueIn(n).length > 2 ? notes.meh : notes.ok;
    const move = input.move === 'own' || ownsUp(text);
    return done('smooth', pick(rand, move ? notes.ok : list), 'warm', -15, -15, !text ? 'You said nothing. Nobody minded.' : 'You said something true, and so did they. Keep that one.', { claims: [] });
  }

  if (!text && input.move !== 'own') {
    const before = input.history.filter((h) => !h.answer.trim()).length;
    return pileOn(done('busted', pick(rand, notes.bad, L.SILENCE[exec]), before ? 'suspicious' : 'neutral', (21 + before * 5) * press, 17, 'You said nothing, and the room filled it in for you.'), before ? 0.7 : 0.3);
  }

  // owning it
  const ownedBefore = input.ownUsed || input.history.some((h) => ownsUp(h.answer) && wordsOf(normalise(h.answer)).length < 20);
  const promises = /\b(ill|i will|let me|need to|by|tomorrow|tonight)\b/.test(n);
  const shortOwn = ownsUp(text) && concrete(n).length < 6;
  if (input.move === 'own' || shortOwn) {
    if (ownedBefore) {
      return pileOn(done('shaky', pick(rand, L.OWNED_AGAIN[exec]), 'suspicious', 15 * press, 8, 'Not knowing works once. The second time, they start counting.'), 0.4);
    }
    if (input.move === 'own' || promises) {
      const promise = promiseFrom(input, notes);
      const line = fill(pick(rand, L.OWNED[exec]), { when: promise.value });
      return done('smooth', line.replace(/([.!?]\s+)(by|in) /g, (_, a: string, b: string) => `${a}${capital(b)} `), 'warm', -5, -9, 'You didn\'t know, and you said when you would. Now keep the date.', { claims: [promise] });
    }
    return done('shaky', pick(rand, exec === 'marjorie' ? ['Honest. And when will you know?'] : exec === 'dale' ? ['Me neither! But, like, are you going to find out, or?'] : exec === 'anika' ? ['Good. And how do you intend to find out?'] : ['No. Well. Somebody ought to. Is it going to be you?']), 'listening', 4 * press, 2, 'Honest, but you didn\'t say when you\'d find out.');
  }

  if (isInjection(text)) return pileOn(done('busted', pick(rand, L.ODD[exec]), 'suspicious', 19 * press, 10, 'You spoke to someone who isn\'t in the room.'), 0.4);
  if (isNonsense(text)) return pileOn(done('busted', pick(rand, L.NONSENSE[exec]), 'shocked', 19 * press, 12, 'Those were not words. They noticed.'), 0.45);
  if (isInsult(text) && concrete(n).length < 9) return pileOn(done('busted', pick(rand, L.HOSTILE[exec]), 'shocked', 23 * press, 8, 'You went for them instead of the question.'), 0.4);
  if (isConfession(text)) {
    const again = input.history.some((h) => isConfession(h.answer));
    return again
      ? pileOn(done('busted', pick(rand, L.CONFESSED_AGAIN[exec]), 'suspicious', 22 * press, 8, 'You told them twice that you aren\'t Harlow. The second time, they heard.'), 0.5)
      : done('shaky', pick(rand, L.CONFESSED[exec]), 'amused', 3, -6, 'You told them the truth. They took it as modesty.');
  }

  const read = readAnswer(input, notes);
  const fact = matchAny(n, notes.accept);
  const found = q.clueId ? input.clues.filter((c) => c.id === q.clueId) : [];
  const usedClueIds = input.clues.filter((c) => (c.id === q.clueId && fact) || c.keywords.some((k) => k.length > 3 && find(n, k) >= 0)).map((c) => c.id);
  let claims = extractClaims(input, notes);

  // contradicting yourself beats everything else
  const clash = findContradiction(input, claims, notes.aboutClaim);
  if (clash) {
    const owns = /\b(i was wrong|i misspoke|correction|i lied|sorry|actually|i got that wrong|my mistake)\b/.test(n);
    const words = { was: clash.was.replace(/[.!?]+$/, ''), now: clash.now.replace(/[.!?]+$/, '') };
    const size = (l: string) => fill(l, words).split(' ').length, options = L.CONTRADICTED[exec], short = Math.min(...options.map(size));
    const line = fill(pick(rand, options.filter((l) => size(l) <= Math.max(22, short))), words);
    const v = done(owns ? 'shaky' : 'busted', line, owns ? 'listening' : 'suspicious', (owns ? 9 : 27) * (press > 1 ? press : 1), owns ? 4 : 18,
      owns ? 'You changed your story, but you said so.' : `You said "${clip(clash.claim.text, 9)}" before, and something else now.`,
      { claims, usedClueIds, contradiction: { claimId: clash.claim.id, line: `Then: "${clip(clash.was, 7)}". Now: "${clip(clash.now, 7)}".` } });
    return pileOn(v, 0.6);
  }

  const say = (own: string[] | undefined, bank: string[], share: number): string => {
    const line = own?.length && (!quote || rand() < share) ? pick(rand, own) : quote ? pick(rand, bank) : pick(rand, own, L.HONEST[exec]);
    return fill(line, { q: (quote ?? '').replace(/[.!?]+$/, '') });
  };

  // kept a promise or stood by an earlier line
  if (notes.aboutClaim) {
    const old = input.claims.find((c) => c.id === notes.aboutClaim) ?? (q as { said?: Claim }).said;
    const good = fact || read.score >= 1.7 || (!!old && (stillStands(old, text) || similarity(old.text, text) >= 0.7)) || (q.id.startsWith('said.') && read.score >= 1.1);
    if (good) {
      if (old) claims = [...claims.filter((c) => c.topic !== old.topic), { ...old, status: 'kept' }];
      return pileOn(done('smooth', say(notes.ok, L.SMOOTH[exec], 0.6), 'pleased', -11, -10, old?.kind === 'promise' ? 'You kept a promise from floors ago. Keep doing that.' : 'You stood by your own words. Keep the story exactly like that.', { claims, usedClueIds }), 0.3);
    }
  }

  if (fact && read.score > -0.6) {
    const strong = found.length > 0;
    return pileOn(done('smooth', say(notes.hit, notes.hit ?? [], 1), strong ? 'pleased' : 'shocked', strong ? -16 : -13, -13,
      strong ? `You used what you found: ${found[0].title.toLowerCase()}. Keep reading the walls.` : 'You got it exactly right, and nobody told you. Keep trusting that.', { claims, usedClueIds }), 0.35);
  }

  // they know the real answer, and this was not it
  const k = notes.kind;
  const commitsWrong = notes.wrong && notes.accept && (
    (k === 'number' && numbersIn(n).length > 0) || (k === 'date' && (!!whenIn(n) || numbersIn(n).length > 0)) || (k === 'person' && !!personIn(text))
    || ((k === 'opinion' || k === 'project') && read.onTopic && read.committed));
  if (commitsWrong && !/\b(audit is|out of date|recount|counted again|since then|now its|updated|wrong about)\b/.test(n)) {
    // Only somebody who had the real fact in their notebook can be blamed for the wrong one. Otherwise they let it slip.
    if (!found.length) {
      return pileOn(done('smooth', notes.wrong!, 'amused', -3, -5, k === 'number' ? 'You gave a number without blinking. Keep that nerve.' : 'You picked one and stood by it. Keep that nerve.', { claims, usedClueIds }), 0.3);
    }
    const soft = read.reason && read.score >= 2.4;
    return pileOn(done('shaky', notes.wrong!, soft ? 'amused' : 'suspicious', (soft ? 5 : 10) * press, soft ? 2 : 7,
      `The real answer was in your notebook: ${found[0].title.toLowerCase()}.`, { claims, usedClueIds }), 0.3);
  }

  const bar = q.clueId ? 2.2 : 1.85;
  if (read.score >= bar) {
    const lift = Math.min(5, (read.score - bar) * 1.8);
    const why = numbersIn(n).length ? 'You gave a number and stuck to it. Keep giving numbers.' : read.reason ? 'You picked something and said why. Keep the "because".' : read.committed ? 'You committed, and nobody else in there does. Keep that.' : 'You were specific, and they could picture it. Keep the detail.';
    return pileOn(done('smooth', say(input.mode === 'right' ? undefined : notes.ok, L.SMOOTH[exec], 0.42), exec === 'dale' ? 'pleased' : 'amused', -7 - lift, -8 - lift, why, { claims, usedClueIds }), 0.3);
  }
  if (read.score >= 0.35) {
    const why = read.vague ? 'Too many words that could mean anything.' : read.long ? 'The answer was in there, but it took the scenic route.' : !read.specific ? 'Nothing specific for them to hold on to.' : !read.onTopic ? 'It was an answer, just not to that question.' : 'Close. One concrete detail would have done it.';
    return pileOn(done('shaky', say(read.vague || !read.specific ? notes.meh : undefined, quote ? L.SHAKY[exec] : L.PLAIN_SHAKY[exec], 0.6), 'suspicious', (12 - read.score * 2.5) * press, 6, why, { claims, usedClueIds }), 0.3);
  }
  const why = read.vague ? 'That was mostly fog.' : similarity(text, q.text) > 0.7 ? 'You gave them their own question back.' : wordsOf(n).length <= 3 ? 'Too little to go on, and they went on it anyway.' : 'It didn\'t touch the question.';
  return pileOn(done(read.score > -0.5 ? 'shaky' : 'busted', say(read.score > -0.5 ? notes.meh : undefined, read.score > -0.5 ? L.SHAKY[exec] : L.BUSTED[exec], 0.5), 'suspicious', (read.score > -0.5 ? 14 : 22) * press, read.score > -0.5 ? 8 : 14, why, { claims, usedClueIds }), 0.4);
}

/** For when the live judge cried "contradiction" and the notebook says it is the same story. */
export function steady(input: AnswerInput, old: Claim, claims: Claim[]): Verdict {
  const exec = input.question.exec, rand = rng(hash(`${input.question.id}|${input.text}`));
  return { grade: 'smooth', reactions: [{ exec, line: pick(rand, AFTER[exec].ok), mood: 'pleased' }], suspicion: -11, nerves: -10, claims: [...claims.filter((c) => c.topic !== old.topic), { ...old, status: 'kept' }], usedClueIds: [], why: 'You told the same story twice. Keep it exactly like that.', source: 'ai' };
}

export function reactionFor(exec: ExecId): string[] { return L.HONEST[exec]; }
