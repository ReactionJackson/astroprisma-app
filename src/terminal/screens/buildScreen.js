import { fit } from "../layout";
import archiveScreen from "./archiveScreen";
import bootScreen from "./bootScreen";
import chartScreen from "./chartScreen";
import docScreen from "./docScreen";
import findScreen from "./findScreen";
import homeScreen from "./homeScreen";
import listScreen from "./listScreen";
import loginScreen from "./loginScreen";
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
};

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

const footerFor = ({ dialog, flash, now, grid }) => {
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
  if (flash && flash.until > now) return { line: { text: fit(flash.text, grid.cols), tone: "bright" } };
  return null;
};

const buildScreen = (state) => {
  const { powered, grid, view, file } = state;
  if (!powered || !grid) return EMPTY;

  const build = view.name === "doc" ? file && docScreen : SCREENS[view.name];
  if (!build) return EMPTY;

  const screen = build(state);
  const footer = view.name === "boot" ? null : footerFor(state);
  if (!footer) return screen;

  const lines = [...screen.lines];
  const row = lines.length - 1;
  lines[row] = footer.line;
  const cursor = footer.col !== undefined ? { row, col: footer.col } : state.dialog ? null : screen.cursor;
  return { ...screen, lines, cursor };
};

export default buildScreen;
