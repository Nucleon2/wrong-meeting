import type { AudioDirector, ExecId, Speaker, SoundId, Theme, Zone } from '../contracts';
import { MANIFEST } from './manifest';
import { murmur, murmurDuration } from './murmur';

type Cue = Parameters<AudioDirector['music']>[0];
type Weather = Theme['weather'];
type Vec3 = [number, number, number];
type Bed = keyof typeof MANIFEST.beds;

const SEATS: Record<Speaker, Vec3> = {
  // Harlow is always behind you, at the door
  harlow: [0.3, 1.6, 0.4], narrator: [0, 1.4, -2.2], you: [0, 1.3, -1.4],
  marjorie: [0, 1.2, -7.75], anika: [-1.45, 1.2, -5.7], dale: [1.45, 1.2, -5.7], colin: [1.45, 1.2, -3.7],
};
const ZONES: Record<Zone, Record<Bed, number>> = {
  lift: { rain: 0.04, city: 0, aircon: 0.3, hum: 0.55, fridge: 0, lift: 1, wind: 0 },
  lobby: { rain: 0.55, city: 0.55, aircon: 0.7, hum: 0.35, fridge: 0, lift: 0.07, wind: 0.4 },
  office: { rain: 0.85, city: 0.7, aircon: 0.8, hum: 0.8, fridge: 0, lift: 0, wind: 0.7 },
  boardroom: { rain: 1, city: 0.8, aircon: 0.55, hum: 0.05, fridge: 0, lift: 0, wind: 0.8 },
};
const WEATHER: Record<Weather, { rain: number; wind: number; city: number }> = {
  rain: { rain: 1, wind: 0, city: 1 }, storm: { rain: 1.6, wind: 0.8, city: 0.8 },
  snow: { rain: 0, wind: 0.6, city: 0.5 }, clear: { rain: 0, wind: 0.12, city: 1.3 },
};
/** per-sound trim on top of the levels baked into the files */
const TRIM: Partial<Record<SoundId, number>> = {
  'step.carpet': 0.8, 'step.wood': 0.6, 'step.stone': 0.55, 'ui.tick': 0.6, 'ui.open': 0.7, 'ui.close': 0.7, thunder: 0.8,
};

const VOICE_GAIN = 1.5;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
/** contract values are 0..1; tolerate a 0..100 meter being passed straight through */
const unit = (v: number) => clamp(v > 1.0001 ? v / 100 : v);
const ease = (lo: number, hi: number, v: number) => { const x = clamp((v - lo) / (hi - lo)); return x * x * (3 - 2 * x); };
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function ramp(param: AudioParam, value: number, seconds: number, ctx: BaseAudioContext) {
  const now = ctx.currentTime, from = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(from, now);
  param.setTargetAtTime(value, now, Math.max(0.01, seconds / 3));
}

/** stereo small-room impulse for the executives' voices */
function roomImpulse(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate, len = Math.floor(sr * 0.7);
  const ir = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let low = 0;
    for (let i = Math.floor(sr * 0.012); i < len; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.45;
      d[i] = low * Math.exp((-6.9 * i) / sr / 0.55) * 0.5;
    }
    for (const t of [0.007, 0.013, 0.019, 0.029]) d[Math.floor(sr * (t + c * 0.0017))] += 0.35 * (Math.random() < 0.5 ? -1 : 1);
  }
  return ir;
}

interface Graph {
  ctx: AudioContext;
  /** everything in the room goes through the panic muffle */
  muffle: BiquadFilterNode;
  /** inside your own head: heart and breath, never muffled */
  inner: GainNode;
  volume: GainNode;
  out: WaveShaperNode;
  beds: GainNode; sfx: GainNode; sting: GainNode;
  musicVol: GainNode; musicDuck: GainNode;
  voice: GainNode; room: ConvolverNode;
  heartFilter: BiquadFilterNode;
}

interface Track { sources: AudioBufferSourceNode[]; gains: GainNode[]; master: GainNode; cue: Cue }

/** Safari before 18.4 cannot decode Ogg Opus, so it gets AAC copies of the same sounds. */
const EXT = new Audio().canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a';

