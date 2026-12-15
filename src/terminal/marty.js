import { fit, pad } from "./layout";
import wrapText from "./wrapText";

const TYPE_MS = 28;
const ROTOR_MS = 110;
const BOB_MS = 900;
const BLINK_EVERY_MS = 4200;
const BLINK_MS = 260;
const ART_ROWS = 6;
const ART_WIDTH = 15;
const PANEL_WIDTH = 22;
const SIDE_MIN_COLS = 56;
const ROTORS = ["═══╤═══", " ──╤── "];
const BLINK = "─";
const TALK = "  ●  ";
const FACES = {
  happy: { eyes: ["■", "■"], mouth: " ◟◡◞ " },
  smug: { eyes: ["▄", "▄"], mouth: " ◟◡◞ " },
  wink: { eyes: ["■", "─"], mouth: " ◟◡◞ " },
  alarmed: { eyes: ["█", "█"], mouth: "  ●  " },
  sad: { eyes: ["▄", "▄"], mouth: " ◜◠◝ " },
  angry: { eyes: ["▼", "▼"], mouth: " ◜◠◝ " },
};
const LINES = {
  morning: { mood: "happy", lines: ["GOOD MORNING, VALUED CUSTOMER! NOTHING SAYS SUNRISE LIKE IMPULSE SPENDING.", "MORNING! I'VE BEEN AWAKE FOR 9,000 HOURS. I AM FINE. WHAT CAN I GET YOU?"] },
  afternoon: { mood: "happy", lines: ["AFTERNOON, CAPTAIN! THE PERFECT TIME TO SPEND SERUM YOU HAVEN'T EARNED YET.", "WELCOME BACK, VALUED CUSTOMER! YOUR WALLET LOOKS... BRAVE."] },
  evening: { mood: "wink", lines: ["EVENING, CAPTAIN! NOTHING SAYS 'RELAXING' LIKE A GRENADE CATALOGUE.", "WELCOME TO ASTRO-MART, WHERE THE STARS ARE FREE AND EVERYTHING ELSE ISN'T."] },
  night: { mood: "smug", lines: ["SHOPPING AT THIS HOUR? I DON'T JUDGE. I DO KEEP RECORDS, THOUGH.", "IT'S THE MIDDLE OF THE NIGHT, CAPTAIN. PERFECT TIME FOR A GRENADE."] },
  items: { mood: "happy", lines: ["SIX ITEMS. HAND-PICKED BY AN ALGORITHM THAT RESENTS YOU.", "FRESH STOCK EVERY DAY. YESTERDAY'S STOCK? DON'T ASK.", "BOOK PRICE PLUS A MODEST DELIVERY FEE FOR MY GENIUS."] },
  trinkets: { mood: "wink", lines: ["PURELY DECORATIVE. LIKE MY PERSONALITY.", "THINGS FOR YOUR CABIN. THEY DO NOTHING. BEAUTIFULLY.", "TWO A DAY. COLLECT THEM ALL. I DARE YOU."] },
  ordersEmpty: { mood: "sad", lines: ["NO PARCELS. NOT ONE. I'M NOT CRYING, IT'S COOLANT."] },
  ordersFlight: { mood: "happy", lines: ["YOUR PARCELS ARE IN SAFE HANDS. WELL. CLAWS.", "TRACKING YOUR PARCELS WITH LOVE AND MILD SURVEILLANCE."] },
  ordersArrived: { mood: "alarmed", lines: ["SOMETHING IS IN YOUR AIRLOCK! PROBABLY YOURS! GO ON!"] },
  cheap: { mood: "smug", lines: ["BIG SPENDER! I'LL TELL THE OTHER DRONES. THEY'LL BE THRILLED.", "A BOLD, AFFORDABLE CHOICE. YOUR ACCOUNTANT WEEPS WITH RELIEF."] },
  fair: { mood: "happy", lines: ["EXCELLENT CHOICE! I SAY THAT TO EVERYONE, BUT THIS TIME I MEAN IT.", "WRAPPING IT NOW. THE BOW IS COMPLIMENTARY. THE BOW IS IMAGINARY."] },
  pricey: { mood: "alarmed", lines: ["OH MY. OH MY MY MY. I'M GOING TO NEED A MOMENT.", "YOU MAGNIFICENT SPENDTHRIFT. I'M PRINTING THE RECEIPT IN GOLD."] },
  express: { mood: "wink", lines: ["EXPRESS! IMPATIENCE IS OUR MOST PROFITABLE PRODUCT."] },
  cargo: { mood: "smug", lines: ["FREE CARGO. I AM BASICALLY A CHARITY. TELL YOUR FRIENDS.", "CARGO CLASS. FREE, SLOW, AND ONLY SLIGHTLY DAMP."] },
  full: { mood: "sad", lines: ["OUR DRONES HAVE UNIONISED. THREE PARCELS IN FLIGHT AT A TIME."] },
  owned: { mood: "smug", lines: ["YOU ALREADY HAVE ONE. ONE IS THE CORRECT NUMBER."] },
  waiting: { mood: "smug", lines: ["STILL IN FLIGHT. STARING AT THE RECEIPT WON'T HELP. I'VE TRIED."] },
  delayed: { mood: "sad", lines: ["SLIGHT DELAY. THE DRONE STOPPED TO LOOK AT A COMET. WE'VE ALL BEEN THERE."] },
  customs: { mood: "angry", lines: ["PIRATES! IN MY DELIVERY LANE! THEY WANT A 'CUSTOMS FEE'. RUDE."] },
  collected: { mood: "happy", lines: ["SIGNED, SEALED, DELIVERED. MOSTLY SEALED.", "ANOTHER FLAWLESS DELIVERY! PLEASE RATE ME FIVE STARS. OR ELSE."] },
  installed: { mood: "wink", lines: ["INSTALLED! YOUR CABIN IS NOW 4% LESS DEPRESSING."] },
  delivered: {
    mood: "happy",
    lines: [
      "A PAST TRIUMPH. I KEEP EVERY RECEIPT. FOR SENTIMENTAL AND LEGAL REASONS.",
      "DELIVERED AND SIGNED FOR. NO TAKE-BACKS. I WROTE THE SMALL PRINT MYSELF.",
      "AH, A CLASSIC. FANCY ANOTHER? YOU FANCY ANOTHER. I CAN TELL.",
      "STILL ENJOYING IT? DON'T ANSWER. I CAN'T HEAR YOU. I CAN ONLY BILL YOU.",
    ],
  },
  wrong: { mood: "sad", lines: ["AH. THAT IS NOT WHAT YOU ORDERED. LET'S BOTH PRETEND IT IS."] },
  sample: { mood: "wink", lines: ["A FREE SAMPLE! DON'T TELL ACCOUNTS. ACCOUNTS IS ALSO ME."] },
  double: { mood: "alarmed", lines: ["TWO?! THE PACKING DRONE IS GETTING A STERN TALKING TO."] },
  dented: { mood: "sad", lines: ["THE BOX IS DENTED. I'VE REFUNDED YOU A BIT. AND MY DIGNITY."] },
  late: { mood: "sad", lines: ["SORRY IT'S LATE. I'VE HAD WORDS WITH THE COMET."] },
  note: { mood: "alarmed", lines: ["THE COURIER WROTE ON YOUR BOX. THAT'S VANDALISM. ALSO, ADVICE."] },
  stowaway: { mood: "alarmed", lines: ["SOMETHING CLIMBED OUT OF THE BOX. IT'S YOURS NOW. NO RETURNS."] },
  paid: { mood: "happy", lines: ["A SMALL PRICE FOR FREEDOM. AND FOR YOUR PARCEL."] },
  lost: { mood: "sad", lines: ["BRAVE. POOR, BUT BRAVE. THE PIRATES SEND THEIR REGARDS."] },
};
const HOURS = [
  [5, "night"],
  [12, "morning"],
  [18, "afternoon"],
  [23, "evening"],
  [24, "night"],
];


