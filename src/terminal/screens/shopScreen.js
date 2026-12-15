import { formatDate, formatTime } from "../calendar";
import { boxed, firstVisible, fit, frame, rule } from "../layout";
import { martyStrip, sideWidth, withMarty } from "../marty";
import { countdown, dailyStock, deliveryById, installedTrinkets, isTrinket, itemById, parcelState, restockAt } from "../shop";
import wrapText from "../wrapText";
import KEYS from "./keys";

// Constants:
const TABS = [
  { id: "items", label: "ITEMS" },
  { id: "trinkets", label: "TRINKETS" },
  { id: "orders", label: "ORDERS" },
];
const ITEM_PAGE = 47;
const DETAIL_ROWS = 3;
const RECEIPT_WIDTH = 44;
const BARS = ["█", "▌", "▐", "│", "║", "█", "▌"];
const RANK = { arrived: 0, delayed: 1, flight: 1, collected: 2, lost: 2 };
const STATUS = { arrived: "IN AIRLOCK", collected: "COLLECTED", lost: "SEIZED" };
const VIEW_KEY = { key: "←→", label: "VIEW", action: { type: "none" } };
const ORDER_REMARKS = { arrived: "ordersArrived", delayed: "delayed", flight: "waiting", collected: "delivered", lost: "lost" };

const leader = (left, right, width) => {
  const dots = width - left.length - right.length - 2;
  return dots < 2 ? `${fit(left, width - right.length - 1).padEnd(width - right.length - 1)} ${right}` : `${left} ${".".repeat(dots)} ${right}`;
};

const entry = (label, value, width, tone) => {
  const text = leader(label, value, width);
  return { text, spans: [{ from: 0, to: text.length - value.length, tone: "dim" }, ...(tone ? [{ from: text.length - value.length, to: text.length, tone }] : [])] };
};

const isActive = (state) => RANK[state] < 2;

const sortOrders = (orders, now) =>
  [...orders].sort((a, b) => {
    const [first, second] = [parcelState(a, now), parcelState(b, now)];
    if (RANK[first] !== RANK[second]) return RANK[first] - RANK[second];
    return isActive(first) ? a.arrivesAt - b.arrivesAt : b.collectedAt - a.collectedAt;
  });

const statusText = (order, now) => {
  const state = parcelState(order, now);
  if (state === "flight") return countdown(order.promisedAt - now);
  if (state === "delayed") return `DELAYED ${countdown(order.arrivesAt - now)}`;
  return STATUS[state];
};

const barcode = (order, width) => {
  const seed = Number(order.number.replace(/\D/g, "")) || 1;
  return Array.from({ length: width }, (_, index) => BARS[(seed * (index + 3) + index * index) % BARS.length]).join("");
};

const tabRow = (tab, orders, now, cols) => {
  const active = orders.filter((order) => isActive(parcelState(order, now))).length;
  const spans = [];
  let text = "";

  TABS.forEach(({ id, label }) => {
    const piece = ` ${id === "orders" && active ? `${label} ${active}` : label} `;
    const from = text.length + 1;
    text += `─${piece}`;
    spans.push({ from, to: from + piece.length, tone: id === tab ? "inverse" : "normal", action: { type: "shopTab", tab: id } });
  });
  text += "─".repeat(Math.max(0, cols - text.length));
  return { text: fit(text, cols), tone: "dim", spans };
};

const trinketStatus = (id, orders, now) => {
  if (!isTrinket(id)) return null;
  if (installedTrinkets(orders).includes(id)) return "INSTALLED";
  const order = orders.find((item) => item.itemId === id && !item.collectedAt);
  if (!order) return null;
  return parcelState(order, now) === "arrived" ? "IN AIRLOCK" : "EN ROUTE";
};

const stockFor = (tab, orders, now) =>
  dailyStock(now)[tab].map((item) => {
    const status = trinketStatus(item.id, orders, now);
    const trinket = tab === "trinkets";
    return {
      text: (width) => leader(item.name, status ?? `${item.price} ◆`, width),
      tone: status ? "dim" : undefined,
      action: { type: "buy", id: item.id },
      remark: { text: item.pitch, mood: trinket ? "wink" : "happy" },
      detail: trinket ? "A LOVELY DECORATION!" : `SEE P.${ITEM_PAGE} FOR INSTRUCTIONS!`,
    };
  });

const orderRows = (orders, now) =>
  sortOrders(orders, now).map((order) => {
    const state = parcelState(order, now);
    const delivery = deliveryById(order.delivery);
    const notes = {
      arrived: "IN YOUR AIRLOCK.",
      flight: `ETA ${formatTime(order.promisedAt)}.`,
      delayed: "RUNNING LATE. NOBODY KNOWS WHY. (IT'S A COMET.)",
    };
    return {
      text: (width) => leader(`${order.number}  ${itemById(order.itemId).name}`, statusText(order, now), width),
      tone: state === "arrived" ? "bright" : isActive(state) ? undefined : "dim",
      action: { type: "order", id: order.id },
      remark: ORDER_REMARKS[state] ?? null,
      detail: `${delivery.label} · ORDERED ${formatTime(order.orderedAt)} · ${order.total} ◆. ${notes[state] ?? order.result ?? ""}`,
    };
  });

