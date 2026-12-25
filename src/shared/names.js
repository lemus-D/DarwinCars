// Silly names for the CPU racers. The race host hands one out as each CPU racer joins, and the racer keeps it
// for as long as it is in the room: lobby, rematches and every race of a Grand Prix.
// Add to any list freely. Keep to letters, digits, spaces, dots and hyphens (the room strips quotes and <>&).
export const BOT_NAME_MAX = 24; // characters; longer combinations are never dealt

export const TAG_MAX = 18; // characters that fit above a racer; longer names go by their initials there

const FIRST = [
  'Crinkleton', 'Bartholomew', 'Reginald', 'Gertrude', 'Cornelius', 'Mildred', 'Barnaby', 'Bertha', 'Humphrey', 'Agnes', 'Percival', 'Doris',
  'Wigglesworth', 'Bingus', 'Scrimbo', 'Dingleton', 'Blorbo', 'Squeegee', 'Plopsworth', 'Gorbo', 'Chungus', 'Flimflam', 'Wumbo', 'Skeeter',
  'Beefton', 'Crumbert', 'Noodlina', 'Eggbert', 'Moistopher', 'Spudrick', 'Gary', 'Steve', 'Big Kevin', 'Tiny Linda',
];
const LAST = [
  'Tobleron', 'McNugget', 'Von Honk', 'Pants', 'Bonkers', 'Spaghetti', 'McFlurble', 'Kerfuffle', 'Bumbersplat', 'Flapjack', 'Wafflehaus', 'Gravy',
  'Dumpling', 'Snorkel', 'The Damp', 'The Unwashed', 'The Third-ish', 'Cabbage', 'Spatula', 'Bogroll', 'Yeehaw', 'Meatloaf', 'Ravioli', 'Skedaddle',
];
// surnames in two halves: Fart + sucker, Waffle + pants ...
const FRONT = ['Fart', 'Booger', 'Waffle', 'Noodle', 'Gravy', 'Turnip', 'Butter', 'Cheese', 'Toe', 'Soup', 'Wobble', 'Sock', 'Crumb', 'Goose', 'Burp', 'Pudding', 'Snot', 'Biscuit'];
const BACK = ['sucker', 'sniffer', 'wrangler', 'bottom', 'pants', 'whistle', 'monger', 'worth', 'ington', 'juggler', 'breath', 'trousers', 'goblin', 'blaster', 'hoarder', 'nugget'];
const TITLE = ['Sir', 'Dr.', 'Captain', 'Professor', 'Lord', 'Lady', 'Count', 'Grandma', 'Uncle', 'Baron', 'Coach', 'Mayor', 'Big', 'DJ'];
const ADJ = ['Soggy', 'Crusty', 'Wobbly', 'Greasy', 'Sticky', 'Damp', 'Gassy', 'Lumpy', 'Feral', 'Expired', 'Confused', 'Haunted', 'Lukewarm', 'Suspicious', 'Crunchy', 'Emotional'];
const NOUN = ['Toast', 'Pickle', 'Trousers', 'Burrito', 'Pigeon', 'Potato', 'Lasagna', 'Raccoon', 'Sandwich', 'Meatball', 'Goblin', 'Ham', 'Mayo', 'Walrus', 'Yogurt', 'Nacho', 'Croissant', 'Possum'];
const PHRASE = [
  'Oops All Elbows', 'Who Let Me Drive', 'Brakes Are Optional', 'My Kart Is A Cow', 'Legally A Sandwich', 'Three Ducks In A Coat', 'Ask Me About Soup',
  'Wheels Fell Off', 'No Thoughts Just Vroom', 'Definitely Not A Bot', 'I Licked The Trophy', 'Forgot My Pants', 'Steering With My Feet', 'Mom Said My Turn',
  'Bees In My Helmet', 'Late For The Dentist', 'Powered By Beans', 'Smells Like Victory', 'That Was Not Mud', 'Left The Oven On', 'Raised By Geese', 'Where Is Reverse',
];

/** What the tag above a racer says: the name, or the initials of a long one (Moistopher Soupwrangler -> MS). */
export function tagText(name) {
  if (name.length <= TAG_MAX) return name;
  const parts = name.split(/\s+/).filter(Boolean);
  return parts.length > 1 ? parts.map((w) => w[0].toUpperCase()).join('') : name.slice(0, TAG_MAX - 1) + '\u2026';
}

const words = (name) => name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);

/**
 * A random silly name, different from every name in `taken` and, when it can be, sharing no word or initials with them either.
 * @param {Iterable<string>} taken  names already in the room
 * @param {() => number} rnd
 */
export function sillyName(taken = [], rnd = Math.random) {
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const deal = () => {
    const r = rnd();
    if (r < 0.35) return `${pick(FIRST)} ${pick(FRONT)}${pick(BACK)}`;
    if (r < 0.6) return `${pick(FIRST)} ${pick(LAST)}`;
    if (r < 0.8) return `${pick(TITLE)} ${pick(ADJ)} ${pick(NOUN)}`;
    return pick(PHRASE);
  };
  const names = new Set(taken), seen = new Set([...names].flatMap(words)), tags = new Set([...names].map(tagText));
  let spare = 'CPU';
  for (let i = 0; i < 60; i++) {
    const name = deal();
    if (name.length > BOT_NAME_MAX || names.has(name)) continue;
    if (!tags.has(tagText(name)) && !words(name).some((w) => seen.has(w))) return name;
    spare = name;
  }
  return spare;
}
