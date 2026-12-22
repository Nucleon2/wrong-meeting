/**
 * Plays the brain in a real browser against a running server: health, decks, judging, voices, and a spoken answer through a pretend microphone.
 *   node tests/brain/browser.mjs [http://localhost:5185] [speech.wav]
 */
import { chromium } from 'playwright';
const base = process.argv[2] ?? 'http://localhost:5185', wav = process.argv[3];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(wav ? [`--use-file-for-fake-audio-capture=${wav}`] : [])] });
const page = await (await browser.newContext({ permissions: ['microphone'] })).newPage();
page.on('console', (m) => console.log('  page:', m.type(), m.text().slice(0, 200)));
page.on('pageerror', (e) => console.log('  page error:', e.message.slice(0, 300)));
page.on('response', (r) => { if (r.url().includes('/api/')) console.log('  net:', r.request().method(), r.url().replace(base, ''), r.status(), r.headers()['x-by'] ?? ''); });
await page.goto(`${base}/src/content/voices.ts`);
const out = await page.evaluate(async (speak) => {
  const log = [];
  const { createBrain } = await import('/src/brain/index.ts');
  const brain = createBrain();
  log.push(['init', await brain.init()]);
  const deck = await brain.getDeck({ mode: 'climb', floor: 21, seed: 4, claims: [{ id: 'c12.a', text: "I've been in the Zurich office for nine years", topic: 'office', value: 'zurich', kind: 'identity', floor: 12, status: 'standing' }], usedDeckIds: [] });
  log.push(['deck', deck.id, deck.questions.map((q) => `${q.exec}: ${q.text} ${q.audio ?? '(live voice)'}`)]);
  const play = async (text) => {
    const question = deck.questions[1], t = performance.now();
    const v = await brain.judge({ mode: 'climb', floor: 21, deck, question, text, secondsToStart: 1, secondsTotal: 6, claims: [], clues: [], nerves: 20, suspicion: 20, history: [], ownUsed: false });
    const judged = Math.round(performance.now() - t), r = v.reactions[0];
    const voice = await brain.voice(r.exec, r.line);
    log.push(['answer', text, v.source, v.grade, `${r.exec}: ${r.line}`, v.why, `judged ${judged}ms, voice ${Math.round(performance.now() - t)}ms`, voice instanceof Blob ? `blob ${voice.size}` : voice]);
  };
  await play('We have thirty of them and I would keep exactly two, the ones with cake.');
  await play('I have been to Paris only once, and the biscuits there answer to nobody.');
  await play('');
  if (!speak) { const mine = await brain.getDeck({ mode: 'right', floor: 12, seed: 9, topic: 'My talk about why our bakery should open at five in the morning', claims: [], usedDeckIds: [] });
  log.push(['right', mine.source, mine.title, mine.questions.map((q) => `${q.exec}: ${q.text}`)]); }
  if (speak) {
    const seen = [];
    await brain.mic.start((t) => seen.push(t));
    let peak = 0; const t0 = performance.now();
    while (performance.now() - t0 < 4500) { peak = Math.max(peak, brain.mic.level()); await new Promise((r) => setTimeout(r, 50)); }
    const t1 = performance.now(), heard = await brain.mic.stop();
    await brain.mic.start(() => {});
    await new Promise((r) => setTimeout(r, 4500));
    void brain.mic.stop();
    const input = { mode: 'climb', floor: 21, deck, question: deck.questions[0], text: '...', secondsToStart: 1, secondsTotal: 6, claims: [], clues: [], nerves: 20, suspicion: 20, history: [], ownUsed: false };
    const v = await brain.judge(input);
    log.push(['sent too early', input.text, v.grade, v.reactions[0].line]);
    log.push(['mic', { heard, peak: +peak.toFixed(2), stopTook: Math.round(performance.now() - t1), seen: seen.slice(-4) }]);
  }
  return log;
}, !!wav).catch((e) => [['FAILED', e.message]]);
for (const l of out) console.log(JSON.stringify(l, null, 1));
await browser.close();
