import { generateText } from 'ai';
import type { Claim, ExecId, Mood, Verdict } from '../src/contracts.ts';
import { budget, FAST, gate, json, MODELS, oneLine, readJson, spoken } from './_lib.js';
import { meetingPrompt, MeetingIn, readJudgement, SYSTEM, type Judged, type MeetingRequest } from './_prompt.js';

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

export function verdictFrom(o: Judged, r: MeetingRequest): Verdict | null {
  const exec = r.question.exec;
  const line = spoken(o.line);
  if (!line) return null;
  let grade = o.grade;
  // a contradiction the judge was not bothered by is not one
  const clash = o.contradicts && grade !== 'smooth' && !r.move ? r.claims.find((c) => c.id === o.contradicts) : undefined;
  const usedClueIds = [...new Set(o.used.filter((u) => r.clues.some((c) => c.id === u)))];
  if (r.move === 'askback') grade = 'smooth';
  if (r.move === 'own') grade = r.ownUsed ? 'shaky' : 'smooth';
  const force = Math.min(3, Math.max(1, Math.round(o.force) || 1)) - 1;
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
    grade, reactions, suspicion: Math.round(Math.max(-20, Math.min(35, suspicion))), nerves, claims, usedClueIds, why: oneLine(o.why.split(/(?<=[.!?])\s/)[0] ?? '', 120), source: 'ai',
    ...(clash ? { contradiction: { claimId: clash.id, line: `Then: "${oneLine(clash.text, 60)}". Now: "${oneLine(claims[0]?.text ?? r.text, 60)}".` } } : {}),
  };
}

export async function POST(req: Request): Promise<Response> {
  const parsed = MeetingIn.safeParse(await readJson(req, 14_000));
  if (!parsed.success) return json({ error: 'bad request' }, 400);
  const refused = await gate(req, 'meeting');
  if (refused) return refused;
  const r = parsed.data;
  const started = Date.now();
  try {
    const [model, ...models] = MODELS.judge;
    const result = await generateText({
      model, instructions: SYSTEM, prompt: meetingPrompt(r), reasoning: 'none', temperature: 0.9, maxOutputTokens: 700, maxRetries: 0,
      abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(2700)]), providerOptions: { gateway: { models, order: FAST, tags: ['wrong-meeting', 'judge'] } },
    });
    const judged = readJudgement(result.text);
    const verdict = judged && verdictFrom(judged, r);
    if (!verdict) { console.warn('meeting unusable', result.response.modelId, result.text.slice(0, 120)); return json({ error: 'unusable' }, 502); }
    return json({ verdict }, 200, { 'x-ms': String(Date.now() - started), 'x-by': String((result.providerMetadata?.gateway as { routing?: { canonicalSlug?: string } } | undefined)?.routing?.canonicalSlug ?? result.response.modelId) });
  } catch (e) {
    console.warn('meeting', (e as Error).name, String((e as Error).message).slice(0, 160));
    return json({ error: 'no answer' }, 502);
  }
}
