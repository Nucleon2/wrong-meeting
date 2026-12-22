import type { AnswerInput, Claim, Clue, Deck, ExecId, Grade, HotspotId, ModeId, MoveId, Question, RunSummary, Verdict } from '../contracts';
import { EXECS } from '../contracts';
import { ENDING, FLAVOUR, JOB_TITLES } from '../content';
import type { FloorPlan } from './floors';
import { pick, rng } from './rng';
import { Talk, wait, type Parts } from './talk';
import { concrete, normalise } from '../brain/text';

const clamp = (v: number) => Math.min(100, Math.max(0, v));
/** How much of an answer was only read off a clue, 0 to 1. */
const echo = (said: string, source: string) => { const a = concrete(normalise(said)), b = new Set(concrete(normalise(source))); return a.length ? a.filter((w) => b.has(w)).length / a.length : 0; };

export interface RunOptions { mode: ModeId; seed: number; topic?: string; skipExplore?: boolean; firstTime: boolean }

export interface Carry { claims: Claim[]; usedDecks: string[]; jobTitle: string; bestLine?: string; bestScore: number }

/** One trip through the building: nerves, suspicion, clues and every claim you have made. */
export class Run {
  nerves = 20;
  suspicion = 10;
  claims: Claim[] = [];
  clues: Clue[] = [];
  answers: AnswerInput[] = [];
  graded: RunSummary['answers'] = [];
  floorIndex = 0;
  bestLine?: string;
  private bestScore = 0;
  caughtBecause?: string;
  caughtBy?: ExecId;
  jobTitle = JOB_TITLES[0] ?? 'Visitor';
  private sips = 1;
  private r: () => number;
  private usedDecks: string[] = [];
  private stopFrame: () => void;

  constructor(private p: Parts, private talk: Talk, readonly opts: RunOptions) {
    this.r = rng(opts.seed);
    let shownN = -1, shownS = -1;
    // Meters ease toward their real value so every change can be read.
    this.stopFrame = p.engine.onFrame((dt) => {
      const k = 1 - Math.exp(-dt * 3);
      const n = shownN < 0 ? this.nerves : shownN + (this.nerves - shownN) * k;
      const s = shownS < 0 ? this.suspicion : shownS + (this.suspicion - shownS) * k;
      if (Math.abs(n - shownN) > 0.05) { shownN = n; p.ui.setNerves(n / 100); p.engine.setNerves(n / 100); p.audio.setNerves(n / 100); }
      if (Math.abs(s - shownS) > 0.05) { shownS = s; p.ui.setSuspicion(s / 100); p.engine.setSuspicion(s / 100); p.audio.setSuspicion(s / 100); }
    });
  }
  dispose() { this.stopFrame(); }

  summary(plan: FloorPlan, deck: Deck, bestFloor: number): RunSummary {
    return { mode: this.opts.mode, floor: plan.floor, bestFloor, jobTitle: this.jobTitle, deckTitle: deck.title, answers: this.graded, claims: this.claims, caughtBecause: this.caughtBecause, caughtBy: this.caughtBy, suspicion: this.suspicion, bestLine: this.bestLine };
  }

  /** Enough to start this floor again with the same history. */
  snapshot(): Carry { return { claims: this.claims.map((c) => ({ ...c })), usedDecks: [...this.usedDecks], jobTitle: this.jobTitle, bestLine: this.bestLine, bestScore: this.bestScore }; }
  restore(c: Carry) { this.claims = c.claims.map((x) => ({ ...x })); this.usedDecks = [...c.usedDecks]; this.jobTitle = c.jobTitle; this.bestLine = c.bestLine; this.bestScore = c.bestScore; }

  deckFor(plan: FloorPlan) {
    return this.p.brain.getDeck({ mode: this.opts.mode, floor: plan.floor, seed: this.opts.seed + plan.floor, claims: this.claims, topic: this.opts.topic, usedDeckIds: this.usedDecks });
  }

