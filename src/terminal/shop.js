import createId from "../utils/createId";
import seeded from "../utils/seeded";
import { LAST_HEX } from "./hexes";

const MINUTE = 60 * 1000;
const MISHAP_CHANCE = 1 / 8;
const LATE_DELAY = 10 * MINUTE;
const DENT_REFUND = 0.25;
const CUSTOMS_FEE = 10;
const SAMPLE_MAX_PRICE = 20;
const STOCK = 6;

export const MAX_IN_FLIGHT = 3;

export const CART_MAX = 9;

export const DELIVERIES = [
  { id: "express", label: "EXPRESS", wait: 5 * MINUTE, fee: 20 },
  { id: "standard", label: "STANDARD", wait: 15 * MINUTE, fee: 10 },
  { id: "cargo", label: "CARGO", wait: 30 * MINUTE, fee: 0 },
];

export const SUPPLIES = [
  { id: "health-pack", name: "HEALTH PACK", price: 20, pitch: "NOW WITH 12% FEWER SIDE EFFECTS THAN LAST QUARTER." },
  { id: "energy-cell", name: "ENERGY CELL", price: 30, pitch: "DO NOT LICK THE TERMINALS. WE HAVE BEEN OVER THIS." },
  { id: "stardust-soda", name: "STARDUST SODA", price: 50, pitch: "TASTES LIKE A SUPERNOVA. LEGALLY I HAVE TO SAY 'LIKE'." },
  { id: "data-shard", name: "DATA SHARD", price: 50, pitch: "CONTAINS THE ANSWER. QUESTION SOLD SEPARATELY." },
  { id: "burnpatch", name: "BURNPATCH", price: 20, pitch: "FOR WHEN YOU ARE ON FIRE. METAPHORICALLY OR OTHERWISE." },
  { id: "shieldstim", name: "SHIELDSTIM", price: 20, pitch: "UNSHOCKS YOU. DOES NOT UNSHOCK YOUR RELATIVES." },
  { id: "powergen", name: "POWERGEN", price: 20, pitch: "GETS YOU TALKING AGAIN. SORRY IN ADVANCE TO YOUR CREW." },
  { id: "antivirus", name: "ANTIVIRUS", price: 20, pitch: "SCANS FOR MALWARE. FOUND: ONE (1) PERSONALITY." },
  { id: "adrenashot", name: "ADRENASHOT", price: 35, pitch: "WAKE UP! WAKE UP! THAT IS THE WHOLE PRODUCT." },
  { id: "frag-grenade", name: "FRAG GRENADE", price: 20, pitch: "PULL PIN. THROW. DO NOT SWAP THOSE STEPS." },
  { id: "emp-grenade", name: "EMP GRENADE", price: 20, pitch: "PLEASE NEVER USE THIS NEAR ME. I AM BEGGING." },
  { id: "heat-bomb", name: "HEAT BOMB", price: 20, pitch: "TOASTY! FOR THEM. NOT YOU. HOPEFULLY." },
  { id: "taser-shell", name: "TASER SHELL", price: 20, pitch: "A SHOCKING PURCHASE. I APOLOGISE FOR NOTHING." },
  { id: "flash-round", name: "FLASH ROUND", price: 20, pitch: "SAY CHEESE! THEY WON'T. THEY'LL BE STUNNED." },
  { id: "netlink", name: "NETLINK", price: 75, pitch: "TURN YOUR BRAIN OFF AND ON AGAIN. WORKS FOR ME." },
  { id: "zero-g-liquor", name: "ZERO-G LIQUOR", price: 50, pitch: "IT FLOATS OUT OF THE GLASS. SO DOES YOUR JUDGEMENT." },
];

