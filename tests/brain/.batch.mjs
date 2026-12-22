import { generateSpeech, gateway } from 'ai';
import { writeFileSync } from 'node:fs';
import { MEETINGS } from '../../src/content/index.ts';
const S = '/tmp/claude-1000/s/610517445920/scratchpad/tts/';
const lines = MEETINGS.flatMap((m) => m.questions).filter((q) => q.exec === 'colin').slice(0, 5).map((q) => q.text);
for (const [name, sep] of [['b_para', '\n\n'], ['b_dots', '\n\n...\n\n']]) {
  const t = performance.now();
  try { const r = await generateSpeech({ model: 'microsoft/mai-voice-2.1-flash', text: lines.join(sep), voice: 'en-GB-Harry', speed: 0.96, maxRetries: 0 });
  writeFileSync(S + name + '.mp3', r.audio.uint8Array); console.log(name, Math.round(performance.now() - t), r.audio.uint8Array.length); } catch (e) { console.log(name, e.message.slice(0, 160)); }
}
