import { AGES, BARE_HEADS, BUILDS, FINISHES, FORMS, HAIRSTYLES, HAIR_COLOURS, MANNERS, MARKS, SKIN_MARKS, SKIN_TONES, STYLES, VOICES } from "./people";

// Constants:
const DYED_CHANCE = { young: 0.3, adult: 0.12, elderly: 0.05 };
const GREY_CHANCE = { young: 0, adult: 0.1, elderly: 0.75 };
const SKIN_MARK_CHANCE = 0.6;
const BARE_HEAD_CHANCE = 0.5;
const RESCAN_TRIES = 8;
const ROOT_FACTS = ["form", "style"];

const pick = (items) => items[Math.floor(Math.random() * items.length)];

const weighted = (entries) => {
  let roll = Math.random() * entries.reduce((total, [, weight]) => total + weight, 0);
  return entries.find(([, weight]) => (roll -= weight) < 0)[0];
};

const formOf = ({ form = "" }) => (/SYNTH|ANDROID/.test(form) ? "synth" : /CYBORG/.test(form) ? "cyborg" : /AUGMENT/.test(form) ? "augmented" : "human");

const ageOf = ({ form = "" }) => (/YOUNG/.test(form) ? "young" : /ELDER|OLD/.test(form) ? "elderly" : "adult");

const styleOf = ({ style = "" }) => (/FEM/.test(style) ? "feminine" : /MASC/.test(style) ? "masculine" : "androgynous");

const traits = (person) =>
  formOf(person) === "synth" ? ["all", "synth"] : ["all", "organic", formOf(person), styleOf(person), ageOf(person)];

const pool = (table, person) => traits(person).flatMap((key) => table[key] ?? []);

const hairstyles = (person) =>
  formOf(person) === "synth" ? [...HAIRSTYLES.all, ...HAIRSTYLES[styleOf(person)]] : pool(HAIRSTYLES, person);

const hairColours = (person) => {
  if (formOf(person) === "synth") return HAIR_COLOURS.synthetic;
  return [...HAIR_COLOURS.natural, ...HAIR_COLOURS.dyed, ...(GREY_CHANCE[ageOf(person)] ? HAIR_COLOURS.grey : [])];
};

const skinMarks = (person) => (formOf(person) === "cyborg" ? SKIN_MARKS.cyborg : pool(SKIN_MARKS, person));

const hairColour = (person) => {
  if (formOf(person) === "synth") return pick(HAIR_COLOURS.synthetic);
  const age = ageOf(person);
  const roll = Math.random();
  if (roll < GREY_CHANCE[age]) return pick(HAIR_COLOURS.grey);
  if (roll < GREY_CHANCE[age] + DYED_CHANCE[age]) return pick(HAIR_COLOURS.dyed);
  return pick(HAIR_COLOURS.natural);
};

const SCANS = {
  contact: {
    form: () => `${weighted(AGES)} ${weighted(FORMS)}`,
    style: () => pick(STYLES),
    build: (person) => pick(pool(BUILDS, person)),
    skin: (person) => {
      const form = formOf(person);
      if (form === "synth") return pick(FINISHES);
      const tone = pick(SKIN_TONES);
      return form === "cyborg" || Math.random() < SKIN_MARK_CHANCE ? `${tone}, ${pick(skinMarks(person))}` : tone;
    },
    hair: (person) => {
      if (formOf(person) === "synth" && Math.random() < BARE_HEAD_CHANCE) return pick(BARE_HEADS);
      return pick(hairstyles(person)).replace("%", hairColour(person));
    },
    mark: (person) => pick(pool(MARKS, person)),
    voice: (person) => pick(pool(VOICES, person)),
    manner: (person) => pick(pool(MANNERS, person)),
  },
};

const FITS = {
  build: (value, person) => pool(BUILDS, person).includes(value),
  skin: (value, person) => {
    if (formOf(person) === "synth") return FINISHES.includes(value);
    const [tone, mark] = value.split(", ");
    if (!SKIN_TONES.includes(tone)) return false;
    return mark === undefined ? formOf(person) !== "cyborg" : skinMarks(person).includes(mark);
  },
  hair: (value, person) =>
    (formOf(person) === "synth" && BARE_HEADS.includes(value)) ||
    hairstyles(person).some((style) => (style.includes("%") ? hairColours(person).some((colour) => style.replace("%", colour) === value) : style === value)),
  mark: (value, person) => pool(MARKS, person).includes(value),
  voice: (value, person) => pool(VOICES, person).includes(value),
  manner: (value, person) => pool(MANNERS, person).includes(value),
};

const EVERYONE = FORMS.flatMap(([form]) => AGES.flatMap(([age]) => STYLES.map((style) => ({ form: `${age} ${form}`, style }))));

const fromTables = (fact, value) => EVERYONE.some((person) => FITS[fact](value, person));

export const canScan = (kind, fact) => Boolean(SCANS[kind]?.[fact]);

export const settles = (field) => ROOT_FACTS.includes(field);

export const settle = (file) => {
  if (!SCANS[file.kind]) return {};
  const person = { ...file };
  const changes = {};

  Object.keys(FITS).forEach((fact) => {
    const value = person[fact];
    if (!value || FITS[fact](value, person) || !fromTables(fact, value)) return;
    person[fact] = SCANS[file.kind][fact](person);
    changes[fact] = person[fact];
  });
  return changes;
};

export const rescan = (file, fact) => {
  let value = file[fact];
  for (let tries = 0; tries < RESCAN_TRIES && value === file[fact]; tries += 1) value = SCANS[file.kind][fact](file);
  return { [fact]: value, ...(settles(fact) ? settle({ ...file, [fact]: value }) : {}) };
};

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
