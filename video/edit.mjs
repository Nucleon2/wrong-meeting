// Cut the captured takes to the narration.   node video/edit.mjs [--vo <dir|file>] [--draft] [--out video/out/wrong-meeting.mp4]
//   narration: video/script/vo/01.wav .. 12.wav (one per line of narration.txt), or one file passed with --vo
//              (split at its pauses). --draft uses a robot placeholder voice and missing-clip cards.
//   picture:   video/out/<clip>.mp4 + .wav + .json from capture.mjs; each line lists its segments below.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, root } from './lib/browser.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const draft = process.argv.includes('--draft');
const OUT = path.join(root, 'video/out'), WORK = path.join(OUT, 'edit');
fs.mkdirSync(WORK, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 28 });
const length = (f) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();

// line -> segments "clip:mark" (+ optional seconds offset). Time in a line is shared equally unless weighted with *n.
const CUT = [
  ['meeting:question'], ['meeting:silence'], ['title:badge', 'arrive:lift*1.5'],
  ['explore:walk', 'explore:paper', 'explore:notebook'], ['meeting:typing*1.3', 'meeting:reaction'],
  ['contradict:claim', 'contradict:noticed*1.3'], ['nerves:closing'],
  ['moves:breathe*2', 'moves:sip', 'moves:askback', 'moves:own*1.4'],
  ['caught:drag*0.7', 'caught:report*0.7', 'promoted:letter*2'], ['modes:daily', 'modes:topic', 'modes:question'],
  ['ending:admit'], ['title:badge'],
];
const MUSIC = [['meeting0', 1, 2], ['title', 3, 3], ['explore', 4, 4], ['meeting1', 5, 8], ['caught', 9, 9], ['title', 10, 10], ['ending', 11, 12]];
const LEAD = 0.6, GAP = 0.35, TAIL = 2.0;

