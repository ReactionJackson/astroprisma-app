import { formatDate, formatTime } from "../calendar";
import { DATABASE_KINDS } from "../kinds";
import { contentRows, fit, frame, menuColumns, menuRow, mergeCells, rule, scrolledFirst, shown, tabRow } from "../layout";
import { SECTIONS, STATS } from "../operatorFile";
import wrapText, { locateCaret } from "../wrapText";
import { highlightFor } from "./docScreen";
import KEYS from "./keys";

// Constants:
const TERMINAL = "TERMINAL";
const SHORT = { USER: "USR", SHIP: "SHP", PROFILE: "PRF", [TERMINAL]: "TRM" };
const TABS = [...SECTIONS.map(({ title }) => title), TERMINAL];
const ORDER = [...SECTIONS.flatMap(({ fields }) => fields.map(({ field }) => field)), null];
const LEADER = 12;
const MARGIN = 1;
const COLUMN_GAP = 2;
const STORAGE_KB = 4096;
const ERASE = [
  { label: "ERASE SHIP'S LOG", tone: "dim", action: { type: "eraseFiles", kinds: ["log"], noun: "ENTRY", plural: "ENTRIES" } },
  { label: "ERASE DATABASE", tone: "dim", action: { type: "eraseFiles", kinds: DATABASE_KINDS, noun: "RECORD", plural: "RECORDS" } },
  { label: "ERASE THIS OPERATOR", tone: "dim", action: { type: "eraseOperator" } },
];

const two = (value) => String(value).padStart(2, "0");

const leader = (label, value) => `${label} ${".".repeat(LEADER - label.length)} ${value}`;

const clock = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000);
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
};

const settingsFor = (operator) =>
  [{ label: "AUTO-SCAN", count: operator.autoScan === false ? "OFF" : "ON", action: { type: "toggleScan" } }, ...ERASE].map((option, index) => ({
    ...option,
    index,
    digit: String(index + 1),
  }));

const sectionOf = (field) => SECTIONS.find(({ fields }) => fields.some((entry) => entry.field === field));

const firstField = (title) => SECTIONS.find((section) => section.title === title)?.fields[0].field ?? null;

const fieldLines = ({ field, value, label = "", indent, width, focused, selection, caret }) => {
  const wrapped = wrapText(`${" ".repeat(indent)}${value}`, width);
  const shifted = { start: selection.start + indent, end: selection.end + indent };

  return {
    lines: wrapped.map((line, index) => {
      const from = index ? 0 : indent;
      return {
        text: index ? line.text : `${label.padEnd(indent)}${line.text.slice(indent)}`,
        spans: index || !label ? [] : [{ from: 0, to: indent, tone: "dim" }],
        highlight: focused && selection.start !== selection.end ? highlightFor(line, shifted) : undefined,
        edit: { field, start: value ? line.start + from - indent : 0, length: value ? Math.max(0, line.text.length - from) : 0, from },
      };
    }),
    cursor: focused ? locateCaret(wrapped, caret + indent) : null,
  };
};

const chain = (fields) => Object.fromEntries(fields.map(({ field }, index) => [field, { up: fields[index - 1]?.field, down: fields[index + 1]?.field }]));

const labelled = ({ title, fields }) => ({ title, fields, labelWidth: Math.max(...fields.map(({ label }) => label.length)) + 1 });

export const statsLines = (record, { cols, focus, selection, caret }) => {
  const { columns, width } = menuColumns(cols);
  const groups = STATS.map(labelled);
  const right = MARGIN + width + COLUMN_GAP;
  const lines = [];
  let cursor = null;

  const cellOf = ({ field, label }, labelWidth) => {
    const built = fieldLines({ field, value: String(record[field] ?? ""), label, indent: labelWidth, width, focused: field === focus, selection, caret });
    return { ...built, lines: built.lines.map((line) => ({ ...line, tone: "bright" })) };
  };
  const place = (pieces) => {
    pieces.forEach(({ cell, col }) => {
      if (cell.cursor) cursor = { line: lines.length + cell.cursor.line, col: col + cell.cursor.col };
    });
    const height = Math.max(...pieces.map(({ cell }) => cell.lines.length));
    for (let line = 0; line < height; line += 1) lines.push(mergeCells(pieces.map(({ cell, col, region }) => ({ cell: cell.lines[line], col, region }))));
  };

  if (columns === 1) {
    groups.forEach(({ title, fields, labelWidth }) => {
      lines.push({ text: ` ${rule(width, title)}`, tone: "dim" });
      fields.forEach((entry) => place([{ cell: cellOf(entry, labelWidth), col: MARGIN, region: [0, Infinity] }]));
    });
  } else {
    lines.push({ text: ` ${groups.map(({ title }) => rule(width, title)).join(" ".repeat(COLUMN_GAP))}`, tone: "dim" });
    const height = Math.max(...groups.map(({ fields }) => fields.length));
    for (let row = 0; row < height; row += 1) {
      place(
        groups
          .map(({ fields, labelWidth }, column) => fields[row] && { cell: cellOf(fields[row], labelWidth), col: column ? right : MARGIN, region: column ? [right, Infinity] : [0, right] })
          .filter(Boolean),
      );
    }
  }

  return {
    lines,
    cursor,
    neighbours: columns === 1 ? chain(groups.flatMap(({ fields }) => fields)) : Object.assign({}, ...groups.map(({ fields }) => chain(fields))),
    wraps: Object.fromEntries(groups.flatMap(({ fields, labelWidth }) => fields.map(({ field }) => [field, { width, indent: labelWidth }]))),
  };
};

