import HEXES, { CHART_ROWS, LAST_HEX, RING_NAMES, hexPosition, placesAt, toHex } from "../hexes";
import { HEADER_ROWS, contentRows, firstVisible, fit, frame, pad, rule } from "../layout";
import KEYS from "./keys";

// Constants:
const MIN_LEGEND_WIDTH = 16;
const LABEL_WIDTH = 4;
const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const MOVE_KEY = { key: "↑↓←→", label: "MOVE", action: { type: "none" } };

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

const chartRows = ({ stride, visited, current, cursor, placed }) => {
  const width = 7 * stride;
  const rows = Array.from({ length: CHART_ROWS }, () => ({ text: " ".repeat(width), spans: [] }));

  HEXES.forEach((hex) => {
    const { column, row } = hexPosition(hex);
    const x = column * stride;
    const label = hex.number ? two(hex.number) : "◆◆";
    const line = rows[row];
    const aimed = hex.number === cursor;
    const action = hex.number ? { type: "hex", id: hex.number } : undefined;
    const tone =
      hex.number === current ? "inverse" : placed.has(hex.number) ? "bright" : visited.has(hex.number) || !hex.number ? "normal" : "dim";

    line.text = `${line.text.slice(0, x)}${aimed ? "[" : " "}${label}${aimed ? "]" : " "}${line.text.slice(x + LABEL_WIDTH)}`;
    line.spans.push({ from: x + (tone === "inverse" ? 0 : 1), to: x + (tone === "inverse" ? LABEL_WIDTH : 3), tone, action });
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

const keyRows = (narrow) => {
  const swatch = (from, tone) => ({ from, to: from + 2, tone });
  if (!narrow) {
    return [{ text: "## HERE ## PLACE ## LOGGED", tone: "dim", spans: [swatch(0, "inverse"), swatch(8, "bright"), swatch(17, "normal")] }];
  }
  return [
    { text: "## HERE  ## PLACE", tone: "dim", spans: [swatch(0, "inverse"), swatch(9, "bright")] },
    { text: "## LOGGED", tone: "dim", spans: [swatch(0, "normal")] },
  ];
};

const legendRows = ({ operator, current, visited, places, cursor, width }) => {
  const narrow = width < 26;
  const ring = current && RING_NAMES[HEXES[current].ring];
  const here = narrow ? `${two(current)} · ${ring.split(" ")[0]}` : `HEX ${two(current)} · ${ring}`;
  const rows = [
    { text: fit(operator.system || "UNNAMED SYSTEM", width), tone: "bright" },
    { text: fit(`HERE  ${current ? here : "UNKNOWN"}`, width), tone: "dim" },
    { text: fit(narrow ? `SEEN  ${visited.size}/${LAST_HEX}` : `SEEN  ${visited.size} OF ${LAST_HEX} HEXES`, width), tone: "dim" },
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
  return [...rows, { text: "" }, ...keyRows(narrow)];
};

const chartScreen = ({ grid, operator, files, selected, hover }) => {
  const { cols } = grid;
  const stride = cols >= 64 ? 5 : 4;
  const logs = files.filter(({ kind }) => kind === "log");
  const visited = new Set(logs.map(({ hex }) => toHex(hex)).filter(Boolean));
  const current = toHex(logs.at(-1)?.hex);
  const places = files
    .filter(({ kind }) => kind === "place")
    .map((file) => ({ file, hex: toHex(file.hex) }))
    .filter(({ hex }) => hex)
    .sort((a, b) => a.hex - b.hex);
  const cursor = selected || current || 1;

  const legendX = 7 * stride + 2;
  const side = cols - legendX >= MIN_LEGEND_WIDTH;
  const space = contentRows(grid);
  const top = side ? firstVisible(hexPosition(HEXES[cursor]).row, CHART_ROWS, space) : 0;
  const rows = chartRows({ stride, visited, current, cursor, placed: new Set(places.map(({ hex }) => hex)) });
  const hovered = hover && hexUnder(hover.row - HEADER_ROWS + top, hover.cell, stride);
  const labelled = hovered ?? HEXES[cursor];
  const labelPlaces = placesAt(files, labelled.number);
  if (labelPlaces.length) {
    const { row } = hexPosition(labelled);
    rows[row] = withLabel(rows[row], labelled, labelPlaces, stride, side ? legendX - 1 : cols);
  }

  const chart = rows.slice(top, top + space);
  const legend = legendRows({
    operator,
    current,
    visited,
    places,
    cursor,
    width: side ? cols - legendX : cols,
  });
  const body = side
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
      title: "NAV CHART",
      info: current ? `HEX ${two(current)}` : "",
      body,
      keys: [MOVE_KEY, KEYS.open, KEYS.back],
    }),
    items: HEXES.map(({ number }) => ({ type: "hex", id: number || cursor })),
    moves: Object.fromEntries(ARROWS.map((key) => [key, neighbour(HEXES[cursor], key)])),
  };
};

export default chartScreen;
