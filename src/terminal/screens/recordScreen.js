import { placesAt } from "../hexes";
import KINDS, { HEX_TAG, factLabel, NUMBERS, NUMBER_FIELDS, numberLabel } from "../kinds";
import { HEADER_ROWS, contentRows, fit, frame, rule, scrolledFirst, shown } from "../layout";
import { canScan } from "../scan";
import wrapText, { locateCaret } from "../wrapText";
import { FILE_HINT, FILE_KEY, highlightFor, linkSpans } from "./docScreen";
import KEYS from "./keys";

// Constants:
const TWO_COLUMN_MIN = 48;
const COLUMN_GAP = 2;
const RIGHT_MIN = 12;
const SCAN_KEY = { key: "^S", label: "RESCAN", action: { type: "rescan" } };

const labelWidthOf = (kind, facts) => Math.max(...facts.map((fact) => factLabel(kind, fact).length)) + 1;

const placeholderFor = (fact) => (fact === "title" ? "UNTITLED" : "UNKNOWN");

const slotRows = (kind, cols) => {
  const { facts: rows, limit } = KINDS[kind];
  const leftLabel = labelWidthOf(kind, rows.map(([fact]) => fact));
  const rightLabel = labelWidthOf(kind, rows.map(([, fact]) => fact).filter(Boolean));
  const half = Math.floor((cols - COLUMN_GAP) / 2);
  const left = Math.max(limit ? leftLabel + limit : 0, half);
  const right = left + COLUMN_GAP;

  if (cols < TWO_COLUMN_MIN || cols - right < rightLabel + RIGHT_MIN) {
    const labelWidth = labelWidthOf(kind, rows.flat());
    return rows.flat().map((fact) => [{ fact, column: 0, col: 0, width: cols, labelWidth, region: [0, Infinity] }]);
  }

  return rows.map(([first, second]) => [
    { fact: first, column: 0, col: 0, width: left, labelWidth: leftLabel, region: [0, right] },
    ...(second ? [{ fact: second, column: 1, col: right, width: cols - right, labelWidth: rightLabel, region: [right, Infinity] }] : []),
  ]);
};

const numberLines = ({ file, files, fact, focused, width, labelWidth, caret }) => {
  const { length } = NUMBERS[fact];
  const [place] = fact === "hex" && file.kind !== "place" && !focused ? placesAt(files, file.hex) : [];
  const name = place ? fit(place.title || "UNTITLED", width - labelWidth - HEX_TAG.length - length - 1) : "";
  const from = labelWidth + (name ? name.length + 1 : 0) + HEX_TAG.length;
  const digits = focused ? String(file[fact] ?? "").padEnd(length) : numberLabel(file[fact], fact);
  const action = { type: "open", id: place?.id, link: true };

  return {
    lines: [
      {
        text: `${factLabel(file.kind, fact).padEnd(labelWidth)}${name ? `${name} ` : ""}${HEX_TAG}${digits}`,
        spans: [
          { from: 0, to: labelWidth, tone: "dim" },
          ...(name ? [{ from: labelWidth, to: labelWidth + name.length, tone: "link", action }] : []),
        ],
        edit: { field: fact, start: 0, length, from },
      },
    ],
    cursor: focused ? { line: 0, col: from + Math.min(caret, length) } : null,
  };
};

const textLines = ({ file, linker, fact, focused, width, labelWidth, selection, caret }) => {
  const value = String(file[fact] ?? "");
  const padded = `${" ".repeat(labelWidth)}${value || (focused ? "" : placeholderFor(fact))}`;
  const wrapped = wrapText(padded, width);
  const links = value && fact !== "title" ? linker(padded, file.id) : [];
  const shifted = { start: selection.start + labelWidth, end: selection.end + labelWidth };
  const at = focused ? locateCaret(wrapped, caret + labelWidth) : null;

  return {
    lines: wrapped.map((line, index) => {
      const from = index ? 0 : labelWidth;
      return {
        text: index ? line.text : `${factLabel(file.kind, fact).padEnd(labelWidth)}${line.text.slice(labelWidth)}`,
        tone: value ? (fact === "title" ? "bright" : "normal") : "dim",
        spans: [...(index ? [] : [{ from: 0, to: labelWidth, tone: "dim" }]), ...linkSpans(line, links)],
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

const recordScreen = ({ grid, view, file, files, linker, selection, candidate, scroll }) => {
  const { cols } = grid;
  const { field } = view;
  const rows = slotRows(file.kind, cols);
  const caret = selection.backward ? selection.start : selection.end;
  const hasSelection = selection.start !== selection.end;
  const body = [];
  let cursor = null;

  rows.forEach((row) => {
    const cells = row.map((slot) => {
      const focused = slot.fact === field;
      const build = NUMBER_FIELDS.includes(slot.fact) ? numberLines : textLines;
      return { ...slot, ...build({ file, files, linker, fact: slot.fact, focused, width: slot.width, labelWidth: slot.labelWidth, selection, caret }) };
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
  const target = field === "body" ? bodyCaret.line : null;
  const first = scrolledFirst(scroll, { auto: Math.max(0, (target ?? 0) - space + 1), target, total: bodyLines.length, space });

  bodyLines.slice(first, first + space).forEach((line) => {
    body.push({
      text: line.text,
      spans: linkSpans(line, bodyLinks),
      highlight: field === "body" && hasSelection ? highlightFor(line, selection) : undefined,
      edit: { field: "body", start: line.start, length: line.text.length },
    });
  });
  if (field === "body") cursor = shown(bodyCaret.line, first, space) && { row: bodyTop + bodyCaret.line - first, col: bodyCaret.col };

  return {
    ...frame({
      grid,
      body,
      keys: [KEYS.back, candidate ? FILE_KEY : canScan(file.kind, field) ? SCAN_KEY : FILE_HINT, KEYS.find, KEYS.field],
      cursor: hasSelection ? null : cursor,
      scrollbar: { top: bodyTop, rows: space, first, total: bodyLines.length },
    }),
    items: [],
    bodyRow: bodyTop + HEADER_ROWS,
    order: rows.flat().map(({ fact }) => fact),
    neighbours: neighboursOf(rows),
    wraps: Object.fromEntries([...rows.flat().map(({ fact, width, labelWidth }) => [fact, { width, indent: labelWidth }]), ["body", { width: cols, indent: 0 }]]),
  };
};

export default recordScreen;