  // -------------------------------------------------------------- before the meeting
  async explore(plan: FloorPlan, deck: Deck): Promise<void> {
    const { engine, ui, audio } = this.p;
    this.clues = [];
    ui.notebook.set(this.clues, this.claims);
    const holding = new Map<HotspotId, Clue>(deck.clues.map((c) => [c.spot, c]));
    for (const c of deck.clues) { const paper = canvas(1024, 768); ui.drawPaper(c, paper); engine.setPaper(c.spot, paper); }
    const decoys = (Object.keys(FLAVOUR) as HotspotId[]).filter((h) => !holding.has(h) && h !== 'coffee' && h !== 'watercooler');
    const spots: HotspotId[] = [...holding.keys(), 'coffee', 'watercooler'];
    while (decoys.length) spots.push(decoys.splice(Math.floor(this.r() * decoys.length), 1)[0]);
    engine.setHotspots(spots, [...holding.keys()]);
    const goal = () => { const n = this.clues.length, all = holding.size; ui.setGoal(n < all ? `Clues ${n} of ${all}. Sit down when you like.` : `All ${all} clues. Go and sit down.`); };
    goal();
    engine.setMode('walk'); engine.setInputEnabled(true);
    ui.hud({ clock: true, notebook: true, floor: true, nerves: true });
    audio.music('explore');

    if (this.opts.firstTime && plan.floor === 12) {
      const touch = matchMedia('(pointer: coarse)').matches;
      ui.say(touch ? 'Left thumb walks, right thumb looks. Tap things to read them.' : 'W A S D to walk, drag the mouse to look, E to read things.', 5200);
      setTimeout(() => { if (!hooks.sit) return; ui.say('The brass markers are clues. Find out what this meeting is about.', 4800); }, 5600);
    }
    let left = plan.explore, busy = false, near = false, focus: HotspotId | null = null;
    const used = new Set<HotspotId>();
    const label = (id: HotspotId) => holding.get(id)?.title ?? NAMES[id];
    const refresh = () => ui.prompt(busy ? null : near ? 'Sit down' : focus ? label(focus) : null);
    const off: (() => void)[] = [];
    await new Promise<void>((done) => {
      const finish = () => done();
      off.push(engine.on('hotspot:focus', (id) => { focus = id; refresh(); }));
      off.push(engine.on('seat:near', (n) => { near = n; refresh(); }));
      off.push(engine.on('seat:use', () => { if (!busy) finish(); }));
      off.push(engine.on('hotspot:use', async (id) => {
        if (busy) return;
        busy = true; refresh(); engine.setInputEnabled(false); engine.lookAt(id, 0.6);
        try {
          const clue = holding.get(id);
          if (clue) {
            audio.play('paper');
            const paper = canvas(1024, 768); ui.drawPaper(clue, paper);
            await ui.inspect(clue, paper);
            if (!this.clues.includes(clue)) { this.clues.push(clue); ui.notebook.write(clue); audio.play('sting.clue'); goal(); engine.setHotspots(spots, [...holding.keys()].filter((h) => !this.clues.includes(holding.get(h)!))); }
          } else if (id === 'coffee' && !used.has(id)) {
            audio.play('coffee'); this.sips++; this.nerves = clamp(this.nerves + 6);
            ui.say('You take a coffee. One more thing to sip when you need a second.');
          } else if (id === 'watercooler' && !used.has(id)) {
            audio.play('pour'); this.nerves = clamp(this.nerves - 15);
            ui.say('Cold water. Your shoulders come down about an inch.');
          } else ui.say(pick(FLAVOUR[id] ?? ['Nothing useful.'], this.r));
          used.add(id);
        } finally { busy = false; engine.lookAt(null); engine.setInputEnabled(true); refresh(); }
      }));
      let tick = 0;
      off.push(engine.onFrame((dt) => {
        if (busy) return;
        left -= dt; tick += dt;
        if (tick > 0.25) { tick = 0; ui.setClock(Math.max(0, left), 'until they start'); }
        if (left <= 0) { this.suspicion = clamp(this.suspicion + 8); ui.say('They have started without you.'); finish(); }
      }));
      hooks.sit = finish;
    });
    hooks.sit = null;
    off.forEach((f) => f());
    ui.prompt(null); ui.setClock(null); ui.setGoal(null); engine.setHotspots([]);
  }

