import { generateText } from 'ai';
import type { Claim, ExecId, Mood, Verdict } from '../src/contracts.ts';
import { budget, FAST, gate, json, MODELS, oneLine, readJson, spoken } from './_lib.js';
import { freshShapes, holdsClue, meetingPrompt, MeetingIn, readJudgement, SYSTEM, type Judged, type MeetingRequest } from './_prompt.js';

export const config = { maxDuration: 15 };

/** the game asks this once at the start */
export async function GET(): Promise<Response> {
  const signed = !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL);
  const b = signed ? await budget() : { words: false, speech: false };
  return json({ ai: b.words, voices: b.speech, listen: b.words });
}

const CHANGE = {
  smooth: { suspicion: [-6, -11, -17], nerves: [-7, -11, -15] },
  shaky: { suspicion: [5, 10, 15], nerves: [3, 6, 9] },
  busted: { suspicion: [18, 24, 31], nerves: [10, 15, 21] },
} as const;
const FACE: Record<ExecId, Record<Verdict['grade'], Mood>> = {
  marjorie: { smooth: 'pleased', shaky: 'neutral', busted: 'suspicious' },
  dale: { smooth: 'pleased', shaky: 'listening', busted: 'shocked' },
  anika: { smooth: 'amused', shaky: 'notes', busted: 'suspicious' },
  colin: { smooth: 'warm', shaky: 'suspicious', busted: 'bored' },
};

