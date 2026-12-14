import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TAU, canvasTexture, dotTexture, glass, glow, part, physical, seeded, standard, tube, wave } from "./kit";

const WIDTH = 0.18;
const HEIGHT = 0.1;
const DEPTH = 0.085;
const BASE = 0.008;
const WATER = BASE + 0.082;
const INSIDE = { x: WIDTH / 2 - 0.012, y0: BASE + 0.024, y1: WATER - 0.01, z: DEPTH / 2 - 0.012 };
const BUBBLES = 28;
const GRAVEL = 760;
const FISH = [
  { colour: "#ff8a1e", fin: "#ffd9a8", length: 0.017, speed: 0.33, phase: 0, path: [0.92, 0.55, 0.7], stripes: null },
  { colour: "#2fd4ff", fin: "#bff4ff", length: 0.011, speed: 0.52, phase: 2.2, path: [0.85, 0.75, 0.9], stripes: "#ff2f5a" },
  { colour: "#b45cff", fin: "#ffb3f2", length: 0.014, speed: 0.4, phase: 4.1, path: [0.7, 0.4, 0.8], stripes: "#ffe14d", glowing: true },
];

const posterTexture = () =>
  canvasTexture(512, 256, (context, width, height) => {
    const random = seeded(909);
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0b1440");
    sky.addColorStop(1, "#1d4f7a");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    [
      ["rgba(255, 80, 180, 0.35)", 140, 90, 120],
      ["rgba(80, 200, 255, 0.3)", 360, 120, 150],
      ["rgba(160, 90, 255, 0.3)", 260, 60, 90],
    ].forEach(([colour, x, y, radius]) => {
      const cloud = context.createRadialGradient(x, y, 0, x, y, radius);
      cloud.addColorStop(0, colour);
      cloud.addColorStop(1, "rgba(0, 0, 0, 0)");
      context.fillStyle = cloud;
      context.fillRect(0, 0, width, height);
    });
    for (let star = 0; star < 160; star += 1) {
      context.fillStyle = `rgba(255, 255, 255, ${0.3 + random() * 0.7})`;
      context.fillRect(random() * width, random() * height * 0.8, 1 + random() * 1.5, 1 + random() * 1.5);
    }
    context.fillStyle = "#e9c46a";
    context.beginPath();
    context.arc(400, 70, 26, 0, TAU);
    context.fill();
    context.strokeStyle = "rgba(255, 230, 170, 0.8)";
    context.lineWidth = 4;
    context.beginPath();
    context.ellipse(400, 70, 46, 10, -0.25, 0, TAU);
    context.stroke();
    context.fillStyle = "#14334f";
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 16) context.lineTo(x, height - 40 - 22 * Math.sin(x / 50) - random() * 10);
    context.lineTo(width, height);
    context.fill();
  });

const thermometerTexture = () =>
  canvasTexture(64, 160, (context) => {
    context.fillStyle = "#0d0d0d";
    context.fillRect(0, 0, 64, 160);
    ["34", "30", "26", "22", "18"].forEach((label, index) => {
      const y = 20 + index * 30;
      context.fillStyle = index === 2 ? "#5dff7a" : "#2c3b2f";
      context.fillRect(8, y - 10, 48, 20);
      context.fillStyle = index === 2 ? "#06140a" : "#58705c";
      context.font = "bold 16px 'Courier New', monospace";
      context.fillText(`${label}°`, 14, y + 5);
    });
  });

const fishTexture = ({ colour, stripes }) =>
  canvasTexture(128, 64, (context) => {
    const shade = context.createLinearGradient(0, 0, 0, 64);
    shade.addColorStop(0, colour);
    shade.addColorStop(0.6, colour);
    shade.addColorStop(1, "#ffffff");
    context.fillStyle = shade;
    context.fillRect(0, 0, 128, 64);
    if (stripes) {
      context.fillStyle = stripes;
      context.fillRect(0, 26, 128, 10);
    }
    context.strokeStyle = "rgba(0, 0, 0, 0.12)";
    for (let x = 0; x < 128; x += 7) {
      for (let y = 0; y < 64; y += 7) {
        context.beginPath();
        context.arc(x + (y % 14 ? 3.5 : 0), y, 4, 0, Math.PI);
        context.stroke();
      }
    }
  });

