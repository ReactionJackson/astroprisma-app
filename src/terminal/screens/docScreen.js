import { formatDate, formatTime } from "../calendar";
import { placesAt } from "../hexes";
import KINDS, { NUMBERS, NUMBER_FIELDS, numberLabel } from "../kinds";
import { HEADER_ROWS, contentRows, fit, frame, scrolledFirst, shown } from "../layout";
import wrapText, { locateCaret } from "../wrapText";
import KEYS from "./keys";

// Constants:
export const FILE_HINT = { key: "SELECT ↵", label: "FILE NAME", action: { type: "none" } };
export const FILE_KEY = { key: "↵", label: "FILE THIS NAME", action: { type: "fileName" } };

export const highlightFor = ({ text, start }, selection) => {
  const end = start + text.length;
  const from = Math.max(selection.start, start);
  const to = Math.min(selection.end, end) + (selection.end > end ? 1 : 0);
  return to > from ? [from - start, to - start] : undefined;
};

export const linkSpans = (line, links) =>
  links
    .filter(({ from, to }) => to > line.start && from < line.start + line.text.length)
    .map(({ from, to, id }) => ({
      from: Math.max(0, from - line.start),
      to: Math.min(line.text.length, to - line.start),
      tone: "link",
      action: { type: "open", id, link: true },
    }));

const metaLine = ({ file, files, field, cols }) => {
  const narrow = cols < 48;
  const isLog = file.kind === "log";
  const spans = [];
  const fieldStarts = {};
  let text = "";

  const add = (piece, span) => {
    if (span) spans.push({ from: text.length, to: text.length + piece.length, ...span });
    text += piece;
  };
  const addNumber = (name, label) => {
    add(label);
    fieldStarts[name] = text.length;
    const value = name === field ? String(file[name] ?? "").padEnd(NUMBERS[name].length) : numberLabel(file[name], name);
    add(value, { tone: "normal", action: { type: "field", field: name } });
  };

  if (isLog) addNumber("cycle", narrow ? "C." : "CYC ");
  else add(KINDS[file.kind].label);

  if (KINDS[file.kind].fields.includes("hex")) {
    add(" · ");
    addNumber("hex", "HEX ");
    const [place] = file.kind === "place" ? [] : placesAt(files, file.hex);
    if (place) {
      add(" (");
      add(place.title, { tone: "link", action: { type: "open", id: place.id, link: true } });
      add(")");
    }
  }
  if (isLog) {
    add(` · ${formatDate(file.date, narrow)}`);
    if (!narrow) add(` · ${formatTime(file.createdAt)}`);
  }

  return { line: { text: fit(text, cols), tone: "dim", spans }, fieldStarts };
};

const docScreen = ({ grid, view, file, files, linker, selection, candidate, scroll }) => {
  const { cols } = grid;
  const { field } = view;
  const hasSelection = selection.start !== selection.end;
  const caret = selection.backward ? selection.start : selection.end;
  const highlight = (line, lineField) =>
    hasSelection && lineField === field ? highlightFor(line, selection) : undefined;
  const meta = metaLine({ file, files, field, cols });
  const body = [];
  const titleLines = wrapText(file.title || (field === "title" ? "" : "UNTITLED"), cols);
  const titleLinks = linker(file.title, file.id);

  titleLines.forEach((line) => {
    body.push({
      text: line.text,
      underline: true,
      tone: file.title ? "bright" : "dim",
      spans: linkSpans(line, titleLinks),
      highlight: highlight(line, "title"),
      edit: { field: "title", start: line.start, length: line.text.length },
    });
  });
  const metaRow = body.length;
  body.push(meta.line, { text: "" });

  const bodyRow = body.length;
  const bodyLines = wrapText(file.body, cols);
  const bodyLinks = linker(file.body, file.id);
  const space = Math.max(1, contentRows(grid) - bodyRow);
  const bodyCaret = locateCaret(bodyLines, field === "body" ? caret : 0);
  const target = field === "body" ? bodyCaret.line : null;
  const first = scrolledFirst(scroll, { auto: Math.max(0, (target ?? 0) - space + 1), target, total: bodyLines.length, space });

  bodyLines.slice(first, first + space).forEach((line) => {
    body.push({
      text: line.text,
      spans: linkSpans(line, bodyLinks),
      highlight: highlight(line, "body"),
      edit: { field: "body", start: line.start, length: line.text.length },
    });
  });

  const titleCaret = locateCaret(titleLines, caret);
  const cursor = NUMBER_FIELDS.includes(field)
    ? { row: metaRow, col: meta.fieldStarts[field] + Math.min(caret, NUMBERS[field].length) }
    : field === "title"
      ? { row: titleCaret.line, col: titleCaret.col }
      : shown(bodyCaret.line, first, space) && { row: bodyRow + bodyCaret.line - first, col: bodyCaret.col };

  return {
    ...frame({
      grid,
      body,
      keys: [KEYS.back, ...(view.field === "body" ? [candidate ? FILE_KEY : FILE_HINT] : []), KEYS.find, KEYS.field, KEYS.eraseDoc],
      cursor: hasSelection ? null : cursor,
      scrollbar: { top: bodyRow, rows: space, first, total: bodyLines.length },
    }),
    items: [],
    bodyRow: bodyRow + HEADER_ROWS,
  };
};

export default docScreen;
