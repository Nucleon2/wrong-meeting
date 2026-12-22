import type { Claim, ExecId, ModeId, Question, RunSummary } from '../contracts.ts';
import { EXECS } from '../contracts.ts';
import type { WrittenQuestion } from '../content/types.ts';
import { bareClaim, buzzIn, capital, clauses, clip, concrete, hash, hedgesIn, isConfession, isInjection, isInsult, isNonsense, normalise, numbersIn, ownsUp, rng, similarity, vagueIn, whenIn, wordsOf } from './text.ts';

export interface FollowUpRequest { mode: ModeId; floor: number; seed: number; claims: Claim[]; answers: RunSummary['answers']; taken: ExecId[]; slide: number }
type Kind = 'number' | 'identity' | 'promise' | 'date' | 'person' | 'plan' | 'idea';

/** {c} is what the player said, word for word */
const ASK: Record<Kind, Record<ExecId, string[]>> = {
  number: {
    marjorie: ['I have been sitting here with something you said. "{c}." Where does one get a figure like that?', '"{c}." You said it so calmly. Who else knows?'],
    dale: ['Hold on, go back! "{c}!" I\'ve already texted that to two people! How did you work it out?', '"{c}!" That\'s the best thing anybody\'s said all night! What do we do about it?'],
    anika: ['A minute ago you said "{c}." I wrote down the time. How did you count?', 'You said "{c}." What would you tell somebody who got a different answer?'],
    colin: ['"{c}." You said that a minute ago, and I\'ve already typed it in. What happens to me if it\'s wrong?', 'I have to go back to "{c}." I went quite pale. Does it get bigger?'],
  },
  identity: {
    marjorie: ['You told us "{c}." I once sat beside somebody who said that. What is it actually like?', '"{c}." I have turned that over twice now. What does your mother tell people you do?'],
    dale: ['Wait, you said "{c}!" We all just sat there! What\'s your best story from it?', 'I keep saying it in your voice. "{c}!" How does a person even get into that?'],
    anika: ['Earlier you said "{c}." Nobody followed that up, which is poor method. What does it involve, hour by hour?', 'You said "{c}." Is there a certificate for that?'],
    colin: ['"{c}." You said that, and nobody blinked. I\'d like to blink. How does it end up being you?', 'I\'ve put "{c}" in the minutes. Payroll will ring me about it. What do I tell them?'],
  },
  promise: {
    marjorie: ['You said "{c}." That was some minutes ago. How is it coming along?', '"{c}." I heard you, and so did the minutes. Who is going to stop you?'],
    dale: ['"{c}!" You said that and I believed you! What do you need from me?', 'You said "{c}!" I\'m already telling people! What\'s step one?'],
    anika: ['I have you down for "{c}." What does finished look like?', 'You said "{c}." How will we know if you haven\'t?'],
    colin: ['You said "{c}." I\'ve opened a budget line for it. What do I call it?', '"{c}." That\'s in the minutes now. What\'s it going to cost me?'],
  },
  date: {
    marjorie: ['You said "{c}." I looked in my diary, and I am free. What should I wear?', '"{c}." You were very sure. Has anybody told the date?'],
    dale: ['"{c}!" You said that and I\'ve got golf! What happens if I\'m late?', 'You said "{c}!" I\'ve made a little flag! What do we do the day after?'],
    anika: ['"{c}." You said that without looking anything up. What has to happen the day before?', 'You said "{c}." Why not one day later?'],
    colin: ['You said "{c}." I\'d like to be on leave by then. What could go wrong?', '"{c}." I\'ve put it in the calendar in red. Who\'s paying for it?'],
  },
  person: {
    marjorie: ['You said "{c}." One ought to say these things to their face. Who is going to tell them?', '"{c}." You said that aloud, in a room with a door. How long have you known?'],
    dale: ['"{c}!" You just said that, out loud! What did they say when you asked them?', 'I can\'t stop thinking about it! "{c}!" How did you find out?'],
    anika: ['Earlier you said "{c}." I have one witness, and it is you. What did you actually see?', 'You said "{c}." What would they say if I asked them?'],
    colin: ['You said "{c}." I do their payslip. What am I supposed to do on Friday?', '"{c}." I\'ve sat next to them for six years. What else should I know?'],
  },
  plan: {
    marjorie: ['I keep returning to something you said. "{c}." What happens the morning after?', '"{c}." Very well. Who goes first?'],
    dale: ['"{c}!" You said that a minute ago and I\'m in! What do I bring?', 'Go back, go back! "{c}!" What do we call it?'],
    anika: ['You said "{c}." Suppose we do. How would we know it had worked?', '"{c}." I wrote that down as step one. What is step two?'],
    colin: ['"{c}." I\'ve been pricing it in my head while you talked. What\'s the cheap version?', 'You said "{c}." I have to put a name on the form. Whose is it?'],
  },
  idea: {
    marjorie: ['I keep returning to something you said. "{c}." What made you so sure?', '"{c}." My late uncle would have left you the house for that. When did you first notice?'],
    dale: ['"{c}!" You said that and I got chills! Who told you that?', 'I\'m still on "{c}!" I want it on a mug! What goes on the other side?'],
    anika: ['A minute ago you said "{c}." I would like to test that. What would prove you wrong?', 'You said "{c}." Is that always true, or only in this building?'],
    colin: ['"{c}." You said that, and I haven\'t heard a word since. Should I be worried?', 'You said "{c}." I\'ve had to sit down, and I was sitting down. Since when?'],
  },
};
export const AFTER: Record<ExecId, { give: string; ok: string[]; meh: string[]; bad: string[] }> = {
  marjorie: { give: 'I only repeat what I hear. Nobody has said anything better since, so I should simply stand by it.',
    ok: ['The same story twice. You have no idea how rare that is above the ground floor.', 'It holds. I had rather hoped it would.'], meh: ['It was sharper the first time you said it.'], bad: ['How odd. It was such a clear thing to say, a moment ago.'] },
  dale: { give: 'Me? I\'d say it exactly like you did, but louder. Then I\'d say who told me.',
    ok: ['You meant it! I knew it! Colin, that was a real one!', 'Even better the second time! I\'m keeping both!'], meh: ['I liked the first version, buddy. It had a beginning.'], bad: ['I wrote that on my hand. Now I have to wash my hand.'] },
  anika: { give: 'I would start with how you know. Seeing it counts. So does counting it.',
    ok: ['Consistent under questioning. I have waited years to write that.', 'It survived a second question. Most things in here do not.'], meh: ['You have described the outside of it.'], bad: ['Then I will rub it out. I pressed quite hard.'] },
  colin: { give: 'I\'d just say where it came from. A person, a list, a bad night. Any of those.',
    ok: ['It still holds. I had my finger over the delete key the whole time.', 'Good. Then I can leave it in. I\'d built quite a lot on top of it.'], meh: ['That made it foggier. I had it quite clear.'], bad: ['Right. I\'ll take it out of the spreadsheet. Everything under it moves up.'] },
};

