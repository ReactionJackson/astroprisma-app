import KINDS, { DATABASE_KINDS, HEX_TAG, NUMBERS, numberLabel } from "../kinds";
import { contentRows, firstVisible, fit, frame, rule, scrolledFirst, tabRow } from "../layout";
import KEYS from "./keys";

// Constants:
const HEADINGS = { cycle: "CYC", tag: "LOC", title: "TITLE" };
const VIEW_KEY = { key: "←→", label: "VIEW", action: { type: "none" } };
const LOG_HEADING = "JOURNAL";

const columnsFor = (kind) => {
  if (kind === "log") return { cycle: 0, title: 5 };
  return KINDS[kind].fields.includes("hex") ? { tag: 0, hex: HEX_TAG.length, title: 5 } : { title: 0 };
};

const databaseTabs = (kind, cols) =>
  tabRow(
    DATABASE_KINDS.map((id) => ({ label: KINDS[id].folder, active: id === kind, action: { type: "databaseTab", kind: id } })),
    cols,
  );

const place = (columns, values) =>
  Object.entries(columns).reduce((text, [field, column]) => `${text.padEnd(column)}${values[field] ?? ""}`, "");

const promptLine = ({ kind, columns, entry, width }) => {
  const values = columns.tag === undefined ? {} : { tag: HEX_TAG };
  const spans = columns.tag === undefined ? [] : [{ from: columns.tag, to: columns.tag + HEX_TAG.length, tone: "dim" }];
  const typedIn = (field) => (field === "title" ? entry.title.slice(-width) : entry[field]);

  KINDS[kind].fields.forEach((field) => {
    const typed = typedIn(field);
    const shown = typed || (field === "title" ? `NEW ${KINDS[kind].label}` : "0".repeat(NUMBERS[field].length));
    const from = columns[field];

    values[field] = shown;
    spans.push({ from, to: from + shown.length, tone: typed ? undefined : "placeholder", action: { type: "promptField", field } });
  });

  const field = entry.field ?? KINDS[kind].fields[0];
  return { line: { text: place(columns, values), spans, action: { type: "prompt" } }, col: columns[field] + typedIn(field).length };
};

const listScreen = ({ grid, view, files, selected, entry, scroll }) => {
  const { cols } = grid;
  const inDatabase = DATABASE_KINDS.includes(view.kind);
  const columns = columnsFor(view.kind);
  const titleWidth = cols - columns.title - 1;
  const listed = files.filter((file) => file.kind === view.kind);
  const heading = place(columns, { ...HEADINGS, ...KINDS[view.kind].headings, title: KINDS[view.kind].facts ? "NAME" : HEADINGS.title });
  const header = inDatabase ? databaseTabs(view.kind, cols) : { text: rule(cols, LOG_HEADING), tone: "dim" };
  const space = Math.max(1, contentRows(grid) - 3);
  const target = Math.min(selected, listed.length - 1);
  const first = scrolledFirst(scroll, { auto: firstVisible(target, listed.length, space), target, total: listed.length, space });
  const onPrompt = selected === listed.length;
  const body = [header, { text: fit(heading, cols), tone: "dim" }];

  listed.slice(first, first + space).forEach((file, offset) => {
    const values = { cycle: numberLabel(file.cycle, "cycle"), tag: HEX_TAG, hex: numberLabel(file.hex), title: file.title || "UNTITLED" };
    body.push({
      text: fit(place(columns, values), cols),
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
      body,
      keys: [...(inDatabase ? [VIEW_KEY] : []), KEYS.select, KEYS.open, KEYS.erase, KEYS.find, KEYS.back],
      cursor: onPrompt ? { row: promptRow, col: prompt.col } : null,
      scrollbar: { top: 2, rows: space, first, total: listed.length },
    }),
    items: [...listed.map(({ id }) => ({ type: "open", id })), { type: "prompt" }],
    files: listed,
    shortcuts: inDatabase ? { ArrowLeft: turn(-1), ArrowRight: turn(1), Tab: turn(1) } : undefined,
  };
};

export default listScreen;
