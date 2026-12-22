// Real-GPU screenshots. CLI: node tools/shot.mjs <url> <out.png> [w] [h] [waitMs] [js to run first]
// Server: node tools/shot.mjs --serve 5199  then  curl 'localhost:5199/?url=http://127.0.0.1:5181/dev/engine.html&out=shots/a.png&w=1600&h=900&wait=3000'
import { chromium } from 'playwright';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
const root = path.resolve(import.meta.dirname, '..');
const args = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'];
// Use a Chromium already on this machine; full build so the real GPU works headless.
import os from 'node:os';
const exe = process.env.CHROMIUM ?? path.join(os.homedir(), '.cache/ms-playwright/chromium-1248/' + (fs.existsSync(path.join(os.homedir(), '.cache/ms-playwright/chromium-1248/chrome-linux64')) ? 'chrome-linux64' : 'chrome-linux') + '/chrome');
let browser;
export async function shot({ url, out, w = 1600, h = 900, wait = 2500, js }) {
  const u = new URL(url);
  if (!['127.0.0.1', 'localhost', 'wrong-meeting.vercel.app'].includes(u.hostname)) throw new Error('local pages only');
  const file = path.resolve(root, out);
  if (!file.startsWith(root + path.sep) || !file.endsWith('.png')) throw new Error('out must be a .png inside the repo');
  if (browser && !browser.isConnected()) browser = undefined;
  browser ??= await chromium.launch({ executablePath: exe, headless: true, args: [...args, '--headless=new'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  const log = [];
  page.on('console', (m) => log.push(`${m.type()}: ${m.text()}`.slice(0, 400)));
  page.on('pageerror', (e) => log.push('PAGE ERROR: ' + e.message.slice(0, 600)));
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    if (js) { await page.waitForTimeout(1200); log.push('js -> ' + JSON.stringify(await page.evaluate(js))?.slice(0, 600)); }
    await page.waitForTimeout(+wait);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, timeout: 60000 });
  } finally { await page.close(); }
  return log;
}
if (process.argv[2] === '--serve') {
  http.createServer(async (q, r) => {
    const p = Object.fromEntries(new URL(q.url, 'http://x').searchParams);
    try { const log = await shot(p); r.end('ok ' + p.out + '\n' + log.join('\n') + '\n'); } catch (e) { r.statusCode = 500; r.end('failed: ' + e.message + '\n'); }
  }).listen(+process.argv[3] || 5199, '127.0.0.1');
} else if (process.argv[2]) {
  const [, , url, out, w, h, wait, js] = process.argv;
  console.log((await shot({ url, out, w, h, wait, js })).join('\n')); await browser?.close();
}
