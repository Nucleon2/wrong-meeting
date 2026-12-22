// Frame times, download size and time to first playable, on a production build.
//   node tests/perf.mjs            builds into tests/out/dist and measures
//   WM_URL=http://127.0.0.1:5188/ node tests/perf.mjs    measures a running server instead (no size numbers)
// Frame times are taken with vsync and the frame limiter off, so they show the real cost of a frame
// (not a flat 16.7 ms). Each frame reads one pixel back, so the GPU's share is included. The GPU is shared: utilisation before each run is printed next to the numbers.
// Software rendering (--use-angle=swiftshader) is deliberately not tested.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { launch, root } from '../video/lib/browser.mjs';

const OUT = path.join(root, 'tests/out'), DIST = path.join(OUT, 'dist');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm' };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

let url = process.env.WM_URL, server = null, sizes = null;
if (!url) {
  fs.mkdirSync(OUT, { recursive: true });
  execFileSync('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, stdio: 'inherit' });
  server = http.createServer((q, r) => {
    let f = path.join(DIST, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(DIST) ) f = DIST;
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    const ext = path.extname(f), text = ['.html', '.js', '.css', '.json', '.glb', '.wasm'].includes(ext);
    let body = fs.readFileSync(f);
    const head = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': 'no-store' };
    if (text) { body = zlib.gzipSync(body); head['content-encoding'] = 'gzip'; }
    head['content-length'] = body.length;
    r.writeHead(200, head); r.end(body);
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.on('listening', r));
  url = `http://127.0.0.1:${server.address().port}/`;
  const files = walk(DIST);
  const by = {};
  for (const f of files) { const k = path.relative(DIST, f).split(path.sep)[0]; by[k] = (by[k] ?? 0) + fs.statSync(f).size; }
  sizes = { total: files.reduce((a, f) => a + fs.statSync(f).size, 0), by };
}

const gpu = () => { try { return execFileSync('nvidia-smi', ['--query-gpu=utilization.gpu,memory.used', '--format=csv,noheader']).toString().trim(); } catch { return 'unknown'; } };
const UNCAPPED = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];

async function session(quality, { mbit, args = UNCAPPED } = {}) {
  const browser = await launch(args);
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((q) => localStorage.setItem('wrong-meeting.settings', JSON.stringify({ volume: 0.8, music: 0.6, voices: true, captions: true, reducedMotion: false, quality: q, mic: false })), quality);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  let bytes = 0;
  cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
  if (mbit) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 1e6 });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'commit' });
  await page.locator('.wm-title').waitFor({ timeout: 120000 });
  return { browser, page, errors, playable: Date.now() - t0, bytes: () => bytes };
}

async function frames(page, seconds) {
  return page.evaluate((secs) => new Promise((res) => {
    const dts = []; let last = 0, start = 0;
    const gl = window.__wm.engine.renderer.getContext(), px = new Uint8Array(4);
    const tick = () => {
      // read one pixel back so the interval includes the GPU finishing, not just the CPU submitting
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t = performance.now();
      if (!start) start = t; else dts.push(t - last);
      last = t;
      if (t - start < secs * 1000) return requestAnimationFrame(tick);
      const sorted = [...dts].sort((a, b) => b - a), worst = sorted.slice(0, Math.max(1, Math.ceil(dts.length / 100)));
      const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
      res({ avg, low1: worst.reduce((a, b) => a + b, 0) / worst.length, max: sorted[0], frames: dts.length });
    };
    requestAnimationFrame(tick);
  }), seconds);
}
const scene = (page) => page.evaluate(() => new Promise((res) => {
  const r = window.__wm?.engine.renderer; if (!r) return res(null);
  const auto = r.info.autoReset; r.info.autoReset = false;
  requestAnimationFrame(() => { r.info.reset(); requestAnimationFrame(() => { const i = { calls: r.info.render.calls, triangles: r.info.render.triangles, textures: r.info.memory.textures, geometries: r.info.memory.geometries, pixelRatio: r.getPixelRatio() }; r.info.autoReset = auto; res(i); }); });
}));
async function waitState(page, expr, seconds = 60) {
  const t0 = Date.now();
  while (Date.now() - t0 < seconds * 1000) {
    if (await page.evaluate(expr)) return;
    if (await page.locator('.wm-premise').count()) await page.keyboard.press('Enter');
    else if (await page.evaluate(() => !!document.querySelector('.wm-caption') && !document.querySelector('.wm-answer') && !document.querySelector('.wm-modal'))) await page.keyboard.press('Enter');
    await sleep(300);
  }
  throw new Error('timed out: ' + expr);
}

