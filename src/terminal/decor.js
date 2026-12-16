const NONE = { id: "", name: "NONE" };

const DESK = [
  NONE,
  { id: "calculator", name: "CALCULATOR" },
  { id: "lava-lamp", name: "LAVA LAMP" },
  { id: "space-cactus", name: "SPACE CACTUS" },
  { id: "snow-globe", name: "SNOW GLOBE" },
  { id: "newtons-cradle", name: "NEWTON'S CRADLE" },
  { id: "ghosts", name: "CERAMIC GHOSTS" },
  { id: "dice-set", name: "RESIN DICE SET" },
];

const PORTHOLE = [
  { ...NONE, show: [] },
  { id: "duck", name: "RUBBER DUCK", show: ["astro-duck"] },
  { id: "dice", name: "FUZZY DICE", show: ["fuzzy-dice"] },
  { id: "both", name: "DUCK AND DICE", show: ["astro-duck", "fuzzy-dice"] },
];

export const DECOR_SLOTS = {
  deskLeft: { label: "LEFT", options: DESK, other: "deskRight" },
  deskRight: { label: "RIGHT", options: DESK, other: "deskLeft" },
  porthole: { label: "PORTHOLE", options: PORTHOLE },
};

const optionIn = (slot, decor) => DECOR_SLOTS[slot].options.find(({ id }) => id === (decor[slot] ?? "")) ?? NONE;

export const decorName = (decor, slot) => optionIn(slot, decor).name;

export const placeDecor = (decor, slot, id) => {
  const { other } = DECOR_SLOTS[slot];
  return { [slot]: id, ...(other && id && decor[other] === id && { [other]: "" }) };
};

export const cabinDecor = (decor) => ({
  left: decor.deskLeft || null,
  right: decor.deskRight || null,
  porthole: optionIn("porthole", decor).show,
});

export const decorFrom = (operators) => {
  const owner = operators.find((operator) => Object.keys(DECOR_SLOTS).some((slot) => operator[slot]));
  return owner ? Object.fromEntries(Object.keys(DECOR_SLOTS).map((slot) => [slot, owner[slot] ?? ""])) : {};
};
