import { AGES, BARE_HEADS, BUILDS, FINISHES, FORMS, HAIRSTYLES, HAIR_COLOURS, LEANS, MARKS, SKIN_MARKS, SKIN_TONES, STYLES, TEMPERS, VOICES } from "./people";

// Constants:
const DYED_CHANCE = { young: 0.3, adult: 0.12, elderly: 0.05 };
const GREY_CHANCE = { young: 0, adult: 0.1, elderly: 0.75 };
const SKIN_MARK_CHANCE = 0.6;
const BARE_HEAD_CHANCE = 0.5;
const LEAN_CHANCE = 0.7;

const pick = (items) => items[Math.floor(Math.random() * items.length)];

const weighted = (entries) => {
  let roll = Math.random() * entries.reduce((total, [, weight]) => total + weight, 0);
  return entries.find(([, weight]) => (roll -= weight) < 0)[0];
};

const formOf = ({ form = "" }) => (/ANDROID/.test(form) ? "android" : /CYBORG/.test(form) ? "cyborg" : /AUGMENT/.test(form) ? "augmented" : "human");

const styleOf = ({ style = "" }) => (/FEM/.test(style) ? "feminine" : /MASC/.test(style) ? "masculine" : "androgynous");

const ageOf = ({ age = "" }) => (/YOUNG/.test(age) ? "young" : /ELDER|OLD/.test(age) ? "elderly" : "adult");

const traits = (person) =>
  formOf(person) === "android" ? ["all", "android"] : ["all", "organic", formOf(person), styleOf(person), ageOf(person)];

const fromPools = (pools, keys) => pick(keys.flatMap((key) => pools[key] ?? []));

const hairColour = (person) => {
  if (formOf(person) === "android") return pick(HAIR_COLOURS.synthetic);
  const age = ageOf(person);
  const roll = Math.random();
  if (roll < GREY_CHANCE[age]) return pick(HAIR_COLOURS.grey);
  if (roll < GREY_CHANCE[age] + DYED_CHANCE[age]) return pick(HAIR_COLOURS.dyed);
  return pick(HAIR_COLOURS.natural);
};

const hair = (person) => {
  const android = formOf(person) === "android";
  if (android && Math.random() < BARE_HEAD_CHANCE) return pick(BARE_HEADS);
  const style = fromPools(HAIRSTYLES, android ? ["all", styleOf(person)] : traits(person));
  return style.replace("%", hairColour(person));
};

const skin = (person) => {
  const form = formOf(person);
  if (form === "android") return pick(FINISHES);
  const tone = pick(SKIN_TONES);
  if (form === "cyborg") return `${tone}, ${pick(SKIN_MARKS.cyborg)}`;
  return Math.random() < SKIN_MARK_CHANCE ? `${tone}, ${fromPools(SKIN_MARKS, traits(person))}` : tone;
};

const manner = (person) => {
  const temper = fromPools(TEMPERS, traits(person));
  return Math.random() < LEAN_CHANCE ? `${temper}, ${pick(LEANS)}` : temper;
};

const SCANS = {
  contact: {
    age: () => weighted(AGES),
    form: () => weighted(FORMS),
    style: () => pick(STYLES),
    build: (person) => fromPools(BUILDS, traits(person)),
    skin,
    hair,
    mark: (person) => fromPools(MARKS, traits(person)),
    voice: (person) => fromPools(VOICES, traits(person)),
    manner,
  },
};

export const canScan = (kind, fact) => Boolean(SCANS[kind]?.[fact]);

export const scanFact = (file, fact) => SCANS[file.kind][fact](file);

export const scanMissing = (file) => {
  const person = { ...file };
  const found = {};

  Object.entries(SCANS[file.kind] ?? {}).forEach(([fact, roll]) => {
    if (person[fact] !== undefined) return;
    person[fact] = roll(person);
    found[fact] = person[fact];
  });
  return found;
};
