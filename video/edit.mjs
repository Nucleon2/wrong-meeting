// Cut the captured takes to the narration.   node video/edit.mjs [--vo <dir|file>] [--draft] [--out video/out/wrong-meeting.mp4]
//   narration: video/script/vo/01.wav .. 12.wav (one per line of narration.txt), or one file passed with --vo
//              (split at its pauses). --draft uses a robot placeholder voice and missing-clip cards.
//   picture:   video/out/<clip>.mp4 + .wav + .json from capture.mjs; each line lists its shots below.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { exe, root } from './lib/browser.mjs';

// flat slips only: software rendering, so the cut never competes for the graphics card
const launch = () => chromium.launch({ executablePath: exe });

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const draft = process.argv.includes('--draft');
const OUT = path.join(root, 'video/out'), WORK = path.join(OUT, 'edit');
fs.mkdirSync(WORK, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 28 });
const length = (f) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();

// One row per narration line: [clip:mark, weight, options]. The line's time is shared by weight.
//   at: seconds after the mark   z: punch-in, a number or [from, to]   c: [x, y] centre of the punch-in (0..1)
//   cap: where the narration caption sits ('bottom' is free of UI unless the answer box is up)
const top = { cap: 'top' };
// An array is a narration line; { say } is a pause in the narration where a character is heard alone, from one mark to another.
// The picture is zoomed only on flat paper or a face with the whole head in frame: the interface is enlarged at capture instead.
//   end: mark at which the shot should finish (+ pad seconds), instead of 'at'
const CUT = [
  [['story:open', 2.4, { at: 0.05, ...top }], ['meeting:silence', 2, { z: [2.45, 2.6], c: [1, 0.42], ...top }], ['blank:blank', 3.2, top]],
  [['meeting:silence', 1.2, { at: 2, z: [2.45, 2.55], c: [0.44, 0.4], ...top }], ['title:badge', 1.4, {}]],
  [['title:badge', 1, { at: 3, z: [2.0, 2.15], c: [0.04, 0.8], ...top }], ['arrive:memo', 1, { z: [1.25, 1.35] }], ['meeting:question', 1, { at: 5, ...top }]],
  [['explore:walk', 1.6], ['explore:paper', 1.1, { z: [1.1, 1.18] }], ['explore:notebook', 1, { z: [1.45, 1.52], c: [1, 0.2] }]],
  [['story:open', 1, { at: 0.2, ...top }], ['story:typing', 2.6, { end: 'typed', pad: 0.25, ...top }]],
  { say: 'story:reply', to: 'replyEnd', min: 2.5, max: 5.5 },
  [['story:quote', 1.5, { at: 0.2, ...top }], ['contradict:noticed', 1, { at: 0.6, ...top }]],
  [['nerves:closing', 1, top], ['blank:ring', 1, { at: 0.3, ...top }]],
  [['moves:breathe', 1, { at: 1, ...top }], ['moves:sip', 1, top], ['moves:askback', 1, { at: 0.5, ...top }], ['moves:own', 1.35, { at: 0.2, ...top }]],
  { say: 'caught:drag', to: 'dragEnd', min: 2.0, max: 2.6 },
  [['caught:drag', 0.7, top], ['caught:report', 0.9, { z: [1.15, 1.2], c: [0.5, 0.45], ...top }], ['story:letter', 1.5, { at: 0.4, z: [1.25, 1.32], c: [0.55, 0.4], ...top }], ['story:up', 1.1, { at: 0.5, ...top }]],
  [['modes:daily', 1, { z: [1.7, 1.8], c: [0.05, 0.85] }], ['modes:topic', 1.2, { z: [1.75, 1.85], c: [0.1, 0.85] }], ['modes:question', 1, { at: 1.9, ...top }]],
  [['ending:admit', 1, { at: 1, ...top }], ['ending:admit', 1, { at: 15.2, ...top }]],
  { say: 'ending:admit', at: 18.8, dur: 4.2 }, // the last confession, heard whole, then a breath before the card
  [['card', 1, { cap: null }]],
];
const HOLD = { 6: 0.3 }; // extra seconds after a line, for text that has to be read
const MUSIC = [['meeting0', 1, 2], ['title', 3, 3], ['explore', 4, 4], ['meeting1', 5, 8], ['caught', 9, 9], ['title', 10, 10], ['ending', 11, 12]];
const LEAD = 0.25, GAP = 0.21, END = 4.2; // END: the closing card, last line included

