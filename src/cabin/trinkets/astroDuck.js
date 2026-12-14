import * as THREE from "three";
import { ease, glass, glow, part, physical, standard, wave } from "./kit";

const LOOK_EVERY = 11;
const LOOK_FOR = 3.2;
const BEACON = new THREE.Color(1, 0.2, 0.15);

const shapeBody = () => {
  const geometry = new THREE.SphereGeometry(0.02, 40, 28);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    let x = position.getX(index) * 1.22;
    let y = position.getY(index) * 0.78;
    const z = position.getZ(index);
    if (x < -0.008 && y > -0.004) {
      const back = (-0.008 - x) / 0.017;
      y += back * back * 0.012;
      x -= back * 0.002;
    }
    if (y < -0.011) y = -0.011 + (y + 0.011) * 0.25;
    position.setXYZ(index, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
};

const buildHead = (rubber) => {
  const head = new THREE.Group();
  const beak = standard(0xff7a00, 0.4, 0, { emissive: 0x401800, emissiveIntensity: 0.3 });
  const black = physical(0x050505, 0.05, { clearcoat: 1 });
  const shine = glow("#ffffff", 1.6);
  const upper = part(new THREE.SphereGeometry(0.0072, 20, 12), beak, 0.0122, -0.0016, 0);
  const lower = part(new THREE.SphereGeometry(0.0062, 20, 12), beak, 0.0112, -0.0042, 0);
  const tuft = part(new THREE.ConeGeometry(0.0018, 0.0055, 8), rubber, -0.001, 0.0138, 0);

  upper.scale.set(1.25, 0.42, 1);
  lower.scale.set(1.05, 0.32, 0.85);
  tuft.rotation.z = 0.35;
  head.add(part(new THREE.SphereGeometry(0.0128, 32, 24), rubber), upper, lower, tuft);
  [-1, 1].forEach((side) => {
    const eye = part(new THREE.SphereGeometry(0.0024, 16, 12), black, 0.0074, 0.0032, side * 0.0086);
    const spark = part(new THREE.SphereGeometry(0.0006, 8, 6), shine, 0.0092, 0.0042, side * 0.0094);
    const brow = part(new THREE.CapsuleGeometry(0.0004, 0.0024, 3, 6), black, 0.0068, 0.0064, side * 0.0084);
    brow.rotation.set(side * 0.2, 0, Math.PI / 2 + 0.25);
    head.add(eye, spark, brow);
  });
  return head;
};

const buildHelmet = () => {
  const helmet = new THREE.Group();
  const white = standard(0xf2f2ee, 0.45);
  const bubble = part(new THREE.SphereGeometry(0.0182, 40, 28), glass(0.16, 0xeaf6ff));
  const collar = part(new THREE.TorusGeometry(0.0128, 0.0026, 12, 40), white, -0.0006, -0.0118, 0);
  const seal = part(new THREE.TorusGeometry(0.0128, 0.0009, 8, 40), standard(0xd23a2a, 0.4), -0.0006, -0.0098, 0);
  const antenna = part(new THREE.CylinderGeometry(0.00035, 0.00035, 0.009, 6), standard(0xb8bec8, 0.3, 1), -0.004, 0.021, 0);
  const tip = part(new THREE.SphereGeometry(0.0012, 10, 8), glow("#ff3b2f", 3), -0.004, 0.0258, 0);

  collar.rotation.x = Math.PI / 2;
  seal.rotation.x = Math.PI / 2;
  bubble.renderOrder = 2;
  helmet.add(bubble, collar, seal, antenna, tip);
  return { helmet, tip: tip.material };
};

const buildJetpack = () => {
  const jetpack = new THREE.Group();
  const steel = standard(0xc5cad3, 0.25, 1);
  const flameOuter = glow("#ff6a10", 1.1);
  const flameInner = glow("#ffd36b", 1.6);
  const flames = [];

  jetpack.add(part(new THREE.BoxGeometry(0.004, 0.016, 0.014), standard(0x3a4250, 0.5, 0.4), 0, 0, 0));
  [-1, 1].forEach((side) => {
    const tank = part(new THREE.CapsuleGeometry(0.0034, 0.011, 6, 16), steel, -0.0034, 0.0006, side * 0.0042);
    const nozzle = part(new THREE.CylinderGeometry(0.0018, 0.0026, 0.0034, 12), standard(0x2a2d33, 0.4, 0.8), -0.0034, -0.0098, side * 0.0042);
    const outer = part(new THREE.ConeGeometry(0.0021, 0.009, 12).rotateX(Math.PI).translate(0, -0.0045, 0), flameOuter, -0.0034, -0.0116, side * 0.0042);
    const inner = part(new THREE.ConeGeometry(0.0011, 0.0055, 10).rotateX(Math.PI).translate(0, -0.00275, 0), flameInner, -0.0034, -0.0116, side * 0.0042);
    flames.push(outer, inner);
    jetpack.add(tank, nozzle, outer, inner);
  });
  jetpack.position.set(-0.0262, 0.004, 0);
  return { jetpack, flames };
};

const buildAstroDuck = () => {
  const group = new THREE.Group();
  const duck = new THREE.Group();
  const rubber = physical(0xffcf1a, 0.32, { clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: 0x3a2a00, emissiveIntensity: 0.35 });
  const body = part(shapeBody(), rubber, 0, 0.0118, 0);
  const neck = new THREE.Group();
  const head = buildHead(rubber);
  const { helmet, tip } = buildHelmet();
  const { jetpack, flames } = buildJetpack();
  const wings = [-1, 1].map((side) => {
    const wing = part(new THREE.SphereGeometry(0.0095, 20, 14), rubber, -0.003, 0.0128, side * 0.0172);
    wing.scale.set(1.25, 0.55, 0.32);
    wing.rotation.set(side * -0.2, side * 0.25, 0.3);
    return wing;
  });

  neck.position.set(0.0118, 0.0268, 0);
  neck.add(head, helmet);
  duck.add(body, ...wings, neck, jetpack);
  group.add(duck);

  const update = (time) => {
    const cycle = time % LOOK_EVERY;
    const look = cycle < LOOK_FOR ? ease(Math.min(1, cycle / 0.5) * Math.min(1, (LOOK_FOR - cycle) / 0.5)) : 0;
    duck.rotation.z = 0.05 * wave(time, 1.6);
    duck.rotation.x = 0.04 * wave(time, 1.1, 1);
    duck.position.y = 0.0025 * wave(time, 1.4);
    neck.rotation.y = 2.2 * look + 0.08 * wave(time, 0.7);
    neck.rotation.z = 0.12 * look;
    flames.forEach((flame, index) => {
      flame.scale.set(1, 0.7 + 0.5 * Math.abs(Math.sin(time * 23 + index * 1.7)) + 0.2 * Math.random(), 1);
    });
    tip.color.copy(BEACON).multiplyScalar(Math.sin(time * 4) > 0.6 ? 3 : 0.3);
  };

  return { group, update };
};

export default buildAstroDuck;
