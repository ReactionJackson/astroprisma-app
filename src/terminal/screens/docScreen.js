import { formatDate, formatTime } from "../calendar";
import { placesAt } from "../hexes";
import KINDS, { NUMBER_FIELDS, NUMBER_LENGTH, numberLabel } from "../kinds";
import { findReferences } from "../links";
import { fit, frame } from "../layout";
import wrapText, { locateCaret } from "../wrapText";
import KEYS from "./keys";

// Constants:
const FILE_HINT = { key: "SELECT ↵", label: "FILE NAME", action: { type: "none" } };
const FILE_KEY = { key: "↵", label: "FILE THIS NAME", action: { type: "fileName" } };

const highlightFor = ({ text, start }, selection) => {
  const end = start + text.length;
  const from = Math.max(selection.start, start);
  const to = Math.min(selection.end, end) + (selection.end > end ? 1 : 0);
  return to > from ? [from - start, to - start] : undefined;
};

const linkSpans = (line, links) =>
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
    const value = name === field ? String(file[name] ?? "").padEnd(NUMBER_LENGTH) : numberLabel(file[name]);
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
  add(` · ${isLog ? "" : "FILED "}${formatDate(file.date, narrow)}`);
  if (isLog && !narrow) add(` · ${formatTime(file.createdAt)}`);

  return { line: { text: fit(text, cols), tone: "dim", spans }, fieldStarts };
};

const namedIn = (file, files, linker) => {
  const ids = [...new Set([file.title, file.body].flatMap((text) => linker(text, file.id)).map(({ id }) => id))];
  return ids.map((id) => files.find((item) => item.id === id)).filter(Boolean);
};

const referenceLine = ({ file, files, linker, cols }) => {
  const isLog = file.kind === "log";
  const references = isLog ? namedIn(file, files, linker) : findReferences(files, linker, file.id);
  if (!references.length) return null;

  const spans = [];
  let text = isLog ? "MENTIONS  " : "SEEN IN   ";
  references.forEach((reference, index) => {
    const name = reference.kind === "log" ? `CYC ${numberLabel(reference.cycle)}` : reference.title || "UNTITLED";
    const piece = `${index ? " · " : ""}${name}`;
    if (text.length + piece.length > cols - 4) return;
    const from = text.length + (index ? 3 : 0);
    spans.push({ from, to: from + name.length, tone: "link", action: { type: "open", id: reference.id } });
    text += piece;
  });
  const hidden = references.length - spans.length;
  if (hidden) text += ` +${hidden}`;
  return { text, tone: "dim", spans };
};

const docScreen = ({ grid, view, file, files, linker, selection, candidate }) => {
  const { cols, rows } = grid;
  const { field } = view;
  const kind = KINDS[file.kind];
  const hasSelection = selection.start !== selection.end;
  const caret = selection.backward ? selection.start : selection.end;
  const highlight = (line, lineField) =>
    hasSelection && lineField === field ? highlightFor(line, selection) : undefined;
  const meta = metaLine({ file, files, field, cols });
  const body = [meta.line];
  const titleLines = wrapText(file.title || (field === "title" ? "" : "UNTITLED"), cols);
  const titleLinks = linker(file.title, file.id);
  const titleRow = body.length;
  const references = referenceLine({ file, files, linker, cols });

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
  if (references) body.push(references);
  body.push({ text: "" });

  const bodyRow = body.length;
  const bodyLines = wrapText(file.body, cols);
  const bodyLinks = linker(file.body, file.id);
  const space = Math.max(1, rows - 2 - bodyRow);
  const bodyCaret = locateCaret(bodyLines, field === "body" ? caret : 0);
  const first = field === "body" ? Math.max(0, bodyCaret.line - space + 1) : 0;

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
    ? { row: 0, col: meta.fieldStarts[field] + Math.min(caret, NUMBER_LENGTH) }
    : field === "title"
      ? { row: titleRow + titleCaret.line, col: titleCaret.col }
      : { row: bodyRow + bodyCaret.line - first, col: bodyCaret.col };
  const words = file.body.split(/\s+/).filter(Boolean).length;
  const name = file.kind === "log" ? `CYC ${numberLabel(file.cycle)}` : file.title || "UNTITLED";

  return {
    ...frame({
      grid,
      title: fit(`${file.kind === "log" ? "LOG" : kind.folder} ▸ ${name}`, cols - 12),
      info: `${words} WORD${words === 1 ? "" : "S"}`,
      body,
      keys: [KEYS.back, candidate ? FILE_KEY : FILE_HINT, KEYS.find, KEYS.field],
      cursor: hasSelection ? null : cursor,
    }),
    items: [],
    bodyRow: bodyRow + 1,
  };
};

export default docScreen;
