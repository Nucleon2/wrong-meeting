import type { Claim, Deck, ExecId, ModeId } from '../contracts.ts';
import { ASKED, cloneDeck, meetingsFor, MEETINGS, nearestFloor, notesFor } from '../content/index.ts';
import type { Meeting, WrittenQuestion } from '../content/types.ts';
import { kindOf, type Kind } from './followup.ts';
import { capital, clip, concrete, hash, normalise, rng, wordsOf } from './text.ts';

export interface DeckRequest { mode: ModeId; floor: number; seed: number; claims: Claim[]; topic?: string; usedDeckIds: string[] }

type Template = { fits?: Kind[]; exec: ExecId; heat: 2 | 3; text: string; give: string; ok: string[]; meh: string[]; bad: string[] };

/** {c} is the claim exactly as it stands in the notebook, {f} the floor it was made on */
const CALLBACKS: Record<'promise' | 'fact' | 'number' | 'plan', Template[]> = {
  promise: [
    { exec: 'marjorie', heat: 2, text: 'On floor {f} you made us a promise. "{c}." I have been looking forward to this. Well?',
      give: 'I did some asking of my own while you were in the lift. Not much. Enough to know if you make it up.',
      ok: ['You came back with it. People don\'t, as a rule. I have a drawer full of Fridays.', 'Kept. I shall have to find something else to be disappointed by.'],
      meh: ['I had hoped for the thing itself, and not news of the thing.'], bad: ['I see. It was that sort of promise.'] },
    { exec: 'colin', heat: 2, text: 'I\'ve an entry here from floor {f}. "{c}." It\'s still open. I can\'t sleep when they\'re open.',
      give: 'I\'d settle for a rough one, honestly. A number, a name, a nod. I just want to close the line.',
      ok: ['Closed. I\'m going to tick it. You can watch, if you like.', 'You actually did it. I\'d already written you off. In both senses.'],
      meh: ['So it\'s "ongoing". My knee is ongoing.'], bad: ['Then it stays open. It\'ll be there at Christmas, with the others.'] },
    { exec: 'anika', heat: 3, text: 'Floor {f}. You said, and I wrote it down, "{c}." What did you find out?',
      give: 'I\'ll accept a partial result. One thing you know now that you didn\'t know then.',
      ok: ['You went away, and came back with something. That\'s the scientific method.', 'Good. I had a second question ready for if you hadn\'t. It was awful.'],
      meh: ['That\'s what you knew on floor {f}, but with more words.'], bad: ['A null result. I\'ll record it as such.'] },
  ],
  number: [
    { exec: 'colin', heat: 2, text: 'I built a spreadsheet around something you said on floor {f}. "{c}." Does it still hold?',
      give: 'I\'ve used it in four places. Six, if you count my wife. So a "yes" would be very welcome.',
      ok: ['Good. It all still adds up. I\'d gone quite cold.', 'Then I don\'t have to undo it. You\'ve given me back my weekend.'],
      meh: ['"Broadly" isn\'t something I can type into it.'], bad: ['Right. I\'ll just let the spreadsheet know.'] },
    { exec: 'anika', heat: 3, text: 'On floor {f} you gave us this. "{c}." How did you measure it?',
      give: 'You might have counted. You might have asked someone. I\'d even take "I looked".',
      ok: ['A method. I\'d have used a control, but a method.', 'So it came from somewhere. You\'d be amazed how few of them do.'],
      meh: ['That\'s where the number went. I asked where it came from.'], bad: ['Out of the air, then. I did wonder.'] },
  ],
  plan: [
    { exec: 'marjorie', heat: 2, text: 'You proposed something on floor {f}. "{c}." I let it be. How is it going?',
      give: 'I only ask because somebody has started without you. One hears hammering.',
      ok: ['Then it is under way. I shall stop listening at the door.', 'Good. I had already told people it was.'],
      meh: ['It was a firmer idea downstairs.'], bad: ['Then I shall have to tell them to put the hammer down.'] },
    { exec: 'colin', heat: 2, text: 'On floor {f} you said "{c}." I put some money aside for it. What do I spend it on first?',
      give: 'It\'s not much money. It\'s mostly an envelope. I\'d start with whatever breaks first.',
      ok: ['Right. That\'s the envelope gone, then. It felt good to open it.', 'I can do that. I\'ll need a receipt, even for that.'],
      meh: ['That\'s a direction. I can\'t post a direction to a supplier.'], bad: ['I\'ll put it back in the drawer. It was nice having it out.'] },
  ],
  fact: [
    { fits: ['identity'], exec: 'dale', heat: 2, text: 'I\'ve been telling everybody what you said on floor {f}! "{c}!" What was the best day of it?',
      give: 'I\'ve been filling in the gaps myself. In my version there\'s a helicopter. Is there a helicopter?',
      ok: ['Even better than the way I tell it! And I put a helicopter in!', 'Oh, that\'s good. I\'m using that. I\'m saying it happened to me.'],
      meh: ['That\'s the bit where I put the helicopter in, to be honest.'], bad: ['So there wasn\'t one? Not one good day? Buddy.'] },
    { fits: ['event', 'person'], exec: 'dale', heat: 2, text: 'I\'ve been telling everybody what you said on floor {f}! "{c}!" So what happened next?',
      give: 'I\'ve been filling in the gaps myself. In my version there\'s a helicopter. Is there a helicopter?',
      ok: ['Even better than the way I tell it! And I put a helicopter in!', 'Oh, that\'s good. I\'m using that. I\'m saying it happened to me.'],
      meh: ['That\'s the bit where I put the helicopter in, to be honest.'], bad: ['So it just... ends? I told that at a wedding.'] },
    { exec: 'marjorie', heat: 2, text: 'You told us something on floor {f}. "{c}." I found I kept thinking about it. Tell me more.',
      give: 'I only mean where, and when, and who else was there. The sort of thing one remembers if it happened.',
      ok: ['It holds up. I had rather hoped it would.', 'The details are right. People who invent things always forget the weather.'],
      meh: ['It was sharper the first time you told it.'], bad: ['How odd. It was such a clear memory, nine floors ago.'] },
    { exec: 'anika', heat: 3, text: 'A small thing, from floor {f}. "{c}." Is that true?',
      give: 'I don\'t mind which it is. I mind not knowing which it is.',
      ok: ['Good. I\'ll move it from one column to the other.', 'You answered that without blinking. I was watching for the blink.'],
      meh: ['That was neither a yes nor a no. I\'ve a third column, but it\'s small.'], bad: ['I see. I\'ll use the other column.'] },
  ],
};

