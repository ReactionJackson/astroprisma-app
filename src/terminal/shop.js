import createId from "../utils/createId";
import seeded from "../utils/seeded";
import { LAST_HEX } from "./hexes";
import KINDS from "./kinds";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const MISHAP_CHANCE = 1 / 8;
const LATE_DELAY = 30 * MINUTE;
const DENT_REFUND = 0.25;
const CUSTOMS_FEE = 10;
const SAMPLE_MAX_PRICE = 20;
const STOCK_SUPPLIES = 5;
const STOCK_TRINKETS = 1;

export const MAX_IN_FLIGHT = 3;

export const DELIVERIES = [
  { id: "express", label: "EXPRESS", wait: 10 * MINUTE, rate: 2 },
  { id: "standard", label: "STANDARD", wait: HOUR, rate: 1.5 },
  { id: "cargo", label: "CARGO", wait: 3 * HOUR, rate: 1 },
];

export const SUPPLIES = [
  { id: "health-pack", name: "HEALTH PACK", price: 20, effect: "RESTORE D10 + VIG HEALTH.", pitch: "NOW WITH 12% FEWER SIDE EFFECTS THAN LAST QUARTER." },
  { id: "energy-cell", name: "ENERGY CELL", price: 30, effect: "RESTORE D6 + TEC ENERGY.", pitch: "DO NOT LICK THE TERMINALS. WE HAVE BEEN OVER THIS." },
  { id: "stardust-soda", name: "STARDUST SODA", price: 50, effect: "AUTO-SUCCEED ONE VIG OR GRA CHALLENGE ROLL.", pitch: "TASTES LIKE A SUPERNOVA. LEGALLY I HAVE TO SAY 'LIKE'." },
  { id: "data-shard", name: "DATA SHARD", price: 50, effect: "AUTO-SUCCEED ONE MIN OR TEC CHALLENGE ROLL.", pitch: "CONTAINS THE ANSWER. QUESTION SOLD SEPARATELY." },
  { id: "burnpatch", name: "BURNPATCH", price: 20, effect: "REMOVES OVERHEAT.", pitch: "FOR WHEN YOU ARE ON FIRE. METAPHORICALLY OR OTHERWISE." },
  { id: "shieldstim", name: "SHIELDSTIM", price: 20, effect: "REMOVES SHOCK.", pitch: "UNSHOCKS YOU. DOES NOT UNSHOCK YOUR RELATIVES." },
  { id: "powergen", name: "POWERGEN", price: 20, effect: "REMOVES SILENCE.", pitch: "GETS YOU TALKING AGAIN. SORRY IN ADVANCE TO YOUR CREW." },
  { id: "antivirus", name: "ANTIVIRUS", price: 20, effect: "REMOVES BREACH.", pitch: "SCANS FOR MALWARE. FOUND: ONE (1) PERSONALITY." },
  { id: "adrenashot", name: "ADRENASHOT", price: 35, effect: "REMOVES STUN.", pitch: "WAKE UP! WAKE UP! THAT IS THE WHOLE PRODUCT." },
  { id: "frag-grenade", name: "FRAG GRENADE", price: 20, effect: "ROLL VIGOR. SUCCESS: ALL ENEMIES TAKE D8 × VIG DAMAGE.", pitch: "PULL PIN. THROW. DO NOT SWAP THOSE STEPS." },
  { id: "emp-grenade", name: "EMP GRENADE", price: 20, effect: "ROLL VIGOR. SUCCESS: ALL ENEMIES SILENCED FOR TEC TURNS.", pitch: "PLEASE NEVER USE THIS NEAR ME. I AM BEGGING." },
  { id: "heat-bomb", name: "HEAT BOMB", price: 20, effect: "ROLL VIGOR. SUCCESS: ALL ENEMIES OVERHEATED FOR TEC TURNS.", pitch: "TOASTY! FOR THEM. NOT YOU. HOPEFULLY." },
  { id: "taser-shell", name: "TASER SHELL", price: 20, effect: "ROLL VIGOR. SUCCESS: ALL ENEMIES SHOCKED FOR TEC TURNS.", pitch: "A SHOCKING PURCHASE. I APOLOGISE FOR NOTHING." },
  { id: "flash-round", name: "FLASH ROUND", price: 20, effect: "ROLL VIGOR. SUCCESS: ALL ENEMIES STUNNED FOR TEC TURNS.", pitch: "SAY CHEESE! THEY WON'T. THEY'LL BE STUNNED." },
  { id: "stratagen-hormones", name: "STRATAGEN HORMONES", price: 30, effect: "GAIN +1 MIN UNTIL THE NEXT CYCLE.", pitch: "BIG BRAIN IN A SMALL VIAL. SIDE EFFECTS: SMUGNESS." },
  { id: "vesterone-stimulant", name: "VESTERONE STIMULANT", price: 30, effect: "GAIN +1 GRA UNTIL THE NEXT CYCLE.", pitch: "FOR THE GRACEFUL. OR THE CURRENTLY TRIPPING OVER THINGS." },
  { id: "testogre-hormones", name: "TESTOGRE HORMONES", price: 30, effect: "GAIN +1 VIG UNTIL THE NEXT CYCLE.", pitch: "OPEN JARS. LIFT CRATES. FIGHT A BEAR. ONE OF THOSE." },
  { id: "electroxyn-capsule", name: "ELECTROXYN CAPSULE", price: 30, effect: "GAIN +1 TEC UNTIL THE NEXT CYCLE.", pitch: "YOU'LL UNDERSTAND COMPUTERS. COMPUTERS WON'T UNDERSTAND YOU." },
  { id: "tricillin-tablet", name: "TRICILLIN TABLET", price: 50, effect: "GAIN +1 TO ALL YOUR STATS UNTIL THE NEXT CYCLE.", pitch: "A LITTLE BIT OF EVERYTHING. LIKE ME, BUT CHEWABLE." },
  { id: "supranova-physic", name: "SUPRANOVA PHYSIC", price: 50, effect: "GAIN +2 TO A STAT OF YOUR CHOICE UNTIL THE NEXT CYCLE.", pitch: "PICK A STAT. ANY STAT. NO, NOT CHARISMA. WE'RE OUT." },
  { id: "netlink", name: "NETLINK", price: 75, effect: "UNMARK 3 CELLS IN YOUR CYBERSPHERE MEMORY CLOCK.", pitch: "TURN YOUR BRAIN OFF AND ON AGAIN. WORKS FOR ME." },
  { id: "zero-g-liquor", name: "ZERO-G LIQUOR", price: 50, effect: "GAIN AN EXTRA SIDE ACTION NEXT TURN.", pitch: "IT FLOATS OUT OF THE GLASS. SO DOES YOUR JUDGEMENT." },
];

