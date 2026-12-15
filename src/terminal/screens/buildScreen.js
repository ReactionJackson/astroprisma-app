import { formatDate, formatTime } from "../calendar";
import { fit, keyBar, pad, spread } from "../layout";
import archiveScreen from "./archiveScreen";
import bootScreen from "./bootScreen";
import chartScreen from "./chartScreen";
import KINDS from "../kinds";
import docScreen from "./docScreen";
import findScreen from "./findScreen";
import homeScreen from "./homeScreen";
import listScreen from "./listScreen";
import loginScreen from "./loginScreen";
import recordScreen from "./recordScreen";
import shopScreen, { orderScreen } from "./shopScreen";
import systemScreen from "./systemScreen";

export { BOOT_MS } from "./bootScreen";
export { WELCOME_MS } from "./loginScreen";

// Constants:
const EMPTY = { lines: [], cursor: null, items: [] };
const SCREENS = {
  boot: bootScreen,
  login: loginScreen,
  home: homeScreen,
  list: listScreen,
  find: findScreen,
  chart: chartScreen,
  archive: archiveScreen,
  system: systemScreen,
  shop: shopScreen,
  order: orderScreen,
};
const POPUP_WIDTH = 36;

const popupKeys = ({ layout, confirm = "OK" }) => [
  { key: layout === "list" ? "↑↓" : "←→", label: "CHOOSE", action: { type: "none" } },
  { key: "↵", label: confirm, action: { type: "confirmPopup" } },
  { key: "ESC", label: "CANCEL", action: { type: "answer", value: false } },
];

const choices = (text, options, cols) => {
  const spans = [];
  let line = `${text} `;

  options.forEach(({ key, label, value }) => {
    const from = line.length + 1;
    line += ` ${key} ${label}`;
    spans.push({ from, to: from + key.length, tone: "inverse", action: { type: "answer", value } });
    spans.push({ from: from + key.length, to: line.length, action: { type: "answer", value } });
  });
  return { text: fit(line, cols), tone: "bright", spans };
};

const popupBox = ({ title, text, options, choice, layout, width: wanted = POPUP_WIDTH }, cols) => {
  const width = Math.min(cols, wanted);
  const inner = width - 4;
  const row = (content, spans = []) => ({
    text: `│ ${pad(content, inner)} │`,
    spans: [{ from: 0, to: width, tone: "dim" }, { from: 2, to: 2 + inner, tone: "normal" }, ...spans],
  });
  const buttons = options.map(({ label }) => `[ ${label} ]`).join("  ");
  let from = 2 + Math.max(0, inner - buttons.length);
  const buttonSpans = options.map(({ label, value }, index) => {
    const span = { from, to: from + label.length + 4, tone: index === choice ? "inverse" : "bright", action: { type: "answer", value } };
    from = span.to + 2;
    return span;
  });

  const choices =
    layout === "list"
      ? [
          ...options.map(({ label, detail = "", value }, index) =>
            row(spread(label, detail, inner), [{ from: 2, to: 2 + inner, tone: index === choice ? "inverse" : "bright", action: { type: "answer", value } }]),
          ),
          row(""),
        ]
      : [row(buttons.padStart(inner), buttonSpans)];

  return [
    { text: `┌─ ${title} ${"─".repeat(Math.max(0, width - title.length - 5))}┐`, spans: [{ from: 0, to: width, tone: "dim" }, { from: 3, to: 3 + title.length, tone: "bright" }] },
    row(""),
    ...[text].flat().map((line) => row(line)),
    row(""),
    ...choices,
    { text: `└${"─".repeat(width - 2)}┘`, spans: [{ from: 0, to: width, tone: "dim" }] },
  ];
};

const systemBar = ({ grid: { cols }, date, now }) => ({
  text: spread(` ${cols < 40 ? "PRISMA-TECH" : "PRISMA-TECH/OS 4.1"}`, `${date ? `${formatDate(date, true)}  ` : ""}${formatTime(now)} `, cols),
  bar: true,
});

const clip = (spans = [], left, right) =>
  spans.flatMap((span) => [
    ...(span.from < left ? [{ ...span, to: Math.min(span.to, left) }] : []),
    ...(span.to > right ? [{ ...span, from: Math.max(span.from, right) }] : []),
  ]);

const overlay = (lines, box, cols) => {
  const left = Math.max(0, Math.floor((cols - box[0].text.length) / 2));
  const top = Math.max(1, Math.floor((lines.length - box.length) / 2));

  return lines.map((line, index) => {
    const piece = box[index - top];
    if (!piece) return line;
    const right = left + piece.text.length;
    const shifted = piece.spans.map((span) => ({ ...span, from: span.from + left, to: span.to + left }));
    return {
      text: `${line.text.padEnd(left).slice(0, left)}${piece.text}${line.text.slice(right)}`,
      tone: line.tone,
      spans: [...clip(line.spans, left, right), ...shifted],
    };
  });
};

const footerFor = ({ dialog, flash, notice, now, grid }) => {
  if (dialog?.type === "input") {
    const text = `${dialog.label} ${dialog.value}`;
    return { line: { text: fit(text, grid.cols), tone: "bright" }, col: Math.min(text.length, grid.cols - 1) };
  }
  if (dialog?.type === "confirm") {
    const options = [
      { key: "Y", label: "YES", value: true },
      { key: "N", label: "NO", value: false },
    ];
    return { line: choices(dialog.text, options, grid.cols) };
  }
  if (dialog?.type === "choose") {
    return { line: choices(dialog.text, [...dialog.options, { key: "ESC", label: "", value: null }], grid.cols) };
  }
  if (dialog?.type === "popup") return { line: keyBar(popupKeys(dialog), grid.cols) };
  if (flash && flash.until > now) return { line: { text: fit(flash.text, grid.cols), tone: "bright" } };
  if (notice) return { line: { text: fit(notice, grid.cols), tone: "bright" } };
  return null;
};

const buildScreen = (state) => {
  const { powered, grid, view, file, dialog } = state;
  if (!powered || !grid) return EMPTY;

  const build = view.name === "doc" ? file && (KINDS[file.kind].facts ? recordScreen : docScreen) : SCREENS[view.name];
  if (!build) return EMPTY;

  const screen = build(state);
  if (!screen.lines[0]?.bar) return screen;

  const footer = footerFor(state);
  const lines = dialog?.type === "popup" ? overlay(screen.lines, popupBox(dialog, grid.cols), grid.cols) : [...screen.lines];
  lines[0] = systemBar(state);
  if (!footer) return { ...screen, lines };

  const row = lines.length - 1;
  lines[row] = footer.line;
  const cursor = footer.col !== undefined ? { row, col: footer.col } : dialog ? null : screen.cursor;
  return { ...screen, lines, cursor };
};

export default buildScreen;