/** Turns something the player said on an earlier floor into a question that quotes it word for word. */
export function callbackQuestion(claims: Claim[], floor: number, rand: () => number, taken: ExecId[] = []): WrittenQuestion | null {
  const open = claims.filter((c) => c.status === 'standing' && c.floor < floor && wordsOf(normalise(c.text)).length >= 2);
  if (!open.length) return null;
  const weight = (c: Claim) => (c.kind === 'promise' ? 5 : c.kind === 'identity' ? 3 : c.kind === 'person' || c.kind === 'project' ? 2 : c.kind === 'number' ? 2 : 1) + (c.id.endsWith('.own') ? 2 : 0) + rand();
  const claim = [...open].sort((a, b) => weight(b) - weight(a))[0];
  const said = capital(claim.text.trim().replace(/^["'\u201c\u2018]+|[.!?"\u201d]+$/g, '')), kind = kindOf(said, claim);
  // "How did you measure it?" is for a figure, "what happened next?" is for something that happened
  const set = CALLBACKS[claim.kind === 'promise' ? 'promise' : kind === 'number' || kind === 'plan' ? kind : 'fact'].filter((t) => !t.fits || t.fits.includes(kind));
  const free = set.filter((t) => !taken.includes(t.exec));
  const t = (free.length ? free : set)[Math.floor(rand() * (free.length || set.length))];
  const put = (s: string) => s.replaceAll('{f}', String(claim.floor)).replaceAll('{c}', said);
  const origin = claim.topic.startsWith('promise:') ? notesFor(claim.topic.slice(8)) : undefined;
  return {
    id: `back.${floor}.${claim.id}`, exec: t.exec, heat: t.heat, slide: 0, text: put(t.text),
    looksFor: claim.kind === 'promise'
      ? `They promised: "${said}". A good answer delivers it or gives an honest, specific update.${origin ? ` The real answer was: ${origin.looksFor}` : ''}`
      : `They claimed: "${said}". A good answer stays consistent with it and adds one believable detail.`,
    topic: claim.topic, kind: claim.kind, owe: 'whether that was true', give: put(t.give),
    on: concrete(normalise(`${claim.text} ${claim.value}`)), hit: t.ok, ok: t.ok, meh: t.meh.map(put), bad: t.bad.map(put),
    ...(origin?.accept ? { accept: origin.accept } : {}), aboutClaim: claim.id,
  };
}