export function createAudio(): AudioDirector & { debug(): { ctx: AudioContext; out: AudioNode } | null } {
  let g: Graph | null = null;
  let unlocking: Promise<void> | null = null;
  const buffers = new Map<string, Promise<AudioBuffer | null>>();
  const ready = new Map<string, AudioBuffer>();
  const bedGain = new Map<Bed, GainNode>();
  const last = new Map<string, number>();

  let zone: Zone = 'lift';
  let weather: Weather = 'rain';
  let nerves = 0, silence = 0, suspicion = 0;
  let cue: Cue = 'none';
  let track: Track | null = null;
  let volumes = { volume: 0.8, music: 0.7, voices: true };
  let pos: Vec3 = [0, 1.28, -1.35], fwd: Vec3 = [0, 0, -1];

  let speaking = 0, stinging = 0;
  let nextBeat = 0, nextTick = 0, tickN = 0, nextCreak = 0, nextThunder = 0, coughed = false;
  const voices = new Map<Speaker, () => void>();

  // ------------------------------------------------------------ loading
  function load(file: string): Promise<AudioBuffer | null> {
    let p = buffers.get(file);
    if (!p) {
      p = (async () => {
        try {
          const res = await fetch(`${import.meta.env.BASE_URL}audio/${file}.${EXT}`);
          if (!res.ok) throw new Error(String(res.status));
          const buf = await g!.ctx.decodeAudioData(await res.arrayBuffer());
          ready.set(file, buf);
          return buf;
        } catch (e) {
          console.warn('audio: could not load', file, e);
          buffers.delete(file);
          return null;
        }
      })();
      buffers.set(file, p);
    }
    return p;
  }

  // ------------------------------------------------------------ graph
  function build(): Graph {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const gain = (to: AudioNode, v = 1) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    // soft clipper as the last stage: untouched below 0.8, never exceeds 0.97
    const out = ctx.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1) * 2, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
    }
    out.curve = curve;
    out.connect(ctx.destination);
    const pre = gain(out, 0.66);
    const volume = gain(pre, volumes.volume);
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.Q.value = 0.4;
    muffle.connect(volume);
    const musicVol = gain(muffle, volumes.music);
    const voice = gain(muffle, volumes.voices ? VOICE_GAIN : 0);
    const room = ctx.createConvolver();
    room.buffer = roomImpulse(ctx);
    room.connect(voice);
    const inner = gain(volume);
    const heartFilter = ctx.createBiquadFilter();
    heartFilter.type = 'lowpass'; heartFilter.frequency.value = 200;
    heartFilter.connect(inner);
    return {
      ctx, out, volume, muffle, inner, heartFilter, musicVol, voice, room,
      beds: gain(muffle), sfx: gain(muffle), sting: gain(muffle), musicDuck: gain(musicVol),
    };
  }

  function startLoop(file: string, to: AudioNode, when: number): AudioBufferSourceNode | null {
    const buf = ready.get(file);
    if (!buf || !g) return null;
    const name = file.replace(/^(bed|mus)\./, '');
    const len = file.startsWith('bed.') ? (MANIFEST.beds as Record<string, number>)[name] : (MANIFEST.music as Record<string, number>)[name];
    const src = g.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.loopStart = MANIFEST.pad; src.loopEnd = MANIFEST.pad + len;
    src.connect(to);
    src.start(when, MANIFEST.pad);
    return src;
  }

  // ------------------------------------------------------------ mixes
  function bedLevels(seconds: number) {
    if (!g) return;
    const w = WEATHER[weather];
    const base = { ...ZONES[zone] };
    base.rain *= w.rain; base.wind *= w.wind; base.city *= w.city;
    if (zone === 'office') base.fridge = 0.12 + 0.9 * clamp(1 - (Math.hypot(pos[0] - 6.8, pos[2] - 9) - 1) / 5);
    for (const [name, node] of bedGain) ramp(node.gain, base[name], seconds, g.ctx);
  }

  function duck() {
    if (!g) return;
    const v = speaking > 0;
    ramp(g.beds.gain, (v ? 0.55 : 1) * (1 - 0.3 * silence), v ? 0.25 : 0.9, g.ctx);
    ramp(g.sfx.gain, v ? 0.7 : 1, 0.25, g.ctx);
    ramp(g.musicDuck.gain, (v ? 0.38 : 1) * (stinging > 0 ? 0.3 : 1) * (1 - 0.75 * silence), v || stinging ? 0.2 : 1.2, g.ctx);
  }

  function stems(seconds: number) {
    if (!g || track?.cue !== 'meeting') return;
    const levels = [1, ease(0.15, 0.45, suspicion), ease(0.4, 0.7, suspicion), ease(0.62, 0.9, suspicion)];
    track.gains.forEach((n, i) => ramp(n.gain, levels[i], seconds, g!.ctx));
  }

  async function startMusic(next: Cue) {
    if (!g) return;
    if (track?.cue === next) return;
    const files = next === 'none' ? [] : next === 'meeting' ? [0, 1, 2, 3].map((i) => `mus.meeting${i}`) : [`mus.${next}`];
    await Promise.all(files.map(load));
    if (cue !== next || track?.cue === next) return; // something newer was asked for meanwhile
    const { ctx } = g;
    const old = track;
    if (old) {
      const fadeOut = next === 'caught' ? 0.4 : 1.6;
      ramp(old.master.gain, 0, fadeOut, ctx);
      for (const s of old.sources) s.stop(ctx.currentTime + fadeOut * 2);
      setTimeout(() => old.master.disconnect(), fadeOut * 2000 + 300);
    }
    track = null;
    if (!files.length) return;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(g.musicDuck);
    const when = ctx.currentTime + 0.05;
    const gains: GainNode[] = [], sources: AudioBufferSourceNode[] = [];
    files.forEach((file, i) => {
      const n = ctx.createGain();
      n.gain.value = i === 0 ? 1 : 0;
      n.connect(master);
      const s = startLoop(file, n, when);
      if (s) sources.push(s);
      gains.push(n);
    });
    track = { sources, gains, master, cue: next };
    ramp(master.gain, 1, old ? 1.2 : 0.3, ctx);
    stems(0.5);
  }

  // ------------------------------------------------------------ one-shots
  function panner(at: Vec3, rolloff = 0.6): PannerNode {
    const p = g!.ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 2; p.rolloffFactor = rolloff;
    p.positionX.value = at[0]; p.positionY.value = at[1]; p.positionZ.value = at[2];
    return p;
  }

  function fire(name: string, to: AudioNode, opts: { gain?: number; rate?: number; at?: Vec3; when?: number } = {}) {
    const files = (MANIFEST.sfx as Record<string, readonly string[]>)[name] ?? (MANIFEST.stings as Record<string, readonly string[]>)[name];
    if (!g || !files) return null;
    let i = Math.floor(Math.random() * files.length);
    if (files.length > 1 && i === last.get(name)) i = (i + 1) % files.length;
    last.set(name, i);
    const buf = ready.get(files[i]);
    if (!buf) { void load(files[i]); return null; }
    const src = g.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clamp(opts.rate ?? 1, 0.25, 4);
    const n = g.ctx.createGain();
    n.gain.value = clamp(opts.gain ?? 1, 0, 3);
    src.connect(n);
    if (opts.at) { const p = panner(opts.at); n.connect(p); p.connect(to); } else n.connect(to);
    src.start(opts.when ?? 0);
    return src;
  }

  // ------------------------------------------------------------ the body and the room, over time
  function tick() {
    if (!g || g.ctx.state !== 'running') return;
    const now = g.ctx.currentTime, horizon = now + 0.25;

    if (nerves > 0.22) {
      if (nextBeat < now) nextBeat = now + 0.02;
      while (nextBeat < horizon) {
        const amount = ease(0.22, 0.95, nerves);
        fire('heart', g.heartFilter, { when: nextBeat, gain: 0.18 + 0.6 * amount, rate: 1 + 0.12 * amount });
        nextBeat += 60 / (58 + 76 * amount) * rand(0.98, 1.02);
      }
    }

    if (silence > 0.03) {
      if (nextTick < now) nextTick = now + 0.05;
      while (nextTick < horizon) {
        const buf = ready.get(`clock.${tickN++ % 2}`);
        if (buf) {
          const src = g.ctx.createBufferSource(), n = g.ctx.createGain();
          src.buffer = buf; n.gain.value = 0.07 + 0.68 * silence ** 1.4;
          src.connect(n); n.connect(g.sfx); src.start(nextTick);
        }
        nextTick += 1;
      }
      if (silence > 0.3 && now > nextCreak) {
        const seats = Object.values(SEATS);
        if (nextCreak > 0) fire('chair', g.sfx, { at: seats[Math.floor(Math.random() * seats.length)], gain: 0.35 + silence, rate: rand(0.85, 1.1) });
        nextCreak = now + rand(2, 4.5) * (1.5 - silence);
      }
      if (silence > 0.68 && !coughed) { coughed = true; fire('cough', g.sfx, { at: SEATS.colin, gain: 0.9 }); }
    }

    if (weather === 'storm' && now > nextThunder) {
      if (nextThunder > 0) fire('thunder', g.sfx, { gain: zone === 'lift' ? 0.15 : rand(0.3, 0.7), rate: rand(0.8, 1.05) });
      nextThunder = now + rand(16, 38);
    }
  }

  function applyListener() {
    if (!g) return;
    const l = g.ctx.listener;
    if (l.positionX) {
      const t = g.ctx.currentTime;
      l.positionX.setTargetAtTime(pos[0], t, 0.03); l.positionY.setTargetAtTime(pos[1], t, 0.03); l.positionZ.setTargetAtTime(pos[2], t, 0.03);
      l.forwardX.setTargetAtTime(fwd[0], t, 0.03); l.forwardY.setTargetAtTime(fwd[1], t, 0.03); l.forwardZ.setTargetAtTime(fwd[2], t, 0.03);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(...pos);
      l.setOrientation(...fwd, 0, 1, 0);
    }
  }

  function applyNerves() {
    if (!g) return;
    const panic = ease(0.5, 1, nerves);
    ramp(g.muffle.frequency, 20000 * (900 / 20000) ** panic, 0.6, g.ctx);
    ramp(g.heartFilter.frequency, 150 + 1600 * ease(0.3, 1, nerves), 0.6, g.ctx);
  }

  // ------------------------------------------------------------ public
  async function unlock(): Promise<void> {
    try {
      if (g) { if (g.ctx.state !== 'running') await g.ctx.resume(); return; }
      if (unlocking) return await unlocking;
      g = build();
      const resumed = g.ctx.resume().catch(() => {});
      unlocking = (async () => {
        const names = [
          ...Object.values(MANIFEST.sfx).flat(), ...Object.values(MANIFEST.stings).flat(),
          ...Object.keys(MANIFEST.beds).map((b) => `bed.${b}`),
        ];
        await Promise.all(names.map(load));
        await resumed;
        const when = g!.ctx.currentTime + 0.05;
        for (const name of Object.keys(MANIFEST.beds) as Bed[]) {
          const n = g!.ctx.createGain();
          n.gain.value = 0;
          n.connect(g!.beds);
          bedGain.set(name, n);
          startLoop(`bed.${name}`, n, when);
        }
        applyListener(); bedLevels(1.5); applyNerves(); duck();
        setInterval(tick, 50);
        void startMusic(cue).then(async () => { // warm the rest of the score in the background
          for (const m of Object.keys(MANIFEST.music)) await load(`mus.${m}`);
        });
      })();
      await unlocking;
    } catch (e) {
      console.warn('audio: unavailable', e);
    }
  }

  return {
    unlock,
    debug: () => (g ? { ctx: g.ctx, out: g.out } : null),
    setZone(z, seconds = 1.5) { zone = z; bedLevels(seconds); },
    setWeather(w) { weather = w; nextThunder = g && w === 'storm' ? g.ctx.currentTime + rand(4, 9) : 0; bedLevels(2.5); },
    setNerves(v) { const next = unit(v); if (Math.abs(next - nerves) < 0.004) return; nerves = next; applyNerves(); },
    setSilence(v) {
      const next = unit(v);
      if (Math.abs(next - silence) < 0.004 && next !== 0) return;
      const changed = next !== silence;
      silence = next;
      if (silence <= 0.03) { coughed = false; nextCreak = 0; nextTick = 0; }
      if (changed) duck();
    },
    setSuspicion(v) { const next = unit(v); if (next === suspicion) return; suspicion = next; stems(2); },
    play(id, opts = {}) {
      if (!g) return;
      const gain = (opts.gain ?? 1) * (TRIM[id] ?? 1);
      if (id.startsWith('sting.')) {
        const src = fire(id, g.sting, { ...opts, gain });
        if (src) { stinging++; duck(); src.onended = () => { stinging--; duck(); }; }
        return;
      }
      const inner = id === 'breath.in' || id === 'breath.out' || id.startsWith('ui.');
      const vary = id.startsWith('step.') || id === 'keys' || id === 'paper';
      fire(id, inner ? g.inner : g.sfx, { ...opts, gain: gain * (vary ? rand(0.85, 1.1) : 1), rate: (opts.rate ?? 1) * (vary ? rand(0.94, 1.06) : 1) });
      if (id === 'thunder') nextThunder = g.ctx.currentTime + rand(18, 40);
    },
    music(next) { cue = next; void startMusic(next); },
    listener(position, forward) {
      pos = [...position]; fwd = [...forward];
      applyListener();
      if (zone === 'office' && g) {
        const fridge = bedGain.get('fridge');
        fridge?.gain.setTargetAtTime(0.12 + 0.9 * clamp(1 - (Math.hypot(pos[0] - 6.8, pos[2] - 9) - 1) / 5), g.ctx.currentTime, 0.2);
      }
    },
    setVolumes(v) {
      volumes = { volume: clamp(v.volume), music: clamp(v.music), voices: v.voices };
      if (!g) return;
      ramp(g.volume.gain, volumes.volume, 0.15, g.ctx);
      ramp(g.musicVol.gain, volumes.music, 0.15, g.ctx);
      ramp(g.voice.gain, volumes.voices ? VOICE_GAIN : 0, 0.1, g.ctx);
    },
    async speak(exec, { text, src }) {
      const shape: ExecId = exec === 'harlow' || exec === 'narrator' || exec === 'you' ? 'colin' : exec;
      voices.get(exec)?.();
      const audible = g && g.ctx.state === 'running' ? g : null;
      let buf: AudioBuffer | null = null;
      if (audible && src) {
        try {
          let data: ArrayBuffer;
          if (typeof src === 'string') {
            const res = await fetch(src, { signal: AbortSignal.timeout(6000) });
            if (!res.ok) throw new Error(String(res.status));
            data = await res.arrayBuffer();
          } else data = await src.arrayBuffer();
          buf = await audible.ctx.decodeAudioData(data);
        } catch (e) {
          console.warn('audio: voice clip unusable, murmuring instead', e);
        }
      }
      const recorded = !!buf;
      if (audible && !buf) buf = murmur(audible.ctx, shape, text);
      const seconds = buf ? buf.duration : murmurDuration(shape, text);

      let finished = false;
      let finish!: () => void;
      const done = new Promise<void>((resolve) => { finish = resolve; });
      let level = () => 0;
      let halt = () => {};
      const end = () => {
        if (finished) return;
        finished = true;
        if (voices.get(exec) === stop) voices.delete(exec);
        if (audible) { speaking--; duck(); }
        finish();
      };
      const stop = () => { halt(); end(); };
      voices.set(exec, stop);

      if (audible && buf) {
        const { ctx, voice, room } = audible;
        const source = ctx.createBufferSource();
        source.buffer = buf;
        // recorded voices arrive at all sorts of levels: bring speech to about -19 dBFS RMS
        let trim = 1;
        if (recorded) {
          const d = buf.getChannelData(0);
          let sum = 0, count = 0;
          for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i]) > 0.01) { sum += d[i] * d[i]; count++; }
          if (count) trim = clamp(0.11 / Math.sqrt(sum / count), 0.3, 4);
        }
        const level0 = ctx.createGain();
        level0.gain.value = trim;
        const meter = ctx.createAnalyser();
        meter.fftSize = 1024;
        const low = ctx.createBiquadFilter();
        low.type = 'highpass'; low.frequency.value = 80;
        const seat = panner(SEATS[exec], 0.3);
        const send = ctx.createGain();
        send.gain.value = exec === 'marjorie' ? 0.2 : 0.13;
        source.connect(level0); level0.connect(low); low.connect(meter);
        meter.connect(seat); seat.connect(voice);
        meter.connect(send); send.connect(room);
        const wave = new Float32Array(meter.fftSize);
        let smooth = 0;
        level = () => {
          if (finished) return 0;
          meter.getFloatTimeDomainData(wave);
          let sum = 0;
          for (let i = 0; i < wave.length; i++) sum += wave[i] * wave[i];
          smooth += (clamp(Math.sqrt(sum / wave.length) * 6.5) - smooth) * 0.55;
          return smooth;
        };
        halt = () => { level0.gain.setTargetAtTime(0, ctx.currentTime, 0.03); source.stop(ctx.currentTime + 0.15); };
        source.onended = () => { end(); setTimeout(() => { seat.disconnect(); send.disconnect(); }, 900); };
        speaking++; duck();
        source.start();
      } else {
        // no sound yet: still give the mouth something to do for the right length of time
        const t0 = performance.now();
        level = () => (finished ? 0 : 0.25 + 0.25 * Math.abs(Math.sin((performance.now() - t0) / 90)));
      }
      const timer = setTimeout(end, seconds * 1000 + 600);
      void done.then(() => clearTimeout(timer));
      return { durationMs: Math.round(seconds * 1000), level: () => level(), done, stop };
    },
  };
}
