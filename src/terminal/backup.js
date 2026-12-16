import { unzipFile, zipFiles } from "../utils/zip";
import { formatDate } from "./calendar";
import KINDS, { HEX_TAG, factLabel, numberLabel } from "./kinds";

const APP = "prisma-tech-navcom";
const FORMAT = 1;
const DATA_FILE = "data.json";
const RULE = "=".repeat(48);
const LEADER = 13;

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const leader = (label, value) => `${label} ${".".repeat(Math.max(1, LEADER - label.length))} ${value ?? ""}`;

const hexLabel = (hex) => `${HEX_TAG}${numberLabel(hex)}`;

const entryLines = (file) => {
  const { kind, title, date } = file;
  const { facts } = KINDS[kind];

  if (kind === "log") return [`CYC ${numberLabel(file.cycle, "cycle")} · ${hexLabel(file.hex)} · ${formatDate(date)}`, title || "UNTITLED"];
  if (!facts) return [title || "UNTITLED", formatDate(date)];
  return [...facts.map(([left]) => left), ...facts.map(([, right]) => right), "date"].map((fact) => {
    if (fact === "date") return leader("FILED", formatDate(date));
    return leader(factLabel(kind, fact), fact === "hex" ? hexLabel(file.hex) : file[fact]);
  });
};

const kindText = (kind, files, operator, date) => {
  const { folder, plural } = KINDS[kind];
  const entries = files.filter((file) => file.kind === kind);
  const top = [folder, leader("OPERATOR", operator.name), leader("SHIP DATE", formatDate(date)), leader(plural, entries.length)];
  const blocks = entries.map((file) => [RULE, "", ...entryLines(file), ...(file.body ? ["", file.body] : []), ""]);

  return [...top, "", ...(blocks.length ? blocks.flat() : [`NO ${plural} ON FILE`]), ""].join("\n");
};

export const exportData = ({ operator, files, orders, date }) => {
  const base = `${slug(operator.name) || "operator"}-${new Date().toISOString().slice(0, 10)}`;
  const data = { app: APP, format: FORMAT, exportedAt: new Date().toISOString(), operator, files, orders };
  const url = URL.createObjectURL(
    zipFiles([
      { name: `${base}/${DATA_FILE}`, text: JSON.stringify(data, null, 2) },
      ...Object.keys(KINDS).map((kind) => ({ name: `${base}/${slug(KINDS[kind].folder)}.txt`, text: kindText(kind, files, operator, date) })),
    ]),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${base}.zip`;
  link.click();
  URL.revokeObjectURL(url);
};

export const pickFile = () =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".zip,.json";
    input.addEventListener("change", () => resolve(input.files[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });

export const readBackup = async (file) => {
  try {
    const buffer = await file.arrayBuffer();
    const zipped = new Uint8Array(buffer, 0, 2).every((byte, index) => byte === "PK".charCodeAt(index));
    const text = zipped ? unzipFile(buffer, (name) => name.split("/").pop() === DATA_FILE) : new TextDecoder().decode(buffer);
    const data = JSON.parse(text);
    const valid = data?.app === APP && data.format <= FORMAT && data.operator && Array.isArray(data.files) && Array.isArray(data.orders);
    return valid ? data : null;
  } catch {
    return null;
  }
};
