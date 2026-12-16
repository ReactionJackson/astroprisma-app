import { formatDate, formatTime } from "../calendar";
import KINDS, { DATABASE_KINDS, countLabel, numberLabel } from "../kinds";
import { acrossColumns, contentRows, fit, frame, menuColumns, menuRow, pad, rule, scrolledFirst } from "../layout";
import { inFlight, waiting } from "../shop";
import wrapText from "../wrapText";
import KEYS from "./keys";

// Constants:
const LEFT = [
  { digit: "1", kind: "log" },
  { digit: "2", database: true },
  { digit: "3", label: "STAR MAP", action: { type: "go", view: { name: "chart" } } },
];
const RIGHT = [
  { digit: "4", label: "ASTRO-MART", shop: true },
  { digit: "5", label: "DECORATIONS", action: { type: "go", view: { name: "decor" } } },
  { digit: "6", label: "USER SETTINGS", action: { type: "operatorFile" } },
];
const MENU = [...LEFT, ...RIGHT];
const MORE = " [...]";
const ENTRY_GAP = 3;
const ENTRY_HEAD = 3;
const ENTRY_FOOT = 2;
const LIFT = 2;
const SCROLLED_SNIPPET = 3;
const PROFILE = [
  {
    title: "USER",
    fields: [
      ["NAME", ({ name }) => name],
      ["ORIGIN", ({ origin }) => origin],
      ["ROLE", ({ role }) => role],
    ],
  },
  {
    title: "SHIP",
    fields: [
      ["NAME", ({ vessel }) => vessel],
      ["CLASS", (operator) => operator.class],
      ["DOCKED", ({ shipHex }) => shipHex && `HEX ${numberLabel(shipHex)}`],
    ],
  },
];

const shopItem = (item, orders, now) => {
  const arrived = waiting(orders, now).length;
  const flying = inFlight(orders, now).length;
  const count = arrived ? `${arrived} IN AIRLOCK` : flying ? `${flying} EN ROUTE` : undefined;
  return { ...item, count, total: count && (arrived || flying), action: { type: "shop", tab: arrived ? "orders" : "items" } };
};

const menuItems = ({ files, orders, now }) =>
  MENU.map((item, index) => {
    if (item.shop) return { ...shopItem(item, orders, now), index };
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

  const left = items.slice(0, LEFT.length);
  const right = items.slice(LEFT.length);
  return Array.from({ length: Math.max(left.length, right.length) }, (_, row) => menuRow([left[row], right[row]], width, selected));
};

const profileRow = (cells, width) => {
  const spans = [];
  const text = cells
    .map(({ label, value, labelWidth }, column) => {
      const from = 1 + column * (width + 2);
      spans.push({ from, to: from + label.length, tone: "dim" });
      return pad(`${label.padEnd(labelWidth)}${value}`, width);
    })
    .join("  ");
  return { text: ` ${text}`, tone: "bright", spans };
};

const profileLines = (operator, cols) => {
  const { columns, width } = menuColumns(cols);
  const groups = PROFILE.map(({ title, fields }) => {
    const labelWidth = Math.max(...fields.map(([label]) => label.length)) + 1;
    const cells = fields.map(([label, read]) => ({ label, labelWidth, value: fit(read(operator) || "", width - labelWidth) }));
    return { title, cells };
  });
  if (columns === 1) {
    return groups.flatMap(({ title, cells }) => [{ text: ` ${rule(width, title)}`, tone: "dim" }, ...cells.map((cell) => profileRow([cell], width))]);
  }

  return [
    { text: ` ${groups.map(({ title }) => rule(width, title)).join("  ")}`, tone: "dim" },
    ...groups[0].cells.map((_, row) => profileRow(groups.map(({ cells }) => cells[row]), width)),
  ];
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
  const snippet = wrapped.slice(0, Math.max(0, room - ENTRY_HEAD - 1 - ENTRY_FOOT)).map(({ text }) => text);
  if (snippet.length && wrapped.length > snippet.length) snippet.push(withMore(snippet.pop(), cols));
  return [
    ...lines,
    { text: fit(last.title || "UNTITLED", cols), tone: last.title ? "bright" : "dim", underline: true, action },
    { text: fit(`CYC ${numberLabel(last.cycle, "cycle")} · ${formatDate(last.date, cols < 48)} · ${formatTime(last.createdAt)}`, cols), tone: "dim", action },
    ...(snippet.length ? [{ text: "" }, ...snippet.map((text) => ({ text, action }))] : []),
  ];
};

const homeScreen = ({ grid, operator, files, orders, selected, now, scroll }) => {
  const { cols } = grid;
  const items = menuItems({ files, orders, now });
  const arrived = waiting(orders, now).length;
  const alert = arrived
    ? { text: fit(` ${Math.floor(now / 1000) % 2 ? " " : "▲"} ${arrived > 1 ? `${arrived} PARCELS` : "PARCEL"} IN AIRLOCK`, cols), tone: "bright", action: { type: "shop", tab: "orders" } }
    : { text: "" };
  const profile = profileLines(operator, cols);
  const lines = [{ text: "" }, ...profile, { text: "" }, ...menuLines(items, selected, cols), alert];
  const space = contentRows(grid) + LIFT - lines.length;
  const gap = Math.min(ENTRY_GAP - 1, space - ENTRY_HEAD);
  if (gap >= 0) lines.push(...Array.from({ length: gap }, () => ({ text: "" })), ...lastEntryLines(files, cols, space - gap));
  else lines.push({ text: "" }, ...lastEntryLines(files, cols, ENTRY_HEAD + 1 + ENTRY_FOOT + SCROLLED_SNIPPET));
  const [heading, ...region] = lines;
  const room = contentRows(grid) + LIFT - 1;
  const row = menuColumns(cols).columns === 1 || selected < LEFT.length ? selected : selected - LEFT.length;
  const target = profile.length + 1 + row;
  const first = scrolledFirst(scroll, { auto: Math.max(0, target - room + 1), target, total: region.length, space: room });
  const [status, ...body] = region.slice(first, first + room);

  return {
    ...frame({
      grid,
      heading,
      status,
      body,
      keys: [{ key: "0-9", label: "SELECT", action: { type: "none" } }, KEYS.open, KEYS.find, KEYS.logOff],
      scrollbar: region.length > room ? { top: -1, rows: room, first, total: region.length } : null,
    }),
    items: items.map(({ action }) => action),
    digits: items.map(({ digit }) => digit),
    across: menuColumns(cols).columns === 2 ? acrossColumns(LEFT.length, items.length) : undefined,
  };
};

export default homeScreen;