const lines = fs.readFileSync(path.join(root, 'video/script/narration.txt'), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
const rows = CUT.filter(Array.isArray).length;
if (lines.length !== rows) throw new Error(`narration has ${lines.length} lines, the cut list ${rows}: update CUT in edit.mjs`);
const meta = {};
const clip = (n) => (meta[n] ??= fs.existsSync(path.join(OUT, n + '.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, n + '.json'))) : null);
const markOf = (n, label) => clip(n)?.marks.find((x) => x.label === label);

// ------------------------------------------------ narration
function narration() {
  const src = arg('--vo', path.join(root, 'video/script/vo'));
  if (fs.existsSync(src) && fs.statSync(src).isDirectory()) {
    const files = fs.readdirSync(src).filter((f) => /\.(wav|mp3|m4a|ogg|flac)$/i.test(f)).sort();
    if (files.length !== lines.length) throw new Error(`${src} has ${files.length} files, need ${lines.length}`);
    return files.map((f) => path.join(src, f));
  }
  if (fs.existsSync(src)) { // one long take: split at the 11 longest pauses
    const log = execFileSync('bash', ['-c', 'ffmpeg -i "$1" -af silencedetect=noise=-38dB:d=0.25 -f null - 2>&1', '-', src]).toString();
    const ends = [...log.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m) => ({ mid: +m[1] - m[2] / 2, d: +m[2] }));
    const total = length(src);
    const inner = ends.filter((s) => s.mid > 0.6 && s.mid < total - 0.6).sort((a, b) => b.d - a.d).slice(0, lines.length - 1).map((s) => s.mid).sort((a, b) => a - b);
    if (inner.length !== lines.length - 1) throw new Error('could not find enough pauses to split the narration; give one file per line');
    const at = [0, ...inner, total];
    console.log('narration split at', inner.map((x) => x.toFixed(1)).join(' '), '(check the captions against the voice)');
    return lines.map((_, i) => { const f = path.join(WORK, `vo${i}.wav`); ff('-ss', String(at[i]), '-to', String(at[i + 1]), '-i', src, f); return f; });
  }
  const test = path.join(OUT, 'voice-test/takes/_scoring/best_takes.json');
  if (fs.existsSync(test)) { // placeholder for timing until the final voice arrives
    console.log('PLACEHOLDER narration: the local test takes in video/out/voice-test');
    const best = JSON.parse(fs.readFileSync(test)).best.takes;
    return lines.map((_, i) => best['S' + String(i + 1).padStart(2, '0')].file);
  }
  if (!draft) throw new Error('no narration found (video/script/vo/ or --vo). Use --draft for a placeholder voice.');
  return lines.map((l, i) => { const f = path.join(WORK, `vo${i}.wav`), t = path.join(WORK, `l${i}.txt`); fs.writeFileSync(t, l); ff('-f', 'lavfi', '-i', `flite=textfile=${t}:voice=slt`, '-ar', '48000', f); return f; });
}
const vo = narration();
const timing = [], says = [], slots = []; // timing: per narration line; slots: per CUT row
let clock = 0, line = 0;
for (const row of CUT) {
  let slot;
  if (Array.isArray(row)) {
    const file = vo[line], d = length(file), lead = line === 0 ? LEAD : 0;
    slot = lead + (line === lines.length - 1 ? Math.max(END, d + 1) : d + GAP + (HOLD[line + 1] ?? 0));
    timing.push({ file, start: clock + lead, dur: d }); line++;
  } else {
    const [n, label] = row.say.split(':'), a = markOf(n, label), b = markOf(n, row.to);
    slot = row.dur ?? Math.min(row.max, Math.max(row.min, a && b ? b.t - a.t : row.min));
    says.push({ from: clock, to: clock + slot });
  }
  slots.push(slot); clock += slot;
}
const total = clock;
console.log(`narration ${timing.reduce((a, t) => a + t.dur, 0).toFixed(1)}s, film ${total.toFixed(1)}s`);
if (total < 66 || total > 78) console.warn(`WARNING: ${total.toFixed(1)}s is outside 66..78`);

// ------------------------------------------------ picture and game sound, segment by segment
const used = {}, segs = [], missing = [], shown = [];
const shots = CUT.map((r) => (Array.isArray(r) ? r : [[r.say, 1, { cap: null, say: true, at: r.at }]]));
const dry = [...new Set(shots.flat().map((c) => c[0].split(':')[0]))].filter((n) => clip(n)?.noai);
if (dry.length && !draft) throw new Error('these takes were recorded with NOAI=1, record them again for the final film: ' + dry.join(', '));

/** the closing card: the title screen dimmed, the name and the address large enough for a phone */
async function endCard(file) {
  const still = path.join(WORK, 'card-bg.jpg');
  ff('-ss', String((clip('title')?.marks[0]?.t ?? 0) + 2), '-i', path.join(OUT, 'title.mp4'), '-frames:v', '1', '-vf', 'scale=1920:1080,gblur=sigma=14', '-q:v', '2', still);
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const font = (d, f) => `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource', d, 'files', f)).toString('base64')}`;
  await page.setContent(`<style>@font-face{font-family:CP;src:url(${font('courier-prime', 'courier-prime-latin-700-normal.woff2')})}
    @font-face{font-family:LCD;src:url(${font('libre-caslon-display', 'libre-caslon-display-latin-400-normal.woff2')})}
    body{margin:0;width:1920px;height:1080px;display:flex;align-items:center;justify-content:center;background:#0c0f11 url(data:image/jpeg;base64,${fs.readFileSync(still).toString('base64')}) center/cover}
    div{background:#EFE6D2;color:#14181C;border-top:14px solid #B08D4C;border-radius:6px;padding:54px 90px 50px;text-align:center;box-shadow:0 0 0 100vmax rgba(8,10,12,.62),0 30px 80px rgba(0,0,0,.65)}
    h1{margin:0;font:400 160px/1 LCD;color:#17352B} p{margin:38px 0 0;font:700 66px CP,monospace;border-block:4px solid #17352B;padding:16px 0} small{display:block;margin-top:30px;font:700 36px CP,monospace;color:#6b5626}</style>
    <div><h1>Wrong Meeting</h1><p>wrong-meeting.vercel.app</p><small>Built in one night, with Codex and Claude</small></div>`);
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())).then(() => document.fonts.ready));
  await page.screenshot({ path: file });
  await browser.close();
}
const card = path.join(WORK, 'card.png');
await endCard(card);

