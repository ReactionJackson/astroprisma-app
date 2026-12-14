import * as THREE from "three";

const PALETTES = {
  amber: ["#ffb040", "#ff6a1a"],
  cyan: ["#55e6ff", "#2d7dff"],
  pink: ["#ff4fae", "#ffa3d6"],
  lime: ["#b9ff5c", "#3dffb0"],
  red: ["#ff5038", "#ffb040"],
};

const STENCILS = [
  "DECK 04",
  "O2 LINE",
  "NO STEP",
  "COOLANT",
  "AUX 7",
  "CAUTION",
  "HV 480V",
  "FRAME 22",
  "SECTOR B",
  "VALVE 3A",
  "LIFE SUPPORT",
  "SERVICE PORT",
  "MAINT ONLY",
  "PRESS 2.1 BAR",
];

const READOUT_WORDS = ["NAV", "O2", "CO2", "PWR", "AUX", "HULL", "TEMP", "RAD", "FUEL", "COMMS", "GRAV", "SYNC"];
const READOUT_STATES = ["OK", "NOMINAL", "STBY", "ACTIVE", "LOW", "HOLD", "--"];
const PAINTS = ["rgba(165, 112, 48, 0.55)", "rgba(58, 96, 96, 0.55)", "rgba(122, 48, 40, 0.55)", "rgba(92, 98, 70, 0.55)"];

const SEED = 0x5eed;
let state = SEED;

export const reseed = () => {
  state = SEED;
};

export const chance = () => {
  state = (state + 0x6d2b79f5) | 0;
  let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
};

export const random = (min, max) => min + chance() * (max - min);
export const pick = (items) => items[Math.floor(chance() * items.length)];

const grey = (value) => {
  const level = Math.round(value * 255);
  return `rgb(${level}, ${level}, ${level})`;
};

const createCanvas = (width, height = width) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext("2d") };
};

const toTexture = (canvas, { repeat = false, data = false } = {}) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
};

const circle = (context, x, y, radius, style) => {
  context.fillStyle = style;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
};

const line = (context, fromX, fromY, toX, toY, style, width) => {
  context.strokeStyle = style;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(fromX, fromY);
  context.lineTo(toX, toY);
  context.stroke();
};

const createSurface = (size, base, roughness) => {
  const layers = { colour: createCanvas(size), height: createCanvas(size), rough: createCanvas(size) };
  const fills = { colour: base, height: grey(0.5), rough: grey(roughness) };

  Object.entries(layers).forEach(([name, { context }]) => {
    context.fillStyle = fills[name];
    context.fillRect(0, 0, size, size);
  });

  return {
    size,
    colour: layers.colour.context,
    height: layers.height.context,
    rough: layers.rough.context,
    toMaps: () => ({
      map: toTexture(layers.colour.canvas, { repeat: true }),
      bumpMap: toTexture(layers.height.canvas, { repeat: true, data: true }),
      roughnessMap: toTexture(layers.rough.canvas, { repeat: true, data: true }),
    }),
  };
};

const speckle = (surface, count) => {
  for (let index = 0; index < count; index += 1) {
    const x = chance() * surface.size;
    const y = chance() * surface.size;
    const width = random(1, 6);
    const height = random(1, 6);
    surface.colour.fillStyle = chance() < 0.5 ? "rgba(0, 0, 0, 0.07)" : "rgba(255, 255, 255, 0.035)";
    surface.colour.fillRect(x, y, width, height);
    surface.rough.fillStyle = chance() < 0.5 ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.12)";
    surface.rough.fillRect(x, y, width, height);
  }
};

