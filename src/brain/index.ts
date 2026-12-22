import type { AnswerInput, Brain, Claim, Deck, ExecId, Verdict } from '../contracts.ts';
import { cloneDeck } from '../content/index.ts';
import { lineKey, recordingOf } from '../content/voiced.ts';
import { writtenDeck, type DeckRequest } from './decks.ts';
import { clashingPart, flatDenial, stillStands } from './claims.ts';
import { followUp } from './followup.ts';
import { judgeLocally, notesOf, promiseFrom, resetLines, steady } from './judge.ts';
import { Mic } from './mic.ts';
import { buildReport } from './report.ts';
import { capital, clipped, similarity } from './text.ts';

const hasWords = (s: string) => /[\p{L}\p{N}]/u.test(s);
/** the server gives up at 4.5 s; they are writing in their pads meanwhile */
const JUDGE_MS = 5200, JUDGE_RIGHT_MS = 6500;
const DECK_MS = 14000;
const VOICE_MS = 4000;

/** adds the recorded voice to every question that has one */
function withVoices(deck: Deck): Deck {
  for (const q of deck.questions) {
    const f = recordingOf(q.exec, q.text);
    if (f) q.audio = f; else delete q.audio;
  }
  return deck;
}

/** The live judge reads the room. The notebook is exact, so it has the last word on facts. */
export function settle(input: AnswerInput, live: Verdict, local: Verdict): Verdict {
  const v: Verdict = { ...live, reactions: live.reactions.map((r) => ({ ...r })) }, about = notesOf(input).aboutClaim;
  const old = input.claims.find((c) => c.id === (v.contradiction?.claimId ?? about));
  if (v.contradiction || v.grade === 'busted') {
    // the same story again, in whatever words
    if (old && stillStands(old, input.text)) return steady(input, old, v.claims);
    if (v.contradiction) {
      const now = old && clashingPart(old, input.text, v.claims);
      // two things that have nothing to do with each other: their line would accuse you of it, so it goes as well
      if (!now) return local;
      v.contradiction.line = `Then: "${capital(clipped(old.text, 12))}". Now: "${capital(now)}".`;
    }
  }
  // a flat denial of something in the notebook is caught, even when the judge was too polite to mention it
  if (!v.contradiction && local.contradiction && flatDenial(input.claims, input.text)?.id === local.contradiction.claimId) return local;
  // A committed answer never gets thrown out just because the model wanted a different one.
  if (v.grade === 'busted' && local.grade === 'smooth' && !v.contradiction) { v.grade = 'shaky'; v.suspicion = 8; v.nerves = 5; v.reactions[0].mood = 'neutral'; }
  if (input.move === 'own' && !input.ownUsed && !v.claims.some((c) => c.kind === 'promise')) v.claims = [promiseFrom(input, notesOf(input)), ...v.claims].slice(0, 2);
  // the local reading of the notebook is exact, so it fills in what the model leaves out
  // (a dodge is not a claim: nobody should be quoted later for not answering)
  if (!v.claims.length && local.claims.length && v.grade === 'smooth') v.claims = local.claims;
  if (old && v.grade === 'smooth' && about === old.id && !v.claims.some((c) => c.id === old.id)) v.claims = [...v.claims, { ...old, status: 'kept' }];
  v.usedClueIds = [...new Set([...v.usedClueIds, ...local.usedClueIds])];
  return v;
}

