export const BLANK = { text: "" };

export const fit = (text, width) =>
  text.length > width ? `${text.slice(0, Math.max(0, width - 1))}…` : text;

export const pad = (text, width) => fit(text, width).padEnd(width);

export const spread = (left, right, width) => {
  const room = width - right.length - 1;
  return room < 6 ? pad(left, width) : `${pad(left, room)} ${right}`;
};

export const rule = (width, label = "") =>
  label ? `── ${label} ${"─".repeat(Math.max(0, width - label.length - 4))}` : "─".repeat(width);

export const firstVisible = (index, count, size) =>
  Math.max(0, Math.min(index - Math.floor(size / 2), count - size));

const titleBar = (left, right, cols) => ({ text: spread(` ${left}`, `${right} `, cols), bar: true });

export const keyBar = (keys, cols) => {
  const spans = [];
  let text = "";
  let full = false;

  keys.forEach(({ key, label, action }) => {
    const piece = `${key} ${label}`;
    const from = text.length + (text ? 2 : 0);
    full ||= from + piece.length > cols;
    if (full) return;
    text = `${text}${text ? "  " : ""}${piece}`;
    spans.push({ from, to: from + key.length, tone: "inverse", action });
    spans.push({ from: from + key.length, to: from + piece.length, tone: "dim", action });
  });
  return { text, spans };
};

export const frame = ({ grid, title, info = "", body, keys = [], footer, cursor = null }) => {
  const rows = grid.rows - 2;
  const filled = [...body.slice(0, rows), ...Array.from({ length: Math.max(0, rows - body.length) }, () => BLANK)];

  return {
    lines: [titleBar(title, info, grid.cols), ...filled, footer ?? keyBar(keys, grid.cols)],
    cursor: cursor && { row: cursor.row + 1, col: cursor.col },
  };
};

export const boxed = ({ title, rows, width, cols }) => {
  const inner = width - 4;
  const indent = Math.max(0, Math.floor((cols - width) / 2));
  const margin = " ".repeat(indent);
  const shift = (spans = [], offset) => spans.map((span) => ({ ...span, from: span.from + offset, to: span.to + offset }));

  return [
    { text: `${margin}┌─ ${title} ${"─".repeat(Math.max(0, width - title.length - 5))}┐`, tone: "dim" },
    ...rows.map((row) => ({
      text: `${margin}│ ${pad(row.text, inner)} │`,
      action: row.action,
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
