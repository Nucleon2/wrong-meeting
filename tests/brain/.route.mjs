import { generateText } from 'ai';
import { SYSTEM, meetingPrompt, MeetingIn } from '../../api/_prompt.ts';
import { slim } from '../../src/brain/index.ts';
import { inputs } from './answers.ts';
const all = inputs();
for (const i of [3, 9, 8, 10, 23, 15]) {
  const t = performance.now();
  try {
  const r = await generateText({ model: 'alibaba/qwen4-35b-a3b', instructions: SYSTEM, prompt: meetingPrompt(MeetingIn.parse(JSON.parse(JSON.stringify(slim(all[i].input))))), reasoning: 'none', maxOutputTokens: 700, maxRetries: 0, abortSignal: AbortSignal.timeout(9000), providerOptions: { gateway: { models: ['meta/muse-ember', 'meta/muse-glimmer-1.5'], ...(process.argv[2] ? { sort: process.argv[2] } : {}) } } });
  const g = r.providerMetadata.gateway;
  console.log(all[i].label, Math.round(performance.now() - t) + 'ms', '$' + g.cost, 'in', r.usage.inputTokens, 'out', r.usage.outputTokens, g.routing.canonicalSlug, g.routing.finalProvider, JSON.stringify(g.routing.modelAttempts?.map((m) => [m.canonicalSlug, m.success, m.providerAttempts?.map((p) => [p.provider, p.success, p.statusCode, p.endTime - p.startTime])])).slice(0, 500), '\n   ', r.text.slice(0, 260).replace(/\s+/g, ' '));
  } catch (e) { console.log(all[i].label, 'FAIL', Math.round(performance.now() - t), e.message.slice(0, 200)); }
}
