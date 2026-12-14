import { formatDate, formatTime } from "../calendar";
import KINDS from "../kinds";
import { findReferences } from "../links";
import { fit, frame } from "../layout";
import wrapText, { locateCaret } from "../wrapText";
import KEYS from "./keys";

const cycleLabel = (cycle) => String(cycle).padStart(3, "0");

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
      tone: "bright",
      action: { type: "open", id, link: true },
    }));

const metaLine = ({ file, field, cols }) => {
  if (file.kind !== "log") {
    const text = `${KINDS[file.kind].label} · FILED ${formatDate(file.date, cols < 48)}`;
    return { line: { text: fit(text, cols), tone: "dim" } };
  }

  const prefix = `${cols < 48 ? "C." : "CYCLE "}${cycleLabel(file.cycle)} · HEX `;
  const hex = field === "hex" ? file.hex : file.hex || "--";
  const text = `${prefix}${hex.padEnd(2)} · ${formatDate(file.date, cols < 48)} · ${formatTime(file.date)}`;
  return {
    line: {
      text: fit(text, cols),
      tone: "dim",
      spans: [{ from: prefix.length - 4, to: prefix.length + 2, action: { type: "field", field: "hex" }, tone: "normal" }],
    },
    hexCol: prefix.length,
  };
};

const namedIn = (file, files, linker) => {
  const ids = [...new Set([file.title, file.body].flatMap((text) => linker(text, file.id)).map(({ id }) => id))];
  return ids.map((id) => files.find((item) => item.id === id)).filter(Boolean);
};

const referenceLine = ({ file, files, linker, cols }) => {
  const isLog = file.kind === "log";
  const references = isLog ? namedIn(file, files, linker) : findReferences(files, linker, file.id);
  const label = isLog ? "NAMED    " : "SEEN IN  ";
  if (!references.length) return { text: fit(`${label}${isLog ? "NONE ON FILE · ^K FILES A NAME" : "NOTHING YET"}`, cols), tone: "dim" };

  const spans = [];
  let text = label;
  references.forEach((reference, index) => {
    const name = reference.kind === "log" ? `CYCLE ${cycleLabel(reference.cycle)}` : reference.title || "UNTITLED";
    const piece = `${index ? " · " : ""}${name}`;
    if (text.length + piece.length > cols - 4) return;
    const from = text.length + (index ? 3 : 0);
    spans.push({ from, to: from + name.length, tone: "normal", action: { type: "open", id: reference.id } });
    text += piece;
  });
  const hidden = references.length - spans.length;
  if (hidden) text += ` +${hidden}`;
  return { text, tone: "dim", spans };
};

const docScreen = ({ grid, view, file, files, linker, selection }) => {
  const { cols, rows } = grid;
  const { field } = view;
  const kind = KINDS[file.kind];
  const hasSelection = selection.start !== selection.end;
  const caret = selection.backward ? selection.start : selection.end;
  const highlight = (line, lineField) =>
    hasSelection && lineField === field ? highlightFor(line, selection) : undefined;
  const meta = metaLine({ file, field, cols });
  const body = [meta.line];
  const titleLines = wrapText(file.title || (field === "title" ? "" : "UNTITLED"), cols);
  const titleLinks = linker(file.title, file.id);
  const titleRow = body.length;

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
  body.push(referenceLine({ file, files, linker, cols }));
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
  const cursors = {
    title: { row: titleRow + titleCaret.line, col: titleCaret.col },
    body: { row: bodyRow + bodyCaret.line - first, col: bodyCaret.col },
    hex: { row: 0, col: meta.hexCol + Math.min(caret, 2) },
  };
  const words = file.body.split(/\s+/).filter(Boolean).length;
  const name = file.kind === "log" ? `CYCLE ${cycleLabel(file.cycle)}` : file.title || "UNTITLED";

  return {
    ...frame({
      grid,
      title: fit(`${file.kind === "log" ? "LOG" : kind.folder} ▸ ${name}`, cols - 12),
      info: `${words} WORD${words === 1 ? "" : "S"}`,
      body,
      keys: [KEYS.back, KEYS.file, KEYS.find, ...(file.kind === "log" ? [KEYS.field] : [])],
      cursor: hasSelection ? null : cursors[field],
    }),
    items: [],
    bodyRow: bodyRow + 1,
  };
};

export default docScreen;
