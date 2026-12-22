import type { AnswerInput, Grade, SpeechReport } from '../contracts.ts';
import { buzzIn, FILLERS, hedgesIn, normalise, numbersIn, ownsUp, wordsOf } from './text.ts';

/** What the microphone really measured for one spoken answer. */
export interface Spoken { text: string; speakingSeconds: number; longestPause: number | null; words: number }

/** Only things that were measured. Anything we could not measure is null. */
export function buildReport(answers: AnswerInput[], spokenFor: (a: AnswerInput) => Spoken | undefined, gradeFor: (a: AnswerInput) => Grade | undefined = () => undefined): SpeechReport {
  const given = answers.filter((a) => a.move !== 'askback');
  const said = given.filter((a) => a.text.trim());
  const spoken = said.map((a) => ({ a, s: spokenFor(a) })).filter((x): x is { a: AnswerInput; s: Spoken } => !!x.s);
  const seconds = spoken.reduce((t, x) => t + x.s.speakingSeconds, 0);
  const words = spoken.reduce((t, x) => t + x.s.words, 0);
  const wpm = seconds >= 4 && words >= 8 ? Math.round((words / seconds) * 60) : null;

  const counts = new Map<string, number>();
  for (const { a } of spoken) {
    const n = ` ${normalise(a.text)} `;
    for (const f of FILLERS) {
      // "like" and "right" are only fillers when they lean on nothing
      const re = f === 'like' ? /\blike\b(?= (um|uh|you know|i|we|its|so|the|a)\b)(?<!\b(would|id|looks?|feels?|sounds?|is|was|be|just|people|things|dont) like)/g : f === 'right' ? /\bright\b(?= (so|and|um|uh|but)\b)/g : new RegExp(`\\b${f}\\b`, 'g');
      const c = (n.match(re) ?? []).length;
      if (c) counts.set(f, (counts.get(f) ?? 0) + c);
    }
  }
  const fillers = [...counts].map(([word, count]) => ({ word, count })).sort((x, y) => y.count - x.count).slice(0, 5);
  const pauses = spoken.map((x) => x.s.longestPause).filter((p): p is number => p !== null);
  const longestPause = pauses.length ? +Math.max(...pauses).toFixed(1) : null;
  const starts = said.map((a) => a.secondsToStart).filter((s) => Number.isFinite(s) && s >= 0);
  const averageStart = starts.length ? +(starts.reduce((x, y) => x + y, 0) / starts.length).toFixed(1) : null;

  // strongest and weakest, from the words themselves
  const rate = (a: AnswerInput) => {
    const n = normalise(a.text), c = wordsOf(n).length;
    return numbersIn(n).length * 0.6 + (/\b(because|so that|for example|for instance|when i|last year)\b/.test(n) ? 1 : 0) + (c >= 12 && c <= 80 ? 1 : c < 5 ? -1 : 0) - hedgesIn(n).length * 0.4 - buzzIn(n).length * 0.5 - (ownsUp(a.text) ? 1 : 0)
      // the stamp they got comes first, the words only decide between equals
      + ({ smooth: 20, shaky: 0, busted: -20 } as const)[gradeFor(a) ?? 'shaky'];
  };
  const ranked = [...said].sort((a, b) => rate(b) - rate(a));
  const notes: string[] = [];
  const unanswered = given.length - said.length;
  const totalFill = fillers.reduce((t, f) => t + f.count, 0);
  if (unanswered) notes.push(`${unanswered === 1 ? 'One question' : `${unanswered} questions`} got no answer. Have one sentence ready that buys time: "Let me think about that for a second."`);
  if (wpm !== null && wpm > 175) notes.push(`You spoke at ${wpm} words a minute. That is quick. Stop fully at the end of each sentence.`);
  else if (wpm !== null && wpm < 105) notes.push(`You spoke at ${wpm} words a minute. That is unhurried. Decide your first sentence before you start, and the rest will follow faster.`);
  if (averageStart !== null && averageStart > 7) notes.push(`You took ${averageStart} seconds on average to begin. Start with the answer, then explain it.`);
  if (totalFill >= 3 && words) notes.push(`You used "${fillers[0].word}" ${fillers[0].count === 1 ? 'once' : `${fillers[0].count} times`}. A silent pause sounds more sure than a filler.`);
  const hedges = said.reduce((t, a) => t + hedgesIn(normalise(a.text)).length, 0);
  if (hedges >= 3) notes.push(`You softened what you said ${hedges} times with words like "maybe" or "I think". Keep it for the things you truly doubt.`);
  const numbers = said.filter((a) => numbersIn(normalise(a.text)).length).length;
  if (said.length >= 3 && numbers === 0) notes.push('None of your answers had a number in it. One real figure makes the rest easier to believe.');
  const because = said.filter((a) => /\b(because|so that|for example|for instance)\b/.test(normalise(a.text))).length;
  if (said.length >= 3 && because === 0) notes.push('You rarely said why. Try ending an answer with "because", and see what comes out.');
  if (longestPause !== null && longestPause > 4) notes.push(`Your longest pause mid-answer was ${longestPause} seconds. It felt longer to you than it did to them.`);
  const best = ranked[0], worst = ranked[ranked.length - 1], open = given.find((a) => !a.text.trim());
  // praise for the whole session only when every answer earned it
  const clean = said.length > 0 && !unanswered && said.every((a) => gradeFor(a) === 'smooth' && wordsOf(normalise(a.text)).length >= 5);
  if (!notes.length && said.length && !clean) {
    const short = said.filter((a) => wordsOf(normalise(a.text)).length < 5).length;
    notes.push(short ? `${short === 1 ? 'One answer was' : `${short} answers were`} under five words. Add one reason or one example to ${short === 1 ? 'it' : 'each'}.` : 'Practise the one under "Work on" once more, with a number, a name or a reason in the first sentence.');
  }
  if (!notes.length) notes.push(said.length ? 'Clear, direct and about the right length. Do it once more out loud, standing up.' : 'There was nothing to measure this time. Say one sentence, even a bad one, and it gets easier.');
  return {
    answers: said.length, unanswered, spokenAnswers: spoken.length, wordsPerMinute: wpm, fillers, longestPause, averageStart, notes: notes.slice(0, 3),
    // the best moment is something they said, word for word, not something they were asked
    ...(best && gradeFor(best) !== 'busted' ? { strongest: best.text } : {}),
    // something to work on is the question that got nothing, or the weakest answer, and never one that went well
    ...(open ? { weakest: open.question.text } : worst && gradeFor(worst) !== 'smooth' && (worst !== best || gradeFor(worst) === 'busted') ? { weakest: worst.question.text } : {}),
  };
}