  async sit() {
    const { engine, cast, ui, audio } = this.p;
    engine.setInputEnabled(false); engine.setMode('cinematic');
    audio.play('door');
    await engine.openBoardroom(true);
    cast.setPresent(EXECS);
    EXECS.forEach((e) => { cast.setMood(e, 'neutral'); cast.look(e, 'player'); });
    await engine.glideTo('player.seat', 2.2);
    audio.play('chair');
    engine.setMode('seated'); engine.setInputEnabled(true);
    ui.hud({ nerves: true, suspicion: true, notebook: true, floor: true });
    void engine.openBoardroom(false);
  }

  // -------------------------------------------------------------- the meeting
  /** true if they survived */
  async meeting(plan: FloorPlan, deck: Deck): Promise<boolean> {
    const { ui, cast, audio, engine } = this.p;
    this.usedDecks.push(deck.id);
    this.graded = [];
    audio.music('meeting');
    const questions = deck.questions.slice(0, plan.questions);
    let ownUsed = false, askUsed = false;
    this.showSlide(deck, 0);
    await wait(700);

    for (let i = 0; i < questions.length; i++) {
      // The last question of a first meeting is about something you said two minutes ago.
      if (i > 0 && i === questions.length - 1 && (this.opts.mode === 'daily' || (this.opts.mode === 'climb' && plan.floor === 12))) {
        const back = this.p.brain.followUp({ mode: this.opts.mode, floor: plan.floor, seed: this.opts.seed + i, claims: this.claims, answers: this.graded, taken: [questions[i - 1].exec], slide: questions[i].slide, clues: this.clues });
        if (back) questions[i] = back;
      }
      const q = questions[i];
      if (questions[i + 1] && i + 1 < questions.length - 1) void this.talk.prepare(questions[i + 1].exec, questions[i + 1].text, questions[i + 1].audio);
      if (plan.powerCutAt === i) { engine.lightning(); audio.play('thunder'); await wait(350); engine.powerCut(true); audio.play('power.down'); ui.say('The power goes out. Nobody moves. They ask anyway.', 3400); await wait(1900); }
      else this.showSlide(deck, q.slide);
      EXECS.forEach((e) => cast.look(e, e === q.exec ? 'player' : 'slide'));
      this.nerves = clamp(this.nerves + 3 + q.heat * 4);
      // Upstairs they start each question a little less sure of you.
      if (this.opts.mode === 'climb' && this.floorIndex < 4) this.suspicion = clamp(this.suspicion + this.floorIndex * 2.5);
      const asked = await this.talk.ask(q.exec, q.text, q.heat === 3 ? 'suspicious' : 'listening', q.audio);
      let asking = asked.done;
      EXECS.forEach((e) => { if (e !== q.exec) cast.look(e, 'player'); });

      // Once, early, everybody gets the feeling this game is about.
      if (this.opts.firstTime && plan.floor === 12 && i === 1) {
        asked.typed(); await asking; ui.caption(null, '');
        this.nerves = 97; audio.setSilence(0.9);
        ui.say('And there it is. Your mind goes completely blank.', 2600);
        await wait(1700);
        const quality = await ui.breathe((phase) => audio.play(phase === 'in' ? 'breath.in' : 'breath.out'), 1);
        audio.setSilence(0); this.nerves = clamp(58 - 22 * quality);
      }

      let finished = false;
      while (!finished) {
        const a = await this.listen(plan, q, { ownUsed, askUsed }, asking, asked.typed);
        asking = Promise.resolve();
        const input: AnswerInput = { mode: this.opts.mode, floor: plan.floor, deck, question: q, text: a.text, secondsToStart: a.start, secondsTotal: a.total, move: a.move, ownUsed, claims: this.claims, clues: this.clues, nerves: this.nerves, suspicion: this.suspicion, history: this.graded.map((g) => ({ question: g.question, answer: g.answer, grade: g.grade })) };
        // While the judge thinks, the room thinks too.
        cast.gesture(q.exec, 'lean');
        for (const e of EXECS) if (e !== q.exec) cast.gesture(e, this.r() < 0.5 ? 'write' : 'glance');
        const v = await this.p.brain.judge(input);
        if (a.move === 'askback') { askUsed = true; await this.react(v, false); continue; }
        if (a.move === 'own') ownUsed = true;
        this.answers.push(input);
        this.graded.push({ exec: q.exec, question: q.text, answer: input.text, grade: v.grade, why: v.why });
        // Even the kindest floor calls security when not one answer out of three made sense.
        if (this.graded.length >= 3 && this.graded.every((g) => g.grade === 'busted')) v.suspicion = 100;
        await this.react(v, true);
        finished = true;
        if (this.suspicion >= 100 && this.opts.mode !== 'right') {
          this.caughtBecause = v.contradiction?.line ?? v.why; this.caughtBy = v.reactions[0]?.exec ?? 'marjorie';
          return false;
        }
      }
      if (plan.powerCutAt === i) { engine.powerCut(false); audio.play('power.up'); }
    }
    return true;
  }

