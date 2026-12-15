import ARCHIVE from "../archive";
import { contentRows, fit, frame, pad } from "../layout";
import wrapText from "../wrapText";
import KEYS from "./keys";

export const archiveLines = (file, cols) => wrapText(file.text, cols);

const listBody = ({ grid, selected }) => {
  const { cols } = grid;
  const heading = cols < 48 ? "FILE" : `${pad("FILE", 16)}${pad("SIZE", 8)}STATE`;
  return [
    { text: fit("RECOVERED FROM THE PREVIOUS INSTALL. READ ONLY.", cols), tone: "dim" },
    { text: "" },
    { text: heading, tone: "dim" },
    ...ARCHIVE.map((file, index) => ({
      text: cols < 48 ? file.name : `${pad(file.name, 16)}${pad(file.size, 8)}${file.status}`,
      action: { type: "readArchive", index },
      inverted: index === selected,
      tone: file.status === "OK" ? undefined : "dim",
    })),
  ];
};

const archiveScreen = ({ grid, view, selected }) => {
  if (view.index === undefined) {
    return {
      ...frame({
        grid,
        title: "ARCHIVE",
        info: `${ARCHIVE.length} FILES`,
        body: listBody({ grid, selected }),
        keys: [KEYS.select, KEYS.open, KEYS.back],
      }),
      items: ARCHIVE.map((_, index) => ({ type: "readArchive", index })),
    };
  }

  const file = ARCHIVE[view.index];
  const lines = archiveLines(file, grid.cols);
  const space = contentRows(grid);
  const first = Math.max(0, Math.min(selected, lines.length - space));
  const end = Math.min(lines.length, first + space);

  return {
    ...frame({
      grid,
      title: `ARCHIVE ▸ ${file.name}`,
      info: end === lines.length ? "END" : `${Math.round((end / lines.length) * 100)}%`,
      body: lines.slice(first, end).map(({ text }) => ({ text })),
      keys: [KEYS.scroll, KEYS.back],
    }),
    items: [],
    scroll: { max: Math.max(0, lines.length - space) },
  };
};

export default archiveScreen;
