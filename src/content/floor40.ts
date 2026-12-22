import type { Mood, Speaker } from '../contracts.ts';
import { meeting } from './types.ts';

/** Floor 40, dawn. The questions are kind. Every answer is met with somebody admitting they are winging it too. */
export const FLOOR_40 = meeting({
  id: 'aob', floor: 40, title: 'Any Other Business',
  youAre: 'J. Harlow, as far as anyone knows',
  premise: 'The top floor. It is getting light. There is one item on the agenda, and it is you.',
  slides: [
    { kind: 'title', title: 'Any Other Business', subtitle: 'There is no deck for this one', footer: 'Vantage & Pell | Floor 40' },
    { kind: 'pie', title: 'People here who know what they are doing', labels: ['Think everyone else does', 'Do'], values: [100, 0], unit: '%', callout: 'n = everybody' },
    { kind: 'quote', quote: 'I thought it was just me.', by: 'All 180 exit interviews' },
    { kind: 'bullets', title: 'Actions', bullets: ['Go home', 'Sleep', 'Come back, or don\'t'], footnote: 'Owner: everyone' },
  ],
  clues: [
    ['marj', 'deskphoto', 'Framed photo', ['M. Voss, first day', '1986', 'Wrong building.', 'Stayed.'], 'Marjorie came to the wrong building on her first day. She stayed.', ['wrong building', '1986', 'marjorie']],
    ['colin', 'bin', 'Waste paper bin', ['Search history, printed:', '"what is EBITDA"', '"what is EBITDA simple"', 'C. Webb, 2:14am'], 'Colin still looks up what EBITDA means.', ['ebitda', 'colin']],
    ['anika', 'stickynote', 'Sticky note, inside a drawer', ['If they ask, say', '"the data is early".', 'It is always early.', 'A.'], 'Anika says "the data is early" when she does not know.', ['early', 'data']],
  ],
  questions: [
    ['colin', 1, 1, 'No numbers tonight. When you walked in here, that first morning, how did you feel?', 'Anything honest.',
      { topic: 'first-day', owe: 'how I felt', on: ['scared', 'nervous', 'lost', 'fraud', 'sick', 'terrified', 'fine', 'alone', 'felt', 'wrong'],
        give: 'I\'ll go first, then. I was sick in a bin. It was my interview. They hired me on the spot.',
        hit: ['I still look up what EBITDA means. Every month. I\'ve been finance director for eleven years.'],
        ok: ['I still look up what EBITDA means. Every month. I\'ve been finance director for eleven years.', 'Same. I nod at the spreadsheet until people leave. I\'ve no idea what half of it does.'],
        meh: ['I\'d have said that too. Truth is, I nod at the spreadsheet until everyone leaves.'],
        bad: ['It\'s all right. I couldn\'t say it either. I practise "good morning" in the car.'] }],
    ['anika', 1, 2, 'Is there anything you told us, on the way up, that you\'d like to take back?', 'A confession, or a proud no.',
      { topic: 'take-back', owe: 'what I would take back', on: ['no', 'yes', 'all', 'everything', 'sorry', 'lied', 'zurich', 'nothing', 'made'],
        give: 'I\'ll start. "The data is early." It has been early for nine years. I say it when I don\'t know.',
        hit: ['I say "the data is early" when I don\'t know. It\'s been early for nine years.'],
        ok: ['I say "the data is early" when I don\'t know. It\'s been early for nine years.', 'Thank you. My pencil has no lead in it. I just find people trust a pencil.'],
        meh: ['Then I\'ll be specific for both of us. My glasses are plain glass.'],
        bad: ['Quite. I\'ve never known what to say in here. That\'s why I ask the questions.'] }],
    ['marjorie', 1, 0, 'Last one. Do you know what you\'re doing?', 'Anything at all. "No" is the best answer in the game.',
      { topic: 'know', owe: 'whether I know what I am doing', on: ['no', 'yes', 'not', 'idea', 'sometimes', 'nobody', 'never', 'maybe'],
        give: 'I came to the wrong building in 1986. Somebody handed me a folder. I have been terrified ever since.',
        hit: ['Nor do I. I came to the wrong building in 1986, and somebody handed me a folder.'],
        ok: ['Nor do I. I came to the wrong building in 1986, and somebody handed me a folder.'],
        meh: ['A good chair\'s answer. The honest one is that I came to the wrong building in 1986.'],
        bad: ['You needn\'t say it. I came to the wrong building in 1986. I\'m still waiting to be asked to leave.'] }],
    ['dale', 1, 3, 'So what do we do now? Seriously. I\'ve got nothing till nine.', 'Anything.',
      { topic: 'now', owe: 'what we do now', on: ['breakfast', 'home', 'sleep', 'coffee', 'nothing', 'go', 'eat'],
        give: 'I usually shake somebody\'s hand and leave. I\'ve never once known what I agreed to.',
        hit: ['I\'ve never known what I agreed to. I shake the hand, I go home, I lie there.'],
        ok: ['I\'m in. You know I practise being this loud? In the car. It\'s quiet, inside.'],
        meh: ['Vague. Honestly, same. I shake the hand and hope somebody wrote it down.'],
        bad: ['Yeah. I talk all day so nobody hears that part.'] }],
    ['marjorie', 1, 3, 'Would you like to stay?', 'Anything.',
      { topic: 'stay', owe: 'whether I would like to stay', on: ['yes', 'no', 'stay', 'home', 'maybe'],
        give: 'I was never asked, you know. I simply kept arriving.',
        hit: ['Good. Nobody has ever answered that quickly. I certainly didn\'t.'],
        ok: ['Good. Nobody has ever answered that quickly. I certainly didn\'t.'],
        meh: ['Take your time. I\'ve been deciding since 1986.'],
        bad: ['Take your time. I\'ve been deciding since 1986.'] }],
  ],
});

/** Played after the last answer. Harlow walks in out of the lift. */
export const ENDING: { speaker: Speaker; text: string; mood?: Mood; audio?: string }[] = [
  { speaker: 'dale', text: 'I practise being this loud. In the car. I\'ve never known what I\'m doing. I thought it was just me.', mood: 'warm' },
  { speaker: 'harlow', text: 'Sorry, sorry. Is this the staplers? I\'m Harlow. I\'ve been in the wrong building since Tuesday.', mood: 'shocked' },
  { speaker: 'marjorie', text: 'Then who have we been promoting?', mood: 'neutral' },
  { speaker: 'colin', text: 'Whoever it is, they\'re the only one who ever answered a question.', mood: 'amused' },
  { speaker: 'harlow', text: 'I don\'t actually know what I do. I\'ve been hoping somebody would tell me.', mood: 'warm' },
  { speaker: 'anika', text: 'That makes six of us. It\'s the first result I\'ve ever been able to repeat.', mood: 'amused' },
  { speaker: 'marjorie', text: 'Nobody belongs here. We just kept turning up. Sit down, Harlow. Both of you.', mood: 'warm' },
  { speaker: 'narrator', text: 'Everyone in the room is winging it. You were only ever the last to find out.', mood: 'warm' },
];
