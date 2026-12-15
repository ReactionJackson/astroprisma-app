import HEXES, { CHART_ROWS, hexPosition, placesAt, toHex } from "../hexes";
import { HEADER_ROWS, contentRows, firstVisible, fit, frame, pad, rule } from "../layout";
import wrapText from "../wrapText";
import KEYS from "./keys";

// Constants:
const MIN_LEGEND_WIDTH = 16;
const LABEL_WIDTH = 4;
const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const MOVE_KEY = { key: "↑↓←→", label: "MOVE", action: { type: "none" } };
const KEY_ROWS = [
  { text: "## PLACE", tone: "dim", spans: [{ from: 0, to: 2, tone: "bright" }] },
  { text: "## SHIP", tone: "dim", spans: [{ from: 0, to: 2, tone: "inverse" }] },
];
const SHIP_KEY = { key: "↵", label: "MOVE SHIP", action: { type: "enter" } };
const CHART_TOP = HEADER_ROWS - 1;

const two = (number) => String(number).padStart(2, "0");

const hexAt = (column, row) =>
  HEXES.find((hex) => {
    const position = hexPosition(hex);
    return hex.number && position.column === column && position.row === row;
  });

const neighbour = (hex, key) => {
  const { column, row } = hexPosition(hex);
  const vertical = { ArrowUp: -2, ArrowDown: 2 }[key];
  if (vertical) {
    for (let next = row + vertical; next >= 0 && next < CHART_ROWS; next += vertical) {
      const found = hexAt(column, next);
      if (found) return found.number;
    }
    return undefined;
  }
  const target = column + (key === "ArrowRight" ? 1 : -1);
  const first = target % 2 === 0 ? -1 : 1;
  return (hexAt(target, row + first) ?? hexAt(target, row - first))?.number;
};

const chartRows = ({ stride, cursor, placed, ship }) => {
  const width = 7 * stride;
  const rows = Array.from({ length: CHART_ROWS }, () => ({ text: " ".repeat(width), spans: [] }));

  HEXES.forEach((hex) => {
    const { column, row } = hexPosition(hex);
    const x = column * stride;
    const label = hex.number ? two(hex.number) : "◆◆";
    const line = rows[row];
    const aimed = hex.number === cursor;
    const action = hex.number ? { type: "hex", id: hex.number } : undefined;
    const tone = hex.number && hex.number === ship ? "inverse" : placed.has(hex.number) ? "bright" : hex.number ? "dim" : "normal";

    line.text = `${line.text.slice(0, x)}${aimed ? "[" : " "}${label}${aimed ? "]" : " "}${line.text.slice(x + LABEL_WIDTH)}`;
    line.spans.push({ from: x + 1, to: x + 3, tone, action });
    if (aimed) {
      line.spans.push({ from: x, to: x + 1, tone: "bright", action }, { from: x + 3, to: x + LABEL_WIDTH, tone: "bright", action });
    }
  });
  return rows;
};

const hexUnder = (row, cell, stride) =>
  HEXES.find((hex) => {
    const position = hexPosition(hex);
    const x = position.column * stride;
    return hex.number && position.row === row && cell >= x && cell < x + LABEL_WIDTH;
  });

const withLabel = (line, hex, places, stride, width) => {
  const x = hexPosition(hex).column * stride;
  const name = `${places[0].title || "UNTITLED"}${places.length > 1 ? ` +${places.length - 1}` : ""}`;
  const rightRoom = width - x - LABEL_WIDTH;
  const onRight = rightRoom >= Math.min(name.length + 2, x);
  const label = onRight ? fit(`◄ ${name}`, rightRoom) : `${fit(name, x - 2)} ►`;
  const from = onRight ? x + LABEL_WIDTH : x - label.length;

  return {
    text: `${line.text.padEnd(from).slice(0, from)}${label}${line.text.slice(from + label.length)}`,
    spans: [...line.spans, { from, to: from + label.length, tone: "bright", action: { type: "open", id: places[0].id } }],
  };
};

