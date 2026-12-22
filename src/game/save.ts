import type { Grade } from '../contracts';

export interface Save {
  bestFloor: number;
  runs: number;
  seenIntro: boolean;
  daily: { date: string; grades: Grade[]; caught: boolean } | null;
  streak: number;
}
const KEY = 'wrong-meeting.v1';
const blank: Save = { bestFloor: 0, runs: 0, seenIntro: false, daily: null, streak: 0 };
let memory: Save | null = null;

export function load(): Save {
  if (memory) return memory;
  try { memory = { ...blank, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { memory = { ...blank }; }
  return memory!;
}
export function save(patch: Partial<Save>) {
  memory = { ...load(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* private window: progress lasts until the tab closes */ }
}

const FIRST_DAY = Date.UTC(2026, 11, 22);
export function today(d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
  const utc = Date.UTC(y, m, day);
  const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const yesterday = new Date(utc - 864e5).toISOString().slice(0, 10);
  return { key, yesterday, seed: y * 10000 + (m + 1) * 100 + day, number: Math.max(1, Math.round((utc - FIRST_DAY) / 864e5) + 1) };
}
