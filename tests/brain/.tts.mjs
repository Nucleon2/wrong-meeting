import { generateSpeech, gateway } from 'ai';
import { writeFileSync } from 'node:fs';
const S = '/tmp/claude-1000/s/610517445920/scratchpad/tts/';
const text = 'The calendar says Monday the ninth. The calendar has never let me down.';
for (const model of process.argv[2].split(',')) {
  for (const voice of (process.argv[3] ?? '').split(',')) {
    const before = Number((await gateway.getCredits()).totalUsed);
    const t = performance.now();
    try {
      const r = await generateSpeech({ model, text, ...(voice ? { voice } : {}), maxRetries: 0, abortSignal: AbortSignal.timeout(20000) });
      const ms = Math.round(performance.now() - t);
      const f = `${model.replace(/\W+/g, '_')}${voice ? '-' + voice.slice(0, 20).replace(/\W+/g, '_') : ''}.${r.audio.format || 'bin'}`;
      writeFileSync(S + f, r.audio.uint8Array);
      const after = Number((await gateway.getCredits()).totalUsed);
      console.log(`${model} ${voice} OK ${ms}ms ${r.audio.mediaType} ${r.audio.uint8Array.length}b cost ${(after - before).toFixed(6)} meta ${JSON.stringify(r.providerMetadata ?? {}).slice(0, 260)}`);
    } catch (e) { console.log(`${model} ${voice} FAIL ${Math.round(performance.now() - t)}ms ${String(e.message).slice(0, 220)}`); }
  }
}
