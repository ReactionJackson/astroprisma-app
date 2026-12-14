import * as THREE from "three";
import { TAU, canvasTexture, dotTexture, glass, glow, lathe, part, physical, seeded, standard, wave } from "./kit";

const BASE_HEIGHT = 0.016;
const RADIUS = 0.029;
const CENTRE = BASE_HEIGHT + RADIUS - 0.006;
const FLAKES = 220;
const GROUND = BASE_HEIGHT + 0.004;
const GROUND_RADIUS = Math.sqrt(RADIUS ** 2 - (CENTRE - GROUND) ** 2) - 0.0012;

const woodTexture = () =>
  canvasTexture(256, 64, (context, width, height) => {
    const random = seeded(12);
    context.fillStyle = "#4a2716";
    context.fillRect(0, 0, width, height);
    for (let line = 0; line < 60; line += 1) {
      const y = random() * height;
      context.strokeStyle = `rgba(${random() < 0.5 ? "20, 8, 2" : "120, 66, 34"}, ${0.15 + random() * 0.25})`;
      context.lineWidth = 0.5 + random() * 1.5;
      context.beginPath();
      context.moveTo(0, y);
      for (let x = 0; x <= width; x += 16) context.lineTo(x, y + Math.sin(x / 30 + line) * 2);
      context.stroke();
    }
  });

const plaqueTexture = () =>
  canvasTexture(256, 64, (context) => {
    const metal = context.createLinearGradient(0, 0, 0, 64);
    metal.addColorStop(0, "#f0d58a");
    metal.addColorStop(0.5, "#b8913f");
    metal.addColorStop(1, "#e2c070");
    context.fillStyle = metal;
    context.fillRect(0, 0, 256, 64);
    context.strokeStyle = "#6b4f1c";
    context.lineWidth = 3;
    context.strokeRect(5, 5, 246, 54);
    context.fillStyle = "#3d2a0c";
    context.font = "bold 22px Georgia, serif";
    context.textAlign = "center";
    context.fillText("WISH YOU WERE HERE", 128, 30, 226);
    context.font = "14px Georgia, serif";
    context.fillText("OUTPOST 9 · SOMEWHERE COLD", 128, 50, 226);
  });

const buildPine = (x, z, scale) => {
  const pine = new THREE.Group();
  const needles = standard(0x1f5a3a, 0.8);
  const snow = standard(0xf4f8ff, 0.6);
  pine.add(part(new THREE.CylinderGeometry(0.0006, 0.0008, 0.003, 6), standard(0x4a2c1a, 0.9), 0, 0.0015, 0));
  [0, 1, 2].forEach((tier) => {
    const radius = 0.0042 - tier * 0.0011;
    const y = 0.003 + tier * 0.0034;
    pine.add(part(new THREE.ConeGeometry(radius, 0.0052, 10), needles, 0, y + 0.0026, 0));
    pine.add(part(new THREE.ConeGeometry(radius * 0.72, 0.0022, 10), snow, 0, y + 0.0042, 0));
  });
  pine.position.set(x, GROUND, z);
  pine.scale.setScalar(scale);
  return pine;
};

const buildOutpost = () => {
  const outpost = new THREE.Group();
  const white = standard(0xe9eef5, 0.45, 0.3);
  const dome = part(new THREE.SphereGeometry(0.0072, 24, 12, 0, TAU, 0, Math.PI / 2), white);
  const ring = part(new THREE.TorusGeometry(0.0072, 0.0005, 6, 32).rotateX(Math.PI / 2), standard(0x8a96a8, 0.4, 0.8), 0, 0.0004, 0);
  const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0016, 0.0011, 0.0004), glow("#ffc86b", 2.6), 5);
  const door = part(new THREE.BoxGeometry(0.0028, 0.0036, 0.0012), standard(0x30353f, 0.5, 0.4), 0, 0.0018, 0.0068);
  const doorLight = part(new THREE.SphereGeometry(0.0004, 6, 4), glow("#7ff6ff", 3), 0, 0.0041, 0.0072);
  const matrix = new THREE.Matrix4();

  for (let index = 0; index < 5; index += 1) {
    const angle = 0.7 + index * 0.55;
    const position = new THREE.Vector3(Math.sin(angle) * 0.0068, 0.003, Math.cos(angle) * 0.0068);
    matrix.lookAt(position.clone().multiplyScalar(2), position, new THREE.Vector3(0, 1, 0));
    matrix.setPosition(position);
    windows.setMatrixAt(index, matrix);
  }
  outpost.add(dome, ring, windows, door, doorLight);
  outpost.position.set(-0.004, GROUND, -0.002);
  outpost.rotation.y = 0.35;
  return outpost;
};

const buildMast = () => {
  const mast = new THREE.Group();
  const steel = standard(0xa9b1bd, 0.35, 0.9);
  const beacon = glow("#ff3b2f", 4);
  mast.add(part(new THREE.CylinderGeometry(0.0003, 0.0005, 0.02, 6), steel, 0, 0.01, 0));
  [0.006, 0.011, 0.016].forEach((y) => mast.add(part(new THREE.BoxGeometry(0.004 - y * 0.12, 0.0003, 0.0003), steel, 0, y, 0)));
  const dish = part(new THREE.SphereGeometry(0.0022, 12, 6, 0, TAU, 0, Math.PI / 2.4), standard(0xdfe4ea, 0.4, 0.5, { side: THREE.DoubleSide }), 0.0016, 0.013, 0);
  dish.rotation.z = -1.1;
  const light = part(new THREE.SphereGeometry(0.0007, 8, 6), beacon, 0, 0.0204, 0);
  mast.add(dish, light);
  mast.position.set(0.009, GROUND, -0.008);
  return { mast, beacon };
};

