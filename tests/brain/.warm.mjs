import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { return s.startsWith('./_') && s.endsWith('.js') ? n(s.replace(/\.js$/, '.ts'), c) : n(s, c); } });
const { POST } = await import('../../api/meeting.ts');
const { POST: SAY } = await import('../../api/speak.ts');
const { slim } = await import('../../src/brain/index.ts');
const { inputs } = await import('./answers.ts');
const all = inputs(), req = (p, b) => new Request('http://localhost/' + p, { method: 'POST', headers: { host: 'localhost', 'content-type': 'application/json' }, body: JSON.stringify(b) });
for (const i of [3, 2, 9, 5]) {
  const t = performance.now(), r = await POST(req('api/meeting', slim(all[i].input))), j = await r.json(), a = performance.now() - t;
  const l = j.verdict?.reactions[0];
  let s = null; if (l && process.argv[2]) { const v = await SAY(req('api/speak', { exec: l.exec, text: l.line })); s = `${v.status} +${Math.round(performance.now() - t - a)}ms`; }
  console.log(all[i].label, r.status, Math.round(a) + 'ms', r.headers.get('x-by'), 'voice', s, j.verdict?.grade, l?.line);
}
