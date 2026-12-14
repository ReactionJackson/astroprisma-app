import { fieldValue } from "./kinds";

const MIN_NAME_LENGTH = 2;
const MIN_FIRST_NAME_LENGTH = 3;
const CYCLE_PATTERN = "CYC(?:LE)?\\s+\\d{1,2}";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const namesOf = (file) =>
  [file.title, ...fieldValue(file.body, "AKA").split(/[,/;]/)]
    .map((name) => name.trim().toUpperCase().replace(/\s+/g, " "))
    .filter((name) => name.length >= MIN_NAME_LENGTH);

const firstNameOf = (file) => {
  const words = file.title.trim().toUpperCase().split(/\s+/);
  return file.kind === "contact" && words.length > 1 && words[0].length >= MIN_FIRST_NAME_LENGTH ? words[0] : null;
};

export const createLinker = (files) => {
  const targets = new Map();
  const cycles = new Map();
  const firstNames = new Map();

  files.forEach((file) => {
    if (file.kind !== "log") namesOf(file).forEach((name) => targets.has(name) || targets.set(name, file.id));
    else if (!cycles.has(Number(file.cycle))) cycles.set(Number(file.cycle), file.id);

    const first = firstNameOf(file);
    if (first) firstNames.set(first, firstNames.has(first) ? null : file.id);
  });
  firstNames.forEach((id, name) => id && !targets.has(name) && targets.set(name, id));

  const names = [...targets.keys()].sort((a, b) => b.length - a.length).map(escape);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${[...names.map((name) => name.replace(/ /g, "\\s+")), CYCLE_PATTERN].join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );

  return (text, selfId) => {
    const links = [];

    for (const match of text.matchAll(pattern)) {
      const word = match[0].toUpperCase().replace(/\s+/g, " ");
      const cycle = word.match(/^CYC(?:LE)? (\d+)$/);
      const id = cycle ? cycles.get(Number(cycle[1])) : targets.get(word);
      if (id && id !== selfId) links.push({ from: match.index, to: match.index + match[0].length, id });
    }
    return links;
  };
};

export const findReferences = (files, linker, id) =>
  files.filter(
    (file) =>
      file.id !== id &&
      [file.title, file.body].some((text) => linker(text, file.id).some((link) => link.id === id)),
  );
