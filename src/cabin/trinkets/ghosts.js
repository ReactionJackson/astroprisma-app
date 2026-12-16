import * as THREE from "three";
import { TAU, canvasTexture, lathe, physical, seeded } from "./kit";

const TEXTURE_SIZE = 1024;
const CONE_STEPS = 28;
const DOME_STEPS = 12;
const CLAY = "#e4d6bb";
const ROUGHNESS = { glaze: 135, clay: 235 };
const GLOSS = { glaze: 255, clay: 0 };
const EYE_LINE = "#141414";

const GHOSTS = [
  {
    height: 0.074,
    radius: 0.0175,
    top: 0.0068,
    position: [0.004, 0, -0.013],
    turn: -0.1,
    seed: 11,
    foot: 0.17,
    bands: [
      { to: 0.36, colour: "#d8262b" },
      { to: 1, colour: "#d98a8c" },
    ],
    specks: { colour: "#c41f2a", from: 0.3, to: 1, count: 2600, size: 2.4 },
    eyes: { at: 0.72, spacing: 0.0112, ring: 0.0042, pupil: 0.0016, look: [-0.25, 0.1] },
  },
  {
    height: 0.062,
    radius: 0.0152,
    top: 0.0058,
    position: [-0.015, 0, 0.009],
    turn: 0.35,
    seed: 23,
    foot: 0.19,
    bands: [
      { to: 0.47, colour: "#d9d5cc" },
      { to: 1, colour: "#1d1d2b" },
    ],
    specks: { colour: "#f4f1ea", from: 0.45, to: 1, count: 1800, size: 2.2 },
    eyes: { at: 0.34, spacing: 0.0108, ring: 0.0037, pupil: 0.0014, look: [0.3, 0] },
  },
  {
    height: 0.054,
    radius: 0.0146,
    top: 0.0062,
    position: [0.017, 0, 0.012],
    turn: -0.3,
    seed: 37,
    foot: 0.2,
    bands: [
      { to: 0.25, colour: "#d3d4dc" },
      { to: 0.62, colour: "#7a73b4" },
      { to: 1, colour: "#a9abd6" },
    ],
    specks: { colour: "#4b3f8a", from: 0.5, to: 1, count: 700, size: 2.6 },
    eyes: { at: 0.7, spacing: 0.0098, ring: 0.0036, pupil: 0.0015, look: [-0.1, -0.15] },
  },
];

const radiusAt = ({ height, radius, top }, y) => {
  const shoulder = height - top;
  if (y >= shoulder) return Math.sqrt(Math.max(0, top * top - (y - shoulder) ** 2));
  return top + (radius - top) * (1 - y / shoulder) ** 0.85;
};

const profile = (ghost) => {
  const { height, radius, top } = ghost;
  const shoulder = height - top;
  const points = [
    [0, 0],
    [radius * 0.9, 0],
    [radius * 0.97, 0.0012],
  ];
  for (let step = 1; step <= CONE_STEPS; step += 1) {
    const y = (step / CONE_STEPS) * shoulder;
    points.push([radiusAt(ghost, y), y]);
  }
  for (let step = 1; step <= DOME_STEPS; step += 1) {
    const angle = (step / DOME_STEPS) * (Math.PI / 2);
    points.push([top * Math.cos(angle), shoulder + top * Math.sin(angle)]);
  }
  return points;
};

const shape = (ghost) => {
  const geometry = lathe(profile(ghost), 64);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < position.count; index += 1) {
    uv.setY(index, position.getY(index) / ghost.height);
  }
  geometry.rotateY(Math.PI);
  return geometry;
};

const glazeEdge = (foot, u, random) => foot + 0.012 * Math.sin(u * TAU * 3 + random() * 0.2) + 0.006 * Math.sin(u * TAU * 7);

const paintFoot = (context, size, foot, fill, random) => {
  context.fillStyle = fill;
  context.beginPath();
  context.moveTo(0, size);
  for (let x = 0; x <= size; x += 8) context.lineTo(x, (1 - glazeEdge(foot, x / size, random)) * size);
  context.lineTo(size, size);
  context.closePath();
  context.fill();
};

const paintBands = (context, size, bands) => {
  const gradient = context.createLinearGradient(0, size, 0, 0);
  let from = 0;
  bands.forEach(({ to, colour }, index) => {
    gradient.addColorStop(index ? Math.min(1, from + 0.025) : 0, colour);
    gradient.addColorStop(to, colour);
    from = to;
  });
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
};

const paintSpecks = (context, size, { colour, from, to, count, size: speck }, random) => {
  context.fillStyle = colour;
  for (let index = 0; index < count; index += 1) {
    const v = from + (to - from) * random() ** 0.7;
    const radius = (0.4 + random()) * speck;
    context.globalAlpha = 0.35 + random() * 0.65;
    context.beginPath();
    context.ellipse(random() * size, (1 - v) * size, radius, radius * (0.6 + random() * 0.6), random() * TAU, 0, TAU);
    context.fill();
  }
  context.globalAlpha = 1;
};

const paintEyes = (context, size, ghost) => {
  const { at, spacing, ring, pupil, look } = ghost.eyes;
  const around = TAU * radiusAt(ghost, at * ghost.height);
  const across = size / around;
  const down = size / ghost.height;

  [-1, 1].forEach((side) => {
    const x = (0.5 + (side * spacing) / 2 / around) * size;
    const y = (1 - at) * size;
    context.fillStyle = "#dedbd2";
    context.strokeStyle = EYE_LINE;
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(x, y, ring * across, ring * down, 0, 0, TAU);
    context.fill();
    context.stroke();
    context.fillStyle = EYE_LINE;
    context.beginPath();
    context.ellipse(x + look[0] * ring * across, y + look[1] * ring * down, pupil * across, pupil * down, 0, 0, TAU);
    context.fill();
  });
};

const grey = (value) => `rgb(${value}, ${value}, ${value})`;

const maskTexture = (ghost, { glaze, clay }) => {
  const texture = canvasTexture(256, 256, (context, size) => {
    context.fillStyle = grey(glaze);
    context.fillRect(0, 0, size, size);
    paintFoot(context, size, ghost.foot, grey(clay), seeded(ghost.seed + 1));
  });
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
};

const glazeMaps = (ghost) => {
  const colour = canvasTexture(TEXTURE_SIZE, TEXTURE_SIZE, (context, size) => {
    const random = seeded(ghost.seed);
    paintBands(context, size, ghost.bands);
    paintSpecks(context, size, ghost.specks, random);
    paintFoot(context, size, ghost.foot, CLAY, seeded(ghost.seed + 1));
    paintEyes(context, size, ghost);
  });
  return { colour, rough: maskTexture(ghost, ROUGHNESS), gloss: maskTexture(ghost, GLOSS) };
};

const buildGhosts = () => {
  const group = new THREE.Group();

  GHOSTS.forEach((ghost) => {
    const { colour, rough, gloss } = glazeMaps(ghost);
    const body = new THREE.Mesh(
      shape(ghost),
      physical(0xffffff, 1, { map: colour, roughnessMap: rough, clearcoat: 0.25, clearcoatRoughness: 0.12, clearcoatMap: gloss }),
    );
    body.position.set(...ghost.position);
    body.rotation.y = ghost.turn;
    group.add(body);
  });

  return { group, update: () => {} };
};

export default buildGhosts;
