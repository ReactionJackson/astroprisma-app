import * as THREE from "three";
import { TAU, canvasTexture, glow, lathe, part, seeded, standard, wave } from "./kit";

const RIBS = 8;
const POT_HEIGHT = 0.032;
const UP = new THREE.Vector3(0, 1, 0);
const UNIT = new THREE.Vector3(1, 1, 1);

const ribbed = (profile, depth) => {
  const geometry = lathe(profile, 96);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const factor = 1 + depth * Math.cos(Math.atan2(z, x) * RIBS);
    position.setXYZ(index, x * factor, position.getY(index), z * factor);
  }
  geometry.computeVertexNormals();
  return geometry;
};

const column = (radius, height) => {
  const points = [[radius * 0.9, 0]];
  for (let step = 0; step <= 10; step += 1) {
    const angle = (step / 10) * (Math.PI / 2);
    points.push([radius * Math.cos(angle), height - radius + radius * Math.sin(angle)]);
  }
  points.push([0, height]);
  return points;
};

const potTexture = () =>
  canvasTexture(512, 128, (context, width, height) => {
    const random = seeded(77);
    context.fillStyle = "#b45a33";
    context.fillRect(0, 0, width, height);
    for (let speck = 0; speck < 900; speck += 1) {
      context.fillStyle = `rgba(${random() < 0.5 ? "60, 20, 10" : "240, 170, 120"}, ${0.05 + random() * 0.12})`;
      context.fillRect(random() * width, random() * height, 1 + random() * 2, 1 + random() * 2);
    }
    context.fillStyle = "#f2e6c9";
    context.fillRect(0, 36, width, 4);
    context.fillRect(0, 88, width, 4);
    context.fillStyle = "#1f2a44";
    context.fillRect(0, 42, width, 44);
    context.fillStyle = "#f5ecd8";
    for (let star = 0; star < 30; star += 1) {
      const x = random() * width;
      const y = 47 + random() * 34;
      const size = 1 + random() * 2;
      context.fillRect(x - size, y, size * 2 + 1, 1.4);
      context.fillRect(x, y - size, 1.4, size * 2 + 1);
    }
    context.fillStyle = "#e86f9a";
    context.beginPath();
    context.arc(318, 64, 11, 0, TAU);
    context.fill();
    context.strokeStyle = "#f2c14e";
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(318, 64, 21, 5, -0.3, 0, TAU);
    context.stroke();
    context.fillStyle = "#f5ecd8";
    context.font = "bold 24px 'Courier New', monospace";
    context.textAlign = "center";
    context.fillText("STEVE", 236, 72);
  });

const signTexture = () =>
  canvasTexture(128, 64, (context) => {
    context.fillStyle = "#efe6cf";
    context.fillRect(0, 0, 128, 64);
    context.strokeStyle = "#c34a3a";
    context.lineWidth = 4;
    context.strokeRect(4, 4, 120, 56);
    context.fillStyle = "#2a1d14";
    context.font = "bold 22px 'Courier New', monospace";
    context.textAlign = "center";
    context.fillText("DO NOT", 64, 28);
    context.fillText("HUG", 64, 50);
  });

const addSpines = (spines, puffs, base, { radius, height }, random) => {
  const straight = height - radius;
  for (let rib = 0; rib < RIBS; rib += 1) {
    const angle = (rib / RIBS) * TAU;
    for (let level = 0.004; level < height - 0.002; level += 0.0055) {
      const dome = level - straight;
      const reach = (dome > 0 ? Math.sqrt(Math.max(0, radius * radius - dome * dome)) : radius) * 1.07;
      const position = new THREE.Vector3(Math.cos(angle) * reach, level + random() * 0.0015, Math.sin(angle) * reach);
      const direction = new THREE.Vector3(Math.cos(angle) + (random() - 0.5) * 0.5, 0.3 + random() * 0.6, Math.sin(angle) + (random() - 0.5) * 0.5).normalize();
      spines.push(new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromUnitVectors(UP, direction), UNIT).premultiply(base));
      puffs.push(new THREE.Matrix4().makeTranslation(position.x, position.y, position.z).premultiply(base));
    }
  }
};

