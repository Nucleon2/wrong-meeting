// joins the finished files with gaps, transcribes them, and compares each with the line it should be
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { transcribe } from 'ai';
import { VOICES } from '../../src/content/voices.ts';
import { MEETINGS, LAST_MEETING, ENDING } from '../../src/content/index.ts';
import * as L from '../../src/content/lines.ts';
import { lineKey } from '../../src/content/voiced.ts';
import { normalise } from '../../src/brain/text.ts';
const D = 'public/audio/lines/', text = {};
const add = (w, t) => { if (typeof t === 'string') text[lineKey(w, t)] = [w, t]; };
for (const m of [...MEETINGS, LAST_MEETING]) for (const q of m.questions) for (const t of [q.text, q.give, q.wrong, ...q.hit, ...q.ok, ...q.meh, ...q.bad]) add(q.exec, t);
for (const e of ENDING) add(e.speaker, e.text);
for (const b of Object.values(L)) if (b && typeof b === 'object') for (const [w, v] of Object.entries(b)) for (const t of Array.isArray(v) ? v : []) add(w, t);
const files = readdirSync(D).filter((f) => f.endsWith('.mp3')), S = '/tmp/claude-1000/s/610517445920/scratchpad/';
const from = Number(process.argv[2] ?? 0), to = Number(process.argv[3] ?? files.length); let worst = [];
for (let i = from; i < Math.min(to, files.length); i += 40) {
  const part = files.slice(i, i + 40), at = []; let t = 0; const pcm = [];
  for (const f of part) { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', D + f, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 }).stdout; at.push([t, t + b.length / 32000]); pcm.push(b, Buffer.alloc(32000)); t += b.length / 32000 + 1; }
  const mp3 = spawnSync('ffmpeg', ['-v', 'error', '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', '-', '-b:a', '48k', '-f', 'mp3', '-'], { input: Buffer.concat(pcm), maxBuffer: 1 << 28 }).stdout;
  if (i > from) await new Promise((r) => setTimeout(r, 13000));
  let r; try { r = await transcribe({ model: 'fish-audio/transcribe-2-pro', audio: new Uint8Array(mp3), maxRetries: 0 }); } catch (e) { console.log('batch', i, String(e.message).slice(0, 100)); continue; }
  part.forEach((f, k) => {
    const heard = r.segments.filter((s) => (s.startSecond + s.endSecond) / 2 > at[k][0] - 0.3 && (s.startSecond + s.endSecond) / 2 < at[k][1] + 0.3).map((s) => s.text).join(' ').replace(/<\|[^>]*\|>/g, '');
    const [w, t] = text[f.slice(0, -4)] ?? ['?', '(no such line any more)'];
    const a = normalise(t).split(/[^a-z0-9]+/).filter(Boolean), b = new Set(normalise(heard).split(/[^a-z0-9]+/));
    const hit = a.filter((x) => b.has(x)).length / a.length, extra = Math.max(0, b.size - a.length);
    if (hit < 0.75 || extra > 3 || [...b].filter(Boolean)[0] !== a[0] || normalise(heard).split(/[^a-z0-9]+/).filter(Boolean).at(-1) !== a.at(-1)) worst.push(`${hit.toFixed(2)} +${extra} ${w} ${f} [${t}] heard [${heard}]`);
  });
}
console.log(files.length, 'files', Object.keys(VOICES).length, 'in map;', worst.length, 'to look at'); console.log(worst.join('\n'));
