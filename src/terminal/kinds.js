import { LAST_HEX } from "./hexes";
import { longestRoll } from "./scan";

const RECORD_FIELDS = ["hex", "title"];
const RECORD_FACTS = [["title", "hex"]];
const CONTACT_FACTS = [
  ["title", "nature"],
  ["physique", "vocation"],
  ["hair", "faction"],
  ["voice", "hex"],
];
const PLACE_FACTS = [
  ["title", "air"],
  ["type", "gravity"],
  ["sky", "faction"],
  ["temp", "hex"],
];

const leftLimit = (kind, facts) => longestRoll(kind, facts.map(([fact]) => fact));

const KINDS = {
  log: {
    folder: "SHIP'S LOG",
    label: "LOG",
    noun: "ENTRY",
    plural: "ENTRIES",
    fields: ["cycle", "title"],
  },
  contact: {
    folder: "CONTACTS",
    label: "CONTACT",
    noun: "FILE",
    plural: "FILES",
    key: "C",
    fields: RECORD_FIELDS,
    facts: CONTACT_FACTS,
    labels: { hex: "DISCOVERED" },
    headings: { tag: "MET" },
    limit: leftLimit("contact", CONTACT_FACTS),
  },
  place: {
    folder: "PLACES",
    label: "PLACE",
    noun: "FILE",
    plural: "FILES",
    key: "P",
    fields: RECORD_FIELDS,
    facts: PLACE_FACTS,
    limit: leftLimit("place", PLACE_FACTS),
  },
  relic: {
    folder: "RELICS",
    label: "RELIC",
    noun: "FILE",
    plural: "FILES",
    key: "R",
    fields: RECORD_FIELDS,
    facts: RECORD_FACTS,
  },
  signal: {
    folder: "SIGNALS",
    label: "SIGNAL",
    noun: "RECORDING",
    plural: "RECORDINGS",
    key: "S",
    fields: RECORD_FIELDS,
    facts: RECORD_FACTS,
  },
  note: {
    folder: "NOTES",
    label: "NOTE",
    noun: "NOTE",
    plural: "NOTES",
    fields: ["title"],
  },
};

const FACT_LABELS = {
  title: "NAME",
  hex: "LOCATION",
  physique: "BODY",
  hair: "HAIR",
  voice: "VOICE",
  nature: "NATURE",
  vocation: "VOCATION",
  faction: "FACTION",
  type: "TYPE",
  sky: "SKY",
  temp: "TEMP",
  air: "AIR",
  gravity: "GRAVITY",
};

const TITLE_MAX_LENGTH = 80;

export const factLabel = (kind, fact) => KINDS[kind].labels?.[fact] ?? FACT_LABELS[fact];

export const limitOf = (kind, field) => (KINDS[kind]?.facts?.some(([left]) => left === field) && KINDS[kind].limit) || TITLE_MAX_LENGTH;

export const NUMBERS = { cycle: { label: "CYCLE", max: 999, length: 3 }, hex: { label: "HEX", max: LAST_HEX, length: 2, optional: true } };

export const NUMBER_FIELDS = Object.keys(NUMBERS);

export const HEX_TAG = "H";

export const capNumber = (field, digits) => {
  const { length, max } = NUMBERS[field];
  return digits.length < length ? digits : String(Math.min(Math.max(Number(digits), 1), max)).padStart(length, "0");
};

export const validNumber = (field, value) =>
  String(value).length === NUMBERS[field].length && Number(value) >= 1 && Number(value) <= NUMBERS[field].max;

export const FILING_KINDS = Object.keys(KINDS).filter((kind) => KINDS[kind].key);

export const DATABASE_KINDS = Object.keys(KINDS).filter((kind) => KINDS[kind].facts);

export const countLabel = (kind, count) => `${count} ${count === 1 ? KINDS[kind].noun : KINDS[kind].plural}`;

export const numberLabel = (value, field = "hex") =>
  value === "" || value === undefined ? "-".repeat(NUMBERS[field].length) : String(value).padStart(NUMBERS[field].length, "0");

export default KINDS;
