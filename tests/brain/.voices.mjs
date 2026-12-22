import { generateSpeech, gateway } from 'ai';
import { writeFileSync } from 'node:fs';
const S = '/tmp/claude-1000/s/610517445920/scratchpad/tts/';
const L = [
  ['m_plain', 'en-GB-Emily', undefined, 'I see. That one reminds me of someone.'],
  ['m_slow', 'en-GB-Emily', undefined, 'I see. That one reminds me of someone.', 0.88],
  ['c_plain', 'en-GB-Harry', undefined, 'Right. I will leave the cell blank.'],
  ['c_sad', 'en-GB-Harry', 'sad', 'Right. I will leave the cell blank.'],
  ['h_plain', 'en-US-Jasper', undefined, 'Sorry, sorry. Is this the staplers?'],
];
console.log((await gateway.getCredits()).totalUsed);
for (const [n, voice, style, text, speed] of L) {
  const t = performance.now();
  try {
    const r = await generateSpeech({ model: process.argv[2] ?? 'microsoft/mai-voice-2.1-flash', text, voice, ...(speed ? { speed } : {}), maxRetries: 0, ...(style ? { providerOptions: { azure: { style } } } : {}) });
    writeFileSync(S + n + '.mp3', r.audio.uint8Array);
    console.log(n, voice, style ?? '', Math.round(performance.now() - t) + 'ms', r.audio.uint8Array.length, JSON.stringify(r.warnings));
  } catch (e) { console.log(n, 'FAIL', Math.round(performance.now() - t) + 'ms', e.message.slice(0, 300)); }
}
console.log((await gateway.getCredits()).totalUsed);
