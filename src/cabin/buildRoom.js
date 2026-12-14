import * as THREE from "three";
import {
  buildCommUnit,
  buildDataPad,
  buildGauge,
  buildLamp,
  buildMug,
  buildNotepad,
  buildScreen,
  buildSwitchPanel,
  buildVent,
  glowing,
} from "./buildProps";
import {
  createBrushedMaps,
  createDeskMaps,
  createDotTexture,
  createHullMaps,
  createSmudgeTexture,
  pick,
  random,
} from "./textures";

const toRadians = THREE.MathUtils.degToRad;

const WALL_RADIUS = 1.2;
const WALL_HEIGHT = 2.1;
const HULL_THICKNESS = 0.26;
const HULL_METRES = 1.2;
const DESK_METRES = 0.9;
const VERTICES = [-112, -88, -66, -46, -27, -9, 18, 58, 82, 108];
const PORTHOLE_FACET = 6;
const PORTHOLE_RADIUS = 0.22;
const PORTHOLE_HEIGHT = 1.58;
const MONITOR_INTENSITY = 2.2;
const LAMP_INTENSITY = 0.2;
const SPILL_INTENSITY = 0.35;
const DUST_COUNT = 360;
const DUST_MIN = new THREE.Vector3(-0.95, 0.95, -1.1);
const DUST_SIZE = new THREE.Vector3(1.9, 1.05, 0.6);
const LED_COLOURS = ["#ffb040", "#ff3b2f", "#46e0ff", "#9dff5a", "#ff4fae"];

const SCREENS = [
  { facet: 0, kind: "orbit", palette: "cyan", width: 0.28, height: 0.2, x: 0, y: 1.5 },
  { facet: 1, kind: "text", palette: "amber", width: 0.3, height: 0.22, x: 0, y: 1.42 },
  { facet: 2, kind: "orbit", palette: "amber", width: 0.32, height: 0.24, x: 0, y: 1.46 },
  { facet: 2, kind: "readout", palette: "amber", width: 0.14, height: 0.09, x: -0.1, y: 1.13 },
  { facet: 3, kind: "neon", palette: "pink", width: 0.17, height: 0.25, x: -0.04, y: 1.25 },
  { facet: 3, kind: "radar", palette: "cyan", width: 0.2, height: 0.16, x: -0.06, y: 1.66 },
  { facet: 3, kind: "text", palette: "red", width: 0.1, height: 0.13, x: 0.12, y: 1.46 },
  { facet: 4, kind: "graph", palette: "cyan", width: 0.24, height: 0.14, x: -0.04, y: 1.78 },
  { facet: 5, kind: "text", palette: "amber", width: 0.44, height: 0.12, x: 0, y: 1.82 },
  { facet: 6, kind: "readout", palette: "cyan", width: 0.12, height: 0.08, x: -0.3, y: 1.86 },
  { facet: 7, kind: "graph", palette: "cyan", width: 0.22, height: 0.15, x: 0, y: 1.56 },
  { facet: 7, kind: "text", palette: "lime", width: 0.13, height: 0.19, x: -0.06, y: 1.16 },
  { facet: 8, kind: "text", palette: "cyan", width: 0.26, height: 0.2, x: 0, y: 1.46 },
];

const GAUGES = [
  { facet: 3, x: -0.13, y: 1.46, radius: 0.04, label: "PSI" },
  { facet: 4, x: 0.15, y: 1.8, radius: 0.042, label: "KPA" },
  { facet: 6, x: 0.11, y: 1.12, radius: 0.04, label: "O2 %" },
  { facet: 6, x: 0.22, y: 1.12, radius: 0.034, label: "AMP" },
  { facet: 7, x: 0.12, y: 1.8, radius: 0.045, label: "RAD" },
];

const SWITCH_PANELS = [
  { facet: 6, x: -0.06, y: 1.12, lines: ["AUX POWER", "BUS 2"], count: 3 },
  { facet: 2, x: 0.1, y: 1.82, lines: ["CABIN", "LIGHTS"], count: 4 },
];

const VENTS = [
  { facet: 3, x: -0.04, y: 1.88, width: 0.22, height: 0.1 },
  { facet: 7, x: 0, y: 1.32, width: 0.22, height: 0.18 },
];