const pick = (items) => items[Math.floor(Math.random() * items.length)];

export const martyLine = (category) => {
  const { mood, lines } = LINES[category];
  return { text: pick(lines), mood };
};

export const greeting = (now) => martyLine(HOURS.find(([hour]) => new Date(now).getHours() < hour)[1]);

export const purchaseLine = (order) => {
  if (order.total >= 150) return martyLine("pricey");
  if (order.delivery === "express") return martyLine("express");
  if (order.delivery === "cargo") return martyLine("cargo");
  return martyLine(order.total <= 30 ? "cheap" : "fair");
};

export const collectLine = (order, { lost }, trinket) => {
  if (lost) return martyLine("lost");
  const type = order.mishap?.type;
  if (type === "customs") return martyLine("paid");
  if (type && LINES[type]) return martyLine(type);
  return martyLine(trinket ? "installed" : "collected");
};

const artRows = ({ mood, talking, blinking, frame }) => {
  const face = FACES[mood] ?? FACES.happy;
  const [left, right] = blinking ? [BLINK, BLINK] : face.eyes;
  const rotor = ROTORS[frame % 2];
  const faceSpans = [{ from: 0, to: 1, tone: "dim" }, { from: 14, to: 15, tone: "dim" }, { from: 1, to: 14, tone: "bright" }];

  return [
    { text: `${rotor} ${rotor}`, spans: [{ from: 0, to: 15, tone: "normal" }] },
    { text: "┌──┴───────┴──┐", spans: [{ from: 0, to: 15, tone: "dim" }] },
    { text: `│   ${left}     ${right}   │`, spans: faceSpans },
    { text: `│    ${talking ? TALK : face.mouth}    │`, spans: faceSpans },
    { text: "└──────┬──────┘", spans: [{ from: 0, to: 15, tone: "dim" }] },
    { text: "     ▐▀█▀▌     ", spans: [{ from: 0, to: 15, tone: "normal" }] },
  ];
};

