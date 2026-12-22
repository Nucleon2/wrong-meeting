import { el } from './dom';

/** Hold while the ring grows, let go while it shrinks. Resolves 0..1: share of time you matched it. */
export function breatheRing(host: HTMLElement, reduced: boolean, sound: (s: 'in' | 'out') => void, ROUNDS = 2): Promise<number> {
  const IN = 3.6, OUT = 4.4;
  const word = el('b', '', 'Breathe in');
  const hold = matchMedia('(pointer: coarse)').matches ? 'Press and hold' : 'Hold Space (or press and hold)';
  const sub = el('span', '', hold);
  const ring = el('div', 'wm-ring');
  const root = el('div', 'wm-breathe', el('div', 'wm-dial', el('div', 'wm-guide'), ring, el('div', 'wm-dialtext', word, sub)));
  root.tabIndex = -1;
  let held = false;
  let good = 0, total = 0, last = performance.now(), phase = '';
  const start = last;
  const down = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); held = true; } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); } };
  const up = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); held = false; } };
  const press = (e: PointerEvent) => { e.preventDefault(); held = true; };
  const release = () => { held = false; };
  let resolve!: (v: number) => void;
  let raf = 0, over = false;
  function finish() {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', down, true);
    window.removeEventListener('keyup', up, true);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    window.removeEventListener('blur', release);
    root.remove();
    resolve(total > 0 ? Math.min(1, good / ((IN + OUT) * ROUNDS)) : 0);
  }
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  root.addEventListener('pointerdown', press);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  host.append(root);
  (document.activeElement as HTMLElement | null)?.blur();
  const frame = (now: number) => {
    const t = (now - start) / 1000;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (t >= (IN + OUT) * ROUNDS) return finish();
    const c = t % (IN + OUT);
    const inhale = c < IN;
    const k = inhale ? c / IN : 1 - (c - IN) / OUT;
    const eased = 0.5 - Math.cos(k * Math.PI) / 2;
    ring.style.transform = `scale(${reduced ? (inhale ? 1 : 0.6) : 0.45 + eased * 0.55})`;
    const p = inhale ? 'in' : 'out';
    if (p !== phase) { phase = p; word.textContent = inhale ? 'Breathe in' : 'And out'; sub.textContent = inhale ? hold : 'Let go'; sound(p); }
    ring.classList.toggle('held', held);
    total += dt;
    if (held === inhale) good += dt;
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return new Promise((r) => { resolve = r; });
}