const rows = [], extra = { sizes, url: process.env.WM_URL ? url : 'production build, local gzip server', runs: {} };
for (const quality of ['high', 'medium', 'low']) {
  const info = { gpuBefore: gpu() };
  const s = await session(quality);
  try {
    info.playableMs = s.playable; info.bytesToTitle = s.bytes();
    await sleep(3000);
    rows.push({ quality, view: 'title', ...(await frames(s.page, 6)), ...(await scene(s.page)) });
    await s.page.keyboard.press('1');
    await waitState(s.page, () => window.__wm.game.state === 'explore' && !document.querySelector('.wm-modal'));
    await sleep(1500);
    await s.page.mouse.move(960, 540); await s.page.mouse.down();
    let moving = true;
    const walker = (async () => { // walk and keep turning so the whole office passes the camera
      for (let i = 0; moving; i++) {
        const k = ['KeyW', 'KeyD', 'KeyS', 'KeyA'][i % 4];
        await s.page.keyboard.down(k);
        for (let j = 0; j < 12 && moving; j++) { await s.page.mouse.move(960 + 500 * Math.sin((i * 12 + j) / 9), 540); await sleep(100); }
        await s.page.keyboard.up(k);
      }
    })();
    rows.push({ quality, view: 'walking', ...(await frames(s.page, 8)), ...(await scene(s.page)) });
    moving = false; await walker; await s.page.mouse.up();
    await s.page.evaluate(() => window.__wm.hooks.sit?.());
    await waitState(s.page, () => !!document.querySelector('.wm-answer:not(.busy)'), 90);
    await sleep(1500);
    rows.push({ quality, view: 'meeting', ...(await frames(s.page, 8)), ...(await scene(s.page)) });
    info.bytesAfterMeeting = s.bytes();
  } catch (e) { info.error = e.message.split('\n')[0]; }
  info.errors = s.errors.slice(0, 5);
  extra.runs[quality] = info;
  await s.browser.close();
}
try {
  const s = await session('high', { mbit: 20, args: [] });
  extra.playableAt20Mbit = s.playable;
  await s.browser.close();
} catch (e) { extra.playableAt20Mbit = 'failed: ' + e.message.split('\n')[0]; }
server?.close();

const mb = (n) => (n / 1e6).toFixed(2) + ' MB';
console.log('quality  view     avg ms  (fps)  worst 1% ms  max ms  draw calls  triangles');
for (const r of rows) console.log(`${r.quality.padEnd(8)} ${r.view.padEnd(8)} ${r.avg.toFixed(2).padStart(6)}  ${(1000 / r.avg).toFixed(0).padStart(5)}  ${r.low1.toFixed(2).padStart(11)}  ${r.max.toFixed(1).padStart(6)}  ${String(r.calls > 1 ? r.calls : '?').padStart(10)}  ${String(r.calls > 1 ? r.triangles : '?').padStart(9)}`);
for (const [q, i] of Object.entries(extra.runs)) console.log(`${q}: GPU before [${i.gpuBefore}], title in ${i.playableMs} ms, ${mb(i.bytesToTitle ?? 0)} to title, ${mb(i.bytesAfterMeeting ?? 0)} after first question${i.error ? ', ERROR ' + i.error : ''}${i.errors?.length ? ', page errors: ' + i.errors.join(' / ') : ''}`);
if (sizes) console.log(`build on disk: ${mb(sizes.total)} (${Object.entries(sizes.by).map(([k, v]) => k + ' ' + mb(v)).join(', ')}); budget 25 MB`);
console.log(`time to title at 20 Mbit/s, 40 ms: ${extra.playableAt20Mbit} ms. SwiftShader/software rendering: skipped by design.`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'perf.json'), JSON.stringify({ at: new Date().toISOString(), rows, ...extra }, null, 1));
