import KINDS, { DATABASE_KINDS, numberLabel } from "../kinds";
import { fit, spread } from "../layout";
import { sortOrders } from "./shopScreen";

// Constants:
const HOME = { label: "HOME", view: { name: "home" } };
const PAGES = { chart: "STAR MAP", operator: "USER SETTINGS", decor: "DECORATIONS", shop: "ASTRO-MART", find: "FIND" };
const DIVIDER = " ▶ ";
const DATABASE = { label: "DATABASE", view: { name: "list", kind: DATABASE_KINDS[0] } };
const NAME_ROOM = 8;

const folderOf = (kind) => (DATABASE_KINDS.includes(kind) ? "DATABASE" : KINDS[kind].folder);

const trailFor = ({ view, file, files, orders, now }) => {
  if (PAGES[view.name]) return [HOME, { label: PAGES[view.name] }];
  if (view.name === "list") return [HOME, { label: folderOf(view.kind) }];
  if (view.name === "doc" && file) {
    const at = files.filter(({ kind }) => kind === file.kind).findIndex(({ id }) => id === file.id);
    const name = file.kind === "log" ? `CYC ${numberLabel(file.cycle, "cycle")}` : file.title || "UNTITLED";
    const folder = { label: KINDS[file.kind].folder, view: { name: "list", kind: file.kind }, at };
    return [HOME, ...(DATABASE_KINDS.includes(file.kind) ? [DATABASE] : []), folder, { label: name }];
  }
  if (view.name === "order") {
    const sorted = sortOrders(orders, now);
    const at = Math.max(0, sorted.findIndex(({ id }) => id === view.id));
    return [HOME, { label: PAGES.shop, view: { name: "shop", tab: "orders" }, at }, { label: sorted[at]?.number ?? "ORDER" }];
  }
  return null;
};

const leadWidth = (trail) => 1 + trail.slice(0, -1).reduce((total, { label }) => total + label.length + DIVIDER.length, 0);

const crumbLine = (state, info, cols) => {
  let trail = trailFor(state);
  if (!trail) return null;
  while (trail.length > 3 && leadWidth(trail) + Math.min(NAME_ROOM, trail.at(-1).label.length) + info.length + 2 > cols) {
    trail = [trail[0], ...trail.slice(2)];
  }

  const spans = [];
  let text = " ";
  trail.forEach(({ label, view, at }, index) => {
    if (index) {
      spans.push({ from: text.length, to: text.length + DIVIDER.length, tone: "dim" });
      text += DIVIDER;
    }
    const shown = index === trail.length - 1 ? fit(label, Math.max(1, cols - text.length - info.length - 2)) : label;
    spans.push({ from: text.length, to: text.length + shown.length, tone: view ? "normal" : "bright", action: view && { type: "jump", view, at } });
    text += shown;
  });

  return { text: spread(text, `${info} `, cols), tone: "bright", spans };
};

export default crumbLine;