const sectionLines = (fields, record, { cols, focus, selection, caret }) => {
  const labelWidth = Math.max(0, ...fields.filter(({ prose }) => !prose).map(({ label }) => label.length)) + 1;
  const lines = [];
  let cursor = null;

  fields.forEach(({ field, label, prose }, index) => {
    if (prose) lines.push(...(index ? [{ text: "" }] : []), { text: label, tone: "dim", action: { type: "field", field } });
    const built = fieldLines({
      field,
      value: String(record[field] ?? ""),
      label: prose ? "" : label,
      indent: prose ? 0 : labelWidth,
      width: cols,
      focused: field === focus,
      selection,
      caret,
    });
    if (built.cursor) cursor = { line: lines.length + built.cursor.line, col: built.cursor.col };
    lines.push(...built.lines);
  });

  return {
    lines,
    cursor,
    wraps: Object.fromEntries(fields.map(({ field, prose }) => [field, { width: cols, indent: prose ? 0 : labelWidth }])),
    neighbours: chain(fields),
  };
};

const terminalLines = ({ cols, date, now, uptime, storage, settings, selected }) => {
  const narrow = cols < 48;
  const facts = [
    ["MACHINE", narrow ? "PRISMA-TECH NT-64" : "PRISMA-TECH NT-64 NAVCOM"],
    ["FIRMWARE", "PRISMA-TECH/OS 4.1 REV C"],
    ["STORAGE", `${(storage / 1024).toFixed(1)}K OF ${STORAGE_KB}K`],
    ["SHIP DATE", `${formatDate(date, narrow)} ${formatTime(now)}`],
    ["UPTIME", clock(uptime)],
  ];

  return [
    ...facts.map(([label, value]) => ({ text: fit(leader(label, value), cols), spans: [{ from: 0, to: LEADER + 1, tone: "dim" }] })),
    { text: "" },
    ...settings.map((option) => menuRow([option], menuColumns(cols).width, selected)),
  ];
};

const fieldPage = ({ grid, top, fields, record, field, selection, scroll, keys }) => {
  const caret = selection.backward ? selection.start : selection.end;
  const hasSelection = selection.start !== selection.end;
  const { lines, cursor, wraps, neighbours } = sectionLines(fields, record, { cols: grid.cols, focus: field, selection, caret });
  const space = Math.max(1, contentRows(grid) - top.length);
  const target = cursor?.line ?? 0;
  const first = scrolledFirst(scroll, { auto: Math.max(0, target - space + 1), target, total: lines.length, space });

  return {
    ...frame({
      grid,
      body: [...top, ...lines.slice(first, first + space)],
      keys,
      cursor: cursor && !hasSelection && shown(cursor.line, first, space) ? { row: top.length + cursor.line - first, col: cursor.col } : null,
      scrollbar: lines.length > space ? { top: top.length, rows: space, first, total: lines.length } : null,
    }),
    items: [],
    neighbours,
    wraps,
  };
};

const operatorScreen = ({ grid, view, operator, selection, selected, scroll, date, now, uptime, storage }) => {
  const { cols } = grid;
  const section = sectionOf(view.field);
  const tabs = tabRow(
    TABS.map((label) => ({ label, short: SHORT[label], active: label === (section?.title ?? TERMINAL), action: { type: "field", field: firstField(label) } })),
    cols,
  );

  if (!section) {
    const settings = settingsFor(operator);
    const lines = terminalLines({ cols, date, now, uptime, storage, settings, selected });
    const space = Math.max(1, contentRows(grid) - 2);
    const target = lines.length - settings.length + selected;
    const first = scrolledFirst(scroll, { auto: Math.max(0, target - space + 1), target, total: lines.length, space });

    return {
      ...frame({
        grid,
        body: [tabs, { text: "" }, ...lines.slice(first, first + space)],
        keys: [KEYS.back, KEYS.field, KEYS.open],
        scrollbar: lines.length > space ? { top: 2, rows: space, first, total: lines.length } : null,
      }),
      items: settings.map(({ action }) => action),
      digits: settings.map(({ digit }) => digit),
      shortcuts: { Tab: { type: "nextField" } },
      order: ORDER,
    };
  }

  return {
    ...fieldPage({ grid, top: [tabs, { text: "" }], fields: section.fields, record: operator, field: view.field, selection, scroll, keys: [KEYS.back, KEYS.field] }),
    order: ORDER,
  };
};

export default operatorScreen;
