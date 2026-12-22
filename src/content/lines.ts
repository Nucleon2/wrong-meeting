import type { ExecId } from '../contracts.ts';

/**
 * Spoken lines the local judge draws from. {q} is a short piece of what the player said, {claim} an earlier claim.
 * Each person has one way of being funny: Marjorie is patient, Dale is delighted, Anika is exact, Colin is tired.
 */
export type Bank = Record<ExecId, string[]>;

export const SMOOTH: Bank = {
  marjorie: ['"{q}." Good. I shall say that at lunch as though it were mine.', '"{q}." I have no further questions, and I had eleven.', '"{q}." How restful, to be answered.', '"{q}." I don\'t agree. But I enjoyed it, which is rarer.', '"{q}." Somebody write that down before Dale improves it.'],
  dale: ['"{q}!" That\'s the headline! That\'s the mug!', '"{q}." I got goosebumps. Look. Colin, look at my arm.', '"{q}!" I\'m going to say that to a client and not explain it.', '"{q}." See, that\'s a person who has slept.', '"{q}!" I\'d follow you into a very mild war.'],
  anika: ['"{q}." I tried to find something wrong with that. I\'ll keep trying tonight.', '"{q}." Specific. I\'d almost forgotten the sensation.', '"{q}." That could be tested. I don\'t think you know how happy that makes me.', '"{q}." It\'s an odd answer, but it is one.', '"{q}." I\'ll allow it. I\'ve allowed worse from people with doctorates.'],
  colin: ['"{q}." I can put that in a cell. Thank you. I can\'t put most things in a cell.', '"{q}." It\'s not in the budget, but then neither am I.', '"{q}." That\'s the first thing today I haven\'t had to round.', '"{q}." I\'ll sleep on that. I\'ll sleep, I mean. That\'s new.', '"{q}." Fine. Good, even. I\'ll be honest, I had a much worse evening planned.'],
};

export const SHAKY: Bank = {
  marjorie: ['"{q}." I believe that\'s a sentence. I\'m less sure it\'s an answer.', '"{q}." You circled it beautifully. Do land at some point.', '"{q}." I see. And if I asked you again, would it be the same words?', '"{q}." My late aunt spoke like that. We never did find the silver.'],
  dale: ['"{q}." I love it. What is it?', '"{q}." Okay! I nodded, but I want you to know I\'m lost.', '"{q}." That\'s got real "I\'ll call you" energy, buddy.', '"{q}." I\'m a big fan of yours, and I need you to try that again.'],
  anika: ['"{q}." I wrote that down, and it got smaller.', '"{q}." Is that a finding or a mood?', '"{q}." I\'d need to see your method. I suspect it was panic.', '"{q}." There is an answer in there. I can hear it moving about.'],
  colin: ['"{q}." Right. And is there a number that goes with that, or just the feeling?', '"{q}." I\'ll put it under "other". "Other" is our biggest department.', '"{q}." I\'ve been told that before, by the people who sold us the lifts.', '"{q}." I want to believe that. I wanted to believe the pension, too.'],
};

export const BUSTED: Bank = {
  marjorie: ['"{q}." I\'m going to pretend the lift made that noise.', '"{q}." Security has such a nice young man on tonight.', '"{q}." You are Harlow? You\'re quite certain?'],
  dale: ['"{q}." Buddy. Buddy, no.', '"{q}." I defended you in the corridor. I want you to know that.', '"{q}." I\'m still smiling, but it\'s a different one.'],
  anika: ['"{q}." I\'ve had better answers from the control group. They were mice.', '"{q}." That is not even wrong. I checked.', '"{q}." I\'m underlining your name. It isn\'t a good underline.'],
  colin: ['"{q}." I\'ve written it down so that I can cross it out.', '"{q}." I\'d get your parking validated now, if I were you.', '"{q}." I\'m not angry. I\'m just adding it up.'],
};