/** Puts the questions that will be asked first, and only leaves clues lying about that matter. */
export function tailor(deck: Meeting, req: DeckRequest): Meeting {
  const floor = nearestFloor(req.floor);
  deck.floor = req.floor;
  if (floor === 40) return deck;
  const asked = ASKED[floor] ?? 3;
  const rand = rng(hash(`${deck.id}:${req.seed}:${req.floor}`));
  let first = deck.questions.slice(0, asked);
  const rest = deck.questions.slice(asked);
  if (floor > 12) {
    // leave out a question with no clue if there is one, so the clues you find still count
    const drop = first.findIndex((q, i) => i > 0 && !q.clueId);
    const out = drop > 0 ? drop : !first[0].clueId ? 0 : first.length - 1;
    const kept = first.filter((_, i) => i !== out);
    const back = callbackQuestion(req.claims, req.floor, rand, [kept[0].exec, kept[1]?.exec].filter(Boolean) as ExecId[]);
    if (back) {
      back.slide = kept[0].slide;
      rest.unshift(first[out]);
      first = [kept[0], back, ...kept.slice(1)];
    }
  }
  const needed = new Set(first.map((q) => q.clueId).filter(Boolean));
  const spare = deck.clues.filter((c) => !needed.has(c.id));
  deck.clues = [...deck.clues.filter((c) => needed.has(c.id)), ...spare.slice(0, needed.size < 3 ? 1 : 0)];
  deck.questions = [...first, ...rest];
  return deck;
}

export function writtenDeck(req: DeckRequest): Deck {
  if (req.mode === 'right') return topicDeck(req.topic ?? '', req.floor);
  if (req.mode === 'daily') {
    // the same for everybody, whatever else they have done today
    const rand = rng(req.seed);
    rand();
    return cloneDeck(MEETINGS[Math.floor(rand() * MEETINGS.length)]);
  }
  const all = meetingsFor(req.floor);
  const fresh = all.filter((m) => !req.usedDeckIds.includes(m.id));
  const from = fresh.length ? fresh : all;
  const rand = rng(hash(`${req.seed}:${req.floor}`));
  return tailor(cloneDeck(from[Math.floor(rand() * from.length)]), req);
}