export const TRINKETS = [
  { id: "astro-duck", name: "ASTRO DUCK", price: 25, effect: "A RUBBER DUCK IN A SPACE HELMET. WOBBLES.", pitch: "WATERPROOF. SPACEPROOF. EMOTIONALLY UNAVAILABLE." },
  { id: "fuzzy-dice", name: "FUZZY DICE", price: 35, effect: "A PAIR OF FUZZY DICE THAT SWING WITH THE SHIP.", pitch: "HANG THEM UP. ROLL NOTHING. FEEL EVERYTHING." },
  { id: "space-cactus", name: "SPACE CACTUS", price: 45, effect: "A POTTED CACTUS WITH A GLOWING FLOWER.", pitch: "NEEDS NO WATER, NO LIGHT, NO LOVE. RELATABLE." },
  { id: "newtons-cradle", name: "NEWTON'S CRADLE", price: 60, effect: "FIVE CHROME BALLS THAT NEVER STOP CLACKING.", pitch: "CLICK. CLACK. CLICK. CLACK. YOU ARE WELCOME." },
  { id: "snow-globe", name: "SNOW GLOBE", price: 80, effect: "A TINY STATION IN A NEVER-ENDING BLIZZARD.", pitch: "A TINY STATION FOREVER IN A STORM. JUST LIKE HOME!" },
  { id: "lava-lamp", name: "LAVA LAMP", price: 120, effect: "A GLOWING LAMP OF SLOW, HYPNOTIC BLOBS.", pitch: "BLOBS GO UP. BLOBS GO DOWN. THAT IS THE MAGIC." },
  { id: "fish-tank", name: "FISH TANK", price: 400, effect: "A BUBBLING TANK WITH THREE VERY SMALL FISH.", pitch: "THREE FISH. ONE TANK. ZERO REFUNDS. NAMES OPTIONAL." },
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

export const itemById = (id) => [...SUPPLIES, ...TRINKETS].find((item) => item.id === id);

const dayOf = (now) => {
  const date = new Date(now);
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
};

export const dailyStock = (now) => {
  const random = seeded(dayOf(now));
  const draw = (items, count) =>
    items
      .map((item) => ({ item, order: random() }))
      .sort((first, second) => first.order - second.order)
      .slice(0, count)
      .map(({ item }) => item);
  return [...draw(SUPPLIES, STOCK_SUPPLIES), ...draw(TRINKETS, STOCK_TRINKETS)];
};

export const restockAt = (now) => {
  const date = new Date(now);
  date.setHours(24, 0, 0, 0);
  return date.getTime();
};

export const isTrinket = (id) => TRINKETS.some((item) => item.id === id);

export const deliveryById = (id) => DELIVERIES.find((delivery) => delivery.id === id);

export const deliveryCost = (item, delivery) => Math.ceil(item.price * delivery.rate);

export const feeLabel = (fee) => (fee ? `+${fee} ◆` : "FREE");

export const waitLabel = (milliseconds) =>
  milliseconds >= HOUR ? `${Math.round(milliseconds / HOUR)} HR` : `${Math.round(milliseconds / MINUTE)} MIN`;

export const countdown = (milliseconds) => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const two = (value) => String(value).padStart(2, "0");
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}H ${two(Math.floor((seconds % 3600) / 60))}M`;
  return `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
};