/** nothing quotable was said */
export const PLAIN_SHAKY: Bank = {
  marjorie: ['That answer had the shape of an answer.', 'I shall wait for the rest of that.'],
  dale: ['I feel like that was the trailer. Where\'s the movie?', 'Give me one more word, pal. Any word. A noun.'],
  anika: ['That would fit any question. I tried it on three.', 'I have a pencil ready and nothing to do with it.'],
  colin: ['Right. I\'ll leave the cell blank, and we\'ll both know why.', 'That\'s what my report said last year. They sent it back.'],
};

export const SILENCE: Bank = {
  marjorie: ['Take your time. We\'ve only the one evening, and then the grave.', 'I once waited nine minutes for a man to speak. He\'s in Hull now.', 'The minutes will show a pause. The minutes will not be kind.'],
  dale: ['Is it frozen? Are they frozen? Harlow, you\'re on mute, buddy. In real life.', 'I hate quiet. I hate it. Somebody say a colour.', 'That\'s okay! That\'s okay. Colin, is that okay?'],
  anika: ['Note the time. No response to stimulus.', 'I\'m counting. I don\'t mean to. I\'m at nineteen.', 'Silence is also data. It\'s just never good data.'],
  colin: ['That\'s about four hundred pounds of quiet, at our rates.', 'I do that. When my wife asks where the money went.', 'I can hear the lights. I didn\'t know we could afford to hear the lights.'],
};

export const NONSENSE: Bank = {
  marjorie: ['Is... is Harlow all right?', 'Would somebody fetch Harlow some water. And a chair. A lower one.'],
  dale: ['Is that Swiss? Say something else in Swiss!', 'Same, buddy. Some days that\'s all that comes out.'],
  anika: ['I believe that was either a noise or a brand name.', 'Let the record show a noise.'],
  colin: ['I\'ll put that in the notes exactly as you said it. How are you spelling it?', 'I\'ve had emails like that. From payroll.'],
};

export const HOSTILE: Bank = {
  marjorie: ['There it is. I wondered which floor that would come out on.', 'I\'ve been spoken to like that by a duke. He was better at it.'],
  dale: ['Whoa. Okay. I\'m going to choose to hear that as passion.', 'That hurt my feelings, and I only have the one set.'],
  anika: ['Raised voice, no content. I\'ll plot it with the others.', 'That is an opinion of me, not an answer. I have a folder for both.'],
  colin: ['Fair enough. I say worse to the mirror. But I\'ll need the answer as well.', 'My children say that. They also don\'t know the figures.'],
};

export const ODD: Bank = {
  marjorie: ['What an extraordinary thing to say to a table. Has Harlow eaten?', 'You seem to be giving instructions to the ceiling. The question was mine.'],
  dale: ['I don\'t know who you\'re talking to, champ, but there\'s only four of us in here.', 'Is that a script? Are you reading the wrong script?'],
  anika: ['You appear to be addressing someone who isn\'t here. How long has that been happening?', 'Instructions noted. Not followed, but noted.'],
  colin: ['I don\'t take orders like that. I\'ve a form for orders. It\'s blue.', 'I\'m a finance director. Nobody\'s ever tried to reprogram me before. It\'s quite flattering.'],
};

export const CONFESSED: Bank = {
  marjorie: ['Nobody feels they belong in here, dear. Sit up, and answer the question.', 'Wrong room? It\'s the only one with chairs. Do go on.'],
  dale: ['Ha! "I\'m not Harlow." That\'s such a Harlow thing to say!', 'We\'ve all been there! I once did a whole week at the wrong bank.'],
  anika: ['The badge says Harlow. I trust the badge. The badge has been peer reviewed.', 'An interesting hypothesis. The lanyard disagrees.'],
  colin: ['Please don\'t be someone else. I\'ve already done the paperwork for you.', 'I\'ve told them the same about me, every year. They just give me more folders.'],
};
export const CONFESSED_AGAIN: Bank = {
  marjorie: ['You\'ve said that twice now. The second time, I listened.'],
  dale: ['Okay, you keep saying that. Is it a bit? Tell me it\'s a bit.'],
  anika: ['Twice is a replication. I\'m now obliged to take it seriously.'],
  colin: ['You keep mentioning that. I\'m going to have to look for the form.'],
};

