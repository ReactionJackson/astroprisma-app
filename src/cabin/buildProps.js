import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import stickerArt from "../assets/astroprisma-compatible.png";
import { createCrtMaterial, createGlass } from "./crtGlass";
import {
  chance,
  createCalculatorFace,
  createGaugeFace,
  createKeyLegends,
  createPlateTexture,
  createScreen,
  createStickerTexture,
  GAUGE_START,
  GAUGE_SWEEP,
  random,
} from "./textures";

const AXIS_X = new THREE.Vector3(1, 0, 0);
const CRT = { side: 0.014, chin: 0.032, depth: 0.045, lip: 0.007, bevel: 0.0025, radius: 0.006, bulge: 0.0045, gain: 1.9 };
const LARGE_SCREEN = 0.18;
const CHIN_SLOTS = 5;
const UNIT = new THREE.Vector3(1, 1, 1);
const CALCULATOR = { width: 0.092, height: 0.012, length: 0.162 };
const STICKER_SIZE = 0.065;
const FACE = { width: 0.084, length: 0.154 };
const CALCULATOR_SCREEN = { x: 0, z: -0.043, width: 0.068, height: 0.034 };
const KEY_PITCH = { x: 0.0164, z: 0.0124 };
const KEY_SIZE = { width: 0.0128, depth: 0.0078, softDepth: 0.0055 };
const KEY_FIRST_ROW = -0.01;
const KEY_ROWS = [
  ["F1", "F2", "F3", "F4", "F5"],
  ["SHF", "NAV", "DEL", "◄", "►"],
  ["x²", "√", "LOG", "Δv", "÷"],
  ["7", "8", "9", "(", "×"],
  ["4", "5", "6", ")", "−"],
  ["1", "2", "3", "EXP", "+"],
  ["ON", "0", ".", "±", "EXE"],
];
const SECONDARY = {
  NAV: "HEX",
  DEL: "CLR",
  "◄": "▲",
  "►": "▼",
  "x²": "x³",
  "√": "∛",
  LOG: "LN",
  "Δv": "ISP",
  "÷": "%",
  7: "A",
  8: "B",
  9: "C",
  "(": "D",
  "×": "E",
  4: "F",
  ")": "π",
  EXP: "ANS",
  ON: "OFF",
  "±": "MEM",
};
const KEY_STYLES = {
  soft: { colour: 0x3b3d42, ink: "#d6d6d6", height: 0.0022 },
  fn: { colour: 0x2a2b2f, ink: "#f0f0f0", height: 0.0034 },
  num: { colour: 0xc9c6bd, ink: "#1a1a1a", height: 0.0034 },
  op: { colour: 0x5a5e66, ink: "#f4f4f4", height: 0.0034 },
  shift: { colour: 0xd4892b, ink: "#1a1a1a", height: 0.0034 },
  exe: { colour: 0xb8432e, ink: "#f4f4f4", height: 0.0034 },
};

const styleFor = (label, row) => {
  if (row === 0) return "soft";
  if (/^[0-9.±]$/.test(label)) return "num";
  if (["÷", "×", "−", "+"].includes(label)) return "op";
  if (label === "SHF") return "shift";
  if (label === "EXE") return "exe";
  return "fn";
};

const port = (name, x, y, z, directionX, directionY, directionZ) => ({
  name,
  position: new THREE.Vector3(x, y, z),
  direction: new THREE.Vector3(directionX, directionY, directionZ),
});

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  return item;
};

const facingOut = (geometry) => geometry.rotateX(Math.PI / 2);

const screws = (width, height, z, materials) =>
  [-1, 1].flatMap((sideX) =>
    [-1, 1].map((sideY) =>
      mesh(
        facingOut(new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8)),
        materials.brass,
        sideX * width,
        sideY * height,
        z,
      ),
    ),
  );

export const glowing = (colour, strength) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), toneMapped: false });

const roundedRect = (path, x, y, width, height, radius) => {
  path.moveTo(x + radius, y);
  path.lineTo(x + width - radius, y);
  path.quadraticCurveTo(x + width, y, x + width, y + radius);
  path.lineTo(x + width, y + height - radius);
  path.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  path.lineTo(x + radius, y + height);
  path.quadraticCurveTo(x, y + height, x, y + height - radius);
  path.lineTo(x, y + radius);
  path.quadraticCurveTo(x, y, x + radius, y);
  return path;
};

const merged = (geometries, material) => new THREE.Mesh(mergeGeometries(geometries), material);

