import { generateText } from 'ai';
import { SYSTEM, meetingPrompt, MeetingIn, readJudgement } from '../../api/_prompt.ts';
import { slim } from '../../src/brain/index.ts';
import { inputs } from './answers.ts';
const all = inputs(); const model = process.argv[2]; let tot = 0, cost = 0, n = 0;
for (const i of (process.argv[3] ?? '1,2,3,4,8,10,17,20,21,23').split(',').map(Number)) {
  if (n) await new Promise((r) => setTimeout(r, Number(process.argv[4] ?? 0)));
  const t = performance.now();
  try {
  const r = await generateText({ model, instructions: SYSTEM, prompt: meetingPrompt(MeetingIn.parse(JSON.parse(JSON.stringify(slim(all[i].input))))), reasoning: 'none', temperature: 0.9, maxOutputTokens: 700, maxRetries: 0, abortSignal: AbortSignal.timeout(6000), providerOptions: { gateway: { order: ['deepinfra', 'modal', 'callstack'] } } });
  const ms = Math.round(performance.now() - t); tot += ms; n++; cost += Number(r.providerMetadata.gateway.cost);
  const o = readJudgement(r.text);
  console.log(`[${all[i].label}] ${ms}ms ${o ? `${o.grade}/${o.force} ${o.line}${o.second ? ` | ${o.second.exec}: ${o.second.line}` : ''}  (${o.why})` : 'BAD ' + r.text.slice(0, 100)}`);
  } catch (e) { console.log(`[${all[i].label}] FAIL ${e.message.slice(0, 120)}`); n++; }
}
console.log('==', model, Math.round(tot / n), 'ms $' + (cost / n).toFixed(6));