const lines = fs.readFileSync(path.join(root, 'video/script/narration.txt'), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
if (lines.length !== CUT.length) throw new Error(`narration has ${lines.length} lines, the cut list ${CUT.length}: update CUT in edit.mjs`);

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
let clock = LEAD;
const timing = vo.map((f) => { const d = length(f), t = { file: f, start: clock, dur: d, slot: d + GAP }; clock += t.slot; return t; });
timing[0].slot += LEAD; timing.at(-1).slot += TAIL;
const total = timing.reduce((a, t) => a + t.slot, 0);
console.log(`narration ${timing.reduce((a, t) => a + t.dur, 0).toFixed(1)}s, film ${total.toFixed(1)}s`);
if (total < 60 || total > 90) console.warn(`WARNING: ${total.toFixed(1)}s is outside 60..90`);

// ------------------------------------------------ picture and game sound, segment by segment
const meta = {};
const clip = (n) => (meta[n] ??= fs.existsSync(path.join(OUT, n + '.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, n + '.json'))) : null);
const used = {}, segs = [], missing = [], shown = [];
const dry = [...new Set(CUT.flat().map((c) => c.split(':')[0]))].filter((n) => clip(n)?.noai);
if (dry.length && !draft) throw new Error('these takes were recorded with NOAI=1, record them again for the final film: ' + dry.join(', '));
let frameAt = 0, timeAt = 0, n = 0;
for (let i = 0; i < CUT.length; i++) {
  const parts = CUT[i].map((s) => { const m = /^([\w-]+):([\w-]+)(?:\*([\d.]+))?$/.exec(s); return { clip: m[1], mark: m[2], w: +(m[3] ?? 1) }; });
  const sum = parts.reduce((a, p) => a + p.w, 0);
  for (const p of parts) {
    const want = (timing[i].slot * p.w) / sum;
    timeAt += want;
    const frames = Math.round(timeAt * 60) - frameAt; frameAt += frames; // no drift against the voice
    shown.push({ key: p.clip + ':' + p.mark, end: frameAt / 60 });
    const dur = frames / 60, v = path.join(WORK, `s${n}.mp4`), a = path.join(WORK, `s${n}.wav`);
    const info = clip(p.clip), mark = info?.marks.find((x) => x.label === p.mark);
    if (mark) {
      const key = p.clip + ':' + p.mark;
      const from = used[key] ?? mark.t; used[key] = from + dur; // a mark used twice carries on where it left off
      const src = path.join(OUT, p.clip + '.mp4'), have = info.seconds - from;
      if (have < dur - 0.02) { missing.push(`line ${i + 1}: ${key} is ${(dur - have).toFixed(1)}s short`); if (!draft) continue; }
      ff('-ss', from.toFixed(3), '-i', src, '-vf', 'scale=1920:1080,fps=60,tpad=stop_mode=clone:stop_duration=30,format=yuv420p', '-frames:v', String(frames), '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', v);
      const wav = path.join(OUT, p.clip + '.wav');
      if (fs.existsSync(wav)) ff('-ss', from.toFixed(3), '-i', wav, '-af', `apad,atrim=0:${dur},afade=t=in:d=0.06,afade=t=out:st=${Math.max(0, dur - 0.08)}:d=0.08`, '-ar', '48000', '-ac', '2', a);
      else ff('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(dur), a);
    } else {
      missing.push(`line ${i + 1}: no take for ${p.clip}:${p.mark}`);
      if (!draft) continue;
      ff('-f', 'lavfi', '-i', `color=c=0x17352B:s=1920x1080:r=60,drawtext=text='missing ${p.clip} ${p.mark}':fontcolor=0xEFE6D2:fontsize=48:x=(w-tw)/2:y=(h-th)/2`, '-frames:v', String(frames), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', v);
      ff('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(dur), a);
    }
    segs.push({ v, a }); n++;
  }
}
if (missing.length) { console.log(missing.join('\n')); if (!draft) throw new Error('takes are missing or short; fix them (or --draft to preview)'); }
const list = (k) => { const f = path.join(WORK, k + '.txt'); fs.writeFileSync(f, segs.map((s) => `file '${s[k]}'`).join('\n')); return f; };
const picture = path.join(WORK, 'picture.mp4'), game = path.join(WORK, 'game.wav');
ff('-f', 'concat', '-safe', '0', '-i', list('v'), '-c', 'copy', picture);
ff('-f', 'concat', '-safe', '0', '-i', list('a'), '-c', 'copy', game);

// ------------------------------------------------ captions: a typed cream slip with a brass rule, like the game's paper
async function captions() {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const font = (f) => `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource/courier-prime/files', f)).toString('base64')}`;
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const t = timing[i];
    // at most about two short rows on screen: split long lines at sentence ends, then commas
    const bits = lines[i].replace(/A\.I\./g, 'A\u2024I\u2024').match(/[^.!?:]+[.!?:]+|[^.!?:]+$/g).flatMap((s) => (s.length > 84 ? s.match(/[^,]+,?/g) : [s])).map((s) => s.trim());
    const chunks = [];
    for (const b of bits) { if (chunks.length && (chunks.at(-1) + ' ' + b).length <= 84) chunks[chunks.length - 1] += ' ' + b; else chunks.push(b); }
    chunks.forEach((c, j) => (chunks[j] = c.replace(/\u2024/g, '.')));
    const chars = chunks.reduce((a, c) => a + c.length, 0);
    let at = t.start;
    for (const text of chunks) {
      const d = (t.dur * text.length) / chars, f = path.join(WORK, `c${out.length}.png`);
      // over the title and the lift the bottom is free; a paper close-up leaves only a thin strip at the very top
      const on = shown.find((s) => at + d / 2 < s.end)?.key ?? '';
      const place = /^(title|arrive):|^modes:(daily|topic)/.test(on) ? 'bottom' : on === 'explore:paper' ? 'edge' : 'top';
      await page.setContent(`<style>@font-face{font-family:CP;src:url(${font('courier-prime-latin-700-normal.woff2')})}
        body{margin:0;width:1920px;height:1080px;display:flex;align-items:flex-start;justify-content:center;background:transparent}
        div{font:700 36px/1.34 CP,monospace;color:#14181C;background:#EFE6D2;max-width:1240px;margin-top:92px;padding:16px 34px 14px;text-align:center;
        border-top:6px solid #B08D4C;box-shadow:0 10px 26px rgba(0,0,0,.45);border-radius:3px;transform:rotate(-.25deg)}
        body.bottom{align-items:flex-end} body.bottom div{margin:0 0 34px} body.edge div{margin-top:4px}</style><body class="${place}"><div></div>`);
      await page.evaluate((s) => { document.querySelector('div').textContent = s; return document.fonts.ready; }, text);
      await page.screenshot({ path: f, omitBackground: true });
      out.push({ f, from: at, to: at + d - 0.02 }); at += d;
    }
  }
  await browser.close();
  return out;
}
// The game's own captions and answer slip live at the bottom, its HUD in the corners: narration goes top centre.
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
graph.push(`${music.map((_, j) => `[m${j}]`).join('')}amix=inputs=${music.length}:normalize=0:duration=longest,volume=0.45[mus]`);
graph.push(`[${gi}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.9[sfx]`);
graph.push(`[sfx][mus]amix=inputs=2:normalize=0:duration=longest,apad,atrim=0:${total}[bed]`);
graph.push(`[bed][key]sidechaincompress=threshold=0.025:ratio=6:attack=15:release=350[ducked]`);
graph.push(`[ducked][vox]amix=inputs=2:normalize=0:duration=longest,atrim=0:${total},afade=t=out:st=${total - 1.2}:d=1.2[mix]`);
const mix = path.join(WORK, 'mix.wav');
ff(...inputs, '-filter_complex', graph.join(';'), '-map', '[mix]', '-ar', '48000', mix);
// two pass loudness to -14 LUFS
const measure = execFileSync('bash', ['-c', 'ffmpeg -i "$1" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1', '-', mix]).toString();
const m = JSON.parse(measure.slice(measure.lastIndexOf('{'), measure.lastIndexOf('}') + 1));
const loud = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;

// ------------------------------------------------ final
const out = path.resolve(root, arg('--out', 'video/out/wrong-meeting.mp4'));
const vin = ['-i', picture, '-i', mix];
caps.forEach((c) => vin.push('-i', c.f));
let last = '0:v';
const vg = caps.map((c, j) => { const s = `[${last}][${j + 2}:v]overlay=enable='between(t,${c.from.toFixed(3)},${c.to.toFixed(3)})'[o${j}]`; last = `o${j}`; return s; });
vg.push(`[${last}]fade=t=in:d=0.4,fade=t=out:st=${total - 1}:d=1,format=yuv420p[vout]`);
ff(...vin, '-filter_complex', vg.join(';'), '-map', '[vout]', '-map', '1:a', '-af', loud, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '60', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', String(total), out);
const check = execFileSync('bash', ['-c', 'ffmpeg -i "$1" -af ebur128=peak=true -f null - 2>&1 | tail -14', '-', out]).toString();
console.log(out, length(out).toFixed(1) + 's', (fs.statSync(out).size / 1e6).toFixed(1) + ' MB', /I:\s+(-?[\d.]+) LUFS/.exec(check)?.[1] + ' LUFS', 'peak', /Peak:\s+(-?[\d.]+)/.exec(check)?.[1], 'dBFS');
