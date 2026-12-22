import '@fontsource/special-elite/400.css';
import '@fontsource/caveat/500.css';
import '@fontsource/caveat/700.css';
import '@fontsource/libre-franklin/400.css';
import '@fontsource/libre-franklin/600.css';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/libre-caslon-display/400.css';
import './style.css';
import type { Ui, Speaker } from '../contracts';
import { el, button, NAMES, clamp01, keyed, touch } from './dom';
import { SettingsStore } from './settings';
import { Notebook } from './notebook';
import { Answer } from './answer';
import { Hud } from './hud';
import { breatheRing } from './breathe';
import { masthead, modal, titleScreen, inspectScreen, premiseScreen, caughtScreen, promotedScreen, endingScreen, dailyScreen, reportScreen } from './screens';
import { drawSlide } from './slides';
import { drawPaper } from './papers';

export function createUi(): Ui {
  const settings = new SettingsStore();
  const root = el('div', 'wm');
  const fadeLayer = el('div', 'wm-fade');
  const hud = new Hud();
  const notebook = new Notebook();
  const game = el('div', 'wm-game');
  const screens = el('div', 'wm-screens');
  const loadingBox = el('div', 'wm-loading');
  const promptBox = el('div', 'wm-prompt');
  const sayBox = el('div', 'wm-say-line');
  const captionBox = el('div', 'wm-caption');
  const lower = el('div', 'wm-lower', sayBox, promptBox, captionBox);
  const gear = button('wm-gear', keyed('Settings', 'Esc'), () => openSettings());
  sayBox.setAttribute('aria-live', 'polite');
  captionBox.setAttribute('aria-live', 'polite');
  sayBox.hidden = promptBox.hidden = captionBox.hidden = loadingBox.hidden = gear.hidden = true;
  notebook.tab.hidden = true;

  let title: ReturnType<typeof titleScreen> | null = null;
  const reveal = () => {
    if (loadingBox.hidden || loadingBox.classList.contains('gone')) return;
    loadingBox.classList.add('gone');
    setTimeout(() => { loadingBox.hidden = true; loadingBox.classList.remove('gone'); loadingBox.replaceChildren(); }, 900);
  };
  let answer: Answer | null = null;
  let settingsOpen: { done: (v: void) => void } | null = null;
  const stampBox = el('div', 'wm-grade');
  stampBox.setAttribute('aria-live', 'polite');
  stampBox.hidden = true;
  let stampTimer = 0;
  let sayTimer = 0;
  let inRun = false;
  const leave: (() => void)[] = [];
  let captionText: [Speaker | null, string] = [null, ''];

  function openSettings() {
    if (settingsOpen) return;
    const before = document.activeElement as HTMLElement | null;
    const m = modal<void>(screens, 'wm-settingsmodal', (done) => ({
      node: [settings.form(() => done(), inRun && leave.length ? () => { done(); for (const cb of leave) cb(); } : undefined)],
      keys: (e) => { if (e.key === 'Escape') { e.preventDefault(); done(); } },
    }));
    settingsOpen = m;
    void m.promise.then(() => { settingsOpen = null; before?.focus?.(); });
  }

  function applySettings() {
    const s = settings.value;
    root.classList.toggle('reduced', s.reducedMotion);
    hud.reduced = s.reducedMotion;
    renderCaption();
  }
  function renderCaption() {
    const [who, text] = captionText;
    captionBox.hidden = !settings.value.captions || !text;
    if (captionBox.hidden) return;
    const name = who ? NAMES[who] : '';
    captionBox.className = `wm-caption ${who ?? 'narrator'}`;
    captionBox.replaceChildren(name ? el('b', '', name) : '', el('span', '', text));
  }

  return {
    init(host) {
      root.append(fadeLayer, game, screens, loadingBox);
      game.append(hud.root, lower, ...notebook.elements(), gear, stampBox);
      host.append(root);
      // nothing behind an open sheet can be focused or clicked
      new MutationObserver(() => { game.inert = screens.childElementCount > 0; }).observe(screens, { childList: true });
      settings.on(applySettings);
      // keep the answer box above an on-screen keyboard
      const vv = window.visualViewport;
      vv?.addEventListener('resize', () => root.style.setProperty('--kb', `${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px`));
      applySettings();
      // canvases are painted synchronously later, so ask for the faces now
      for (const f of ['400 40px "Libre Franklin"', '800 40px "Libre Franklin"', '600 40px "Libre Franklin"', '400 40px "Libre Caslon Display"',
        '400 40px "Caveat"', '700 40px "Caveat"', '400 40px "Courier Prime"', '700 40px "Courier Prime"', '400 40px "Special Elite"']) {
        void document.fonts.load(f).catch(() => {});
      }
      window.addEventListener('keydown', (e) => {
        if (screens.childElementCount || (!loadingBox.hidden && !loadingBox.classList.contains('gone')) || root.querySelector('.wm-breathe')) return;
        if (e.key === 'Tab' && !notebook.tab.hidden) {
          e.preventDefault();
          if (!e.repeat) { notebook.toggle(); if (!notebook.isOpen) answer?.focus(); }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          if (notebook.isOpen) { notebook.toggle(false); answer?.focus(); }
          else openSettings();
        }
      });
    },

    loading(p, note) {
      if (p >= 1) { reveal(); return; }
      if (loadingBox.hidden || !loadingBox.firstChild) {
        // The same picture and lettering as the title, so the room seems to come into focus.
        loadingBox.replaceChildren(el('div', 'wm-loadsheet', masthead(),
          el('div', 'wm-loadrow', el('div', 'wm-paper wm-signin',
            el('div', 'wm-formhead', el('b', '', 'Visitor log'), el('span', '', 'Vantage & Pell')),
            el('h2', '', 'Signing you in'), el('div', 'wm-bar', el('i')), el('p', '')))));
        loadingBox.hidden = false;
      }
      loadingBox.querySelector<HTMLElement>('i')!.style.width = `${clamp01(p) * 100}%`;
      loadingBox.querySelector('.wm-signin p')!.textContent = note;
    },

    title(data) {
      title?.close();
      inRun = false;
      reveal();
      game.hidden = true;
      notebook.toggle(false);
      title = titleScreen(screens, data, openSettings);
      const p = title.promise;
      void p.then(() => { game.hidden = false; title = null; inRun = true; });
      return p;
    },
    hideTitle() {
      // the game may leave the title without a choice (deep links, capture)
      title?.close();
      title = null;
      inRun = true;
      game.hidden = false;
    },

    hud(parts) {
      hud.show(parts);
      if (Object.values(parts).some(Boolean)) inRun = true; // deep links skip the title
      if (parts.notebook !== undefined) {
        notebook.tab.hidden = !parts.notebook;
        if (!parts.notebook) notebook.toggle(false);
      }
      gear.hidden = false;
    },
    setNerves(v) { hud.setNerves(v); root.style.setProperty('--blur', `${Math.max(0, clamp01(v) - 0.55) * 4.5}px`); },
    setSuspicion(v) { hud.setSuspicion(v); },
    setFloor(floor, jobTitle) { hud.setFloor(floor, jobTitle); },
    setClock(seconds, label) { hud.setClock(seconds, label); },
    setGoal(text) { hud.setGoal(text); },
    onLeave(cb) { leave.push(cb); },
    prompt(text) {
      promptBox.hidden = !text;
      if (!text) return;
      const name = text.replace(/^E\s{2,}/, '');
      promptBox.replaceChildren(el('kbd', '', touch() ? 'Tap' : 'E'), el('span', '', name));
    },
    say(text, ms = 4200) {
      clearTimeout(sayTimer);
      sayBox.textContent = text;
      sayBox.hidden = !text;
      if (text && ms > 0) sayTimer = window.setTimeout(() => { sayBox.hidden = true; }, ms);
    },
    caption(speaker, text) { captionText = [speaker, text]; renderCaption(); },

    answer(opts) {
      answer?.close();
      const a = new Answer({ ...opts, mic: opts.mic && settings.value.mic }, () => { if (answer === a) { answer = null; game.classList.remove('answering'); } });
      answer = a;
      game.classList.add('answering');
      lower.append(a.root);
      return a;
    },
    breathe(onPhase?: (phase: 'in' | 'out') => void, rounds = 2) {
      notebook.toggle(false);
      // the box holds still while they breathe: no focus, no keys, no changes
      const ring = breatheRing(root, settings.value.reducedMotion, (p) => onPhase?.(p), rounds);
      answer?.freeze(true);
      return ring.then((v) => { answer?.freeze(false); return v; });
    },

    notebook: {
      set: (clues, claims) => notebook.set(clues, claims),
      write: (item) => notebook.write(item),
      contradict: (id, now) => notebook.contradict(id, now),
      toggle: (open) => notebook.toggle(open),
      get isOpen() { return notebook.isOpen; },
    },
    inspect: (clue, paper) => { notebook.toggle(false); return inspectScreen(screens, clue, paper); },
    premise: (deck, floor) => premiseScreen(screens, deck, floor),
    caught: (s) => caughtScreen(screens, s),
    promoted: (s, next) => promotedScreen(screens, s, next),
    ending: (s) => endingScreen(screens, s),
    dailyResult: (s, info) => dailyScreen(screens, s, info),
    report: (r, s) => reportScreen(screens, r, s),
    fade(to, seconds, colour = '#07090b') {
      fadeLayer.style.background = colour;
      fadeLayer.style.transition = `opacity ${Math.max(0, seconds)}s ease`;
      void fadeLayer.offsetWidth;
      fadeLayer.style.opacity = String(clamp01(to));
      return new Promise((r) => setTimeout(r, Math.max(0, seconds) * 1000));
    },

    stamp(grade, why) {
      clearTimeout(stampTimer);
      // a fresh node each time, so the thump plays again
      stampBox.replaceChildren(el('div', `wm-gradecard ${grade}`, el('b', '', grade), el('p', '', why)));
      stampBox.hidden = false;
      stampTimer = window.setTimeout(() => { stampBox.hidden = true; }, Math.min(4200, 2200 + why.length * 25));
    },
    drawSlide,
    drawPaper,
    settings: () => ({ ...settings.value }),
    onSettings: (cb) => settings.on(cb),
  };
}