const buildCrtCasing = (width, height, chin, materials) => {
  const outer = { width: width + CRT.side * 2, height: height + CRT.side + chin };
  const bottom = -height / 2 - chin;
  const opening = { width: width + CRT.bevel * 2, height: height + CRT.bevel * 2 };
  const bezel = roundedRect(new THREE.Shape(), -outer.width / 2, bottom, outer.width, outer.height, CRT.radius);
  bezel.holes.push(roundedRect(new THREE.Path(), -opening.width / 2, -opening.height / 2, opening.width, opening.height, CRT.radius * 0.6));

  const housing = new RoundedBoxGeometry(outer.width, outer.height, CRT.depth, 2, CRT.radius)
    .translate(0, bottom + outer.height / 2, CRT.depth / 2)
    .toNonIndexed();
  const front = new THREE.ExtrudeGeometry(bezel, {
    depth: CRT.lip,
    bevelEnabled: true,
    bevelThickness: CRT.bevel,
    bevelSize: CRT.bevel,
    bevelSegments: 2,
    curveSegments: 4,
  }).translate(0, 0, CRT.depth);
  const face = CRT.depth + CRT.lip + CRT.bevel;
  const corners = [-1, 1].flatMap((sideX) => [height / 2 + CRT.side / 2, bottom + CRT.side / 2].map((y) => [sideX * (outer.width / 2 - CRT.side / 2), y]));

  return {
    face,
    bottom,
    meshes: [
      merged([housing, front], materials.trim),
      merged(
        corners.map(([x, y]) => facingOut(new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 10)).translate(x, y, face + 0.001)),
        materials.brass,
      ),
    ],
  };
};

const buildChin = (width, height, face, materials) => {
  const y = -height / 2 - CRT.chin / 2 - CRT.bevel / 2;
  const knobs = [width / 2 - 0.012, width / 2 - 0.032];

  return [
    merged(
      knobs.map((x) => facingOut(new THREE.CylinderGeometry(0.0062, 0.007, 0.008, 20)).translate(x, y, face + 0.004)),
      materials.rubber,
    ),
    merged(
      knobs.map((x) => new THREE.BoxGeometry(0.0012, 0.005, 0.001).rotateZ(random(-2.4, 2.4)).translate(x, y, face + 0.0085)),
      materials.paint,
    ),
    merged(
      Array.from({ length: CHIN_SLOTS }, (_, slot) => new THREE.BoxGeometry(0.0016, CRT.chin * 0.42, 0.001).translate(-0.006 * (CHIN_SLOTS - 1) / 2 + slot * 0.006, y, face + 0.0002)),
      materials.void,
    ),
    mesh(new THREE.SphereGeometry(0.0022, 10, 6), materials.ledOn, -width / 2 + 0.012, y, face + 0.0008),
  ];
};

const buildNeonSign = (width, height, materials) => {
  const screen = createScreen("neon", "pink", 256, Math.round((256 * height) / width));
  const holder = new THREE.Group();
  const depth = 0.045;
  const face = mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: screen.texture, color: new THREE.Color().setScalar(3), toneMapped: false }),
    0,
    0,
    depth + 0.001,
  );

  face.userData.noShadow = true;
  holder.add(
    mesh(new THREE.BoxGeometry(width + 0.035, height + 0.035, depth), materials.trim, 0, 0, depth / 2),
    face,
    ...screws(width / 2 + 0.009, height / 2 + 0.009, depth + 0.002, materials),
  );
  return { holder, screen };
};

export const buildScreen = ({ kind, palette, width, height }, materials) => {
  if (kind === "neon") return buildNeonSign(width, height, materials);

  const large = width >= LARGE_SCREEN;
  const chin = large ? CRT.chin : CRT.side;
  const screen = createScreen(kind, palette, 256, Math.round((256 * height) / width), { scanlines: false });
  const casing = buildCrtCasing(width, height, chin, materials);
  const glass = new THREE.Mesh(createGlass(width + CRT.bevel * 4, height + CRT.bevel * 4, CRT.bulge), createCrtMaterial(screen.texture, CRT.gain));
  const holder = new THREE.Group();

  glass.position.z = CRT.depth + CRT.lip * 0.3;
  glass.userData.noShadow = true;
  holder.add(...casing.meshes, glass);
  if (large) holder.add(...buildChin(width, height, casing.face, materials));
  return { holder, screen };
};

