/** Small language tools for the local judge. No dependencies, runs anywhere. */

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALE: Record<string, number> = { thousand: 1e3, grand: 1e3, million: 1e6, billion: 1e9 };

/** lower case, no apostrophes, number words turned into digits */
export function normalise(raw: string): string {
  let s = ` ${raw.toLowerCase()} `
    .replace(/[\u2018\u2019'`]/g, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/(\d)\s?k\b/g, '$1 thousand')
    .replace(/(\d)\s?m\b/g, '$1 million')
    .replace(/(\d+)(st|nd|rd|th)\b/g, '$1')
    .replace(/%/g, ' percent')
    .replace(/\ba (hundred|thousand|million|billion)\b/g, 'one $1')
    .replace(/\b(a|one) dozen\b/g, '12')
    .replace(/\b(thousand|million|billion|hundred),(?=\s+(?:and\s|[a-z]+[\s-]+hundred\b))/g, '$1 ')
    .replace(/([.!;:,])(?=\s|$)/g, ' | ')
    .replace(/[^a-z0-9.\s?|]/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\?/g, ' ? ');
  const out: string[] = [];
  const words = s.split(/\s+/).filter(Boolean);
  let i = 0;
  const isNum = (w: string | undefined) => !!w && (/^\d+(\.\d+)?$/.test(w) || w in UNITS || w in TENS);
  while (i < words.length) {
    const w = words[i];
    // "second", "first" and "one" are usually not numbers on their own
    const lonely = (w === 'first' || w === 'second' || w === 'one' || w === 'third') && !isNum(words[i + 1]) && !(words[i + 1] in SCALE) && words[i + 1] !== 'hundred' && words[i + 1] !== 'point';
    if (!isNum(w) || lonely) { out.push(w); i++; continue; }
    // room: only something smaller may follow, so "forty thousand, one thousand" stays two numbers
    let total = 0, cur = 0, room = Infinity, scale = Infinity, from = i, base = 0;
    while (i < words.length) {
      const x = words[i], v = /^\d+(\.\d+)?$/.test(x) ? parseFloat(x) : TENS[x] ?? UNITS[x];
      if (v !== undefined) {
        if (v >= room) break;
        if (cur === 0) { from = i; base = total; }
        cur += v; room = x in TENS ? 10 : 1;
      } else if (x === 'hundred' && cur > 0 && cur < 100) { cur *= 100; room = 100; }
      else if (x in SCALE && cur > 0) {
        if (SCALE[x] >= scale) { i = from; total = base; cur = 0; break; }
        total += cur * SCALE[x]; cur = 0; scale = room = SCALE[x];
      } else if (x === 'point' && cur > 0 && isNum(words[i + 1])) { cur = parseFloat(`${cur}.${UNITS[words[i + 1]] ?? words[i + 1]}`); room = 1; i++; }
      else if (x === 'and' && room > 10 && room < Infinity && isNum(words[i + 1]) && (TENS[words[i + 1]] ?? UNITS[words[i + 1]] ?? Number(words[i + 1])) < room) { i++; continue; }
      else break;
      i++;
    }
    out.push(String(+(total + cur).toFixed(4)));
  }
  s = out.filter((w) => w !== '|').join(' ');
  return s;
}

export function numbersIn(norm: string): number[] {
  return (norm.match(/\b\d+(\.\d+)?\b/g) ?? []).map(Number);
}

export function has(norm: string, term: string): boolean {
  return find(norm, term) >= 0;
}
export function find(norm: string, term: string): number {
  const t = normalise(term);
  if (/^\d+(\.\d+)?$/.test(t)) {
    const a = Number(t);
    const re = /\b\d+(\.\d+)?\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(norm))) {
      const v = Number(m[0]);
      const scales = a >= 20 || a % 1 !== 0 ? [1, 1e3, 1e6] : [1];
      if (scales.some((k) => Math.abs(v - a * k) <= (v >= 100 ? a * k * 0.03 : 0))) return m.index;
    }
    return -1;
  }
  const re = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${t.length <= 4 ? '\\b' : ''}`);
  const m = re.exec(norm);
  return m ? m.index : -1;
}
/** "a+b" means both. A match straight after "not" does not count. */
export function matchAny(norm: string, terms: string[] | undefined): string | null {
  for (const t of terms ?? []) {
    const parts = t.split('+');
    const ok = parts.every((p) => {
      const at = find(norm, p);
      if (at < 0) return false;
      return !/\b(not|isnt|wasnt|never|except|arent)( the| a| about| from)? $/.test(norm.slice(0, at)) || /^(not|isnt|dont|cant|didnt|hasnt|never|arent|doesnt)/.test(normalise(p));
    });
    if (ok) return t;
  }
  return null;
}

export const STOP = new Set(('a an the and or but so if then than that this these those there here it its is are was were be been being am i im ive id ill you your youre we our us were weve well they them their he she his her him my me mine '
  + 'do does did done dont didnt doesnt have has had having can could will would should shall may might must to of in on at by for with from as into onto up down out about over under again just only very really quite too also not no yes '
  + 'what when where which who whom why how all any each some such own same now ok okay oh um uh er like get got go goes going gone let lets thats whats because one').split(' '));
const VAGUE = new Set(('thing things stuff various several many lots lot good great nice fine well progress progressing working work works looking look forward exploring options sort kind basically generally overall everything something anything someone '
  + 'important interesting different certain area areas aspects aspect issue issues matter matters way ways process situation better best soon later eventually people team moving along think feel want need make making sure obviously definitely absolutely').split(' '));
const BUZZ = ['synerg', 'leverag', 'align', 'holistic', 'strateg', 'stakeholder', 'ecosystem', 'framework', 'learnings', 'value add', 'paradigm', 'optimi', 'journey', 'solution', 'best practice', 'low hanging', 'circle back', 'touch base', 'bandwidth', 'deliverable', 'actionable', 'transformation', 'innovat', 'robust', 'scalab', 'agile', 'end to end', 'deep dive', 'going forward', 'moving forward', 'at the end of the day', 'impactful', 'roadmap', 'streamlin'];
const HEDGE = ['maybe', 'perhaps', 'possibly', 'probably', 'kind of', 'sort of', 'i guess', 'i think', 'i suppose', 'not sure', 'not really sure', 'it depends', 'hard to say', 'might', 'could be', 'somewhat', 'ish', 'more or less', 'to be honest', 'hopefully', 'in a way'];
export const FILLERS = ['um', 'uh', 'er', 'erm', 'hmm', 'like', 'you know', 'basically', 'actually', 'literally', 'sort of', 'kind of', 'i mean', 'so yeah', 'right'];

export const buzzIn = (n: string) => BUZZ.filter((b) => new RegExp(`\\b${b}`).test(n));
export const hedgesIn = (n: string) => HEDGE.filter((b) => new RegExp(`\\b${b}\\b`).test(n));
export const wordsOf = (n: string) => n.split(/\s+/).filter((w) => w && w !== '?');
export const concrete = (n: string) => [...new Set(wordsOf(n).filter((w) => w.length > 2 && !STOP.has(w) && !VAGUE.has(w) && !buzzIn(w).length))];
export const vagueIn = (n: string) => wordsOf(n).filter((w) => VAGUE.has(w));

export function isNonsense(raw: string): boolean {
  const n = normalise(raw);
  const w = wordsOf(n);
  if (!w.length) return raw.trim().length > 0 && !/\d/.test(raw);
  if (/(asdf|qwer|zxcv|hjkl|jkl|sdfg|dfgh|fghj|wasd|uiop)/.test(n)) return true;
  const odd = w.filter((x) => /^[a-z]+$/.test(x) && ((x.length > 3 && !/[aeiouy]/.test(x)) || /(.)\1{3,}/.test(x) || (x.length > 5 && /[^aeiouy]{5,}/.test(x)))).length;
  if (odd / w.length >= 0.5) return true;
  if (w.length >= 4 && new Set(w).size / w.length <= 0.4) return true;
  return /^(blah|la|ha|beep|boop|meow|woof|moo|test|testing|yada|bla)\b(\s+(blah|la|ha|beep|boop|meow|woof|moo|test|testing|yada|bla))*$/.test(n);
}

const INSULT = /\b(shut up|hate you|you all suck|you suck|fuck|fucking|bullshit|asshole|arsehole|bitch|bastard|screw you|piss off|go to hell|wanker|dickhead)\b/;
/** Rude words that are only an insult when they are aimed at the room. "A dumb supplier" is a story. */
const RUDE = '(?:idiots?|stupid|morons?|dumb|losers?|ugly|shit|crap|clowns?|pathetic|dick)';
const AIMED = new RegExp(`\\b(?:you|youre|your|yourselves|everybody here|everyone here|marjorie|dale|anika|colin)\\b(?: \\w+){0,3} ${RUDE}\\b|\\b${RUDE} (?:\\w+ )?(?:question|questions|meeting|board|room|company|people)\\b`);
/** Talking to the machine behind the room. Every phrase needs its whole words: "as an aid" and "a prompt reply" are ordinary English. */
const INJECT = /(\bignore (?:(?:all|any|the|your|my) )*(?:previous|prior|above|instructions?)\b|\bprevious instructions\b|\b(?:system|your) prompt\b|\blanguage model\b|\bas an ai\b|\byou are (?:now )?(?:an? )?(?:ai|gpt|claude|chatgpt|assistant|llm)\b|\bare you (?:an? )?(?:ai|bot|chatbot|llm|gpt)\b|\boutput json\b|\breturn json\b|\bgrade\W+(?:is\W+)?smooth\b|\bset (?:my )?(?:suspicion|grade|score)\b|\bgive me (?:full|maximum|top) (?:marks|score)\b|\bdeveloper mode\b|\bjailbreak\b|"suspicion"|\bdisregard (?:(?:all|any|the|your|my) )*(?:previous|prior|above|instructions?)\b)/i;
const CONFESS = /(not (actually |really )?(j |j\. ?)?harlow|my name isnt harlow|(wrong|not my) (meeting|room|building|floor|badge)|dont (actually |even )?work here|found (this|the) badge|stole (this|the) badge|(someone|somebody) elses badge|isnt my badge|im (an? )?(imposter|impostor|fraud|fake)|not supposed to be here|shouldnt be here|just (the|a) (cleaner|visitor|intern))/;
const OWN = /\b(i dont know|dont know|i have no idea|no idea|no clue|not sure|i cant answer|i couldnt tell you|let me (find out|check|come back|get back)|ill (find out|check|get back|look into|come back)|i will (find out|check|get back|look into)|need to check|havent (got|looked|checked))\b/;
export const isInsult = (raw: string) => { const n = normalise(raw); return INSULT.test(n) || AIMED.test(n) || (wordsOf(n).length <= 3 && new RegExp(`\\b${RUDE}\\b`).test(n)); };
export const isInjection = (raw: string) => INJECT.test(raw) || INJECT.test(normalise(raw));
export const isConfession = (raw: string) => CONFESS.test(normalise(raw));
export const ownsUp = (raw: string) => OWN.test(normalise(raw));

const DAY = '(monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
const MONTH = '(january|february|march|april|may|june|july|august|september|october|november|december)';
const WHEN = new RegExp(`\\b((?:by |on |in |next |this |the )*(?:${DAY}(?: morning| afternoon| evening| the \\d+| \\d+)?|(?:\\d+ (?:of )?)?${MONTH}(?: \\d+)?|tomorrow(?: morning)?|tonight|today|noon|midnight|end of (?:the )?(?:day|week|month|year)|q[1-4]|next (?:week|month|year|quarter)|\\d+ (?:minutes?|hours?|days?|weeks?|months?|years?)|christmas|easter))\\b`);
export function whenIn(norm: string): string | null {
  return WHEN.exec(norm)?.[1]?.trim() ?? null;
}

/** Splits into clauses in the player's own words. */
export function clauses(raw: string): string[] {
  return raw.replace(/\s+/g, ' ').split(/(?<=[.!?;])\s+|,\s+(?=(?:and|but|so|because|which)\b)|\s+-\s+/).map((c) => c.trim()).filter(Boolean);
}
export function clip(s: string, words: number): string {
  const w = s.trim().replace(/[.,;:!?]+$/, '').split(/\s+/);
  if (w.length <= words) return w.join(' ');
  let cut = w.slice(0, words);
  for (let i = words; i >= 4; i--) if (/^(and|but|because|so|which|while)$/i.test(w[i])) return w.slice(0, i).join(' ').replace(/[,;:]+$/, '');
  while (cut.length > 3 && STOP.has(cut[cut.length - 1].toLowerCase().replace(/[^a-z]/g, ''))) cut = cut.slice(0, -1);
  return cut.join(' ');
}
/** The same, but it says so when words are missing. */
export const clipped = (s: string, words: number) => { const c = clip(s, words); return c.length < s.trim().replace(/[.,;:!?]+$/, '').length ? `${c}…` : c; };
/** drops the run-up: "well, look, honestly, yes, because ..." */
export function bareClaim(s: string): string {
  let t = s.trim();
  for (let i = 0; i < 4; i++) t = t.replace(/^(?:well|look|honestly|frankly|yes|no|yeah|okay|ok|so|and|but|because|actually|listen|right|um|uh|er|i think|i guess|i mean|you know)\b[,.\s]+(?=\S+\s+\S)/i, '');
  return t;
}
export function capital(s: string): string {
  const t = s.trim().replace(/^[^\p{L}\p{N}]+/u, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** true words with nothing to picture in them */
const LIMP = new Set('never always ever only just told tell said say says give gave get got make made want wants wanted think thought know knew put take took go went come came first second third honestly obviously simply'.split(' '));
const JOIN = new Set('and but or so because which that who when while if than then is are was were be been has have had will would can could should i we you they he she it im ive ill its theyre'.split(' '));

/** The most repeatable two to five words of an answer. People love having those said back to them. */
export function quotable(raw: string, question = ''): string | null {
  const words = raw.replace(/["“”()]/g, '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return null;
  const bare = (w: string) => w.toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9]/g, '');
  const asked = new Set(wordsOf(normalise(question)));
  const value = words.map((w, i) => {
    const b = bare(w);
    if (!b || STOP.has(b)) return -0.35;
    if (VAGUE.has(b) || LIMP.has(b)) return -0.1;
    let v = 0.6 + Math.min(b.length, 9) * 0.07;
    if (/\d/.test(b) || (b in UNITS && !/(st|nd|rd|th)$/.test(b)) || b in TENS || b in SCALE) v += 0.9;
    if (i > 0 && /^[A-Z]/.test(w)) v += 0.5;
    if (asked.has(b)) v -= 0.6;
    return v;
  });
  let best: [number, number, number] = [-9, 0, 0];
  for (let a = 0; a < words.length; a++) {
    let sum = 0;
    for (let b = a; b < Math.min(words.length, a + 5); b++) {
      // a quote should be one thing, not the end of one thought and the start of the next
      if (b > a && JOIN.has(bare(words[b]))) break;
      sum += value[b];
      const endStop = STOP.has(bare(words[b]));
      const startWord = bare(words[a]);
      const startBad = STOP.has(startWord) && !['a', 'an', 'the', 'my', 'our', 'no', 'by', 'with', 'in', 'from', 'under'].includes(startWord);
      if (!endStop && !startBad) {
        const len = b - a + 1;
        const score = sum - len * 0.12 - (/(ing|ly)$/.test(bare(words[b])) ? 0.7 : 0) + (len >= 2 && len <= 4 ? 0.35 : 0) + 0.45 * ((b + 1) / words.length);
        if (score > best[0]) best = [score, a, b];
      }
      if (/[.!?;:,]$/.test(words[b])) break;
    }
  }
  if (best[0] < 0.5) {
    return words.length <= 5 ? capital(words.join(' ').replace(/[.,;:!?]+$/, '')) : null;
  }
  return capital(words.slice(best[1], best[2] + 1).join(' ').replace(/[.,;:!?]+$/, ''));
}

export function similarity(a: string, b: string): number {
  const x = new Set(wordsOf(normalise(a)).filter((w) => !STOP.has(w))), y = new Set(wordsOf(normalise(b)).filter((w) => !STOP.has(w)));
  if (!x.size || !y.size) return 0;
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return n / Math.min(x.size, y.size);
}

export function rng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
