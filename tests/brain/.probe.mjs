import { generateText, gateway } from 'ai';
import { readFileSync } from 'node:fs';
console.log('credits', JSON.stringify(await gateway.getCredits()));
const d = JSON.parse(readFileSync('/tmp/claude-1000/s/610517445920/scratchpad/models.json')).data;
const c = d.filter((m) => m.type === 'language' && !/batch|image|guard|safeguard|translate|mt2|scaledown|legal|fin$|sante|coder|codex|codestral|sonar/.test(m.id) && Number(m.pricing?.input ?? 9) <= 0.65e-6 && Number(m.pricing?.output ?? 9) <= 3.01e-6).map((m) => m.id);
console.log(c.length, 'candidates');
const ok = [], other = [];
let i = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (i < c.length) {
    const model = c[i++]; const t = performance.now();
    try { await generateText({ model, prompt: 'Say ok.', maxOutputTokens: 16, reasoning: 'none', maxRetries: 0, abortSignal: AbortSignal.timeout(9000) }); ok.push([model, Math.round(performance.now() - t)]); }
    catch (e) { const m = String(e.message); if (!/Free tier users do not/.test(m)) other.push([model, m.slice(0, 110)]); }
  }
}));
console.log('WORK', ok.sort((a, b) => a[1] - b[1]).map((x) => x.join(' ')).join('\n     '));
console.log('OTHER', other.map((x) => x.join(' :: ')).join('\n     '));
console.log('credits', JSON.stringify(await gateway.getCredits()));
