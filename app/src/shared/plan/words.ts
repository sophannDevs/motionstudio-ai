// The words of an animation prompt (STORY-09 criterion 4, DEV-284; DEC-062). A new word is added to a table here and
// nowhere else. English only. No sentence is stored, only words and what they ask for.

/** What a person can be asked to do. `move` goes somewhere; `feel` is a mood; the rest needs a picture of that pose. */
export type PersonStep =
  | { kind: 'move'; how: 'walk' | 'run' | 'enter' | 'leave' }
  | { kind: 'feel'; mood: string }
  | { kind: 'act'; act: 'wave' | 'point' | 'blink' | 'say' | 'stand' | 'appear' | 'stop' | 'open' | 'close' }
  /** Words that the file name of a fitting pose may have. The first one is suggested to the user. */
  | { kind: 'pose'; pose: readonly string[] };
export type ThingStep = 'show' | 'hide' | 'float' | 'sway' | 'turn' | 'pulse' | 'flicker' | 'grow' | 'brighten' | 'open' | 'close' | 'travel' | 'fall';

export interface Verb {
  /** Base forms. "look around" needs both words, with at most two words between them. The longest match wins. */
  words: readonly string[];
  person?: PersonStep;
  thing?: ThingStep;
}
const pose = (...p: string[]): PersonStep => ({ kind: 'pose', pose: p });
const feel = (mood: string): PersonStep => ({ kind: 'feel', mood });
const act = (a: Extract<PersonStep, { kind: 'act' }>['act']): PersonStep => ({ kind: 'act', act: a });
const move = (how: Extract<PersonStep, { kind: 'move' }>['how']): PersonStep => ({ kind: 'move', how });

