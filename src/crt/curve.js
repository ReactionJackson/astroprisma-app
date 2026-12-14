export const CURVATURE = 0.16;

const curve = (x, y) => {
  const centredX = x - 0.5;
  const centredY = y - 0.5;
  const distance = (centredX * centredX + centredY * centredY) * CURVATURE;
  return [x + centredX * distance, y + centredY * distance];
};

export default curve;