const finShape = (points) => {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  points.slice(1).forEach((point) => shape.lineTo(...point));
  return new THREE.ShapeGeometry(shape);
};

const buildFish = (config) => {
  const { colour, fin, length, glowing } = config;
  const fish = new THREE.Group();
  const finMaterial = standard(fin, 0.5, 0, { transparent: true, opacity: 0.75, side: THREE.DoubleSide, emissive: glowing ? fin : 0x000000, emissiveIntensity: 0.6 });
  const body = part(
    new THREE.SphereGeometry(1, 24, 16),
    physical(0xffffff, 0.3, { map: fishTexture(config), clearcoat: 0.8, emissive: glowing ? colour : 0x000000, emissiveIntensity: glowing ? 0.5 : 0 }),
  );
  const tail = new THREE.Group();
  const tailFin = part(finShape([[0, 0], [-0.9, 0.55], [-0.7, 0], [-0.9, -0.55]]), finMaterial);
  const dorsal = part(finShape([[0.25, 0], [-0.1, 0.5], [-0.45, 0.05]]), finMaterial, 0, 0.32, 0);
  const belly = part(finShape([[0.1, 0], [-0.2, -0.3], [-0.4, -0.02]]), finMaterial, 0, -0.3, 0);
  const eyeWhite = standard(0xffffff, 0.2);
  const pupil = physical(0x050505, 0.05, { clearcoat: 1 });

  body.scale.set(0.5, 0.33, 0.2);
  tailFin.scale.setScalar(0.55);
  tail.position.x = -0.45;
  tail.add(tailFin);
  [-1, 1].forEach((side) => {
    const eye = part(new THREE.SphereGeometry(0.075, 10, 8), eyeWhite, 0.32, 0.07, side * 0.12);
    const dot = part(new THREE.SphereGeometry(0.045, 8, 6), pupil, 0.35, 0.075, side * 0.165);
    const pectoral = part(finShape([[0, 0], [-0.22, 0.1], [-0.2, -0.08]]), finMaterial, 0.12, -0.08, side * 0.18);
    pectoral.rotation.y = side * 0.5;
    fish.add(eye, dot, pectoral);
  });
  fish.add(body, tail, dorsal, belly);
  fish.scale.setScalar(length);
  return { fish, tail };
};

const buildPlant = (random, x, z, height, colour) => {
  const plant = new THREE.Group();
  const material = standard(colour, 0.6, 0, { side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.12 });
  const joints = [];
  const segments = 6;
  const blades = 3 + Math.floor(random() * 2);

  for (let blade = 0; blade < blades; blade += 1) {
    let parent = new THREE.Group();
    parent.rotation.set((random() - 0.5) * 0.5, random() * TAU, (random() - 0.5) * 0.5);
    plant.add(parent);
    for (let segment = 0; segment < segments; segment += 1) {
      const step = (height / segments) * (0.8 + random() * 0.4);
      const width = 0.0042 * (1 - segment / (segments + 1));
      const leaf = part(new THREE.PlaneGeometry(width, step * 1.08).translate(0, step / 2, 0), material);
      const joint = new THREE.Group();
      joint.add(leaf);
      joint.position.y = segment ? height / segments : 0;
      parent.add(joint);
      joints.push({ joint, phase: random() * TAU, depth: segment });
      parent = joint;
    }
  }
  plant.position.set(x, BASE + 0.016, z);
  return { plant, joints };
};

