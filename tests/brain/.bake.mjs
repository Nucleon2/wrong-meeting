import { generateText, Output } from 'ai';
import { SYSTEM, meetingPrompt, Judgement, MeetingIn } from '/home/ahmad/Documents/programing/larpathon/wrong-meeting/api/_prompt.ts';
import { slim } from '/home/ahmad/Documents/programing/larpathon/wrong-meeting/src/brain/index.ts';
import { inputs } from '/home/ahmad/Documents/programing/larpathon/wrong-meeting/tests/brain/answers.ts';
const pickCases = (process.argv[3] ?? '2,4,10').split(',').map(Number);
const all = inputs();
for (const model of process.argv[2].split(',')) {
  let total = 0; const ts = [];
  for (const i of pickCases) {
    const { label, input } = all[i];
    const req = MeetingIn.parse(JSON.parse(JSON.stringify(slim(input))));
    const t = performance.now();
    try {
      const r = await generateText({ model, system: SYSTEM, prompt: meetingPrompt(req), output: Output.object({ schema: Judgement }), reasoning: 'none', maxOutputTokens: 500, maxRetries: 0, abortSignal: AbortSignal.timeout(12000) });
      const ms = Math.round(performance.now() - t); ts.push(ms);
      const cost = Number(r.providerMetadata?.gateway?.cost ?? r.providerMetadata?.gateway?.marketCost ?? 0); total += cost;
      const o = r.output;
      console.log(`${model} [${label}] ${ms}ms $${cost} in${r.usage.inputTokens} out${r.usage.outputTokens}\n   ${o.grade}/${o.force} ${o.line}${o.second ? ` | ${o.second.exec}: ${o.second.line}` : ''}\n   why: ${o.why} | claims ${JSON.stringify(o.claims.map(c=>c.text))} contra ${o.contradicts} used ${o.used}`);
    } catch (e) { console.log(`${model} [${label}] FAIL ${Math.round(performance.now()-t)}ms ${String(e.message).slice(0,160)}`); }
  }
  console.log(`== ${model} avg ${Math.round(ts.reduce((a,b)=>a+b,0)/ts.length)}ms total $${total.toFixed(6)}\n`);
}