const buildArm = ({ side, reach, rise, radius }, material, random) => {
  const curve = new THREE.CatmullRomCurve3(
    [
      [0, 0, 0],
      [side * reach * 0.5, 0, 0],
      [side * reach * 0.86, 0.0012, 0],
      [side * reach, 0.0065, 0],
      [side * reach, rise * 0.55, 0],
      [side * reach, rise, 0],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const segments = 48;
  const sides = 48;
  const geometry = new THREE.TubeGeometry(curve, segments, radius, sides);
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let index = 0; index < position.count; index += 1) {
    const bulge = radius * 0.07 * Math.cos(((index % (sides + 1)) / sides) * TAU * RIBS);
    position.setXYZ(index, position.getX(index) + normal.getX(index) * bulge, position.getY(index) + normal.getY(index) * bulge, position.getZ(index) + normal.getZ(index) * bulge);
  }
  geometry.computeVertexNormals();

  const cap = part(ribbed(column(radius, radius).slice(1), 0.07), material, side * reach, rise, 0);
  const frames = curve.computeFrenetFrames(segments, false);
  const spines = [];
  for (let step = 14; step <= segments; step += 3) {
    const centre = curve.getPointAt(step / segments);
    for (let rib = 0; rib < RIBS; rib += 1) {
      const angle = (rib / RIBS) * TAU;
      const out = frames.normals[step].clone().multiplyScalar(-Math.cos(angle)).addScaledVector(frames.binormals[step], Math.sin(angle));
      const spot = centre.clone().addScaledVector(out, radius * 1.07);
      const direction = out.clone().add(new THREE.Vector3((random() - 0.5) * 0.5, 0.4 + random() * 0.4, (random() - 0.5) * 0.5)).normalize();
      spines.push({ spot, direction });
    }
  }
  return { tube: part(geometry, material), cap, spines };
};

const buildSpaceCactus = () => {
  const group = new THREE.Group();
  const random = seeded(4242);
  const green = standard(0x3f8a4a, 0.55, 0, { emissive: 0x0b2a10, emissiveIntensity: 0.4 });
  const potMap = potTexture();
  const arms = [
    { side: -1, lift: 0.017, rise: 0.022, reach: 0.0175, radius: 0.0058, turn: 0.5 },
    { side: 1, lift: 0.027, rise: 0.016, reach: 0.0155, radius: 0.0054, turn: -0.3 },
  ];
  const terracotta = standard(0xb45a33, 0.85);
  const pot = part(
    lathe([
      [0, 0.001],
      [0.019, 0.001],
      [0.0205, 0.004],
      [0.0238, POT_HEIGHT - 0.008],
      [0.0262, POT_HEIGHT - 0.0075],
      [0.0266, POT_HEIGHT],
      [0.0236, POT_HEIGHT],
      [0.0228, POT_HEIGHT - 0.006],
      [0, POT_HEIGHT - 0.006],
    ], 64),
    terracotta,
  );
  const wall = part(new THREE.CylinderGeometry(0.0241, 0.0208, POT_HEIGHT - 0.012, 64, 1, true), standard(0xffffff, 0.85, 0, { map: potMap }), 0, 0.004 + (POT_HEIGHT - 0.012) / 2, 0);
  const saucer = part(
    lathe([
      [0, 0],
      [0.024, 0],
      [0.0258, 0.0035],
      [0.0248, 0.0036],
      [0.022, 0.0012],
      [0, 0.0012],
    ], 64),
    standard(0x9c4a2a, 0.8),
  );
  const soil = part(new THREE.CircleGeometry(0.0228, 40).rotateX(-Math.PI / 2), standard(0x2a1c14, 1), 0, POT_HEIGHT - 0.003, 0);
  const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0016, 0), standard(0xffffff, 0.7), 26);
  const body = part(ribbed(column(0.0108, 0.052), 0.07), green, 0, POT_HEIGHT - 0.004, 0);
  const flower = new THREE.Group();
  const petalGlow = standard(0xff3fa4, 0.4, 0, { emissive: 0xff2d95, emissiveIntensity: 1.8, side: THREE.DoubleSide });
  const innerGlow = standard(0xffb3e0, 0.4, 0, { emissive: 0xff8fd0, emissiveIntensity: 2.2, side: THREE.DoubleSide });
  const petals = [];
  const spines = [];
  const puffs = [];
  const matrix = new THREE.Matrix4();
  const colours = [0xd9d4c7, 0x8c8a86, 0xf2efe6, 0x5a6470, 0xc7b79a];

  for (let index = 0; index < 26; index += 1) {
    const angle = random() * TAU;
    const radius = 0.012 + random() * 0.009;
    matrix.compose(
      new THREE.Vector3(Math.cos(angle) * radius, POT_HEIGHT - 0.0024, Math.sin(angle) * radius),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 3, random() * 3, 0)),
      new THREE.Vector3(1, 0.6 + random() * 0.4, 1),
    );
    pebbles.setMatrixAt(index, matrix);
    pebbles.setColorAt(index, new THREE.Color(colours[index % colours.length]));
  }

  arms.forEach((config) => {
    const arm = new THREE.Group();
    const { tube, cap, spines: armSpines } = buildArm(config, green, random);
    arm.add(tube, cap);
    arm.position.set(0, POT_HEIGHT - 0.004 + config.lift, 0);
    arm.rotation.y = config.turn;
    arm.updateMatrix();
    group.add(arm);
    armSpines.forEach(({ spot, direction }) => {
      spines.push(new THREE.Matrix4().compose(spot, new THREE.Quaternion().setFromUnitVectors(UP, direction), UNIT).premultiply(arm.matrix));
      puffs.push(new THREE.Matrix4().makeTranslation(spot.x, spot.y, spot.z).premultiply(arm.matrix));
    });
  });
  addSpines(spines, puffs, new THREE.Matrix4().makeTranslation(0, POT_HEIGHT - 0.004, 0), { radius: 0.0108, height: 0.052 }, random);

  const spineMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.00028, 0.0042, 4).translate(0, 0.0021, 0), standard(0xf3e9b5, 0.5), spines.length);
  const puffMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0007, 6, 4), standard(0xf7f4ee, 1), puffs.length);
  spines.forEach((item, index) => spineMesh.setMatrixAt(index, item));
  puffs.forEach((item, index) => puffMesh.setMatrixAt(index, item));

  for (let index = 0; index < 14; index += 1) {
    const inner = index >= 8;
    const count = inner ? 6 : 8;
    const angle = ((inner ? index - 8 : index) / count) * TAU + (inner ? 0.3 : 0);
    const hinge = new THREE.Group();
    const petal = part(new THREE.SphereGeometry(1, 12, 8), inner ? innerGlow : petalGlow, 0, 0, inner ? 0.0034 : 0.0052);
    petal.scale.set(inner ? 0.0016 : 0.0023, 0.0006, inner ? 0.0036 : 0.0055);
    hinge.rotation.y = angle;
    hinge.add(petal);
    flower.add(hinge);
    petals.push({ hinge, inner, base: inner ? -0.75 : -0.35 });
  }
  const stamens = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0007, 6, 4), glow("#ffe27a", 3), 9);
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * TAU;
    matrix.makeTranslation(Math.cos(angle) * 0.0012, 0.0022 + (index % 2) * 0.0006, Math.sin(angle) * 0.0012);
    stamens.setMatrixAt(index, matrix);
  }
  flower.add(stamens);
  flower.position.set(0, POT_HEIGHT - 0.004 + 0.0515, 0);

  const stick = part(new THREE.BoxGeometry(0.0022, 0.03, 0.0008), standard(0xc9a46a, 0.8), 0.014, POT_HEIGHT + 0.006, 0.012);
  const sign = part(new THREE.PlaneGeometry(0.016, 0.008), standard(0xffffff, 0.8, 0, { map: signTexture() }), 0.014, POT_HEIGHT + 0.017, 0.0125);
  stick.rotation.z = -0.12;
  sign.rotation.z = -0.12;
  wall.rotation.y = Math.PI;

  group.add(saucer, pot, wall, soil, pebbles, body, spineMesh, puffMesh, flower, stick, sign);
  group.rotation.y = -0.35;

  const update = (time) => {
    const breathe = 0.5 + 0.5 * wave(time, 1.1);
    petalGlow.emissiveIntensity = 1.2 + breathe * 1.4;
    innerGlow.emissiveIntensity = 1.6 + breathe * 1.6;
    petals.forEach(({ hinge, inner, base }) => {
      hinge.rotation.x = base - breathe * (inner ? 0.2 : 0.28);
    });
    flower.rotation.y = time * 0.15;
    flower.rotation.z = 0.05 * wave(time, 0.6);
  };

  return { group, update };
};

export default buildSpaceCactus;
