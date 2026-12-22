import type { ModeId } from '../contracts';
import { EXECS } from '../contracts';
import { JOB_TITLES } from '../content';
import { DAILY_FLOOR, FLOORS, RIGHT_FLOOR, type FloorPlan } from './floors';
import { Run, hooks, type Carry } from './run';
import { load, save, today } from './save';
import { Talk, wait, type Parts } from './talk';

const params = new URLSearchParams(location.search);

export class Game {
  private talk: Talk;
  run: Run | null = null;
  state = 'boot';
  constructor(private p: Parts, private ai: boolean) { this.talk = new Talk(p); }

  async start() {
    const { engine, audio, ui, cast } = this.p;
    const apply = () => { const s = ui.settings(); audio.setVolumes(s); engine.setQuality(s.quality); };
    ui.onSettings(apply); apply();
    engine.on('step', (s) => audio.play(`step.${s}`));
    engine.on('zone', (z) => audio.setZone(z));
    engine.onFrame((dt, t) => {
      cast.update(dt, t);
      const c = engine.camera, m = c.matrixWorld.elements;
      audio.listener([m[12], m[13], m[14]], [-m[8], -m[9], -m[10]]);
    });
    addEventListener('pointerdown', () => void audio.unlock(), { once: true });
    addEventListener('keydown', () => void audio.unlock(), { once: true });

    ui.onLeave(() => { void ui.fade(1, 0.3).then(() => location.assign(location.pathname)); });
    let again: { mode: ModeId; topic?: string } | null = null;
    const direct = params.get('mode') as ModeId | null;
    if (direct) again = { mode: direct, topic: params.get('topic') ?? undefined };
    for (;;) {
      const choice = again ?? (await this.title());
      again = null;
      const next = await this.play(choice.mode, choice.topic).catch((e) => { console.error('run failed', e); return 'title' as const; });
      if (next === 'retry') again = choice;
    }
  }

  private async title() {
    const { ui, engine, audio, cast } = this.p;
    this.state = 'title';
    engine.setFloor(12, FLOORS[0].theme, 0);
    engine.setMode('title'); engine.teleport('title');
    cast.setPresent(EXECS); EXECS.forEach((e) => { cast.setMood(e, 'neutral'); cast.look(e, 'player'); });
    ui.hud({}); audio.setWeather('rain'); audio.setZone('boardroom'); audio.music('title');
    const s = load(), d = today();
    void ui.fade(0, 1.2);
    const streak = s.daily && (s.daily.date === d.key || s.daily.date === d.yesterday) ? s.streak : 0;
    const choice = await ui.title({ bestFloor: s.bestFloor, streak, dailyDone: s.daily?.date === d.key, dailyNumber: d.number, ai: this.ai });
    await audio.unlock();
    ui.hideTitle();
    return choice;
  }

