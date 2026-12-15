import FONT from "./font";
import { drawGlyph, isGlyph } from "./glyphs";

const BASELINE_OFFSET = 0.04;
const TONES = { dim: "#6c6c6c", normal: "#c4c4c4", bright: "#ffffff", link: "#ffffff", placeholder: "#555555" };
const LINK_GLOW = 0.45;
const LINK_UNDERLINE = "rgba(255, 255, 255, 0.55)";
const BAR = "#b8b8b8";
const SCROLL_TRACK = 0.06;
const SCROLL_THUMB = 0.22;
const SCROLL_GAP = 0.8;

const ARROW = [
  "2",
  "22",
  "212",
  "2112",
  "21112",
  "211112",
  "2111112",
  "21111112",
  "211111112",
  "2111111112",
  "21111122222",
  "2112112",
  "212 2112",
  "22  2112",
  "2    2112",
  "     2112",
  "      22",
];

const HAND = [
  "    22",
  "   2112",
  "   2112",
  "   2112",
  "   2112222",
  "   211211222",
  "   2112112112",
  "22 21121121122",
  "212211111112112",
  "2112111111111112",
  " 211111111111112",
  "  21111111111112",
  "  2111111111112",
  "   211111111112",
  "   21111111112",
  "    222222222",
];

export const lineColumn = (line, cols) => {
  if (line.align === "center") return Math.max(0, Math.floor((cols - line.text.length) / 2));
  if (line.align === "right") return Math.max(0, cols - line.text.length);
  return 0;
};

export const spanAt = (line, index) =>
  line?.spans?.findLast(({ from, to }) => index >= from && index < to);

const toneAt = (line, index) => spanAt(line, index)?.tone ?? line.tone ?? "normal";

const drawCharacter = (context, character, x, y, layout, inked) => {
  const { charWidth, lineHeight, fontSize } = layout;

  if (character === " ") return;
  if (isGlyph(character)) {
    drawGlyph(context, character, { x, y, width: charWidth, height: lineHeight, stroke: fontSize * 0.075 });
    return;
  }
  if (inked) context.strokeText(character, x, y + lineHeight * BASELINE_OFFSET);
  context.fillText(character, x, y + lineHeight * BASELINE_OFFSET);
};

const drawInked = (context, text, x, y, layout) => {
  context.fillStyle = "#000";
  context.strokeStyle = "#000";
  context.lineWidth = layout.fontSize * 0.06;
  [...text].forEach((character, index) =>
    drawCharacter(context, character, x + index * layout.charWidth, y, layout, true),
  );
};

const drawLink = (context, character, x, y, layout) => {
  const { charWidth, lineHeight, fontSize, scale } = layout;

  context.save();
  context.fillStyle = TONES.link;
  context.shadowColor = TONES.link;
  context.shadowBlur = fontSize * scale * LINK_GLOW;
  drawCharacter(context, character, x, y, layout, false);
  context.restore();
  context.fillStyle = LINK_UNDERLINE;
  context.fillRect(x, y + lineHeight * 0.9, charWidth + 0.5, Math.max(1, fontSize * 0.05));
};

export const drawPointer = (context, { lineHeight }, pointer) => {
  if (!pointer) return;

  const pixel = lineHeight / 15;
  const shape = pointer.hand ? HAND : ARROW;
  const left = pointer.hand ? pointer.x - pixel * 4.5 : pointer.x;
  ["2", "1"].forEach((ink) => {
    context.fillStyle = ink === "1" ? "#fff" : "#000";
    shape.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === ink) context.fillRect(left + x * pixel, pointer.y + y * pixel, pixel + 0.5, pixel + 0.5);
      });
    });
  });
};

export const countCharacters = (lines) => lines.reduce((total, line) => total + line.text.length + 1, 0);