const grime = (surface, count) => {
  for (let index = 0; index < count; index += 1) {
    const x = chance() * surface.size;
    const y = chance() * surface.size;
    const radius = random(30, 220);
    const strength = random(0.1, 0.35);
    const dark = surface.colour.createRadialGradient(x, y, 0, x, y, radius);
    const rough = surface.rough.createRadialGradient(x, y, 0, x, y, radius);
    dark.addColorStop(0, `rgba(12, 9, 6, ${strength})`);
    dark.addColorStop(1, "rgba(12, 9, 6, 0)");
    rough.addColorStop(0, `rgba(255, 255, 255, ${strength * 0.8})`);
    rough.addColorStop(1, "rgba(255, 255, 255, 0)");
    surface.colour.fillStyle = dark;
    surface.colour.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    surface.rough.fillStyle = rough;
    surface.rough.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
};

const drips = (surface, count) => {
  for (let index = 0; index < count; index += 1) {
    const x = chance() * surface.size;
    const y = chance() * surface.size;
    const length = random(30, 260);
    const width = random(1.5, 8);
    const drip = surface.colour.createLinearGradient(x, y, x, y + length);
    drip.addColorStop(0, `rgba(18, 12, 6, ${random(0.15, 0.35)})`);
    drip.addColorStop(1, "rgba(18, 12, 6, 0)");
    surface.colour.fillStyle = drip;
    surface.colour.fillRect(x, y, width, length);
    surface.rough.fillStyle = "rgba(255, 255, 255, 0.15)";
    surface.rough.fillRect(x, y, width, length * 0.6);
  }
};

const scratches = (surface, count) => {
  for (let index = 0; index < count; index += 1) {
    const x = chance() * surface.size;
    const y = chance() * surface.size;
    const toX = x + random(-60, 60);
    const toY = y + random(-16, 16);
    line(surface.colour, x, y, toX, toY, `rgba(220, 220, 215, ${random(0.04, 0.14)})`, random(0.6, 1.6));
    line(surface.rough, x, y, toX, toY, "rgba(0, 0, 0, 0.35)", 1.5);
    line(surface.height, x, y, toX, toY, "rgba(0, 0, 0, 0.25)", 1);
  }
};

const drawScrew = (surface, x, y, radius) => {
  const metal = surface.colour.createRadialGradient(x - radius * 0.35, y - radius * 0.35, 0, x, y, radius);
  const angle = chance() * Math.PI;
  const dx = Math.cos(angle) * radius * 0.7;
  const dy = Math.sin(angle) * radius * 0.7;

  metal.addColorStop(0, "#a3a6ab");
  metal.addColorStop(1, "#2d2f33");
  circle(surface.colour, x + 0.6, y + 0.8, radius + 1.6, "rgba(0, 0, 0, 0.55)");
  circle(surface.colour, x, y, radius, metal);
  circle(surface.height, x, y, radius, grey(0.78));
  circle(surface.rough, x, y, radius, grey(0.32));
  line(surface.colour, x - dx, y - dy, x + dx, y + dy, "rgba(0, 0, 0, 0.8)", Math.max(1.4, radius * 0.32));
  line(surface.height, x - dx, y - dy, x + dx, y + dy, grey(0.3), Math.max(1.4, radius * 0.32));
};

const drawSeam = (surface, x, y, width, height) => {
  surface.colour.strokeStyle = "rgba(0, 0, 0, 0.85)";
  surface.colour.lineWidth = 4;
  surface.colour.strokeRect(x + 2, y + 2, width - 4, height - 4);
  surface.height.strokeStyle = grey(0.12);
  surface.height.lineWidth = 5;
  surface.height.strokeRect(x + 2, y + 2, width - 4, height - 4);
  surface.rough.strokeStyle = grey(0.9);
  surface.rough.lineWidth = 4;
  surface.rough.strokeRect(x + 2, y + 2, width - 4, height - 4);
  line(surface.colour, x + 6, y + 6, x + width - 6, y + 6, "rgba(255, 255, 255, 0.13)", 1.5);
  line(surface.colour, x + 6, y + 6, x + 6, y + height - 6, "rgba(255, 255, 255, 0.1)", 1.5);
  line(surface.colour, x + 6, y + height - 6, x + width - 6, y + height - 6, "rgba(0, 0, 0, 0.3)", 1.5);
};

const drawStencil = (surface, text, x, y, size) => {
  surface.colour.font = `bold ${size}px "Courier New", monospace`;
  surface.colour.textBaseline = "top";
  surface.colour.fillStyle = chance() < 0.7 ? "rgba(225, 215, 180, 0.62)" : "rgba(232, 168, 48, 0.7)";
  surface.colour.fillText(text, x, y);
  surface.rough.font = surface.colour.font;
  surface.rough.textBaseline = "top";
  surface.rough.fillStyle = "rgba(0, 0, 0, 0.18)";
  surface.rough.fillText(text, x, y);

  const width = surface.colour.measureText(text).width;
  surface.colour.fillStyle = "rgba(35, 33, 30, 0.6)";
  for (let speck = 0; speck < width / 2; speck += 1) {
    surface.colour.fillRect(x + random(0, width), y + random(0, size), random(1, 4), random(1, 3));
  }
};

const drawSticker = (surface, x, y, width, height) => {
  surface.colour.fillStyle = "rgba(206, 196, 166, 0.85)";
  surface.colour.fillRect(x, y, width, height);
  surface.colour.fillStyle = chance() < 0.5 ? "rgba(200, 90, 30, 0.85)" : "rgba(40, 40, 40, 0.85)";
  surface.colour.fillRect(x, y, width, height * 0.22);
  surface.colour.fillStyle = "rgba(40, 38, 34, 0.75)";
  for (let row = 0; row < 4; row += 1) {
    surface.colour.fillRect(x + 6, y + height * (0.34 + row * 0.15), random(width * 0.3, width - 12), 3);
  }
  surface.colour.fillStyle = "rgba(70, 55, 30, 0.25)";
  surface.colour.fillRect(x, y + height * random(0.4, 0.8), width, height * 0.3);
  surface.rough.fillStyle = grey(0.88);
  surface.rough.fillRect(x, y, width, height);
  surface.height.fillStyle = grey(0.54);
  surface.height.fillRect(x, y, width, height);
};

const drawStripes = (surface, x, y, width, height) => {
  surface.colour.save();
  surface.colour.beginPath();
  surface.colour.rect(x, y, width, height);
  surface.colour.clip();
  for (let stripe = -3; stripe < width / 16 + 3; stripe += 1) {
    surface.colour.fillStyle = stripe % 2 ? "rgba(205, 150, 40, 0.55)" : "rgba(15, 15, 15, 0.55)";
    surface.colour.beginPath();
    surface.colour.moveTo(x + stripe * 16, y + height);
    surface.colour.lineTo(x + stripe * 16 + 16, y + height);
    surface.colour.lineTo(x + stripe * 16 + 16 + height, y);
    surface.colour.lineTo(x + stripe * 16 + height, y);
    surface.colour.fill();
  }
  surface.colour.restore();
};

const drawVents = (surface, x, y, width, height) => {
  const slots = Math.floor((height - 40) / 14);
  for (let slot = 0; slot < slots; slot += 1) {
    surface.colour.fillStyle = "rgba(0, 0, 0, 0.75)";
    surface.colour.fillRect(x + 28, y + 24 + slot * 14, width - 56, 6);
    surface.height.fillStyle = grey(0.1);
    surface.height.fillRect(x + 28, y + 24 + slot * 14, width - 56, 6);
  }
};

const drawPanel = (surface, x, y, width, height) => {
  const paint = chance() < 0.14 ? pick(PAINTS) : null;

  surface.colour.fillStyle = `rgba(${chance() < 0.5 ? "255, 255, 255" : "0, 0, 0"}, ${random(0, 0.08)})`;
  surface.colour.fillRect(x + 4, y + 4, width - 8, height - 8);
  if (paint) {
    surface.colour.fillStyle = paint;
    surface.colour.fillRect(x + 4, y + 4, width - 8, height - 8);
  }
  surface.height.fillStyle = chance() < 0.5 ? grey(0.56) : grey(0.45);
  surface.height.fillRect(x + 4, y + 4, width - 8, height - 8);
  surface.rough.fillStyle = paint ? grey(0.55) : grey(random(0.45, 0.78));
  surface.rough.fillRect(x + 4, y + 4, width - 8, height - 8);
  drawSeam(surface, x, y, width, height);

  for (let chip = 0; chip < (width + height) / 14; chip += 1) {
    const onSide = chance() < 0.5;
    const chipX = onSide ? x + (chance() < 0.5 ? 6 : width - 10) : x + random(6, width - 10);
    const chipY = onSide ? y + random(6, height - 10) : y + (chance() < 0.5 ? 6 : height - 10);
    surface.colour.fillStyle = paint ? "rgba(120, 122, 125, 0.6)" : "rgba(150, 150, 145, 0.22)";
    surface.colour.fillRect(chipX, chipY, random(1, 5), random(1, 4));
    surface.rough.fillStyle = grey(0.3);
    surface.rough.fillRect(chipX, chipY, 3, 3);
  }

  if (chance() < 0.65) {
    [
      [x + 15, y + 15],
      [x + width - 15, y + 15],
      [x + 15, y + height - 15],
      [x + width - 15, y + height - 15],
    ].forEach(([screwX, screwY]) => drawScrew(surface, screwX, screwY, 5));
  }

  const feature = chance();
  if (feature < 0.16 && width > 140 && height > 90) drawVents(surface, x, y, width, height);
  else if (feature < 0.46 && width > 170) {
    drawStencil(surface, pick(STENCILS), x + 22, y + random(26, Math.max(30, height - 50)), Math.round(random(18, 28)));
  } else if (feature < 0.58 && width > 110 && height > 90) {
    drawSticker(surface, x + random(20, width - 100), y + random(20, height - 70), 76, 48);
  } else if (feature < 0.64 && width > 120) drawStripes(surface, x + 12, y + height - 34, width - 24, 18);
};

const splitPanels = (surface, x, y, width, height, depth) => {
  const small = width < 190 && height < 190;
  if (depth > 3 || small || (depth > 1 && chance() < 0.25)) {
    drawPanel(surface, x, y, width, height);
    return;
  }

  const ratio = random(0.3, 0.7);
  if (width > height) {
    const cut = Math.round(width * ratio);
    splitPanels(surface, x, y, cut, height, depth + 1);
    splitPanels(surface, x + cut, y, width - cut, height, depth + 1);
  } else {
    const cut = Math.round(height * ratio);
    splitPanels(surface, x, y, width, cut, depth + 1);
    splitPanels(surface, x, y + cut, width, height - cut, depth + 1);
  }
};

export const createHullMaps = () => {
  const surface = createSurface(1024, "#3a3c41", 0.62);
  speckle(surface, 7000);
  splitPanels(surface, 0, 0, surface.size, surface.size, 0);
  grime(surface, 55);
  drips(surface, 90);
  scratches(surface, 260);
  return surface.toMaps();
};

const brush = (surface, strokes) => {
  for (let stroke = 0; stroke < strokes; stroke += 1) {
    const x = chance() * surface.size;
    const y = chance() * surface.size;
    const length = random(60, 520);
    const light = chance() < 0.5;
    line(
      surface.colour,
      x,
      y,
      x + length,
      y + random(-0.8, 0.8),
      light ? `rgba(255, 255, 255, ${random(0.015, 0.05)})` : `rgba(0, 0, 0, ${random(0.03, 0.09)})`,
      1,
    );
    line(surface.rough, x, y, x + length, y, light ? "rgba(0, 0, 0, 0.08)" : "rgba(255, 255, 255, 0.08)", 1);
  }
};

export const createBrushedMaps = () => {
  const surface = createSurface(512, "#ffffff", 0.45);
  brush(surface, 1500);
  scratches(surface, 120);
  grime(surface, 8);
  return surface.toMaps();
};

export const createDeskMaps = () => {
  const surface = createSurface(1024, "#55575c", 0.5);
  const { size } = surface;

  brush(surface, 4000);
  speckle(surface, 2500);

  const polish = surface.colour.createRadialGradient(size * 0.5, size * 0.6, 0, size * 0.5, size * 0.6, size * 0.35);
  polish.addColorStop(0, "rgba(255, 255, 255, 0.06)");
  polish.addColorStop(1, "rgba(255, 255, 255, 0)");
  surface.colour.fillStyle = polish;
  surface.colour.fillRect(0, 0, size, size);

  drawSeam(surface, 26, 26, size - 52, size - 52);
  for (let step = 80; step < size - 60; step += 128) {
    [
      [step, 44],
      [step, size - 44],
      [44, step],
      [size - 44, step],
    ].forEach(([x, y]) => drawScrew(surface, x, y, 6));
  }

  for (let ring = 0; ring < 3; ring += 1) {
    const x = random(150, size - 150);
    const y = random(150, size - 150);
    const radius = random(32, 44);
    const start = random(0, Math.PI * 2);
    surface.colour.strokeStyle = `rgba(78, 46, 20, ${random(0.25, 0.45)})`;
    surface.colour.lineWidth = random(2, 5);
    surface.colour.beginPath();
    surface.colour.arc(x, y, radius, start, start + random(3.5, 6));
    surface.colour.stroke();
    circle(surface.colour, x, y, radius, "rgba(78, 46, 20, 0.05)");
    surface.rough.strokeStyle = "rgba(255, 255, 255, 0.4)";
    surface.rough.lineWidth = 5;
    surface.rough.beginPath();
    surface.rough.arc(x, y, radius, start, start + 5);
    surface.rough.stroke();
  }

  drawStencil(surface, "NAV STATION 02", 70, size - 100, 26);
  drawSticker(surface, size - 190, 80, 96, 60);
  scratches(surface, 420);
  grime(surface, 22);
  return surface.toMaps();
};

export const createGaugeFace = (label) => {
  const size = 256;
  const centre = size / 2;
  const { canvas, context } = createCanvas(size);
  const face = context.createRadialGradient(centre, centre * 0.8, 0, centre, centre, centre);
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;

  face.addColorStop(0, "#e8dfc8");
  face.addColorStop(0.8, "#cfc4a8");
  face.addColorStop(1, "#8c8168");
  circle(context, centre, centre, centre, face);
  for (let blotch = 0; blotch < 6; blotch += 1) {
    circle(context, random(40, 216), random(40, 216), random(10, 40), "rgba(90, 70, 40, 0.06)");
  }

  for (let tick = 0; tick <= 40; tick += 1) {
    const angle = start + (tick / 40) * sweep;
    const major = tick % 5 === 0;
    const inner = centre * (major ? 0.7 : 0.78);
    line(
      context,
      centre + Math.cos(angle) * inner,
      centre + Math.sin(angle) * inner,
      centre + Math.cos(angle) * centre * 0.86,
      centre + Math.sin(angle) * centre * 0.86,
      "#1b1a17",
      major ? 3.5 : 1.6,
    );
    if (major) {
      context.fillStyle = "#1b1a17";
      context.font = "bold 20px Arial, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(tick / 5), centre + Math.cos(angle) * centre * 0.55, centre + Math.sin(angle) * centre * 0.55);
    }
  }

  context.strokeStyle = "#b3261c";
  context.lineWidth = 9;
  context.beginPath();
  context.arc(centre, centre, centre * 0.82, start + sweep * 0.8, start + sweep);
  context.stroke();
  context.fillStyle = "#3a352c";
  context.font = "bold 17px Arial, sans-serif";
  context.fillText(label, centre, centre * 1.45);
  context.strokeStyle = "rgba(0, 0, 0, 0.4)";
  context.lineWidth = 10;
  context.beginPath();
  context.arc(centre, centre, centre - 5, 0, Math.PI * 2);
  context.stroke();

  return toTexture(canvas);
};

export const GAUGE_START = Math.PI * 0.75;
export const GAUGE_SWEEP = Math.PI * 1.5;

export const createSmudgeTexture = () => {
  const size = 512;
  const { canvas, context } = createCanvas(size);

  context.fillStyle = "#000";
  context.fillRect(0, 0, size, size);
  for (let blotch = 0; blotch < 40; blotch += 1) {
    const x = chance() * size;
    const y = chance() * size;
    const radius = random(15, 130);
    const smear = context.createRadialGradient(x, y, 0, x, y, radius);
    smear.addColorStop(0, `rgba(255, 255, 255, ${random(0.04, 0.16)})`);
    smear.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = smear;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let streak = 0; streak < 18; streak += 1) {
    const x = chance() * size;
    const y = chance() * size;
    context.strokeStyle = `rgba(255, 255, 255, ${random(0.03, 0.08)})`;
    context.lineWidth = random(2, 9);
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + random(-80, 80), y + random(-80, 80), x + random(-160, 160), y + random(-160, 160));
    context.stroke();
  }
  for (let print = 0; print < 3; print += 1) {
    const x = random(80, size - 80);
    const y = random(80, size - 80);
    for (let ridge = 1; ridge < 9; ridge += 1) {
      context.strokeStyle = "rgba(255, 255, 255, 0.07)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(x, y, ridge * 3.2, ridge * 4.2, 0.4, 0, Math.PI * 2);
      context.stroke();
    }
  }

  return toTexture(canvas, { data: true });
};