// ---------------------------------------------------------------- Right Meeting, with no network
export function topicTitle(topic: string): string {
  const first = topic.trim().replace(/["“”]/g, '').replace(/\s+/g, ' ').split(/(?<=[.!?\n])\s/)[0]
    .replace(/^(i('m| am| have to| need to| will be|'ll be| want to)?\s*(present(ing|ation)?|giving|give|doing|talk(ing)?|pitch(ing)?|defend(ing)?|prepar(e|ing)|practi[cs](e|ing))?\s*(a |an |my |the )?(presentation|talk|pitch|interview|viva)?\s*(on|about|for|of)?\s*)/i, '');
  return capital(clip(first || topic.trim() || 'Your meeting', 9)) || 'Your meeting';
}
export function topicTerms(topic: string): string[] {
  const count = new Map<string, number>();
  for (const w of concrete(normalise(topic))) if (w.length > 3 && !/^\d/.test(w)) count.set(w, 0);
  for (const w of wordsOf(normalise(topic))) if (count.has(w)) count.set(w, count.get(w)! + 1);
  return [...count].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([w]) => w).slice(0, 8);
}
export function topicDeck(topic: string, floor: number): Meeting {
  const title = topicTitle(topic), terms = topicTerms(topic);
  const interview = /\b(interview|job|role|position|hire|hiring|candidate|application|cv|resume)\b/i.test(topic);
  const id = `topic.${hash(topic.trim().toLowerCase()).toString(36)}`;
  const say = (exec: ExecId, heat: 1 | 2 | 3, slide: number, text: string, looksFor: string, owe: string, give: string, bad: string): WrittenQuestion => ({
    id: `${id}.${owe.replace(/\W+/g, '-').slice(0, 24)}`, exec, heat, slide, text, looksFor, topic: owe, kind: 'opinion', owe, give,
    on: [...terms, 'because', 'example', 'people', 'problem', 'time', 'money', 'learned', 'result'],
    hit: [], ok: [], meh: ['I followed the grammar. Give me one real example.', 'You said the kind of thing one says. What is the thing itself?'], bad: [bad],
  });
  const questions = interview ? [
    say('marjorie', 1, 1, 'Do sit. In a sentence or two, why this job?', 'A short, specific introduction and a real reason for wanting this role', 'why I want this', 'I would only need two things. What you do well, and what about this made you apply.', 'It is the first question. It\'s also the only one you knew was coming.'),
    say('dale', 1, 2, 'Tell me about a time something went really well because of you. I love those!', 'A concrete story: situation, what they did, result', 'my best example', 'Mine would be: here\'s the mess, here\'s what I did, here\'s what changed. Three bits. Easy!', 'There must be one! Small is fine! I once fixed a door!'),
    say('anika', 2, 2, 'And a time it went wrong. What did you do about it?', 'An honest failure, their own part in it, what changed afterwards', 'what I learned from it', 'I\'d believe a small, real failure. What you did next is the part I write down.', 'Never? Then you\'re either very lucky or very new.'),
    say('colin', 2, 3, 'There are cheaper people. What would we get from you in the first three months?', 'Concrete first steps and outcomes', 'what I would do in three months', 'I\'d say one thing I\'d learn, one thing I\'d fix, one thing I\'d finish.', 'I\'ll put "present".'),
    say('marjorie', 3, 4, 'What is the question you were hoping I wouldn\'t ask?', 'Names a real weak spot and addresses it calmly', 'my weak spot', 'Everyone has one. It\'s usually the gap, or the thing on page two. Say it before I do.', 'It was that one, then.'),
  ] : [
    say('marjorie', 1, 0, `In one sentence, and pretend I have a train to catch: what is "${title}" about?`, `One clear sentence on what "${title}" is and who it matters to`, 'my one sentence', 'I would try: this is a thing, for these people, so that something gets better.', 'My train has gone.'),
    say('dale', 1, 1, 'Why should I care? Make it about a real person. I\'m a people guy.', 'One concrete person or example, and what changes for them', 'who this is for', 'Pick somebody! Give them a name! Then tell me how their Tuesday gets better!', 'I care about everything, and I\'m struggling here.'),
    say('anika', 2, 2, `I have a pen. What is your best evidence${terms[0] ? ` about ${terms[0]}` : ''}?`, 'One specific fact, number or observation, with its source and an honest level of certainty', 'what the evidence is', 'I\'d take one number, where it came from, and what would change your mind.', 'No evidence. That is, at least, a clear result.'),
    say('colin', 2, 3, 'What does it cost? Time, money, somebody\'s weekend. There\'s always something.', 'An honest cost or trade-off, with a number if possible', 'what it costs', 'Say the biggest cost first. I relax when people say the biggest one first.', 'It\'s that much, is it?'),
    say('marjorie', 3, 4, 'What is the strongest argument against you?', 'States the real objection fairly, then answers it', 'the best counter-argument', 'Say it as your critic would. Then say "and here is why I\'d still do it".', 'I had three. I was hoping you\'d have one.'),
  ];
  const seen = terms.length ? terms.slice(0, 4).map(capital) : ['The idea', 'The people', 'The plan'];
  return {
    id, floor, title, youAre: interview ? 'the candidate' : 'the person who knows about this', source: 'script',
    premise: 'Same four people. Your real subject. Nobody here is trying to catch you out. Much.',
    slides: [
      { kind: 'title', title, subtitle: interview ? 'Candidate conversation' : 'For discussion', footer: 'Vantage & Pell | Right Meeting' },
      { kind: 'bullets', title: 'What we would like to hear', bullets: interview ? ['Who you are', 'What you have done', 'What you would do here'] : ['What it is', 'Who it helps', 'Why now'], footnote: 'In your own words' },
      { kind: 'flow', title: interview ? 'A good story' : 'A good argument', steps: interview ? ['What was happening', 'What you did', 'What changed'] : ['Claim', 'Evidence', 'So what'] },
      { kind: 'bullets', title: 'Words from your notes', bullets: seen },
      { kind: 'venn', title: 'Where the good answers are', sets: ['True', 'Short'], overlap: 'Say this' },
    ],
    questions, clues: [],
  };
}
