// Records a real running page frame by frame on a virtual clock: no dropped frames, HTML interface included,
// and the page's own Web Audio mix rendered sample-locked to the pictures.
//   node video/capture.mjs <scene.mjs> [...]      a scene exports { name, url?, audioSeconds?, run(d) }
//   out: video/out/<name>.mp4 (silent), <name>.wav (game sound), <name>.json (marks + sound log)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, BASE, root } from './lib/browser.mjs';

const OUT = path.join(root, 'video/out');
const CSS = '.wm-lower{width:70%!important}.wm-answer{zoom:1.4}.wm-q>span{font-size:1.12em}.wm-move small{display:none}.wm-move{justify-content:center}.wm-nerves{zoom:1.3;bottom:10.5em}.wm-caption{zoom:1.3}.wm-say-line{zoom:1.3}.wm-gradecard{zoom:1.3}.wm-peek{zoom:1.3}';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function record(scene, { fps = 60, width = 1920, height = 1080, quality = 'high' } = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  const name = scene.name;
  const browser = await launch(['--autoplay-policy=no-user-gesture-required']);
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scene.scale ?? +(process.env.SCALE ?? 1.5) });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message));
  page.on('console', (m) => { if (process.env.NOAI && /ERR_FAILED/.test(m.text())) return; if (m.type() === 'error' || /audio/i.test(m.text())) errors.push(m.text()); });
  const inflight = new Set();
  const api = {}; // POSTs per endpoint: the AI credit this take cost
  page.on('request', (r) => { const m = /\/api\/(\w+)/.exec(r.url()); if (m && r.method() === 'POST') api[m[1]] = (api[m[1]] ?? 0) + 1; });
  page.on('response', (r) => { if (/\/api\//.test(r.url()) && r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) inflight.add(r); });
  page.on('requestfinished', (r) => inflight.delete(r));
  page.on('requestfailed', (r) => inflight.delete(r));

  await page.addInitScript(([secs, settings, save]) => {
    window.__capAudioSeconds = secs;
    if (!sessionStorage.getItem('cap.init')) {
      sessionStorage.setItem('cap.init', '1');
      localStorage.setItem('wrong-meeting.settings', JSON.stringify(settings));
      if (save) localStorage.setItem('wrong-meeting.v1', JSON.stringify(save));
    }
  }, [scene.audioSeconds ?? 240, { volume: 0.8, music: 0.6, voices: true, captions: true, reducedMotion: false, quality, mic: false, ...scene.settings }, scene.save ?? null]);
  await page.addInitScript({ path: path.join(root, 'video/lib/clock.js') });
  // Capture only: the game's own text made bigger, so it reads on a small screen without cropping anybody's head.
  await page.addInitScript((css) => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css }))), scene.css ?? CSS);

  // NOAI=1: refuse AI posts so a dry run costs no credit (the local judge answers). Never for final footage.
  if (process.env.NOAI) { await page.route('**/api/{meeting,speak,listen,deck}', (r) => (r.request().method() === 'POST' ? r.abort() : r.fallback())); }
  const cdp = await context.newCDPSession(page);
  const dt = 1000 / fps;
  let ff = null, frames = 0, recording = false, from = null, to = null, stalls = 0;
  const log = { name, fps, url: BASE, noai: !!process.env.NOAI, marks: [], sounds: [], errors };

  async function settle() {
    const t0 = Date.now();
    while (inflight.size) {
      if (Date.now() - t0 > 45000) { errors.push('request stuck: ' + [...inflight].map((r) => r.url()).join(' ')); inflight.clear(); break; }
      stalls++; await sleep(15);
    }
  }
  async function frame() {
    await settle();
    await page.evaluate((ms) => window.__clock.step(ms), dt);
    if (!recording) return;
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    frames++; to += dt;
  }

  const d = {
    page, log,
    /** virtual seconds of video (or of skipped time when not recording) */
    async wait(seconds) { for (let i = 0, n = Math.round(seconds * fps); i < n; i++) await frame(); },
    /** Advance without recording, in coarse steps, until the expression is true. */
    async skipUntil(expr, maxSeconds = 90, step = 1 / 20) {
      // close the kept span first: skipped time must not stay in the sound under later pictures
      const was = recording; if (was) await d.cut();
      for (let t = 0; t < maxSeconds; t += step) {
        await settle();
        await page.evaluate((ms) => window.__clock.step(ms), step * 1000);
        if (await page.evaluate(expr)) { if (was) await d.rec(); return; }
      }
      throw new Error(`skipUntil timed out: ${expr}`);
    },
    /** Record until the expression is true. */
    async until(expr, maxSeconds = 60) {
      for (let i = 0; i < maxSeconds * fps; i++) { if (i % 6 === 0 && await page.evaluate(expr)) return; await frame(); }
      throw new Error(`until timed out: ${expr}`);
    },
    /** start the take. Call once; cut() pauses it and rec() resumes (sound follows the kept span). */
    rec() {
      if (recording) return Promise.resolve();
      if (!ff) {
        ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
          '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', path.join(OUT, name + '.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
      }
      recording = true;
      return page.evaluate(() => window.__clock.time).then((t) => { if (from === null) from = to = t; log.spans ??= []; log.spans.push({ at: t, frame: frames }); });
    },
    async cut() { recording = false; const s = log.spans.at(-1); s.end = await page.evaluate(() => window.__clock.time); s.endFrame = frames; },
    mark(label) { log.marks.push({ label, t: frames / fps }); },
    async press(key, hold = 0.08) { await page.keyboard.down(key); await d.wait(hold); await page.keyboard.up(key); },
    async hold(key, seconds) { await page.keyboard.down(key); await d.wait(seconds); await page.keyboard.up(key); },
    async type(text, cps = 18) { for (const ch of text) { await page.keyboard.type(ch); await d.wait(1 / cps); } },
    async click(selector) { await page.locator(selector).first().click({ timeout: 8000 }); await d.wait(0.05); },
    eval: (fn, arg) => page.evaluate(fn, arg),
    /** note every sound the game asks for, with virtual time */
    async tapSounds() {
      await page.evaluate(() => {
        const a = window.__wm?.audio;
        if (!a || a.__tapped) return;
        void a.unlock(); // direct links reach the game before any click or key does
        a.__tapped = true; window.__soundLog = [];
        for (const k of ['play', 'music', 'speak', 'setZone', 'setWeather']) {
          const f = a[k].bind(a);
          a[k] = (...args) => { window.__soundLog.push({ t: window.__clock.time, k, args: k === 'speak' ? [args[0], args[1]?.text] : args }); return f(...args); };
        }
      });
    },
  };

  let failure = null;
  try {
    await page.goto(new URL(scene.url ?? '', BASE).href, { waitUntil: 'commit', timeout: 30000 });
    await scene.run(d);
  } catch (e) {
    failure = e;
    await page.screenshot({ path: path.join(OUT, name + '-failed.png') }).catch(() => {});
  }
  recording = false;
  if (ff) {
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
    if (log.spans?.length && !log.spans.at(-1).end) { log.spans.at(-1).end = await page.evaluate(() => window.__clock.time); log.spans.at(-1).endFrame = frames; }
    // sound for exactly the kept spans, joined in order
    const parts = [];
    const end = await page.evaluate(() => window.__clock.time);
    const bytes = await page.evaluate(([a, b]) => window.__clock.renderAudio(a, b), [from, end]);
    if (bytes) {
      for (let at = 0; at < bytes; at += 3 << 20) parts.push(Buffer.from(await page.evaluate(([x, s]) => window.__clock.audioChunk(x, s), [at, 3 << 20]), 'base64'));
      const all = Buffer.concat(parts);
      const slice = (ms) => Math.round((ms - from) * 48) * 4;
      const pcm = Buffer.concat(log.spans.map((s) => { const n = Math.round(((s.endFrame - s.frame) / fps) * 48000) * 4; const b = Buffer.alloc(n); all.copy(b, 0, slice(s.at), slice(s.at) + n); return b; }));
      fs.writeFileSync(path.join(OUT, name + '.wav'), Buffer.concat([wavHeader(pcm.length), pcm]));
    }
    log.sounds = await page.evaluate(() => window.__soundLog ?? []);
  }
  log.api = api; log.frames = frames; log.seconds = frames / fps; log.stalls = stalls;
  fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(log, null, 1));
  await browser.close();
  if (failure) throw failure;
  return log;
}

function wavHeader(n) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40);
  return h;
}

if (process.argv[1] === import.meta.filename) {
  for (const file of process.argv.slice(2)) {
    const scene = (await import(pathToFileURL(path.resolve(file)).href)).default;
    for (const s of [scene].flat()) {
      const t0 = Date.now();
      try { const l = await record(s); console.log(`${s.name}: ${l.frames} frames (${l.seconds.toFixed(1)}s) in ${((Date.now() - t0) / 1000).toFixed(0)}s, ${l.errors.length} errors`); l.errors.slice(0, 8).forEach((e) => console.log('  ' + e.slice(0, 200))); }
      catch (e) { console.log(`${s.name}: FAILED ${e.message}`); process.exitCode = 1; }
    }
  }
}
