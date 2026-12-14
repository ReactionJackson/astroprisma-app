const fields = (...labels) => `${labels.map((label) => `${label}: `).join("\n")}\n\n`;

const KINDS = {
  log: {
    folder: "SHIP'S LOG",
    label: "LOG",
    noun: "ENTRY",
    plural: "ENTRIES",
    prompt: "NEW ENTRY",
  },
  contact: {
    folder: "CONTACTS",
    label: "CONTACT",
    noun: "FILE",
    plural: "FILES",
    prompt: "NEW CONTACT",
    key: "C",
    template: fields("AKA", "TRADE", "SIDES WITH", "LAST SEEN", "WANTS", "OWES / OWED"),
  },
  place: {
    folder: "PLACES",
    label: "PLACE",
    noun: "FILE",
    plural: "FILES",
    prompt: "NEW PLACE",
    key: "P",
    template: fields("AKA", "HEX", "KIND", "RUN BY", "TRADE", "DANGERS", "COULD LIVE HERE"),
  },
  relic: {
    folder: "RELICS",
    label: "RELIC",
    noun: "FILE",
    plural: "FILES",
    prompt: "NEW RELIC",
    key: "R",
    template: fields("AKA", "FOUND AT", "CONDITION", "WHAT IT DOES", "WHO WOULD WANT IT"),
  },
  signal: {
    folder: "SIGNALS",
    label: "SIGNAL",
    noun: "RECORDING",
    plural: "RECORDINGS",
    prompt: "NEW SIGNAL",
    template: fields("FREQUENCY", "SOURCE", "HEARD AT") + "TRANSCRIPT:\n",
  },
  note: {
    folder: "NOTES",
    label: "NOTE",
    noun: "NOTE",
    plural: "NOTES",
    prompt: "NEW NOTE",
  },
};

export const FILING_KINDS = Object.keys(KINDS).filter((kind) => KINDS[kind].key);

export const countLabel = (kind, count) => `${count} ${count === 1 ? KINDS[kind].noun : KINDS[kind].plural}`;

export const fieldValue = (body, label) =>
  body.match(new RegExp(`^${label}:[ \\t]*(.*)$`, "im"))?.[1].trim() ?? "";

export const caretStart = (file) => {
  const { template } = KINDS[file.kind];
  return template && file.body === template ? template.indexOf("\n") : file.body.length;
};

export default KINDS;
