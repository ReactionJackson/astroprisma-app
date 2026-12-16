import { formatTime } from "../calendar";
import { boxed, contentRows, firstVisible, fit, frame, rule, scrolledFirst, spread, tabRow } from "../layout";
import { martyStrip, sideWidth, withMarty } from "../marty";
import { DELIVERIES, cartLines, countOf, countdown, deliveryById, feeLabel, hourlyStock, itemById, itemsLabel, linesOf, parcelState, restockAt, subtotalOf, waitLabel } from "../shop";
import wrapText from "../wrapText";
import KEYS from "./keys";

// Constants:
const TABS = [
  { id: "items", label: "ITEMS", short: "ITM" },
  { id: "delivery", label: "DELIVERY", short: "DEL" },
  { id: "checkout", label: "CHECKOUT", short: "CHK" },
  { id: "orders", label: "ORDERS", short: "ORD" },
];
const CART_TABS = ["delivery", "checkout"];
const RECEIPT_WIDTH = 44;
const BARS = ["█", "▌", "▐", "│", "║", "█", "▌"];
const RANK = { arrived: 0, delayed: 1, flight: 1, collected: 2, lost: 2 };
const STATUS = { arrived: "IN AIRLOCK", collected: "COLLECTED", lost: "SEIZED" };
const VIEW_KEY = { key: "←→", label: "VIEW", action: { type: "none" } };
const TAB_KEY = { key: "TAB", label: "VIEW", action: { type: "none" } };
const QTY_KEY = { key: "←→", label: "QTY", action: { type: "none" } };
const QTY_WIDTH = 7;
const OPT_WIDTH = 5;
const ORDER_WIDTH = 10;
const NONE = { type: "none" };
const DEFAULT_DELIVERY = "standard";
const DELIVERY_REMARKS = { express: "express", cargo: "cargo" };
const RECEIPT_FIXED_ROWS = 3;
const ORDER_ID_WIDTH = 8;
const ORDER_REMARKS = { arrived: "ordersArrived", delayed: "delayed", flight: "waiting", collected: "delivered", lost: "lost" };
const stockLabels = (width) => spread(`${"QTY".padEnd(QTY_WIDTH)}NAME`, "COST", width);
const LABELS = {
  items: stockLabels,
  delivery: (width) => spread(`${"OPT".padEnd(OPT_WIDTH)}SERVICE`, "COST", width),
  checkout: stockLabels,
  orders: (width) => spread(`${"ID".padEnd(ORDER_ID_WIDTH + 2)}${"ORDER".padEnd(ORDER_WIDTH)}COST`, "STATUS", width),
};

const leader = (left, right, width) => {
  const dots = width - left.length - right.length - 2;
  return dots < 2 ? `${fit(left, width - right.length - 1).padEnd(width - right.length - 1)} ${right}` : `${left} ${".".repeat(dots)} ${right}`;
};

const entry = (label, value, width, tone, labelTone = "dim") => {
  const text = leader(label, value, width);
  return {
    text,
    spans: [
      { from: 0, to: text.length - value.length, tone: "dim" },
      ...(labelTone === "dim" ? [] : [{ from: 0, to: label.length, tone: labelTone }]),
      ...(tone ? [{ from: text.length - value.length, to: text.length, tone }] : []),
    ],
  };
};

const totalRow = (value, width) => entry("TOTAL", String(value), width, "bright", "bright");

const isActive = (state) => RANK[state] < 2;

export const sortOrders = (orders, now) =>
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

const shopTabs = ({ tab, orders, count, now, cols, goTo }) => {
  const counts = { checkout: count, orders: orders.filter((order) => isActive(parcelState(order, now))).length };
  const tabs = TABS.map(({ id, label, short }) => ({
    label: counts[id] ? `${label} ${counts[id]}` : label,
    short: counts[id] ? `${short} ${counts[id]}` : short,
    active: id === tab,
    disabled: CART_TABS.includes(id) && !count,
    action: goTo(id),
  }));
  return tabRow(tabs, cols);
};

const stockRows = (now, cart) =>
  hourlyStock(now).map((item, at) => {
    const less = { type: "cart", id: item.id, step: -1 };
    const more = { type: "cart", id: item.id, step: 1 };
    return {
      line: (width) => ({
        text: `< ${cart[item.id] ?? 0} >  ${leader(item.name, String(item.price), width - QTY_WIDTH)}`,
        spans: [
          { from: 0, to: 1, action: less },
          { from: 4, to: 5, action: more },
        ],
      }),
      action: { type: "select", id: item.id, at },
      shortcuts: { ArrowLeft: less, ArrowRight: more },
      remark: { text: item.pitch, mood: "happy" },
    };
  });

