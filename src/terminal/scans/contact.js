import { AGES, BARE_HEADS, FORMS, HAIRSTYLES, HAIR_COLOURS, NATURES, STYLES, VOICES } from "../people";
import { pick, weighted } from "./roll";

// Constants:
const DYED_CHANCE = { young: 0.3, adult: 0.12, elderly: 0.05 };
const GREY_CHANCE = { young: 0, adult: 0.1, elderly: 0.75 };
const BARE_HEAD_CHANCE = 0.5;

const formOf = ({ physique = "" }) =>
  /SYNTH|ANDROID/.test(physique) ? "synth" : /CYBORG/.test(physique) ? "cyborg" : /AUGMENT/.test(physique) ? "augmented" : "human";

const ageOf = ({ physique = "" }) => (/YOUNG/.test(physique) ? "young" : /ELDER|OLD/.test(physique) ? "elderly" : "adult");

const styleOf = ({ physique = "" }) => (/FEM/.test(physique) ? "feminine" : /MASC/.test(physique) ? "masculine" : "neutral");

const traits = (person) =>
  formOf(person) === "synth" ? ["all", "synth"] : ["all", "organic", formOf(person), styleOf(person), ageOf(person)];

const pool = (table, person) => traits(person).flatMap((key) => table[key] ?? []);

const hairstyles = (person) =>
  formOf(person) === "synth" ? [...HAIRSTYLES.all, ...HAIRSTYLES[styleOf(person)]] : pool(HAIRSTYLES, person);

const hairColours = (person) => {
  if (formOf(person) === "synth") return HAIR_COLOURS.synthetic;
  return [...HAIR_COLOURS.natural, ...HAIR_COLOURS.dyed, ...(GREY_CHANCE[ageOf(person)] ? HAIR_COLOURS.grey : [])];
};

const hairColour = (person) => {
  if (formOf(person) === "synth") return pick(HAIR_COLOURS.synthetic);
  const age = ageOf(person);
  const roll = Math.random();
  if (roll < GREY_CHANCE[age]) return pick(HAIR_COLOURS.grey);
  if (roll < GREY_CHANCE[age] + DYED_CHANCE[age]) return pick(HAIR_COLOURS.dyed);
  return pick(HAIR_COLOURS.natural);
};

export default {
  roots: ["physique"],
  rolls: {
    physique: () => `${weighted(AGES)} ${pick(STYLES)} ${weighted(FORMS)}`,
    hair: (person) => {
      if (formOf(person) === "synth" && Math.random() < BARE_HEAD_CHANCE) return pick(BARE_HEADS);
      return pick(hairstyles(person)).replace("%", hairColour(person));
    },
    voice: (person) => pick(pool(VOICES, person)),
    nature: (person) => pick(pool(NATURES, person)),
  },
  outcomes: {
    physique: ({ physique }) => [physique],
    hair: (person) => [
      ...(formOf(person) === "synth" ? BARE_HEADS : []),
      ...hairstyles(person).flatMap((style) => (style.includes("%") ? hairColours(person).map((colour) => style.replace("%", colour)) : [style])),
    ],
    voice: (person) => pool(VOICES, person),
    nature: (person) => pool(NATURES, person),
  },
  everyone: FORMS.flatMap(([form]) => AGES.flatMap(([age]) => STYLES.map((style) => ({ physique: `${age} ${style} ${form}` })))),
};
