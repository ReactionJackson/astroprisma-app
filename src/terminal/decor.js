const NONE = { id: "", name: "NONE" };

const DESK = [
  NONE,
  { id: "calculator", name: "CALCULATOR" },
  { id: "lava-lamp", name: "LAVA LAMP" },
  { id: "space-cactus", name: "SPACE CACTUS" },
  { id: "snow-globe", name: "SNOW GLOBE" },
  { id: "newtons-cradle", name: "NEWTON'S CRADLE" },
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

const optionIn = (slot, operator) => DECOR_SLOTS[slot].options.find(({ id }) => id === (operator?.[slot] ?? "")) ?? NONE;

export const decorName = (operator, slot) => optionIn(slot, operator).name;

export const nextDecor = (operator, slot) => {
  const { options, other } = DECOR_SLOTS[slot];
  const taken = other && operator[other];
  const start = options.indexOf(optionIn(slot, operator));
  const order = options.map((_, step) => options[(start + step + 1) % options.length]);
  return order.find(({ id }) => !id || id !== taken).id;
};

export const cabinDecor = (operator) => ({
  left: operator?.deskLeft || null,
  right: operator?.deskRight || null,
  porthole: optionIn("porthole", operator).show,
});
