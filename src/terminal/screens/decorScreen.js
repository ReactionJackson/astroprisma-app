import { DECOR_SLOTS, decorName } from "../decor";
import { contentRows, firstVisible, frame, pad, rule, scrolledFirst } from "../layout";
import KEYS from "./keys";

// Constants:
const COLUMNS_MIN = 56;
const MOVE_KEY = { key: "↑↓←→", label: "SELECT", action: { type: "none" } };
const PLACE_KEY = { ...KEYS.open, label: "PLACE" };
const COLUMNS = Object.entries(DECOR_SLOTS).map(([slot, { label, options, other }], index, slots) => ({
  slot,
  label,
  options,
  other,
  start: slots.slice(0, index).reduce((total, [, earlier]) => total + earlier.options.length, 0),
}));
const ITEMS = COLUMNS.flatMap(({ slot, options }) => options.map(({ id }) => ({ type: "decor", slot, id })));

const optionCell = ({ slot, options, other, start }, row, decor, selected) => {
  const option = options[row];
  if (!option) return null;

  const index = start + row;
  const current = decorName(decor, slot) === option.name;
  const elsewhere = other && option.id && decorName(decor, other) === option.name;
  const tone = index === selected ? "inverse" : current ? "bright" : elsewhere ? "dim" : "normal";
  return { text: `${current ? "■" : " "} ${option.name}`, tone, action: ITEMS[index] };
};

const optionRow = (cells, width) => {
  const spans = [];
  const text = cells
    .map((cell, column) => {
      if (!cell) return " ".repeat(width);
      const from = 1 + column * (width + 2);
      spans.push({ from, to: from + width, tone: cell.tone, action: cell.action });
      return pad(cell.text, width);
    })
    .join("  ");
  return { text: ` ${text}`, spans };
};

const movesFrom = (selected) => {
  const at = COLUMNS.findLastIndex(({ start }) => selected >= start);
  const { start, options } = COLUMNS[at];
  const row = selected - start;
  const sideways = (step) => {
    const next = COLUMNS[at + step];
    return next && next.start + Math.min(row, next.options.length - 1);
  };

  return {
    ArrowUp: row > 0 ? selected - 1 : undefined,
    ArrowDown: row < options.length - 1 ? selected + 1 : undefined,
    ArrowLeft: sideways(-1),
    ArrowRight: sideways(1),
  };
};

const decorScreen = ({ grid, decor, selected, scroll }) => {
  const { cols } = grid;
  const columns = cols >= COLUMNS_MIN;

  if (!columns) {
    const width = cols - 2;
    const lines = COLUMNS.flatMap((column) => [
      { text: ` ${rule(width, column.label)}`, tone: "dim" },
      ...column.options.map((_, row) => optionRow([optionCell(column, row, decor, selected)], width)),
    ]);
    const space = contentRows(grid);
    const target = selected + COLUMNS.findLastIndex(({ start }) => selected >= start) + 1;
    const first = scrolledFirst(scroll, { auto: firstVisible(target, lines.length, space), target, total: lines.length, space });
    const scrollbar = lines.length > space ? { top: 0, rows: space, first, total: lines.length } : null;
    return { ...frame({ grid, body: lines.slice(first, first + space), keys: [KEYS.select, PLACE_KEY, KEYS.back], scrollbar }), items: ITEMS };
  }

  const width = Math.floor((cols - 1 - (COLUMNS.length - 1) * 2) / COLUMNS.length);
  const depth = Math.max(...COLUMNS.map(({ options }) => options.length));
  const body = [
    { text: ` ${COLUMNS.map(({ label }) => rule(width, label)).join("  ")}`, tone: "dim" },
    ...Array.from({ length: depth }, (_, row) => optionRow(COLUMNS.map((column) => optionCell(column, row, decor, selected)), width)),
  ];

  return {
    ...frame({ grid, body, keys: [MOVE_KEY, PLACE_KEY, KEYS.back] }),
    items: ITEMS,
    moves: movesFrom(selected),
  };
};

export default decorScreen;
