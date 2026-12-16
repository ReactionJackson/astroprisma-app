import KEYS from "./screens/keys";

export const BLANK = { text: "" };
export const HEADER_ROWS = 3;

export const fit = (text, width) =>
  text.length > width ? `${text.slice(0, Math.max(0, width - 1))}…` : text;

export const pad = (text, width) => fit(text, width).padEnd(width);

const BARS = ["█", "▌", "▐", "│", "║", "█", "▌"];
const MODULUS = 2147483647;

export const barcode = (seed, width) => {
  let value = seed % MODULUS || 1;
  return Array.from({ length: width }, () => {
    value = (value * 48271) % MODULUS;
    return BARS[value % BARS.length];
  }).join("");
};

export const spread = (left, right, width) => {
  const room = width - right.length - 1;
  return room < 6 ? pad(left, width) : `${pad(left, room)} ${right}`;
};

export const rule = (width, label = "") =>
  label ? `─ ${label} ${"─".repeat(Math.max(0, width - label.length - 3))}` : "─".repeat(width);

export const firstVisible = (index, count, size) =>
  Math.max(0, Math.min(index - Math.floor(size / 2), count - size));

export const scrolledFirst = (scroll, { auto, target, total, space }) => {
  if (!scroll) return auto;
  const anchor = scroll.follow && target !== null ? Math.min(Math.max(scroll.first, target - space + 1), target) : scroll.first;
  return Math.min(Math.max(anchor, 0), Math.max(0, total - space));
};

export const shown = (line, first, space) => line >= first && line < first + space;

export const contentRows = (grid, gap = true) => grid.rows - HEADER_ROWS - (gap ? 2 : 1);

export const menuColumns = (cols) => (cols >= 40 ? { columns: 2, width: Math.floor((cols - 4) / 2) } : { columns: 1, width: cols - 2 });

export const menuText = ({ digit, label, count: full, total }, width) => {
  const count = width < 30 && total !== undefined ? String(total) : full;
  const left = `${digit}  ${label} `;
  if (!count) return left.length < width ? left.padEnd(width, ".") : pad(left.trimEnd(), width);
  const dots = width - left.length - count.length - 1;
  return dots < 2 ? pad(`${left}${count}`, width) : `${left}${".".repeat(dots)} ${count}`;
};

export const acrossColumns = (left, total) =>
  Array.from({ length: total }, (_, index) => (index < left ? Math.min(index + left, total - 1) : Math.min(index - left, left - 1)));

export const menuRow = (cells, width, selected) => {
  const spans = [];
  const text = cells
    .map((cell, column) => {
      if (!cell) return " ".repeat(width);
      const from = 1 + column * (width + 2);
      spans.push({ from, to: from + width, action: cell.action, tone: cell.index === selected ? "inverse" : cell.tone });
      return menuText(cell, width);
    })
    .join("  ");
  return { text: ` ${text}`, spans };
};

export const editsOf = (line) => line?.edits ?? (line?.edit ? [{ from: 0, region: [0, Infinity], ...line.edit }] : []);

export const editAt = (line, cell) => editsOf(line).find(({ region: [left, right] }) => cell >= left && cell < right);

export const mergeCells = (pieces) =>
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

const tabsWidth = (tabs) => tabs.reduce((total, { label }) => total + label.length + 3, 0);

export const tabRow = (tabs, cols, trailing = []) => {
  const spans = [];
  const long = tabsWidth(tabs) + tabsWidth(trailing) > cols;
  let text = "";
  const add = ({ label, short, active, disabled, action }) => {
    const piece = ` ${long && short ? short : label} `;
    const from = text.length + 1;
    text += `─${piece}`;
    spans.push({ from, to: from + piece.length, tone: active ? "inverse" : disabled ? "dim" : "normal", action: disabled ? undefined : action });
  };

  tabs.forEach(add);
  text += "─".repeat(Math.max(0, cols - text.length - tabsWidth(trailing) - (trailing.length ? 1 : 0)));
  trailing.forEach(add);
  text += "─".repeat(Math.max(0, cols - text.length));
  return { text: fit(text, cols), tone: "dim", spans };
};

export const keyBar = (keys, cols, bare) => {
  const spans = [];
  let text = "";
  let full = false;

  const gap = bare ? " " : "  ";

  keys
    .filter(({ action }) => !bare || action.type !== "none")
    .forEach(({ key, label, action }) => {
      const piece = bare ? label : `${key} ${label}`;
      const chip = bare ? piece.length : key.length;
      const from = text.length + (text ? gap.length : 0);
      full ||= from + piece.length > cols;
      if (full) return;
      text = `${text}${text ? gap : ""}${piece}`;
      spans.push({ from, to: from + chip, tone: "inverse", action });
      if (chip < piece.length) spans.push({ from: from + chip, to: from + piece.length, tone: "dim", action });
    });
  return { text, spans };
};

const headingLine = (title, info, back, cols) => ({
  text: spread(` ${back ? "◄ " : ""}${title}`, `${info} `, cols),
  tone: "bright",
  spans: back ? [{ from: 0, to: 3, action: KEYS.back.action }] : [],
});

export const frame = ({ grid, title = "", heading, info = "", status = BLANK, body, keys = [], footer, cursor = null, scrollbar = null, gap = true }) => {
  const rows = contentRows(grid, gap);
  const filled = [...body.slice(0, rows), ...Array.from({ length: Math.max(0, rows - body.length) }, () => BLANK)];

  return {
    lines: [
      { text: "", bar: true },
      heading ?? headingLine(title, info, keys.includes(KEYS.back), grid.cols),
      status,
      ...filled,
      ...(gap ? [BLANK] : []),
      footer ?? keyBar(keys, grid.cols, grid.bare),
    ],
    cursor: cursor && { row: cursor.row + HEADER_ROWS, col: cursor.col },
    scrollbar: scrollbar ? { col: grid.cols, ...scrollbar, row: scrollbar.top + HEADER_ROWS } : null,
    info,
  };
};

export const boxed = ({ title, tabs, trailing, rows, width, cols }) => {
  const inner = width - 4;
  const indent = Math.max(0, Math.floor((cols - width) / 2));
  const margin = " ".repeat(indent);
  const shift = (spans = [], offset) => spans.map((span) => ({ ...span, from: span.from + offset, to: span.to + offset }));
  const top = tabs ? tabRow(tabs, width - 2, trailing) : { text: `─ ${title} ${"─".repeat(Math.max(0, width - title.length - 5))}` };

  return [
    { text: `${margin}┌${top.text}┐`, tone: "dim", spans: shift(top.spans, indent + 1) },
    ...rows.map((row) => ({
      text: `${margin}│ ${pad(row.text, inner)} │`,
      action: row.action,
      edit: row.edit && { ...row.edit, from: row.edit.from + indent + 2 },
      highlight: row.highlight?.map((at) => at + indent + 2),
      spans: [
        { from: indent, to: indent + 1, tone: "dim" },
        { from: indent + width - 1, to: indent + width, tone: "dim" },
        ...(row.tone ? [{ from: indent + 2, to: indent + 2 + inner, tone: row.tone }] : []),
        ...shift(row.spans, indent + 2),
        ...(row.selected ? [{ from: indent + 1, to: indent + width - 1, tone: "inverse" }] : []),
      ],
    })),
    { text: `${margin}└${"─".repeat(width - 2)}┘`, tone: "dim" },
  ];
};

export const indentOf = (width, cols) => Math.max(0, Math.floor((cols - width) / 2));
