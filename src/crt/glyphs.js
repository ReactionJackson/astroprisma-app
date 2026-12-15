const LINES = {
  "─": [0, 1, 0, 1],
  "│": [1, 0, 1, 0],
  "┌": [0, 1, 1, 0],
  "┐": [0, 0, 1, 1],
  "└": [1, 1, 0, 0],
  "┘": [1, 0, 0, 1],
  "├": [1, 1, 1, 0],
  "┤": [1, 0, 1, 1],
  "┬": [0, 1, 1, 1],
  "┴": [1, 1, 0, 1],
  "┼": [1, 1, 1, 1],
  "═": [0, 2, 0, 2],
  "║": [2, 0, 2, 0],
  "╔": [0, 2, 2, 0],
  "╗": [0, 0, 2, 2],
  "╚": [2, 2, 0, 0],
  "╝": [2, 0, 0, 2],
  "╠": [2, 2, 2, 0],
  "╣": [2, 0, 2, 2],
  "╦": [0, 2, 2, 2],
  "╩": [2, 2, 0, 2],
  "╬": [2, 2, 2, 2],
  "╞": [1, 2, 1, 0],
  "╡": [1, 0, 1, 2],
};

const SHADES = { "░": 0.25, "▒": 0.5, "▓": 0.75 };

const drawLines = (context, [up, right, down, left], cell) => {
  const { x, y, width, height, stroke } = cell;
  const cx = x + width / 2 - stroke / 2;
  const cy = y + height / 2 - stroke / 2;
  const gap = stroke * 1.5;
  const rect = (fromX, fromY, toX, toY) =>
    context.fillRect(fromX, fromY, Math.max(stroke, toX - fromX), Math.max(stroke, toY - fromY));

  if (right === 1) rect(cx, cy, x + width, cy);
  if (left === 1) rect(x, cy, cx + stroke, cy);
  if (down === 1) rect(cx, cy, cx, y + height);
  if (up === 1) rect(cx, y, cx, cy + stroke);
  if (right === 2) {
    rect(up ? cx + gap : cx - gap, cy - gap, x + width, cy - gap);
    rect(down ? cx + gap : cx - gap, cy + gap, x + width, cy + gap);
  }
  if (left === 2) {
    rect(x, cy - gap, up ? cx - gap + stroke : cx + gap + stroke, cy - gap);
    rect(x, cy + gap, down ? cx - gap + stroke : cx + gap + stroke, cy + gap);
  }
  if (down === 2) {
    rect(cx - gap, left ? cy + gap : cy - gap, cx - gap, y + height);
    rect(cx + gap, right ? cy + gap : cy - gap, cx + gap, y + height);
  }
  if (up === 2) {
    rect(cx - gap, y, cx - gap, left ? cy - gap + stroke : cy + gap + stroke);
    rect(cx + gap, y, cx + gap, right ? cy - gap + stroke : cy + gap + stroke);
  }
};

const drawShade = (context, density, { x, y, width, height, stroke }) => {
  const size = stroke;
  for (let row = 0; row * size < height; row += 1) {
    for (let column = 0; column * size < width; column += 1) {
      const on =
        density === 0.5
          ? (row + column) % 2 === 0
          : density === 0.25
            ? row % 2 === 0 && (column + (row % 4 === 0 ? 0 : 2)) % 4 === 0
            : !(row % 2 === 0 && (column + (row % 4 === 0 ? 0 : 2)) % 4 === 0);
      if (on) context.fillRect(x + column * size, y + row * size, size, size);
    }
  }
};

const polygon = (context, points) => {
  context.beginPath();
  points.forEach(([px, py], index) => (index ? context.lineTo(px, py) : context.moveTo(px, py)));
  context.closePath();
  context.fill();
};

const arrow = (context, { x, y, width, height, stroke }, dx, dy) => {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const reach = dx ? width * 0.42 : height * 0.32;
  const head = width * 0.3;

  if (dx) context.fillRect(cx - reach, cy - stroke / 2, reach * 2, stroke);
  else context.fillRect(cx - stroke / 2, cy - reach, stroke, reach * 2);
  const tipX = cx + dx * reach;
  const tipY = cy + dy * reach;
  polygon(context, [
    [tipX + dx * stroke, tipY + dy * stroke],
    [tipX - dx * head - dy * head, tipY - dy * head - dx * head],
    [tipX - dx * head + dy * head, tipY - dy * head + dx * head],
  ]);
};

