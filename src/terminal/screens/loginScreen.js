import { formatDate, formatTime } from "../calendar";
import { numberLabel } from "../kinds";
import { boxed, fit, frame, indentOf, spread } from "../layout";
import KEYS from "./keys";

// Constants:
const LOGO = [
  "            ▄▀▄",
  "  ─────────▄▀ ▀▄═════════",
  "          ▄▀   ▀▄────────",
  "         ▀▀▀▀▀▀▀▀▀·······",
];
const LOGO_WIDTH = 25;
const BRAND = "P R I S M A - T E C H   S Y S T E M S";
const SHORT_BRAND = "PRISMA-TECH SYSTEMS";
const FORM = [
  { label: "NAME", hint: "THE NAME YOU ANSWER TO OUT HERE." },
  { label: "VESSEL", hint: "WHAT YOU CALL YOUR SHIP. RETURN TO SKIP." },
  { label: "SYSTEM", hint: "THE STAR SYSTEM YOU ARE CHARTING. RETURN TO SKIP." },
];
export const WELCOME_MS = { created: 3200, returning: 1700 };

const header = (cols, room) => {
  const brand = { text: cols < BRAND.length ? SHORT_BRAND : BRAND, align: "center", tone: "bright" };
  if (room < LOGO.length + 4) return [brand, { text: "" }];

  const indent = " ".repeat(indentOf(LOGO_WIDTH, cols));
  return [
    ...LOGO.map((row) => ({ text: `${indent}${row}`, tone: "bright" })),
    { text: "" },
    brand,
    { text: "" },
  ];
};

const selectBody = ({ grid, operators, selected }) => {
  const width = Math.min(grid.cols, 54);
  const inner = width - 4;
  const rows = [
    ...operators.map((operator, index) => {
      const cycle = operator.cycles;
      const right = `${operator.vessel || "NO VESSEL"}${cycle ? `  C.${numberLabel(cycle)}` : ""}`;
      return {
        text: inner < 30 ? operator.name : spread(operator.name, right, inner),
        action: { type: "login", id: operator.id },
        selected: index === selected,
      };
    }),
    {
      text: "+ NEW OPERATOR",
      action: { type: "newOperator" },
      selected: selected === operators.length,
      tone: operators.length ? "dim" : undefined,
    },
  ];

  return [
    ...(operators.length ? [] : [{ text: fit("NO OPERATORS ON RECORD.", grid.cols), align: "center", tone: "dim" }]),
    ...boxed({ title: "SELECT OPERATOR", rows, width, cols: grid.cols }),
  ];
};

const formBody = ({ grid, view, draft }) => {
  const width = Math.min(grid.cols, 54);
  const labelWidth = 8;
  const rows = FORM.map(({ label }, step) => {
    const value = step === view.step ? draft : (view.form[label.toLowerCase()] ?? "");
    return { text: `${label.padEnd(labelWidth)}${value}`, tone: step > view.step ? "dim" : undefined };
  });
  const lines = boxed({ title: "NEW OPERATOR", rows, width, cols: grid.cols });
  const indent = indentOf(width, grid.cols) + 2;

  return {
    lines: [...lines, { text: "" }, { text: fit(FORM[view.step].hint, grid.cols), align: "center", tone: "dim" }],
    cursor: { row: 1 + view.step, col: indent + labelWidth + Math.min(draft.length, width - labelWidth - 5) },
  };
};

const welcomeBody = ({ grid, view, operator, elapsed, date, now, lastLog }) => {
  const steps = view.returning
    ? [
        { at: 0, text: `WELCOME BACK, ${operator.name}.`, tone: "bright" },
        { at: 350, text: "" },
        { at: 450, text: `SHIP DATE   ${formatDate(date, true)} ${formatTime(now)}`, tone: "dim" },
        { at: 700, text: lastLog ? `LAST ENTRY  CYC ${numberLabel(lastLog.cycle)}` : "LOG IS EMPTY", tone: "dim" },
      ]
    : [
        { at: 0, text: "CREATING OPERATOR VOLUME ...... OK" },
        { at: 500, text: "SEALING LOG TO OPERATOR ....... OK" },
        { at: 1000, text: "RECKONING SHIP DATE ........... OK" },
        { at: 1300, text: `    ${formatDate(date)}  ${formatTime(now)}`, tone: "dim" },
        { at: 1900, text: "" },
        { at: 2100, text: `WELCOME ABOARD, ${operator.name.split(" ")[0]}.`, tone: "bright" },
      ];
  const width = Math.max(...steps.map(({ text }) => text.length));
  const indent = " ".repeat(indentOf(width, grid.cols));

  return steps
    .filter(({ at }) => elapsed >= at)
    .map(({ text, tone }) => ({ text: fit(`${indent}${text}`, grid.cols), tone }));
};

const loginScreen = (state) => {
  const { grid, view, operators, operator } = state;
  const rows = grid.rows - 2;

  if (view.mode === "welcome") {
    const body = welcomeBody(state);
    const top = Math.max(0, Math.floor((rows - 6) / 2));
    return {
      ...frame({ grid, title: "NAVCOM/OS 4.1", info: operator.name, body: [...Array(top).fill({ text: "" }), ...body] }),
      items: [],
    };
  }

  if (view.mode === "new") {
    const form = formBody(state);
    const top = header(grid.cols, rows - form.lines.length);
    return {
      ...frame({
        grid,
        title: "NAVCOM/OS 4.1",
        info: "NEW OPERATOR",
        body: [...top, ...form.lines],
        keys: [{ key: "↵", label: "NEXT", action: { type: "enter" } }, KEYS.back],
        cursor: { row: top.length + form.cursor.row, col: form.cursor.col },
      }),
      items: [],
    };
  }

  const list = selectBody(state);
  const items = [...operators.map(({ id }) => ({ type: "login", id })), { type: "newOperator" }];

  return {
    ...frame({
      grid,
      title: "NAVCOM/OS 4.1",
      info: "OPERATOR LOGIN",
      body: [...header(grid.cols, rows - list.length), ...list],
      keys: [KEYS.select, { key: "↵", label: "LOG IN", action: { type: "enter" } }, KEYS.erase],
    }),
    items,
  };
};

export default loginScreen;
