import ARCHIVE from "../archive";
import { formatDate, formatTime } from "../calendar";
import HEXES, { RING_NAMES, placesAt } from "../hexes";
import KINDS, { countLabel, numberLabel } from "../kinds";
import { fit, frame, pad, rule } from "../layout";
import { inFlight, waiting } from "../shop";
import wrapText from "../wrapText";
import KEYS from "./keys";

// Constants:
const MENU = [
  { digit: "1", kind: "log" },
  { digit: "2", kind: "contact" },
  { digit: "3", kind: "place" },
  { digit: "4", kind: "relic" },
  { digit: "5", kind: "signal" },
  { digit: "6", kind: "note" },
  {
    digit: "7",
    label: "ARCHIVE",
    action: { type: "go", view: { name: "archive" } },
    count: `${ARCHIVE.length} FILES`,
    total: ARCHIVE.length,
  },
  { digit: "8", label: "NAV CHART", action: { type: "go", view: { name: "chart" } } },
  { digit: "9", label: "ASTRO-MART", shop: true },
  { digit: "0", label: "SYSTEM", action: { type: "go", view: { name: "system" } } },
];
const SHOP_DIGIT = MENU.find(({ shop }) => shop).digit;
const PREVIEW_LINES = 2;
const MORE = " [...]";

const shopItem = (item, orders, now) => {
  const arrived = waiting(orders, now).length;
  const flying = inFlight(orders, now).length;
  const count = arrived ? `${arrived} IN AIRLOCK` : flying ? `${flying} EN ROUTE` : undefined;
  return { ...item, count, total: count && (arrived || flying), action: { type: "shop", tab: arrived ? "orders" : "stock" } };
};

const menuItems = (files, orders, now) =>
  MENU.map((item) => {
    if (item.shop) return shopItem(item, orders, now);
    if (!item.kind) return item;
    const count = files.filter(({ kind }) => kind === item.kind).length;
    return {
      ...item,
      label: KINDS[item.kind].folder,
      count: countLabel(item.kind, count),
      total: count,
      action: { type: "go", view: { name: "list", kind: item.kind } },
    };
  });

const itemText = ({ digit, label, count: full, total }, width) => {
  const count = width < 30 && total !== undefined ? String(total) : full;
  const left = `${digit}  ${label} `;
  if (!count) return pad(left.trimEnd(), width);
  const dots = width - left.length - count.length - 1;
  return dots < 2 ? pad(`${left}${count}`, width) : `${left}${".".repeat(dots)} ${count}`;
};

const menuLayout = (count, cols) => {
  const columns = cols >= 40 ? 2 : 1;
  return {
    columns,
    width: columns === 2 ? Math.floor((cols - 4) / 2) : cols - 2,
    perColumn: Math.ceil(count / columns),
  };
};

const menuLines = (items, selected, cols) => {
  const { columns, width, perColumn } = menuLayout(items.length, cols);

  return Array.from({ length: perColumn }, (_, row) => {
    const spans = [];
    const text = Array.from({ length: columns }, (_, column) => {
      const index = row + column * perColumn;
      const item = items[index];
      if (!item) return "";
      const from = 1 + column * (width + 2);
      spans.push({ from, to: from + width, action: item.action, tone: index === selected ? "inverse" : undefined });
      return itemText(item, width);
    }).join("  ");
    return { text: ` ${text}`, spans };
  });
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
    return [...lines, { text: "NO ENTRIES YET.", tone: "dim" }, { text: fit("OPEN THE SHIP'S LOG TO BEGIN.", cols), tone: "dim" }];
  }

  const action = { type: "open", id: last.id };
  const wrapped = wrapText(last.body.replace(/\s+/g, " ").trim(), cols);
  const snippet = wrapped.slice(0, Math.min(PREVIEW_LINES, Math.max(0, room - 3))).map(({ text }) => text);
  if (snippet.length && wrapped.length > snippet.length) snippet.push(withMore(snippet.pop(), cols));
  return [
    ...lines,
    { text: fit(`CYC ${numberLabel(last.cycle)} · ${formatDate(last.date, cols < 48)} · ${formatTime(last.createdAt)}`, cols), tone: "dim", action },
    { text: fit(last.title || "UNTITLED", cols), tone: "bright", action },
    ...snippet.map((text) => ({ text, tone: "dim", action })),
  ];
};

const homeScreen = ({ grid, operator, files, orders, lastLog, selected, date, now }) => {
  const { cols, rows } = grid;
  const items = menuItems(files, orders, now);
  const arrived = waiting(orders, now).length;
  const layout = menuLayout(items.length, cols);
  const hex = lastLog?.hex;
  const [place] = placesAt(files, hex);
  const where = place?.title ?? RING_NAMES[HEXES[Number(hex)]?.ring] ?? "";
  const position = [
    `CYC ${numberLabel(lastLog?.cycle)}`,
    hex ? `HEX ${numberLabel(hex)}${where ? ` · ${where}` : ""}` : "POSITION UNKNOWN",
    operator.system || "UNNAMED SYSTEM",
  ].join(" · ");
  const body = [
    { text: fit(` ${operator.name}${operator.vessel ? ` · ${operator.vessel}` : ""}`, cols), tone: "bright" },
    { text: fit(` ${position}`, cols), tone: "dim" },
    arrived
      ? { text: fit(` ${Math.floor(now / 1000) % 2 ? " " : "▲"} ${arrived > 1 ? `${arrived} PARCELS` : "PARCEL"} IN AIRLOCK · PRESS ${SHOP_DIGIT}`, cols), tone: "bright", action: { type: "shop", tab: "orders" } }
      : { text: "" },
    ...menuLines(items, selected, cols),
  ];
  const room = rows - 2 - body.length - 1;
  if (room >= 4) body.push({ text: "" }, ...lastEntryLines(files, cols, room));

  return {
    ...frame({
      grid,
      title: cols < 40 ? "NAVCOM" : "NAVCOM/OS 4.1",
      info: `${formatDate(date, true)}  ${formatTime(now)}`,
      body,
      keys: [{ key: "0-9", label: "SELECT", action: { type: "none" } }, KEYS.open, KEYS.find, KEYS.logOff],
    }),
    items: items.map(({ action }) => action),
    digits: items.map(({ digit }) => digit),
    columnStep: layout.columns === 2 ? layout.perColumn : 0,
  };
};

export default homeScreen;
