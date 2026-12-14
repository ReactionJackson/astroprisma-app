import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createCableMaps, createPlateTexture, createTagTexture, pick, random } from "./textures";

const toRadians = THREE.MathUtils.degToRad;

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const LOOM_COUNT = 22;
const LOOM_SIZES = [1, 1, 1, 2, 2, 3, 4];
const TAGS = ["PWR-3", "AUX 07", "NAV B", "DATA 2", "COOL 1", "HV 480", "SPARE", "LS-04"];
const TAG_COLOURS = ["#d9c45a", "#e8e2d0", "#d98a3a"];
const CLEAR_HALF_ANGLE = 20;
const CLEAR_SAG = 0.16;
const STRIP = new THREE.Vector3(-0.42, 0, -0.98);
const GROMMET = new THREE.Vector3(0.44, 0, -0.97);

const polar = (degrees, radius, y = 0) =>
  new THREE.Vector3(Math.sin(toRadians(degrees)) * radius, y, -Math.cos(toRadians(degrees)) * radius);

const createBatch = () => {
  const parts = new Map();

  return {
    add: (material, geometry) => {
      if (!parts.has(material)) parts.set(material, []);
      parts.get(material).push(geometry);
    },
    meshes: () => [...parts].map(([material, geometries]) => new THREE.Mesh(mergeGeometries(geometries), material)),
  };
};

const aligned = (geometry, position, direction, axis = UP) =>
  geometry
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis, direction.clone().normalize()))
    .translate(position.x, position.y, position.z);

const tube = (points, radius) => {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const length = curve.getLength();
  const geometry = new THREE.TubeGeometry(curve, Math.max(16, Math.round(length * 120)), radius, 10);
  const uv = geometry.attributes.uv;
  const along = length / (Math.PI * 2 * radius);

  for (let index = 0; index < uv.count; index += 1) uv.setX(index, uv.getX(index) * along);
  return { geometry, curve };
};

const band = (curve, t, radius, length, top = radius) =>
  aligned(new THREE.CylinderGeometry(top, radius, length, 16), curve.getPointAt(t), curve.getTangentAt(t));

const tie = (batch, curve, t, radius, materials) => {
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t);
  const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();

  batch.add(materials.cable.tie, aligned(new THREE.TorusGeometry(radius, 0.0011, 6, 24), point, tangent, FORWARD));
  batch.add(
    materials.cable.tie,
    aligned(new THREE.BoxGeometry(0.0045, 0.004, 0.005), point.clone().addScaledVector(side, radius), tangent),
  );
};

const sagPath = (start, end, sag, inward) => {
  const drop = new THREE.Vector3(0, -0.05, 0);
  const from = start.clone().add(drop);
  const to = end.clone().add(drop);
  const points = [start.clone(), from];

  for (let step = 1; step < 8; step += 1) {
    const t = step / 8;
    const point = from.clone().lerp(to, t);
    const pull = 1 - Math.sin(Math.PI * t) * inward;
    point.x *= pull;
    point.z *= pull;
    point.y -= sag * 4 * t * (1 - t);
    points.push(point);
  }
  points.push(to, end.clone());
  return points;
};

const hangTag = (batch, curve, t, radius, materials) => {
  const point = curve.getPointAt(t);
  const tag = point.clone().add(new THREE.Vector3(0, -radius - 0.016, 0));
  const facing = Math.atan2(-tag.x, -tag.z);

  tie(batch, curve, t, radius + 0.0012, materials);
  batch.add(
    materials.cable.tie,
    new THREE.CylinderGeometry(0.0006, 0.0006, 0.01, 4).translate(point.x, point.y - radius - 0.005, point.z),
  );
  batch.add(
    pick(materials.cable.tags),
    new THREE.BoxGeometry(0.036, 0.0144, 0.0008).rotateY(facing).translate(tag.x, tag.y, tag.z),
  );
};

const gland = (batch, position, radius, materials) => {
  batch.add(materials.trim, new THREE.CylinderGeometry(radius, radius * 1.1, 0.024, 16).translate(position.x, position.y - 0.012, position.z));
  batch.add(materials.brass, new THREE.CylinderGeometry(radius * 1.35, radius * 1.35, 0.006, 6).translate(position.x, position.y - 0.003, position.z));
};

