/** Sound desk: triggers every AudioDirector method. `window.scenario()` measures the real output. */
import { createAudio } from '../src/audio';
import { MANIFEST } from '../src/audio/manifest';
import { EXECS, type ExecId, type SoundId, type Zone } from '../src/contracts';

const audio = createAudio();
const desk = document.getElementById('desk')!;
const meter = document.getElementById('meter')!;
let peak = 0, sum = 0, count = 0, tapped = false;

async function unlock() {
  await audio.unlock();
  const d = audio.debug();
  if (!d || tapped) return;
  tapped = true;
  const proc = d.ctx.createScriptProcessor(4096, 2, 2);
  proc.onaudioprocess = (e) => {
    for (let c = 0; c < e.inputBuffer.numberOfChannels; c++) {
      const x = e.inputBuffer.getChannelData(c);
      for (let i = 0; i < x.length; i++) { peak = Math.max(peak, Math.abs(x[i])); sum += x[i] * x[i]; count++; }
    }
  };
  d.out.connect(proc); proc.connect(d.ctx.destination); // silent output, used only to read the mix
  const an = d.ctx.createAnalyser(); an.fftSize = 2048; d.out.connect(an);
  const wave = new Float32Array(an.fftSize);
  const scope = (document.getElementById('scope') as HTMLCanvasElement).getContext('2d')!;
  const draw = () => {
    an.getFloatTimeDomainData(wave);
    scope.clearRect(0, 0, 1100, 90); scope.strokeStyle = '#DCEBFF'; scope.beginPath();
    wave.forEach((v, i) => scope.lineTo((i / wave.length) * 1100, 45 - v * 44)); scope.stroke();
    meter.textContent = `context ${d.ctx.state}   peak since reset ${db(peak)} dBFS   rms ${db(Math.sqrt(sum / (count || 1)))} dBFS`;
    requestAnimationFrame(draw);
  };
  draw();
}
const db = (v: number) => (20 * Math.log10(v + 1e-9)).toFixed(1);
const reset = () => { peak = 0; sum = 0; count = 0; };
document.getElementById('unlock')!.onclick = () => void unlock();

function group(title: string, items: [string, () => void][]) {
  const h = document.createElement('h2'); h.textContent = title; desk.append(h);
  for (const [label, fn] of items) {
    const b = document.createElement('button'); b.textContent = label;
    b.onclick = () => void unlock().then(fn); desk.append(b);
  }
}
function slider(label: string, value: number, fn: (v: number) => void) {
  const l = document.createElement('label'); l.textContent = label + ' ';
  const i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.01'; i.value = String(value);
  i.oninput = () => fn(+i.value); l.append(i); desk.append(l);
}

const LINES: Record<ExecId, string> = {
  marjorie: 'Mister Harlow. Page four says the merger closes in March. Is that still true?',
  dale: 'Great stuff, love the energy! Now walk me through the numbers, big picture.',
  anika: 'Sorry, quick one. Which data set is that, and who checked it?',
  colin: 'I, um, I only ask because the last consultant said the opposite, and then, well.',
};
group('Zones', (['lift', 'lobby', 'office', 'boardroom'] as Zone[]).map((z) => [z, () => audio.setZone(z)]));
group('Weather', (['rain', 'storm', 'snow', 'clear'] as const).map((w) => [w, () => audio.setWeather(w)]));
group('Music', (['none', 'title', 'explore', 'meeting', 'caught', 'promoted', 'ending'] as const).map((c) => [c, () => audio.music(c)]));
const h = document.createElement('h2'); h.textContent = 'Feeling'; desk.append(h);
slider('nerves', 0, (v) => audio.setNerves(v));
slider('silence', 0, (v) => audio.setSilence(v));
slider('suspicion', 0, (v) => audio.setSuspicion(v));
slider('volume', 0.8, (v) => audio.setVolumes({ volume: v, music: 0.7, voices: true }));
const ids = [
  ...Object.keys(MANIFEST.sfx).filter((k) => k !== 'clock' && k !== 'heart'), ...Object.keys(MANIFEST.stings),
] as SoundId[];
group('Sounds', ids.map((id) => [id, () => audio.play(id)]));
group('Voices (murmur)', EXECS.map((e) => [e, () => void audio.speak(e, { text: LINES[e] })]));
group('Meter', [['reset meter', reset]]);

