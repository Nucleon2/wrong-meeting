import type { Settings } from '../contracts';
import { el, button, keyed } from './dom';

const KEY = 'wrong-meeting.settings';
const defaults = (): Settings => ({
  volume: 0.8, music: 0.6, voices: true, captions: true,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, quality: 'auto', mic: true,
});

export class SettingsStore {
  value: Settings = defaults();
  private cbs: ((s: Settings) => void)[] = [];
  constructor() {
    try { Object.assign(this.value, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* keep defaults */ }
  }
  on(cb: (s: Settings) => void) { this.cbs.push(cb); }
  set<K extends keyof Settings>(k: K, v: Settings[K]) {
    this.value = { ...this.value, [k]: v };
    try { localStorage.setItem(KEY, JSON.stringify(this.value)); } catch { /* private mode */ }
    for (const cb of this.cbs) cb(this.value);
  }
  /** The form itself: a facilities request slip. */
  form(close: () => void, leave?: () => void): HTMLElement {
    const s = this.value;
    const row = (label: string, ctl: HTMLElement) => el('label', 'wm-row', el('span', '', label), ctl);
    const range = (k: 'volume' | 'music') => {
      const i = el('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(s[k]);
      i.addEventListener('input', () => this.set(k, Number(i.value)));
      return i;
    };
    const check = (k: 'voices' | 'captions' | 'reducedMotion' | 'mic') => {
      const i = el('input'); i.type = 'checkbox'; i.checked = s[k];
      i.addEventListener('change', () => this.set(k, i.checked));
      return i;
    };
    const q = el('select');
    for (const v of ['auto', 'low', 'medium', 'high'] as const) {
      const o = el('option', '', v[0].toUpperCase() + v.slice(1)); o.value = v; o.selected = s.quality === v; q.append(o);
    }
    q.addEventListener('change', () => this.set('quality', q.value as Settings['quality']));
    return el('div', 'wm-paper wm-form wm-settings',
      el('div', 'wm-formhead', el('b', '', 'Facilities request'), el('span', '', 'Form VP-7 · Settings')),
      row('Volume', range('volume')), row('Music', range('music')), row('Spoken voices', check('voices')),
      row('Captions', check('captions')), row('Reduced motion', check('reducedMotion')),
      row('Picture quality', q), row('Microphone', check('mic')),
      button('wm-btn', keyed('Done', 'Esc'), close),
      leave ? button('wm-btn ghost', 'Leave the building', leave) : '');
  }
}