const CABLE_RUNS = [
  { facet: 3, x: -0.18, count: 3 },
  { facet: 6, x: 0.38, count: 2 },
];

const DESK_PROPS = [
  { build: buildLamp, x: -0.57, z: -0.78, turn: 0 },
  { build: buildNotepad, x: -0.5, z: -0.52, turn: 0.7 },
  { build: buildMug, x: -0.4, z: -0.62, turn: Math.PI - 0.3 },
  { build: buildDataPad, x: 0.43, z: -0.6, turn: -0.4 },
  { build: buildCommUnit, x: 0.57, z: -0.78, turn: -0.65 },
];

const polar = (degrees, radius, y = 0) =>
  new THREE.Vector3(Math.sin(toRadians(degrees)) * radius, y, -Math.cos(toRadians(degrees)) * radius);

const tiled = (geometry, width, height) => {
  const uv = geometry.attributes.uv;
  const offsetX = Math.random();
  const offsetY = Math.random();
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, uv.getX(index) * width + offsetX, uv.getY(index) * height + offsetY);
  }
  return geometry;
};

const repeat = (maps, metres) => {
  Object.values(maps).forEach((texture) => texture.repeat.setScalar(1 / metres));
  return maps;
};

const castShadows = (light, { size, radius, near, far, normalBias }) => {
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = normalBias;
  light.shadow.radius = radius;
  light.shadow.camera.near = near;
  light.shadow.camera.far = far;
};

const pointLight = (colour, intensity, distance, position) => {
  const light = new THREE.PointLight(colour, intensity, distance, 2);
  light.position.copy(position);
  return light;
};

