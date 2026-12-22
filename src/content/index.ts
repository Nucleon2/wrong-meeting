import type { Deck, HotspotId } from '../contracts.ts';
import type { Meeting, WrittenQuestion } from './types.ts';
import { FLOOR_12 } from './floor12.ts';
import { FLOOR_21 } from './floor21.ts';
import { FLOOR_30 } from './floor30.ts';
import { FLOOR_36 } from './floor36.ts';
import { FLOOR_40, ENDING as CLOSING } from './floor40.ts';
import { recordingOf } from './voiced.ts';

/** The last lines of the game, with their recordings. */
export const ENDING = CLOSING.map((l) => { const audio = recordingOf(l.speaker, l.text); return audio ? { ...l, audio } : l; });
export type { Meeting, WrittenQuestion };

export const FLOORS = [12, 21, 30, 36, 40] as const;
/** how many questions the game asks on each floor */
export const ASKED: Record<number, number> = { 12: 3, 21: 3, 30: 4, 36: 4, 40: 3 };

export const MEETINGS: Meeting[] = [...FLOOR_12, ...FLOOR_21, ...FLOOR_30, ...FLOOR_36];
export const LAST_MEETING: Meeting = FLOOR_40;

const byId = new Map<string, WrittenQuestion>();
for (const m of [...MEETINGS, LAST_MEETING]) for (const q of m.questions) byId.set(q.id, q);
/** finds the written notes for a question even if the game copied the object */
export function notesFor(id: string): WrittenQuestion | undefined {
  return byId.get(id);
}

export function nearestFloor(floor: number): number {
  return FLOORS.reduce((a, b) => (Math.abs(b - floor) < Math.abs(a - floor) ? b : a));
}
export function meetingsFor(floor: number): Meeting[] {
  const f = nearestFloor(floor);
  return f === 40 ? [LAST_MEETING] : MEETINGS.filter((m) => m.floor === f);
}
export function cloneDeck<T extends Deck>(d: T): T {
  return JSON.parse(JSON.stringify(d)) as T;
}

/** Said when a spot holds nothing useful this time. */
export const FLAVOUR: Partial<Record<HotspotId, string[]>> = {
  whiteboard: ['It says "PARKING LOT" and then nothing. It has said that for years.', 'Someone drew an arrow. It points at another arrow.', 'Wiped clean, except for the word "why".'],
  printer: ['One blank page, still warm.', 'It wants cyan. It is printing in black. It wants cyan.', 'Forty copies of a cat. Forty-first is loading.'],
  calendar: ['Every Friday is circled. Nothing is written on any of them.', 'Somebody has booked the whole of March to "catch up".', 'It is last year\'s. The dates are close enough.'],
  stickynote: ['"Password is same as before." Before what?', 'It says "ring back". It doesn\'t say who.', 'A smiley face. It isn\'t helping.'],
  fridge: ['One yoghurt, labelled. The label is a threat.', 'Oat milk, whole milk, and something that used to be milk.', 'A sandwich with a name on it. The name has been crossed out and replaced.'],
  bin: ['Four coffee cups and a business plan.', 'Somebody threw away a perfectly good motivational book.', 'Just an apple core. One bite.'],
  phone: ['No messages. It seems relieved.', 'You lift it. Someone is already breathing. You put it down.', 'The speed dial says "Mum", "Mum mobile", "Legal".'],
  directory: ['Four people here have the title "Lead". Nobody has "Follow".', 'You look for Harlow. Harlow is listed. Harlow has a better office than you.', 'Ext. 100: Reception. Ext. 101: also Reception.'],
  deskphoto: ['A family, smiling. It\'s the one that came with the frame.', 'Somebody\'s dog, in a tie. He looks more senior than you.', 'A framed photo of this desk.'],
  trophy: ['"Most Improved, 1998." No name.', 'Second place. There were two teams.', 'It\'s hollow. There are mints in it.'],
  coffee: ['It offers you eleven drinks. They all come out the same.', 'It says "descale me". So do you, in a way.', 'The good cup is gone. The good cup is always gone.'],
  watercooler: ['It gulps when you walk past. You gulp back.', 'Two people were talking here. They have stopped.', 'The cups are cone-shaped, so you can never put one down and leave.'],
};

/** In order. One for every question survived, near enough. */
export const JOB_TITLES: string[] = [
  'Visitor',
  'Visitor (Returning)',
  'Consultant',
  'Senior Consultant, Staplers',
  'Interim Head of Something',
  'Head of Something',
  'Deputy Director, Next Steps',
  'Director of Circling Back',
  'Regional Director, This Region',
  'Vice President, Tuesdays',
  'Senior Vice President, Most Days',
  'Global Head of Local',
  'Chief of Staff to the Chief of Staff',
  'Chief Alignment Officer',
  'Chief Officer Officer',
  'Executive Vice Chair (Swivel)',
  'President of the Other Company',
  'Acting God-Emperor, Facilities',
  'Chair of the Chairs',
  'J. Harlow',
];
