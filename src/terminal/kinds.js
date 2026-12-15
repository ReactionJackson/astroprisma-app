import { LAST_HEX } from "./hexes";

const RECORD_FIELDS = ["hex", "title"];
const RECORD_FACTS = [["title", "hex"]];
const CONTACT_FACTS = [
  ["title", "location"],
  ["form", "style"],
  ["build", "skin"],
  ["hair", "mark"],
  ["voice", "manner"],
  ["trade", "faction"],
];

const KINDS = {
  log: {
    folder: "SHIP'S LOG",
    label: "LOG",
    noun: "ENTRY",
    plural: "ENTRIES",
    prompt: "TITLE",
    fields: ["cycle", "title"],
  },
  contact: {
    folder: "CONTACTS",
    label: "CONTACT",
    noun: "FILE",
    plural: "FILES",
    prompt: "CONTACT",
    key: "C",
    fields: ["title"],
    facts: CONTACT_FACTS,
  },
  place: {
    folder: "PLACES",
    label: "PLACE",
    noun: "FILE",
    plural: "FILES",
    prompt: "PLACE",
    key: "P",
    fields: RECORD_FIELDS,
    facts: RECORD_FACTS,
  },
  relic: {
    folder: "RELICS",
    label: "RELIC",
    noun: "FILE",
    plural: "FILES",
    prompt: "RELIC",
    key: "R",
    fields: RECORD_FIELDS,
    facts: RECORD_FACTS,
  },
  signal: {
    folder: "SIGNALS",
    label: "SIGNAL",
    noun: "RECORDING",
    plural: "RECORDINGS",
    prompt: "SIGNAL",
    key: "S",
    fields: RECORD_FIELDS,
    facts: RECORD_FACTS,
  },
  note: {
    folder: "NOTES",
    label: "NOTE",
    noun: "NOTE",
    plural: "NOTES",
    prompt: "TITLE",
    fields: ["title"],
  },
};

export const FACT_LABELS = {
  title: "NAME",
  hex: "LOCATION",
  location: "LOCATION",
  form: "FORM",
  style: "STYLE",
  build: "BUILD",
  skin: "SKIN",
  hair: "HAIR",
  mark: "MARK",
  voice: "VOICE",
  manner: "MANNER",
  trade: "TRADE",
  faction: "FACTION",
};

export const NUMBERS = { cycle: { label: "CYCLE", max: 999, length: 3 }, hex: { label: "HEX", max: LAST_HEX, length: 2 } };

export const NUMBER_FIELDS = Object.keys(NUMBERS);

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
