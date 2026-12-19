// Every recorded line in the game, with the feeling it is said with. tools/voices.mjs records each one in every voice;
// the game plays the recording when it has one, and falls back to the browser's voice when it does not.
// Plain data: also read by the recording script in Node.

export const MOODS = { // how the voice actor is told to say it (ElevenLabs v3 audio tags), and how loud it is in the game
  furious: { tags: '[furious] [shouting]', loud: 1.25 },
  angry: { tags: '[angry] [shouting]', loud: 1.15 },
  annoyed: { tags: '[annoyed] [impatient]', loud: 1 },
  startled: { tags: '[startled] [shouting]', loud: 1.15 },
  pain: { tags: '[in pain] [shouting]', loud: 1.15 },
  sorry: { tags: '[worried] [apologetic]', loud: .9 },
  calm: { tags: '[calm] [reassuring]', loud: .85 },
  stern: { tags: '[serious] [firm]', loud: .9 },
  happy: { tags: '[cheerful] [warm]', loud: .85 },
  call: { tags: '[calling out] [friendly]', loud: 1 },
};

export const LINES = [
  // drivers, at a walker in the road
  ['Hey! Watch the road!', 'angry'], ['Are you crazy?!', 'furious'], ['Use the crossing!', 'angry'], ['Get out of the road!', 'furious'],
  ['I nearly hit you!', 'startled'], ['Look where you\'re going!', 'angry'],
  // drivers, a close call
  ['Whoa! Careful!', 'startled'], ['Mind out!', 'startled'], ['Watch it!', 'angry'],
  // drivers, you hit their car
  ['My car!', 'furious'], ['Seriously?!', 'furious'], ['Look what you did!', 'furious'], ['Learn to drive!', 'angry'],
  // drivers, you are blocking them
  ['Come on, move!', 'annoyed'], ['You can\'t stop there!', 'annoyed'], ['Some of us have places to be!', 'annoyed'],
  // people you knock over
  ['Ow! My leg!', 'pain'], ['What is wrong with you?!', 'furious'], ['Watch where you\'re driving!', 'angry'], ['Are you blind?!', 'furious'], ['I want your number!', 'angry'],
  // a driver who hit someone
  ['Oh no! I\'m so sorry!', 'sorry'], ['You came out of nowhere! Are you OK?', 'startled'],
  // the ambulance crew
  ['Stay still, we\'ve got you.', 'calm'], ['You\'re OK. Take it slowly.', 'calm'], ['You\'re good to go. Take it easy!', 'calm'],
  ['They were on the crossing. That\'s a fine.', 'stern'], ['Slow down around people, OK?', 'stern'], ['They had the walk signal. This one\'s on the driver.', 'stern'], ['You need to use the crossing next time, OK?', 'stern'],
  // jobs
  ['Lovely, thank you, dear!', 'happy'], ['You are a star!', 'happy'], ['Perfect. Keep the change.', 'happy'],
  ['Excuse me! Could you show me the way?', 'call'], ['Wait for me!', 'call'], ['Hey, slow down!', 'annoyed'], ['Where did you go?', 'call'],
  ['Thank you so much!', 'happy'], ['Wonderful, cheers!', 'happy'], ['I would never have found it!', 'happy'],
  ['Thanks for stopping!', 'happy'], ['Hi! Not too fast, please.', 'happy'], ['Great, let\'s go.', 'happy'],
  ['Perfect, thank you!', 'happy'], ['Thanks. Bye!', 'happy'], ['Never again!', 'annoyed'], ['OK, I\'ll get out here then.', 'annoyed'],
];

// The voices: two men and two women, and an older man and woman. Children use a woman's voice, played a little faster.
export const VOICES = [{ id: 'm1', fem: false, age: 'adult' }, { id: 'm2', fem: false, age: 'adult' }, { id: 'f1', fem: true, age: 'adult' }, { id: 'f2', fem: true, age: 'adult' }, { id: 'm3', fem: false, age: 'old' }, { id: 'f3', fem: true, age: 'old' }];

export const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
export const moodOf = text => { const l = LINES.find(([t]) => t === text); return l ? MOODS[l[1]] : MOODS.call; };
