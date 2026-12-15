import { formatDate, formatTime } from "../calendar";
import { DECOR_SLOTS, decorName } from "../decor";
import { acrossColumns, fit, frame, menuColumns, menuRow, rule } from "../layout";
import KEYS from "./keys";

// Constants:
const LEADER = 12;
const STORAGE_KB = 4096;
const GROUPS = [
  {
    title: "OPERATOR",
    options: [
      { label: "RENAME OPERATOR", action: { type: "ask", field: "name" } },
      { label: "RENAME VESSEL", action: { type: "ask", field: "vessel" } },
      { label: "NAME STAR SYSTEM", action: { type: "ask", field: "system" } },
      { label: "ERASE THIS OPERATOR", action: { type: "eraseOperator" }, tone: "dim" },
    ],
  },
  {
    title: "DECOR",
    options: Object.entries(DECOR_SLOTS).map(([slot, { label }]) => ({ label, action: { type: "decor", slot } })),
  },
];
const OPTIONS = GROUPS.flatMap(({ options }) => options);

const two = (value) => String(value).padStart(2, "0");

const leader = (label, value) => `${label} ${".".repeat(LEADER - label.length)} ${value}`;

const optionGroups = (operator) =>
  GROUPS.map(({ title, options }, group) => {
    const start = GROUPS.slice(0, group).reduce((total, earlier) => total + earlier.options.length, 0);
    return {
      title,
      items: options.map((option, offset) => ({
        ...option,
        index: start + offset,
        digit: String(start + offset + 1),
        count: option.action.type === "decor" ? decorName(operator, option.action.slot) : undefined,
      })),
    };
  });

const optionLines = (groups, selected, cols) => {
  const { columns, width } = menuColumns(cols);
  if (columns === 1) {
    return groups.flatMap(({ title, items }) => [
      { text: ` ${rule(width, title)}`, tone: "dim" },
      ...items.map((item) => menuRow([item], width, selected)),
    ]);
  }

  const depth = Math.max(...groups.map(({ items }) => items.length));
  return [
    { text: ` ${groups.map(({ title }) => rule(width, title)).join("  ")}`, tone: "dim" },
    ...Array.from({ length: depth }, (_, row) => menuRow(groups.map(({ items }) => items[row]), width, selected)),
  ];
};

const clock = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000);
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
};

const systemScreen = ({ grid, operator, operators, date, now, uptime, storage, selected }) => {
  const { cols } = grid;
  const narrow = cols < 48;
  const position = operators.findIndex(({ id }) => id === operator.id) + 1;
  const facts = [
    ["MACHINE", narrow ? "PRISMA-TECH NT-64" : "PRISMA-TECH NT-64 NAVCOM"],
    ["FIRMWARE", "PRISMA-TECH/OS 4.1 REV C"],
    ["STORAGE", `${(storage / 1024).toFixed(1)}K OF ${STORAGE_KB}K`],
    ["SHIP DATE", `${formatDate(date, narrow)} ${formatTime(now)}`],
    ["UPTIME", clock(uptime)],
    ["OPERATOR", `${position} OF ${operators.length}`],
  ];
  const body = [
    ...facts.map(([label, value]) => ({
      text: fit(leader(label, value), cols),
      spans: [{ from: 0, to: LEADER + 1, tone: "dim" }],
    })),
    { text: "" },
    ...optionLines(optionGroups(operator), selected, cols),
  ];

  return {
    ...frame({ grid, title: "SETTINGS", info: "NT-64", body, keys: [KEYS.select, KEYS.open, KEYS.back] }),
    items: OPTIONS.map(({ action }) => action),
    digits: OPTIONS.map((_, index) => String(index + 1)),
    across: menuColumns(cols).columns === 2 ? acrossColumns(GROUPS[0].options.length, OPTIONS.length) : undefined,
  };
};

export default systemScreen;