const buildRocket = () => {
  const rocket = new THREE.Group();
  const hull = standard(0xd8dde4, 0.35, 0.6);
  const red = standard(0xd6402e, 0.45, 0.2);
  rocket.add(
    part(new THREE.CylinderGeometry(0.0055, 0.0055, 0.022, 20), hull),
    part(new THREE.ConeGeometry(0.0055, 0.011, 20), red, 0, 0.0165, 0),
    part(new THREE.TorusGeometry(0.0026, 0.0007, 6, 16), standard(0xb08d57, 0.4, 1), 0, 0.003, 0.0054),
    part(new THREE.CircleGeometry(0.0024, 16), glow("#7ff6ff", 2.2), 0, 0.003, 0.0058),
  );
  const finPaint = standard(0xd6402e, 0.45, 0.2, { side: THREE.DoubleSide });
  [0, 1, 2].forEach((index) => {
    const fin = part(finShape([[0, 0], [0.007, -0.006], [0.007, -0.011], [0, -0.006]]), finPaint, 0, -0.005, 0);
    const holder = new THREE.Group();
    fin.position.x = 0.005;
    holder.rotation.y = (index / 3) * TAU;
    holder.add(fin);
    rocket.add(holder);
  });
  rocket.position.set(0.034, BASE + 0.024, -0.006);
  rocket.rotation.set(0.2, -0.6, -0.95);
  return rocket;
};

const buildGravel = (random) => {
  const gravel = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0021, 1), standard(0xffffff, 0.6), GRAVEL);
  const palette = [0xe8d8b0, 0xc9b48a, 0x9fd6ff, 0xff9ec8, 0xf4f1ea, 0x6c7a8c, 0xb7a3ff];
  const matrix = new THREE.Matrix4();

  for (let index = 0; index < GRAVEL; index += 1) {
    const x = (random() - 0.5) * (WIDTH - 0.012);
    const z = (random() - 0.5) * (DEPTH - 0.012);
    const slope = 0.008 + ((DEPTH / 2 - z) / DEPTH) * 0.01;
    matrix.compose(
      new THREE.Vector3(x, BASE + 0.003 + random() * slope, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6)),
      new THREE.Vector3(1, 0.7, 1).multiplyScalar(0.7 + random() * 0.6),
    );
    gravel.setMatrixAt(index, matrix);
    gravel.setColorAt(index, new THREE.Color(palette[Math.floor(random() * palette.length)]));
  }
  return gravel;
};

const buildCabinet = () => {
  const cabinet = new THREE.Group();
  const black = physical(0x101114, 0.35, { clearcoat: 0.6 });
  const base = part(new RoundedBoxGeometry(WIDTH + 0.006, BASE, DEPTH + 0.006, 3, 0.0015), black, 0, BASE / 2, 0);
  const lid = part(new RoundedBoxGeometry(WIDTH + 0.006, 0.009, DEPTH + 0.006, 3, 0.0018), black, 0, HEIGHT + 0.0045, 0);
  const hatch = part(new THREE.BoxGeometry(0.04, 0.0012, 0.026), physical(0x1d1f24, 0.4, { clearcoat: 0.6 }), -0.05, HEIGHT + 0.0095, 0.012);
  const handle = part(new THREE.BoxGeometry(0.012, 0.0016, 0.003), standard(0x8a8f99, 0.3, 1), -0.05, HEIGHT + 0.0105, 0.026);
  const strip = part(new THREE.BoxGeometry(WIDTH - 0.02, 0.0018, 0.006), glow("#8ff3ff", 2.4), 0, HEIGHT - 0.0012, 0.012);
  const badge = part(
    new THREE.PlaneGeometry(0.05, 0.0055),
    standard(0xffffff, 0.4, 0, {
      map: canvasTexture(256, 28, (context) => {
        context.fillStyle = "#101114";
        context.fillRect(0, 0, 256, 28);
        context.fillStyle = "#c9ccd1";
        context.font = "bold 18px 'Courier New', monospace";
        context.textAlign = "center";
        context.fillText("ASTRO-MART AQUATICS", 128, 20);
      }),
    }),
    0,
    BASE / 2,
    DEPTH / 2 + 0.0032,
  );
  const corners = [-1, 1].flatMap((sideX) =>
    [-1, 1].map((sideZ) => part(new THREE.BoxGeometry(0.003, HEIGHT - BASE, 0.003), black, sideX * (WIDTH / 2), BASE + (HEIGHT - BASE) / 2, sideZ * (DEPTH / 2))),
  );
  cabinet.add(base, lid, hatch, handle, strip, badge, ...corners);
  return cabinet;
};