const createMaterials = () => {
  const hull = repeat(createHullMaps(), HULL_METRES);
  const desk = repeat(createDeskMaps(), DESK_METRES);
  const brushed = repeat(createBrushedMaps(), 0.3);
  const standard = (color, roughness, metalness, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  return {
    hull: standard(0xffffff, 1, 0.45, { ...hull, bumpScale: 2.5 }),
    desk: standard(0xffffff, 1, 0.2, { ...desk, bumpScale: 1.5 }),
    trim: standard(0x2c2e33, 1, 0.75, { map: brushed.map, roughnessMap: brushed.roughnessMap }),
    shade: standard(0x2a2724, 1, 0.8, { roughnessMap: brushed.roughnessMap, side: THREE.DoubleSide }),
    brass: standard(0x8a6a45, 0.35, 0.85),
    chrome: standard(0xc9ccd1, 0.22, 1),
    rubber: standard(0x0f0f11, 0.7, 0.05),
    cables: [standard(0x0f0f11, 0.7, 0.05), standard(0x4a1712, 0.6, 0.05), standard(0x5a4614, 0.6, 0.05)],
    plastic: standard(0x26272b, 0.5, 0.1),
    key: standard(0x1c1c1f, 0.55, 0.05),
    enamel: standard(0x29453f, 0.28, 0.05),
    enamelInside: standard(0xd8d4c8, 0.3, 0),
    rim: standard(0x1a1c1e, 0.4, 0.6),
    coffee: standard(0x1a0d06, 0.06, 0),
    board: standard(0x4a3826, 0.8, 0),
    needle: standard(0xc8241a, 0.4, 0.1),
    paint: standard(0xe8e2d0, 0.6, 0),
    ledOff: standard(0x3a0d0a, 0.4, 0),
    ledOn: glowing("#ff7a2a", 3),
    void: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    glass: standard(0x9fc4ff, 0.04, 1, { transparent: true, opacity: 0.07, depthWrite: false }),
    smudge: new THREE.MeshBasicMaterial({
      color: 0x9fb4d8,
      alphaMap: createSmudgeTexture(),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  };
};

const createFacets = () =>
  VERTICES.slice(1).map((end, index) => {
    const start = VERTICES[index];
    const from = polar(start, WALL_RADIUS);
    const to = polar(end, WALL_RADIUS);
    const holder = new THREE.Group();

    holder.position.copy(from.clone().lerp(to, 0.5));
    holder.rotation.y = -toRadians((start + end) / 2);
    holder.updateMatrixWorld();
    return { index, holder, width: from.distanceTo(to) };
  });

const buildPortholeWall = (width, materials) => {
  const half = width / 2 + 0.03;
  const shape = new THREE.Shape();
  const hole = new THREE.Path();

  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, WALL_HEIGHT);
  shape.lineTo(-half, WALL_HEIGHT);
  shape.closePath();
  hole.absarc(0, PORTHOLE_HEIGHT, PORTHOLE_RADIUS, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: HULL_THICKNESS, bevelEnabled: false, curveSegments: 72 });
  geometry.translate(0, 0, -HULL_THICKNESS);
  return new THREE.Mesh(geometry, materials.hull);
};

const buildPortholeFrame = (materials) => {
  const frame = new THREE.Group();
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(PORTHOLE_RADIUS, PORTHOLE_RADIUS, HULL_THICKNESS, 72, 1, true),
    materials.trim.clone(),
  );
  const outer = new THREE.Mesh(new THREE.TorusGeometry(PORTHOLE_RADIUS + 0.06, 0.055, 24, 96), materials.trim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(PORTHOLE_RADIUS + 0.135, 0.018, 12, 96), materials.trim);
  const seal = new THREE.Mesh(new THREE.TorusGeometry(PORTHOLE_RADIUS, 0.018, 12, 96), materials.rubber);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(PORTHOLE_RADIUS + 0.158, 0.005, 8, 128), glowing("#4f8dff", 3));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(PORTHOLE_RADIUS, 72), materials.glass);
  const smudge = new THREE.Mesh(new THREE.CircleGeometry(PORTHOLE_RADIUS, 72), materials.smudge);
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.013, 0.022, 10), materials.brass, 16);
  const matrix = new THREE.Matrix4();
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

  sleeve.material.side = THREE.BackSide;
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.z = -HULL_THICKNESS / 2;
  outer.position.z = 0.025;
  lip.position.z = 0.006;
  seal.position.z = -HULL_THICKNESS + 0.05;
  glow.position.z = 0.008;
  glass.position.z = -HULL_THICKNESS + 0.04;
  smudge.position.z = -HULL_THICKNESS + 0.042;
  [glass, smudge, glow].forEach((item) => {
    item.userData.noShadow = true;
  });

  for (let index = 0; index < 16; index += 1) {
    const angle = (index / 16) * Math.PI * 2;
    const radius = PORTHOLE_RADIUS + 0.1;
    matrix.compose(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.08), tilt, new THREE.Vector3(1, 1, 1));
    bolts.setMatrixAt(index, matrix);
  }

  frame.position.y = PORTHOLE_HEIGHT;
  frame.add(sleeve, outer, lip, seal, glow, glass, smudge, bolts);
  return frame;
};

const buildHangingCables = (materials) =>
  Array.from({ length: 26 }, () => {
    const from = random(-78, 78);
    const start = polar(from, WALL_RADIUS * 0.9, random(1.96, 2.08));
    const end = polar(from + random(-22, 22), WALL_RADIUS * 0.9, random(1.6, 2.04));
    const middle = start.clone().lerp(end, 0.5);

    middle.multiplyScalar(random(0.86, 0.95));
    middle.y = Math.min(start.y, end.y) - random(0.04, 0.22);
    const curve = new THREE.CatmullRomCurve3([start, middle, end]);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 40, random(0.005, 0.014), 8), pick(materials.cables));
  });

const buildCableRun = ({ x, count }, materials) => {
  const group = new THREE.Group();

  for (let index = 0; index < count; index += 1) {
    const points = [];
    for (let y = WALL_HEIGHT; y > 0.75; y -= 0.15) {
      points.push(new THREE.Vector3(x + index * 0.016 + random(-0.003, 0.003), y, 0.022 + random(0, 0.006)));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, random(0.005, 0.008), 8),
        pick(materials.cables),
      ),
    );
  }
  for (let y = 1.05; y < 1.95; y += 0.27) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(count * 0.016 + 0.014, 0.012, 0.024), materials.trim);
    clip.position.set(x + (count - 1) * 0.008, y, 0.024);
    group.add(clip);
  }
  return group;
};

