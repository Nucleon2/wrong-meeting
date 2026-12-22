// After every deploy:   node tests/smoke.mjs [url]      (default https://wrong-meeting.vercel.app)
// Loads, title, meeting, one typed answer judged by the live AI, no console errors. Exit 0 = good, 1 = broken.
// One judge call per run (no voices are asked for). Under 60 s.
import { launch } from '../video/lib/browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

const url = new URL(process.argv[2] ?? 'https://wrong-meeting.vercel.app').href;
const out = path.join(import.meta.dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(), errors = [];
let step = 'start', browser, page;
const done = async (ok, why) => {
  if (!ok) await page?.screenshot({ path: path.join(out, 'smoke-failed.png') }).catch(() => {});
  await Promise.race([browser?.close(), new Promise((r) => setTimeout(r, 3000))]);
  console.log(`${ok ? 'SMOKE PASS' : 'SMOKE FAIL at "' + step + '": ' + why} (${((Date.now() - t0) / 1000).toFixed(1)}s) ${url}`);
  errors.forEach((e) => console.log('  ' + e));
  process.exit(ok ? 0 : 1);
};
setTimeout(() => void done(false, 'took over 58 s'), 58000);
const log = (m) => console.log(`  ok  ${m}  +${((Date.now() - t0) / 1000).toFixed(1)}s`);
try {
  browser = await launch(['--autoplay-policy=no-user-gesture-required']);
  page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.on('pageerror', (e) => errors.push('page error: ' + e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 250)} ${m.location()?.url ?? ''}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url().slice(0, 200)}`); });
  await page.addInitScript(() => localStorage.setItem('wrong-meeting.settings', JSON.stringify({ volume: 0.8, music: 0.6, voices: false, captions: true, reducedMotion: false, quality: 'auto', mic: false })));

  step = 'title';
  await page.goto(url, { waitUntil: 'commit', timeout: 20000 });
  await page.locator('.wm-title').waitFor({ timeout: 30000 });
  const foot = await page.locator('.wm-titlefoot').innerText();
  log('title');
  step = 'api says the AI is on';
  const status = await page.evaluate(() => fetch('/api/meeting').then((r) => r.json()));
  if (!status.ai) throw new Error(`GET /api/meeting = ${JSON.stringify(status)}`);
  if (/offline/i.test(foot)) throw new Error('title says offline although the API says ai: true');
  log(`api ${JSON.stringify(status)}`);

  step = 'meeting';
  await page.goto(url + '?mode=climb&noexplore&seed=7', { waitUntil: 'commit' });
  const box = page.locator('.wm-answer:not(.busy) textarea');
  for (let i = 0; i < 100 && !await box.count(); i++) {
    if (await page.locator('.wm-premise').count()) await page.keyboard.press('Enter');
    else if (await page.evaluate(() => window.__wm?.game.state === 'meeting')) await page.keyboard.press('Enter'); // hurry the dialogue
    await page.waitForTimeout(300);
  }
  await box.waitFor({ timeout: 2000 });
  log('meeting reached, first question asked');

  step = 'answer judged by the AI';
  await box.pressSequentially('I would start with the customers: ask ten of them this week what is broken, then fix the worst one.', { delay: 3 });
  const reply = page.waitForResponse((r) => r.url().endsWith('/api/meeting') && r.request().method() === 'POST', { timeout: 8000 });
  const sent = Date.now();
  await page.keyboard.press('Enter');
  const res = await reply;
  const ms = Date.now() - sent;
  if (!res.ok()) throw new Error(`POST /api/meeting ${res.status()} ${(await res.text()).slice(0, 120)}`);
  const v = (await res.json()).verdict;
  if (v?.source !== 'ai' || !v.reactions?.[0]?.line) throw new Error('reply is not an AI verdict: ' + JSON.stringify(v).slice(0, 200));
  await page.waitForFunction(() => window.__wm.game.run?.graded.length === 1, null, { timeout: 8000 });
  log(`judged in ${ms} ms (${v.grade}): "${v.reactions[0].line}"`);

  step = 'console errors';
  if (errors.length) throw new Error(`${errors.length} errors`);
  await done(true);
} catch (e) { await done(false, e.message.split('\n')[0]); }