const rollMishap = (item) => {
  if (Math.random() >= MISHAP_CHANCE) return null;

  const trinket = isTrinket(item.id);
  const type = pick(trinket ? ["stowaway", "note", "customs", "sample", "late", "dented"] : ["wrong", "stowaway", "note", "customs", "sample", "late", "dented", "double"]);
  const cheaper = SUPPLIES.filter(({ id, price }) => id !== item.id && price <= item.price);

  if (type === "wrong" && cheaper.length) return { type, itemId: pick(cheaper).id };
  if (type === "wrong" || type === "sample") return { type: "sample", itemId: pick(SUPPLIES.filter(({ price }) => price <= SAMPLE_MAX_PRICE)).id };
  if (type === "note") {
    const hex = String(1 + Math.floor(Math.random() * LAST_HEX)).padStart(2, "0");
    return { type, hex, text: pick(COURIER_NOTES).replace("{hex}", hex) };
  }
  if (type === "stowaway") return { type, ...pick(STOWAWAYS) };
  if (type === "customs") return { type, fee: CUSTOMS_FEE };
  return { type };
};

export const createOrder = (item, delivery) => {
  const now = Date.now();
  const mishap = rollMishap(item);

  return {
    id: createId(),
    number: `AM-${10000 + Math.floor(Math.random() * 90000)}`,
    itemId: item.id,
    delivery: delivery.id,
    price: item.price,
    total: deliveryCost(item, delivery),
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

export const installedTrinkets = (orders) =>
  orders.filter((order) => order.collectedAt && !order.lost && isTrinket(order.itemId)).map(({ itemId }) => itemId);

export const pendingTrinkets = (orders) =>
  orders.filter((order) => !order.collectedAt && isTrinket(order.itemId)).map(({ itemId }) => itemId);

const sheetLine = (item, count = 1) => (isTrinket(item.id) ? `${item.name} INSTALLED IN YOUR CABIN.` : `${count} × ${item.name} DELIVERED.`);

export const openParcel = (order, paidCustoms) => {
  const item = itemById(order.itemId);
  const { mishap } = order;
  const files = [];

  if (mishap?.type === "customs" && !paidCustoms) {
    return { lost: true, text: `THE PIRATES KEEP YOUR ${item.name}. MARTY IS FURIOUS ON YOUR BEHALF. QUIETLY.`, files };
  }
  if (mishap?.type === "wrong") {
    const got = itemById(mishap.itemId);
    return { lost: false, text: `WRONG BOX! IT'S A ${got.name}, NOT A ${item.name}. NO RETURNS. ${sheetLine(got)}`, files };
  }

  const lines = [sheetLine(item, mishap?.type === "double" ? 2 : 1)];
  if (mishap?.type === "double") lines.push("TWO FOR ONE. DON'T TELL ACCOUNTS.");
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
    files.push({ kind: "contact", title: mishap.name, body: `${mishap.about}\nFOUND IN ASTRO-MART PARCEL ${order.number}.\n\n${KINDS.contact.template}` });
  }
  return { lost: false, text: lines.join(" "), files };
};
