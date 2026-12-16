import { formatDate, formatTime } from "../calendar";
import { numberLabel } from "../kinds";
import { boxed, contentRows, fit, frame, indentOf, scrolledFirst, shown, spread } from "../layout";
import { GREETING, QUESTIONS, intakeFields } from "../operatorFile";
import wrapText, { locateCaret } from "../wrapText";
import { highlightFor } from "./docScreen";
import KEYS from "./keys";
import { statsLines } from "./operatorScreen";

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
const REVEAL_MS = 450;
const BLANK = { text: "" };
const PROMPT = "> ";
const DONE = "[ DONE ]";
const SCROLL_MS = 60;
const TAB_KEY = { key: "←→", label: "SELECT", action: { type: "none" } };
const DONE_KEY = { key: "^↵", label: "DONE", action: { type: "intakeDone" } };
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
  const operator = operators[selected];
  const tabs = [...operators.map((_, index) => String(index + 1)), "+"].map((label, at) => ({
    label,
    active: at === selected,
    action: { type: "select", at },
  }));
  const row = operator
    ? { text: inner < 30 ? operator.name : spread(operator.name, operator.vessel || "NO VESSEL", inner), action: { type: "login", id: operator.id } }
    : { text: "+ NEW OPERATOR", action: { type: "newOperator" } };

  return [
    ...(operators.length ? [] : [{ text: fit("NO OPERATORS ON RECORD.", grid.cols), align: "center", tone: "dim" }]),
    ...boxed({ tabs, rows: [{ ...row, tone: "bright" }], width, cols: grid.cols }),
  ];
};

const spoken = (lines, cols) => lines.flatMap((line) => wrapText(line, cols)).map(({ text }) => ({ text, tone: "bright" }));

const answerLines = ({ field, value, cols, editable, focused, selection, caret }) => {
  const wrapped = wrapText(value, cols - PROMPT.length);
  const at = focused ? locateCaret(wrapped, caret) : null;

  return {
    lines: wrapped.map((line, index) => ({
      text: `${index ? " ".repeat(PROMPT.length) : PROMPT}${line.text}`,
      spans: index ? [] : [{ from: 0, to: PROMPT.length, tone: "dim" }],
      highlight: focused && selection.start !== selection.end ? highlightFor(line, selection)?.map((cell) => cell + PROMPT.length) : undefined,
      edit: editable ? { field, start: line.start, length: line.text.length, from: PROMPT.length } : undefined,
    })),
    cursor: at && { line: at.line, col: PROMPT.length + at.col },
  };
};

const doneLine = (focused) => ({
  text: DONE,
  tone: focused ? undefined : "dim",
  spans: focused ? [{ from: 0, to: DONE.length, tone: "inverse" }] : [],
  action: DONE_KEY.action,
});

const intakeScreen = ({ grid, view, now, selection, scroll }) => {
  const { cols } = grid;
  const caret = selection.backward ? selection.start : selection.end;
  const space = contentRows(grid);
  const exchanges = QUESTIONS.slice(0, view.step).map(({ field, say }, index) => ({
    said: spoken(say(view.form), cols),
    answer: answerLines({ field, value: String(view.form[field] ?? ""), cols, editable: index === view.step - 1, focused: field === view.field, selection, caret }),
  }));
  const starts = exchanges.reduce((list, { said, answer }) => [...list, list.at(-1) + said.length + answer.lines.length + 1], [0]);
  const anchor = starts.at(-2) ?? 0;
  const from = view.stepAt && view.step > 1 ? Math.max(starts.at(-3), anchor - space + 1) : anchor;
  const elapsed = now - view.stepAt;
  const scrolling = (anchor - from) * SCROLL_MS;
  const heard = Math.floor((elapsed - scrolling) / REVEAL_MS) + 1;
  const hear = (lines) => lines.map((line, index) => (index < heard ? line : BLANK));
  const lines = [];
  let cursor = null;
  let fields;

  const add = (block) => {
    if (block.cursor) cursor = { line: lines.length + block.cursor.line, col: block.cursor.col };
    lines.push(...block.lines);
  };

  if (view.step) {
    exchanges.forEach(({ said, answer }, index) => {
      lines.push(...(index === view.step - 1 ? hear(said) : said));
      add(answer);
      lines.push(BLANK);
    });
    fields = { neighbours: {}, wraps: { [view.field ?? ""]: { width: cols - PROMPT.length, indent: 0 } } };
  } else {
    lines.push(...hear(spoken(GREETING, cols)), BLANK);
    const stats = statsLines(view.form, { cols, focus: view.field, selection, caret });
    add(stats);
    lines.push(BLANK);
    fields = { neighbours: stats.neighbours, wraps: stats.wraps };
  }
  const doneAt = lines.length;
  lines.push(doneLine(view.field === null));
  while (lines.length < anchor + space) lines.push(BLANK);

  const target = cursor?.line ?? doneAt;
  const settled = Math.min(target, Math.max(anchor, doneAt - space + 1));
  const auto = elapsed < scrolling ? from + Math.floor(elapsed / SCROLL_MS) : settled;
  const first = scrolledFirst(scroll, { auto, target, total: lines.length, space });

  return {
    ...frame({
      grid,
      heading: BLANK,
      body: lines.slice(first, first + space),
      keys: [DONE_KEY, KEYS.field, KEYS.back],
      cursor: cursor && selection.start === selection.end && shown(cursor.line, first, space) ? { row: cursor.line - first, col: cursor.col } : null,
      scrollbar: lines.length > space ? { top: 0, rows: space, first, total: lines.length } : null,
    }),
    items: [],
    order: [...intakeFields(view.step).map(({ field }) => field), null],
    ...fields,
  };
};

const welcomeBody = ({ grid, view, operator, elapsed, date, now, lastLog }) => {
  const steps = view.returning
    ? [
        { at: 0, text: `WELCOME BACK, ${operator.name}.`, tone: "bright" },
        { at: 350, text: "" },
        { at: 450, text: `SHIP DATE   ${formatDate(date, true)} ${formatTime(now)}`, tone: "dim" },
        { at: 700, text: lastLog ? `LAST ENTRY  CYC ${numberLabel(lastLog.cycle, "cycle")}` : "LOG IS EMPTY", tone: "dim" },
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
  const { grid, view, operators } = state;
  const rows = contentRows(grid);

  if (view.mode === "welcome") {
    const body = welcomeBody(state);
    const top = Math.max(0, Math.floor((rows - 6) / 2));
    return {
      ...frame({ grid, body: [...Array(top).fill(BLANK), ...body] }),
      items: [],
    };
  }

  if (view.mode === "new") return intakeScreen(state);

  const { selected } = state;
  const list = selectBody(state);
  const items = [...operators.map(({ id }) => ({ type: "login", id })), { type: "newOperator" }];
  const picked = selected < operators.length;

  return {
    ...frame({
      grid,
      heading: BLANK,
      body: [...header(grid.cols, rows - list.length), ...list],
      keys: [TAB_KEY, { key: "↵", label: picked ? "LOG IN" : "NEW", action: { type: "enter" } }, ...(picked ? [KEYS.erase] : [])],
    }),
    items,
    moves: {
      ArrowLeft: selected > 0 ? selected - 1 : undefined,
      ArrowRight: picked ? selected + 1 : undefined,
      ArrowUp: undefined,
      ArrowDown: undefined,
      "+": operators.length,
      ...Object.fromEntries(items.slice(0, Math.min(operators.length, 9)).map((_, at) => [String(at + 1), at])),
    },
  };
};

export default loginScreen;
