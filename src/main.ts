import './game/guard';
import { createAudio } from './audio';
import { createBrain } from './brain';
import { createCast } from './cast';
import { createEngine } from './engine';
import { createUi } from './ui';
import { Game, expose } from './game/game';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = createUi();
ui.init(document.getElementById('ui')!);
ui.loading(0, 'Finding your badge');

// The bar keeps creeping towards the next step, and a visitor who is stuck gets a way out.
let shown = 0, goal = 0.12, note = 'Finding your badge', ready = false;
const step = (p: number, text: string) => { shown = Math.max(shown, p); goal = Math.min(0.97, p + 0.36); note = text; ui.loading(shown, note); };
const creep = setInterval(() => { if (ready) return clearInterval(creep); shown += (goal - shown) * 0.02; ui.loading(shown, note); }, 120);
const stuck = setTimeout(() => {
  if (ready) return;
  const b = document.createElement('button');
  b.textContent = 'Slow lift tonight. Try again?';
  b.style.cssText = 'position:fixed;left:50%;bottom:12%;translate:-50% 0;padding:.7em 1.2em;font:17px Georgia,serif;background:#EFE6D2;color:#14181C;border:0;cursor:pointer';
  b.onclick = () => location.reload();
  document.body.append(b);
  void loaded.then(() => b.remove());
}, 40_000);
let done = () => {};
const loaded = new Promise<void>((r) => { done = r; });

async function boot() {
  const engine = createEngine(), cast = createCast(), audio = createAudio(), brain = createBrain();
  const mind = brain.init().catch(() => ({ ai: false, voices: false, mic: 'none' as const }));
  await engine.init(canvas, (p, text) => step(p * 0.8, text));
  step(0.85, 'Seating the executives');
  await cast.load(engine);
  engine.start();
  const { ai } = await Promise.race([mind, new Promise<{ ai: boolean }>((r) => setTimeout(() => r({ ai: false }), 4000))]);
  ready = true; clearTimeout(stuck); done();
  ui.loading(1, 'They are waiting for you');
  const parts = { engine, cast, audio, brain, ui };
  const game = new Game(parts, ai);
  expose(game, parts);
  await game.start();
}

boot().catch((e) => {
  console.error(e);
  const p = document.createElement('p');
  p.textContent = 'The building would not open. This game needs WebGL 2: please try a recent Chrome, Edge, Firefox or Safari.';
  p.style.cssText = 'position:fixed;inset:auto 0 40% 0;text-align:center;font:20px Georgia,serif;padding:2rem';
  document.body.append(p);
});
