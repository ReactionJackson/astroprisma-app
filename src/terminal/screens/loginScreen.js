import { formatDate, formatTime } from "../calendar";
import { numberLabel } from "../kinds";
import { barcode, boxed, contentRows, fit, frame, indentOf, scrolledFirst, shown, spread } from "../layout";
import { GREETING, QUESTIONS, SCAN_QUESTION, SCAN_STEP, intakeFields } from "../operatorFile";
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
const IMPORT_KEY = { key: "I", label: "IMPORT", action: { type: "importOperator" } };
const DONE_KEY = { key: "^↵", label: "DONE", action: { type: "intakeDone" } };
const CONFIRM_KEY = { key: "↵", label: "DONE", action: { type: "intakeDone" } };
const CHOICES = [
  { label: "[ YES ]", value: true },
  { label: "[ NO ]", value: false },
];
const CHOICE_GAP = 2;
const BLANK_CODE = "····-····";
const BLANK_LEFT = "········ · ······";
const BLANK_RIGHT = "········· · ······";
const CODE_GAP = 3;
const CARD_WIDTH = 54;
const PAGER_WIDTH = 9;
export const WELCOME_MS = { created: 3200, returning: 1700 };

const header = (cols, room) => {
  const brand = { text: cols < BRAND.length ? SHORT_BRAND : BRAND, align: "center", tone: "bright" };
  if (room < LOGO.length + 3) return [brand, { text: "" }].slice(0, Math.max(0, room));

  const indent = " ".repeat(indentOf(LOGO_WIDTH, cols));
  return [
    ...LOGO.map((row) => ({ text: `${indent}${row}`, tone: "bright" })),
    { text: "" },
    brand,
    { text: "" },
  ];
};

const idCode = (id) => `${id.slice(0, 4)}-${id.slice(4, 8)}`.toUpperCase();

const cardRows = ({ inner, name, volume, left, right, code, seed, tone, action }) => {
  const label = `VOL ${String(volume).padStart(2, "0")}`;
  const id = `ID ${code}`;
  const strip = seed ? barcode(seed, inner - id.length - CODE_GAP) : "·".repeat(inner - id.length - CODE_GAP);
  const details = left.length + right.length + 2 <= inner ? [spread(left, right, inner)] : [left, right];
  return [
    { text: spread(name, label, inner), tone: "bright", spans: [{ from: inner - label.length, to: inner, tone: "dim" }], action },
    ...details.map((text) => ({ text, tone, action })),
    { text: spread(strip, id, inner), tone: "dim", action },
  ];
};

const paging = ({ cols, count, selected }) => {
  const width = Math.min(cols, CARD_WIDTH);
  const size = Math.max(1, Math.floor((width - 2 - PAGER_WIDTH) / (String(count).length + 3)));
  return { width, size, page: Math.floor(selected / size), last: Math.floor(count / size) };
};

