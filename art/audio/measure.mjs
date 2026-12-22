// Drives dev/audio.html in headless Chromium and prints the measured output of each scenario.
// node art/audio/measure.mjs  (dev server on 5187)
import { chromium } from 'playwright';
import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path';
const base = path.join(os.homedir(), '.cache/ms-playwright/chromium-1248');
const exe = path.join(base, fs.existsSync(path.join(base, 'chrome-linux64')) ? 'chrome-linux64' : 'chrome-linux', 'chrome');
const browser = await chromium.launch({ executablePath: exe, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text()));
page.on('response', (r) => r.status() >= 400 && console.log('HTTP', r.status(), r.url()));
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto('http://127.0.0.1:5187/dev/audio.html');
await page.click('#unlock');
await page.waitForTimeout(2000);
if (process.argv[2] === 'checks') {
  console.log(JSON.stringify(await page.evaluate(() => window.checks()), null, 1));
  fs.mkdirSync('art/audio/out', { recursive: true });
  fs.writeFileSync('art/audio/out/murmur.json', JSON.stringify(await page.evaluate(() => window.murmurWav())));
  await browser.close(); process.exit(0);
}
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['room', 'title', 'explore', 'meeting', 'panic', 'caught', 'promoted', 'ending', 'voices', 'sfx', 'pile'])
  console.log(JSON.stringify(await page.evaluate((n) => window.scenario(n), name)));
fs.mkdirSync('shots/audio', { recursive: true });
await page.screenshot({ path: 'shots/audio/desk.png' });
await browser.close();
