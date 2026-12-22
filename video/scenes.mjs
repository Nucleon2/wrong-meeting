// The takes named in shots.md, played on the real game with real keys.   node video/capture.mjs video/scenes.mjs
// ONLY=meeting,title re-records some of them. Marks are what edit.mjs cuts to.
// Recording is paused while the camera is moved next to a prop; nothing is staged on screen.
const Q = (s) => `!!document.querySelector('${s}')`;
const ANSWER = Q('.wm-answer:not(.busy)');
const SAVE = { bestFloor: 30, runs: 3, seenIntro: true, daily: null, streak: 2 };
const base = { audioSeconds: 300, save: SAVE, settings: { music: 0 } };
const TOPIC = 'My presentation on flood maps, Monday at nine';
const CLAIM = 'We sell calm. Last year we calmed down four hundred offices, mostly with plants.';
const SWAN = 'A swan took them. I saw it on the third floor with a trolley.';

const title = async (d) => { await d.skipUntil(Q('.wm-title'), 120); await d.tapSounds(); await d.skipUntil('true', 1); await d.wait(0.5); }; // sheets ignore keys for their first 250 ms
const key = async (d, k) => { await d.page.keyboard.press(k); };
/** through the memo to the first answer box; records from the meeting if rec */
async function toMeeting(d, { rec = false } = {}) {
  await d.skipUntil(Q('.wm-premise'), 120); await d.tapSounds(); await d.skipUntil('true', 1); await key(d, 'Enter');
  await d.skipUntil(`window.__wm.game.state === 'meeting' || !!window.__wm.hooks.sit`, 90);
  await d.eval(() => window.__wm.hooks.sit?.());
  await d.skipUntil(`window.__wm.game.state === 'meeting'`, 90);
  if (rec) await d.rec();
}
async function answer(d, text, { cps = 22 } = {}) {
  await d.until(ANSWER, 90);
  await d.type(text, cps); await d.wait(0.4); await key(d, 'Enter'); await d.wait(0.2);
}
const scene = (name, url, run) => ({ ...base, name, url, run });

const state = (x) => `window.__wm.game.state === '${x}'`;
const sayLine = (re) => `${re}.test(document.querySelector('.wm-say-line:not([hidden])')?.textContent ?? '')`;
/** play the breathing ring properly: hold space on "in", let go on "out" */
async function breatheThrough(d) {
  let down = false;
  for (let i = 0; i < 260; i++) {
    const w = await d.eval(() => document.querySelector('.wm-breathe b')?.textContent ?? null);
    if (w === null) break;
    if (w.includes('in') !== down) { down = w.includes('in'); await d.page.keyboard[down ? 'down' : 'up']('Space'); }
    await d.wait(0.1);
  }
  if (down) await d.page.keyboard.up('Space');
}

