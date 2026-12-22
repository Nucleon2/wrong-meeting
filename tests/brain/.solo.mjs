import { readFileSync } from 'node:fs';
import { transcribe } from 'ai';
let n = 0;
for (const f of ['1o0qvs8phq', 'yy6vvngdd', '11t14l3mgf', 'fjswdpbvv', 'qd5notx8n']) {
  if (n++) await new Promise((r) => setTimeout(r, 12500));
  try { const r = await transcribe({ model: 'fish-audio/transcribe-2-pro', audio: readFileSync(`public/audio/lines/${f}.mp3`), maxRetries: 0 }); console.log(f, r.segments[0]?.startSecond, r.text, '$' + r.providerMetadata?.gateway?.cost); } catch (e) { console.log(f, String(e.message).slice(0, 90)); }
}
