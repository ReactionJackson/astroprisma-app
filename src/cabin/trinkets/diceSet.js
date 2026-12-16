import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TAU, canvasTexture, physical, seeded, standard } from "./kit";

const CELL = 128;
const COLUMNS = 8;
const LABELS = [...Array.from({ length: 21 }, (_, number) => String(number)), "6.", "9."];
const ROWS = Math.ceil(LABELS.length / COLUMNS);
const INK = "#ff5fb4";
const LIFT = 0.00012;
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const TINTS = {
  blue: ["#62b4ff", "#b07cff"],
  rose: ["#ff86c4", "#9a72ff"],
};

const DICE = [
  { sides: 20, at: [-0.0245, -0.0212], top: 20, spin: 0.4, tint: "blue" },
  { sides: 6, at: [0, -0.0225], top: 2, spin: 0.15, tint: "blue" },
  { sides: 6, on: 1, top: 5, spin: 0.55, tint: "blue" },
  { sides: 20, at: [0.0245, -0.0205], top: 13, spin: 1.9, tint: "blue" },
  { sides: 12, at: [-0.0368, 0.001], top: 12, spin: 0.8, tint: "blue" },
  { sides: 4, at: [-0.0122, 0], top: 4, spin: 1.2, tint: "blue" },
  { sides: 6, at: [0.0122, 0.001], top: 6, spin: 0.9, tint: "blue" },
  { sides: 10, at: [0.0368, -0.001], top: 0, spin: 2.4, tint: "blue" },
  { sides: 10, at: [-0.0122, 0.0215], top: 7, spin: 0.9, tint: "rose" },
  { sides: 8, at: [0.0125, 0.0212], top: 8, spin: 0.3, tint: "blue" },
];

const triangleNormal = (a, b, c) =>
  new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();

const trapezohedron = (radius) => {
  const pole = radius * 1.05;
  const ring = (pole * (1 - Math.cos(Math.PI / 5))) / (1 + Math.cos(Math.PI / 5));
  const top = new THREE.Vector3(0, pole, 0);
  const bottom = new THREE.Vector3(0, -pole, 0);
  const around = (step, y) => new THREE.Vector3(Math.cos((step * TAU) / 5) * radius, y, Math.sin((step * TAU) / 5) * radius);
  const points = [];
  for (let k = 0; k < 5; k += 1) {
    const [upper, lower, next, after] = [around(k, ring), around(k + 0.5, -ring), around(k + 1, ring), around(k + 1.5, -ring)];
    points.push(top, upper, lower, top, lower, next, bottom, lower, next, bottom, next, after);
  }
  return new THREE.BufferGeometry().setFromPoints(points);
};

const SHAPES = {
  4: () => new THREE.TetrahedronGeometry(0.0115),
  6: () => new THREE.BoxGeometry(0.0152, 0.0152, 0.0152).toNonIndexed(),
  8: () => new THREE.OctahedronGeometry(0.0105),
  10: () => trapezohedron(0.0098),
  12: () => new THREE.DodecahedronGeometry(0.0106),
  20: () => new THREE.IcosahedronGeometry(0.0118),
};

const solidOf = (sides) => {
  const geometry = SHAPES[sides]();
  const position = geometry.attributes.position;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let index = 0; index < position.count; index += 3) {
    a.fromBufferAttribute(position, index);
    b.fromBufferAttribute(position, index + 1);
    c.fromBufferAttribute(position, index + 2);
    if (triangleNormal(a, b, c).dot(a.clone().add(b).add(c)) >= 0) continue;
    position.setXYZ(index + 1, c.x, c.y, c.z);
    position.setXYZ(index + 2, b.x, b.y, b.z);
  }
  geometry.deleteAttribute("normal");
  geometry.deleteAttribute("uv");
  return geometry;
};

const facesOf = (geometry) => {
  const position = geometry.attributes.position;
  const faces = [];
  for (let index = 0; index < position.count; index += 3) {
    const corners = [0, 1, 2].map((offset) => new THREE.Vector3().fromBufferAttribute(position, index + offset));
    const normal = triangleNormal(...corners);
    let face = faces.find((other) => other.normal.dot(normal) > 0.999);
    if (!face) faces.push((face = { normal, points: [] }));
    corners.forEach((point) => {
      if (!face.points.some((other) => other.distanceToSquared(point) < 1e-12)) face.points.push(point);
    });
  }
  faces.forEach((face) => {
    face.centre = face.points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).divideScalar(face.points.length);
  });
  return faces;
};