const typed = (lines, shown) => {
  let left = shown;
  return lines.map((text) => {
    const part = text.slice(0, Math.max(0, left));
    left -= text.length;
    return part;
  });
};

const speaking = (remark, now) => {
  const text = remark?.text ?? "";
  const shown = Math.floor((now - (remark?.at ?? 0)) / TYPE_MS);
  return { text, shown, talking: shown < text.length, mood: remark?.mood ?? "happy" };
};

export const martyStrip = ({ cols, remark, now }) => {
  const { text, shown } = speaking(remark, now);
  const lines = wrapText(text, cols - 8).slice(0, 2).map((line) => line.text);
  const [first = "", second = ""] = typed(lines, shown);
  return [
    { text: fit(`MARTY ▸ ${first}`, cols), spans: [{ from: 0, to: 7, tone: "dim" }, { from: 8, to: cols, tone: "bright" }] },
    { text: `        ${second}`, tone: "bright" },
  ];
};

const martyPanel = ({ rows, remark, now }) => {
  const { text, shown, talking, mood } = speaking(remark, now);
  const inset = Math.floor((PANEL_WIDTH - ART_WIDTH) / 2);
  const bob = Math.floor(now / BOB_MS) % 2;
  const art = artRows({
    mood,
    talking: talking && Math.floor(now / ROTOR_MS) % 2 === 0,
    blinking: !talking && now % BLINK_EVERY_MS < BLINK_MS,
    frame: Math.floor(now / ROTOR_MS),
  });
  const textRows = Math.max(1, rows - ART_ROWS - 3);
  const lines = typed(wrapText(text, PANEL_WIDTH - 4).slice(0, textRows).map((line) => line.text), shown);
  const border = "─".repeat(PANEL_WIDTH - 2);
  const pointer = inset + Math.floor(ART_WIDTH / 2);

  return [
    ...Array.from({ length: ART_ROWS + 1 }, (_, row) => {
      const piece = art[row - bob];
      if (!piece) return { text: "" };
      return { text: `${" ".repeat(inset)}${piece.text}`, spans: piece.spans.map((span) => ({ ...span, from: span.from + inset, to: span.to + inset })) };
    }),
    { text: `┌${border.slice(0, pointer - 1)}▲${border.slice(pointer)}┐`, tone: "dim" },
    ...Array.from({ length: textRows }, (_, row) => ({
      text: `│ ${pad(lines[row] ?? "", PANEL_WIDTH - 4)} │`,
      spans: [{ from: 0, to: PANEL_WIDTH, tone: "dim" }, { from: 2, to: PANEL_WIDTH - 2, tone: "bright" }],
    })),
    { text: `└${border}┘`, tone: "dim" },
  ].slice(0, rows);
};

const asSpans = (line, width) => {
  const tone = line.inverted ? "inverse" : line.tone;
  const own = (line.spans ?? [])
    .filter(({ from }) => from < width)
    .map((span) => ({ ...span, to: Math.min(span.to, width), action: span.action ?? line.action, tone: line.inverted ? "inverse" : span.tone }));
  return [{ from: 0, to: width, tone: tone ?? "normal", action: line.action }, ...own];
};

export const withMarty = ({ lines, cols, rows, remark, now }) => {
  const width = cols - PANEL_WIDTH - 1;
  const panel = martyPanel({ rows, remark, now });

  return Array.from({ length: rows }, (_, row) => {
    const left = lines[row] ?? { text: "" };
    const right = panel[row] ?? { text: "" };
    const shift = (spans = []) => spans.map((span) => ({ ...span, from: span.from + width + 1, to: span.to + width + 1 }));
    return {
      text: `${pad(left.text, width)} ${right.text}`,
      spans: [...asSpans(left, width), ...(right.tone ? [{ from: width + 1, to: cols, tone: right.tone }] : []), ...shift(right.spans)],
    };
  });
};

export const sideWidth = (cols) => (cols >= SIDE_MIN_COLS ? cols - PANEL_WIDTH - 1 : cols);
