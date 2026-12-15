export const pick = (items) => items[Math.floor(Math.random() * items.length)];

export const weighted = (entries) => {
  let roll = Math.random() * entries.reduce((total, [, weight]) => total + weight, 0);
  return entries.find(([, weight]) => (roll -= weight) < 0)[0];
};
