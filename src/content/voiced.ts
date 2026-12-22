import { VOICES } from './voices.ts';

/** A stable short name for "this person saying this line". */
export function lineKey(speaker: string, text: string): string {
  const s = `${speaker}|${text.trim()}`;
  let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = (Math.imul(b, 33) ^ s.charCodeAt(i)) | 0; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36).slice(-3);
}
/** the recording of a written line, if there is one */
export function recordingOf(speaker: string, text: string): string | null {
  const f = VOICES[lineKey(speaker, text)];
  return f ? `/audio/lines/${f}` : null;
}