const CAT_ARC = 1.5;
const CAT_STEPS = 12;

const catMouth = (context, { x, y, width, height, stroke }, part, flip) => {
  context.save();
  context.strokeStyle = context.fillStyle;
  context.lineWidth = stroke * 1.15;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  for (let step = 0; step <= CAT_STEPS; step += 1) {
    const along = part + step / CAT_STEPS;
    const bulge = Math.sin(Math.PI * ((along % CAT_ARC) / CAT_ARC));
    const px = x + (step / CAT_STEPS) * width;
    const py = y + height * (flip ? 0.66 - bulge * 0.3 : 0.36 + bulge * 0.3);
    if (step) context.lineTo(px, py);
    else context.moveTo(px, py);
  }
  context.stroke();
  context.restore();
};

const SHAPES = {
  "◟": (context, cell) => catMouth(context, cell, 0, false),
  "◡": (context, cell) => catMouth(context, cell, 1, false),
  "◞": (context, cell) => catMouth(context, cell, 2, false),
  "◜": (context, cell) => catMouth(context, cell, 0, true),
  "◠": (context, cell) => catMouth(context, cell, 1, true),
  "◝": (context, cell) => catMouth(context, cell, 2, true),
  "█": (context, { x, y, width, height }) => context.fillRect(x, y, width, height),
  "▀": (context, { x, y, width, height }) => context.fillRect(x, y, width, height / 2),
  "▄": (context, { x, y, width, height }) => context.fillRect(x, y + height / 2, width, height / 2),
  "▌": (context, { x, y, width, height }) => context.fillRect(x, y, width / 2, height),
  "▐": (context, { x, y, width, height }) => context.fillRect(x + width / 2, y, width / 2, height),
  "■": (context, { x, y, width, height }) =>
    context.fillRect(x + width * 0.2, y + height / 2 - width * 0.3, width * 0.6, width * 0.6),
  "▲": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width / 2, y + height * 0.28],
      [x + width * 0.9, y + height * 0.72],
      [x + width * 0.1, y + height * 0.72],
    ]),
  "▼": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width * 0.1, y + height * 0.32],
      [x + width * 0.9, y + height * 0.32],
      [x + width / 2, y + height * 0.76],
    ]),
  "►": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width * 0.15, y + height * 0.25],
      [x + width * 0.9, y + height / 2],
      [x + width * 0.15, y + height * 0.75],
    ]),
  "◄": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width * 0.85, y + height * 0.25],
      [x + width * 0.1, y + height / 2],
      [x + width * 0.85, y + height * 0.75],
    ]),
  "▸": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width * 0.25, y + height * 0.35],
      [x + width * 0.8, y + height / 2],
      [x + width * 0.25, y + height * 0.65],
    ]),
  "▶": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width * 0.2, y + height * 0.3],
      [x + width * 0.85, y + height / 2],
      [x + width * 0.2, y + height * 0.7],
    ]),
  "◆": (context, { x, y, width, height }) =>
    polygon(context, [
      [x + width / 2, y + height * 0.3],
      [x + width * 0.9, y + height / 2],
      [x + width / 2, y + height * 0.7],
      [x + width * 0.1, y + height / 2],
    ]),
  "●": (context, { x, y, width, height }) => {
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, width * 0.34, 0, Math.PI * 2);
    context.fill();
  },
  "↑": (context, cell) => arrow(context, cell, 0, -1),
  "↓": (context, cell) => arrow(context, cell, 0, 1),
  "←": (context, cell) => arrow(context, cell, -1, 0),
  "→": (context, cell) => arrow(context, cell, 1, 0),
  "↵": (context, { x, y, width, height, stroke }) => {
    const bottom = y + height * 0.6;
    context.fillRect(x + width * 0.8, y + height * 0.25, stroke, bottom - y - height * 0.25 + stroke);
    context.fillRect(x + width * 0.3, bottom, width * 0.5 + stroke, stroke);
    polygon(context, [
      [x + width * 0.05, bottom + stroke / 2],
      [x + width * 0.38, bottom - height * 0.14],
      [x + width * 0.38, bottom + height * 0.14 + stroke],
    ]);
  },
};

export const isGlyph = (character) => character in LINES || character in SHADES || character in SHAPES;

export const drawGlyph = (context, character, cell) => {
  if (LINES[character]) drawLines(context, LINES[character], cell);
  else if (SHADES[character]) drawShade(context, SHADES[character], cell);
  else SHAPES[character](context, cell);
};
