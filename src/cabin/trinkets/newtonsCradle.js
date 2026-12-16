import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { canvasTexture, part, physical, standard } from "./kit";

const WIDTH = 0.084;
const DEPTH = 0.052;
const PLINTH = 0.008;
const TOP = 0.066;
const RAIL_Z = 0.019;
const BALL = 0.0074;
const LENGTH = 0.036;
const SWING = 0.55;
const PERIOD = 1.15;

const railPath = (z) => {
  const corner = 0.006;
  const half = WIDTH / 2 - 0.004;
  const path = new THREE.CurvePath();
  const point = (x, y) => new THREE.Vector3(x, y, z);
  path.add(new THREE.LineCurve3(point(-half, PLINTH), point(-half, TOP - corner)));
  path.add(new THREE.QuadraticBezierCurve3(point(-half, TOP - corner), point(-half, TOP), point(-half + corner, TOP)));
  path.add(new THREE.LineCurve3(point(-half + corner, TOP), point(half - corner, TOP)));
  path.add(new THREE.QuadraticBezierCurve3(point(half - corner, TOP), point(half, TOP), point(half, TOP - corner)));
  path.add(new THREE.LineCurve3(point(half, TOP - corner), point(half, PLINTH)));
  return path;
};

const plateTexture = () =>
  canvasTexture(256, 40, (context) => {
    context.fillStyle = "#c9a24f";
    context.fillRect(0, 0, 256, 40);
    context.fillStyle = "#3a2a0c";
    context.font = "bold 20px Georgia, serif";
    context.textAlign = "center";
    context.fillText("CONSERVATION OF MOMENTUM", 128, 27, 236);
  });

const string = (from, to, material) => {
  const direction = new THREE.Vector3().subVectors(to, from);
  const cord = part(new THREE.CylinderGeometry(0.00016, 0.00016, direction.length(), 4), material);
  cord.position.copy(from).add(to).multiplyScalar(0.5);
  cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return cord;
};

const buildNewtonsCradle = ({ sounds }) => {
  const group = new THREE.Group();
  const chrome = standard(0xe8ebef, 0.16, 1);
  const black = physical(0x0c0c0e, 0.25, { clearcoat: 1, clearcoatRoughness: 0.08 });
  const line = standard(0xdedede, 0.6, 0, { transparent: true, opacity: 0.7 });
  const plinth = part(new RoundedBoxGeometry(WIDTH, PLINTH, DEPTH, 3, 0.002), black, 0, PLINTH / 2 + 0.0012, 0);
  const trim = part(new THREE.BoxGeometry(WIDTH + 0.0004, 0.0008, DEPTH + 0.0004), chrome, 0, 0.0028, 0);
  const plate = part(new THREE.PlaneGeometry(0.04, 0.0045), standard(0xffffff, 0.3, 0.7, { map: plateTexture() }), 0, 0.0055, DEPTH / 2 + 0.0004);
  const feet = [-1, 1].flatMap((sideX) =>
    [-1, 1].map((sideZ) => part(new THREE.CylinderGeometry(0.003, 0.003, 0.0012, 12), standard(0x1a1a1a, 0.9), sideX * (WIDTH / 2 - 0.006), 0.0006, sideZ * (DEPTH / 2 - 0.006))),
  );
  const rails = [-1, 1].map((side) => part(new THREE.TubeGeometry(railPath(side * RAIL_Z), 64, 0.0011, 10), chrome));
  const sockets = [-1, 1].flatMap((sideX) =>
    [-1, 1].map((sideZ) => part(new THREE.CylinderGeometry(0.0024, 0.0028, 0.0016, 14), chrome, sideX * (WIDTH / 2 - 0.004), PLINTH + 0.0018, sideZ * RAIL_Z)),
  );
  const pivots = Array.from({ length: 5 }, (_, index) => {
    const pivot = new THREE.Group();
    const ball = part(new THREE.SphereGeometry(BALL, 32, 24), chrome, 0, -LENGTH, 0);
    const hook = part(new THREE.TorusGeometry(0.0009, 0.0002, 6, 12), chrome, 0, -LENGTH + BALL + 0.0006, 0);
    const knot = new THREE.Vector3(0, -LENGTH + BALL + 0.0012, 0);
    pivot.position.set((index - 2) * (BALL * 2 + 0.00015), TOP, 0);
    pivot.add(ball, hook, string(new THREE.Vector3(0, 0, RAIL_Z), knot, line), string(new THREE.Vector3(0, 0, -RAIL_Z), knot, line));
    return pivot;
  });
  let side = 0;

  pivots[0].userData.moving = true;
  pivots[4].userData.moving = true;
  group.add(plinth, trim, plate, ...feet, ...rails, ...sockets, ...pivots);

  const update = (time) => {
    const swing = Math.sin((time / PERIOD) * Math.PI * 2);
    const next = Math.sign(swing);
    pivots[0].rotation.z = Math.min(0, swing) * SWING;
    pivots[4].rotation.z = Math.max(0, swing) * SWING;
    const shiver = 0.004 * Math.exp(-Math.abs(swing) * 30);
    pivots.slice(1, 4).forEach((pivot, index) => {
      pivot.rotation.z = shiver * (index - 1);
    });
    if (next && next !== side) {
      if (side) sounds?.current?.clack();
      side = next;
    }
  };

  return { group, update };
};

export default buildNewtonsCradle;