const deliveryRows = (chosen) =>
  DELIVERIES.map((option) => ({
    line: (width) => ({
      text: `${(option.id === chosen ? "(*)" : "( )").padEnd(OPT_WIDTH)}${leader(`${option.label} (${waitLabel(option.wait)})`, feeLabel(option.fee), width - OPT_WIDTH)}`,
    }),
    action: { type: "delivery", id: option.id },
    remark: DELIVERY_REMARKS[option.id],
  }));

const checkoutLines = ({ lines, chosen, width, space, change }) => {
  const delivery = deliveryById(chosen);
  const totals = [
    { ...entry(`${delivery.label} DELIVERY`, feeLabel(delivery.fee), width), action: change },
    totalRow(subtotalOf(lines) + delivery.fee, width),
  ].slice(-space);
  const room = space - totals.length;
  const shown = lines.length > room ? lines.slice(0, Math.max(0, room - 1)) : lines;
  const rows = shown.map(({ itemId, qty }) => {
    const item = itemById(itemId);
    return { text: `${`${qty} ×`.padEnd(QTY_WIDTH)}${leader(item.name, String(item.price * qty), width - QTY_WIDTH)}` };
  });

  if (shown.length < lines.length && room > 0) rows.push({ text: `+ ${lines.length - shown.length} MORE`, tone: "dim" });
  while (rows.length < room) rows.push({ text: "" });
  return [...rows, ...totals];
};

const stockTimer = ({ now, width, next, ready, bare }) => {
  const left = countdown(restockAt(now) - now);
  const timer = bare ? `RESET ${left}` : `FRESH STOCK IN ${left}!`;
  if (!next) return { text: fit(timer, width), tone: "dim" };

  const button = `[ ${next.label} ]`;
  const text = spread(timer, button, width);
  return { text, tone: "dim", spans: [{ from: text.length - button.length, to: text.length, tone: ready ? "bright" : "dim", action: ready ? next.action : undefined }] };
};

const orderRows = (orders, now) =>
  sortOrders(orders, now).map((order) => {
    const state = parcelState(order, now);
    return {
      line: (width) => ({ text: leader(`${order.number.padEnd(ORDER_ID_WIDTH + 2)}${itemsLabel(countOf(linesOf(order))).padEnd(ORDER_WIDTH)}${order.total}`, statusText(order, now), width) }),
      tone: state === "arrived" ? "bright" : isActive(state) ? undefined : "dim",
      action: { type: "order", id: order.id },
      remark: ORDER_REMARKS[state] ?? null,
    };
  });

