import type { Theme } from '../contracts';

export interface FloorPlan { floor: number; questions: number; explore: number; silence: number; theme: Theme; powerCutAt?: number }

/** The climb. Each floor is the same building seen on a worse night, until the last one. */
export const FLOORS: FloorPlan[] = [
  { floor: 12, questions: 3, explore: 45, silence: 15, theme: { id: 'rain', label: 'Blue hour, light rain', warm: 1, cool: 0.9, warmTint: '#ffd9a8', coolTint: '#8fb4e8', sky: { top: '#0d1a33', horizon: '#4a6a94', fog: '#2c4466' }, weather: 'rain', daylight: 0.12 } },
  { floor: 21, questions: 3, explore: 55, silence: 13, powerCutAt: 1, theme: { id: 'storm', label: 'Thunderstorm', warm: 0.62, cool: 0.85, warmTint: '#ffcf96', coolTint: '#8ea6c9', sky: { top: '#070b14', horizon: '#2a3648', fog: '#1a2433' }, weather: 'storm', daylight: 0 } },
  { floor: 30, questions: 4, explore: 55, silence: 12, theme: { id: 'snow', label: 'Snow, after nine', warm: 0.72, cool: 1.35, warmTint: '#ffd2a0', coolTint: '#a9c6ea', sky: { top: '#16233c', horizon: '#6b84a8', fog: '#4c617f' }, weather: 'snow', daylight: 0.05 } },
  { floor: 36, questions: 4, explore: 50, silence: 11, theme: { id: 'late', label: 'Three in the morning', warm: 0.46, cool: 0.7, warmTint: '#ffb066', coolTint: '#6f8fc4', sky: { top: '#03060d', horizon: '#141f38', fog: '#0b1322' }, weather: 'clear', daylight: 0 } },
  { floor: 40, questions: 3, explore: 75, silence: 18, theme: { id: 'dawn', label: 'Dawn', warm: 0.45, cool: 2.1, warmTint: '#ffe0b8', coolTint: '#ffc9a0', sky: { top: '#5f86b8', horizon: '#ffc48f', fog: '#e0a98a' }, weather: 'clear', daylight: 1 } },
];

export const DAILY_FLOOR = (seed: number): FloorPlan => ({ ...FLOORS[seed % 4], questions: 5, explore: 60, powerCutAt: undefined });
export const RIGHT_FLOOR: FloorPlan = { ...FLOORS[0], floor: 1, questions: 5, explore: 0, silence: 18 };