  showSlide(deck: Deck, index: number, quiet = false) {
    const { ui, engine, audio } = this.p;
    const i = Math.min(Math.max(0, index), deck.slides.length - 1);
    const c = canvas(1600, 900);
    ui.drawSlide(deck.slides[i], c, { deck: deck.title, index: i, total: deck.slides.length });
    engine.setSlide(c); if (!quiet) audio.play('projector');
  }

  private async react(v: Verdict, final: boolean) {
    const { cast, audio, ui } = this.p;
    if (final) { ui.stamp(v.grade, v.why); audio.play('stamp'); }
    // The higher you go, the less a wobble is forgiven. Floor 40 is kind.
    const strict = this.opts.mode === 'climb' && this.floorIndex < 4 ? 1 + this.floorIndex * 0.16 : 1;
    // Higher up they punish more and forgive less.
    this.suspicion = clamp(this.suspicion + (v.suspicion > 0 ? v.suspicion * strict : v.suspicion * (2 - strict)));
    this.nerves = clamp(this.nerves + v.nerves);
    const said = this.graded.at(-1)?.answer.trim() ?? '';
    // Something you made up is a better line than something you read off a wall.
    const recited = Math.max(0, ...this.clues.map((c) => echo(said, `${c.note} ${c.lines.join(' ')}`)));
    const score = (v.grade === 'smooth' ? 40 : 0) - v.suspicion + Math.min(12, said.split(/\s+/).length) - recited * 60;
    if (final && v.grade === 'smooth' && said.split(/\s+/).length > 3 && (score > this.bestScore || !this.bestLine)) { this.bestScore = score; this.bestLine = said.length > 110 ? `${said.slice(0, 107).replace(/\s+\S*$/, '')}...` : said; }
    if (v.contradiction) {
      audio.play('sting.contradiction');
      const c = this.claims.find((x) => x.id === v.contradiction!.claimId);
      if (c) c.status = 'contradicted';
      ui.notebook.contradict(v.contradiction.claimId, /Now: "(.+)"\.$/.exec(v.contradiction.line)?.[1]);
    } else if (final) audio.play(v.grade === 'smooth' ? 'sting.smooth' : 'sting.shaky');
    for (const c of v.claims) {
      const known = this.claims.find((x) => x.id === c.id);
      if (!known) { this.claims.push(c); ui.notebook.write(c); }
      else if (known.status !== 'contradicted') Object.assign(known, c);
    }
    const mood = v.grade === 'smooth' ? 'pleased' : v.grade === 'shaky' ? 'neutral' : 'suspicious';
    for (const e of EXECS) if (!v.reactions.some((r) => r.exec === e)) { cast.setMood(e, mood); cast.look(e, v.grade === 'smooth' ? 'player' : pick(EXECS, this.r)); }
    if (v.reactions[1]) void this.talk.prepare(v.reactions[1].exec, v.reactions[1].line);
    for (const r of v.reactions.slice(0, 2)) {
      if (v.grade === 'smooth') cast.gesture(r.exec, 'nod'); else if (v.grade === 'busted') cast.gesture(r.exec, 'leanback');
      await this.talk.say(r.exec, r.line, r.mood);
    }
  }

