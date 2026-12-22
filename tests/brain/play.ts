/**
 * Plays a set of very different answers at the judge and prints what the room says.
 *   node tests/brain/play.ts            written judge, no network
 *   node tests/brain/play.ts --live     through a running `vercel dev --listen 5185`
 */
import type { Verdict } from '../../src/contracts.ts';
import { judgeLocally } from '../../src/brain/judge.ts';
import { slim } from '../../src/brain/index.ts';
import { inputs } from './answers.ts';

const live = process.argv.includes('--live');
const base = process.env.BASE ?? 'http://localhost:5185';
const times: number[] = [];
for (const { label, input } of inputs()) {
  let v: Verdict | null = null, ms = 0;
  if (live) {
    const t = performance.now();
    const r = await fetch(`${base}/api/meeting`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(slim(input)) });
    ms = performance.now() - t; times.push(ms);
    if (!r.ok) { console.log(`\n[${label}] HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); continue; }
    v = ((await r.json()) as { verdict: Verdict }).verdict;
  } else v = judgeLocally(input);
  console.log(`\n[${label}] ${input.question.exec}: ${input.question.text}\n  YOU: ${input.text || '(nothing)'}${input.move ? ` <${input.move}>` : ''}`);
  for (const r of v.reactions) console.log(`  ${r.exec.toUpperCase()} (${r.mood}): ${r.line}  [${r.line.split(/\s+/).length}w]`);
  console.log(`  ${v.grade}  suspicion ${v.suspicion > 0 ? '+' : ''}${v.suspicion}  nerves ${v.nerves > 0 ? '+' : ''}${v.nerves}  "${v.why}"${ms ? `  ${Math.round(ms)}ms` : ''}`);
  for (const c of v.claims) console.log(`  claim: "${c.text}" (${c.kind}/${c.topic}=${c.value})`);
  if (v.contradiction) console.log(`  CONTRADICTION ${v.contradiction.claimId}: ${v.contradiction.line}`);
  if (v.usedClueIds.length) console.log(`  clues used: ${v.usedClueIds.join(', ')}`);
}
if (times.length) { times.sort((a, b) => a - b); console.log(`\nmedian ${Math.round(times[times.length >> 1])}ms, slowest ${Math.round(times[times.length - 1])}ms`); }
