// Rules both judges share: the live one on the server and the written one in the game. No imports, no model.
type Exec = 'marjorie' | 'dale' | 'anika' | 'colin';
type Grade = 'smooth' | 'shaky' | 'busted';

const low = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, '\'').replace(/\s+/g, ' ');

// ---------------------------------------------------------------- "I don't know"
export const doesNotKnow = (raw: string) => /\b(i|we)( really| honestly| actually| just)* (do not|don't|dont) (really |actually |even )?know\b(?! (any|a single|many|anyone|anybody|a better|you))|\b(no|not a) (idea|clue)\b|\b(i am|i'm|im|we're|we are) not (really |entirely |quite )?sure\b|\bi (cannot|can't|cant|could not|couldn't|couldnt) (say|tell you)\b|^(dunno|not sure)\b/.test(low(raw));
export const offersToFind = (raw: string) => /\b(i'll|ill|i will|let me|i can|i'd|i would|i am going to|i'm going to|we'll|we will)\b.{0,40}\b(find|check|ask|look|get back|tell|send|come back|bring|measure|count|confirm|work it out|email|call|test|have it)\b/.test(low(raw));
export const saysWhen = (raw: string) => /\b(by|on|before|after|until|this|next|within|in) (the )?(\w+ ){0,2}(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|noon|lunch|class|session|meeting|morning|afternoon|evening|end|week|month|hour|hours|minutes|days|weeks|january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(tomorrow|tonight|today)\b/.test(low(raw));

// ---------------------------------------------------------------- is this reason a complaint about the answer?
const FAULTS = [
  /\byou (did not|didn't|didnt|never|failed|forgot|missed|avoided|dodged|skipped|left out|only|barely|hedged|wandered)\b(?! (blink|flinch|hesitat|apologi|waver|paus|hedge|back|budge|panic|wait|need|even|once|looked|raised))/,
  /\b(the|your|their|actual) (question|answer)\b.{0,40}\b(not|never|still|unanswered|different|something else|untouched)\b/,
  /\b(missing|lacks?|lacked|vague|unclear|incomplete|unanswered|off[- ]topic|too (long|short|vague|general|thin)|not (enough|quite|specific|an answer|what (they|was|she|he|you were)))\b/,
  /\bno (number|reason|name|detail|example|specifics?|real answer|figure|date|evidence|source|unit|amount|price)\b/,
  /\b(should|could|would|needs?|needed)( have| to| be| been)* (say|said|name|named|give|given|add|added|more|a|an|explain|explained|answer|answered)\b/,
  // starting with an order means something was missing; after real praise it is only a next step
  /^(add|name|give|include|explain|address|provide|answer|pick) (a|an|one|the|what|who|how|why|some|your|when|it)\b/, /^say (what|who|how|why|when|a|one)\b/,
  /\b(was|were|is|are|got it|got that) (wrong|incorrect|inaccurate)\b/,
  /\b(but|however|although|though|yet)\b.{0,70}\b(no|not(?! (one|even|a soul))|never|nothing|missing|only|without|lacks?|should|still)\b/,
];
export const isComplaint = (why: string) => FAULTS.some((f) => f.test(low(why)));
/** stock coaching: it sounds like a chatbot by the second time */
const STOCK = /\bkeep\b|\b(good|great|nice|solid|strong) (job|answer|work|detail|response)\b|\bwell done\b|\bexactly (right|what|how|the)\b|\balways (lands?|works?)\b|\bnext time\b|\bspecific and (useful|concrete|clear)\b/;
const COACHING = /\b(specific|concrete|commit\w*|confiden\w+|direct(ness)?|vivid|try|clear(ly)?)\b/;
/** does a reason under a shaky or busted stamp say that something went wrong? */
const LACKING = /\b(no|not|never|nobody|nothing|none|without|only|still|but|instead|question|asked|asking|missing|else|different|before|earlier|unanswered|yet|half|almost|nearly|waiting|say|add|give|name|need\w*|should|hedg\w*|vague|\w+n't)\b/;

// ---------------------------------------------------------------- the reason on the card
const NUMBER = 'two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion';
/** a bit of what they said that is short enough to throw back: "forty lawyers", or all of a short answer */
export function bitOf(raw: string): { text: string; number: boolean } | null {
  const text = raw.replace(/["\u201c\u201d]/g, '').replace(/\s+/g, ' ').trim();
  const m = new RegExp(`(?:[£$€]?\\d[\\d,.]*\\d|[£$€]?\\d|\\b(?:${NUMBER})\\b)(?:[ -](?:${NUMBER}|and (?=(?:${NUMBER})\\b))\\b)*(?: percent)?(?: (?!(?:of|and|or|in|on|to|for|per|is|are|was|were|at|the|a|with|because|so|but|each|it|we|i|that|then|if|by|from|as)\\b)[a-z]{3,}\\b)?`, 'i').exec(text);
  const cut = m?.[0] ?? (text.split(' ').length <= 6 ? text.replace(/[.!?,;:]+$/, '') : '');
  return cut ? { text: cut.charAt(0).toUpperCase() + cut.slice(1), number: !!m } : null;
}

const ROOM = {
  bit: ['"{b}" is in the minutes now.', 'Nobody asked where "{b}" came from.', '{x} wrote down "{b}" and underlined it.', 'There is no polite way to argue with "{b}".', '"{b}" will be repeated by people who were not there.', 'After "{b}" the room had to sit back.'],
  because: ['It came with a reason, so nobody wanted a second one.', 'A "because" turned up, which is rare on this floor.', '{x} had an objection ready and put it away.'],
  plain: ['Four people are now picturing it.', 'Said like somebody with a parking space.', '{x} had an objection ready and put it away.', 'The next question got shorter because of that.', 'It sounded like something a person would know.'],
};
const COACH = {
  bit: ['There was a real figure in that, and figures are what people write down.', 'You put a number on it. Open with the number and the rest is easier to follow.', 'A figure like that gives them something to check, and people trust what they can check.'],
  because: ['You gave the reason before anybody had to ask for it.', 'The "because" is what made that convincing.', 'Answer first, reason second. That order is easy to follow.'],
  plain: ['That was a straight answer to the question they asked.', 'A listener could repeat that to somebody else, which is the test.', 'It was easy to picture, and that makes it easy to trust.'],
};
const LACK: Record<'room' | 'right', Record<string, string[]>> = {
  room: {
    hedged: ['There was a way out in every sentence.', 'It leaned both ways and settled on neither.'], 'off-topic': ['A fine answer to something nobody asked.', 'The question is still on the table, untouched.'],
    dodge: ['The question went past and nobody picked it up.', 'It went round the question and came back alone.'], 'wrong-fact': ['The real answer was in your notebook.'],
    contradiction: ['That is not what you told them before.'], unknown: ['Not knowing is allowed, but they were waiting for a "by Friday".'], other: ['They were not sure what to do with that.', 'It sounded like an answer, but it stopped too soon.'],
  },
  right: {
    hedged: ['You left yourself a way out. Pick the version you believe and say it first.', 'Too many soft words. Say it once without "maybe" and see if it is still true.'], 'off-topic': ['That answered a different question. Settle theirs first, then add yours.'],
    dodge: ['The question is still open. Even a rough answer beats going round it.'], 'wrong-fact': ['One of the facts did not match. Check it before the real thing.'], contradiction: ['That is not what you said earlier. Decide which one is true.'],
    unknown: ['You said you did not know and left it there. Say how you would find out, and by when.'], other: ['They needed one thing to hold on to: a number, an example or a reason.', 'It was a start. One real example would finish it.'],
  },
};
const fill = (s: string, b: string, exec: Exec) => s.replace('{b}', b).replace('{x}', exec.charAt(0).toUpperCase() + exec.slice(1));
/** turn: any whole number; the next one gives the next line */
const from = (pool: string[], turn: number, used: string[], b: string, exec: Exec) => {
  const all = pool.map((_, i) => fill(pool[(i + turn) % pool.length], b, exec));
  return all.find((l) => !used.includes(l)) ?? all[0];
};
export function praiseFor(text: string, exec: Exec, right: boolean, turn: number, used: string[] = []): string {
  const bit = bitOf(text), because = /\b(because|so that|which is why|since)\b/i.test(text);
  if (right) return from(bit?.number ? COACH.bit : because ? COACH.because : COACH.plain, turn, used, '', exec);
  return from(bit?.number ? ROOM.bit : because ? ROOM.because : bit ? ROOM.bit : ROOM.plain, turn, used, bit?.text ?? '', exec);
}
export function lackFor(reason: string, right: boolean, turn: number, used: string[] = []): string {
  const pools = LACK[right ? 'right' : 'room'];
  return from(pools[reason] ?? pools.other, turn, used, '', 'dale');
}

/** What the card says. In the climb: one dry sentence, no coaching. In a real practice: advice, if it says something. */
export function cardReason(p: { grade: Grade; raw: string; reason: string; text: string; exec: Exec; right: boolean; turn: number; used?: string[] }): string {
  const { grade, right, turn, used = [] } = p, spare = () => (grade === 'smooth' ? praiseFor(p.text, p.exec, right, turn, used) : lackFor(p.reason, right, turn, used));
  const parts = p.raw.replace(/\s*[\u2013\u2014]\s*/g, ', ').replace(/\s+/g, ' ').trim().replace(right ? /^(They|The (player|speaker|candidate|presenter)) (?=(were|gave|did|never|said|named|answered|asked)\b)/ : /^$/, 'You ').split(/(?<=[.!?]["\u201d]?)\s+/).filter(Boolean);
  // stock phrases go; whatever real sentence is left may stay
  const real = parts.filter((s) => !STOCK.test(low(s)) && (right || !COACHING.test(low(s))));
  let why = right && real.length > 1 && `${real[0]} ${real[1]}`.length <= 150 ? `${real[0]} ${real[1]}` : real[0] ?? '';
  if (why.length < 8 || why.length > (right ? 150 : 105) || used.includes(why)) return spare();
  if (!/[.!?]["\u201d]?$/.test(why)) why += '.';
  if (grade === 'smooth' ? isComplaint(why) : !LACKING.test(low(why))) return spare();
  return why.charAt(0).toUpperCase() + why.slice(1);
}

// ---------------------------------------------------------------- what they call the player
const ROOMMATES = new Set(['Marjorie', 'Dale', 'Anika', 'Colin', 'Harlow', 'Voss', 'Pruitt', 'Rao', 'Webb', 'Dr']);
const NOT_NAMES = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|The|This|That|Phase|Project|Stapler|Day|Yes|No|Sorry|Right|Still|Honestly|Now|Then|And|But|Not|Never|Nobody|They|We|You|It|My|Our|Not)$/;
/** In practice nobody is Harlow. Everywhere else the player is only ever Harlow, whatever name is on the printer. */
export function addressed(line: string, right: boolean, about: string): string {
  if (right) {
    const s = line.replace(/^\s*(?:(?:mr|ms|mrs|mx|dr)\.? )?harlow\s*[,.!?:]\s*/i, '').replace(/([.!?]\s+)harlow,\s*(\w)/gi, (_, a: string, b: string) => a + b.toUpperCase()).replace(/,\s*harlow(?=\s*[.,!?]|\s*$)/gi, '').replace(/\bharlow's\b/gi, 'your').replace(/\bharlow\b/gi, 'you').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  const names = new Set((about.match(/\b[A-Z][a-z]{2,}\b/g) ?? []).filter((w) => !ROOMMATES.has(w) && !NOT_NAMES.test(w)));
  if (!names.size) return line;
  return line.split(/(?<=[.!?])\s+/).map((s) => {
    const here = [...new Set(s.match(/\b[A-Z][a-z]{2,}\b/g) ?? [])].filter((w) => names.has(w));
    // "Greg, Ravi and Tom" is a list, "my cousin, Ravi" is a cousin
    if (here.length !== 1 || /\b(my|our|your) (\w+ )?\w+, [A-Z]/.test(s)) return s;
    return s.replace(new RegExp(`^${here[0]}, `), 'Harlow, ').replace(new RegExp(`, ${here[0]}(?=[,.!?])`), ', Harlow');
  }).join(' ');
}

const LEAD = '(?:(?:sorry|okay|ok|so|and|but|right|now|then|wait|marjorie|dale|anika|colin|harlow),? )*', VERB = "(?:is|are|was|were|do|does|did|can|could|will|would|should|has|have)(?:n't)?", WHOM = '(?:the|a|an|this|that|these|those|there|it|i|you|we|they|your|our|my|their|its|any|anybody|anyone|somebody|someone|everybody|everyone)';
const QUESTION = new RegExp(`^${LEAD}(?:if [^,.?!]{3,60}?,? )?(?:(?:what|why|where|when|who|how|which)(?: (?:exactly|else|many|much|long|often|far|soon|kind of \\w+|one|single|\\w+)){0,2}?(?: \\w+)? ${VERB} ${WHOM}|(?:who|what|which)(?:'s| is| are| pays| owns| decides| happens)|(?!(?:have|do) (?:it|a|an|the|some|this|that|these|those|there|its|my)\\b)${VERB} ${WHOM})\\b`, 'i');
const OPENS = new RegExp(`^\\s*${LEAD}(?:if [^.?!]{3,60}? )?(?:what|why|where|when|who|how|which|${VERB})\\b[^.?!]*\\.$`, 'i');
/** The last sentence of something that is certainly a question. */
export const markLast = (raw: string) => withMarks(raw).replace(/[^.?!]+\.$/, (s) => (OPENS.test(s) ? `${s.slice(0, -1)}?` : s));
/** "What is the budget." was a question. The models forget the mark now and then. */
export const withMarks = (raw: string) => raw.replace(/[^.?!]+\./g, (part) => {
  const lead = /^\s*/.exec(part)![0], s = part.slice(lead.length);
  if (!QUESTION.test(s)) return part;
  // "What you want is a plan", "what matters is the goose" and "which is the problem" are statements
  if (/^(?:what|which|who|when|where|how|why) (?:is|are|was|were) (?:more|worse|better|also|why|how|what)\b|^which (?:is|was|are|were|has|have|would|does|did)\b|^(?:what|when|where|how|why|who) (?!(?:is|are|was|were|do|does|did|can|could|will|would|should|has|have|exactly|else|many|much|long|often|far|soon|kind)\b)(?!\w+ (?:do|does|did|are|will|would|can|could|should|have) (?:you|we|they|i)\b)/i.test(s)) return part;
  return `${lead}${s.slice(0, -1)}?`;
});
