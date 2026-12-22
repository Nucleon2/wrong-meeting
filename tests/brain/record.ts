/**
 * Records the written lines once, in the same voices the live game uses.
 *   node --env-file=.env.local tests/brain/record.ts --chars 6000
 * Several lines go into one request (the account allows five a minute), then they are cut apart by word times.
 *   ... --only 1gw9i73i8z records one file again
 * Safe to stop and start: lines that already have a file are skipped.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { generateSpeech, transcribe } from 'ai';
import { VOICES as CAST } from '../../api/_voices.ts';
import { ASKED, ENDING, LAST_MEETING, MEETINGS } from '../../src/content/index.ts';
import * as L from '../../src/content/lines.ts';
import { lineKey } from '../../src/content/voiced.ts';

type Who = keyof typeof CAST;
const DIR = 'public/audio/lines/';
mkdirSync(DIR, { recursive: true });
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
let left = Number(arg('chars', '3000'));
const dry = process.argv.includes('--dry');
/** lines that did not come out of a batch cleanly are recorded alone */
const alone = new Set<string>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const list: { who: Who; text: string }[] = [];
const seen = new Set<string>();
const add = (who: Who, text?: string) => { if (!text || text.includes('{')) return; const k = lineKey(who, text); if (!seen.has(k)) { seen.add(k); list.push({ who, text }); } };
const bank = (b: L.Bank) => { for (const [who, lines] of Object.entries(b)) for (const l of lines) add(who as Who, l); };
const climb = MEETINGS.flatMap((m) => m.questions.slice(0, ASKED[m.floor])), rest = MEETINGS.flatMap((m) => m.questions.slice(ASKED[m.floor]));
for (const q of climb) add(q.exec, q.text);
for (const q of LAST_MEETING.questions) for (const l of [q.text, ...q.ok, ...q.meh, ...q.bad, q.give]) add(q.exec, l);
for (const e of ENDING) add(e.speaker as Who, e.text);
for (const q of rest) add(q.exec, q.text);
for (const q of climb) add(q.exec, q.give);
bank(L.SILENCE);
for (const q of climb) for (const l of q.bad) add(q.exec, l);
for (const b of [L.CONFESSED, L.NONSENSE, L.HOSTILE, L.ODD, L.CONFESSED_AGAIN, L.OWNED_AGAIN]) bank(b);
for (const q of climb) { add(q.exec, q.wrong); for (const l of q.hit) add(q.exec, l); }
for (const q of rest) { add(q.exec, q.give); for (const l of [...q.bad, ...q.hit]) add(q.exec, l); }

const done = new Set(readdirSync(DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)));
// --only key,key records those lines again, each alone
const only = arg('only', '').split(',').filter(Boolean);
const todo = list.filter((l) => (only.length ? only.includes(lineKey(l.who, l.text)) : !done.has(lineKey(l.who, l.text))));
for (const l of only.length ? todo : []) alone.add(l.text);
console.log(`${list.length} lines, ${done.size} recorded, ${todo.length} to go, ${todo.reduce((n, l) => n + l.text.length, 0)} characters`);

const save = () => {
  const map = Object.fromEntries(list.map((l) => lineKey(l.who, l.text)).filter((k) => existsSync(`${DIR}${k}.mp3`)).map((k) => [k, `${k}.mp3`]));
  writeFileSync('src/content/voices.ts', `/** Written by tests/brain/record.ts: line key to file in public/audio/lines. */\nexport const VOICES: Record<string, string> = ${JSON.stringify(map)};\n`);
};
const bare = (s: string) => s.toLowerCase().replace(/<\|[^>]*\|>/g, ' ').replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const RATE = 24000;
function decode(mp3: Uint8Array): Float32Array {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', '-', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { input: mp3, maxBuffer: 1 << 28 });
  return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3)));
}
function encode(pcm: Float32Array, file: string): void {
  // same loudness for everybody
  let sum = 0, n = 0, peak = 0;
  for (const v of pcm) { peak = Math.max(peak, Math.abs(v)); if (Math.abs(v) > 0.01) { sum += v * v; n++; } }
  const gain = Math.min(0.115 / Math.sqrt(sum / Math.max(1, n)), 0.92 / peak);
  const out = pcm.map((v, i) => v * gain * Math.min(1, i / 120, (pcm.length - i) / 480));
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', file], { input: Buffer.from(out.buffer) });
}
/** the quietest 40 ms between two times */
function quiet(pcm: Float32Array, a: number, b: number): number {
  const w = Math.round(RATE * 0.04);
  let best = Infinity, at = Math.round(((a + b) / 2) * RATE);
  for (let i = Math.round(a * RATE); i + w < Math.min(pcm.length, b * RATE); i += w >> 2) {
    let e = 0;
    for (let k = i; k < i + w; k++) e += pcm[k] * pcm[k];
    if (e < best * 0.98) { best = e; at = i + (w >> 1); }
  }
  return at;
}
function trim(pcm: Float32Array): Float32Array {
  const w = 240, loud = (i: number) => { let m = 0; for (let k = i; k < i + w && k < pcm.length; k++) m = Math.max(m, Math.abs(pcm[k])); return m > 0.012; };
  let a = 0, b = pcm.length - w;
  while (a < b && !loud(a)) a += w;
  while (b > a && !loud(b)) b -= w;
  return pcm.slice(Math.max(0, a - 480), Math.min(pcm.length, b + w + 1900));
}