const selectBody = ({ grid, operators, selected }) => {
  const { width, size, page, last } = paging({ cols: grid.cols, count: operators.length, selected });
  const inner = width - 4;
  const operator = operators[selected];
  const first = page * size;
  const tabs = [...operators.map((_, index) => String(index + 1)), "+"].slice(first, first + size).map((label, offset) => ({
    label,
    active: first + offset === selected,
    action: { type: "select", at: first + offset },
  }));
  const trailing = [
    { label: "<", disabled: page === 0, action: { type: "select", at: first - size } },
    { label: ">", disabled: page === last, action: { type: "select", at: first + size } },
  ];
  const card = operator
    ? cardRows({
        inner,
        name: operator.name,
        volume: selected + 1,
        left: [operator.origin, operator.role].filter(Boolean).join(" · "),
        right: [operator.vessel, operator.system].filter(Boolean).join(" · "),
        code: idCode(operator.id),
        seed: parseInt(operator.id.slice(0, 8), 36),
        action: { type: "login", id: operator.id },
      })
    : cardRows({
        inner,
        name: "NEW OPERATOR",
        volume: operators.length + 1,
        left: operators.length ? BLANK_LEFT : "NO OPERATORS ON RECORD.",
        right: operators.length ? BLANK_RIGHT : "",
        code: BLANK_CODE,
        tone: "dim",
        action: { type: "newOperator" },
      });

  return boxed({ tabs, trailing, rows: card, width, cols: grid.cols });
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

const choiceLine = (autoScan) => {
  let from = 0;
  const spans = CHOICES.map(({ label, value }) => {
    const span = { from, to: from + label.length, tone: value === autoScan ? "inverse" : "dim", action: { type: "scanChoice", value, submit: true } };
    from += label.length + CHOICE_GAP;
    return span;
  });
  return { text: CHOICES.map(({ label }) => label).join(" ".repeat(CHOICE_GAP)), spans };
};

const scanShortcuts = (autoScan) => ({
  ArrowLeft: { type: "scanChoice", value: true },
  ArrowRight: { type: "scanChoice", value: false },
  ...Object.fromEntries(["y", "Y"].map((key) => [key, { type: "scanChoice", value: true, submit: true }])),
  ...Object.fromEntries(["n", "N"].map((key) => [key, { type: "scanChoice", value: false, submit: true }])),
  Enter: { type: "scanChoice", value: autoScan, submit: true },
});

const intakeScreen = ({ grid, view, now, selection, scroll }) => {
  const { cols } = grid;
  const caret = selection.backward ? selection.start : selection.end;
  const space = contentRows(grid);
  const scanning = view.step === SCAN_STEP;
  const autoScan = view.form.autoScan !== false;
  const exchanges = [
    ...QUESTIONS.slice(0, view.step).map(({ field, say }, index) => ({
      said: spoken(say(view.form), cols),
      answer: answerLines({ field, value: String(view.form[field] ?? ""), cols, editable: index === view.step - 1, focused: field === view.field, selection, caret }),
    })),
    ...(scanning ? [{ said: spoken(SCAN_QUESTION, cols), answer: { lines: [] } }] : []),
  ];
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
  lines.push(scanning ? choiceLine(autoScan) : doneLine(view.field === null));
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
      keys: scanning ? [TAB_KEY, CONFIRM_KEY, KEYS.back] : [DONE_KEY, KEYS.field, KEYS.back],
      cursor: cursor && selection.start === selection.end && shown(cursor.line, first, space) ? { row: cursor.line - first, col: cursor.col } : null,
      scrollbar: lines.length > space ? { top: 0, rows: space, first, total: lines.length } : null,
    }),
    items: [],
    order: [...intakeFields(view.step).map(({ field }) => field), null],
    shortcuts: scanning ? scanShortcuts(autoScan) : undefined,
    ...fields,
  };
};

const welcomeBody = ({ grid, view, operator, operators, elapsed, date, now, lastLog }) => {
  const created = operators.find(({ id }) => id === view.id);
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
        { at: 1300, text: `    ${formatDate(created.epoch)}  ${formatTime(now)}`, tone: "dim" },
        { at: 1900, text: "" },
        { at: 2100, text: `WELCOME ABOARD, ${created.name.split(" ")[0]}.`, tone: "bright" },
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
  const { size, page, last } = paging({ cols: grid.cols, count: operators.length, selected });

  return {
    ...frame({
      grid,
      heading: BLANK,
      body: [...header(grid.cols, rows - list.length), ...list],
      keys: [TAB_KEY, { key: "↵", label: picked ? "LOG IN" : "NEW", action: { type: "enter" } }, picked ? KEYS.erase : IMPORT_KEY],
    }),
    items,
    shortcuts: picked ? undefined : { i: IMPORT_KEY.action, I: IMPORT_KEY.action },
    moves: {
      ArrowLeft: selected > 0 ? selected - 1 : undefined,
      ArrowRight: picked ? selected + 1 : undefined,
      ArrowUp: undefined,
      ArrowDown: undefined,
      "+": operators.length,
      "<": page > 0 ? (page - 1) * size : undefined,
      ">": page < last ? (page + 1) * size : undefined,
      ...Object.fromEntries(items.slice(0, Math.min(operators.length, 9)).map((_, at) => [String(at + 1), at])),
    },
  };
};

export default loginScreen;