export function createBrain(): Brain {
  const mic = new Mic();
  let ai = false, voices = false;
  let failures = 0, restUntil = 0;
  const decks = new Map<string, Promise<Deck>>();
  const spoken = new Map<string, Promise<Blob | string | null>>();
  /** the last two reactions, so the next one is built differently */
  const recent: string[] = [];
  const shapes: number[] = [];
  /** what the cards said, so the next one says something else */
  const whys: string[] = [];
  /** the meeting they are sitting in: a quote that only reads the slide back is no fun */
  let sitting: Deck | undefined;
  const grades = new Map<string, Verdict['grade']>();
  const gradeKey = (a: AnswerInput) => `${a.question.id}|${a.text.trim()}`;
  const aiUp = () => ai && Date.now() > restUntil;
  // one slow answer is no reason to stop asking: a short rest, and only after three in a row
  const failed = () => { if (++failures >= 3) { restUntil = Date.now() + 8000; failures = 0; } };

  async function post<T>(path: string, body: unknown, ms: number): Promise<T | null> {
    try {
      const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
      if (!res.ok) {
        // out of budget for today: asking again cannot help. Anything else is worth another try soon.
        if (res.status === 503) restUntil = Date.now() + 120000;
        else if (res.status === 429) restUntil = Date.now() + 8000;
        else failed();
        return null;
      }
      failures = 0;
      return (await res.json()) as T;
    } catch { failed(); return null; }
  }

  function speakLine(exec: ExecId, text: string): Promise<Blob | string | null> {
    const file = recordingOf(exec, text);
    if (file) return Promise.resolve(file);
    if (!voices || !text.trim()) return Promise.resolve(null);
    const key = lineKey(exec, text);
    let job = spoken.get(key);
    if (!job) {
      job = (async () => {
        try {
          const res = await fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ exec, text }), signal: AbortSignal.timeout(VOICE_MS) });
          if (!res.ok) { if (res.status === 429 || res.status === 503) voices = false; return null; }
          const blob = await res.blob();
          return blob.size > 400 ? blob : null;
        } catch { return null; }
      })();
      spoken.set(key, job);
      void job.then((b) => { if (!b) spoken.delete(key); });
      if (spoken.size > 80) spoken.delete(spoken.keys().next().value!);
    }
    return job;
  }

  async function decide(given: AnswerInput): Promise<Verdict> {
    // a question built from their own words brings those words along, in case the notebook does not have them
    const said = (given.question as { said?: Claim }).said;
    const input = said && !given.claims.some((c) => c.id === said.id) ? { ...given, claims: [...given.claims, said] } : given;
    let local: Verdict;
    try { local = judgeLocally(input); } catch { local = { grade: 'shaky', reactions: [{ exec: input.question.exec, line: 'I see. Go on.', mood: 'listening' }], suspicion: 6, nerves: 4, claims: [], usedClueIds: [], why: 'They weren\'t sure what to make of that.', source: 'script' }; }
    const quiet = !input.text.trim();
    // silence, the last floor and a plain "own it" or "ask back" already have the right words written down
    const written = quiet || (input.floor >= 40 && input.mode !== 'right') || (input.move === 'askback' && !!notesOf(input).give);
    if (written || !aiUp()) return local;
    const res = await post<{ verdict: Verdict; shape?: number }>('/api/meeting', slim(input, recent, shapes, whys), input.mode === 'right' ? JUDGE_RIGHT_MS : JUDGE_MS);
    if (!res?.verdict?.reactions?.length) return local;
    if (res.shape) { shapes.push(res.shape); if (shapes.length > 2) shapes.shift(); }
    const v = settle(input, res.verdict, local);
    void speakLine(v.reactions[0].exec, v.reactions[0].line);
    return v;
  }

  return {
    async init() {
      resetLines();
      try {
        const res = await fetch('/api/meeting', { signal: AbortSignal.timeout(2500) });
        const type = res.headers.get('content-type') ?? '';
        if (res.ok && type.includes('json')) {
          const s = (await res.json()) as { ai?: boolean; voices?: boolean; listen?: boolean };
          ai = !!s.ai; voices = !!s.voices; mic.serverListens = !!s.listen;
        }
      } catch { /* offline is fine */ }
      return { ai, voices, mic: mic.mode };
    },

    getDeck(req: DeckRequest) {
      // Asking twice for the same floor gives the same meeting, so the game can ask early.
      const key = `${req.mode}|${req.floor}|${req.seed}|${req.topic ?? ''}|${req.usedDeckIds.join(',')}`;
      const known = decks.get(key);
      if (known) return known.then(cloneDeck);
      const job = (async (): Promise<Deck> => {
        const written = writtenDeck(req);
        if (req.mode !== 'right' || !aiUp()) return withVoices(written);
        const made = await post<{ deck: Deck }>('/api/deck', { mode: req.mode, floor: req.floor, topic: (req.topic ?? '').slice(0, 1500) }, DECK_MS);
        return withVoices(made?.deck?.questions?.length ? made.deck : written);
      })().catch(() => withVoices(writtenDeck(req)));
      decks.set(key, job);
      // questions written on the spot get their voice now, one after the other, so nobody waits for it later
      void job.then(async (d) => { for (const q of d.questions.slice(0, 5)) if (!q.audio) await speakLine(q.exec, q.text); });
      return job.then(cloneDeck);
    },

    async judge(input: AnswerInput): Promise<Verdict> {
      // The answer may have been sent while the microphone was still working out the last words.
      const late = (await mic.late()).trim();
      if (late && (!hasWords(input.text) || (late.length > input.text.length && similarity(late.slice(0, input.text.length), input.text) > 0.6))) input.text = late;
      else if (!hasWords(input.text) && !/\p{Extended_Pictographic}/u.test(input.text)) input.text = '';
      const v = await decide(input);
      grades.set(gradeKey(input), v.grade);
      sitting = input.deck;
      if (v.why) whys.push(v.why);
      if (whys.length > 4) whys.shift();
      if (v.reactions[0]) recent.push(v.reactions[0].line);
      if (recent.length > 2) recent.shift();
      return v;
    },

    followUp(req) {
      try {
        const q = followUp({ ...req, slides: sitting?.slides });
        // it was written a second ago, so its voice starts now
        if (q) void speakLine(q.exec, q.text);
        return q;
      } catch { return null; }
    },

    voice(exec, text, file) {
      if (file) return Promise.resolve(file);
      return speakLine(exec, text).catch(() => null);
    },

    mic: {
      get available() { return mic.available; },
      start: (cb) => mic.start(cb),
      stop: () => mic.stop().catch(() => ''),
      level: () => mic.level(),
    },

    async report(answers) { return buildReport(answers, (a) => mic.measured(a.text), (a) => grades.get(gradeKey(a))); },
  };
}