const shopScreen = ({ grid, view, selected, orders, now, remark }) => {
  const { cols, rows } = grid;
  const width = sideWidth(cols);
  const strip = width < cols ? [] : martyStrip({ cols, remark, now });
  const tab = view.tab ?? "items";
  const stock = tab === "orders" ? orderRows(orders, now) : stockFor(tab, orders, now);
  const height = rows - 3 - strip.length;
  const space = Math.max(1, height - DETAIL_ROWS);
  const first = firstVisible(selected, stock.length, space);
  const current = stock[selected];
  const list = stock.slice(first, first + space).map((row, index) => ({
    text: row.text(width),
    tone: row.tone,
    action: row.action,
    inverted: first + index === selected,
  }));
  const detail = current ? wrapText(current.detail, width).slice(0, DETAIL_ROWS - 1) : [];
  const index = TABS.findIndex(({ id }) => id === tab);
  const turn = (step) => ({ type: "shopTab", tab: TABS[(index + step + TABS.length) % TABS.length].id });

  if (!stock.length) list.push({ text: "NOTHING ON ORDER.", tone: "dim" });
  if (tab !== "orders" && list.length + 2 <= space) list.push({ text: "" }, { text: `FRESH STOCK IN ${countdown(restockAt(now) - now)}`, tone: "dim" });
  while (list.length < space) list.push({ text: "" });
  const column = [...list, { text: rule(width), tone: "dim" }, ...detail.map(({ text }) => ({ text, tone: "dim" }))];

  return {
    ...frame({
      grid,
      title: "ASTRO-MART",
      info: `◆ SERUM · ${formatTime(now)}`,
      body: [...strip, tabRow(tab, orders, now, cols), ...(width < cols ? withMarty({ lines: column, cols, rows: height, remark, now }) : column)],
      keys: [VIEW_KEY, KEYS.select, { key: "↵", label: tab === "orders" ? "OPEN" : "BUY", action: { type: "enter" } }, KEYS.back],
    }),
    items: stock.map(({ action }) => action),
    remarks: stock.map(({ remark: line }) => line),
    shortcuts: { ArrowLeft: turn(-1), ArrowRight: turn(1), Tab: turn(1) },
  };
};

const receiptRows = (order, now, inner) => {
  const item = itemById(order.itemId);
  const delivery = deliveryById(order.delivery);
  const state = parcelState(order, now);
  const status = state === "flight" ? `IN FLIGHT ${countdown(order.promisedAt - now)}` : statusText(order, now);

  return [
    entry("ORDER", order.number, inner),
    entry(order.date ? formatDate(order.date, true) : "TIME", formatTime(order.orderedAt), inner),
    { text: "" },
    entry(item.name, String(order.price), inner),
    entry(`${delivery.label} DELIVERY`, order.total > order.price ? String(order.total - order.price) : "FREE", inner),
    entry("TOTAL", `${order.total} ◆`, inner, "bright"),
    { text: "" },
    { text: "SERUM PAYMENT SUCCESSFUL!", tone: "bright" },
    { text: "" },
    entry("STATUS", status, inner, state === "arrived" ? "bright" : undefined),
    entry("ETA", formatTime(state === "delayed" ? order.arrivesAt : order.promisedAt), inner),
    { text: "" },
    { text: barcode(order, inner), tone: "dim" },
    { text: "NO REFUNDS. NO REGRETS.", tone: "dim" },
  ];
};

const noteRows = (order, inner) => [
  entry("PARCEL", order.number, inner),
  entry("ITEM", itemById(order.itemId).name, inner),
  entry("SIGNED FOR", formatTime(order.collectedAt), inner),
  { text: "" },
  ...wrapText(order.result ?? "", inner).map(({ text }) => ({ text, tone: "bright" })),
  { text: "" },
  { text: barcode(order, inner), tone: "dim" },
];

const fitRows = (rows, room) => {
  const kept = [...rows];
  for (let index = kept.length - 1; index >= 0 && kept.length > room; index -= 1) {
    if (!kept[index].text) kept.splice(index, 1);
  }
  return kept.slice(0, room);
};

export const orderScreen = ({ grid, view, orders, now, remark }) => {
  const { cols, rows } = grid;
  const order = orders.find(({ id }) => id === view.id);
  if (!order) return { ...frame({ grid, title: "ASTRO-MART", body: [], keys: [KEYS.back] }), items: [] };

  const arrived = parcelState(order, now) === "arrived";
  const side = sideWidth(cols) < cols;
  const width = side ? sideWidth(cols) : Math.min(cols, RECEIPT_WIDTH);
  const strip = side ? [] : martyStrip({ cols, remark, now });
  const room = rows - 4 - strip.length;
  const content = order.collectedAt ? noteRows(order, width - 4) : receiptRows(order, now, width - 4);
  const box = boxed({ title: order.collectedAt ? "DELIVERY NOTE" : "RECEIPT", rows: fitRows(content, room), width, cols: side ? width : cols });

  return {
    ...frame({
      grid,
      title: order.collectedAt ? "ASTRO-MART ▸ DELIVERY NOTE" : "ASTRO-MART ▸ RECEIPT",
      info: order.number,
      body: side ? withMarty({ lines: box, cols, rows: rows - 2, remark, now }) : [...strip, ...box],
      keys: [{ key: "↵", label: arrived ? "COLLECT" : "DONE", action: { type: "enter" } }, KEYS.back],
    }),
    items: [arrived ? { type: "collect", id: order.id } : { type: "back" }],
  };
};

export default shopScreen;