const buildLoom = (batch, materials, { ceiling, clearAngle }) => {
  const from = random(-105, 105);
  const to = from + random(12, 34) * pick([-1, 1]);
  const middle = (from + to) / 2;
  const count = pick(LOOM_SIZES);
  const radius = count > 1 ? random(0.004, 0.0065) : random(0.005, 0.012);
  const spread = count > 1 ? (radius / Math.sin(Math.PI / count)) * 1.02 : 0;
  const nearWindow = Math.abs(middle - clearAngle) < CLEAR_HALF_ANGLE;
  const sag = nearWindow ? random(0.08, CLEAR_SAG) : random(0.16, 0.6);
  const start = polar(from, random(0.98, 1.1), ceiling);
  const end = polar(to, random(0.98, 1.1), ceiling);
  const base = sagPath(start, end, sag, random(0, 0.06));
  const side = new THREE.Vector3().subVectors(end, start).setY(0).normalize().cross(UP);
  const centre = new THREE.CatmullRomCurve3(base, false, "centripetal");
  const sleeve = pick(materials.cable.sleeves);

  for (let strand = 0; strand < count; strand += 1) {
    const angle = (strand / count) * Math.PI * 2;
    const offset = side.clone().multiplyScalar(Math.cos(angle) * spread).addScaledVector(UP, Math.sin(angle) * spread);
    const { geometry, curve } = tube(base.map((point) => point.clone().add(offset)), radius);

    batch.add(Math.random() < 0.6 ? sleeve : pick(materials.cable.sleeves), geometry);
    if (count > 1) continue;

    [random(0.12, 0.2), random(0.8, 0.88)].forEach((t) =>
      batch.add(pick(materials.cable.shrink), band(curve, t, radius * 1.22, 0.018)),
    );
    if (Math.random() < 0.25) batch.add(materials.cable.tape, band(curve, random(0.3, 0.7), radius * 1.55, 0.045, radius * 1.35));
  }

  if (count > 1) [0.22, 0.4, 0.6, 0.78].forEach((t) => tie(batch, centre, t, spread + radius + 0.0012, materials));
  if (Math.random() < 0.45) hangTag(batch, centre, random(0.42, 0.58), spread + radius, materials);
  [start, end].forEach((point) => gland(batch, point, spread + radius + 0.005, materials));
};

export const createCableMaterials = () => {
  const braid = createCableMaps("braid");
  const ribbed = createCableMaps("ribbed");
  const jacket = createCableMaps("jacket");
  const sleeve = (maps, color) =>
    new THREE.MeshStandardMaterial({ ...maps, color, roughness: 1, metalness: 0.05, bumpScale: 1.5 });
  const plain = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

  return {
    sleeves: [
      sleeve(braid, 0x34353b),
      sleeve(braid, 0x7a3a26),
      sleeve(ribbed, 0x232428),
      sleeve(ribbed, 0x8a7230),
      sleeve(jacket, 0x161618),
      sleeve(jacket, 0x6a2016),
      sleeve(jacket, 0x6e5a1c),
      sleeve(jacket, 0x2c3e52),
    ],
    plug: plain(0x2b2d31, 0.45, 0.4),
    shrink: [plain(0x9a2418, 0.45), plain(0xc89a22, 0.45), plain(0x1f4f8a, 0.45)],
    tape: plain(0x0c0c0d, 0.25),
    tie: plain(0x121214, 0.55),
    strip: plain(0x56534c, 0.6),
    tags: TAGS.map((text) => new THREE.MeshStandardMaterial({ map: createTagTexture(text, pick(TAG_COLOURS)), roughness: 0.8 })),
    junction: new THREE.MeshStandardMaterial({ map: createPlateTexture(["J-BOX", "480V AC"]), roughness: 0.6, metalness: 0.4 }),
  };
};

export const buildHangingCables = (materials, options) => {
  const batch = createBatch();

  for (let loom = 0; loom < LOOM_COUNT; loom += 1) buildLoom(batch, materials, options);
  return batch.meshes();
};

export const buildCableRun = ({ x, count, box }, materials, ceiling) => {
  const batch = createBatch();
  const width = count * 0.016 + 0.03;
  const centreX = x + (count - 1) * 0.008;
  const sleeve = pick(materials.cable.sleeves);

  for (let index = 0; index < count; index += 1) {
    const points = [];
    for (let y = ceiling; y > 0.75; y -= 0.15) {
      points.push(new THREE.Vector3(x + index * 0.016 + random(-0.003, 0.003), y, 0.022 + random(0, 0.006)));
    }
    batch.add(Math.random() < 0.5 ? sleeve : pick(materials.cable.sleeves), tube(points, random(0.005, 0.008)).geometry);
  }

  for (let y = 1.05; y < 1.95; y += 0.27) {
    if (Math.abs(y - box) < 0.1) continue;
    batch.add(materials.trim, new THREE.BoxGeometry(width - 0.016, 0.012, 0.024).translate(centreX, y, 0.024));
    [-1, 1].forEach((side) =>
      batch.add(
        materials.brass,
        new THREE.CylinderGeometry(0.0028, 0.0028, 0.003, 8).rotateX(Math.PI / 2).translate(centreX + side * (width / 2 - 0.012), y, 0.037),
      ),
    );
  }

  batch.add(materials.trim, new THREE.BoxGeometry(width, 0.11, 0.044).translate(centreX, box, 0.03));
  batch.add(materials.cable.junction, new THREE.BoxGeometry(width - 0.014, 0.05, 0.004).translate(centreX, box + 0.012, 0.053));
  [-1, 1].forEach((sideX) =>
    [-1, 1].forEach((sideY) =>
      batch.add(
        materials.brass,
        new THREE.CylinderGeometry(0.003, 0.003, 0.004, 8)
          .rotateX(Math.PI / 2)
          .translate(centreX + sideX * (width / 2 - 0.007), box + sideY * 0.047, 0.053),
      ),
    ),
  );
  for (let index = 0; index < count; index += 1) {
    [box + 0.06, box - 0.06].forEach((y) =>
      batch.add(materials.rubber, new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12).translate(x + index * 0.016, y, 0.026)),
    );
  }
  batch.add(materials.ledOn, new THREE.SphereGeometry(0.0028, 8, 6).translate(centreX + width / 2 - 0.012, box - 0.03, 0.053));

  const group = new THREE.Group();
  group.add(...batch.meshes());
  return group;
};

