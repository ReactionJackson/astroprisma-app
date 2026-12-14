import FONT from "./font";

const BASELINE_OFFSET = 0.04;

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

const drawCells = (context, text, x, y, charWidth, outlined = false) => {
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === " ") continue;
    const cellX = x + index * charWidth;
    if (outlined) context.strokeText(text[index], cellX, y);
    context.fillText(text[index], cellX, y);
  }
};

const inkText = (context, text, x, y, { fontSize, charWidth }) => {
  context.fillStyle = "#000";
  context.strokeStyle = "#000";
  context.lineWidth = fontSize * 0.06;
  drawCells(context, text, x, y, charWidth, true);
};

export const drawPointer = (context, { lineHeight }, pointer) => {
  if (!pointer) return;

  const pixel = lineHeight / 15;
  ["2", "1"].forEach((ink) => {
    context.fillStyle = ink === "1" ? "#fff" : "#000";
    ARROW.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === ink) {
          context.fillRect(pointer.x + x * pixel, pointer.y + y * pixel, pixel + 0.5, pixel + 0.5);
        }
      });
    });
  });
};

export const countCharacters = (lines) =>
  lines.reduce((total, line) => total + line.text.length + 1, 0);

const drawText = (context, layout, { lines, cursor }, revealed, cursorOn) => {
  const { scale, width, height, fontSize, charWidth, lineHeight, padX, padY, cols } = layout;
  let remaining = revealed;

  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.font = `${fontSize}px ${FONT}`;
  context.textBaseline = "top";

  lines.forEach((line, row) => {
    if (remaining <= 0) return;

    const text = line.text.slice(0, Math.floor(remaining));
    const column = line.align === "center" ? Math.max(0, Math.floor((cols - line.text.length) / 2)) : 0;
    const x = padX + column * charWidth;
    const y = padY + row * lineHeight;
    const textY = y + lineHeight * BASELINE_OFFSET;
    const textWidth = text.length * charWidth;
    remaining -= line.text.length + 1;

    context.fillStyle = "#fff";
    if (line.inverted && text) {
      context.fillRect(x - charWidth * 0.3, y, textWidth + charWidth * 0.6, lineHeight);
      inkText(context, text, x, textY, layout);
    } else {
      drawCells(context, text, x, textY, charWidth);
    }
    if (line.underline && text) {
      context.fillRect(x, y + lineHeight * 0.92, textWidth, Math.max(1, fontSize * 0.07));
    }
    if (line.highlight) {
      const [from, to] = line.highlight;
      const start = x + from * charWidth;
      context.fillStyle = "#fff";
      context.fillRect(start, y, (to - from) * charWidth, lineHeight);
      inkText(context, text.slice(from, to), start, textY, layout);
    }
  });

  if (!cursor || !cursorOn || remaining <= 0) return;

  const x = padX + cursor.col * charWidth;
  const y = padY + cursor.row * lineHeight;
  const character = lines[cursor.row]?.text[cursor.col];

  context.fillStyle = "#fff";
  context.fillRect(x, y + lineHeight * 0.06, charWidth, lineHeight * 0.86);
  if (character) inkText(context, character, x, y + lineHeight * BASELINE_OFFSET, layout);
};

export default drawText;
