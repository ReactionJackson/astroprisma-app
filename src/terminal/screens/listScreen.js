import KINDS, { DATABASE_KINDS, FACT_LABELS, NUMBERS, numberLabel } from "../kinds";
import { contentRows, firstVisible, fit, frame, spread, tabRow } from "../layout";
import KEYS from "./keys";

// Constants:
const HEADINGS = { cycle: "CYCLE", hex: "HEX" };
const PROMPT_KEYS = [
  { key: "↵", label: "NEXT", action: { type: "enter" } },
  { key: "←", label: "PREV", action: { type: "none" } },
  KEYS.back,
];
const VIEW_KEY = { key: "←→", label: "VIEW", action: { type: "none" } };
const TAILS = { contact: "location" };

const columnsFor = (kind, narrow) => {
  if (kind === "log") return { cycle: 0, title: 7 };
  if (!KINDS[kind].fields.includes("hex")) return { title: 0 };
  return narrow ? { hex: 0, title: 4 } : { hex: 0, title: 5 };
};

const databaseTabs = (kind, cols) =>
  tabRow(
    DATABASE_KINDS.map((id) => ({ label: KINDS[id].folder, active: id === kind, action: { type: "databaseTab", kind: id } })),
    cols,
  );

const withLeader = (text, cols, tail) =>
  text.length + tail.length + 2 >= cols ? fit(`${text}${tail}`, cols) : `${text} ${".".repeat(cols - text.length - tail.length - 1)}${tail}`;

const place = (columns, values) =>
  Object.entries(columns).reduce((text, [field, column]) => `${text.padEnd(column)}${values[field] ?? ""}`, "");

const promptLine = ({ kind, columns, entry, width }) => {
  const values = {};
  const spans = [];
  const typedIn = (field) => (field === "title" ? entry.title.slice(-width) : entry[field]);

  KINDS[kind].fields.forEach((field) => {
    const typed = typedIn(field);
    const shown = typed || (field === "title" ? KINDS[kind].prompt : "0".repeat(NUMBERS[field].length));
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
  const headings = { ...HEADINGS, title: inDatabase ? "NAME" : "TITLE" };
  const tailFact = TAILS[view.kind];
  const heading = tailFact ? spread(place(columns, headings), FACT_LABELS[tailFact], cols) : place(columns, headings);
  const tabs = inDatabase ? [databaseTabs(view.kind, cols)] : [];
  const space = Math.max(1, contentRows(grid) - 2 - tabs.length);
  const first = firstVisible(Math.min(selected, listed.length - 1), listed.length, space);
  const onPrompt = selected === listed.length;
  const body = [...tabs, { text: fit(heading, cols), tone: "dim" }];

  listed.slice(first, first + space).forEach((file, offset) => {
    const tail = tailFact && file[tailFact] ? ` ${fit(file[tailFact], Math.floor(cols / 3))}` : "";
    const row = place(columns, {
      cycle: numberLabel(file.cycle, "cycle"),
      hex: numberLabel(file.hex),
      title: fit(file.title || "UNTITLED", titleWidth - (tail ? tail.length + 3 : 0)),
    });
    const text = inDatabase ? withLeader(row, cols, tail) : fit(row, cols);
    body.push({
      text,
      spans: inDatabase ? [{ from: row.length, to: text.length - tail.length, tone: "dim" }] : undefined,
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
      body,
      keys: onPrompt ? PROMPT_KEYS : [...(inDatabase ? [VIEW_KEY] : []), KEYS.select, KEYS.open, KEYS.erase, KEYS.find, KEYS.back],
      cursor: onPrompt ? { row: promptRow, col: prompt.col } : null,
      scrollbar: { top: tabs.length + 1, rows: space, first, total: listed.length },
    }),
    items: [...listed.map(({ id }) => ({ type: "open", id })), { type: "prompt" }],
    files: listed,
    shortcuts: inDatabase ? { ArrowLeft: turn(-1), ArrowRight: turn(1), Tab: turn(1) } : undefined,
  };
};

export default listScreen;
