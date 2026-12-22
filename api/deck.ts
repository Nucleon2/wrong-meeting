import { generateText, Output } from 'ai';
import type { Clue, Deck, Question, Slide } from '../src/contracts.ts';
import { gate, json, MODELS, oneLine, readJson, spoken } from './_lib.js';
import { DECK_CLIMB, DECK_RIGHT, DeckIn, MadeDeck, type Made } from './_prompt.js';

export const config = { maxDuration: 30 };

function slide(s: Made['slides'][number]): Slide | null {
  const title = oneLine(s.title, 60), items = s.items.map((i) => oneLine(i, s.kind === 'quote' ? 150 : 70)).filter(Boolean), note = oneLine(s.note, 90);
  if (!title) return null;
  switch (s.kind) {
    case 'title': return { kind: 'title', title, subtitle: note || items[0] || 'For discussion', footer: 'Vantage & Pell' };
    case 'bar': return s.values.length >= 2 && s.values.length === items.length && s.values.every(Number.isFinite)
      ? { kind: 'bar', title, labels: items.slice(0, 6), values: s.values.slice(0, 6), ...(note ? { callout: note } : {}) } : items.length ? { kind: 'bullets', title, bullets: items.slice(0, 5) } : null;
    case 'quote': return { kind: 'quote', quote: items[0] || title, by: note || 'Overheard' };
    case 'flow': return items.length >= 2 ? { kind: 'flow', title, steps: items.slice(0, 4), ...(note ? { callout: note } : {}) } : null;
    case 'venn': return items.length >= 2 ? { kind: 'venn', title, sets: [items[0], items[1]], overlap: note || items[2] || 'Us' } : null;
    case 'table': {
      const rows = items.map((i) => i.split('|').map((c) => c.trim()));
      if (rows.length < 2 || rows.some((r) => r.length !== rows[0].length) || rows[0].length < 2) return { kind: 'bullets', title, bullets: items.slice(0, 5) };
      return { kind: 'table', title, columns: rows[0], rows: rows.slice(1, 6) };
    }
    default: return items.length ? { kind: 'bullets', title, bullets: items.slice(0, 5), ...(note ? { footnote: note } : {}) } : null;
  }
}

/** checks what the model wrote and gives every part a stable id */
export function deckFrom(m: Made, floor: number, id: string): Deck | null {
  const slides = m.slides.map(slide).filter((s): s is Slide => !!s).slice(0, 6);
  if (slides.length < 3) return null;
  if (slides[0].kind !== 'title') slides.unshift({ kind: 'title', title: oneLine(m.title, 60), subtitle: 'For discussion', footer: 'Vantage & Pell' });
  const spots = new Set<string>();
  const clues: (Clue & { q: number })[] = m.clues.filter((c) => !spots.has(c.spot) && spots.add(c.spot)).slice(0, 4).map((c, i) => ({
    id: `${id}.clue${i + 1}`, spot: c.spot, title: oneLine(c.title, 40), lines: c.lines.slice(0, 5).map((l) => oneLine(l, 28)), note: oneLine(c.note, 120),
    keywords: oneLine(c.note, 120).toLowerCase().split(/\W+/).filter((w) => w.length > 4).slice(0, 5), q: c.question,
  }));
  const questions: Question[] = [];
  m.questions.slice(0, 5).forEach((q, i) => {
    const text = spoken(q.text, 34);
    if (!text) return;
    const clue = clues.find((c) => c.q === i);
    const extra = { topic: oneLine(q.topic, 40).toLowerCase(), kind: q.kind, owe: oneLine(q.owe, 60).replace(/^(i'll find out|find out)\s+/i, '').replace(/[.]$/, ''), give: spoken(q.give, 26) ?? undefined, on: `${q.looksFor} ${q.text}`.toLowerCase().split(/\W+/).filter((w) => w.length > 4).slice(0, 14), ...(q.fact && clue ? { accept: [oneLine(q.fact, 40).toLowerCase()] } : {}), hit: [], ok: [], meh: [], bad: [] };
    questions.push({ id: `${id}.q${i + 1}`, exec: q.exec, text, slide: Math.min(slides.length - 1, Math.max(0, Math.round(q.slide))), looksFor: oneLine(q.looksFor, 300), heat: Math.min(3, Math.max(1, Math.round(q.heat))) as 1 | 2 | 3, ...(clue ? { clueId: clue.id } : {}), ...extra } as Question);
  });
  if (questions.length < 5) return null;
  return { id, floor, title: oneLine(m.title, 60), youAre: oneLine(m.youAre, 80), premise: oneLine(m.premise, 160), slides, questions, clues: clues.map(({ q: _q, ...c }) => c), source: 'ai' };
}

export async function POST(req: Request): Promise<Response> {
  const parsed = DeckIn.safeParse(await readJson(req, 9000));
  if (!parsed.success || (parsed.data.mode === 'right' && (parsed.data.topic ?? '').trim().length < 3)) return json({ error: 'bad request' }, 400);
  const refused = await gate(req, 'deck');
  if (refused) return refused;
  const { mode, floor, topic, claims } = parsed.data;
  const prompt = mode === 'right'
    ? `THE PLAYER'S REAL SUBJECT, as they pasted it:\n<<<\n${(topic ?? '').replace(/<<<|>>>/g, '')}\n>>>`
    : `Floor ${floor} of 40.\n${claims?.length ? `EARLIER CLAIMS BY THE PLAYER:\n${claims.map((c) => `floor ${c.floor}: "${c.text}"`).join('\n')}` : 'No earlier claims.'}`;
  const [model, ...models] = MODELS.deck;
  try {
    const { output } = await generateText({
      model, instructions: mode === 'right' ? DECK_RIGHT : DECK_CLIMB, prompt, output: Output.object({ schema: MadeDeck }),
      reasoning: 'none', maxOutputTokens: 3200, maxRetries: 0, abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(13_500)]),
      providerOptions: { gateway: { models, tags: ['wrong-meeting', 'deck'] } },
    });
    const deck = deckFrom(output, floor, `ai.${Date.now().toString(36)}`);
    return deck ? json({ deck }) : json({ error: 'unusable' }, 502);
  } catch (e) {
    console.warn('deck', (e as Error).name, String((e as Error).message).slice(0, 160));
    return json({ error: 'no deck' }, 502);
  }
}
