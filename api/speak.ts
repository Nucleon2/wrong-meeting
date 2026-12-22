import { generateSpeech } from 'ai';
import { getCache, waitUntil } from '@vercel/functions';
import { z } from 'zod';
import { gate, json, MODELS, readJson } from './_lib.js';
import { EXEC } from './_prompt.js';
import { VOICES } from './_voices.js';

export const config = { maxDuration: 12 };
const Body = z.object({ exec: EXEC, text: z.string().min(2).max(230) });

const sound = (bytes: Buffer<ArrayBuffer>, again: boolean) => new Response(bytes, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=3600', 'x-again': again ? '1' : '0' } });
const lineId = async (s: string) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex').slice(0, 32);

/** Speech for a line that was written on the spot. */
export async function POST(req: Request): Promise<Response> {
  const parsed = Body.safeParse(await readJson(req, 2000));
  if (!parsed.success) return json({ error: 'bad request' }, 400);
  const refused = await gate(req, 'speak');
  if (refused && refused.status !== 503) return refused;
  const v = VOICES[parsed.data.exec], text = parsed.data.text.trim();
  // A line somebody has already paid for is free, even when the day's money is gone.
  const cache = getCache({ namespace: 'wrong-meeting-voice' }), key = await lineId(`${v.voice}|${v.speed ?? 1}|${v.style ?? ''}|${text}`);
  const kept = await Promise.race([cache.get(key).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 200))]);
  if (typeof kept === 'string') return sound(Buffer.from(kept, 'base64'), true);
  if (refused) return refused;
  const say = ([model, ...models]: string[], ms: number) => generateSpeech({
    model, text, voice: v.voice, ...(v.speed ? { speed: v.speed } : {}), maxRetries: 0, abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(ms)]),
    providerOptions: { ...(v.style ? { azure: { style: v.style } } : {}), gateway: { models, tags: ['wrong-meeting', 'speak'] } },
  });
  try {
    const [first, ...others] = MODELS.speech, rest = v.also ? [v.also, ...others] : others;
    // busy or broken: one quick second try, starting with the next model
    const { audio } = await say([first, ...rest], 2000).catch((e) => {
      if (req.signal.aborted) throw e;
      console.warn('speak again', String((e as Error).message).slice(0, 100));
      return say([...rest, first], 1700);
    });
    const bytes = Buffer.from(audio.uint8Array);
    waitUntil(cache.set(key, bytes.toString('base64'), { ttl: 60 * 60 * 24 * 7 }).catch(() => undefined));
    return sound(bytes, false);
  } catch (e) {
    console.warn('speak', (e as Error).name, String((e as Error).message).slice(0, 160));
    return json({ error: 'no voice' }, 502);
  }
}