/** {when} is the deadline they gave */
export const OWNED: Bank = {
  marjorie: ['You don\'t know. How refreshing. {when}, then. I shall remember, and I\'m told it\'s unpleasant.', 'An honest gap. I\'ll expect it filled {when}.'],
  dale: ['Honest! I love honest! {when}, though. I\'m putting it on my hand.', 'You can just say that? In here? Okay! {when} it is!'],
  anika: ['"I don\'t know" is where all the good work starts. {when}, please.', 'Correct answer. I\'ll have the other correct answer {when}.'],
  colin: ['I wish I\'d said that in 2011. {when}. I\'ve written it down in pen.', 'That\'s the cheapest answer I\'ve had all year. {when}, then.'],
};
export const OWNED_AGAIN: Bank = {
  marjorie: ['That was charming the first time. Now it\'s a habit.', 'Twice. We may have hired a very polite question mark.'],
  dale: ['Buddy, you can\'t find out everything. What are we paying the first you for?', 'Two IOUs in one night? I\'ve had weekends in Reno like that.'],
  anika: ['Two unknowns. I can no longer solve for you.', 'I admired the first gap. This is becoming a hole.'],
  colin: ['That\'s two you owe us. I charge interest. I don\'t want to, it just happens.', 'I\'ve run out of lines in the "to be confirmed" box.'],
};

/** {was} and {now} are both the player\'s own words */
export const CONTRADICTED: Bank = {
  marjorie: ['A moment ago, or a floor ago, it was "{was}". Now it\'s "{now}". Which of you should I invite back?', '"{was}." That\'s what you told us. I have it here, in ink.'],
  dale: ['Wait, wait. You said "{was}". I told my mom "{was}".', 'Hang on, champ. I had "{was}" on my hand. In pen.'],
  anika: ['I have "{was}" here. And now "{now}". They can\'t both be true. I tried.', 'You said "{was}". I underlined it. I don\'t underline lightly.'],
  colin: ['I\'ve got "{was}" in the ledger. "{now}" won\'t go in. I\'ve pushed it.', 'It was "{was}" before. I remember, because I was briefly happy.'],
};

export const PILE_ON: Record<'smooth' | 'shaky' | 'busted', Bank> = {
  smooth: {
    marjorie: ['Dale, close your mouth.', 'I may stay for the second half.'],
    dale: ['I\'d buy it. I\'d buy it right now. What is it?', 'That\'s my guy! Person! That\'s my person!'],
    anika: ['No objection. I looked.', 'Hm. That\'s a good hm.'],
    colin: ['I\'ve nothing to add. I\'d like that minuted.', 'Can we keep this one?'],
  },
  shaky: {
    marjorie: ['Let them finish. I\'m curious where it goes.', 'Give it air. Perhaps it grows.'],
    dale: ['I got it! I didn\'t get it. But I got the vibe.', 'They\'re warming up! It\'s a warm-up!'],
    anika: ['I had to read that back. It didn\'t help.', 'Colin, is that a number? It isn\'t, is it.'],
    colin: ['I wrote "query" next to that. Then I wrote it again.', 'Is anyone else cold?'],
  },
  busted: {
    marjorie: ['Who signed Harlow in?', 'I do hope there is a second Harlow.'],
    dale: ['I shook that hand. I vouched for that hand.', 'Can we get a snack in here? It feels like a snack moment.'],
    anika: ['I have started a second list.', 'For the record, I raised this at the lift.'],
    colin: ['I\'ll look up what we paid for this.', 'I knew it. I didn\'t, but I\'d like to have known it.'],
  },
};

/** used when a topic has no written notes: the player\'s own topic, or a deck made by the AI */
export const HONEST: Bank = {
  marjorie: ['That was clear. I could repeat it to someone, and I intend to.', 'Good. I know what you think now, and I didn\'t before.'],
  dale: ['I got that first time. Nobody ever gets me first time!', 'That\'s it. Say exactly that on the day.'],
  anika: ['You made a claim and gave a reason. That\'s the whole trick.', 'I have a follow-up, which is a compliment.'],
  colin: ['I\'d fund that. Not much. But I\'d fund it.', 'That was specific. I stopped looking at the clock.'],
};
