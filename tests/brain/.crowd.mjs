import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { return s.startsWith('./_') && s.endsWith('.js') ? n(s.replace(/\.js$/, '.ts'), c) : n(s, c); } });
const { POST } = await import('../../api/meeting.ts');
const { slim } = await import('../../src/brain/index.ts');
const { inputs } = await import('./answers.ts');
const all = inputs(), by = {}; const ts = [];
await Promise.all(Array.from({ length: 24 }, async (_, i) => {
  await new Promise((r) => setTimeout(r, i * 400));
  const t = performance.now(), r = await POST(new Request('http://localhost/api/meeting', { method: 'POST', headers: { host: 'localhost' }, body: JSON.stringify(slim(all[i % all.length].input)) }));
  const ms = Math.round(performance.now() - t); await r.json(); const k = `${r.status} ${r.headers.get('x-by') ?? ''}`; (by[k] ??= []).push(ms);
}));
console.log(by);
