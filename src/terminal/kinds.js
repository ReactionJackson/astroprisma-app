import { LAST_HEX } from "./hexes";

const labelled = (...labels) => `${labels.map((label) => `${label}: `).join("\n")}\n\n`;

const RECORD_FIELDS = ["hex", "title"];

const KINDS = {
  log: {
    folder: "SHIP'S LOG",
    label: "LOG",
    noun: "ENTRY",
    plural: "ENTRIES",
    prompt: "TITLE",
    fields: ["cycle", "hex", "title"],
  },
  contact: {
    folder: "CONTACTS",
    label: "CONTACT",
    noun: "FILE",
    plural: "FILES",
    prompt: "CONTACT",
    key: "C",
    fields: RECORD_FIELDS,
    template: labelled("AKA", "TRADE", "SIDES WITH", "WANTS", "OWES / OWED"),
  },
  place: {
    folder: "PLACES",
    label: "PLACE",
    noun: "FILE",
    plural: "FILES",
    prompt: "PLACE",
    key: "P",
    fields: RECORD_FIELDS,
    template: labelled("AKA", "KIND", "RUN BY", "TRADE", "DANGERS", "COULD LIVE HERE"),
  },
  relic: {
    folder: "RELICS",
    label: "RELIC",
    noun: "FILE",
    plural: "FILES",
    prompt: "RELIC",
    key: "R",
    fields: RECORD_FIELDS,
    template: labelled("AKA", "CONDITION", "WHAT IT DOES", "WHO WOULD WANT IT"),
  },
  signal: {
    folder: "SIGNALS",
    label: "SIGNAL",
    noun: "RECORDING",
    plural: "RECORDINGS",
    prompt: "SIGNAL",
    key: "S",
    fields: RECORD_FIELDS,
    template: `${labelled("FREQUENCY", "SOURCE")}TRANSCRIPT:\n`,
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

export const NUMBERS = { cycle: { label: "CYC", max: 99 }, hex: { label: "HEX", max: LAST_HEX } };

export const NUMBER_FIELDS = Object.keys(NUMBERS);

export const NUMBER_LENGTH = 2;

export const capNumber = (field, digits) =>
  digits.length < NUMBER_LENGTH ? digits : String(Math.min(Number(digits), NUMBERS[field].max)).padStart(NUMBER_LENGTH, "0");

export const validNumber = (field, value) =>
  String(value).length === NUMBER_LENGTH && Number(value) >= 1 && Number(value) <= NUMBERS[field].max;

export const FILING_KINDS = Object.keys(KINDS).filter((kind) => KINDS[kind].key);

export const countLabel = (kind, count) => `${count} ${count === 1 ? KINDS[kind].noun : KINDS[kind].plural}`;

export const fieldValue = (body, label) =>
  body.match(new RegExp(`^${label}:[ \\t]*(.*)$`, "im"))?.[1].trim() ?? "";

export const caretStart = (file) => {
  const { template } = KINDS[file.kind];
  return template && file.body === template ? template.indexOf("\n") : file.body.length;
};

export const hasText = (file) => Boolean(file.body.trim()) && file.body !== KINDS[file.kind].template;

export const numberLabel = (value) => (value === "" || value === undefined ? "--" : String(value).padStart(2, "0"));

export default KINDS;
