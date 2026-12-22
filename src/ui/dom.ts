/** Tiny DOM helpers. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k != null) e.append(k);
  return e;
}
export function button(cls: string, label: string | Node, onClick: () => void): HTMLButtonElement {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}
export const NAMES = { marjorie: 'Marjorie', dale: 'Dale', anika: 'Anika', colin: 'Colin', you: 'You', narrator: '', harlow: 'J. Harlow' } as const;
export const MOVES = [
  { id: 'breathe', label: 'Breathe', hint: 'calm your nerves' },
  { id: 'sip', label: 'Sip water', hint: 'buy some time' },
  { id: 'askback', label: 'Ask it back', hint: 'turn the question round' },
  { id: 'own', label: 'Own it', hint: 'say you don’t know yet' },
] as const;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v || 0));
export function typing(t: EventTarget | null): boolean {
  return t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && (t.type === 'text' || t.type === 'search'));
}
/** True on phones and tablets: no keys to mention, no keyboard popping up by itself. */
export const touch = () => matchMedia('(pointer: coarse)').matches;
/** "Try again" + " (Enter)", without the second part where there are no keys. */
export const keyed = (label: string, key: string) => (touch() ? label : `${label} (${key})`);