export const buildGauge = (label, radius, materials) => {
  const holder = new THREE.Group();
  const needle = mesh(
    new THREE.BoxGeometry(radius * 0.8, radius * 0.05, 0.002).translate(radius * 0.3, 0, 0),
    materials.needle,
    0,
    0,
    0.034,
  );
  const face = mesh(
    new THREE.CircleGeometry(radius, 48),
    new THREE.MeshStandardMaterial({ map: createGaugeFace(label), roughness: 0.6 }),
    0,
    0,
    0.031,
  );
  const glass = mesh(new THREE.CircleGeometry(radius * 1.02, 48), materials.glass, 0, 0, 0.04);
  const rest = random(0.25, 0.7);
  const speed = random(0.2, 0.9);

  glass.userData.noShadow = true;
  holder.add(
    mesh(facingOut(new THREE.CylinderGeometry(radius * 1.12, radius * 1.2, 0.03, 40)), materials.trim, 0, 0, 0.015),
    mesh(new THREE.TorusGeometry(radius * 1.06, radius * 0.09, 12, 48), materials.brass, 0, 0, 0.033),
    face,
    needle,
    mesh(facingOut(new THREE.CylinderGeometry(radius * 0.08, radius * 0.08, 0.006, 16)), materials.brass, 0, 0, 0.035),
    glass,
  );

  const update = (time) => {
    const value = rest + Math.sin(time * speed) * 0.05 + Math.sin(time * speed * 7.3) * 0.008;
    needle.rotation.z = -(GAUGE_START + GAUGE_SWEEP * value);
  };

  return { holder, update };
};

export const buildSwitchPanel = (lines, count, materials) => {
  const holder = new THREE.Group();
  const width = Math.max(count * 0.045 + 0.03, 0.15);

  holder.add(
    mesh(new THREE.BoxGeometry(width, 0.13, 0.012), materials.trim, 0, 0, 0.006),
    mesh(
      new THREE.PlaneGeometry(0.12, 0.045),
      new THREE.MeshStandardMaterial({ map: createPlateTexture(lines), roughness: 0.45, metalness: 0.6 }),
      0,
      0.035,
      0.0125,
    ),
    ...screws(width / 2 - 0.01, 0.055, 0.013, materials),
  );

  for (let index = 0; index < count; index += 1) {
    const x = (index - (count - 1) / 2) * 0.045;
    const up = chance() < 0.6;
    const lever = mesh(
      new THREE.CylinderGeometry(0.0022, 0.0032, 0.03, 8).translate(0, 0.015, 0),
      materials.chrome,
      x,
      -0.022,
      0.02,
    );

    lever.rotation.x = Math.PI / 2 + (up ? -0.55 : 0.55);
    lever.add(mesh(new THREE.SphereGeometry(0.0045, 10, 8), materials.chrome, 0, 0.03, 0));
    holder.add(
      mesh(facingOut(new THREE.CylinderGeometry(0.008, 0.01, 0.01, 16)), materials.brass, x, -0.022, 0.017),
      lever,
      mesh(new THREE.SphereGeometry(0.0035, 8, 6), up ? materials.ledOn : materials.ledOff, x, -0.05, 0.013),
    );
  }

  return holder;
};

export const buildVent = (width, height, materials) => {
  const holder = new THREE.Group();
  const count = Math.floor((height - 0.03) / 0.016);
  const louvres = new THREE.InstancedMesh(new THREE.BoxGeometry(width - 0.03, 0.003, 0.018), materials.trim, count);
  const tilt = new THREE.Quaternion().setFromAxisAngle(AXIS_X, -0.7);
  const matrix = new THREE.Matrix4();

  for (let index = 0; index < count; index += 1) {
    matrix.compose(new THREE.Vector3(0, -height / 2 + 0.022 + index * 0.016, 0.016), tilt, UNIT);
    louvres.setMatrixAt(index, matrix);
  }

  holder.add(
    mesh(new THREE.BoxGeometry(width, height, 0.014), materials.trim, 0, 0, 0.007),
    mesh(new THREE.PlaneGeometry(width - 0.02, height - 0.02), materials.void, 0, 0, 0.0142),
    mesh(new THREE.BoxGeometry(0.01, height, 0.026), materials.trim, -width / 2 + 0.005, 0, 0.013),
    mesh(new THREE.BoxGeometry(0.01, height, 0.026), materials.trim, width / 2 - 0.005, 0, 0.013),
    louvres,
    ...screws(width / 2 - 0.005, height / 2 - 0.008, 0.027, materials),
  );
  return holder;
};

export const buildSticker = () => {
  const group = new THREE.Group();
  const sticker = mesh(
    new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: createStickerTexture(stickerArt),
      roughness: 0.4,
      alphaTest: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    0,
    0.0004,
    0,
  );

  sticker.userData.noShadow = true;
  sticker.receiveShadow = true;
  group.add(sticker);
  return group;
};