const numberFaces = (faces, sides) => {
  const base = sides === 10 ? 0 : 1;
  const free = [...faces];
  for (let pair = 0; free.length; pair += 1) {
    const face = free.shift();
    const opposite = free.find((other) => other.normal.dot(face.normal) < -0.999);
    free.splice(free.indexOf(opposite), 1);
    face.number = base + pair;
    opposite.number = base + sides - 1 - pair;
    face.opposite = opposite;
    opposite.opposite = face;
  }
};

const inPlane = (vector, normal) => vector.sub(normal.clone().multiplyScalar(vector.dot(normal))).normalize();

const upFor = (face, sides) => {
  if (sides === 6) return inPlane(Math.abs(face.normal.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : UP.clone(), face.normal);
  const anchor = sides === 10 ? face.points.reduce((best, point) => (Math.abs(point.y) > Math.abs(best.y) ? point : best)) : face.points[0];
  return inPlane(anchor.clone().sub(face.centre), face.normal);
};

const inradius = (face, up) => {
  const right = up.clone().cross(face.normal);
  const angle = (point) => {
    const offset = point.clone().sub(face.centre);
    return Math.atan2(offset.dot(up), offset.dot(right));
  };
  const ring = [...face.points].sort((a, b) => angle(a) - angle(b));
  return Math.min(
    ...ring.map((point, index) => {
      const edge = ring[(index + 1) % ring.length].clone().sub(point);
      return face.centre.clone().sub(point).cross(edge).length() / edge.length();
    }),
  );
};

const decal = (centre, normal, up, size, label, vertices, uvs) => {
  const right = up.clone().cross(normal).multiplyScalar(size / 2);
  const top = up.clone().multiplyScalar(size / 2);
  const middle = centre.clone().addScaledVector(normal, LIFT);
  const cell = LABELS.indexOf(label);
  const u = (cell % COLUMNS) / COLUMNS;
  const v = 1 - Math.floor(cell / COLUMNS) / ROWS;
  const corner = (across, along) => middle.clone().addScaledVector(right, across).addScaledVector(top, along);
  const [low, side, high, other] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  vertices.push(low, side, high, low, high, other);
  uvs.push(u, v - 1 / ROWS, u + 1 / COLUMNS, v - 1 / ROWS, u + 1 / COLUMNS, v, u, v - 1 / ROWS, u + 1 / COLUMNS, v, u, v);
};

const labelFor = (number, sides) => (sides >= 10 && (number === 6 || number === 9) ? `${number}.` : String(number));

const paintNumbers = (faces, sides, vertices, uvs) => {
  if (sides === 4) {
    const corners = [];
    faces.forEach((face) => face.points.forEach((point) => !corners.some((other) => other.equals(point)) && corners.push(point)));
    faces.forEach((face) => {
      const size = inradius(face, upFor(face, sides)) * 0.95;
      face.points.forEach((point) => {
        const up = inPlane(point.clone().sub(face.centre), face.normal);
        const spot = face.centre.clone().lerp(point, 0.5);
        decal(spot, face.normal, up, size, String(corners.findIndex((other) => other.equals(point)) + 1), vertices, uvs);
      });
    });
    return corners;
  }
  faces.forEach((face) => {
    const up = upFor(face, sides);
    decal(face.centre, face.normal, up, inradius(face, up) * 1.5, labelFor(face.number, sides), vertices, uvs);
  });
  return null;
};

const restingFace = (faces, corners, top) => {
  if (corners) return faces.find((face) => !face.points.some((point) => point.equals(corners[top - 1])));
  return faces.find((face) => face.number === top).opposite;
};

const tintSolid = (geometry, [low, high], random) => {
  const position = geometry.attributes.position;
  const [bottom, top] = [new THREE.Color(low), new THREE.Color(high)];
  const colours = new Float32Array(position.count * 3);
  const swirl = random() * TAU;
  const tint = new THREE.Color();
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index) / 0.012;
    const mix = THREE.MathUtils.clamp(0.5 + 0.5 * y + 0.18 * Math.sin(position.getX(index) * 420 + position.getZ(index) * 300 + swirl), 0, 1);
    tint.copy(bottom).lerp(top, mix).toArray(colours, index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
};

const addInclusions = (radius, matrix, random, wisps, flakes) => {
  for (let index = 0; index < 2; index += 1) {
    const wisp = new THREE.SphereGeometry(1, 10, 8)
      .scale(radius * 0.42, radius * 0.12, radius * 0.26)
      .rotateZ(random() * TAU)
      .rotateY(random() * TAU)
      .translate((random() - 0.5) * radius * 0.5, (random() - 0.5) * radius * 0.4, (random() - 0.5) * radius * 0.5);
    wisps.push(wisp.applyMatrix4(matrix));
  }
  for (let index = 0; index < 9; index += 1) {
    const reach = radius * 0.55 * Math.cbrt(random());
    const direction = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const flake = new THREE.OctahedronGeometry(1)
      .scale(radius * 0.07, radius * 0.018, radius * 0.05)
      .rotateX(random() * TAU)
      .rotateY(random() * TAU)
      .translate(...direction.multiplyScalar(reach).toArray());
    flakes.push(flake.applyMatrix4(matrix));
  }
};

const createAtlas = () =>
  canvasTexture(CELL * COLUMNS, CELL * ROWS, (context) => {
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    LABELS.forEach((label, index) => {
      const x = (index % COLUMNS + 0.5) * CELL;
      const y = (Math.floor(index / COLUMNS) + 0.5) * CELL + 4;
      const text = label.replace(".", "");
      context.font = `bold ${text.length > 1 ? 74 : 96}px "Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif`;
      context.lineWidth = 8;
      context.strokeStyle = "rgba(90, 10, 50, 0.9)";
      context.strokeText(text, x, y);
      context.fillStyle = INK;
      context.fillText(text, x, y);
      if (label.endsWith(".")) context.fillRect(x - 22, y + 40, 44, 8);
    });
  });

const buildDiceSet = () => {
  const group = new THREE.Group();
  const random = seeded(2020);
  const placed = [];
  const solids = [];
  const numerals = { vertices: [], uvs: [] };
  const wisps = [];
  const flakes = [];

  DICE.forEach(({ sides, at, on, top, spin, tint }) => {
    const geometry = solidOf(sides);
    const faces = facesOf(geometry);
    if (sides !== 4) numberFaces(faces, sides);
    const vertices = [];
    const uvs = [];
    const corners = paintNumbers(faces, sides, vertices, uvs);
    const bottom = restingFace(faces, corners, top);
    const lift = bottom.centre.dot(bottom.normal);
    const base = on === undefined ? { x: at[0], z: at[1], y: 0 } : placed[on];
    const quaternion = new THREE.Quaternion().setFromAxisAngle(UP, spin).multiply(new THREE.Quaternion().setFromUnitVectors(bottom.normal, DOWN));
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(base.x, base.y + lift, base.z), quaternion, new THREE.Vector3(1, 1, 1));

    geometry.computeBoundingSphere();
    tintSolid(geometry, TINTS[tint], random);
    solids.push(geometry.applyMatrix4(matrix));
    vertices.forEach((point) => numerals.vertices.push(point.clone().applyMatrix4(matrix)));
    numerals.uvs.push(...uvs);
    addInclusions(geometry.boundingSphere.radius, matrix, random, wisps, flakes);
    placed.push({ x: base.x, z: base.z, y: base.y + lift * 2 });
  });

  const bodies = mergeGeometries(solids);
  bodies.computeVertexNormals();
  const numeralGeometry = new THREE.BufferGeometry().setFromPoints(numerals.vertices);
  numeralGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(numerals.uvs, 2));
  numeralGeometry.computeVertexNormals();
  const atlas = createAtlas();

  const body = new THREE.Mesh(
    bodies,
    physical(0xffffff, 0.04, {
      transmission: 1,
      thickness: 0.012,
      ior: 1.52,
      attenuationColor: new THREE.Color("#8a78ff"),
      attenuationDistance: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      vertexColors: true,
    }),
  );
  body.userData.solidShadow = true;

  group.add(
    body,
    new THREE.Mesh(
      numeralGeometry,
      standard(0xffffff, 0.35, 0, { map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.22, alphaTest: 0.5, alphaToCoverage: true }),
    ),
    new THREE.Mesh(mergeGeometries(wisps), standard(0xece6ff, 0.85, 0, { emissive: 0x6a5cff, emissiveIntensity: 0.15 })),
    new THREE.Mesh(mergeGeometries(flakes), standard(0xd8a84a, 0.3, 1)),
  );

  return { group, update: () => {} };
};

export default buildDiceSet;