export const createPlateTexture = (lines) => {
  const { canvas, context } = createCanvas(256, 96);

  context.fillStyle = "#6d6f72";
  context.fillRect(0, 0, 256, 96);
  for (let stroke = 0; stroke < 300; stroke += 1) {
    const y = chance() * 96;
    line(context, 0, y, 256, y, `rgba(${chance() < 0.5 ? "255, 255, 255" : "0, 0, 0"}, 0.05)`, 1);
  }
  context.font = "bold 22px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  lines.forEach((text, index) => {
    const y = 96 / 2 + (index - (lines.length - 1) / 2) * 28;
    context.fillStyle = "rgba(255, 255, 255, 0.25)";
    context.fillText(text, 129, y + 1);
    context.fillStyle = "#1c1d1f";
    context.fillText(text, 128, y);
  });
  [8, 248].forEach((x) => [10, 86].forEach((y) => circle(context, x, y, 4, "#2a2b2e")));

  return toTexture(canvas);
};

export const createPaperTexture = () => {
  const { canvas, context } = createCanvas(256, 340);

  context.fillStyle = "#b3aa94";
  context.fillRect(0, 0, 256, 340);
  for (let row = 40; row < 340; row += 16) line(context, 0, row, 256, row, "rgba(70, 100, 150, 0.35)", 1);
  line(context, 34, 0, 34, 340, "rgba(170, 60, 60, 0.4)", 1.2);
  context.strokeStyle = "rgba(30, 40, 80, 0.7)";
  context.lineWidth = 1.4;
  for (let row = 40; row < 250; row += 16) {
    let x = 40;
    const end = random(120, 240);
    context.beginPath();
    context.moveTo(x, row - 3);
    while (x < end) {
      x += random(3, 8);
      context.lineTo(x, row - 3 - random(0, 8));
    }
    context.stroke();
  }
  circle(context, 190, 290, 36, "rgba(110, 70, 30, 0.12)");

  return toTexture(canvas);
};