/** behaviour checks: locked calls, recorded clips, bad clips, stop(), feelings */
(window as any).checks = async () => {
  const out: Record<string, unknown> = {};
  const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
  const locked = createAudio();
  locked.play('paper'); locked.setZone('office'); locked.music('title');
  const a = await locked.speak('dale', { text: 'Before the first click.' });
  await a.done; out.lockedSpeakResolved = a.durationMs;
  await unlock();
  // a fake recorded line: 1.5 s of tone as a WAV blob
  const sr = 24000, len = sr * 1.5, v = new DataView(new ArrayBuffer(44 + len * 2));
  const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, Math.sin(i / 12) * 2000, true);
  const b = await audio.speak('anika', { text: 'tone', src: new Blob([v.buffer], { type: 'audio/wav' }) });
  await wait(0.4); const lv = +b.level().toFixed(2); await b.done; out.blob = { ms: b.durationMs, level: lv, after: b.level() };
  const c = await audio.speak('colin', { text: 'This file does not exist at all.', src: '/nope.ogg' });
  await wait(0.5); c.stop(); const t0 = performance.now(); await c.done; out.badUrlFellBack = { ms: c.durationMs, stopResolvedInMs: Math.round(performance.now() - t0) };
  // feelings, measured with the room silent apart from them
  audio.music('none'); audio.setVolumes({ volume: 0.8, music: 0.7, voices: true });
  const measure = async () => { await wait(2.5); reset(); await wait(4); return { peak: +db(peak), rms: +db(Math.sqrt(sum / count)) }; };
  audio.setZone('boardroom', 0.2); audio.setNerves(0); audio.setSilence(0); out.calm = await measure();
  audio.setNerves(1); out.panic = await measure();
  audio.setNerves(0); audio.setSilence(1); out.silence = await measure();
  audio.setSilence(0); audio.setVolumes({ volume: 0, music: 0.7, voices: true }); out.muted = await measure();
  audio.setVolumes({ volume: 0.8, music: 0.7, voices: true });
  for (const cue of ['title', 'meeting', 'title', 'none', 'explore', 'meeting'] as const) { audio.music(cue); await wait(0.05); }
  out.rapidCueSwitch = 'ok';
  return out;
};
(window as any).murmurWav = async () => {
  const ctx = new OfflineAudioContext(1, 24000, 24000);
  const { murmur } = await import('../src/audio/murmur');
  return EXECS.map((e) => { const d = murmur(ctx, e, LINES[e]).getChannelData(0); return [e, Array.from(d, (x) => Math.round(x * 32767))]; });
};

/** run a named situation for `seconds` and report the true output level */
(window as any).scenario = async (name: string, seconds = 6) => {
  await unlock();
  const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
  audio.setNerves(0); audio.setSilence(0); audio.setSuspicion(0); audio.setWeather('rain'); audio.music('none'); audio.setZone('boardroom', 0.3);
  const extra: Record<string, unknown> = {};
  if (name === 'title' || name === 'explore' || name === 'ending' || name === 'promoted' || name === 'caught') {
    audio.setZone(name === 'explore' ? 'office' : 'lobby', 0.3); audio.music(name);
  }
  if (name === 'meeting') { audio.music('meeting'); audio.setSuspicion(1); }
  if (name === 'panic') { audio.music('meeting'); audio.setSuspicion(0.8); audio.setNerves(1); audio.setSilence(1); }
  await wait(2.5); reset();
  if (name === 'voices') {
    audio.music('meeting');
    for (const e of EXECS) {
      const v = await audio.speak(e, { text: LINES[e] });
      let top = 0;
      const t = setInterval(() => (top = Math.max(top, v.level())), 50);
      await v.done; clearInterval(t);
      extra[e] = { durationMs: v.durationMs, maxLevel: +top.toFixed(2) };
    }
  } else if (name === 'sfx') {
    for (const id of ids) { audio.play(id); await wait(0.18); }
    await wait(3);
  } else if (name === 'pile') {
    audio.music('meeting'); audio.setSuspicion(1); audio.setNerves(0.5);
    for (const id of ['thunder', 'sting.contradiction', 'stamp', 'sting.caught', 'door'] as SoundId[]) audio.play(id, { gain: 1.2 });
    await wait(3);
  } else await wait(seconds);
  return { name, peak: +db(peak), rms: +db(Math.sqrt(sum / (count || 1))), state: audio.debug()?.ctx.state, ...extra };
};