const COURIER_NOTES = [
  "SAW LIGHTS MOVING NEAR HEX {hex}. DIDN'T STOP. YOU SHOULDN'T EITHER. - K.",
  "SOMEONE AT HEX {hex} PAID ME TO FORGET THEIR FACE. I HAVE. MOSTLY. - K.",
  "PICKED UP A DISTRESS PING FROM HEX {hex}. NOT MY ROUTE. MAYBE YOURS. - K.",
  "THERE'S A WRECK DRIFTING AT HEX {hex} THAT WASN'T THERE LAST CYCLE. - K.",
  "WATCH THE TOLL BOOTH AT HEX {hex}. IT IS NOT A TOLL BOOTH. - K.",
  "HEX {hex} HAS GOOD COFFEE AND BAD PEOPLE. OR THE OTHER WAY ROUND. - K.",
];

const STOWAWAYS = [
  { name: "NIBS", about: "A SIX-LEGGED FURBALL THAT HUMS WHEN HAPPY AND EATS PACKING FOAM." },
  { name: "UNIT 7-B", about: "A PALM-SIZED REPAIR BOT THAT INSISTS IT IS 'BETWEEN JOBS'." },
  { name: "GLORP", about: "A JELLY THING THAT COPIES WHATEVER IT LAST TOUCHED. CURRENTLY: A BOX." },
  { name: "THE MOTH", about: "A COMPLETELY NORMAL MOTH. IN SPACE. NOBODY KNOWS HOW." },
  { name: "PIP", about: "A RUNAWAY DECKHAND KID WHO SAYS THEIR PARENTS ARE 'BASICALLY FINE'." },
];

const pick = (items) => items[Math.floor(Math.random() * items.length)];

export const itemById = (id) => SUPPLIES.find((item) => item.id === id);

const hourOf = (now) => {
  const date = new Date(now);
  return date.getFullYear() * 1000000 + (date.getMonth() + 1) * 10000 + date.getDate() * 100 + date.getHours();
};

export const hourlyStock = (now) => {
  const random = seeded(hourOf(now));
  return SUPPLIES.map((item) => ({ item, order: random() }))
    .sort((first, second) => first.order - second.order)
    .slice(0, STOCK)
    .map(({ item }) => item);
};

export const restockAt = (now) => {
  const date = new Date(now);
  date.setMinutes(60, 0, 0);
  return date.getTime();
};

export const deliveryById = (id) => DELIVERIES.find((delivery) => delivery.id === id);

export const linesOf = (order) => order.lines ?? [{ itemId: order.itemId, qty: 1 }];

export const countOf = (lines) => lines.reduce((total, { qty }) => total + qty, 0);

export const subtotalOf = (lines) => lines.reduce((total, { itemId, qty }) => total + itemById(itemId).price * qty, 0);

export const itemsLabel = (count) => `${count} ${count === 1 ? "ITEM" : "ITEMS"}`;

export const cartLines = (cart, now) =>
  hourlyStock(now)
    .filter(({ id }) => cart[id] > 0)
    .map(({ id }) => ({ itemId: id, qty: cart[id] }));

const adjust = (lines, itemId, step) => {
  const listed = lines.some((line) => line.itemId === itemId);
  const next = listed ? lines.map((line) => (line.itemId === itemId ? { ...line, qty: line.qty + step } : line)) : [...lines, { itemId, qty: step }];
  return next.filter(({ qty }) => qty > 0);
};

export const feeLabel = (fee) => (fee ? String(fee) : "FREE");

export const waitLabel = (milliseconds) => `${Math.round(milliseconds / MINUTE)}MIN`;

export const countdown = (milliseconds) => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const two = (value) => String(value).padStart(2, "0");
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}H ${two(Math.floor((seconds % 3600) / 60))}M`;
  return `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
};

const rollMishap = (lines) => {
  if (Math.random() >= MISHAP_CHANCE) return null;

  const type = pick(["wrong", "stowaway", "note", "customs", "sample", "late", "dented", "double"]);
  const item = itemById(pick(lines).itemId);
  const cheaper = SUPPLIES.filter(({ id, price }) => id !== item.id && price <= item.price);

  if (type === "wrong" && cheaper.length) return { type, forId: item.id, itemId: pick(cheaper).id };
  if (type === "wrong" || type === "sample") return { type: "sample", itemId: pick(SUPPLIES.filter(({ price }) => price <= SAMPLE_MAX_PRICE)).id };
  if (type === "note") {
    const hex = String(1 + Math.floor(Math.random() * LAST_HEX)).padStart(2, "0");
    return { type, hex, text: pick(COURIER_NOTES).replace("{hex}", hex) };
  }
  if (type === "stowaway") return { type, ...pick(STOWAWAYS) };
  if (type === "customs") return { type, fee: CUSTOMS_FEE };
  if (type === "double") return { type, itemId: item.id };
  return { type };
};