const drawLine = (context, layout, line, row, visible) => {
  const { charWidth, lineHeight, padX, padY, cols, fontSize } = layout;
  const text = line.text.slice(0, visible);
  const x = padX + lineColumn(line, cols) * charWidth;
  const y = padY + row * lineHeight;

  if (line.bar) {
    context.fillStyle = BAR;
    context.fillRect(padX - charWidth * 0.5, y, (cols + 1) * charWidth, lineHeight);
    drawInked(context, text, x, y, layout);
    return;
  }
  if (line.inverted && text) {
    context.fillStyle = TONES.normal;
    context.fillRect(x - charWidth * 0.3, y, text.length * charWidth + charWidth * 0.6, lineHeight);
    drawInked(context, text, x, y, layout);
  } else {
    [...text].forEach((character, index) => {
      const tone = toneAt(line, index);
      const cellX = x + index * charWidth;

      if (tone === "inverse") {
        context.fillStyle = BAR;
        context.fillRect(cellX, y, charWidth + 0.5, lineHeight);
        drawInked(context, character, cellX, y, layout);
        return;
      }
      if (tone === "link") {
        drawLink(context, character, cellX, y, layout);
        return;
      }
      context.fillStyle = TONES[tone];
      drawCharacter(context, character, cellX, y, layout, false);
    });
  }

  if (line.placeholder && text.length === line.text.length) {
    context.fillStyle = TONES.placeholder;
    [...line.placeholder].forEach((character, index) =>
      drawCharacter(context, character, x + (text.length + index) * charWidth, y, layout, false),
    );
  }
  if (line.underline && text) {
    context.fillStyle = TONES[line.tone ?? "normal"];
    context.fillRect(x, y + lineHeight * 0.92, text.length * charWidth, Math.max(1, fontSize * 0.07));
  }
  if (line.highlight) {
    const [from, to] = line.highlight;
    const start = x + from * charWidth;
    context.fillStyle = TONES.normal;
    context.fillRect(start, y, (to - from) * charWidth, lineHeight);
    drawInked(context, text.slice(from, to), start, y, layout);
  }
};

const drawScrollbar = (context, { charWidth, lineHeight, padX, padY, fontSize }, { col, row, rows, first, total }) => {
  const x = padX + (col + SCROLL_GAP) * charWidth;
  const top = padY + row * lineHeight;
  const height = rows * lineHeight;
  const thin = Math.max(1, fontSize * SCROLL_TRACK);
  const thick = Math.max(2, fontSize * SCROLL_THUMB);
  const scrolls = total > rows;
  const size = scrolls ? Math.max(lineHeight * 0.75, (height * rows) / total) : height;
  const offset = scrolls ? ((height - size) * Math.min(first, total - rows)) / (total - rows) : 0;

  context.fillStyle = TONES.dim;
  context.fillRect(x - thin / 2, top, thin, height);
  context.fillStyle = TONES.normal;
  context.fillRect(x - thick / 2, top + offset, thick, size);
};

const drawText = (context, layout, { lines, cursor, scrollbar }, revealed, cursorOn) => {
  const { scale, width, height, fontSize, charWidth, lineHeight, padX, padY } = layout;
  let remaining = revealed;

  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.font = `${fontSize}px ${FONT}`;
  context.textBaseline = "top";

  lines.forEach((line, row) => {
    if (remaining <= 0) return;
    drawLine(context, layout, line, row, Math.floor(remaining));
    remaining -= line.text.length + 1;
  });
  if (scrollbar) drawScrollbar(context, layout, scrollbar);

  if (!cursor || !cursorOn || remaining <= 0) return;

  const line = lines[cursor.row];
  const x = padX + (cursor.col + (line ? lineColumn(line, layout.cols) : 0)) * charWidth;
  const y = padY + cursor.row * lineHeight;
  const character = line?.text[cursor.col] ?? line?.placeholder?.[cursor.col - line.text.length];

  context.fillStyle = TONES.bright;
  context.fillRect(x, y + lineHeight * 0.06, charWidth, lineHeight * 0.86);
  if (character) drawInked(context, character, x, y, layout);
};

export default drawText;
