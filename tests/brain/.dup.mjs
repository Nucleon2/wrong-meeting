import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { return s.startsWith('./_') && s.endsWith('.js') ? n(s.replace(/\.js$/, '.ts'), c) : n(s, c); } });
const { POST } = await import('../../api/speak.ts');
for (let i = 0; i < 2; i++) { const t = performance.now(); const r = await POST(new Request('http://localhost/api/speak', { method: 'POST', headers: { host: 'localhost' }, body: JSON.stringify({ exec: 'colin', text: 'Can we keep this one?' }) })); console.log(r.status, r.headers.get('x-again'), (await r.arrayBuffer()).byteLength, Math.round(performance.now() - t) + 'ms'); }