let frameAt = 0, timeAt = 0, n = 0;
for (let i = 0; i < shots.length; i++) {
  const sum = shots[i].reduce((a, p) => a + p[1], 0);
  for (const [name, w, o = {}] of shots[i]) {
    const [clipName, label] = name.split(':');
    timeAt += (slots[i] * w) / sum;
    const frames = Math.round(timeAt * 60) - frameAt; frameAt += frames; // no drift against the voice
    shown.push({ start: (frameAt - frames) / 60, end: frameAt / 60, cap: o.cap === undefined ? 'bottom' : o.cap });
    const dur = frames / 60, v = path.join(WORK, `s${n}.mp4`), a = path.join(WORK, `s${n}.wav`);
    const info = clipName === 'card' ? null : clip(clipName), mark = info?.marks.find((x) => x.label === label);
    const [z0, z1] = Array.isArray(o.z) ? o.z : [o.z ?? 1, o.z ?? 1], [cx, cy] = o.c ?? [0.5, 0.5];
    // zoompan steps in whole source pixels, so give it a large source to keep a slow push smooth
    const zoom = (from, to, x = 0.5, y = 0.5) => `scale=3840:2160:flags=lanczos,zoompan=z='${from}+(${to - from})*on/${frames}':x='clip(${x}*iw-iw/zoom/2,0,iw-iw/zoom)':y='clip(${y}*ih-ih/zoom/2,0,ih-ih/zoom)':d=1:s=1920x1080:fps=60`;
    const punch = z0 === 1 && z1 === 1 ? 'scale=1920:1080:flags=lanczos' : zoom(z0, z1, cx, cy);
    const enc = ['-frames:v', String(frames), '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-r', '60', v];
    const silence = () => ff('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(dur), a);
    if (clipName === 'card') {
      ff('-loop', '1', '-framerate', '60', '-i', card, '-vf', `${zoom(1, 1.04)},format=yuv420p`, ...enc);
      silence();
    } else if (mark) {
      // a shot of the same mark with no offset of its own carries on where the last one stopped
      const key = name + '@' + (o.at ?? 0);
      const from = o.end ? Math.max(0, markOf(clipName, o.end).t + (o.pad ?? 0) - dur) : used[key] ?? mark.t + (o.at ?? 0); used[key] = from + dur;
      const src = path.join(OUT, clipName + '.mp4'), have = info.seconds - from;
      if (have < dur - 0.02) { missing.push(`line ${i + 1}: ${name} is ${(dur - have).toFixed(1)}s short`); if (!draft) continue; }
      ff('-ss', from.toFixed(3), '-i', src, '-vf', `fps=60,tpad=stop_mode=clone:stop_duration=30,${punch},format=yuv420p`, ...enc);
      const wav = path.join(OUT, clipName + '.wav');
      if (fs.existsSync(wav)) ff('-ss', from.toFixed(3), '-i', wav, '-af', `${o.say ? 'loudnorm=I=-16:TP=-3,' : ''}apad,atrim=0:${dur},afade=t=in:d=0.06,afade=t=out:st=${Math.max(0, dur - 0.08)}:d=0.08`, '-ar', '48000', '-ac', '2', a);
      else silence();
    } else {
      missing.push(`line ${i + 1}: no take for ${name}`);
      if (!draft) continue;
      ff('-f', 'lavfi', '-i', `color=c=0x17352B:s=1920x1080:r=60,drawtext=text='missing ${clipName} ${label}':fontcolor=0xEFE6D2:fontsize=48:x=(w-tw)/2:y=(h-th)/2`, ...enc);
      silence();
    }
    segs.push({ v, a }); n++;
  }
}
if (missing.length) { console.log(missing.join('\n')); if (!draft) throw new Error('takes are missing or short; fix them (or --draft to preview)'); }
const list = (k) => { const f = path.join(WORK, k + '.txt'); fs.writeFileSync(f, segs.map((s) => `file '${s[k]}'`).join('\n')); return f; };
const picture = path.join(WORK, 'picture.mp4'), game = path.join(WORK, 'game.wav');
ff('-f', 'concat', '-safe', '0', '-i', list('v'), '-c', 'copy', picture);
ff('-f', 'concat', '-safe', '0', '-i', list('a'), '-c', 'copy', game);

// ------------------------------------------------ captions: one typed line on a cream slip, placed shot by shot
async function captions() {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const font = (f) => `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource/courier-prime/files', f)).toString('base64')}`;
  const MAX = 52, out = [], made = {};
  const png = async (text, place) => {
    const k = place + text;
    if (made[k]) return made[k];
    const f = path.join(WORK, `c${Object.keys(made).length}.png`);
    await page.setContent(`<style>@font-face{font-family:CP;src:url(${font('courier-prime-latin-700-normal.woff2')})}
      body{margin:0;width:1920px;height:1080px;display:flex;align-items:flex-end;justify-content:center;background:transparent}
      div{font:700 36px/1.3 CP,monospace;white-space:nowrap;color:#14181C;background:#EFE6D2;margin-bottom:26px;padding:10px 30px 9px;border-top:5px solid #B08D4C;box-shadow:0 8px 22px rgba(0,0,0,.5);border-radius:3px}
      body.top{align-items:flex-start} body.top div{margin:24px 0 0}</style><body class="${place}"><div></div>`);
    await page.evaluate((s) => { document.querySelector('div').textContent = s; return Promise.all([...document.fonts].map((f) => f.load())); }, text);
    await page.screenshot({ path: f, omitBackground: true });
    return (made[k] = f);
  };
  for (let i = 0; i < lines.length; i++) {
    const t = timing[i];
    // break at sentence ends and commas, then pack into single lines
    const bits = lines[i].replace(/A\.I\./g, 'A\u2024I\u2024').match(/[^.!?:,]+[.!?:,]*/g).map((s) => s.trim())
      .flatMap((s) => (s.length <= MAX ? [s] : s.match(new RegExp(`.{1,${MAX}}(\\s|$)`, 'g')).map((x) => x.trim())));
    const chunks = [];
    for (const b of bits) { if (chunks.length && (chunks.at(-1) + ' ' + b).length <= MAX && !/[.!?]$/.test(chunks.at(-1))) chunks[chunks.length - 1] += ' ' + b; else chunks.push(b); }
    const chars = chunks.reduce((a, c) => a + c.length, 0);
    let at = t.start;
    for (const raw of chunks) {
      const text = raw.replace(/\u2024/g, '.'), d = (t.dur * raw.length) / chars;
      for (const s of shown) {
        const from = Math.max(at, s.start), to = Math.min(at + d, s.end);
        if (to - from > 0.04 && s.cap) out.push({ f: await png(text, s.cap), from, to: to - 0.01 });
      }
      at += d;
    }
  }
  await browser.close();
  return out;
}
const caps = await captions();

// ------------------------------------------------ mix
const inputs = [], graph = [];
let k = 0;
const add = (...a) => { inputs.push(...a); return k++; };
const gi = add('-i', game);
const voi = timing.map((t) => add('-i', t.file));
const lineStart = (i) => (i === 0 ? 0 : timing[i].start - GAP / 2);
const music = MUSIC.map(([cue, a, b]) => {
  const from = lineStart(a - 1), to = b === lines.length ? total : lineStart(b);
  return { i: add('-stream_loop', '-1', '-i', path.join(root, `public/audio/mus.${cue}.ogg`)), from, dur: to - from };
});
graph.push(...voi.map((i, j) => `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${Math.round(timing[j].start * 1000)}:all=1[v${j}]`));
graph.push(`${voi.map((_, j) => `[v${j}]`).join('')}amix=inputs=${voi.length}:normalize=0:duration=longest,apad,atrim=0:${total},loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,asplit=2[vox][key]`);
graph.push(...music.map((m, j) => `[${m.i}:a]atrim=0:${m.dur + 0.8},aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.8,afade=t=out:st=${Math.max(0, m.dur)}:d=0.8,adelay=${Math.round(m.from * 1000)}:all=1[m${j}]`));
graph.push(`${music.map((_, j) => `[m${j}]`).join('')}amix=inputs=${music.length}:normalize=0:duration=longest,volume='if(${says.map((x) => `between(t,${x.from},${x.to})`).join('+') || 0},0.05,0.45)':eval=frame[mus]`);
graph.push(`[${gi}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.9[sfx]`);
graph.push(`[sfx][mus]amix=inputs=2:normalize=0:duration=longest,apad,atrim=0:${total},afade=t=out:st=${total - 2}:d=2[bed]`);
graph.push(`[bed][key]sidechaincompress=threshold=0.025:ratio=6:attack=15:release=350[ducked]`);
graph.push(`[ducked][vox]amix=inputs=2:normalize=0:duration=longest,atrim=0:${total},afade=t=out:st=${total - 0.6}:d=0.6[mix]`);
const mix = path.join(WORK, 'mix.wav');
ff(...inputs, '-filter_complex', graph.join(';'), '-map', '[mix]', '-ar', '48000', mix);
// two pass loudness to -14 LUFS
const measure = execFileSync('bash', ['-c', 'ffmpeg -i "$1" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1', '-', mix]).toString();
const m = JSON.parse(measure.slice(measure.lastIndexOf('{'), measure.lastIndexOf('}') + 1));
const loud = `loudnorm=I=-14:TP=-2.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;

// ------------------------------------------------ final
const out = path.resolve(root, arg('--out', 'video/out/wrong-meeting.mp4'));
const vin = ['-i', picture, '-i', mix];
caps.forEach((c) => vin.push('-i', c.f));
let last = '0:v';
const vg = caps.map((c, j) => { const s = `[${last}][${j + 2}:v]overlay=enable='between(t,${c.from.toFixed(3)},${c.to.toFixed(3)})'[o${j}]`; last = `o${j}`; return s; });
vg.push(`[${last}]fade=t=out:st=${total - 0.6}:d=0.6,format=yuv420p[vout]`);
ff(...vin, '-filter_complex', vg.join(';'), '-map', '[vout]', '-map', '1:a', '-af', loud, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '5400k', '-bufsize', '10800k', '-pix_fmt', 'yuv420p', '-r', '60', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', String(total), out);
const check = execFileSync('bash', ['-c', 'ffmpeg -i "$1" -af ebur128=peak=true -f null - 2>&1 | tail -14', '-', out]).toString();
console.log(out, length(out).toFixed(1) + 's', (fs.statSync(out).size / 1e6).toFixed(1) + ' MB', /I:\s+(-?[\d.]+) LUFS/.exec(check)?.[1] + ' LUFS', 'peak', /Peak:\s+(-?[\d.]+)/.exec(check)?.[1], 'dBFS');
