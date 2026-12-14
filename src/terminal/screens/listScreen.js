import { formatDate } from "../calendar";
import KINDS, { countLabel } from "../kinds";
import { findReferences } from "../links";
import { firstVisible, fit, frame, pad } from "../layout";
import KEYS from "./keys";

const cycleLabel = (cycle) => String(cycle).padStart(3, "0");

const logRow = (file, cols) => {
  if (cols < 48) return `${cycleLabel(file.cycle)} ${file.title || "UNTITLED"}`;
  const hex = (file.hex || "--").padStart(2, "0");
  return `${cycleLabel(file.cycle)}  ${hex}   ${formatDate(file.date, true)}  ${file.title || "UNTITLED"}`;
};

const recordRow = (file, references, cols) => {
  const cycles = references.filter(({ kind }) => kind === "log").map(({ cycle }) => cycle);
  const last = cycles.length ? `C.${cycleLabel(Math.max(...cycles))}` : "--";
  const seen = references.length ? `${references.length}×` : "";
  if (cols < 48) return `${pad(file.title || "UNTITLED", cols - 6)}${last.padStart(6)}`;
  return `${pad(file.title || "UNTITLED", cols - 14)}${seen.padStart(6)}  ${last.padStart(6)}`;
};

const listScreen = ({ grid, view, files, linker, selected, draft }) => {
  const { cols, rows } = grid;
  const kind = KINDS[view.kind];
  const isLog = view.kind === "log";
  const listed = files.filter((file) => file.kind === view.kind);
  const heading = isLog
    ? cols < 48
      ? "CYC ENTRY"
      : `${"CYC  HEX  DATE".padEnd(23)}ENTRY`
    : cols < 48
      ? `${pad("NAME", cols - 6)}${"LAST".padStart(6)}`
      : `${pad("NAME", cols - 14)}${"SEEN".padStart(6)}  ${"LAST".padStart(6)}`;
  const space = Math.max(1, rows - 5);
  const first = firstVisible(Math.min(selected, listed.length - 1), listed.length, space);
  const onPrompt = selected === listed.length;
  const shown = draft.slice(-(cols - 3));
  const body = [{ text: fit(heading, cols), tone: "dim" }];

  listed.slice(first, first + space).forEach((file, offset) => {
    const index = first + offset;
    const references = isLog ? [] : findReferences(files, linker, file.id);
    body.push({
      text: fit(isLog ? logRow(file, cols) : recordRow(file, references, cols), cols),
      action: { type: "open", id: file.id },
      inverted: index === selected,
      tone: file.title ? undefined : "dim",
    });
  });
  if (!listed.length) body.push({ text: fit(isLog ? "THE LOG IS EMPTY." : "NOTHING ON FILE.", cols), tone: "dim" });
  body.push({ text: "" });
  const promptRow = body.length;
  body.push({ text: `> ${shown}`, placeholder: draft ? undefined : kind.prompt, action: { type: "prompt" } });

  return {
    ...frame({
      grid,
      title: kind.folder,
      info: countLabel(view.kind, listed.length),
      body,
      keys: [KEYS.select, KEYS.open, KEYS.erase, KEYS.find, KEYS.back],
      cursor: onPrompt ? { row: promptRow, col: shown.length + 2 } : null,
    }),
    items: [...listed.map(({ id }) => ({ type: "open", id })), { type: "prompt" }],
    files: listed,
  };
};

export default listScreen;
