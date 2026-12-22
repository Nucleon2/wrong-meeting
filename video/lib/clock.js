// Injected before any page script. Time only moves when the recorder calls __clock.step(ms):
// Date, performance.now, rAF, timers, CSS/Web animations and Web Audio all follow that one clock.
(() => {
  if (window.__clock) return;
  const AUDIO_SECONDS = window.__capAudioSeconds || 0;
  const R = { Date, now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), st: window.setTimeout.bind(window) };
  const epoch = R.Date.now();
  let vt = 0, nextId = 1;
  const timers = new Map(), rafs = new Map(), anims = new Map();

  performance.now = () => vt;
  class VDate extends R.Date {
    constructor(...a) { if (a.length) super(...a); else super(epoch + vt); }
    static now() { return Math.round(epoch + vt); }
  }
  window.Date = VDate;

  const add = (fn, ms, args, every) => {
    const id = nextId++;
    if (typeof fn === 'function') timers.set(id, { due: vt + Math.max(every ? 4 : 0, +ms || 0), fn, args, every: every ? Math.max(4, +ms || 0) : 0 });
    return id;
  };
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, a, false);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, a, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (cb) => { const id = nextId++; rafs.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };

  // a real macrotask turn, so promise chains settle between timers
  const turn = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

  // ------------------------------------------------ sound: the game's own graph, rendered offline
  let audio = null;
  if (AUDIO_SECONDS) {
    const Off = window.OfflineAudioContext;
    class CaptureContext extends Off {
      constructor() {
        if (audio) return audio.ctx;           // one mix, even if the game asks for two contexts
        super(2, Math.ceil(AUDIO_SECONDS * 48000), 48000);
        audio = { ctx: this, born: vt, started: false, done: null, resume: Off.prototype.resume.bind(this), suspend: Off.prototype.suspend.bind(this), start: Off.prototype.startRendering.bind(this) };
        Object.defineProperty(this, 'state', { get: () => 'running' });
        this.resume = this.suspend = this.close = () => Promise.resolve();
        this.createMediaElementSource = this.createMediaStreamSource = () => this.createGain();
      }
    }
    window.AudioContext = window.webkitAudioContext = CaptureContext;
  }
  async function stepAudio() {
    if (!audio) return;
    const t = (vt - audio.born) / 1000;
    const q = 128 / 48000, at = Math.ceil(t / q) * q;
    if (at <= audio.ctx.currentTime || at >= AUDIO_SECONDS) return;
    const reached = audio.suspend(at);
    if (!audio.started) { audio.started = true; audio.done = audio.start(); } else void audio.resume();
    await reached;
  }

  // CSS may hold an animation paused (the verdict card's fade waits for a class): leave those where they are.
  function heldByCss(a) {
    const el = a.effect?.target;
    if (!a.animationName || !el) return false;
    const cs = getComputedStyle(el, a.effect.pseudoElement), names = cs.animationName.split(', '), states = cs.animationPlayState.split(', ');
    const i = names.indexOf(a.animationName);
    return i >= 0 && states[i % states.length] === 'paused';
  }
  function stepAnimations() {
    for (const a of document.getAnimations()) {
      let s = anims.get(a);
      if (s === 'done') continue; // a filled animation stays listed after it ends: never start it again
      if (s === undefined) { try { a.pause(); } catch { continue; } s = vt; anims.set(a, s); }
      if (heldByCss(a)) { try { a.currentTime = 0; } catch {} anims.set(a, vt); continue; }
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      const t = vt - s;
      try { if (t >= end) { a.finish(); anims.set(a, 'done'); } else a.currentTime = t; } catch { anims.delete(a); }
    }
  }

  window.__clock = {
    get time() { return vt; },
    get audioBorn() { return audio ? audio.born : null; },
    async step(ms) {
      const target = vt + ms;
      for (let guard = 0; guard < 2000; guard++) {
        let id = null, best = null;
        for (const [k, t] of timers) if (t.due <= target && (!best || t.due < best.due)) { id = k; best = t; }
        if (!best) break;
        vt = Math.max(vt, best.due);
        if (best.every) best.due += best.every; else timers.delete(id);
        try { best.fn(...best.args); } catch (e) { reportError(e); }
        await turn();
      }
      vt = target;
      await stepAudio();
      await new Promise((r) => R.raf(() => {
        const list = [...rafs.values()]; rafs.clear();
        for (const cb of list) try { cb(vt); } catch (e) { reportError(e); }
        r();
      }));
      await turn();
      stepAnimations();
    },
    /** Finish the offline render and keep the slice [fromMs, toMs] as 16 bit PCM, fetched in chunks. */
    async renderAudio(fromMs, toMs) {
      if (!audio || !audio.started) return 0;
      void audio.resume();
      const buf = await audio.done;
      const rate = 48000, a = Math.round((fromMs - audio.born) / 1000 * rate), n = Math.round((toMs - fromMs) / 1000 * rate);
      const L = buf.getChannelData(0), Rr = buf.getChannelData(1), pcm = new Int16Array(n * 2);
      for (let i = 0; i < n; i++) {
        const j = a + i;
        if (j < 0 || j >= L.length) continue;
        pcm[i * 2] = Math.max(-1, Math.min(1, L[j])) * 32767;
        pcm[i * 2 + 1] = Math.max(-1, Math.min(1, Rr[j])) * 32767;
      }
      window.__pcm = new Uint8Array(pcm.buffer);
      return window.__pcm.length;
    },
    audioChunk(at, size) {
      let s = ''; const c = window.__pcm.subarray(at, at + size);
      for (let i = 0; i < c.length; i += 0x8000) s += String.fromCharCode(...c.subarray(i, i + 0x8000));
      return btoa(s);
    },
  };
})();
