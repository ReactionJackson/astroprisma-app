import { placesAt } from "../hexes";
import KINDS, { FACT_LABELS, NUMBER_FIELDS, NUMBER_LENGTH, numberLabel } from "../kinds";
import { HEADER_ROWS, contentRows, fit, frame, rule } from "../layout";
import { canScan } from "../scan";
import wrapText, { locateCaret } from "../wrapText";
import { FILE_HINT, FILE_KEY, highlightFor, linkSpans } from "./docScreen";
import KEYS from "./keys";

// Constants:
const TWO_COLUMN_MIN = 48;
const COLUMN_GAP = 2;
const NUMBER_GAP = 3;
const UNKNOWN_FACTS = ["trade", "faction"];
const SCAN_KEY = { key: "^S", label: "RESCAN", action: { type: "rescan" } };

const labelWidthOf = (facts) => Math.max(...facts.map((fact) => FACT_LABELS[fact].length)) + 1;

const placeholderFor = (fact) => (fact === "title" ? "UNTITLED" : UNKNOWN_FACTS.includes(fact) ? "UNKNOWN" : "");

const slotRows = (rows, cols) => {
  if (cols < TWO_COLUMN_MIN) {
    const labelWidth = labelWidthOf(rows.flat());
    return rows.flat().map((fact) => [{ fact, column: 0, col: 0, width: cols, labelWidth, region: [0, Infinity] }]);
  }

  const half = Math.floor((cols - COLUMN_GAP) / 2);
  const right = half + COLUMN_GAP;
  const leftLabel = labelWidthOf(rows.map(([fact]) => fact));
  const rightLabel = labelWidthOf(rows.map(([, fact]) => fact).filter(Boolean));

  return rows.map(([first, second, third]) => {
    const split = third ? right + rightLabel + (NUMBER_FIELDS.includes(second) ? NUMBER_LENGTH + NUMBER_GAP : Math.floor((cols - right) / 2)) : cols;
    return [
      { fact: first, column: 0, col: 0, width: half, labelWidth: leftLabel, region: [0, right] },
      ...(second ? [{ fact: second, column: 1, col: right, width: split - right, labelWidth: rightLabel, region: [right, third ? split : Infinity] }] : []),
      ...(third ? [{ fact: third, column: 1, col: split, width: cols - split, labelWidth: labelWidthOf([third]), region: [split, Infinity] }] : []),
    ];
  });
};

const numberLines = ({ file, files, fact, focused, labelWidth, caret }) => {
  const value = focused ? String(file[fact] ?? "").padEnd(NUMBER_LENGTH) : numberLabel(file[fact]);
  const [place] = fact === "hex" && file.kind !== "place" && !focused ? placesAt(files, file.hex) : [];
  const label = { from: 0, to: labelWidth, tone: "dim" };
  const link = { from: labelWidth, to: labelWidth + value.length, tone: "link", action: { type: "open", id: place?.id, link: true } };

  return {
    lines: [
      {
        text: `${FACT_LABELS[fact].padEnd(labelWidth)}${value}`,
        spans: place ? [label, link] : [label],
        edit: { field: fact, start: 0, length: NUMBER_LENGTH, from: labelWidth },
      },
    ],
    cursor: focused ? { line: 0, col: labelWidth + Math.min(caret, NUMBER_LENGTH) } : null,
  };
};

const textLines = ({ file, fact, focused, width, labelWidth, selection, caret }) => {
  const value = String(file[fact] ?? "");
  const wrapped = wrapText(`${" ".repeat(labelWidth)}${value || (focused ? "" : placeholderFor(fact))}`, width);
  const shifted = { start: selection.start + labelWidth, end: selection.end + labelWidth };
  const at = focused ? locateCaret(wrapped, caret + labelWidth) : null;

  return {
    lines: wrapped.map((line, index) => {
      const from = index ? 0 : labelWidth;
      return {
        text: index ? line.text : `${FACT_LABELS[fact].padEnd(labelWidth)}${line.text.slice(labelWidth)}`,
        tone: value ? (fact === "title" ? "bright" : "normal") : "dim",
        spans: index ? [] : [{ from: 0, to: labelWidth, tone: "dim" }],
        highlight: focused && selection.start !== selection.end ? highlightFor(line, shifted) : undefined,
        edit: {
          field: fact,
          start: value ? line.start + from - labelWidth : 0,
          length: value ? Math.max(0, line.text.length - from) : 0,
          from,
        },
      };
    }),
    cursor: at && { line: at.line, col: at.col },
  };
};