const all = [
  scene('title', '', async (d) => { await title(d); await d.skipUntil('true', 2); await d.wait(2); await d.rec(); d.mark('badge'); await d.wait(8); }),

  scene('arrive', '', async (d) => {
    await title(d); await key(d, '1');
    await d.skipUntil(Q('.wm-premise'), 120); await d.wait(0.6); await d.rec(); d.mark('memo'); await d.wait(3.5); await key(d, 'Enter'); await d.wait(4.4); d.mark('lift'); await d.wait(5);
  }),

  scene('explore', '?mode=climb&seed=7', async (d) => {
    await d.skipUntil(Q('.wm-premise'), 120); await d.tapSounds(); await d.skipUntil('true', 1); await key(d, 'Enter');
    await d.skipUntil(state('explore'), 60);
    await d.rec(); d.mark('walk'); await d.hold('KeyW', 5);
    await d.cut();
    // stand in front of the first prop that gives a prompt
    let found = null;
    for (const id of ['printer', 'whiteboard', 'stickynote', 'calendar', 'fridge', 'bin', 'phone', 'directory', 'deskphoto', 'trophy']) {
      await d.eval((id) => window.__wm.engine.teleport(id), id);
      for (let i = 0; i < 7; i++) await d.skipUntil('true', 1);
      if (await d.eval(() => !!document.querySelector('.wm-prompt:not([hidden])'))) {
        await d.rec(); d.mark('prop'); await d.wait(1.6); await key(d, 'KeyE'); await d.wait(1);
        if (await d.eval(() => !!document.querySelector('.wm-inspect'))) { found = id; break; }
        await d.cut();
      }
    }
    if (!found) throw new Error('no prop opened a paper');
    d.mark('paper'); await d.wait(3); await key(d, 'KeyE'); await d.wait(0.6); await key(d, 'Tab'); d.mark('notebook'); await d.wait(3.5);
  }),

  // ONE MEETING, told in order (floor 12, seed 9): the claim, the reply in her own voice, the quote back, the letter.
  scene('story', '?mode=climb&noexplore&seed=9', async (d) => {
    const caption = `(document.querySelector('.wm-caption:not([hidden])')?.textContent ?? '')`;
    await toMeeting(d, { rec: true }); d.mark('open');
    await d.until(ANSWER, 60); await d.wait(0.8);
    d.mark('typing'); await d.type(CLAIM, 24); await d.wait(0.7); d.mark('typed'); await key(d, 'Enter');
    await d.until(Q('.wm-gradecard'), 60); d.mark('verdict');
    await d.until(`${caption} !== ''`, 30); d.mark('reply');
    const said = await d.eval(() => document.querySelector('.wm-caption:not([hidden])').textContent);
    await d.until(`${caption} !== ${JSON.stringify(said)}`, 30); d.mark('replyEnd'); d.log.reply = said;
    await d.wait(0.3); await d.cut();
    await d.skipUntil(ANSWER, 90); await answer(d, SWAN, { cps: 60 });
    await d.skipUntil(`!document.querySelector('.wm-answer:not(.busy)')`, 30);
    await d.skipUntil(`/["\u201c]/.test(document.querySelector('.wm-answer:not(.busy) .wm-q span')?.textContent ?? '')`, 120);
    const q = await d.eval(() => document.querySelector('.wm-q span').textContent); d.log.quote = q;
    if (!/calmed down/i.test(q)) throw new Error('the quote back is not the calm line: ' + q);
    await d.rec(); d.mark('quote'); await d.wait(6); await d.cut();
    await answer(d, 'I don\u2019t know, I\u2019ll find out by Friday.', { cps: 60 });
    await d.skipUntil(Q('.wm-result'), 150);
    if (!await d.eval(() => !!document.querySelector('.wm-promoted'))) throw new Error('did not get promoted');
    await d.rec(); d.mark('letter'); await d.wait(4); await d.cut(); await key(d, 'Enter');
    await d.skipUntil(Q('.wm-premise'), 120); await key(d, 'Enter'); await d.skipUntil('true', 1); await d.rec(); d.mark('up'); await d.wait(6);
  }),

  // four of them looking at you, and nobody types
  scene('meeting', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d, { rec: true }); d.mark('question');
    await d.until(ANSWER, 60); await d.wait(2); d.mark('silence'); await d.wait(7);
  }),

  // the scripted blackout of a first-ever floor 12, on question two
  { ...scene('blank', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d);
    await d.skipUntil(ANSWER, 60); await answer(d, 'The first thing I would fix is how long customers wait for a reply.', { cps: 60 });
    await d.skipUntil(sayLine('/completely blank/'), 90);
    await d.rec(); d.mark('blank'); await d.until(Q('.wm-breathe'), 20); d.mark('ring'); await breatheThrough(d); await d.wait(1);
  }), save: { ...SAVE, seenIntro: false } },

  // they quote you back: the last question is built from what you said
  scene('quoted', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d);
    await d.skipUntil(ANSWER, 60); await answer(d, 'I run the night desk, and we answer four hundred customers every week.', { cps: 60 });
    await d.skipUntil(`!document.querySelector('.wm-answer') || !!document.querySelector('.wm-answer.busy')`, 30);
    await d.skipUntil(ANSWER, 90); await answer(d, 'I would move the Tuesday report to Friday, so the phones get answered first.', { cps: 60 });
    await d.skipUntil(`!document.querySelector('.wm-answer') || !!document.querySelector('.wm-answer.busy')`, 30);
    await d.skipUntil(`/["\u201c]/.test(document.querySelector('.wm-answer:not(.busy) .wm-q span')?.textContent ?? '')`, 90);
    await d.rec(); d.mark('quote'); await d.wait(7);
  }),

  scene('contradict', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d);
    await d.skipUntil(ANSWER, 60); await d.rec();
    await answer(d, 'I am from the Zurich office.', { cps: 60 }); d.mark('claim');
    await d.until(Q('.wm-peek.show'), 45); d.mark('written'); await d.wait(3); await d.cut(); await d.skipUntil(ANSWER, 90); await d.rec();
    await answer(d, 'As I said, I am from the Singapore office.', { cps: 60 });
    await d.until(Q('.wm-peek.bad.show'), 45); d.mark('noticed'); await d.wait(7);
  }),

  scene('nerves', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d); await d.skipUntil(`window.__wm.game.run.nerves > 68`, 90);
    await d.rec(); d.mark('closing'); await d.wait(6);
  }),

  scene('moves', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d); await d.skipUntil(ANSWER, 60); await d.skipUntil(`window.__wm.game.run.nerves > 55`, 40);
    await d.rec(); await d.wait(0.5); await key(d, 'F1'); await d.until(Q('.wm-breathe'), 10); d.mark('breathe'); await breatheThrough(d);
    await d.wait(0.6); d.mark('sip'); await key(d, 'F2'); await d.wait(3);
    d.mark('askback'); await key(d, 'F3'); await d.wait(5);
    await d.until(ANSWER, 60); await d.wait(0.3); d.mark('own'); await d.type('I don\u2019t know. I\u2019ll find out.', 26); await d.wait(0.8); await key(d, 'F4'); d.mark('owned'); await d.wait(6);
  }),

  // Three bad answers alone only reach about 80 of 100, so the take plays it as a person who freezes: two silences
  // (a cough, a look at the clock) and then nonsense. All real input, no hooks.
  scene('caught', '?mode=climb&noexplore&seed=7', async (d) => {
    await toMeeting(d);
    const over = `['after', 'caught', 'promoted'].includes(window.__wm.game.state)`;
    for (let i = 0; i < 6; i++) {
      await d.skipUntil(`${ANSWER} || ${over}`, 150);
      if (await d.eval(over)) break;
      await d.skipUntil(`/clock/.test(document.querySelector('.wm-say-line:not([hidden])')?.textContent ?? '') || ${over}`, 90);
      if (await d.eval(() => window.__wm.game.run.suspicion > 55)) await d.rec();
      await answer(d, ['banana', 'purple', 'um, I dunno, like, whatever'][i % 3]);
      await d.wait(0.3);
    }
    if (await d.eval(() => window.__wm.game.state === 'promoted')) throw new Error('survived: not caught');
    await d.rec();
    await d.until(`/security|downstairs/i.test(document.querySelector('.wm-caption:not([hidden])')?.textContent ?? '')`, 60); d.mark('drag');
    await d.until(`!/security/i.test(document.querySelector('.wm-caption:not([hidden])')?.textContent ?? '')`, 20); d.mark('dragEnd');
    await d.until(Q('.wm-result'), 60); d.mark('report'); await d.wait(5);
  }),

  scene('modes', '', async (d) => {
    await title(d); await d.skipUntil('true', 2); await d.wait(2); await d.rec();
    await d.page.locator('.wm-choice').nth(1).focus(); d.mark('daily'); await d.wait(3.5);
    await key(d, '3'); await d.wait(0.6); d.mark('topic'); await d.type(TOPIC, 22); await d.wait(0.8); await key(d, 'Enter');
    await d.cut(); await d.skipUntil(Q('.wm-premise'), 120); await key(d, 'Enter');
    await d.skipUntil(`window.__wm.game.state === 'meeting'`, 90); await d.rec(); d.mark('question'); await d.wait(9);
  }),

  scene('ending', '?mode=climb&floor=40&noexplore&seed=7', async (d) => {
    await toMeeting(d);
    for (let i = 0; i < 6; i++) {
      await d.skipUntil(`${ANSWER} || window.__wm.game.state === 'ending'`, 150);
      if (await d.eval(() => window.__wm.game.state === 'ending')) break;
      await answer(d, 'I do not know yet. I would rather say so than make it up, and I will find out.', { cps: 60 });
    }
    await d.rec(); d.mark('admit'); await d.wait(25);
  }),
];
const only = process.env.ONLY?.split(',');
export default only ? all.filter((s) => only.includes(s.name)) : all;
