import { transcribe } from 'ai';
import { gate, json, MODELS } from './_lib.js';

export const config = { maxDuration: 15 };
const LIMIT = 700_000;

/** Recorded microphone audio in, words out. Nothing is stored. */
export async function POST(req: Request): Promise<Response> {
  const type = (req.headers.get('content-type') ?? '').split(';')[0];
  if (!/^audio\/(webm|mp4|ogg|mpeg|wav|x-wav|m4a|aac)$/.test(type)) return json({ error: 'audio only' }, 415);
  if (Number(req.headers.get('content-length') ?? 0) > LIMIT) return json({ error: 'too long' }, 413);
  const refused = await gate(req, 'listen');
  if (refused) return refused;
  const audio = new Uint8Array(await req.arrayBuffer());
  if (audio.length < 800) return json({ text: '' });
  if (audio.length > LIMIT) return json({ error: 'too long' }, 413);
  const [model, ...models] = MODELS.listen;
  try {
    const { text } = await transcribe({ model, audio, maxRetries: 0, abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(8500)]), providerOptions: { gateway: { models, tags: ['wrong-meeting', 'listen'] } } });
    return json({ text: text.trim().slice(0, 900) });
  } catch (e) {
    console.warn('listen', (e as Error).name, String((e as Error).message).slice(0, 160));
    return json({ error: 'did not catch that' }, 502);
  }
}
