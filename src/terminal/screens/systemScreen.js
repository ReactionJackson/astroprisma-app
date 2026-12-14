import { formatDate, formatTime } from "../calendar";
import { fit, frame } from "../layout";
import KEYS from "./keys";

// Constants:
const LEADER = 12;
const STORAGE_KB = 4096;
const OPTIONS = [
  { label: "SET SHIP TIME", action: { type: "ask", field: "time" } },
  { label: "RENAME OPERATOR", action: { type: "ask", field: "name" } },
  { label: "RENAME VESSEL", action: { type: "ask", field: "vessel" } },
  { label: "NAME STAR SYSTEM", action: { type: "ask", field: "system" } },
  { label: "ERASE THIS OPERATOR", action: { type: "eraseOperator" } },
];

const two = (value) => String(value).padStart(2, "0");

const clock = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000);
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
};

const systemScreen = ({ grid, operator, operators, ship, uptime, storage, selected }) => {
  const { cols } = grid;
  const narrow = cols < 48;
  const position = operators.findIndex(({ id }) => id === operator.id) + 1;
  const facts = [
    ["MACHINE", narrow ? "PRISMA NT-64" : "PRISMA NT-64 NAVCOM TERMINAL"],
    ["FIRMWARE", "NAVCOM/OS 4.1 REV C"],
    ["STORAGE", `${(storage / 1024).toFixed(1)}K OF ${STORAGE_KB}K`],
    ["CLOCK", "RTC FAULT, SHIP RECKONING"],
    ["SHIP TIME", `${formatDate(ship, narrow)} ${formatTime(ship)}`],
    ["UPTIME", clock(uptime)],
    ["OPERATOR", `${position} OF ${operators.length}`],
  ];
  const body = [
    ...facts.map(([label, value]) => ({
      text: fit(`${label} ${".".repeat(LEADER - label.length)} ${value}`, cols),
      spans: [{ from: 0, to: LEADER + 1, tone: "dim" }],
    })),
    { text: "" },
    ...OPTIONS.map(({ label, action }, index) => ({
      text: fit(`${index + 1}  ${label}`, cols),
      action,
      inverted: index === selected,
      tone: action.type === "eraseOperator" ? "dim" : undefined,
    })),
  ];

  return {
    ...frame({ grid, title: "SYSTEM", info: "NT-64", body, keys: [KEYS.select, KEYS.open, KEYS.back] }),
    items: OPTIONS.map(({ action }) => action),
    digits: OPTIONS.map((_, index) => String(index + 1)),
  };
};

export default systemScreen;
