import type { Claim, Clue, Deck, ExecId, HotspotId, Question, Slide } from '../contracts.ts';

/** What the local judge knows about a written question. Travels on the question object as extra fields. */
export interface QuestionNotes {
  topic: string;
  kind: Claim['kind'];
  /** finishes the sentence "I'll find out ... by Friday" */
  owe: string;
  /** what the executive lets slip when you ask it back */
  give: string;
  /** words that show the answer is about the question */
  on: string[];
  /** the fact a clue gives away. "a+b" means both must appear. Numbers may be digits or words. */
  accept?: string[];
  /** said when the answer commits to the wrong fact */
  wrong?: string;
  /** used the clue */
  hit: string[];
  /** good answer without it */
  ok: string[];
  /** vague */
  meh: string[];
  /** bad */
  bad: string[];
  /** set on questions built from something the player said earlier */
  aboutClaim?: string;
}
export type WrittenQuestion = Question & QuestionNotes;
export interface Meeting extends Deck {
  questions: WrittenQuestion[];
}

type Extra = Omit<QuestionNotes, 'kind'> & { kind?: Claim['kind']; clue?: string };
export type QDef = [exec: ExecId, heat: 1 | 2 | 3, slide: number, text: string, looksFor: string, extra: Extra];

export function meeting(m: {
  id: string; floor: number; title: string; youAre: string; premise: string; slides: Slide[];
  clues: [id: string, spot: HotspotId, title: string, lines: string[], note: string, keywords: string[]][];
  questions: QDef[];
}): Meeting {
  const clues: Clue[] = m.clues.map(([id, spot, title, lines, note, keywords]) => ({ id: `${m.id}.${id}`, spot, title, lines, note, keywords }));
  const questions: WrittenQuestion[] = m.questions.map(([exec, heat, slide, text, looksFor, x], i) => {
    const { clue, kind, ...notes } = x;
    return {
      id: `${m.id}.q${i + 1}`, exec, heat, slide, text, looksFor,
      ...(clue ? { clueId: `${m.id}.${clue}` } : {}),
      kind: kind ?? 'opinion', ...notes,
    };
  });
  return { id: m.id, floor: m.floor, title: m.title, youAre: m.youAre, premise: m.premise, slides: m.slides, questions, clues, source: 'script' };
}
