import HEXES, { toHex } from "../hexes";
import { MOON_COUNTS, SATELLITES, STRUCTURES, WORLDS } from "../places";
import { pick, weighted } from "./roll";

// Constants:
const RING_SHIFTS = [0, 30, 0, -30];
const NEARBY_WEIGHT = 4;
const NO_MOON = "NONE";
const BANDS = [
  [-20, "frozen"],
  [5, "cold"],
  [25, "temperate"],
  [50, "hot"],
  [Infinity, "searing"],
];
const ANY_COUNTS = Object.values(MOON_COUNTS).flat();
const SATELLITE_TYPES = Object.keys(SATELLITES);
const PROFILES = Object.values({ ...WORLDS, ...SATELLITES, ...STRUCTURES });
const CATALOGUE = {
  ...Object.fromEntries(Object.entries(WORLDS).map(([world, profile]) => [`${world} PLANET`, { ...profile, planet: true }])),
  ...SATELLITES,
  ...STRUCTURES,
};

const unique = (items) => [...new Set(items)];

const span = (low, high) => Array.from({ length: high - low + 1 }, (_, index) => low + index);

const ANY = {
  temperature: [Math.min(...PROFILES.map(({ temperature }) => temperature[0])) - 30, Math.max(...PROFILES.map(({ temperature }) => temperature[1])) + 30],
  climate: unique(PROFILES.flatMap(({ climate }) => (Array.isArray(climate) ? climate : Object.values(climate).flat()))),
};

const RING_HEXES = ["", ...[1, 2, 3].map((ring) => String(HEXES.find((hex) => hex.ring === ring).number).padStart(2, "0"))];

const GROUPS = [
  [() => `${pick(Object.keys(WORLDS))} PLANET`, 45],
  [() => pick(SATELLITE_TYPES), 30],
  [(ring) => weighted(Object.entries(STRUCTURES).map(([type, { rings }]) => [type, !ring || rings.includes(ring) ? NEARBY_WEIGHT : 1])), 25],
];

const ringOf = ({ hex }) => HEXES[toHex(hex)]?.ring;

const profileOf = ({ type }) => CATALOGUE[type];

const celsius = (value) => `${value}°C / ${Math.round((value * 9) / 5 + 32)}°F`;

const moonCounts = (place, slot) => {
  const counts = profileOf(place)?.planet ? (MOON_COUNTS[ringOf(place)] ?? ANY_COUNTS) : [0];
  if (slot === 1) return counts;
  if (place.moon1 === NO_MOON) return [0];
  const withFirst = counts.filter((count) => count > 0);
  if (place.moon1 && !SATELLITE_TYPES.includes(place.moon1)) return [0, ...withFirst];
  return withFirst.length ? withFirst : [0];
};

const moonsFor = (slot) => (place) => {
  const counts = moonCounts(place, slot);
  return [...(counts.some((count) => count < slot) ? [NO_MOON] : []), ...(counts.some((count) => count >= slot) ? SATELLITE_TYPES : [])];
};

const rollMoon = (slot) => (place) => (pick(moonCounts(place, slot)) >= slot ? pick(SATELLITE_TYPES) : NO_MOON);

const temperatures = (place) => {
  const profile = profileOf(place);
  const [low, high] = profile?.temperature ?? ANY.temperature;
  const shift = profile?.sealed ? 0 : RING_SHIFTS[ringOf(place) ?? 0];
  return span(low + shift, high + shift).map(celsius);
};

const climates = (place) => {
  const { climate } = profileOf(place) ?? {};
  if (!climate) return ANY.climate;
  if (Array.isArray(climate)) return climate;
  const [, band] = BANDS.find(([below]) => Number.parseInt(place.temperature, 10) < below) ?? [];
  return climate[band] ?? Object.values(climate).flat();
};

export default {
  roots: ["type", "hex", "temperature"],
  rolls: {
    type: (place) => weighted(GROUPS)(ringOf(place)),
    moon1: rollMoon(1),
    moon2: rollMoon(2),
    temperature: (place) => pick(temperatures(place)),
    climate: (place) => pick(climates(place)),
  },
  rerolls: {
    moon1: () => pick(SATELLITE_TYPES),
    moon2: () => pick(SATELLITE_TYPES),
  },
  outcomes: {
    type: ({ type }) => [type],
    moon1: moonsFor(1),
    moon2: moonsFor(2),
    temperature: temperatures,
    climate: climates,
  },
  everyone: Object.keys(CATALOGUE).flatMap((type) => RING_HEXES.map((hex) => ({ type, hex }))),
};