const shopScreen = ({ grid, view, selected, orders, cart, now, remark, scroll }) => {
  const { cols } = grid;
  const side = sideWidth(cols) < cols;
  const width = side ? sideWidth(cols) - 1 : cols;
  const strip = side ? [] : martyStrip({ cols, remark, now });
  const basket = cartLines(cart, now);
  const count = countOf(basket);
  const tab = CART_TABS.includes(view.tab) && !count ? "items" : (view.tab ?? "items");
  const delivery = view.delivery ?? DEFAULT_DELIVERY;
  const goTo = (id) => ({ type: "shopTab", tab: id, at: id === "delivery" ? DELIVERIES.findIndex((option) => option.id === delivery) : 0 });
  const pay = { type: "placeOrder", value: delivery };
  const rows = tab === "items" ? stockRows(now, cart) : tab === "delivery" ? deliveryRows(delivery) : tab === "orders" ? orderRows(orders, now) : [];
  const height = contentRows(grid, false) - 1 - strip.length;
  const drops = ["blank", "rule"].slice(0, Math.max(0, 5 - height));
  const space = Math.max(1, height - 4 + drops.length);
  const first = scrolledFirst(scroll, { auto: firstVisible(selected, rows.length, space), target: selected, total: rows.length, space });
  const list =
    tab === "checkout"
      ? checkoutLines({ lines: basket, chosen: delivery, width, space, change: goTo("delivery") })
      : rows.slice(first, first + space).map((row, index) => ({ tone: row.tone, action: row.action, inverted: first + index === selected, ...row.line(width) }));
  const enabled = TABS.filter(({ id }) => !CART_TABS.includes(id) || count);
  const index = enabled.findIndex(({ id }) => id === tab);
  const turn = (step) => goTo(enabled[(index + step + enabled.length) % enabled.length].id);
  const turns = { ArrowLeft: turn(-1), ArrowRight: turn(1), Tab: turn(1) };
  const pick = (step) => {
    const at = Math.min(Math.max(0, selected + step), DELIVERIES.length - 1);
    return { type: "delivery", id: DELIVERIES[at].id, at };
  };
  const next = { items: { label: "DELIVERY", action: goTo("delivery") }, delivery: { label: "CHECKOUT", action: goTo("checkout") }, checkout: { label: "PAY", action: pay } }[tab];
  const enterKey = { key: "↵", label: next?.label ?? "OPEN", action: { type: "enter" } };
  const tabs = (cols) => shopTabs({ tab, orders, count, now, cols, goTo });

  if (tab === "orders" && !rows.length) list.push({ text: "NOTHING ON ORDER.", tone: "dim" });
  while (list.length < space) list.push({ text: "" });
  const labels = { text: LABELS[tab](width), tone: "dim" };
  const column = [
    ...list,
    ...(drops.includes("rule") ? [] : [{ text: rule(width), tone: "dim" }]),
    stockTimer({ now, width, next, ready: count > 0, bare: grid.bare }),
    ...(drops.includes("blank") ? [] : [{ text: "" }]),
  ];

  return {
    ...frame({
      grid,
      gap: false,
      body: side ? withMarty({ lines: [tabs(sideWidth(cols)), labels, ...column], cols, rows: height + 1, remark, now }) : [...strip, tabs(cols), labels, ...column],
      keys: {
        items: [TAB_KEY, KEYS.select, QTY_KEY, enterKey, KEYS.back],
        delivery: [VIEW_KEY, KEYS.select, enterKey, KEYS.back],
        checkout: [VIEW_KEY, enterKey, KEYS.back],
        orders: [VIEW_KEY, KEYS.select, enterKey, KEYS.back],
      }[tab],
      scrollbar: tab === "orders" || (tab !== "checkout" && rows.length > space) ? { top: strip.length + 2, rows: space, first, total: rows.length, col: width } : null,
    }),
    items: rows.map(({ action }) => action),
    remarks: rows.map(({ remark: line }) => line ?? null),
    shortcuts: {
      items: { ...rows[selected]?.shortcuts, Tab: turn(1), Enter: count ? goTo("delivery") : NONE },
      delivery: { ...turns, ArrowUp: pick(-1), ArrowDown: pick(1), Enter: goTo("checkout") },
      checkout: { ...turns, Enter: pay },
      orders: turns,
    }[tab],
  };
};

const receiptRows = (order, now, inner, room) => {
  const lines = linesOf(order);
  const delivery = deliveryById(order.delivery);
  const state = parcelState(order, now);
  const status = state === "flight" ? `IN FLIGHT ${countdown(order.promisedAt - now)}` : statusText(order, now);
  const itemRows = lines.map(({ itemId, qty }) => entry(`${qty} × ${itemById(itemId).name}`, String(itemById(itemId).price * qty), inner));
  const bought = itemRows.length + RECEIPT_FIXED_ROWS <= room ? itemRows : [entry(itemsLabel(countOf(lines)), String(order.price), inner)];

  return [
    ...bought,
    entry(`${delivery.label} DELIVERY`, order.total > order.price ? String(order.total - order.price) : "FREE", inner),
    totalRow(order.total, inner),
    entry("STATUS", status, inner, state === "arrived" ? "bright" : undefined),
    { text: barcode(order, inner), tone: "dim" },
    { text: "NO REFUNDS. NO REGRETS.", tone: "dim" },
  ];
};

const noteRows = (order, inner) => [
  entry("PARCEL", order.number, inner),
  entry("CONTENTS", itemsLabel(countOf(linesOf(order))), inner),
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
  const { cols } = grid;
  const order = orders.find(({ id }) => id === view.id);
  if (!order) return { ...frame({ grid, body: [], keys: [KEYS.back], gap: false }), items: [] };

  const arrived = parcelState(order, now) === "arrived";
  const side = sideWidth(cols) < cols;
  const width = side ? sideWidth(cols) : Math.min(cols, RECEIPT_WIDTH);
  const strip = side ? [] : martyStrip({ cols, remark, now });
  const room = contentRows(grid, false) - 2 - strip.length;
  const content = order.collectedAt ? noteRows(order, width - 4) : receiptRows(order, now, width - 4, room);
  const box = boxed({ title: order.collectedAt ? "DELIVERY NOTE" : `RECEIPT ${order.number}`, rows: fitRows(content, room), width, cols: side ? width : cols });

  return {
    ...frame({
      grid,
      gap: false,
      body: side ? withMarty({ lines: box, cols, rows: contentRows(grid, false), remark, now }) : [...strip, ...box],
      keys: [{ key: "↵", label: arrived ? "COLLECT" : "DONE", action: { type: "enter" } }, KEYS.back],
    }),
    items: [arrived ? { type: "collect", id: order.id } : { type: "back" }],
  };
};

export default shopScreen;