const buildFilter = () => {
  const filter = new THREE.Group();
  const black = standard(0x15171a, 0.5);
  filter.add(
    part(new THREE.BoxGeometry(0.018, 0.05, 0.012), black, 0, 0.025, 0),
    part(new THREE.BoxGeometry(0.014, 0.002, 0.0004), standard(0x2a2d33, 0.6), 0, 0.015, 0.0062),
    part(new THREE.BoxGeometry(0.014, 0.002, 0.0004), standard(0x2a2d33, 0.6), 0, 0.02, 0.0062),
    part(new THREE.BoxGeometry(0.014, 0.002, 0.0004), standard(0x2a2d33, 0.6), 0, 0.025, 0.0062),
    part(tube([[0.004, 0.05, 0], [0.004, 0.058, 0.004], [0.004, 0.056, 0.012]], 0.0016, 12), black),
  );
  filter.position.set(-WIDTH / 2 + 0.014, BASE + 0.03, -DEPTH / 2 + 0.009);
  return filter;
};

const buildFishTank = () => {
  const group = new THREE.Group();
  const random = seeded(31337);
  const water = part(
    new THREE.BoxGeometry(WIDTH - 0.003, WATER - BASE, DEPTH - 0.003),
    physical(0x3ec6e0, 0.1, { transparent: true, opacity: 0.16, emissive: 0x0c4a5a, emissiveIntensity: 0.5, depthWrite: false }),
    0,
    BASE + (WATER - BASE) / 2,
    0,
  );
  const surfaceGeometry = new THREE.PlaneGeometry(WIDTH - 0.003, DEPTH - 0.003, 24, 12).rotateX(-Math.PI / 2);
  const surface = part(surfaceGeometry, physical(0x9ff1ff, 0.05, { transparent: true, opacity: 0.35, clearcoat: 1, envMapIntensity: 3, depthWrite: false }), 0, WATER, 0);
  const pane = part(new THREE.BoxGeometry(WIDTH, HEIGHT - BASE, DEPTH), glass(0.1), 0, BASE + (HEIGHT - BASE) / 2, 0);
  const posterMap = posterTexture();
  const poster = part(new THREE.PlaneGeometry(WIDTH - 0.004, HEIGHT - BASE - 0.004), standard(0xffffff, 0.9, 0, { map: posterMap, emissive: 0xffffff, emissiveMap: posterMap, emissiveIntensity: 0.35 }), 0, BASE + (HEIGHT - BASE) / 2, -DEPTH / 2 + 0.0012);
  const thermometer = part(new THREE.PlaneGeometry(0.008, 0.02), standard(0xffffff, 0.5, 0, { map: thermometerTexture() }), WIDTH / 2 - 0.012, BASE + 0.05, DEPTH / 2 + 0.0006);
  const stone = part(new THREE.CylinderGeometry(0.0035, 0.004, 0.004, 12), standard(0x4a6b8c, 0.95), WIDTH / 2 - 0.022, BASE + 0.016, -DEPTH / 2 + 0.014);
  const hose = part(tube([[WIDTH / 2 - 0.022, BASE + 0.017, -DEPTH / 2 + 0.014], [WIDTH / 2 - 0.016, BASE + 0.03, -DEPTH / 2 + 0.006], [WIDTH / 2 - 0.014, HEIGHT - 0.004, -DEPTH / 2 + 0.005]], 0.0008, 20), standard(0xcfe8e0, 0.3, 0, { transparent: true, opacity: 0.6 }));
  const bubbleMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), physical(0xeaffff, 0.05, { transparent: true, opacity: 0.55, clearcoat: 1, envMapIntensity: 3 }), BUBBLES);
  const bubbles = Array.from({ length: BUBBLES }, (_, index) => ({ offset: index / BUBBLES, size: 0.0007 + random() * 0.0009, sway: random() * TAU, rocket: index % 4 === 0 }));
  const fish = FISH.map((config) => ({ ...config, ...buildFish(config) }));
  const plants = [
    buildPlant(random, -0.06, -0.022, 0.06, 0x3fbf5a),
    buildPlant(random, -0.044, -0.03, 0.045, 0x2e9e6a),
    buildPlant(random, 0.058, -0.026, 0.055, 0x6ad36b),
    buildPlant(random, 0.01, -0.032, 0.035, 0x9b5cff),
  ];
  const light = new THREE.PointLight(0x7fe9ff, 0.05, 0.45, 2);
  const flakes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 90 }, () => [(random() - 0.5) * WIDTH * 0.9, BASE + 0.02 + random() * 0.06, (random() - 0.5) * DEPTH * 0.8]).flat(), 3)),
    new THREE.PointsMaterial({ map: dotTexture(), color: 0xbff8ff, size: 0.0014, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  const matrix = new THREE.Matrix4();
  const scratch = new THREE.Vector3();
  const position = surfaceGeometry.attributes.position;

  light.position.set(0, HEIGHT - 0.01, 0);
  water.renderOrder = 1;
  surface.renderOrder = 2;
  pane.renderOrder = 3;
  fish.forEach(({ fish: body }) => group.add(body));
  plants.forEach(({ plant }) => group.add(plant));
  group.add(buildCabinet(), buildFilter(), buildGravel(random), buildRocket(), poster, water, surface, pane, thermometer, stone, hose, bubbleMesh, light, flakes);

  const update = (time) => {
    fish.forEach(({ fish: body, tail, speed, phase, path }) => {
      const at = (offset) => {
        const moment = time * speed + phase + offset;
        return scratch.set(
          Math.sin(moment) * INSIDE.x * path[0],
          INSIDE.y0 + (0.5 + 0.5 * Math.sin(moment * 0.7 + 1.3) * path[1]) * (INSIDE.y1 - INSIDE.y0),
          Math.sin(moment * 1.6 + 0.4) * INSIDE.z * path[2],
        );
      };
      body.position.copy(at(0));
      body.lookAt(group.localToWorld(at(0.06).clone()));
      body.rotateY(-Math.PI / 2);
      tail.rotation.y = 0.55 * Math.sin(time * (9 + speed * 6) + phase);
    });

    plants.forEach(({ joints }) => {
      joints.forEach(({ joint, phase, depth }) => {
        joint.rotation.z = 0.12 * wave(time, 0.9, phase + depth * 0.5);
        joint.rotation.x = 0.07 * wave(time, 0.7, phase * 1.3 + depth * 0.4);
      });
    });

    bubbles.forEach(({ offset, size, sway, rocket }, index) => {
      const rise = (time * (rocket ? 0.22 : 0.35) + offset) % 1;
      const startX = rocket ? 0.036 : WIDTH / 2 - 0.022;
      const startZ = rocket ? 0.002 : -DEPTH / 2 + 0.014;
      const startY = rocket ? BASE + 0.03 : BASE + 0.018;
      matrix.compose(
        scratch.set(startX + 0.002 * Math.sin(time * 6 + sway + rise * 9), startY + rise * (WATER - startY), startZ + 0.0015 * Math.cos(time * 5 + sway)),
        new THREE.Quaternion(),
        new THREE.Vector3(1, 1, 1).multiplyScalar(size * (0.7 + rise * 0.6)),
      );
      bubbleMesh.setMatrixAt(index, matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;

    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      position.setY(index, 0.0006 * Math.sin(x * 160 + time * 2.4) + 0.0004 * Math.sin(z * 220 - time * 3.1));
    }
    position.needsUpdate = true;
    surfaceGeometry.computeVertexNormals();
    flakes.rotation.y = time * 0.02;
    light.intensity = 0.045 + 0.008 * wave(time, 2.3);
  };

  return { group, update };
};

export default buildFishTank;