const buildMonitorBody = (materials) => {
  const body = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.3).translate(0, 0, -0.15), materials.plastic);
  const back = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, Math.SQRT1_2, 0.7, 4, 1)
      .rotateY(Math.PI / 4)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, -0.65),
    materials.plastic,
  );

  body.add(shell, back);
  return body;
};

const buildDust = () => {
  const base = Float32Array.from({ length: DUST_COUNT * 3 }, Math.random);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(DUST_COUNT * 3), 3);
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map: createDotTexture(),
      color: 0x8fa8d8,
      size: 0.0035,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );

  geometry.setAttribute("position", position);

  const update = (time) => {
    for (let index = 0; index < DUST_COUNT; index += 1) {
      const offset = index * 3;
      const phase = base[offset] * 40;
      position.setXYZ(
        index,
        DUST_MIN.x + base[offset] * DUST_SIZE.x + Math.sin(time * 0.13 + phase) * 0.03,
        DUST_MIN.y + ((base[offset + 1] + time * 0.006) % 1) * DUST_SIZE.y,
        DUST_MIN.z + base[offset + 2] * DUST_SIZE.z + Math.cos(time * 0.11 + phase) * 0.03,
      );
    }
    position.needsUpdate = true;
  };

  update(0);
  geometry.computeBoundingSphere();
  return { points, update };
};