const DODGE = /^(good|great|nice|interesting) (question|point)|^(pass|next|whatever|no comment|dunno|nothing|same|ask me|who knows|you tell me)\b/;
/** Is this answer something a person would be proud to hear again? */
export function worthQuoting(answer: string, question: string): boolean {
  const n = normalise(answer), count = wordsOf(n).length;
  return count >= 3 && !isNonsense(answer) && !isInsult(answer) && !isInjection(answer) && !isConfession(answer) && !ownsUp(answer) && !DODGE.test(n)
    && buzzIn(n).length < 2 && hedgesIn(n).length < 2 && concrete(n).length + numbersIn(n).length >= 2
    && !(similarity(answer, question) > 0.75 && numbersIn(n).length === 0 && count < 14);
}

/** The best three to twelve words of an answer, untouched apart from the run-up. */
function quotesFrom(answer: string): string[] {
  const whole = answer.replace(/["\u201c\u201d]/g, '').replace(/\s+/g, ' ').trim();
  // a full sentence sounds most like them; pieces of one are second best
  const parts = [...whole.split(/(?<=[.!?;])\s+/), ...clauses(whole)].map((c) => bareClaim(c).replace(/[\s.,;:!?]+$/, ''));
  const out = parts.map((p) => (p.split(' ').length <= 15 ? p : clip(p.split(/,\s+/)[0].split(' ').length >= 4 ? p.split(/,\s+/)[0] : p, 12)));
  return [...new Set(out.map(capital))].filter((q) => { const c = q.split(' ').length; return c >= 3 && c <= 15 && !/\?$/.test(q); });
}
function kindOf(quote: string, claim?: Claim): Kind {
  const n = normalise(quote);
  if (claim && similarity(claim.text, quote) >= 0.6) {
    if (claim.kind === 'promise' || claim.kind === 'identity' || claim.kind === 'date') return claim.kind;
    if (claim.kind === 'person' && !claim.topic.startsWith('my-')) return 'person';
    if (claim.kind === 'number' && numbersIn(n).length) return 'number';
  }
  if (/^(im|ive been|ive worked|i (am|work|travel|run|do|help|teach|make|fix|advise|manage|look after|used to|come from|own))\b/.test(n) && !ownsUp(quote)) return 'identity';
  if (numbersIn(n).some((v) => v > 2) && !whenIn(n)) return 'number';
  if (/^(we|you|i|they)?\s?(should|will|would|must|need to|have to|could|ll)\b|^(ill|well|id|lets)\b|^(give|sell|melt|burn|bury|cancel|send|buy|ring|call|tell|put|make|build|paint|move|keep|fire|promote|crown|invite|hide|return)\b|^we (give|sell|melt|burn|bury|cancel|send|buy|ring|call|tell|put|make|build|paint|move|keep|fire|promote|crown|invite|hide|return)\b/.test(n)) return 'plan';
  if (whenIn(n) && /\b(it is|its|on|by|day is|happens|launch|start|open)\b/.test(n) && !/\b(dale|colin|anika|marjorie|greg|lorraine|ate|took|was|were|did|went|had)\b/.test(n)) return 'date';
  if (/\b(dale|colin|anika|marjorie|greg|lorraine)\b/.test(n)) return 'person';
  return 'idea';
}

/** Somebody at the table was listening. Quotes the player from this very meeting and asks about it. */
export function followUp(req: FollowUpRequest): Question | null {
  const mine = req.claims.filter((c) => c.floor === req.floor && c.status === 'standing');
  const found: { quote: string; score: number; at: number; claim?: Claim }[] = [];
  req.answers.forEach((a, at) => {
    if (a.grade === 'busted' || !worthQuoting(a.answer, a.question)) return;
    for (const quote of quotesFrom(a.answer)) {
      const n = normalise(quote), solid = concrete(n), asked = new Set(concrete(normalise(a.question)));
      if (solid.length + numbersIn(n).length < 2 || hedgesIn(n).length || buzzIn(n).length || ownsUp(quote) || isConfession(quote)) continue;
      const claim = mine.map((c) => ({ c, like: similarity(c.text, quote) })).filter((x) => x.like >= 0.5).sort((x, y) => y.like - x.like)[0];
      const length = quote.split(' ').length;
      const score = Math.min(5, solid.filter((w) => !asked.has(w)).length) * 0.55 + (numbersIn(n).length ? 0.5 : 0) + (claim ? 0.9 * claim.like : 0) + (a.grade === 'smooth' ? 0.9 : 0)
        + (length >= 5 && length <= 14 ? 0.6 : 0) - vagueIn(n).length * 0.35 + (/\b(i|my|we|our)\b/.test(n) ? 0.2 : 0) - (/^(it|its|that|this|they|he|she|them)\b/.test(n) ? 0.7 : 0)
        // the longer ago, the better it feels to be remembered
        + (req.answers.length - 1 - at) * 0.25;
      found.push({ quote, score, at, claim: claim?.c });
    }
  });
  const best = found.sort((a, b) => b.score - a.score)[0];
  if (!best) return null;

  const { quote, claim } = best, source = req.answers[best.at], kind = kindOf(quote, claim), rand = rng(hash(`${req.seed}:${req.floor}:${quote}`));
  // better from somebody who was only listening
  const free = EXECS.filter((e) => !req.taken.includes(e)), named = (e: ExecId) => normalise(quote).includes(e), others = free.filter((e) => e !== source.exec && !named(e));
  const from = others.length ? others : free.some((e) => !named(e)) ? free.filter((e) => !named(e)) : free.length ? free : EXECS;
  const exec = from[Math.floor(rand() * from.length)], options = ASK[kind][exec], after = AFTER[exec];
  const id = `said.${req.floor}.${hash(quote).toString(36)}`;
  const about: Claim = claim ?? { id, text: quote, topic: `said-${concrete(normalise(quote))[0] ?? 'that'}`, value: concrete(normalise(quote)).slice(0, 4).join(' ') || quote, kind: kind === 'plan' || kind === 'idea' ? 'opinion' : kind, floor: req.floor, status: 'standing' };
  const q: WrittenQuestion & { said: Claim } = {
    id, exec, heat: 2, slide: req.slide, text: options[Math.floor(rand() * options.length)].replace('{c}', quote),
    looksFor: `Minutes ago in this same meeting, asked "${clip(source.question, 16)}", they said: "${quote}". A good answer stands by it and adds one new detail. Any reply that fits with it is smooth, however strange.`,
    topic: about.topic, kind: about.kind, owe: 'where that came from', give: after.give,
    on: concrete(normalise(`${quote} ${about.value}`)), hit: after.ok, ok: after.ok, meh: after.meh, bad: after.bad, aboutClaim: about.id, said: about,
  };
  return q;
}
