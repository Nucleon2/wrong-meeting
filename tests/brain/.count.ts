import { MEETINGS, LAST_MEETING, ENDING } from '../../src/content/index.ts';
import * as L from '../../src/content/lines.ts';
const all = [...MEETINGS, LAST_MEETING]; const c: Record<string, [number, number]> = {};
const add = (k: string, s?: string) => { if (!s || s.includes('{')) return; c[k] ??= [0, 0]; c[k][0]++; c[k][1] += s.length; };
for (const m of all) for (const q of m.questions) { add('question', q.text); const p = m.id === 'aob' ? 'aob ' : ''; add(p + 'give', q.give); add(p + 'wrong', q.wrong); for (const k of ['hit', 'ok', 'meh', 'bad'] as const) for (const l of new Set(q[k])) if (!(k === 'ok' && q.hit.includes(l))) add(p + k, l); }
for (const e of ENDING) add('ending', e.text);
for (const [n, b] of Object.entries(L)) for (const v of Object.values(b)) for (const l of (Array.isArray(v) ? v : Object.values(v as Record<string, string[]>).flat()) as string[]) add('bank ' + n, l);
let t = 0, n = 0; for (const [k, [a, b]] of Object.entries(c)) { t += b; n += a; console.log(k.padEnd(20), a, b, '$' + (b * 15e-6).toFixed(3)); } console.log(n, t, '$' + (t * 15e-6).toFixed(3));