const buildAstronaut = () => {
  const astronaut = new THREE.Group();
  const suit = standard(0xf3f3f0, 0.6);
  astronaut.add(
    part(new THREE.CapsuleGeometry(0.0013, 0.0022, 4, 8), suit, 0, 0.0032, 0),
    part(new THREE.SphereGeometry(0.0014, 12, 8), suit, 0, 0.0062, 0),
    part(new THREE.SphereGeometry(0.0009, 10, 6, 0, Math.PI), physical(0xffb02e, 0.05, { metalness: 1, clearcoat: 1 }), 0, 0.0063, 0.0007),
    part(new THREE.BoxGeometry(0.0018, 0.0024, 0.0012), standard(0xc9ccd1, 0.5), 0, 0.0036, -0.0014),
  );
  [-1, 1].forEach((side) => {
    const arm = part(new THREE.CapsuleGeometry(0.0004, 0.0018, 3, 6), suit, side * 0.0017, 0.0036, 0);
    arm.rotation.z = side * (side < 0 ? 0.4 : 2.4);
    astronaut.add(arm, part(new THREE.CapsuleGeometry(0.00045, 0.0015, 3, 6), suit, side * 0.0006, 0.0011, 0));
  });
  astronaut.position.set(0.011, GROUND, 0.008);
  astronaut.rotation.y = -0.6;
  return astronaut;
};

const buildGround = () => {
  const geometry = new THREE.CircleGeometry(GROUND_RADIUS, 40).rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const edge = Math.hypot(x, z) / GROUND_RADIUS;
    position.setY(index, 0.0022 * (1 - edge * edge) + 0.0006 * Math.sin(x * 900) * Math.cos(z * 700));
  }
  geometry.computeVertexNormals();
  return part(geometry, standard(0xf7faff, 0.7, 0, { emissive: 0x8fa8c8, emissiveIntensity: 0.15 }), 0, GROUND - 0.002, 0);
};

const buildSnowGlobe = () => {
  const group = new THREE.Group();
  const random = seeded(2024);
  const wood = standard(0xffffff, 0.5, 0, { map: woodTexture() });
  const brass = standard(0xc9a24f, 0.25, 1);
  const base = part(
    lathe([
      [0, 0],
      [0.0285, 0],
      [0.0292, 0.0018],
      [0.0282, 0.004],
      [0.0262, 0.0115],
      [0.0236, BASE_HEIGHT - 0.0012],
      [0.0236, BASE_HEIGHT],
      [0, BASE_HEIGHT],
    ], 64),
    wood,
  );
  const collar = part(new THREE.TorusGeometry(0.0232, 0.0013, 10, 64).rotateX(Math.PI / 2), brass, 0, BASE_HEIGHT, 0);
  const plaque = part(new THREE.PlaneGeometry(0.022, 0.0055), standard(0xffffff, 0.3, 0.6, { map: plaqueTexture() }), 0, 0.0085, 0.0272);
  const water = part(new THREE.SphereGeometry(RADIUS - 0.0008, 40, 24), physical(0xd9f0ff, 0.05, { transparent: true, opacity: 0.08, depthWrite: false }), 0, CENTRE, 0);
  const sphere = part(new THREE.SphereGeometry(RADIUS, 48, 32), glass(0.14, 0xf2f8ff), 0, CENTRE, 0);
  const { mast, beacon } = buildMast();
  const snowGeometry = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(FLAKES * 3);
  const flakes = Array.from({ length: FLAKES }, () => ({
    angle: random() * TAU,
    radius: Math.sqrt(random()) * (RADIUS - 0.004),
    height: random(),
    spin: 0.4 + random() * 0.9,
    fall: 0.05 + random() * 0.08,
    wobble: random() * TAU,
  }));
  const snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ map: dotTexture(), color: 0xffffff, size: 0.0011, transparent: true, opacity: 0.95, depthWrite: false }));

  plaque.rotation.x = -0.12;
  snowGeometry.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  water.renderOrder = 1;
  snow.renderOrder = 2;
  sphere.renderOrder = 3;
  group.add(
    base,
    collar,
    plaque,
    buildGround(),
    buildOutpost(),
    mast,
    buildAstronaut(),
    buildPine(-0.014, 0.008, 1),
    buildPine(-0.017, -0.004, 0.8),
    buildPine(0.016, -0.002, 0.7),
    water,
    snow,
    sphere,
  );

  const update = (time) => {
    const top = CENTRE + RADIUS - 0.003;
    flakes.forEach(({ angle, radius, height, spin, fall, wobble }, index) => {
      const level = 1 - ((height + time * fall) % 1);
      const y = GROUND + 0.002 + level * (top - GROUND - 0.002);
      const swirl = angle + time * spin * (1.2 - radius / RADIUS);
      const lift = y - CENTRE;
      const room = Math.sqrt(Math.max(0, (RADIUS - 0.003) ** 2 - lift * lift));
      const reach = Math.min(radius + 0.0015 * Math.sin(time * 1.7 + wobble), room);
      snowPositions[index * 3] = Math.cos(swirl) * reach;
      snowPositions[index * 3 + 1] = y;
      snowPositions[index * 3 + 2] = Math.sin(swirl) * reach;
    });
    snowGeometry.attributes.position.needsUpdate = true;
    beacon.color.setRGB(4 * Math.max(0, wave(time, 3.2)) ** 6, 0.2 * Math.max(0, wave(time, 3.2)) ** 6, 0.2 * Math.max(0, wave(time, 3.2)) ** 6);
  };

  update(0);
  snowGeometry.computeBoundingSphere();
  return { group, update };
};

export default buildSnowGlobe;
