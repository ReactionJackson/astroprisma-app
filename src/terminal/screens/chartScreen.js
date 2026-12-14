import HEXES, { CHART_ROWS, LAST_HEX, RING_NAMES, hexPosition, toHex } from "../hexes";
import { fieldValue } from "../kinds";
import { firstVisible, fit, frame, pad, rule } from "../layout";
import KEYS from "./keys";

const MIN_LEGEND_WIDTH = 16;

const two = (number) => String(number).padStart(2, "0");

const chartRows = ({ stride, visited, current, placeAt }) => {
  const width = 7 * stride;
  const rows = Array.from({ length: CHART_ROWS }, () => ({ text: " ".repeat(width), spans: [] }));

  HEXES.forEach((hex) => {
    const { column, row } = hexPosition(hex);
    const x = column * stride;
    const label = hex.number ? two(hex.number) : "◆◆";
    const place = placeAt.get(hex.number);
    const line = rows[row];
    const tone =
      hex.number === current ? "inverse" : place ? "bright" : visited.has(hex.number) || !hex.number ? "normal" : "dim";

    line.text = `${line.text.slice(0, x)} ${label} ${line.text.slice(x + 4)}`;
    line.spans.push({
      from: x + (tone === "inverse" ? 0 : 1),
      to: x + (tone === "inverse" ? 4 : 3),
      tone,
      action: place ? { type: "open", id: place.id } : undefined,
    });
  });
  return rows;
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

const legendRows = ({ operator, current, visited, places, selected, width }) => {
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

  places.forEach(({ file, hex }, index) =>
    rows.push({
      text: pad(`${two(hex)} ${file.title || "UNTITLED"}`, width),
      action: { type: "open", id: file.id },
      spans: [{ from: 0, to: width, tone: index === selected ? "inverse" : undefined, action: { type: "open", id: file.id } }],
    }),
  );
  if (!places.length) rows.push({ text: fit("ADD HEX: TO A PLACE FILE", width), tone: "dim" });
  return [...rows, { text: "" }, ...keyRows(narrow)];
};

const chartScreen = ({ grid, operator, files, selected }) => {
  const { cols } = grid;
  const stride = cols >= 64 ? 5 : 4;
  const logs = files.filter(({ kind }) => kind === "log");
  const visited = new Set(logs.map(({ hex }) => toHex(hex)).filter(Boolean));
  const current = toHex(logs.at(-1)?.hex);
  const places = files
    .filter(({ kind }) => kind === "place")
    .map((file) => ({ file, hex: toHex(fieldValue(file.body, "HEX")) }))
    .filter(({ hex }) => hex)
    .sort((a, b) => a.hex - b.hex);
  const placeAt = new Map();
  places.forEach(({ hex, file }) => placeAt.has(hex) || placeAt.set(hex, file));

  const legendX = 7 * stride + 2;
  const side = cols - legendX >= MIN_LEGEND_WIDTH;
  const space = grid.rows - 2;
  const focus = HEXES[places[selected]?.hex ?? current ?? 0];
  const top = side ? firstVisible(hexPosition(focus).row, CHART_ROWS, space) : 0;
  const chart = chartRows({ stride, visited, current, placeAt }).slice(top, top + space);
  const legend = legendRows({
    operator,
    current,
    visited,
    places,
    selected,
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
      keys: [KEYS.select, KEYS.open, KEYS.back],
    }),
    items: places.map(({ file }) => ({ type: "open", id: file.id })),
  };
};

export default chartScreen;