  /** Waits for an answer or a move. Silence hurts more the longer it lasts. */
  private listen(plan: FloorPlan, q: Question, used: { ownUsed: boolean; askUsed: boolean }, asking: Promise<void>, typedAlready: () => string): Promise<{ text: string; move?: MoveId; start: number; total: number }> {
    const { ui, engine, audio, brain, cast } = this.p;
    return new Promise((resolve) => {
      const moves = () => [
        { id: 'breathe' as MoveId, available: true },
        { id: 'sip' as MoveId, available: this.sips > 0 },
        { id: 'askback' as MoveId, available: !used.askUsed },
        { id: 'own' as MoveId, available: true },
      ];
      const box = ui.answer({ exec: q.exec, question: q.text, mic: brain.mic.available && ui.settings().mic, seconds: plan.silence, moves: moves(), firstTime: this.opts.firstTime && this.answers.length === 0 });
      ui.caption(null, '');
      const t0 = engine.now();
      let started = -1, silence = 0, warnings = 0, paused = false, micOn = false, over = false, bonus = 0, quietFor = 0, heard = false, speaking = true;
      void asking.then(() => { speaking = false; });
      const stop = engine.onFrame((dt) => {
        if (over) return;
        if (micOn) {
          const level = brain.mic.level(); box.setMicLevel(level);
          // Stop talking for two seconds and the answer goes in by itself, like in a real room.
          if (level > 0.16) { heard = true; quietFor = 0; } else if (heard && (quietFor += dt) > 2) void micOff();
        }
        // The pressure starts when they stop talking, not before.
        if (paused || (speaking && started < 0)) return;
        // Deleting everything you typed is silence again.
        const talking = started >= 0 && (micOn || box.text().trim() !== '');
        silence += talking ? 0 : dt;
        // Typing pauses the pressure, it does not remove it.
        if (talking && !micOn) silence += dt * 0.12;
        const v = Math.min(1, silence / (plan.silence + bonus));
        box.setSilence(v); audio.setSilence(v);
        if (!talking) this.nerves = clamp(this.nerves + dt * (0.6 + v * 2.2));
        if (this.nerves >= 100 && silence > 2) { void blank(); return; }
        if (v >= 1) {
          warnings++; silence = plan.silence * 0.45;
          this.suspicion = clamp(this.suspicion + 6);
          const e = pick(EXECS.filter((x) => x !== q.exec), this.r);
          audio.play('cough'); cast.look(e, q.exec); cast.gesture(e, 'glance');
          if (warnings >= 3) finish({ text: '' });
          else ui.say(warnings === 1 ? 'Somebody coughs.' : 'Somebody looks at the clock.');
        }
      });
      const finish = (a: { text: string; move?: MoveId }) => {
        if (over) return;
        over = true; stop(); if (speaking) this.talk.hush(); hooks.answer = null; hooks.move = null; box.setBusy(true); audio.setSilence(0);
        if (micOn) void brain.mic.stop().catch(() => '');
        const total = engine.now() - t0;
        box.close(); ui.caption(null, '');
        resolve({ ...a, start: started >= 0 ? started : total, total });
      };
      const breathe = async () => {
        paused = true;
        const quality = await ui.breathe((phase) => audio.play(phase === 'in' ? 'breath.in' : 'breath.out'));
        this.nerves = clamp(this.nerves - 12 - 26 * quality); silence = Math.min(plan.silence * 0.8, silence + 1.5);
        paused = false;
      };
      // Nerves hit the top: your mind goes blank and the only way back is to breathe.
      const blank = async () => {
        paused = true; this.nerves = 97; this.suspicion = clamp(this.suspicion + 8);
        ui.say('Your mind goes completely blank. Breathe.', 3000);
        await breathe(); this.nerves = Math.min(this.nerves, 72);
      };
      const move = (id: MoveId) => {
        if (over || paused) return;
        if (id === 'breathe') void breathe();
        else if (id === 'sip' && this.sips > 0) {
          this.sips--; bonus += 8; silence = Math.max(0, silence - 6); this.nerves = clamp(this.nerves - 5);
          audio.play('sip'); ui.say('You sip your water. Nobody can rush a person who is drinking.'); box.setMoves(moves());
        } else if (id === 'askback' && !used.askUsed) finish({ text: box.text().trim(), move: id });
        else if (id === 'own') finish({ text: box.text().trim(), move: id });
      };
      let typed = '';
      box.on('start', () => { if (started < 0) started = engine.now() - t0; if (speaking) this.talk.hush(); });
      box.on('submit', (text) => finish({ text: text.trim() }));
      box.on('move', move);
      const micOff = async () => {
        if (!micOn) return;
        micOn = false; box.setMic(false); box.setBusy(true);
        const t = (await brain.mic.stop().catch(() => typed)).trim();
        if (over) return;
        if (t && t !== '...') { box.setText(t); finish({ text: t }); return; }
        box.setBusy(false); box.setText(''); typed = '';
        ui.say('Nobody caught that. Try again, or type it.');
      };
      box.on('mic', async (on) => {
        if (!on) { void micOff(); return; }
        micOn = true; typed = ''; quietFor = 0; heard = false;
        await brain.mic.start((t) => { typed = t; box.setText(t); quietFor = 0; heard = true; if (started < 0 && t) started = engine.now() - t0; })
          .catch(() => { micOn = false; box.setMic(false); box.setText(''); ui.say('The microphone is not available. Typing works just as well.'); });
      });
      const early = typedAlready();
      if (early) box.setText(early);
      hooks.answer = (t) => { if (started < 0) started = engine.now() - t0; finish({ text: t }); };
      hooks.move = move;
    });
  }