const buildRoom = () => {
  const group = new THREE.Group();
  const materials = createMaterials();
  const facets = createFacets();
  const screens = [];
  const gauges = [];
  const greebles = [];
  const leds = [];
  const occupied = [];
  const local = new THREE.Matrix4();
  const identity = new THREE.Quaternion();

  const mount = (facet, object, x, y, width, height) => {
    object.position.set(x, y, 0);
    facets[facet].holder.add(object);
    occupied.push({ facet, x, y, width: width / 2 + 0.03, height: height / 2 + 0.03 });
  };

  const isFree = (facet, x, y) =>
    occupied.every((area) => area.facet !== facet || Math.abs(x - area.x) > area.width || Math.abs(y - area.y) > area.height);

  const addGreeble = (facet, x, y, width, height, depth) => {
    local.compose(new THREE.Vector3(x, y, depth / 2), identity, new THREE.Vector3(width, height, depth));
    greebles.push(local.clone().premultiply(facet.holder.matrixWorld));
    return depth;
  };

  const addLed = (facet, x, y, z) => {
    local.makeTranslation(x, y, z);
    leds.push({
      matrix: local.clone().premultiply(facet.holder.matrixWorld),
      colour: new THREE.Color(pick(LED_COLOURS)).multiplyScalar(2.5),
    });
  };

  SCREENS.forEach((config) => {
    const { holder, screen } = buildScreen(config, materials);
    mount(config.facet, holder, config.x, config.y, config.width, config.height);
    holder.position.z = 0.02;
    screens.push(screen);
  });

  GAUGES.forEach(({ facet, x, y, radius, label }) => {
    const gauge = buildGauge(label, radius, materials);
    mount(facet, gauge.holder, x, y, radius * 2.4, radius * 2.4);
    gauges.push(gauge);
  });

  SWITCH_PANELS.forEach(({ facet, x, y, lines, count }) =>
    mount(facet, buildSwitchPanel(lines, count, materials), x, y, count * 0.045 + 0.03, 0.13),
  );

  VENTS.forEach(({ facet, x, y, width, height }) => mount(facet, buildVent(width, height, materials), x, y, width, height));

  CABLE_RUNS.forEach((run) => facets[run.facet].holder.add(buildCableRun(run, materials)));

  facets.forEach((facet) => {
    const half = facet.width / 2 - 0.04;
    const isPorthole = facet.index === PORTHOLE_FACET;
    const isClear = (x, y) =>
      isFree(facet.index, x, y) && (!isPorthole || Math.hypot(x, y - PORTHOLE_HEIGHT) > PORTHOLE_RADIUS + 0.24);
    const wall = isPorthole
      ? buildPortholeWall(facet.width, materials)
      : new THREE.Mesh(
          tiled(new THREE.BoxGeometry(facet.width + 0.06, WALL_HEIGHT, HULL_THICKNESS), facet.width, WALL_HEIGHT),
          materials.hull,
        );

    if (!isPorthole) wall.position.set(0, WALL_HEIGHT / 2, -HULL_THICKNESS / 2);
    facet.holder.add(wall);
    if (isPorthole) facet.holder.add(buildPortholeFrame(materials));

    [1.97, 2.035].forEach((y, index) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, facet.width + 0.06, 14),
        index ? materials.brass : materials.trim,
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, y, 0.045);
      facet.holder.add(pipe);
    });

    for (let x = -half + random(0, 0.1); x < half; x += random(0.18, 0.3)) {
      addGreeble(facet, x, 2.0, 0.018, 0.11, 0.07);
    }

    for (let count = 0; count < 40; count += 1) {
      const x = random(-half, half);
      const y = random(0.95, 1.94);
      if (isClear(x, y)) addGreeble(facet, x, y, random(0.02, 0.16), random(0.015, 0.12), random(0.008, 0.05));
    }

    for (let cluster = 0; cluster < 6; cluster += 1) {
      const x = random(-half + 0.08, half - 0.08);
      const y = random(1.0, 1.92);
      const lights = Math.floor(random(3, 8));
      if (isClear(x, y)) {
        const depth = addGreeble(facet, x, y, lights * 0.02 + 0.03, 0.04, 0.03);
        for (let light = 0; light < lights; light += 1) {
          addLed(facet, x + (light - (lights - 1) / 2) * 0.02, y, depth + 0.003);
        }
      }
    }
  });

  VERTICES.forEach((degrees) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, WALL_HEIGHT, 0.12), materials.trim);
    rib.position.copy(polar(degrees, WALL_RADIUS * 0.985, WALL_HEIGHT / 2));
    rib.rotation.y = -toRadians(degrees);
    group.add(rib);
  });

  const greebleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materials.trim, greebles.length);
  greebles.forEach((matrix, index) => greebleMesh.setMatrixAt(index, matrix));

  const ledMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.008, 0.008, 0.004),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    leds.length,
  );
  leds.forEach(({ matrix, colour }, index) => {
    ledMesh.setMatrixAt(index, matrix);
    ledMesh.setColorAt(index, colour);
  });
  ledMesh.userData.noShadow = true;

  const ceiling = new THREE.Mesh(tiled(new THREE.PlaneGeometry(4, 4), 4, 4), materials.hull);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), materials.rubber);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_HEIGHT;
  floor.rotation.x = -Math.PI / 2;

  const portholeFacet = facets[PORTHOLE_FACET].holder;
  const portholeCentre = portholeFacet.localToWorld(new THREE.Vector3(0, PORTHOLE_HEIGHT, -HULL_THICKNESS));
  const outward = portholeCentre.clone().setY(0).normalize();

  const windowLight = new THREE.SpotLight(0xb4ccff, 12, 7, 0.42, 0.8, 2);
  windowLight.position.copy(portholeCentre).addScaledVector(outward, 1.5).add(new THREE.Vector3(0, 0.8, 0));
  windowLight.target.position.set(0.15, 1.0, -0.65);
  castShadows(windowLight, { size: 2048, radius: 4, near: 0.3, far: 6, normalBias: 0.01 });

  const neon = SCREENS.find(({ kind }) => kind === "neon");
  const neonLight = new THREE.SpotLight(0xff3d9a, 1.2, 2.2, 1.2, 1, 2);
  neonLight.position.set(neon.x, neon.y, 0.12);
  neonLight.target.position.set(neon.x + 0.15, neon.y - 0.35, 0.9);
  castShadows(neonLight, { size: 1024, radius: 9, near: 0.05, far: 2.5, normalBias: 0.006 });
  facets[neon.facet].holder.add(neonLight, neonLight.target);

  const monitorLight = new THREE.SpotLight(0x5cff9a, 0, 2.4, 1.15, 0.9, 2);
  const monitorSpill = new THREE.PointLight(0x5cff9a, 0, 0.9, 2);
  const warmFill = pointLight(0xff8a3a, 1.0, 2.4, polar(-56, 0.85, 1.45));
  castShadows(monitorSpill, { size: 512, radius: 10, near: 0.04, far: 0.9, normalBias: 0.004 });
  castShadows(warmFill, { size: 512, radius: 6, near: 0.05, far: 2.4, normalBias: 0.006 });
  const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.025), glowing("#5b95ff", 4));
  const warmBar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.025), glowing("#ff9a48", 3));
  blueBar.position.copy(polar(70, 1.08, 1.99));
  blueBar.rotation.y = -toRadians(70);
  blueBar.userData.noShadow = true;
  warmBar.position.copy(polar(-56, 1.08, 1.99));
  warmBar.rotation.y = toRadians(56);
  warmBar.userData.noShadow = true;

  const desk = new THREE.Group();
  const deskTop = new THREE.Mesh(tiled(new THREE.BoxGeometry(2.6, 0.05, 1.3), 2.6, 1.3), materials.desk);
  const monitorBody = buildMonitorBody(materials);
  let lamp = null;

  deskTop.position.set(0, -0.025, -0.8);
  desk.add(deskTop);
  DESK_PROPS.forEach(({ build, x, z, turn }) => {
    const built = build(materials);
    const prop = built.group ?? built;
    prop.position.set(x, 0, z);
    prop.rotation.y = turn;
    desk.add(prop);
    if (built.screen) screens.push(built.screen);
    if (!built.light) return;
    lamp = built.light;
    castShadows(lamp, { size: 1024, radius: 5, near: 0.02, far: 1.6, normalBias: 0.004 });
  });

  const dust = buildDust();

  group.add(
    ...facets.map(({ holder }) => holder),
    ...buildHangingCables(materials),
    greebleMesh,
    ledMesh,
    ceiling,
    floor,
    desk,
    monitorBody,
    dust.points,
    windowLight,
    windowLight.target,
    monitorLight,
    monitorLight.target,
    monitorSpill,
    blueBar,
    warmBar,
    warmFill,
    pointLight(0x4a86ff, 1.4, 2.6, polar(66, 0.85, 1.85)),
    pointLight(0x2f5dff, 0.6, 2.2, polar(5, 0.7, 2.0)),
    pointLight(0x6f9cff, 0.35, 1.4, polar(40, 0.75, 1.2)),
    new THREE.HemisphereLight(0x1b2842, 0x080604, 0.22),
  );

  group.traverse((object) => {
    if (!object.isMesh || object.userData.noShadow) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });

  const placeMonitor = ({ centre, base, width, height, depth }) => {
    desk.position.y = base.y;
    monitorBody.position.set(centre.x, centre.y - height * 0.04, centre.z - 0.002);
    monitorBody.scale.set(width * 0.92, height * 0.92, depth);
    monitorLight.position.set(centre.x, centre.y, centre.z + 0.03);
    monitorLight.target.position.set(centre.x, base.y, centre.z + 0.6);
    monitorSpill.position.set(centre.x, centre.y - height * 0.1, centre.z + 0.06);
  };

  let nextBlink = 0;
  const dim = new THREE.Color(0.08, 0.08, 0.08);

  const update = (time, glow) => {
    screens.forEach((screen) => {
      if (time < screen.next) return;
      screen.draw(time);
      screen.next = time + screen.interval;
    });
    gauges.forEach((gauge) => gauge.update(time));
    dust.update(time);

    monitorLight.intensity = glow * MONITOR_INTENSITY * (0.96 + Math.random() * 0.04);
    monitorSpill.intensity = (monitorLight.intensity / MONITOR_INTENSITY) * SPILL_INTENSITY;
    lamp.intensity = LAMP_INTENSITY * (0.93 + 0.07 * Math.sin(time * 11) * Math.sin(time * 2.7));

    if (time < nextBlink) return;
    nextBlink = time + 0.3;
    for (let blink = 0; blink < 6; blink += 1) {
      const index = Math.floor(Math.random() * leds.length);
      ledMesh.setColorAt(index, Math.random() < 0.5 ? dim : leds[index].colour);
    }
    ledMesh.instanceColor.needsUpdate = true;
  };

  return { group, placeMonitor, update, porthole: { position: portholeCentre } };
};

export default buildRoom;
