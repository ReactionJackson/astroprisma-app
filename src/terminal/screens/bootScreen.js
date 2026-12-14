import { fit } from "../layout";

// Constants:
export const BOOT_MS = 5600;

const MEMORY_KB = 640;
const MEMORY_START = 700;
const MEMORY_MS = 1100;
const LOAD_START = 4000;
const LOAD_MS = 1300;
const LEADER = 17;

const POST = [
  { at: 400, label: "PROCESSOR", value: "LATTICE QX-4 / 40 MHZ" },
  { at: MEMORY_START, label: "MEMORY TEST", memory: true },
  { at: 2000, label: "PHOSPHOR ARRAY", value: "OK" },
  { at: 2250, label: "INPUT", value: "KEYBOARD, POINTER" },
  { at: 2500, label: "NAV BUS", value: "OK" },
  { at: 2750, label: "TRANSLATOR", value: "41 DIALECTS" },
  { at: 3050, label: "REAL TIME CLOCK", value: "FAULT: NO EPOCH", tone: "bright" },
  { at: 3500, label: "STORAGE A:", storage: true },
];

const leader = (label, value, cols) =>
  fit(`${label} ${".".repeat(Math.max(2, LEADER - label.length))} ${value}`, cols);

const memoryValue = (elapsed) => {
  const progress = Math.min(1, (elapsed - MEMORY_START) / MEMORY_MS);
  const kilobytes = Math.floor((progress * MEMORY_KB) / 16) * 16;
  return progress < 1 ? `${kilobytes}K` : `${MEMORY_KB}K OK`;
};

const bootScreen = ({ grid, elapsed, operators }) => {
  const { cols, rows } = grid;
  const wide = cols >= 48;
  const lines = [
    { text: wide ? "PRISMA SYSTEMS NT-64 NAVCOM   BIOS REV 4.1C" : "NT-64 NAVCOM BIOS 4.1C", tone: "bright" },
    { text: fit("(C) PRISMA SYSTEMS COMBINE", cols), tone: "dim" },
    { text: "" },
  ];

  POST.filter(({ at }) => elapsed >= at).forEach((step) => {
    const storage = `${operators.length} OPERATOR VOLUME${operators.length === 1 ? "" : "S"}`;
    const value = step.memory ? memoryValue(elapsed) : step.storage ? storage : step.value;
    lines.push({ text: leader(step.label, value, cols), tone: step.tone });
  });

  if (elapsed >= LOAD_START) {
    const width = Math.min(20, cols - 10);
    const filled = Math.round(Math.min(1, (elapsed - LOAD_START) / LOAD_MS) * width);
    lines.push({ text: "" }, { text: fit("LOADING NAVCOM/OS 4.1", cols) });
    lines.push({ text: `[${"█".repeat(filled)}${"░".repeat(width - filled)}]` });
  }

  const last = lines.length - 1;
  while (lines.length < rows - 1) lines.push({ text: "" });
  lines.push({ text: fit(elapsed < MEMORY_START + MEMORY_MS ? "ESC TO SKIP MEMORY TEST" : "", cols), tone: "dim" });

  return { lines, cursor: { row: last, col: lines[last].text.length + 1 }, items: [] };
};

export default bootScreen;