async function batch(lines: { who: Who; text: string }[]): Promise<number> {
  const v = CAST[lines[0].who];
  const text = lines.map((l) => l.text).join('\n\n');
  const speech = await generateSpeech({ model: 'microsoft/mai-voice-2.1-flash', text, voice: v.voice, ...(v.speed ? { speed: v.speed } : {}), ...(v.style ? { providerOptions: { azure: { style: v.style } } } : {}), maxRetries: 0 });
  left -= text.length;
  const pcm = decode(speech.audio.uint8Array);
  if (lines.length === 1) { encode(trim(pcm), `${DIR}${lineKey(lines[0].who, lines[0].text)}.mp3`); return 1; }
  // the speech is paid for by now, so do not lose it because the listener is busy
  const listen = (model: string) => transcribe({ model, audio: speech.audio.uint8Array, maxRetries: 0 });
  const heard = await listen('fish-audio/transcribe-2-pro').catch(() => listen('spacexai/grok-stt')).catch(async () => { await wait(20000); return listen('spacexai/grok-stt'); });
  const got = heard.segments.flatMap((s) => bare(s.text).map((w) => ({ w, a: s.startSecond, b: s.endSecond })));
  const want = lines.flatMap((l, line) => bare(l.text).map((w) => ({ w, line })));
  // longest common run of words, so one misheard word does not shift the rest
  const T = Array.from({ length: want.length + 1 }, () => new Uint16Array(got.length + 1));
  for (let i = want.length - 1; i >= 0; i--) for (let j = got.length - 1; j >= 0; j--) T[i][j] = want[i].w === got[j].w ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const first: number[] = [], last: number[] = [], hits = lines.map(() => 0);
  for (let i = 0, j = 0; i < want.length && j < got.length;) {
    if (want[i].w === got[j].w) { const l = want[i].line; first[l] ??= got[j].a; last[l] = got[j].b; hits[l]++; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  }
  const cuts = [0];
  for (let l = 0; l < lines.length - 1; l++) cuts.push(last[l] !== undefined && first[l + 1] !== undefined && first[l + 1] >= last[l] ? quiet(pcm, last[l] - 0.05, first[l + 1] + 0.05) : -1);
  cuts.push(pcm.length);
  let ok = 0;
  lines.forEach((l, i) => {
    const need = bare(l.text).length;
    if (cuts[i] < 0 || cuts[i + 1] < 0 || hits[i] / need < 0.6) { console.log(`  not clean, will record it alone: ${l.text}`); alone.add(l.text); return; }
    const piece = trim(pcm.slice(cuts[i], cuts[i + 1])), pace = l.text.length / (piece.length / RATE);
    if (pace < 6 || pace > 28) { console.log(`  odd length (${pace.toFixed(1)} chars/s): ${l.text}`); alone.add(l.text); return; }
    encode(piece, `${DIR}${lineKey(l.who, l.text)}.mp3`); ok++;
  });
  return ok;
}

if (!dry) {
  let start = 0, bad = 0;
  while (start < todo.length && left > 0 && bad < 6) {
    // a run of lines by the same person, keeping close to the order of importance
    const who = todo[start].who, group: typeof todo = [];
    for (let i = start, size = 0; i < Math.min(todo.length, start + 34) && group.length < (alone.has(todo[start].text) ? 1 : 7); i++) if (todo[i].who === who && (!group.length || !alone.has(todo[i].text)) && size + todo[i].text.length < 560) { size += todo[i].text.length; group.push(...todo.splice(i, 1)); i--; }
    const size = group.length;
    const t = Date.now();
    try { console.log(`${who} ${await batch(group)}/${group.length}, ${left} characters left in this run`); bad = 0; save();
      const again = group.filter((l) => alone.has(l.text)); if (size > 1) todo.push(...again); }
    catch (e) { bad++; console.log(`  ${who}: ${String((e as Error).message).slice(0, 120)}`); todo.unshift(...group); await wait(20000); }
    await wait(Math.max(0, 15500 - (Date.now() - t)));
  }
}
save();