export const buildCommUnit = (materials) => {
  const group = new THREE.Group();
  const { holder, screen } = buildScreen({ kind: "readout", palette: "amber", width: 0.05, height: 0.026 }, materials);
  const antenna = mesh(new THREE.CylinderGeometry(0.0018, 0.003, 0.16, 8), materials.rubber, 0.065, 0.15, -0.04);

  antenna.add(mesh(new THREE.SphereGeometry(0.003, 8, 6), materials.chrome, 0, 0.08, 0));
  holder.rotation.x = -Math.PI / 2;
  holder.scale.z = 0.12;
  holder.position.set(-0.035, 0.07, -0.02);
  antenna.rotation.z = -0.25;
  group.add(mesh(new THREE.BoxGeometry(0.17, 0.07, 0.11), materials.plastic, 0, 0.035, 0), holder, antenna);

  for (let slot = 0; slot < 6; slot += 1) {
    group.add(mesh(new THREE.BoxGeometry(0.045, 0.001, 0.004), materials.void, 0.045, 0.0705, -0.03 + slot * 0.009));
  }
  [-0.05, -0.015].forEach((x) => {
    const knob = mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.012, 24), materials.rubber, x, 0.076, 0.032);
    knob.rotation.y = random(0, Math.PI * 2);
    knob.add(mesh(new THREE.BoxGeometry(0.002, 0.001, 0.009), materials.paint, 0, 0.0065, 0.004));
    group.add(knob);
  });
  group.add(mesh(new THREE.SphereGeometry(0.003, 8, 6), materials.ledOn, 0.02, 0.071, 0.035));
  return {
    group,
    screen,
    ports: [port("comm", 0.05, 0.012, -0.055, 0, 0, -1)],
  };
};

export const buildCalculator = (materials) => {
  const group = new THREE.Group();
  const top = CALCULATOR.height;
  const keys = KEY_ROWS.flatMap((labels, row) =>
    labels.map((label, column) => {
      const style = styleFor(label, row);
      return {
        label,
        style,
        ink: KEY_STYLES[style].ink,
        secondary: SECONDARY[label],
        x: (column - 2) * KEY_PITCH.x,
        z: KEY_FIRST_ROW + row * KEY_PITCH.z,
        width: KEY_SIZE.width,
        depth: row === 0 ? KEY_SIZE.softDepth : KEY_SIZE.depth,
        height: KEY_STYLES[style].height,
      };
    }),
  );
  const face = createCalculatorFace({ width: FACE.width, height: FACE.length, screen: CALCULATOR_SCREEN, keys });
  const legends = createKeyLegends(keys);
  const screen = createScreen("graph", "lime", 256, 128);
  const keyGeometry = {};
  const legendGeometry = keys.map(({ x, z, width, depth, height }, index) => {
    const cell = legends.cell(index);
    const plane = new THREE.PlaneGeometry(width * 0.86, depth * 0.78).rotateX(-Math.PI / 2);
    const uv = plane.attributes.uv;
    for (let vertex = 0; vertex < uv.count; vertex += 1) {
      uv.setXY(vertex, cell.u + uv.getX(vertex) * cell.width, cell.v + uv.getY(vertex) * cell.height);
    }
    return plane.translate(x, top + height + 0.00015, z);
  });

  keys.forEach(({ style, x, z, width, depth, height }) => {
    keyGeometry[style] ??= [];
    keyGeometry[style].push(
      new RoundedBoxGeometry(width, height, depth, 2, Math.min(height, depth) * 0.35).translate(x, top + height / 2, z),
    );
  });

  const legendMesh = new THREE.Mesh(
    mergeGeometries(legendGeometry),
    new THREE.MeshStandardMaterial({ map: legends.texture, transparent: true, depthWrite: false, roughness: 0.5 }),
  );
  const faceMesh = mesh(
    new THREE.PlaneGeometry(FACE.width, FACE.length).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: face, roughness: 0.62, metalness: 0.05 }),
    0,
    top + 0.00005,
    0,
  );
  const display = mesh(
    new THREE.PlaneGeometry(CALCULATOR_SCREEN.width, CALCULATOR_SCREEN.height).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: screen.texture, color: new THREE.Color().setScalar(1.5), toneMapped: false }),
    CALCULATOR_SCREEN.x,
    top + 0.0002,
    CALCULATOR_SCREEN.z,
  );
  const cover = mesh(
    new THREE.PlaneGeometry(CALCULATOR_SCREEN.width + 0.006, CALCULATOR_SCREEN.height + 0.006).rotateX(-Math.PI / 2),
    materials.glass,
    CALCULATOR_SCREEN.x,
    top + 0.0006,
    CALCULATOR_SCREEN.z,
  );

  [legendMesh, faceMesh, display, cover].forEach((item) => {
    item.userData.noShadow = true;
  });
  group.add(
    mesh(
      new RoundedBoxGeometry(CALCULATOR.width, CALCULATOR.height, CALCULATOR.length, 4, 0.0045),
      materials.plastic,
      0,
      CALCULATOR.height / 2,
      0,
    ),
    faceMesh,
    display,
    cover,
    ...Object.entries(keyGeometry).map(
      ([style, geometries]) =>
        new THREE.Mesh(
          mergeGeometries(geometries),
          new THREE.MeshStandardMaterial({ color: KEY_STYLES[style].colour, roughness: 0.5, metalness: 0.02 }),
        ),
    ),
    legendMesh,
  );

  return { group, screen };
};
