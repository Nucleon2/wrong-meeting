import { gateway } from 'ai';
import { getCache, ipAddress, waitUntil } from '@vercel/functions';

// the judges take turns and not all of them know every setting; that is expected
(globalThis as { AI_SDK_LOG_WARNINGS?: boolean }).AI_SDK_LOG_WARNINGS = false;

/** All money decisions live here. The team has a few dollars to last a week. */
export const MODELS = {
  // The account's free tier allows five requests a minute for each model, so several good ones stand in line.
  judge: ['meta/muse-ember', 'alibaba/qwen4-35b-a3b', 'meta/muse-glimmer-1.5', 'nvidia/nemotron-3-ultra-550b-a55b'],
  deck: ['meta/muse-ember', 'meta/muse-glimmer-1.5', 'google/gemini-2.5-flash'],
  // one family, the same voices in each (mai-voice-2-flash lacks three of them)
  speech: ['microsoft/mai-voice-2.1-flash', 'microsoft/mai-voice-2.1', 'microsoft/mai-voice-2'],
  listen: ['microsoft/mai-transcribe-2', 'microsoft/mai-transcribe-2.5', 'spacexai/grok-stt'],
};
/** Hosts of the second judge that answer in well under a second; its own maker takes two. Each has its own five a minute. */
export const FAST = ['deepinfra', 'modal', 'callstack'];
/** Each day may use this share of whatever was left that morning: generous early, and it can never run dry. */
const DAY_SHARE = 0.55;
/** speech is most of the bill, so it stops first and the game falls back to murmurs */
const SPEECH_SHARE = 0.45;
const KEEP_IN_BANK = 0.08;
const KEEP_FOR_WORDS = 0.35;

export type Service = 'meeting' | 'speak' | 'listen' | 'deck';
const LIMITS: Record<Service, { burst: number; day: number }> = {
  meeting: { burst: 90, day: 600 },
  speak: { burst: 110, day: 700 },
  listen: { burst: 60, day: 300 },
  deck: { burst: 6, day: 24 },
};
const TEN_MINUTES = 600;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const day = () => new Date().toISOString().slice(0, 10);

interface Money { spent: number; balance: number; at: number }
let money: Money | null = null;
let checking: Promise<Money | null> | null = null;

async function checkMoney(): Promise<Money | null> {
  try {
    const c = await gateway.getCredits();
    const used = Number(c.totalUsed), balance = Number(c.balance);
    if (!Number.isFinite(used) || !Number.isFinite(balance)) return money;
    const cache = getCache({ namespace: 'wrong-meeting' });
    const key = `used-at-start:${day()}`;
    let start = Number(await cache.get(key).catch(() => null));
    if (!start || start > used) {
      start = used;
      await cache.set(key, used, { ttl: 60 * 60 * 30 }).catch(() => undefined);
    }
    money = { spent: used - start, balance, at: Date.now() };
  } catch { /* keep the last figure */ }
  return money;
}
/** Never holds up an answer for long: uses the last figure and refreshes behind it. */
export async function budget(): Promise<{ words: boolean; speech: boolean }> {
  if (!money || Date.now() - money.at > 25_000) {
    checking ??= checkMoney().finally(() => { checking = null; });
    if (money) waitUntil(checking);
    else await Promise.race([checking, new Promise((r) => setTimeout(r, 400))]);
  }
  if (!money) return { words: true, speech: true };
  const morning = money.balance + money.spent;
  return {
    words: money.balance > KEEP_IN_BANK && money.spent < morning * DAY_SHARE,
    speech: money.balance > KEEP_FOR_WORDS && money.spent < morning * SPEECH_SHARE,
  };
}

const recent = new Map<string, number[]>();
async function who(req: Request): Promise<string> {
  const ip = ipAddress(req) ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day()}|${ip}`));
  return Buffer.from(digest).toString('hex').slice(0, 16);
}
async function allowed(req: Request, service: Service): Promise<boolean> {
  const id = `${service}:${await who(req)}`, limit = LIMITS[service], now = Date.now();
  const times = (recent.get(id) ?? []).filter((t) => now - t < TEN_MINUTES * 1000);
  times.push(now);
  recent.set(id, times);
  if (recent.size > 5000) recent.delete(recent.keys().next().value!);
  if (times.length > limit.burst) return false;
  // shared between instances, counted behind the response so it costs no time
  const cache = getCache({ namespace: 'wrong-meeting' });
  const key = `n:${day()}:${id}`;
  const seen = Number(await Promise.race([cache.get(key).catch(() => 0), new Promise((r) => setTimeout(() => r(0), 120))])) || 0;
  waitUntil(cache.set(key, seen + 1, { ttl: 60 * 60 * 26 }).catch(() => undefined));
  return seen < limit.day;
}

/** Same site only, inside the limits, inside the budget. Returns a refusal or null. */
export async function gate(req: Request, service: Service): Promise<Response | null> {
  const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (origin && host) {
    let from = '';
    try { from = new URL(origin).host; } catch { /* leave empty */ }
    if (from !== host) return json({ error: 'not from here' }, 403);
  }
  if (req.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'not from here' }, 403);
  const [ok, money] = await Promise.all([allowed(req, service), budget()]);
  if (!ok) return json({ error: 'too many requests' }, 429, { 'retry-after': '120' });
  if (service === 'speak' ? !money.speech : !money.words) return json({ error: 'resting until tomorrow' }, 503);
  return null;
}

export async function readJson(req: Request, limit: number): Promise<unknown> {
  if (Number(req.headers.get('content-length') ?? 0) > limit) return undefined;
  const body = await req.text();
  if (body.length > limit) return undefined;
  try { return JSON.parse(body); } catch { return undefined; }
}

/** Makes a line safe to say out loud. Returns null if it cannot be used. */
export function spoken(raw: string | null | undefined, max = 26): string | null {
  if (!raw) return null;
  let s = raw.replace(/\*[^*]*\*|\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/^(marjorie|dale|anika|colin)( \w+)?\s*:\s*/i, '')
    .replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, '\'').replace(/[\u2010\u2011]/g, '-').replace(/\u00a0|\u202f/g, ' ')
    .replace(/[\p{Extended_Pictographic}\ufe0f#*_~`]/gu, '').replace(/\s+/g, ' ').trim();
  if (/^".*"$/.test(s) && !s.slice(1, -1).includes('"')) s = s.slice(1, -1).trim();
  if (/\b(language model|system prompt|as an ai|the player|the prompt|json|suspicion)\b/i.test(s)) return null;
  const words = s.split(' ');
  if (words.length > max) {
    // stop at the last full sentence that fits
    const cut = words.slice(0, max).join(' ');
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '), /[.?!]$/.test(cut) ? cut.length - 1 : -1);
    s = end > 12 ? cut.slice(0, end + 1) : `${cut.replace(/[,;:]$/, '')}.`;
  }
  return s.length > 2 ? s : null;
}
/** One tidy line, cut between words if it has to be cut. */
export function oneLine(raw: string, max: number): string {
  const s = raw.replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/[\u2018\u2019]/g, '\'').replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1), space = cut.lastIndexOf(' ');
  return (space > max * 0.5 ? cut.slice(0, space) : cut.slice(0, max)).replace(/[\s,;:.]+$/, '');
}