export const VERBS: readonly Verb[] = [
  { words: ['walk', 'stroll', 'stride', 'march', 'step', 'approach', 'go', 'come', 'move', 'wander', 'tiptoe', 'head to', 'head toward', 'head towards', 'cross', 'return', 'climb', 'crawl', 'sneak', 'limp', 'pace', 'follow'], person: move('walk'), thing: 'travel' },
  { words: ['run', 'rush', 'dash', 'sprint', 'hurry', 'race', 'chase', 'charge'], person: move('run'), thing: 'travel' },
  { words: ['enter', 'arrive', 'walk in', 'come in', 'step in', 'run in', 'walk inside', 'go inside', 'step inside', 'slide in', 'come into', 'walk into', 'run into', 'go into', 'step into', 'rush into', 'rush in', 'go in', 'dash in'], person: move('enter'), thing: 'show' },
  { words: ['leave', 'exit', 'dash away', 'rush away', 'rush out', 'run out', 'walk away', 'walk out', 'walk off', 'run away', 'run off', 'go away', 'go out', 'depart'], person: move('leave'), thing: 'hide' },
  { words: ['stop', 'halt', 'pause'], person: act('stop') },
  { words: ['stand', 'wait', 'stay'], person: act('stand'), thing: 'show' },
  { words: ['stand up', 'get up', 'rise to feet'], person: pose('stand-up', 'getup', 'rise') },
  { words: ['look around', 'glance around', 'look left and right'], person: pose('look-around', 'look-left', 'look-right', 'lookaround') },
  { words: ['look up', 'gaze up', 'look skyward'], person: pose('look-up', 'lookup') },
  { words: ['look down', 'gaze down'], person: pose('look-down', 'lookdown') },
  { words: ['look back', 'look behind', 'look over'], person: pose('look-back', 'back') },
  { words: ['look', 'glance', 'stare', 'gaze', 'watch', 'peer', 'peek', 'see', 'notice', 'spot'], person: pose('look') },
  { words: ['turn around', 'turn away', 'turn'], person: pose('turn', 'back', 'side'), thing: 'turn' },
  { words: ['open', 'unlock'], person: act('open'), thing: 'open' },
  { words: ['close', 'shut'], person: act('close'), thing: 'close' },
  { words: ['wave'], person: act('wave'), thing: 'sway' },
  { words: ['point'], person: act('point') },
  { words: ['blink'], person: act('blink') },
  { words: ['say', 'speak', 'talk', 'whisper', 'shout', 'ask', 'answer', 'reply', 'yell', 'call out', 'tell', 'greet'], person: act('say') },
  { words: ['sit down', 'sit'], person: pose('sit', 'sitting', 'seated') },
  { words: ['kneel', 'bow'], person: pose('kneel', 'bow', 'kneeling') },
  { words: ['lie', 'lie down', 'sleep', 'rest', 'fall asleep'], person: pose('lie', 'sleep', 'sleeping') },
  { words: ['jump', 'hop', 'leap', 'bounce'], person: pose('jump', 'jumping', 'leap') },
  { words: ['fall', 'fall down', 'fall over', 'fall back', 'collapse', 'stumble', 'trip', 'tumble'], person: pose('fall', 'falling'), thing: 'fall' },
  { words: ['land'], person: pose('land', 'sit', 'crouch') },
  { words: ['fly', 'float', 'hover'], person: pose('fly', 'float', 'flying'), thing: 'float' },
  { words: ['drift', 'bob'], thing: 'float' },
  { words: ['dance'], person: pose('dance', 'dancing') },
  { words: ['nod'], person: pose('nod') },
  { words: ['shrug'], person: pose('shrug') },
  { words: ['hold', 'hold out', 'offer', 'carry', 'give', 'hand', 'show', 'reach', 'reach out', 'pick up', 'lift', 'grab', 'take', 'pull out'], person: pose('hold', 'offer', 'give', 'reach', 'carry') },
  { words: ['raise', 'raise hands', 'raise arms', 'lift hands', 'cast', 'summon', 'conjure'], person: pose('cast', 'raise', 'hands-up', 'magic') },
  { words: ['hug', 'embrace'], person: pose('hug') },
  { words: ['fight', 'attack', 'hit', 'punch', 'kick', 'swing', 'strike', 'slash'], person: pose('fight', 'attack', 'hit', 'punch', 'kick') },
  { words: ['block', 'defend', 'dodge', 'duck', 'hide'], person: pose('block', 'dodge', 'duck', 'hide'), thing: 'hide' },
  { words: ['think', 'wonder', 'ponder'], person: feel('thinking') },
  { words: ['clap', 'cheer', 'celebrate'], person: pose('clap', 'cheer') },
  { words: ['read'], person: pose('read', 'reading') },
  { words: ['write', 'draw', 'paint'], person: pose('write', 'writing', 'draw') },
  { words: ['eat', 'drink'], person: pose('eat', 'drink') },
  { words: ['shake', 'tremble', 'shiver'], person: pose('shake', 'tremble', 'scared'), thing: 'sway' },
  { words: ['smile', 'grin', 'laugh', 'giggle', 'beam'], person: feel('happy') },
  { words: ['cry', 'weep', 'sob', 'frown'], person: feel('sad') },
  { words: ['gasp', 'freeze'], person: feel('surprised') },
  { words: ['scowl', 'growl', 'glare'], person: feel('angry') },
  { words: ['appear', 'emerge', 'materialize', 'pop up', 'pop in', 'show up'], person: act('appear'), thing: 'show' },
  { words: ['disappear', 'vanish', 'fade away', 'fade out'], person: move('leave'), thing: 'hide' },
  { words: ['spin', 'rotate', 'twirl', 'swirl', 'roll'], person: pose('spin', 'turn'), thing: 'turn' },
  { words: ['sway', 'rustle', 'rock', 'flutter', 'flap'], thing: 'sway' },
  { words: ['pulse', 'throb', 'beat'], thing: 'pulse' },
  { words: ['flicker', 'burn', 'blaze', 'crackle', 'sparkle', 'twinkle', 'glitter'], thing: 'flicker' },
  { words: ['glow', 'shine', 'light up', 'brighten', 'gleam'], thing: 'brighten' },
  { words: ['grow', 'expand', 'spread', 'swell'], thing: 'grow' },
];

