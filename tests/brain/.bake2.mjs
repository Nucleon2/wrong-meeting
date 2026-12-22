// JSON written as text, parsed by us: works with models that dislike schemas
import { generateText } from 'ai';
import { SYSTEM, meetingPrompt, MeetingIn, Judgement } from '../../api/_prompt.ts';
import { slim } from '../../src/brain/index.ts';
import { inputs } from './answers.ts';
const all = inputs();
const SHAPE = `\n\nReply with one JSON object and nothing else: {"grade":"smooth|shaky|busted","force":1-3,"line":"...","second":null or {"exec":"...","line":"..."},"claims":[{"text":"...","topic":"...","value":"...","kind":"identity|number|date|promise|person|project|opinion"}],"contradicts":null or "claim id","used":["clue ids"],"why":"..."}`;
for (const model of process.argv[2].split(',')) {
  const ts = []; let cost = 0;
  for (const i of (process.argv[3] ?? '3,10,8').split(',').map(Number)) {
    const { label, input } = all[i];
    const t = performance.now();
    try {
      const r = await generateText({ model, instructions: SYSTEM + SHAPE, prompt: meetingPrompt(MeetingIn.parse(JSON.parse(JSON.stringify(slim(input))))), reasoning: 'none', maxOutputTokens: 600, maxRetries: 0, abortSignal: AbortSignal.timeout(6000) });
      const ms = Math.round(performance.now() - t); ts.push(ms); cost += Number(r.providerMetadata?.gateway?.cost ?? 0);
      const m = /\{[\s\S]*\}/.exec(r.text); let o; try { o = JSON.parse(m[0]); } catch { console.log(`${model} [${label}] ${ms}ms BADJSON ${r.text.slice(0, 120)}`); continue; }
      const ok = Judgement.safeParse(o);
      console.log(`${model} [${label}] ${ms}ms $${r.providerMetadata?.gateway?.cost} out${r.usage.outputTokens} ${ok.success ? '' : 'SCHEMA ' + ok.error.issues[0].path}\n   ${o.grade}/${o.force} ${o.line}${o.second ? ` | ${o.second.exec}: ${o.second.line}` : ''}\n   why: ${o.why} | ${JSON.stringify(o.claims?.map((c) => c.text))} contra ${o.contradicts} used ${o.used}`);
    } catch (e) { console.log(`${model} [${label}] FAIL ${Math.round(performance.now() - t)}ms ${String(e.message).slice(0, 130)}`); }
  }
  console.log(`== ${model} avg ${Math.round(ts.reduce((a, b) => a + b, 0) / ts.length)}ms $${cost.toFixed(5)}`);
}
