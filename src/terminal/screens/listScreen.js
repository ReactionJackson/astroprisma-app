import KINDS, { DATABASE_KINDS, countLabel, numberLabel } from "../kinds";
import { contentRows, firstVisible, fit, frame, tabRow } from "../layout";
import KEYS from "./keys";

// Constants:
const HEADINGS = { cycle: "CYC", hex: "HEX" };
const PROMPT_KEYS = [
  { key: "↵", label: "NEXT", action: { type: "enter" } },
  { key: "←", label: "PREV", action: { type: "none" } },
  KEYS.back,
];
const VIEW_KEY = { key: "←→", label: "VIEW", action: { type: "none" } };

const columnsFor = (kind, narrow) => {
  if (kind === "log") return narrow ? { cycle: 0, hex: 4, title: 8 } : { cycle: 0, hex: 5, title: 10 };
  if (kind === "note") return { title: 0 };
  return narrow ? { hex: 0, title: 4 } : { hex: 0, title: 5 };
};

const databaseTabs = (kind, cols) =>
  tabRow(
    DATABASE_KINDS.map((id) => ({ label: KINDS[id].folder, active: id === kind, action: { type: "databaseTab", kind: id } })),
    cols,
  );

const withLeader = (text, cols) => (text.length + 2 >= cols ? fit(text, cols) : `${text} ${".".repeat(cols - text.length - 1)}`);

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
  const { cols } = grid;
  const kind = KINDS[view.kind];
  const inDatabase = DATABASE_KINDS.includes(view.kind);
  const columns = columnsFor(view.kind, cols < 48);
  const titleWidth = cols - columns.title - 1;
  const listed = files.filter((file) => file.kind === view.kind);
  const headings = { ...HEADINGS, title: view.kind === "log" ? "ENTRY" : "TITLE" };
  const heading = place(columns, headings);
  const tabs = inDatabase ? [databaseTabs(view.kind, cols)] : [];
  const space = Math.max(1, contentRows(grid) - 2 - tabs.length);
  const first = firstVisible(Math.min(selected, listed.length - 1), listed.length, space);
  const onPrompt = selected === listed.length;
  const body = [...tabs, { text: fit(heading, cols), tone: "dim" }];

  listed.slice(first, first + space).forEach((file, offset) => {
    const row = place(columns, {
      cycle: numberLabel(file.cycle),
      hex: numberLabel(file.hex),
      title: fit(file.title || "UNTITLED", titleWidth),
    });
    const text = inDatabase ? withLeader(row, cols) : fit(row, cols);
    body.push({
      text,
      spans: inDatabase ? [{ from: row.length, to: text.length, tone: "dim" }] : undefined,
      action: { type: "open", id: file.id },
      inverted: first + offset === selected,
      tone: file.title ? undefined : "dim",
    });
  });

  const index = DATABASE_KINDS.indexOf(view.kind);
  const turn = (step) => ({ type: "databaseTab", kind: DATABASE_KINDS[(index + step + DATABASE_KINDS.length) % DATABASE_KINDS.length] });
  const promptRow = body.length;
  const prompt = promptLine({ kind: view.kind, columns, entry, width: titleWidth });
  body.push(prompt.line);

  return {
    ...frame({
      grid,
      title: inDatabase ? "DATABASE" : kind.folder,
      info: countLabel(view.kind, listed.length),
      body,
      keys: onPrompt ? PROMPT_KEYS : [...(inDatabase ? [VIEW_KEY] : []), KEYS.select, KEYS.open, KEYS.erase, KEYS.find, KEYS.back],
      cursor: onPrompt ? { row: promptRow, col: prompt.col } : null,
    }),
    items: [...listed.map(({ id }) => ({ type: "open", id })), { type: "prompt" }],
    files: listed,
    shortcuts: inDatabase ? { ArrowLeft: turn(-1), ArrowRight: turn(1), Tab: turn(1) } : undefined,
  };
};

export default listScreen;