const approach = (end, other, radius) => {
  const out = end.direction.clone().normalize();
  const first = end.position.clone().addScaledVector(out, 0.02);
  const heading = out.clone().setY(0);

  if (heading.lengthSq() < 0.1) heading.subVectors(other.position, end.position).setY(0);
  heading.normalize();
  return [
    end.position.clone(),
    first,
    first.clone().addScaledVector(heading, 0.05).setY(end.position.y * 0.6 + radius),
  ];
};

const deskCable = (batch, from, to, radius, material, wiggle = 0.04) => {
  const start = approach(from, to, radius);
  const finish = approach(to, from, radius).reverse();
  const a = start[2];
  const b = finish[0];
  const across = new THREE.Vector3().subVectors(b, a).setY(0).normalize().cross(UP);
  const middle = [1 / 3, 2 / 3].map((t) =>
    a.clone().lerp(b, t).addScaledVector(across, random(-wiggle, wiggle)).setY(radius),
  );
  const { geometry, curve } = tube([...start, ...middle, ...finish], radius);

  batch.add(material, geometry);
  return curve;
};

const strainRelief = (batch, end, radius, materials) =>
  batch.add(
    materials.rubber,
    aligned(
      new THREE.CylinderGeometry(radius * 1.25, radius * 1.9, 0.018, 12),
      end.position.clone().addScaledVector(end.direction, 0.006),
      end.direction,
    ),
  );

const buildPowerStrip = (batch, materials) => {
  const sockets = [-0.06, 0, 0.06];

  batch.add(materials.cable.strip, new THREE.BoxGeometry(0.2, 0.034, 0.05).translate(STRIP.x, 0.017, STRIP.z));
  sockets.forEach((offset) =>
    batch.add(materials.void, new THREE.BoxGeometry(0.028, 0.002, 0.028).translate(STRIP.x + offset, 0.0345, STRIP.z)),
  );
  batch.add(materials.ledOn, new THREE.BoxGeometry(0.012, 0.007, 0.018).translate(STRIP.x + 0.087, 0.037, STRIP.z));
  batch.add(materials.cable.plug, new THREE.BoxGeometry(0.026, 0.026, 0.026).translate(STRIP.x - 0.06, 0.047, STRIP.z));

  return {
    lamp: { position: new THREE.Vector3(STRIP.x - 0.06, 0.06, STRIP.z), direction: UP.clone() },
    cord: { position: new THREE.Vector3(STRIP.x - 0.1, 0.017, STRIP.z), direction: new THREE.Vector3(-1, 0, 0) },
  };
};

const buildGrommet = (batch, materials) => {
  batch.add(materials.trim, new THREE.CylinderGeometry(0.024, 0.026, 0.004, 28).translate(GROMMET.x, 0.002, GROMMET.z));
  batch.add(materials.void, new THREE.CircleGeometry(0.017, 24).rotateX(-Math.PI / 2).translate(GROMMET.x, 0.0042, GROMMET.z));
  return { position: new THREE.Vector3(GROMMET.x, -0.03, GROMMET.z), direction: UP.clone() };
};

export const buildDeskCables = (materials, ports) => {
  const batch = createBatch();
  const strip = buildPowerStrip(batch, materials);
  const grommet = buildGrommet(batch, materials);
  const wall = { position: new THREE.Vector3(-0.68, 0.004, -1.2), direction: new THREE.Vector3(0.4, 0, 0.6).normalize() };
  const [black, , , , plain] = materials.cable.sleeves;

  deskCable(batch, ports.lamp, strip.lamp, 0.0032, plain, 0.012);
  deskCable(batch, strip.cord, wall, 0.0038, plain, 0.02);
  deskCable(batch, ports.comm, grommet, 0.0045, black, 0.03);
  deskCable(batch, ports.calc, ports.link, 0.0022, materials.cable.sleeves[7], 0.025);
  [ports.lamp, ports.comm].forEach((end) => strainRelief(batch, end, 0.0035, materials));
  [ports.calc, ports.link].forEach((end) =>
    batch.add(
      materials.cable.plug,
      aligned(new THREE.BoxGeometry(0.01, 0.014, 0.006), end.position.clone().addScaledVector(end.direction, 0.006), end.direction),
    ),
  );

  return batch.meshes();
};