/** Only what the judge needs travels to the server. */
const seconds = (n: number) => (Number.isFinite(n) ? Math.min(600, Math.max(-1, Math.round(n))) : -1);
export function slim(input: AnswerInput, recent: string[] = [], shapes: number[] = [], whys: string[] = []): unknown {
  const n = notesOf(input);
  const claim = (c: Claim) => ({ id: c.id, text: c.text.slice(0, 140), topic: c.topic.slice(0, 60), value: c.value.slice(0, 60), kind: c.kind, floor: c.floor });
  return {
    mode: input.mode, floor: input.floor, move: input.move, ownUsed: input.ownUsed,
    deck: { title: input.deck.title.slice(0, 120), youAre: input.deck.youAre.slice(0, 120), premise: input.deck.premise.slice(0, 200) },
    slide: JSON.stringify(input.deck.slides[input.question.slide] ?? {}).slice(0, 420),
    question: { id: input.question.id, exec: input.question.exec, text: input.question.text.slice(0, 320), looksFor: input.question.looksFor.slice(0, 320), heat: input.question.heat, topic: n.topic, kind: n.kind },
    text: input.text.slice(0, 700), secondsToStart: seconds(input.secondsToStart), secondsTotal: seconds(input.secondsTotal),
    claims: input.claims.filter((c) => c.status !== 'contradicted').slice(-10).map(claim),
    clues: input.clues.slice(0, 5).map((c) => ({ id: c.id, note: c.note.slice(0, 160) })),
    needsClue: input.question.clueId, recent: recent.slice(-2).map((l) => l.slice(0, 200)), shapes: shapes.slice(-2), whys: whys.slice(-4), history: input.history.slice(-3).map((h) => ({ q: h.question.slice(0, 140), a: h.answer.slice(0, 160), g: h.grade })),
  };
}
