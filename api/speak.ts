import { generateSpeech } from 'ai';
import { z } from 'zod';
import { gate, json, MODELS, readJson } from './_lib.js';
import { EXEC } from './_prompt.js';
import { VOICES } from './_voices.js';

export const config = { maxDuration: 12 };
const Body = z.object({ exec: EXEC, text: z.string().min(2).max(230) });

/** Speech for a line that was written on the spot. */
export async function POST(req: Request): Promise<Response> {
  const parsed = Body.safeParse(await readJson(req, 2000));
  if (!parsed.success) return json({ error: 'bad request' }, 400);
  const refused = await gate(req, 'speak');
  if (refused) return refused;
  const v = VOICES[parsed.data.exec];
  const [model, ...models] = MODELS.speech;
  try {
    const { audio } = await generateSpeech({
      model, text: parsed.data.text, voice: v.voice, ...(v.speed ? { speed: v.speed } : {}), maxRetries: 0, abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(3000)]),
      providerOptions: { ...(v.style ? { azure: { style: v.style } } : {}), gateway: { models, tags: ['wrong-meeting', 'speak'] } },
    });
    return new Response(Buffer.from(audio.uint8Array), { headers: { 'content-type': audio.mediaType || 'audio/mpeg', 'cache-control': 'private, max-age=3600' } });
  } catch (e) {
    console.warn('speak', (e as Error).name, String((e as Error).message).slice(0, 160));
    return json({ error: 'no voice' }, 502);
  }
}