export const createOrder = (lines, delivery) => {
  const now = Date.now();
  const mishap = rollMishap(lines);
  const price = subtotalOf(lines);

  return {
    id: createId(),
    number: `AM-${10000 + Math.floor(Math.random() * 90000)}`,
    lines,
    delivery: delivery.id,
    price,
    total: price + delivery.fee,
    orderedAt: now,
    promisedAt: now + delivery.wait,
    arrivesAt: now + delivery.wait + (mishap?.type === "late" ? LATE_DELAY : 0),
    mishap,
    collectedAt: null,
    lost: false,
  };
};

export const parcelState = (order, now) => {
  if (order.lost) return "lost";
  if (order.collectedAt) return "collected";
  if (now >= order.arrivesAt) return "arrived";
  return now >= order.promisedAt ? "delayed" : "flight";
};

export const inFlight = (orders, now) => orders.filter((order) => ["flight", "delayed"].includes(parcelState(order, now)));

export const waiting = (orders, now) => orders.filter((order) => parcelState(order, now) === "arrived");

const sheetLine = (lines) => `${lines.map(({ itemId, qty }) => `${qty} × ${itemById(itemId).name}`).join(", ")} DELIVERED.`;

export const openParcel = (order, paidCustoms) => {
  const ordered = linesOf(order);
  const { mishap } = order;
  const files = [];

  if (mishap?.type === "customs" && !paidCustoms) {
    return { lost: true, text: "THE PIRATES KEEP YOUR PARCEL. MARTY IS FURIOUS ON YOUR BEHALF. QUIETLY.", files };
  }
  if (mishap?.type === "wrong") {
    const wanted = itemById(mishap.forId ?? ordered[0].itemId);
    const got = itemById(mishap.itemId);
    const delivered = adjust(adjust(ordered, wanted.id, -1), got.id, 1);
    return { lost: false, text: `WRONG BOX! A ${got.name} INSTEAD OF A ${wanted.name}. NO RETURNS. ${sheetLine(delivered)}`, files };
  }

  const extra = mishap?.type === "double" ? itemById(mishap.itemId ?? ordered[0].itemId) : null;
  const lines = [sheetLine(extra ? adjust(ordered, extra.id, 1) : ordered)];
  if (extra) lines.push(`ONE EXTRA ${extra.name}. DON'T TELL ACCOUNTS.`);
  if (mishap?.type === "sample") lines.push(`A FREE ${itemById(mishap.itemId).name} FELL IN TOO. TELL NO ONE.`);
  if (mishap?.type === "late") lines.push("SORRY IT'S LATE. THE DRONE STOPPED TO LOOK AT A COMET.");
  if (mishap?.type === "dented") lines.push(`THE BOX IS DENTED. ${Math.ceil(order.total * DENT_REFUND)} SERUM REFUNDED.`);
  if (mishap?.type === "customs") lines.push(`${mishap.fee} SERUM PAID IN PIRATE 'CUSTOMS'.`);
  if (mishap?.type === "note") {
    lines.push("THE COURIER SCRAWLED A NOTE ON THE BOX. FILED UNDER NOTES.");
    files.push({ kind: "note", title: "COURIER'S NOTE", hex: mishap.hex, body: `${mishap.text}\n` });
  }
  if (mishap?.type === "stowaway") {
    lines.push(`SOMETHING CLIMBED OUT. MEET ${mishap.name}. FILED UNDER CONTACTS.`);
    files.push({ kind: "contact", title: mishap.name, body: `${mishap.about}\nFOUND IN ASTRO-MART PARCEL ${order.number}.` });
  }
  return { lost: false, text: lines.join(" "), files };
};
