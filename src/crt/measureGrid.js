import FONT from "./font";

const columnsFor = (width) => {
  if (width < 520) return 30;
  if (width < 900) return 50;
  return 64;
};

const measureGrid = (context, width, height, scale) => {
  const cols = columnsFor(width);
  const padX = width * 0.07;
  const padY = height * 0.06;

  context.font = `100px ${FONT}`;
  const ratio = context.measureText("M").width / 100;
  const fontSize = (width - padX * 2) / (cols * ratio);
  const lineHeight = fontSize * 1.05;

  return {
    cols,
    rows: Math.max(1, Math.floor((height - padY * 2) / lineHeight)),
    fontSize,
    charWidth: fontSize * ratio,
    lineHeight,
    padX,
    padY,
    width,
    height,
    scale,
    pixelWidth: Math.round(width * scale),
    pixelHeight: Math.round(height * scale),
  };
};

export default measureGrid;
