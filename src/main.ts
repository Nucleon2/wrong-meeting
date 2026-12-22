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

async function boot() {
  const engine = createEngine(), cast = createCast(), audio = createAudio(), brain = createBrain();
  const mind = brain.init().catch(() => ({ ai: false, voices: false, mic: 'none' as const }));
  await engine.init(canvas, (p, note) => ui.loading(p * 0.8, note));
  ui.loading(0.85, 'Seating the executives');
  await cast.load(engine);
  engine.start();
  const { ai } = await Promise.race([mind, new Promise<{ ai: boolean }>((r) => setTimeout(() => r({ ai: false }), 4000))]);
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
