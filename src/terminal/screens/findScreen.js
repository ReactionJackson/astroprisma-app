import KINDS, { numberLabel } from "../kinds";
import { contentRows, firstVisible, fit, frame, rule, scrolledFirst } from "../layout";
import KEYS from "./keys";

// Constants:
const LABEL_WIDTH = 9;

const search = (files, query) => {
  const results = [];

  files.forEach((file) => {
    const titleAt = file.title.toUpperCase().indexOf(query);
    const bodyAt = file.body.toUpperCase().indexOf(query);
    if (titleAt >= 0) results.push({ file, field: "title", at: titleAt, rank: 0 });
    else if (bodyAt >= 0) results.push({ file, field: "body", at: bodyAt, rank: 1 });
  });
  return results.sort((a, b) => a.rank - b.rank || b.file.date - a.file.date);
};

const resultRow = ({ file, field, at }, length, width) => {
  const label = (file.kind === "log" ? `C.${numberLabel(file.cycle, "cycle")}` : KINDS[file.kind].label).padEnd(LABEL_WIDTH);
  if (field === "title") {
    const text = fit(file.title, width - LABEL_WIDTH);
    return { text: `${label}${text}`, spans: [{ from: LABEL_WIDTH + at, to: LABEL_WIDTH + at + length, tone: "bright" }] };
  }

  const flat = file.body.replace(/\s/g, " ");
  const room = width - LABEL_WIDTH - 2;
  const start = Math.max(0, Math.min(at - Math.floor((room - length) / 3), flat.length - room));
  const snippet = `${start > 0 ? "…" : ""}${flat.slice(start, start + room)}${start + room < flat.length ? "…" : ""}`;
  const from = LABEL_WIDTH + at - start + (start > 0 ? 1 : 0);
  return {
    text: `${label}${snippet}`,
    tone: "dim",
    spans: [
      { from: 0, to: LABEL_WIDTH, tone: "normal" },
      { from, to: from + length, tone: "bright" },
    ],
  };
};

const findScreen = ({ grid, files, draft, selected, scroll }) => {
  const { cols } = grid;
  const query = draft.trim().toUpperCase();
  const results = query ? search(files, query) : [];
  const space = Math.max(1, contentRows(grid) - 3);
  const first = scrolledFirst(scroll, { auto: firstVisible(selected, results.length, space), target: selected, total: results.length, space });
  const prompt = `FIND  ${draft}`;
  const body = [{ text: prompt, tone: "bright" }, { text: rule(cols), tone: "dim" }];

  results.slice(first, first + space).forEach((result, offset) => {
    body.push({
      ...resultRow(result, query.length, cols),
      action: { type: "open", id: result.file.id, field: result.field, at: result.at },
      inverted: first + offset === selected,
    });
  });
  if (query && !results.length) body.push({ text: "NO MATCHES.", tone: "dim" });

  return {
    ...frame({
      grid,
      info: query ? `${results.length} MATCH${results.length === 1 ? "" : "ES"}` : "",
      body,
      keys: [KEYS.select, KEYS.open, KEYS.back],
      scrollbar: { top: 2, rows: space, first, total: results.length },
      cursor: { row: 0, col: Math.min(prompt.length, cols - 1) },
    }),
    items: results.map(({ file, field, at }) => ({ type: "open", id: file.id, field, at })),
  };
};

export default findScreen;