  // -------------------------------------------------------------- how it ends
  async caughtScene() {
    const { engine, cast, audio, ui } = this.p;
    EXECS.forEach((e) => { cast.setMood(e, 'suspicious'); cast.look(e, 'player'); });
    audio.music('none'); audio.play('sting.caught');
    await this.talk.say('marjorie', pick(['Security, please.', 'Would somebody call downstairs.', 'I think we are finished here. Security.'], this.r), 'suspicious');
    ui.hud({});
    engine.setMode('cinematic'); audio.music('caught');
    await engine.dragOut();
  }

  async endingScene() {
    const { engine, cast, audio, ui } = this.p;
    audio.music('ending');
    this.nerves = 10; this.suspicion = 0;
    let arrived = false;
    for (const l of ENDING) {
      if (l.speaker === 'harlow' || l.speaker === 'narrator' || l.speaker === 'you') {
        // Harlow turns up in the doorway behind you, so four faces look past your shoulder.
        if (l.speaker === 'harlow') { if (!arrived) { arrived = true; audio.play('door'); void engine.openBoardroom(true); await wait(500); } EXECS.forEach((e) => cast.look(e, 'door')); engine.lookAt(null, 1.2); }
        if (l.speaker === 'narrator') { engine.lookAt('window', 3); await wait(900); }
        await this.talk.offstage(l.speaker, l.text, l.audio);
      } else await this.talk.say(l.speaker, l.text, l.mood ?? 'warm', { recorded: l.audio });
    }
    EXECS.forEach((e) => { cast.setMood(e, 'warm'); cast.gesture(e, 'laugh'); });
    engine.lookAt('window', 3); await wait(2600);
  }
}

/** Used by the browser tests and the demo capture to play the real game with scripted input. */
export const hooks: { sit: (() => void) | null; answer: ((t: string) => void) | null; move: ((m: MoveId) => void) | null } = { sit: null, answer: null, move: null };

export function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

const NAMES: Record<HotspotId, string> = {
  whiteboard: 'Whiteboard', printer: 'Printer tray', calendar: 'Wall calendar', stickynote: 'Sticky note', fridge: 'Fridge door', bin: 'Paper bin',
  phone: 'Desk phone', directory: 'Directory board', deskphoto: 'Framed photo', trophy: 'Trophy', coffee: 'Coffee machine', watercooler: 'Water cooler',
};
export const isGood = (g: Grade) => g === 'smooth';
