const RINGS = 3;
const CLOCKWISE = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];

const HEXES = [{ number: 0, q: 0, r: 0, ring: 0 }];

for (let ring = 1, number = 1; ring <= RINGS; ring += 1) {
  let q = 0;
  let r = -ring;
  CLOCKWISE.forEach(([dq, dr]) => {
    for (let step = 0; step < ring; step += 1) {
      q += dq;
      r += dr;
      HEXES.push({ number, q, r, ring });
      number += 1;
    }
  });
}

export const RING_NAMES = ["STAR", "INNER RING", "MIDDLE RING", "OUTER RING"];

export const LAST_HEX = HEXES.length - 1;

export const toHex = (value) => {
  const number = Number.parseInt(String(value ?? "").replace(/[^0-9]/g, ""), 10);
  return number >= 1 && number <= LAST_HEX ? number : null;
};

export const hexPosition = ({ q, r }) => ({ column: q + RINGS, row: 2 * r + q + RINGS * 2 });

export const CHART_ROWS = RINGS * 4 + 1;

export default HEXES;

const hexNumber = (value) => Number.parseInt(String(value ?? ""), 10);

export const placesAt = (files, hex) => {
  const number = hexNumber(hex);
  return Number.isNaN(number) ? [] : files.filter((file) => file.kind === "place" && hexNumber(file.hex) === number);
};
