import { formatDate, formatTime } from "../calendar";
import KINDS, { DATABASE_KINDS, countLabel, numberLabel } from "../kinds";
import { acrossColumns, contentRows, fit, frame, menuColumns, menuRow, rule } from "../layout";
import { inFlight, waiting } from "../shop";
import wrapText from "../wrapText";
import KEYS from "./keys";

// Constants:
const WRITE = [{ digit: "1", kind: "log" }, { digit: "2", database: true }, { digit: "3", kind: "note" }];
const SHIP = [
  { digit: "4", label: "NAV CHART", chart: true, action: { type: "go", view: { name: "chart" } } },
  { digit: "5", label: "ASTRO-MART", shop: true },
  { digit: "6", label: "SETTINGS", action: { type: "go", view: { name: "system" } } },
];
const MENU = [...WRITE, ...SHIP];
const MORE = " [...]";
const DETAILS = [
  ["NAME", "name"],
  ["SHIP", "vessel"],
  ["SYSTEM", "system"],
];
const DETAILS_MIN = 48;
const DETAILS_CHROME = 23;

const shopItem = (item, orders, now) => {
  const arrived = waiting(orders, now).length;
  const flying = inFlight(orders, now).length;
  const count = arrived ? `${arrived} IN AIRLOCK` : flying ? `${flying} EN ROUTE` : undefined;
  return { ...item, count, total: count && (arrived || flying), action: { type: "shop", tab: arrived ? "orders" : "items" } };
};

const chartItem = (item, operator) => {
  const hex = operator.shipHex && numberLabel(operator.shipHex);
  return hex ? { ...item, count: `SHIP @ ${hex}`, total: hex } : item;
};

const menuItems = ({ files, orders, now, operator }) =>
  MENU.map((item, index) => {
    if (item.shop) return { ...shopItem(item, orders, now), index };
    if (item.chart) return { ...chartItem(item, operator), index };
    if (item.database) {
      const count = files.filter(({ kind }) => DATABASE_KINDS.includes(kind)).length;
      return {
        ...item,
        index,
        label: "DATABASE",
        count: `${count} ${count === 1 ? "RECORD" : "RECORDS"}`,
        total: count,
        action: { type: "go", view: { name: "list", kind: DATABASE_KINDS[0] } },
      };
    }
    if (!item.kind) return { ...item, index };
    const count = files.filter(({ kind }) => kind === item.kind).length;
    return {
      ...item,
      index,
      label: KINDS[item.kind].folder,
      count: countLabel(item.kind, count),
      total: count,
      action: { type: "go", view: { name: "list", kind: item.kind } },
    };
  });

const menuLines = (items, selected, cols) => {
  const { columns, width } = menuColumns(cols);
  if (columns === 1) return items.map((item) => menuRow([item], width, selected));

  const left = items.slice(0, WRITE.length);
  const right = items.slice(WRITE.length);
  return Array.from({ length: Math.max(left.length, right.length) }, (_, row) => menuRow([left[row], right[row]], width, selected));
};

const detailsLine = (operator, cols) => {
  if (cols < DETAILS_MIN) {
    return { text: fit(` ${DETAILS.map(([, key]) => operator[key]).filter(Boolean).join(" · ")}`, cols), tone: "bright" };
  }

  const room = Math.floor((cols - DETAILS_CHROME) / DETAILS.length);
  const pieces = DETAILS.map(([label, key]) => ({ label, value: fit(operator[key] ?? "", room) }));
  const gap = cols - 2 - pieces.reduce((total, { label, value }) => total + label.length + 1 + value.length, 0);
  const gaps = [Math.floor(gap / 2), Math.ceil(gap / 2), 0];
  const spans = [];
  let text = " ";

  pieces.forEach(({ label, value }, index) => {
    spans.push({ from: text.length, to: text.length + label.length, tone: "dim" });
    text += `${label} ${value}${" ".repeat(gaps[index])}`;
  });
  return { text, tone: "bright", spans };
};

const withMore = (text, cols) => {
  const room = cols - MORE.length;
  const space = text.lastIndexOf(" ", room);
  const cut = text.length > room ? text.slice(0, space > 0 ? space : room) : text;
  return `${cut.trimEnd()}${MORE}`;
};

const lastEntryLines = (files, cols, room) => {
  const last = files.filter(({ kind }) => kind === "log").at(-1);
  const lines = [{ text: rule(cols, "LAST ENTRY"), tone: "dim" }];

  if (!last) {
    return [...lines, { text: "NONE.", tone: "dim" }];
  }

  const action = { type: "open", id: last.id };
  const wrapped = wrapText(last.body.replace(/\s+/g, " ").trim(), cols);
  const snippet = wrapped.slice(0, Math.max(0, room - 3)).map(({ text }) => text);
  if (snippet.length && wrapped.length > snippet.length) snippet.push(withMore(snippet.pop(), cols));
  return [
    ...lines,
    { text: fit(`CYC ${numberLabel(last.cycle, "cycle")} · ${formatDate(last.date, cols < 48)} · ${formatTime(last.createdAt)}`, cols), tone: "dim", action },
    { text: fit(last.title || "UNTITLED", cols), tone: "bright", action },
    ...snippet.map((text) => ({ text, tone: "dim", action })),
  ];
};

const homeScreen = ({ grid, operator, files, orders, selected, now }) => {
  const { cols } = grid;
  const items = menuItems({ files, orders, now, operator });
  const arrived = waiting(orders, now).length;
  const body = menuLines(items, selected, cols);
  const room = contentRows(grid) - body.length - 1;
  if (room >= 4) body.push({ text: "" }, ...lastEntryLines(files, cols, room));

  return {
    ...frame({
      grid,
      heading: detailsLine(operator, cols),
      status: arrived
        ? { text: fit(` ${Math.floor(now / 1000) % 2 ? " " : "▲"} ${arrived > 1 ? `${arrived} PARCELS` : "PARCEL"} IN AIRLOCK`, cols), tone: "bright", action: { type: "shop", tab: "orders" } }
        : undefined,
      body,
      keys: [{ key: "0-9", label: "SELECT", action: { type: "none" } }, KEYS.open, KEYS.find, KEYS.logOff],
    }),
    items: items.map(({ action }) => action),
    digits: items.map(({ digit }) => digit),
    across: menuColumns(cols).columns === 2 ? acrossColumns(WRITE.length, items.length) : undefined,
  };
};

export default homeScreen;