/** "Tuesday it is. The cake is ordered." loses its first sentence: the second one is the joke. */
function reshape(raw: string, exec: ExecId, answer: string): string {
  // nobody speaks to themselves by name
  let line = raw.trim().replace(new RegExp(`^${exec}, +`, 'i'), '');
  line = line.charAt(0).toUpperCase() + line.slice(1);
  // "Tuesday. The minutes from March..." only repeats what was just said
  const echo = /^([^.?!]{1,40})[.!]\s+(?=\S+\s+\S+\s+\S+\s+\S)/.exec(line), said = new Set(answer.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  if (echo && echo[1].split(/\s+/).length <= 4 && echo[1].toLowerCase().split(/[^\p{L}\p{N}]+/u).every((w) => said.has(w) || !w)) return line.slice(echo[0].length);
  const m = /^(?:[^.?!]{1,40}\bit is|[^.?!]{1,30}, then|right|very well|noted)[.!]\s+(?=\S+\s+\S+\s+\S)/i.exec(line);
  return m ? line.slice(m[0].length) : line;
}
const COMPLAINT = /\b(but|however|although|though|should|could have|next time|missing|missed|lacks?|lacked|wrong|incorrect|inaccurate|didn'?t|did not|never|failed|instead|unclear|vague|too (long|short|much)|not (enough|quite|clear|the|what)|without (a|any|the|saying|giving|answering)|avoid|dodged)\b/i;
const ADVICE = /\b(add|say|name|give|answer|pick|address|need(s|ed)?|try|only|different|earlier|before|hedg\w*|nothing|no|buzz\w*|start|choose|finish|explain|show)\b(?! (a|one|your) (number|name) and)/i;
const SHORT: Record<string, string> = {
  hedged: 'You hedged. Pick one thing and say it flat.', 'off-topic': 'That answered a different question. Settle theirs first.', dodge: 'You stepped around the question. Any answer beats none.',
  'wrong-fact': 'The real answer was in your notebook.', contradiction: 'You told them something different before.',
};
/** The reason has to fit the grade. Praise is what worked and what to keep; anything less says what was missing. */
function whyFor(grade: Verdict['grade'], raw: string, text: string, reason: string): string {
  // two sentences if both fit, otherwise the first: never half of one
  const [one = '', two = ''] = raw.trim().split(/(?<=[.!?]["”]?)\s+/), why = oneLine(two && `${one} ${two}`.length <= 130 ? `${one} ${two}` : one, 130);
  if (grade !== 'smooth') return why && (COMPLAINT.test(why) || ADVICE.test(why)) ? why : SHORT[reason] ?? 'They were not sure what to do with that. Give them one concrete thing.';
  const number = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|forty|fifty|sixty|hundred|thousand|million)\b/i.test(text), because = /\b(because|so that|since)\b/i.test(text);
  if (why && !COMPLAINT.test(why)) {
    if (/\bkeep\b/i.test(why)) return why;
    const first = oneLine(why.split(/(?<=[.!?])\s+/)[0], 85);
    return `${first}${/[.!?]$/.test(first) ? '' : '.'} ${because ? 'Keep the "because".' : number ? 'Keep giving numbers.' : 'Keep it that concrete.'}`;
  }
  if (because) return 'You said why, and they believed you. Keep the "because".';
  if (number) return 'You gave a number and stuck to it. Keep giving numbers.';
  return 'You gave them something they could picture. Keep it that concrete.';
}

export function verdictFrom(o: Judged, r: MeetingRequest): Verdict | null {
  const exec = r.question.exec;
  const line = spoken(reshape(r.mode === 'right' ? o.line.replace(/,? \bHarlow\b/g, '') : o.line, exec, r.text));
  if (!line) return null;
  let grade = o.grade, softened = false;
  // a wrong fact only counts against somebody who had the right one in the notebook
  if (r.mode !== 'right' && o.reason === 'wrong-fact' && grade !== 'smooth' && !o.contradicts && !holdsClue(r)) { grade = 'smooth'; softened = true; }
  // a fine answer to some other question is not a smooth one
  if (grade === 'smooth' && !r.move && (o.reason === 'off-topic' || o.reason === 'dodge')) grade = 'shaky';
  // a contradiction the judge was not bothered by is not one
  let clash = o.contradicts && grade !== 'smooth' && !r.move ? r.claims.find((c) => c.id === o.contradicts) : undefined;
  // it said "contradiction" and forgot to say with what: the claim on the same topic, or the one that shares a word with the answer
  if (!clash && o.reason === 'contradiction' && grade !== 'smooth' && !r.move) {
    const heard = new Set(r.text.toLowerCase().split(/\W+/).filter((w) => w.length > 4));
    clash = r.claims.find((c) => o.claims.some((x) => x.topic.toLowerCase() === c.topic)) ?? r.claims.find((c) => `${c.text} ${c.topic}`.toLowerCase().split(/\W+/).some((w) => heard.has(w)));
  }
  if (clash && o.reason === 'contradiction') grade = 'busted';
  const usedClueIds = [...new Set(o.used.filter((u) => r.clues.some((c) => c.id === u)))];
  if (r.move === 'askback') grade = 'smooth';
  if (r.move === 'own') grade = r.ownUsed ? 'shaky' : 'smooth';
  if (grade === 'busted' && o.reason === 'contradiction' && !clash) grade = 'shaky';
  const force = softened ? 0 : Math.min(3, Math.max(1, Math.round(o.force) || 1)) - 1;
  const press = grade === 'smooth' ? 1 : [0.85, 1, 1.15][r.question.heat - 1] * (r.floor >= 30 ? 1.08 : r.floor <= 12 ? 0.92 : 1);
  let suspicion = CHANGE[grade].suspicion[force] * press, nerves: number = CHANGE[grade].nerves[force];
  if (r.move === 'askback') { suspicion = 0; nerves = -5; }
  if (r.move === 'own') { suspicion = r.ownUsed ? 14 : -5; nerves = r.ownUsed ? 7 : -9; }
  if (r.needsClue && usedClueIds.includes(r.needsClue) && grade === 'smooth') suspicion = Math.min(suspicion, -16);
  if (clash && grade === 'busted') suspicion = Math.max(suspicion, 27);

  const reactions: Verdict['reactions'] = [{ exec, line, mood: grade === 'smooth' && r.move === 'own' ? 'warm' : FACE[exec][grade] }];
  const extra = spoken(o.second?.line, 15);
  // every spoken line costs money and time, so a second one is a treat
  if (o.second && extra && o.second.exec !== exec && extra !== line && Math.random() < 0.4) reactions.push({ exec: o.second.exec, line: extra, mood: FACE[o.second.exec][grade] });

  const said = r.text.toLowerCase();
  const claims: Claim[] = o.claims
    .filter((c) => c.text.trim() && c.value.trim() && c.text.toLowerCase().split(/\W+/).filter((w) => w.length > 3).some((w) => said.includes(w)))
    .slice(0, 2)
    .map((c, i) => ({ id: `c${r.floor}.${r.question.id}.${i + 1}`, text: oneLine(c.text, 90).replace(/[.!]$/, ''), topic: c.kind === 'promise' ? `promise:${r.question.id}` : oneLine(c.topic, 40).toLowerCase(), value: oneLine(c.value, 50), kind: c.kind, floor: r.floor, status: 'standing' }));

  return {
    grade, reactions, suspicion: Math.round(Math.max(-20, Math.min(35, suspicion))), nerves, claims, usedClueIds, why: whyFor(grade, o.why, r.text, o.reason), source: 'ai',
    ...(clash ? { contradiction: { claimId: clash.id, line: `Then: "${oneLine(clash.text, 60)}". Now: "${oneLine(claims.find((c) => c.topic === clash.topic)?.text ?? r.text, 60)}".` } } : {}),
  };
}

export async function POST(req: Request): Promise<Response> {
  const parsed = MeetingIn.safeParse(await readJson(req, 14_000));
  if (!parsed.success) return json({ error: 'bad request' }, 400);
  const refused = await gate(req, 'meeting');
  if (refused) return refused;
  const r = parsed.data, shapes = freshShapes(r.shapes);
  const started = Date.now();
  const won = await firstUsable(req.signal, async (order, signal) => {
    const [model, ...models] = order;
    const result = await generateText({
      model, instructions: SYSTEM, prompt: meetingPrompt(r, shapes), reasoning: 'none', temperature: 0.9, maxOutputTokens: 700, maxRetries: 0,
      abortSignal: signal, providerOptions: { gateway: { models, order: FAST, tags: ['wrong-meeting', 'judge'] } },
    });
    const judged = readJudgement(result.text), verdict = judged && verdictFrom(judged, r);
    if (!verdict) throw new Error(`unusable from ${result.response.modelId}: ${result.text.slice(0, 80)}`);
    return { verdict, shape: shapes.includes(judged.shape) ? judged.shape : 0, by: String((result.providerMetadata?.gateway as { routing?: { canonicalSlug?: string } } | undefined)?.routing?.canonicalSlug ?? result.response.modelId) };
  });
  if (!won) return json({ error: 'no answer' }, 502);
  return json({ verdict: won.value.verdict, shape: won.value.shape }, 200, { 'x-ms': String(Date.now() - started), 'x-by': won.value.by, 'x-try': String(won.attempt) });
}

const HEDGE_MS = 1400, LIMIT_MS = 4500;
/** Nobody waits for one slow model: after a moment the next one starts as well, and the first good answer wins. */
export async function firstUsable<T>(client: AbortSignal, ask: (order: string[], signal: AbortSignal) => Promise<T>, line: string[] = MODELS.judge, hedge = HEDGE_MS, limit = LIMIT_MS): Promise<{ value: T; attempt: number } | null> {
  const stop = new AbortController(), signal = AbortSignal.any([client, stop.signal]), tries = Math.min(3, line.length);
  return new Promise((resolve) => {
    let started = 0, failed = 0, over = false, next: ReturnType<typeof setTimeout> | undefined;
    const finish = (won: { value: T; attempt: number } | null) => {
      if (over) return;
      over = true; clearTimeout(next); clearTimeout(end); client.removeEventListener('abort', gone);
      stop.abort(); resolve(won);
    };
    const gone = () => finish(null), end = setTimeout(gone, limit);
    client.addEventListener('abort', gone);
    const start = () => {
      clearTimeout(next);
      if (over || started >= tries) return;
      const at = started++;
      next = setTimeout(start, hedge);
      ask([...line.slice(at), ...line.slice(0, at)], signal).then((value) => finish({ value, attempt: at + 1 }), (e) => {
        if (over) return;
        console.warn('meeting try', at + 1, (e as Error).name, String((e as Error).message).slice(0, 140));
        if (++failed >= tries) finish(null); else if (failed >= started) start();
      });
    };
    start();
  });
}
