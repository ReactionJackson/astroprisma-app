import * as THREE from "three";
import { TAU, glass, glow, lathe, part, physical, standard, tube, wave } from "./kit";

const VESSEL_BOTTOM = 0.034;
const VESSEL_TOP = 0.084;
const BLOBS = [
  { size: 0.0052, period: 19, phase: 0, drift: 0.2 },
  { size: 0.0042, period: 23, phase: 2.1, drift: 0.9 },
  { size: 0.0036, period: 16, phase: 4.2, drift: 1.7 },
  { size: 0.0047, period: 27, phase: 1.1, drift: 2.6 },
  { size: 0.003, period: 13, phase: 3.3, drift: 3.9 },
  { size: 0.0024, period: 11, phase: 5.4, drift: 5.1 },
];
const VESSEL = [
  [0.0118, VESSEL_BOTTOM],
  [0.0142, 0.042],
  [0.0172, 0.056],
  [0.0164, 0.066],
  [0.0128, 0.077],
  [0.0098, VESSEL_TOP],
];

const vesselRadius = (height) => {
  const index = VESSEL.findIndex(([, y]) => y >= height);
  if (index <= 0) return VESSEL[0][0];
  const [r0, y0] = VESSEL[index - 1];
  const [r1, y1] = VESSEL[index];
  return r0 + ((r1 - r0) * (height - y0)) / (y1 - y0);
};

const buildBase = (metal) => {
  const base = new THREE.Group();
  const shell = part(
    lathe([
      [0, 0],
      [0.0238, 0],
      [0.0242, 0.0016],
      [0.0236, 0.0034],
      [0.0206, 0.012],
      [0.0172, 0.022],
      [0.0136, 0.0312],
      [0.0128, 0.0334],
      [0.0122, 0.035],
      [0, 0.035],
    ], 64),
    metal,
  );
  const foot = part(new THREE.TorusGeometry(0.0236, 0.0011, 8, 64).rotateX(Math.PI / 2), standard(0x111111, 0.6), 0, 0.0012, 0);
  const stars = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0013, 5), glow("#ffb36b", 2.4), 9);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const unit = new THREE.Vector3(1, 1, 1);

  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * TAU;
    const radius = 0.0185;
    const tilt = new THREE.Euler(-0.42, angle, 0, "YXZ");
    quaternion.setFromEuler(tilt);
    matrix.compose(new THREE.Vector3(Math.sin(angle) * radius, 0.0158, Math.cos(angle) * radius), quaternion, unit);
    stars.setMatrixAt(index, matrix);
  }
  base.add(shell, foot, stars);
  return base;
};

const buildCap = (metal) =>
  part(
    lathe([
      [0, 0.0995],
      [0.0035, 0.0995],
      [0.0042, 0.098],
      [0.0098, 0.0852],
      [0.0104, VESSEL_TOP],
      [0, VESSEL_TOP],
    ], 48),
    metal,
  );

const buildLavaLamp = () => {
  const group = new THREE.Group();
  const metal = standard(0xb87333, 0.28, 1);
  const liquid = physical(0x7a1fa8, 0.1, { transparent: true, opacity: 0.62, emissive: 0x3a0a5c, emissiveIntensity: 0.6, depthWrite: false });
  const wax = standard(0xff5a1f, 0.4, 0, { emissive: 0xff3d14, emissiveIntensity: 1.6 });
  const fluid = part(lathe(VESSEL.map(([r, y]) => [r - 0.0009, y]), 48), liquid);
  const vessel = part(lathe(VESSEL, 48), glass(0.12));
  const pool = part(new THREE.SphereGeometry(0.0105, 24, 12), wax, 0, VESSEL_BOTTOM + 0.0012, 0);
  const coil = part(new THREE.TorusGeometry(0.006, 0.0008, 6, 24).rotateX(Math.PI / 2), glow("#ffd27a", 3), 0, VESSEL_BOTTOM + 0.0004, 0);
  const light = new THREE.PointLight(0xff6a3a, 0.08, 0.6, 2);
  const blobs = BLOBS.map((config) => ({ ...config, mesh: part(new THREE.SphereGeometry(1, 20, 14), wax) }));
  const cord = part(
    tube([
      [0, 0.002, -0.022],
      [0, 0.0012, -0.04],
      [0.008, -0.001, -0.07],
      [0.004, -0.02, -0.09],
    ], 0.0012, 24),
    standard(0x1a1a1a, 0.55),
  );
  const switchBox = part(new THREE.BoxGeometry(0.006, 0.003, 0.01), standard(0x2a2a2a, 0.4), 0.0005, 0.0013, -0.05);
  const rocker = part(new THREE.BoxGeometry(0.003, 0.0012, 0.005), standard(0xd23a2a, 0.35), 0.0005, 0.0032, -0.05);

  pool.scale.set(1, 0.32, 1);
  rocker.rotation.x = 0.25;
  light.position.set(0, 0.06, 0);
  vessel.renderOrder = 2;
  fluid.renderOrder = 1;
  blobs.forEach(({ mesh }) => group.add(mesh));
  group.add(buildBase(metal), buildCap(metal), fluid, vessel, pool, coil, light, cord, switchBox, rocker);

  const update = (time) => {
    let heat = 0;
    blobs.forEach(({ mesh, size, period, phase, drift }) => {
      const cycle = (time / period + phase / TAU) % 1;
      const rise = 0.5 - 0.5 * Math.cos(cycle * TAU);
      const speed = Math.abs(Math.sin(cycle * TAU));
      const height = VESSEL_BOTTOM + 0.004 + rise * (VESSEL_TOP - VESSEL_BOTTOM - 0.012);
      const room = Math.max(0, vesselRadius(height) - size * 1.25 - 0.001);
      const angle = drift + time * 0.05;
      const wobble = 1 + 0.08 * wave(time, 1.3, phase);
      mesh.position.set(Math.cos(angle) * room * 0.55, height, Math.sin(angle) * room * 0.55);
      mesh.scale.set(size * wobble, size * (1 + speed * 0.55) / wobble, size * wobble);
      heat += rise;
    });
    pool.scale.y = 0.3 + 0.06 * wave(time, 0.7);
    light.intensity = 0.06 + 0.03 * (heat / blobs.length) + 0.01 * wave(time, 3.1);
  };

  return { group, update };
};

export default buildLavaLamp;