  private async play(mode: ModeId, topic?: string, resume?: { from: number; carry: Carry }): Promise<'retry' | 'title'> {
    const { ui, engine, audio } = this.p;
    const s = load(), d = today();
    save({ runs: s.runs + 1 });
    const seed = mode === 'daily' ? d.seed : Number(params.get('seed')) || (Math.random() * 1e9) | 0;
    const run = (this.run = new Run(this.p, this.talk, { mode, seed, topic, firstTime: !s.seenIntro }));
    try {
      if (mode === 'climb') {
        const from = resume?.from ?? Math.max(0, FLOORS.findIndex((f) => f.floor === Number(params.get('floor'))));
        if (resume) run.restore(resume.carry);
        for (let i = from; i < FLOORS.length; i++) {
          run.floorIndex = i;
          const plan = FLOORS[i], carry = run.snapshot();
          const { ok, deck } = await this.floor(run, plan, i === from ? 1 : FLOORS[i - 1].floor);
          const best = Math.max(load().bestFloor, plan.floor);
          save({ bestFloor: best, seenIntro: true });
          const sum = run.summary(plan, deck, best);
          if (!ok) {
            this.state = 'caught';
            const next = await ui.caught(sum);
            if (next !== 'floor') return next;
            run.dispose(); await ui.fade(1, 0.4);
            return await this.play(mode, topic, { from: i, carry: { ...carry, usedDecks: run.snapshot().usedDecks } });
          }
          if (plan.floor === 40) { this.state = 'ending'; await run.endingScene(); ui.hud({}); return await ui.ending(sum); }
          audio.music('promoted'); audio.play('sting.promoted');
          run.jobTitle = sum.jobTitle = JOB_TITLES[Math.min(JOB_TITLES.length - 1, (i + 1) * 4 - 1 - (seed % 3))] ?? run.jobTitle;
          this.state = 'promoted';
          if ((await ui.promoted(sum, FLOORS[i + 1].floor)) === 'title') return 'title';
          // A good floor buys back some trust, never all of it.
          run.suspicion *= 0.55; run.nerves = Math.min(run.nerves, 35);
        }
        return 'title';
      }
      const plan = mode === 'daily' ? DAILY_FLOOR(seed) : RIGHT_FLOOR;
      const { ok, deck } = await this.floor(run, plan, 1);
      save({ seenIntro: true });
      const sum = run.summary(plan, deck, s.bestFloor);
      ui.hud({});
      if (mode === 'right') { this.state = 'report'; return await ui.report(await this.p.brain.report(run.answers), sum); }
      const streak = s.daily?.date === d.key ? s.streak : s.daily?.date === d.yesterday ? s.streak + 1 : 1;
      if (s.daily?.date !== d.key) save({ daily: { date: d.key, grades: run.graded.map((g) => g.grade), caught: !ok }, streak });
      this.state = 'daily';
      return await ui.dailyResult(sum, { dailyNumber: d.number, streak });
    } finally { run.dispose(); this.run = null; engine.powerCut(false); await ui.fade(1, 0.5); }
  }

  private async floor(run: Run, plan: FloorPlan, from: number) {
    const { ui, engine, cast, audio } = this.p;
    this.state = 'lift';
    await ui.fade(1, 0.4);
    const deckReady = run.deckFor(plan);
    engine.powerCut(false);
    engine.setMode('cinematic'); engine.setInputEnabled(false);
    engine.teleport('spawn.lift'); engine.setFloor(plan.floor, plan.theme, 0);
    audio.setWeather(plan.theme.weather); audio.setZone('lift'); audio.music('none');
    void engine.openBoardroom(false); cast.setPresent(EXECS);
    ui.setFloor(plan.floor, run.jobTitle); ui.hud({});
    void deckReady.then((deck) => run.showSlide(deck, 0, true));
    void ui.fade(0, 0.8);
    audio.play('lift.ride');
    const right = run.opts.mode === 'right';
    const riding = engine.lift.ride(from, plan.floor, right ? 4 : 6);
    if (right) ui.say('They are reading your notes and thinking of questions.', 12000);
    const deck = await deckReady;
    if (right) ui.say('', 1);
    void this.talk.prepare(deck.questions[0].exec, deck.questions[0].text, deck.questions[0].audio);
    await Promise.all([riding, ui.premise(deck, plan.floor)]);
    audio.play('lift.ding'); await wait(350); audio.play('lift.open');
    await engine.lift.open();
    if (plan.explore > 0 && !run.opts.skipExplore && !params.has('noexplore')) {
      this.state = 'explore';
      await run.explore(plan, deck);
      await run.sit();
    } else { await ui.fade(1, 0.3); engine.teleport('door'); void ui.fade(0, 0.5); await run.sit(); }
    this.state = 'meeting';
    const ok = await run.meeting(plan, deck);
    this.state = 'after';
    if (!ok) await run.caughtScene();
    return { ok, deck };
  }
}

/** Small window into the running game for tests and the capture script. */
export function expose(game: Game, p: Parts) {
  (window as unknown as { __wm: unknown }).__wm = { game, hooks, ...p };
}
