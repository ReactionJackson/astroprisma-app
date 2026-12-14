import KINDS, { countLabel, numberLabel } from "../kinds";
import { firstVisible, fit, frame } from "../layout";
import KEYS from "./keys";

// Constants:
const HEADINGS = { cycle: "CYC", hex: "HEX" };
const PROMPT_KEYS = [
  { key: "↵", label: "NEXT", action: { type: "enter" } },
  { key: "←", label: "PREV", action: { type: "none" } },
  KEYS.back,
];

const columnsFor = (kind, narrow) => {
  if (kind === "log") return narrow ? { cycle: 0, hex: 4, title: 8 } : { cycle: 0, hex: 5, title: 10 };
  if (kind === "note") return { title: 0 };
  return narrow ? { hex: 0, title: 4 } : { hex: 0, title: 5 };
};

const place = (columns, values) =>
  Object.entries(columns).reduce((text, [field, column]) => `${text.padEnd(column)}${values[field] ?? ""}`, "");

const promptLine = ({ kind, columns, entry, width }) => {
  const values = {};
  const spans = [];
  const typedIn = (field) => (field === "title" ? entry.title.slice(-width) : entry[field]);

  KINDS[kind].fields.forEach((field) => {
    const typed = typedIn(field);
    const shown = typed || (field === "title" ? KINDS[kind].prompt : "00");
    const from = columns[field];

    values[field] = shown;
    spans.push({ from, to: from + shown.length, tone: typed ? undefined : "placeholder", action: { type: "promptField", field } });
  });

  const field = entry.field ?? KINDS[kind].fields[0];
  return { line: { text: place(columns, values), spans, action: { type: "prompt" } }, col: columns[field] + typedIn(field).length };
};

const listScreen = ({ grid, view, files, selected, entry }) => {
  const { cols, rows } = grid;
  const kind = KINDS[view.kind];
  const columns = columnsFor(view.kind, cols < 48);
  const titleWidth = cols - columns.title - 1;
  const listed = files.filter((file) => file.kind === view.kind);
  const headings = { ...HEADINGS, title: view.kind === "log" ? "ENTRY" : "NAME" };
  const heading = place(columns, headings);
  const space = Math.max(1, rows - 4);
  const first = firstVisible(Math.min(selected, listed.length - 1), listed.length, space);
  const onPrompt = selected === listed.length;
  const body = [{ text: fit(heading, cols), tone: "dim" }];

  listed.slice(first, first + space).forEach((file, offset) => {
    const row = place(columns, {
      cycle: numberLabel(file.cycle),
      hex: numberLabel(file.hex),
      title: fit(file.title || "UNTITLED", titleWidth),
    });
    body.push({
      text: fit(row, cols),
      action: { type: "open", id: file.id },
      inverted: first + offset === selected,
      tone: file.title ? undefined : "dim",
    });
  });

  const promptRow = body.length;
  const prompt = promptLine({ kind: view.kind, columns, entry, width: titleWidth });
  body.push(prompt.line);

  return {
    ...frame({
      grid,
      title: kind.folder,
      info: countLabel(view.kind, listed.length),
      body,
      keys: onPrompt ? PROMPT_KEYS : [KEYS.select, KEYS.open, KEYS.erase, KEYS.find, KEYS.back],
      cursor: onPrompt ? { row: promptRow, col: prompt.col } : null,
    }),
    items: [...listed.map(({ id }) => ({ type: "open", id })), { type: "prompt" }],
    files: listed,
  };
};

export default listScreen;