export const createStickerTexture = (src) => {
  const size = 512;
  const edge = 14;
  const corner = 70;
  const { canvas, context } = createCanvas(size);
  const texture = toTexture(canvas);
  const art = new Image();

  context.fillStyle = "#ece6d8";
  context.beginPath();
  context.roundRect(0, 0, size, size, corner + edge);
  context.fill();
  context.fillStyle = "#17121f";
  context.beginPath();
  context.roundRect(edge, edge, size - edge * 2, size - edge * 2, corner);
  context.fill();

  art.onload = () => {
    context.drawImage(art, 40, 28, 432, 432);
    texture.needsUpdate = true;
  };
  art.src = src;
  return texture;
};

export const createMugTexture = () => {
  const { canvas, context } = createCanvas(512, 200);
  const emblem = 317;

  context.fillStyle = "#29453f";
  context.fillRect(0, 0, 512, 200);
  for (let speck = 0; speck < 1400; speck += 1) {
    context.fillStyle = `rgba(225, 232, 220, ${random(0.08, 0.5)})`;
    context.fillRect(random(0, 512), random(0, 200), random(0.8, 2.2), random(0.8, 2.2));
  }

  context.strokeStyle = "rgba(232, 224, 200, 0.9)";
  context.fillStyle = "rgba(232, 224, 200, 0.9)";
  context.lineWidth = 5;
  context.beginPath();
  context.arc(emblem, 78, 34, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.ellipse(emblem, 78, 52, 12, -0.35, 0, Math.PI * 2);
  context.lineWidth = 3;
  context.stroke();
  circle(context, emblem, 78, 16, "rgba(232, 224, 200, 0.9)");
  context.font = 'bold 24px "Courier New", monospace';
  context.textAlign = "center";
  context.fillText("GALLEY 04", emblem, 150);
  context.font = 'bold 14px "Courier New", monospace';
  context.fillText("PROPERTY OF THE SHIP", emblem, 172);

  for (let chip = 0; chip < 9; chip += 1) {
    const x = random(0, 512);
    const y = chance() < 0.5 ? random(0, 14) : random(20, 196);
    const radius = random(2, 7);
    circle(context, x, y, radius + 2, "rgba(120, 62, 22, 0.55)");
    circle(context, x, y, radius, "#161412");
  }
  for (let drip = 0; drip < 4; drip += 1) {
    const x = random(0, 512);
    const length = random(30, 110);
    const stain = context.createLinearGradient(x, 0, x, length);
    stain.addColorStop(0, "rgba(58, 30, 12, 0.6)");
    stain.addColorStop(1, "rgba(58, 30, 12, 0)");
    context.fillStyle = stain;
    context.fillRect(x, 0, random(3, 8), length);
  }

  return toTexture(canvas);
};

export const createDotTexture = () => {
  const { canvas, context } = createCanvas(64);
  const dot = context.createRadialGradient(32, 32, 0, 32, 32, 32);

  dot.addColorStop(0, "rgba(255, 255, 255, 1)");
  dot.addColorStop(0.35, "rgba(255, 255, 255, 0.35)");
  dot.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = dot;
  context.fillRect(0, 0, 64, 64);

  return toTexture(canvas);
};

const weave = (surface, cells) => {
  const cell = surface.size / cells;
  const layers = [
    [surface.colour, "#3a3a3a", "rgba(255, 255, 255, 0.5)", "rgba(0, 0, 0, 0.6)"],
    [surface.height, "#000000", "#ffffff", "#000000"],
    [surface.rough, "#d0d0d0", "#7a7a7a", "#d0d0d0"],
  ];

  layers.forEach(([context, base]) => {
    context.fillStyle = base;
    context.fillRect(0, 0, surface.size, surface.size);
  });
  for (let row = 0; row < cells; row += 1) {
    for (let column = 0; column < cells; column += 1) {
      layers.forEach(([context, , raised, sunk]) => {
        const strand = context.createLinearGradient(0, -cell * 0.3, 0, cell * 0.3);
        strand.addColorStop(0, sunk);
        strand.addColorStop(0.5, raised);
        strand.addColorStop(1, sunk);
        context.save();
        context.translate((column + 0.5) * cell, (row + 0.5) * cell);
        context.rotate(((row + column) % 2 ? 1 : -1) * (Math.PI / 4));
        context.fillStyle = strand;
        context.beginPath();
        context.ellipse(0, 0, cell * 0.68, cell * 0.3, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      });
    }
  }
};

const ribs = (surface, count) => {
  const pitch = surface.size / count;

  for (let x = 0; x < surface.size; x += 1) {
    const wave = 0.5 + 0.5 * Math.cos(((x % pitch) / pitch) * Math.PI * 2);
    surface.colour.fillStyle = grey(0.35 + wave * 0.4);
    surface.colour.fillRect(x, 0, 1, surface.size);
    surface.height.fillStyle = grey(wave);
    surface.height.fillRect(x, 0, 1, surface.size);
    surface.rough.fillStyle = grey(0.75 - wave * 0.25);
    surface.rough.fillRect(x, 0, 1, surface.size);
  }
};

const jacket = (surface) => {
  const { size } = surface;

  surface.colour.fillStyle = "#a8a8a8";
  surface.colour.fillRect(0, size * 0.16, size, size * 0.05);
  for (let mark = 0; mark < 40; mark += 1) {
    const y = chance() * size;
    const x = chance() * size;
    line(surface.colour, x, y, x + random(10, 60), y, "rgba(255, 255, 255, 0.08)", 1);
    line(surface.rough, x, y, x + random(10, 60), y, "rgba(255, 255, 255, 0.2)", 1);
  }
};

export const createCableMaps = (kind) => {
  const surface = createSurface(128, "#8a8a8a", 0.55);

  if (kind === "braid") weave(surface, 8);
  if (kind === "ribbed") ribs(surface, 9);
  if (kind === "jacket") jacket(surface);
  return surface.toMaps();
};

export const createTagTexture = (text, background) => {
  const { canvas, context } = createCanvas(160, 64);

  context.fillStyle = background;
  context.fillRect(0, 0, 160, 64);
  context.strokeStyle = "rgba(0, 0, 0, 0.55)";
  context.lineWidth = 3;
  context.strokeRect(6, 6, 148, 52);
  circle(context, 18, 32, 6, "#151515");
  context.font = "bold 26px 'Courier New', monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#151515";
  context.fillText(text, 88, 34);
  for (let smear = 0; smear < 14; smear += 1) {
    circle(context, chance() * 160, chance() * 64, random(4, 16), "rgba(60, 40, 20, 0.08)");
  }

  return toTexture(canvas);
};

const roundRect = (context, x, y, width, height, radius, style) => {
  context.fillStyle = style;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
};

export const createCalculatorFace = ({ width, height, screen, keys }) => {
  const scale = 4800;
  const { canvas, context } = createCanvas(Math.round(width * scale), Math.round(height * scale));
  const toX = (x) => (x / width + 0.5) * canvas.width;
  const toY = (z) => (z / height + 0.5) * canvas.height;

  context.fillStyle = "#202125";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let grain = 0; grain < 2400; grain += 1) {
    context.fillStyle = chance() < 0.5 ? "rgba(255, 255, 255, 0.025)" : "rgba(0, 0, 0, 0.05)";
    context.fillRect(chance() * canvas.width, chance() * canvas.height, 2, 2);
  }

  const bezel = { x: toX(screen.x - screen.width / 2 - 0.004), y: toY(screen.z - screen.height / 2 - 0.004) };
  roundRect(context, bezel.x, bezel.y, (screen.width + 0.008) * scale, (screen.height + 0.008) * scale, 14, "#0b0b0d");
  context.strokeStyle = "rgba(255, 255, 255, 0.12)";
  context.lineWidth = 2;
  context.stroke();

  context.font = "bold 30px Arial, sans-serif";
  context.textBaseline = "middle";
  context.fillStyle = "#b9bcc2";
  context.fillText("PRISMA-TECH", toX(-width / 2 + 0.005), toY(-height / 2 + 0.0055));
  context.font = "16px Arial, sans-serif";
  context.fillStyle = "#8a8d93";
  context.fillText("DX-81  GRAPHIC NAV CALC", toX(-width / 2 + 0.005), toY(-height / 2 + 0.0095));

  const solar = { x: toX(width / 2 - 0.031), y: toY(-height / 2 + 0.0025), width: 0.026 * scale, height: 0.0085 * scale };
  roundRect(context, solar.x - 4, solar.y - 4, solar.width + 8, solar.height + 8, 6, "#0d0d0f");
  roundRect(context, solar.x, solar.y, solar.width, solar.height, 3, "#3a2630");
  for (let cell = 1; cell < 4; cell += 1) {
    line(context, solar.x + (solar.width * cell) / 4, solar.y, solar.x + (solar.width * cell) / 4, solar.y + solar.height, "#1c1218", 3);
  }
  for (let streak = 0; streak < 6; streak += 1) {
    const y = solar.y + chance() * solar.height;
    line(context, solar.x, y, solar.x + solar.width, y, "rgba(150, 110, 140, 0.18)", 1);
  }

  context.textAlign = "center";
  keys.forEach(({ x, z, width: keyWidth, depth, secondary }) => {
    roundRect(
      context,
      toX(x - keyWidth / 2 - 0.0012),
      toY(z - depth / 2 - 0.0008),
      (keyWidth + 0.0024) * scale,
      (depth + 0.0022) * scale,
      8,
      "rgba(0, 0, 0, 0.55)",
    );
    if (!secondary) return;
    context.font = "bold 15px Arial, sans-serif";
    context.fillStyle = "#e39a3c";
    context.fillText(secondary, toX(x), toY(z - depth / 2 - 0.0026));
  });

  for (let scuff = 0; scuff < 30; scuff += 1) {
    const x = chance() * canvas.width;
    const y = chance() * canvas.height;
    line(context, x, y, x + random(-30, 30), y + random(-8, 8), "rgba(255, 255, 255, 0.05)", 1);
  }

  return toTexture(canvas);
};

export const createKeyLegends = (keys) => {
  const columns = 8;
  const cellWidth = 96;
  const cellHeight = 64;
  const rows = Math.ceil(keys.length / columns);
  const { canvas, context } = createCanvas(columns * cellWidth, rows * cellHeight);

  context.textAlign = "center";
  context.textBaseline = "middle";
  keys.forEach(({ label, ink }, index) => {
    const x = (index % columns) * cellWidth + cellWidth / 2;
    const y = Math.floor(index / columns) * cellHeight + cellHeight / 2;
    context.font = `bold ${label.length > 3 ? 22 : 34}px Arial, sans-serif`;
    context.globalAlpha = random(0.75, 1);
    context.fillStyle = ink;
    context.fillText(label, x, y + 2);
  });
  context.globalAlpha = 1;

  const texture = toTexture(canvas);
  const cell = (index) => ({
    u: (index % columns) / columns,
    v: 1 - (Math.floor(index / columns) + 1) / rows,
    width: 1 / columns,
    height: 1 / rows,
  });
  return { texture, cell };
};

const makeReadoutRow = () => {
  const value = chance() < 0.5 ? random(0, 999).toFixed(1) : `0x${Math.floor(random(4096, 65535)).toString(16).toUpperCase()}`;
  return `${pick(READOUT_WORDS).padEnd(6)}${value.padStart(7)}  ${pick(READOUT_STATES)}`;
};

const SCREEN_DRAWERS = {
  text: (context, width, height, [main, accent], state) => {
    const rowHeight = 12;
    const count = Math.floor((height - 12) / rowHeight);
    state.rows = [...(state.rows ?? []), makeReadoutRow()];
    while (state.rows.length < count) state.rows.unshift(makeReadoutRow());
    state.rows = state.rows.slice(-count);

    context.font = "bold 11px monospace";
    context.textBaseline = "top";
    state.rows.forEach((row, index) => {
      context.fillStyle = row.includes("LOW") || row.includes("HOLD") ? accent : main;
      context.fillText(row, 8, 8 + index * rowHeight);
    });
  },

  radar: (context, width, height, [main, accent], state, time) => {
    const x = width / 2;
    const y = height / 2;
    const radius = Math.min(width, height) * 0.42;
    const angle = time * 1.8;

    state.blips ??= Array.from({ length: 7 }, () => [random(0, Math.PI * 2), random(0.2, 0.95)]);
    context.strokeStyle = main;
    context.lineWidth = 1.5;
    context.globalAlpha = 0.55;
    for (let ring = 1; ring <= 4; ring += 1) {
      context.beginPath();
      context.arc(x, y, (radius * ring) / 4, 0, Math.PI * 2);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(x - radius, y);
    context.lineTo(x + radius, y);
    context.moveTo(x, y - radius);
    context.lineTo(x, y + radius);
    context.stroke();

    context.fillStyle = main;
    for (let step = 0; step < 16; step += 1) {
      context.globalAlpha = 0.4 * (1 - step / 16);
      context.beginPath();
      context.moveTo(x, y);
      context.arc(x, y, radius, angle - (step + 1) * 0.06, angle - step * 0.06);
      context.fill();
    }

    context.fillStyle = accent;
    state.blips.forEach(([blipAngle, distance]) => {
      const behind = (((angle - blipAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      context.globalAlpha = Math.max(0, 1 - behind / 3);
      circle(context, x + Math.cos(blipAngle) * distance * radius, y + Math.sin(blipAngle) * distance * radius, 4, accent);
    });
  },

  graph: (context, width, height, [main, accent], state, time) => {
    state.seed ??= random(0, 100);
    context.strokeStyle = main;
    context.globalAlpha = 0.18;
    context.lineWidth = 1;
    for (let x = 0; x < width; x += 24) context.strokeRect(x, 0, 24, height);
    for (let y = 0; y < height; y += 24) context.strokeRect(0, y, width, 24);

    context.globalAlpha = 1;
    context.lineWidth = 2;
    context.beginPath();
    for (let x = 0; x <= width; x += 4) {
      const wave = Math.sin(x * 0.045 + time * 2.4 + state.seed) * 0.16 + Math.sin(x * 0.13 + time) * 0.05;
      const y = height * (0.42 + wave) + random(-3, 3);
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();

    context.fillStyle = accent;
    for (let bar = 0; bar < 14; bar += 1) {
      const barHeight = random(0.05, 0.28) * height;
      context.fillRect(10 + bar * ((width - 20) / 14), height - 8 - barHeight, (width - 20) / 14 - 4, barHeight);
    }
    context.font = "bold 10px monospace";
    context.fillText(`${pick(READOUT_WORDS)} ${random(0, 99).toFixed(2)}`, 8, 6);
  },

  orbit: (context, width, height, [main, accent], state, time) => {
    const x = width / 2;
    const y = height / 2;
    const angle = time * 0.7;

    context.strokeStyle = main;
    context.lineWidth = 1.5;
    context.globalAlpha = 0.7;
    [0.3, 0.55, 0.8].forEach((scale, index) => {
      context.beginPath();
      context.ellipse(x, y, width * scale * 0.5, height * scale * 0.32, index * 0.4, 0, Math.PI * 2);
      context.stroke();
    });
    context.globalAlpha = 1;
    circle(context, x, y, height * 0.09, main);
    circle(context, x + Math.cos(angle) * width * 0.4, y + Math.sin(angle) * height * 0.256, 5, accent);
    context.fillStyle = accent;
    context.font = "bold 11px monospace";
    context.textBaseline = "top";
    context.fillText("ORBIT 214.6 KM", 8, 8);
    context.fillText(`T-${String(Math.floor(time) % 600).padStart(3, "0")}`, 8, height - 18);
  },

  readout: (context, width, height, [main, accent]) => {
    context.fillStyle = main;
    context.font = `bold ${Math.round(height * 0.42)}px monospace`;
    context.textBaseline = "top";
    context.fillText(String(Math.floor(random(1000, 9999))), 12, height * 0.12);
    context.fillStyle = accent;
    context.font = "bold 10px monospace";
    context.fillText(`${pick(READOUT_WORDS)} ${pick(READOUT_STATES)}`, 12, height * 0.68);
  },

  neon: (context, width, height, [main, accent]) => {
    context.fillStyle = "#12030b";
    context.fillRect(0, 0, width, height);
    context.shadowColor = main;
    context.shadowBlur = 18;
    context.strokeStyle = main;
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(14, 14, width - 28, height - 28, 26);
    context.stroke();

    context.strokeStyle = accent;
    context.lineWidth = 4;
    [
      [0.5, 0.28, 0.13],
      [0.36, 0.55, 0.09],
      [0.62, 0.72, 0.11],
    ].forEach(([x, y, radius]) => {
      context.beginPath();
      context.arc(width * x, height * y, width * radius, 0, Math.PI * 2);
      context.stroke();
    });
    context.beginPath();
    context.ellipse(width * 0.5, height * 0.28, width * 0.24, width * 0.06, -0.3, 0, Math.PI * 2);
    context.stroke();
  },
};

export const createScreen = (kind, palette, width = 320, height = 240) => {
  const { canvas, context } = createCanvas(width, height);
  const texture = toTexture(canvas);
  const state = {};

  const draw = (time) => {
    context.save();
    context.fillStyle = "#020306";
    context.fillRect(0, 0, width, height);
    SCREEN_DRAWERS[kind](context, width, height, PALETTES[palette], state, time);
    context.restore();
    context.fillStyle = "rgba(0, 0, 0, 0.3)";
    for (let y = 0; y < height; y += 3) context.fillRect(0, y, width, 1);
    texture.needsUpdate = true;
  };

  draw(0);
  return { texture, draw, interval: kind === "neon" ? Infinity : random(0.12, 0.9), next: random(0, 1) };
};
