import wrapText, { locateCaret } from "./wrapText";

// Constants:
const BRAND = "PRISMA SYSTEMS NAVCOM TERMINAL";

const BOOT_LINES = [
  "PRISMA SYSTEMS NAVCOM BIOS 4.1",
  "",
  "MEMORY CHECK ........ 64K OK",
  "PHOSPHOR ARRAY ...... ONLINE",
  "LOG ARCHIVE ......... MOUNTED",
  "",
  "WELCOME BACK, CAPTAIN.",
];

const BLANK = { text: "" };

const EMPTY_SCREEN = { lines: [], cursor: null, actions: {} };

const centred = (text) => ({ text, align: "center" });

const truncate = (text, cols) => (text.length > cols ? `${text.slice(0, cols - 3)}...` : text);

const highlightFor = ({ text, start }, selection) => {
  const end = start + text.length;
  const from = Math.max(selection.start, start);
  const to = Math.min(selection.end, end) + (selection.end > end ? 1 : 0);
  return to > from ? [from - start, to - start] : undefined;
};

const bootScreen = () => ({
  lines: BOOT_LINES.map((text) => ({ text })),
  cursor: { row: BOOT_LINES.length + 1, col: 0 },
  actions: {},
});

const listScreen = ({ entries, selected, grid }) => {
  const lines = [
    centred(BRAND),
    centred("PERSONAL LOG ARCHIVE"),
    BLANK,
    { text: "CAPTAIN'S LOG", underline: true },
    BLANK,
  ];
  const items = [
    { title: "[NEW ENTRY]", action: { type: "new" } },
    ...entries.map(({ id, title }) => ({ title: title || "UNTITLED", action: { type: "open", id } })),
  ];
  const space = Math.max(1, grid.rows - lines.length - 1);
  const first = Math.max(0, selected - space + 1);
  const actions = {};

  items.slice(first, first + space).forEach(({ title, action }, offset) => {
    const index = first + offset;
    actions[lines.length] = { ...action, index };
    lines.push({ text: truncate(`> ${title}`, grid.cols), inverted: index === selected });
  });
  lines.push({ text: ">" });

  return { lines, cursor: { row: lines.length - 1, col: 1 }, actions };
};

const entryScreen = ({ entry, number, field, selection, grid }) => {
  const label = field === "title" ? "ENTER TITLE, THEN RETURN:" : `ENTRY ${String(number).padStart(2, "0")}`;
  const lines = [centred(BRAND), { text: "< BACK [ESC]" }, BLANK, { text: label }];
  const actions = { 1: { type: "back" } };
  const hasSelection = selection.start !== selection.end;
  const caret = selection.backward ? selection.start : selection.end;
  const highlight = (line, lineField) =>
    hasSelection && lineField === field ? highlightFor(line, selection) : undefined;
  const titleLines = wrapText(entry.title || (field === "title" ? "" : "UNTITLED"), grid.cols);
  const titleRow = lines.length;

  titleLines.forEach((line) => {
    actions[lines.length] = { type: "title", start: line.start, length: line.text.length };
    lines.push({ text: line.text, underline: true, highlight: highlight(line, "title") });
  });
  lines.push(BLANK);

  const bodyRow = lines.length;
  const bodyLines = wrapText(entry.body, grid.cols);
  const space = Math.max(1, grid.rows - bodyRow);
  const bodyCaret = locateCaret(bodyLines, field === "body" ? caret : 0);
  const first = field === "body" ? Math.max(0, bodyCaret.line - space + 1) : 0;

  bodyLines.slice(first, first + space).forEach((line) => {
    actions[lines.length] = { type: "body", start: line.start, length: line.text.length };
    lines.push({ text: line.text, highlight: highlight(line, "body") });
  });

  const titleCaret = locateCaret(titleLines, caret);
  const caretCursor =
    field === "title"
      ? { row: titleRow + titleCaret.line, col: titleCaret.col }
      : { row: bodyRow + bodyCaret.line - first, col: bodyCaret.col };

  return { lines, cursor: hasSelection ? null : caretCursor, actions, bodyRow };
};

const buildScreen = ({ powered, grid, view, entries, entryIndex, selected, selection }) => {
  const entry = entries[entryIndex];

  if (!powered || !grid) return EMPTY_SCREEN;
  if (view.name === "boot") return bootScreen();
  if (view.name === "list") return listScreen({ entries, selected, grid });
  if (view.name === "entry" && entry) {
    return entryScreen({ entry, number: entryIndex + 1, field: view.field, selection, grid });
  }
  return EMPTY_SCREEN;
};

export default buildScreen;
