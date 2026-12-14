import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { canvasTexture, part, seeded, standard, tube, wave } from "./kit";

const SIZE = 0.036;
const SHELLS = 12;
const FUR = 0.0042;
const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
const FACES = [
  { value: 1, normal: [0, 0, 1], up: [0, 1, 0] },
  { value: 6, normal: [0, 0, -1], up: [0, 1, 0] },
  { value: 2, normal: [1, 0, 0], up: [0, 1, 0] },
  { value: 5, normal: [-1, 0, 0], up: [0, 1, 0] },
  { value: 3, normal: [0, 1, 0], up: [0, 0, 1] },
  { value: 4, normal: [0, -1, 0], up: [0, 0, 1] },
];
const DICE = [
  { colour: "#ff3fa4", pips: 0xffffff, x: -0.024, drop: 0.088, phase: 0, turn: 0.4 },
  { colour: "#29d8ff", pips: 0xffffff, x: 0.024, drop: 0.104, phase: 1.9, turn: -0.7 },
];

const furTexture = () => {
  const texture = canvasTexture(
    96,
    96,
    (context) => {
      const random = seeded(808);
      context.fillStyle = "#000";
      context.fillRect(0, 0, 96, 96);
      for (let strand = 0; strand < 2600; strand += 1) {
        const shade = Math.floor(60 + random() * 195);
        context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
        context.fillRect(Math.floor(random() * 96), Math.floor(random() * 96), 1, 1);
      }
    },
    { repeat: true },
  );
  texture.generateMipmaps = false;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  return texture;
};

const buildDie = ({ colour, pips }, fur) => {
  const die = new THREE.Group();
  const base = new THREE.Color(colour);
  const core = part(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 4, SIZE * 0.22), standard(base.clone().multiplyScalar(0.45), 1, 0, { emissive: base, emissiveIntensity: 0.05 }));
  const pipMaterial = standard(pips, 0.95, 0, { emissive: 0xffffff, emissiveIntensity: 0.12 });
  die.add(core);

  for (let shell = 1; shell <= SHELLS; shell += 1) {
    const depth = shell / SHELLS;
    const size = SIZE + depth * FUR * 2;
    const material = standard(base.clone().multiplyScalar(0.55 + depth * 0.6), 1, 0, {
      alphaMap: fur,
      alphaTest: 0.15 + depth * 0.7,
      emissive: base,
      emissiveIntensity: 0.06 + depth * 0.1,
    });
    const layer = part(new RoundedBoxGeometry(size, size, size, 3, size * 0.24), material);
    layer.renderOrder = shell;
    die.add(layer);
  }

  FACES.forEach(({ value, normal, up }) => {
    const n = new THREE.Vector3(...normal);
    const u = new THREE.Vector3(...up);
    const r = new THREE.Vector3().crossVectors(u, n);
    PIPS[value].forEach(([across, down]) => {
      const pip = part(new THREE.CylinderGeometry(0.003, 0.003, 0.0012, 18), pipMaterial);
      pip.position.copy(n).multiplyScalar(SIZE / 2 + FUR * 0.6).addScaledVector(r, across * 0.0088).addScaledVector(u, down * 0.0088);
      pip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      die.add(pip);
    });
  });
  return die;
};

const buildFuzzyDice = () => {
  const group = new THREE.Group();
  const swing = new THREE.Group();
  const cord = standard(0xf1f1f1, 0.7);
  const fur = furTexture();
  const loop = part(new THREE.TorusGeometry(0.0075, 0.0012, 8, 24), cord, 0, 0, 0);
  const knot = part(new THREE.SphereGeometry(0.0022, 12, 8), cord, 0, -0.04, 0);
  const lead = part(tube([[0, -0.007, 0], [0.001, -0.022, 0], [0, -0.04, 0]], 0.0008, 12), cord);
  const dice = DICE.map((config) => {
    const hanger = new THREE.Group();
    const die = buildDie(config, fur);
    const strand = part(tube([[0, 0, 0], [config.x * 0.4, -config.drop * 0.4, 0], [config.x, -config.drop + SIZE / 2 + FUR, 0]], 0.0007, 16), cord);
    die.position.set(config.x, -config.drop, 0);
    die.rotation.set(0.3, config.turn, 0.2);
    hanger.position.y = -0.04;
    hanger.add(strand, die);
    swing.add(hanger);
    return { ...config, hanger, die };
  });

  loop.rotation.y = Math.PI / 2;
  swing.add(loop, knot, lead);
  group.add(swing);

  const update = (time) => {
    swing.rotation.z = 0.09 * wave(time, 1.7) + 0.025 * wave(time, 3.3, 1);
    swing.rotation.x = 0.06 * wave(time, 1.3, 0.6);
    dice.forEach(({ hanger, die, phase, turn }) => {
      hanger.rotation.z = 0.05 * wave(time, 2.4, phase);
      die.rotation.y = turn + 0.35 * wave(time, 0.5, phase);
    });
  };

  return { group, update };
};

export default buildFuzzyDice;