const merge = (pieces) =>
  pieces.reduce(
    (line, { cell, col, region }) => {
      if (!cell) return line;
      const shift = (span) => ({ ...span, from: span.from + col, to: span.to + col });
      return {
        text: `${line.text.padEnd(col)}${cell.text}`,
        spans: [...line.spans, { from: col, to: col + cell.text.length, tone: cell.tone ?? "normal" }, ...(cell.spans ?? []).map(shift)],
        edits: cell.edit ? [...line.edits, { ...cell.edit, from: col + cell.edit.from, region }] : line.edits,
        highlight: cell.highlight ? cell.highlight.map((at) => at + col) : line.highlight,
      };
    },
    { text: "", spans: [], edits: [] },
  );

const neighboursOf = (rows) => {
  const factIn = (row, column) => (row.find((slot) => slot.column === column) ?? row[0]).fact;
  const neighbours = { body: { up: factIn(rows.at(-1), 0) } };

  rows.forEach((row, index) =>
    row.forEach(({ fact, column }) => {
      neighbours[fact] = {
        up: index ? factIn(rows[index - 1], column) : undefined,
        down: index < rows.length - 1 ? factIn(rows[index + 1], column) : "body",
      };
    }),
  );
  return neighbours;
};

const recordScreen = ({ grid, view, file, files, linker, selection, candidate }) => {
  const { cols } = grid;
  const { field } = view;
  const kind = KINDS[file.kind];
  const rows = slotRows(kind.facts, cols);
  const caret = selection.backward ? selection.start : selection.end;
  const hasSelection = selection.start !== selection.end;
  const body = [];
  let cursor = null;

  rows.forEach((row) => {
    const cells = row.map((slot) => {
      const focused = slot.fact === field;
      const build = NUMBER_FIELDS.includes(slot.fact) ? numberLines : textLines;
      return { ...slot, ...build({ file, files, fact: slot.fact, focused, width: slot.width, labelWidth: slot.labelWidth, selection, caret }) };
    });
    cells.forEach((cell) => {
      if (cell.cursor) cursor = { row: body.length + cell.cursor.line, col: cell.col + cell.cursor.col };
    });
    const height = Math.max(...cells.map(({ lines }) => lines.length));
    for (let line = 0; line < height; line += 1) body.push(merge(cells.map(({ lines, col, region }) => ({ cell: lines[line], col, region }))));
  });
  body.push({ text: rule(cols), tone: "dim" });

  const bodyTop = body.length;
  const space = Math.max(1, contentRows(grid) - bodyTop);
  const bodyLines = wrapText(file.body, cols);
  const bodyLinks = linker(file.body, file.id);
  const bodyCaret = locateCaret(bodyLines, field === "body" ? caret : 0);
  const first = field === "body" ? Math.max(0, bodyCaret.line - space + 1) : 0;

  bodyLines.slice(first, first + space).forEach((line) => {
    body.push({
      text: line.text,
      spans: linkSpans(line, bodyLinks),
      highlight: field === "body" && hasSelection ? highlightFor(line, selection) : undefined,
      edit: { field: "body", start: line.start, length: line.text.length },
    });
  });
  if (field === "body") cursor = { row: bodyTop + bodyCaret.line - first, col: bodyCaret.col };
  const words = file.body.split(/\s+/).filter(Boolean).length;

  return {
    ...frame({
      grid,
      title: fit(`${kind.folder} ▸ ${file.title || "UNTITLED"}`, cols - 12),
      info: `${words} WORD${words === 1 ? "" : "S"}`,
      body,
      keys: [KEYS.back, candidate ? FILE_KEY : canScan(file.kind, field) ? SCAN_KEY : FILE_HINT, KEYS.find, KEYS.field],
      cursor: hasSelection ? null : cursor,
    }),
    items: [],
    bodyRow: bodyTop + HEADER_ROWS,
    order: rows.flat().map(({ fact }) => fact),
    neighbours: neighboursOf(rows),
    wraps: Object.fromEntries([...rows.flat().map(({ fact, width, labelWidth }) => [fact, { width, indent: labelWidth }]), ["body", { width: cols, indent: 0 }]]),
  };
};

export default recordScreen;
