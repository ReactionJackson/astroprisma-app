import HEXES, { toHex } from "../hexes";
import { AIRS, GRAVITIES, MOON_SIZES, SIZES, SKIES, STRUCTURES, TEMPS, TEMP_RANGES, WORLDS } from "../places";
import { pick } from "./roll";

// Constants:
const STRUCTURE_CHANCE = 0.3;
const MOON_CHANCE = 0.3;
const RING_SHIFTS = [0, 1, 0, -1];

const bodiesOf = (size) => (MOON_SIZES.includes(size) ? ["PLANET", "MOON"] : ["PLANET"]);

const TYPES = [
  ...STRUCTURES,
  ...Object.entries(WORLDS).flatMap(([world, sizes]) => sizes.flatMap((size) => bodiesOf(size).map((body) => `${size} ${world} ${body}`))),
];

const wordsOf = ({ type = "" }) => type.split(" ");

const structureOf = ({ type = "" }) => STRUCTURES.find((name) => type.includes(name));

const worldOf = (place) => Object.keys(WORLDS).find((world) => wordsOf(place).includes(world));

const sizeOf = (place) => SIZES.find((size) => wordsOf(place).includes(size));

const traits = (place) => {
  const structure = structureOf(place);
  return structure ? ["STRUCTURE", structure] : [worldOf(place), sizeOf(place)].filter(Boolean);
};

const pool = (table, place) => {
  const found = traits(place).flatMap((key) => table[key] ?? []);
  return found.length ? found : [...new Set(Object.values(table).flat())];
};

const temps = (place) => {
  const [low, high] = (TEMP_RANGES[structureOf(place) ?? worldOf(place)] ?? [TEMPS[0], TEMPS.at(-1)]).map((temp) => TEMPS.indexOf(temp));
  const shift = RING_SHIFTS[HEXES[toHex(place.hex)]?.ring ?? 0];
  const clamp = (index) => Math.min(Math.max(index + shift, 0), TEMPS.length - 1);
  return TEMPS.slice(clamp(low), clamp(high) + 1);
};

const rollType = () => {
  if (Math.random() < STRUCTURE_CHANCE) return pick(STRUCTURES);
  const world = pick(Object.keys(WORLDS));
  const size = pick(WORLDS[world]);
  const body = MOON_SIZES.includes(size) && Math.random() < MOON_CHANCE ? "MOON" : "PLANET";
  return `${size} ${world} ${body}`;
};

const RING_HEXES = ["", ...[1, 2, 3].map((ring) => String(HEXES.find((hex) => hex.ring === ring).number).padStart(2, "0"))];

export default {
  roots: ["type", "hex"],
  rolls: {
    type: rollType,
    sky: (place) => pick(pool(SKIES, place)),
    temp: (place) => pick(temps(place)),
    air: (place) => pick(pool(AIRS, place)),
    gravity: (place) => pick(pool(GRAVITIES, place)),
  },
  outcomes: {
    type: ({ type }) => [type],
    sky: (place) => pool(SKIES, place),
    temp: temps,
    air: (place) => pool(AIRS, place),
    gravity: (place) => pool(GRAVITIES, place),
  },
  everyone: TYPES.flatMap((type) => RING_HEXES.map((hex) => ({ type, hex }))),
};
