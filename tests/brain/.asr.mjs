import { transcribe } from 'ai';
import { readFileSync } from 'node:fs';
const f = readFileSync('/tmp/claude-1000/s/610517445920/scratchpad/tts/' + (process.argv[2] ?? 'b_para.mp3'));
for (const [model, opts] of [['microsoft/mai-transcribe-2.5', { azure: { timestamps: true } }], ['microsoft/mai-transcribe-2', {}], ['fish-audio/transcribe-2-pro', {}], ['mistral/voxtral-mini-transcribe-3.1', {}], ['spacexai/grok-stt', {}], ['openai/whisper-1', {}]]) {
  const t = performance.now();
  try { const r = await transcribe({ model, audio: f, maxRetries: 0, providerOptions: opts, timestampGranularities: ['word'] });
    console.log(model, Math.round(performance.now() - t) + 'ms', 'words', r.words?.length, JSON.stringify(r.words?.slice(0, 3)), 'segs', r.segments?.length, JSON.stringify(r.segments?.slice(0, 2)), '\n   ', r.text.slice(0, 200)); } catch (e) { console.log(model, 'FAIL', Math.round(performance.now() - t) + 'ms', e.message.slice(0, 200)); }
}