const shipRows = ({ vessel, shipHex }, width) => {
  const name = vessel || "SHIP";
  if (!shipHex) return wrapText(`${name} POSITION UNKNOWN.`, width).map(({ text }) => ({ text }));

  const hex = `HEX ${two(shipHex)}`;
  const lines = wrapText(`${name} IS DOCKED AT ${hex}.`, width);
  const last = lines.at(-1).text;
  const from = last.lastIndexOf(hex);
  return lines.map(({ text }, index) => ({
    text,
    spans: index === lines.length - 1 && from >= 0 ? [{ from, to: from + hex.length, tone: "bright", action: { type: "hex", id: shipHex } }] : [],
  }));
};

const legendRows = ({ operator, places, cursor, width }) => {
  const rows = [
    { text: rule(width, "STARSHIP"), tone: "dim" },
    ...shipRows(operator, width),
    { text: "" },
    { text: rule(width, "PLACES"), tone: "dim" },
  ];

  places.forEach(({ file, hex }) =>
    rows.push({
      text: pad(`${two(hex)} ${file.title || "UNTITLED"}`, width),
      action: { type: "open", id: file.id },
      spans: [{ from: 0, to: width, tone: hex === cursor ? "inverse" : undefined, action: { type: "open", id: file.id } }],
    }),
  );
  if (!places.length) rows.push({ text: fit("NONE RECORDED.", width), tone: "dim" });
  return [...rows, { text: "" }, ...KEY_ROWS];
};

const chartScreen = ({ grid, operator, files, selected, hover }) => {
  const { cols } = grid;
  const stride = cols >= 64 ? 5 : 4;
  const places = files
    .filter(({ kind }) => kind === "place")
    .map((file) => ({ file, hex: toHex(file.hex) }))
    .filter(({ hex }) => hex)
    .sort((a, b) => a.hex - b.hex);
  const cursor = selected || 1;

  const legendX = 7 * stride + 2;
  const side = cols - legendX >= MIN_LEGEND_WIDTH;
  const space = contentRows(grid) + 1;
  const top = side ? firstVisible(hexPosition(HEXES[cursor]).row, CHART_ROWS, space) : 0;
  const rows = chartRows({ stride, cursor, placed: new Set(places.map(({ hex }) => hex)), ship: operator.shipHex });
  const hovered = hover && hexUnder(hover.row - CHART_TOP + top, hover.cell, stride);
  const labelled = hovered ?? HEXES[cursor];
  const labelPlaces = placesAt(files, labelled.number);
  if (labelPlaces.length) {
    const { row } = hexPosition(labelled);
    rows[row] = withLabel(rows[row], labelled, labelPlaces, stride, side ? legendX - 1 : cols);
  }

  const chart = rows.slice(top, top + space);
  const legend = legendRows({ operator, places, cursor, width: side ? cols - legendX : cols });
  const [firstRow, ...body] = side
    ? Array.from({ length: Math.max(chart.length, legend.length) }, (_, index) => {
        const left = chart[index] ?? { text: "", spans: [] };
        const right = legend[index] ?? { text: "" };
        const shift = (spans = []) => spans.map((span) => ({ ...span, from: span.from + legendX, to: span.to + legendX }));
        return {
          text: `${left.text.padEnd(legendX)}${right.text}`,
          spans: [
            ...left.spans,
            ...(right.tone ? [{ from: legendX, to: legendX + right.text.length, tone: right.tone }] : []),
            ...shift(right.spans),
          ],
        };
      })
    : [...chart, { text: "" }, ...legend];

  return {
    ...frame({
      grid,
      status: firstRow,
      body,
      keys: [MOVE_KEY, SHIP_KEY, KEYS.back],
    }),
    items: HEXES.map(({ number }) => ({ type: "hex", id: number || cursor })),
    shortcuts: { Enter: { type: "shipAt", id: cursor } },
    moves: Object.fromEntries(ARROWS.map((key) => [key, neighbour(HEXES[cursor], key)])),
  };
};

export default chartScreen;
