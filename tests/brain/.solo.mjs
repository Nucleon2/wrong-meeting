import { readFileSync } from 'node:fs';
import { transcribe } from 'ai';
let n = 0;
for (const f of ['15qzftpzqx', '16og8kg5yu', '1gpp82dwrh', '1gw9i73i8z', '1u2edgk6x2', '30aekz237', 'a9006s6u4', 'eipd1mit8', 'ej5hcd4q5']) {
  if (n++) await new Promise((r) => setTimeout(r, 12500));
  try { const r = await transcribe({ model: 'fish-audio/transcribe-2-pro', audio: readFileSync(`public/audio/lines/${f}.mp3`), maxRetries: 0 }); console.log(f, r.segments[0]?.startSecond, r.text, '$' + r.providerMetadata?.gateway?.cost); } catch (e) { console.log(f, String(e.message).slice(0, 90)); }
}