/** Adjectives and adverbs of mood, for "he is angry" and "looks around nervously". */
export const MOODS: Readonly<Record<string, readonly string[]>> = {
  happy: ['happy', 'happily', 'glad', 'joyful', 'cheerful', 'cheerfully', 'delighted', 'smiling', 'proud', 'proudly', 'excited', 'excitedly', 'relieved'],
  sad: ['teary', 'sad', 'sadly', 'unhappy', 'crying', 'tears', 'tearful', 'heartbroken', 'lonely', 'upset'],
  angry: ['angry', 'angrily', 'furious', 'furiously', 'mad', 'annoyed'],
  surprised: ['surprised', 'shocked', 'amazed', 'astonished', 'startled', 'stunned'],
  scared: ['scared', 'afraid', 'frightened', 'terrified', 'nervous', 'nervously', 'worried', 'anxious', 'anxiously', 'fearful'],
  thinking: ['thoughtful', 'thoughtfully', 'confused', 'curious', 'curiously', 'puzzled'],
  serious: ['serious', 'seriously', 'determined', 'calm', 'neutral'],
  tired: ['tired', 'sleepy', 'exhausted', 'weary', 'wearily'],
};

export const SPEEDS: Readonly<Record<string, 'slow' | 'fast'>> = {
  slowly: 'slow', slow: 'slow', gently: 'slow', gentle: 'slow', gradually: 'slow', gradual: 'slow', calmly: 'slow', softly: 'slow', smoothly: 'slow', carefully: 'slow', quietly: 'slow',
  quickly: 'fast', quick: 'fast', fast: 'fast', suddenly: 'fast', rapidly: 'fast', hurriedly: 'fast', swiftly: 'fast',
};

/** Weather and air. DEV-285 makes them; until then a picture of that name is used, if there is one. */
export const WEATHER: Readonly<Record<string, readonly string[]>> = {
  rain: ['rain', 'raining', 'rains', 'raindrop', 'raindrops', 'rainy', 'drizzle'],
  snow: ['snow', 'snowing', 'snows', 'snowflake', 'snowflakes', 'snowfall', 'snowy'],
  smoke: ['smoke', 'steam'],
  fire: ['fire', 'fires', 'flame', 'flames'],
  fog: ['fog', 'mist', 'haze', 'foggy', 'misty'],
  clouds: ['cloud', 'clouds'],
  lightning: ['lightning', 'thunder', 'thunderbolt'],
  dust: ['dust', 'particle', 'particles', 'embers', 'sparks', 'fireflies'],
  leaves: ['leaves', 'leaf', 'petals', 'petal'],
  wind: ['wind', 'breeze', 'storm'],
  waves: ['ocean', 'sea', 'waterfall'],
  stars: ['star', 'stars'],
};

/** Nouns for a person, with the pronoun that goes with them. */
export const PERSON_NOUNS: Readonly<Record<string, 'he' | 'she' | 'any'>> = {
  king: 'he', prince: 'he', boy: 'he', man: 'he', father: 'he', dad: 'he', grandfather: 'he', grandpa: 'he', brother: 'he', son: 'he', uncle: 'he', wizard: 'he', monk: 'he', gentleman: 'he',
  queen: 'she', princess: 'she', girl: 'she', woman: 'she', mother: 'she', mom: 'she', grandmother: 'she', grandma: 'she', sister: 'she', daughter: 'she', aunt: 'she', witch: 'she', lady: 'she',
  character: 'any', hero: 'any', person: 'any', child: 'any', kid: 'any', teacher: 'any', student: 'any', friend: 'any', knight: 'any', warrior: 'any', villain: 'any', doctor: 'any', farmer: 'any', robot: 'any', monster: 'any',
  guard: 'any', soldier: 'any', giant: 'any', traveller: 'any', traveler: 'any', messenger: 'any', stranger: 'any', dog: 'any', cat: 'any', fox: 'any', rabbit: 'any', dragon: 'any', bird: 'any', puppet: 'any',
};

/** Words that say nothing by themselves; leaving them out is not worth telling the user. */
export const QUIET = new Set(
  ('a an the and or then while as in on at to of from into onto with by for over under up down out off through across along around near beside behind above below between toward towards against within upon ' +
    'his her hers their its he she it they himself herself itself themselves there here this that these those is are was be been being has have had do does will can still also again very quite just really little bit few some both each other one two all ' +
    'where when until before after so but now next first finally begin begins start starts continue continues keep keeps seem seems get gets make makes scene shot frame screen picture image background foreground side floor ground hands hand arms arm place time moment same whole back front way i you we s').split(' '),
);

/** After these, a noun is where something happens, not whom or what it is done to: "sits under the tree". */
export const BESIDE = new Set(['under', 'in', 'on', 'near', 'beside', 'by', 'past', 'around', 'across', 'through', 'along', 'behind', 'between', 'inside', 'below', 'above', 'over']);
