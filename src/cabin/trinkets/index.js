import * as THREE from "three";
import { buildCalculator } from "../buildProps";
import buildAstroDuck from "./astroDuck";
import buildDiceSet from "./diceSet";
import buildFuzzyDice from "./fuzzyDice";
import buildGhosts from "./ghosts";
import { ease } from "./kit";
import buildLavaLamp from "./lavaLamp";
import buildNewtonsCradle from "./newtonsCradle";
import buildSnowGlobe from "./snowGlobe";
import buildSpaceCactus from "./spaceCactus";

const POP_SECONDS = 0.8;
const PORTHOLE_HEIGHT = 1.58;
const TERMINAL_HEIGHT = 0.36;
const DESK_GAP = 0.015;
const DESK_SETBACK = 0.15;
const SIDES = { left: -1, right: 1 };

const buildDeskCalculator = ({ materials }) => {
  const { group, screen } = buildCalculator(materials);
  const update = (time) => {
    if (time < screen.next) return;
    screen.draw(time);
    screen.next = time + screen.interval;
  };
  return { group, update };
};

const DECOR = {
  calculator: { build: buildDeskCalculator, size: 1, gap: 0.03 },
  "lava-lamp": { build: buildLavaLamp, size: 2.7 },
  "space-cactus": { build: buildSpaceCactus, size: 1.8 },
  "snow-globe": { build: buildSnowGlobe, size: 1.9 },
  "newtons-cradle": { build: buildNewtonsCradle, size: 1.8, turn: 0.3 },
  ghosts: { build: buildGhosts, size: 1.6 },
  "dice-set": { build: buildDiceSet, size: 1.4 },
  "astro-duck": { build: buildAstroDuck, porthole: { x: -0.06, y: PORTHOLE_HEIGHT - 0.159, z: -0.01, turn: Math.PI / 2 + 0.9, roll: -0.4, size: 1.3 } },
  "fuzzy-dice": { build: buildFuzzyDice, porthole: { x: -0.06, y: PORTHOLE_HEIGHT + 0.215, z: 0.03, turn: 0.4 } },
};

const measure = (group) => {
  const box = new THREE.Box3();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry.computeBoundingSphere();
    if (object.geometry.boundingSphere.radius >= 0.5) return;
    object.geometry.computeBoundingBox();
    box.union(object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
  });
  return box;
};

const footprint = ({ min, max }, size, angle) => {
  const corners = [
    [min.x, min.z],
    [min.x, max.z],
    [max.x, min.z],
    [max.x, max.z],
  ].map(([x, z]) => [size * (x * Math.cos(angle) + z * Math.sin(angle)), size * (z * Math.cos(angle) - x * Math.sin(angle))]);
  const xs = corners.map(([x]) => x);
  return { minX: Math.min(...xs), maxX: Math.max(...xs) };
};

const solid = (material) => !material.transparent && !material.transmission && !material.isMeshBasicMaterial;

const still = (object) => {
  for (let node = object; node; node = node.parent) if (node.userData.moving) return false;
  return true;
};

const reveal = (decor, shown) => {
  decor.group.visible = shown;
  decor.lights.forEach((light) => {
    light.intensity = shown ? light.userData.intensity : 0;
  });
};

const overshoot = (value) => {
  const lift = 1.70158;
  const step = value - 1;
  return 1 + step * step * ((lift + 1) * step + lift);
};

const createDecor = ({ porthole, sounds, materials }) => {
  const desk = new THREE.Group();
  const slots = { left: new THREE.Group(), right: new THREE.Group() };
  let wanted = [];
  let clock = 0;
  let loaded = false;
  let shifted = false;

  const make = (id) => {
    const { build, size = 1, porthole: spot } = DECOR[id];
    const decor = build({ sounds, materials });
    const holder = new THREE.Group();
    const lights = [];

    holder.add(decor.group);
    decor.group.traverse((object) => {
      if (object.isLight) lights.push(object);
    });
    lights.forEach((light) => {
      light.userData.intensity = light.intensity;
      holder.attach(light);
    });
    if (spot) {
      holder.position.set(spot.x, spot.y, spot.z);
      holder.rotation.set(0, spot.turn, spot.roll ?? 0, "ZYX");
      holder.scale.setScalar(spot.size ?? 1);
      porthole.add(holder);
    } else {
      holder.scale.setScalar(size);
    }
    holder.traverse((object) => {
      if (!object.isMesh) return;
      object.receiveShadow = true;
      object.castShadow = !spot && still(object) && (object.userData.solidShadow || [object.material].flat().every(solid));
      object.userData.noShadow = true;
    });

    const made = { ...decor, holder, lights, bounds: spot ? null : measure(decor.group), place: null, shownAt: -Infinity, popping: false };
    if (!spot) desk.add(holder);
    reveal(made, false);
    return [id, made];
  };
  const built = Object.fromEntries(Object.keys(DECOR).map(make));

  desk.add(slots.left, slots.right);

  const placeFor = (id, { left, right, porthole: hanging }) => {
    if (DECOR[id].porthole) return hanging.includes(id) ? "porthole" : null;
    if (id === left) return "left";
    return id === right ? "right" : null;
  };

  const show = (choice) => {
    wanted = Object.keys(DECOR).filter((id) => placeFor(id, choice));
    Object.entries(built).forEach(([id, decor]) => {
      const place = placeFor(id, choice);
      if (decor.place === place) return;

      decor.place = place;
      shifted = true;
      reveal(decor, Boolean(place));
      if (!place) return;
      decor.shownAt = loaded ? clock : -Infinity;
      if (!slots[place]) return;

      const { size = 1, turn = 0, gap = 0 } = DECOR[id];
      const angle = SIDES[place] * turn;
      const { minX, maxX } = footprint(decor.bounds, size, angle);
      decor.holder.rotation.y = angle;
      decor.holder.position.set((place === "left" ? -maxX : -minX) + SIDES[place] * gap, 0, 0);
      slots[place].add(decor.holder);
    });
    loaded = true;
  };

  const placeDesk = ({ centre, width, height, eye }) => {
    const perspective = (eye.z - centre.z + DESK_SETBACK) / (eye.z - centre.z);
    Object.entries(SIDES).forEach(([side, sign]) => {
      const slot = slots[side];
      slot.position.set((centre.x + (sign * width) / 2) * perspective + sign * DESK_GAP, 0, centre.z - DESK_SETBACK);
      slot.rotation.y = Math.atan2(eye.x - slot.position.x, eye.z - slot.position.z);
      slot.scale.setScalar(height / TERMINAL_HEIGHT);
    });
  };

  const update = (time) => {
    const delta = Math.min(time - clock, 0.1);
    let moved = shifted;
    clock = time;
    shifted = false;
    wanted.forEach((id) => {
      const decor = built[id];
      const grow = Math.min(1, (time - decor.shownAt) / POP_SECONDS);
      const popping = grow < 1;
      decor.group.scale.setScalar(popping ? Math.max(0.001, overshoot(ease(grow))) : 1);
      decor.update(time, delta);
      moved ||= popping || decor.popping;
      decor.popping = popping;
    });
    return moved;
  };

  return { desk, show, placeDesk, update };
};

export default createDecor;
