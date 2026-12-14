import * as THREE from "three";
import buildAstroDuck from "./astroDuck";
import buildFishTank from "./fishTank";
import buildFuzzyDice from "./fuzzyDice";
import { ease } from "./kit";
import buildLavaLamp from "./lavaLamp";
import buildNewtonsCradle from "./newtonsCradle";
import buildSnowGlobe from "./snowGlobe";
import buildSpaceCactus from "./spaceCactus";

const SHELF_WIDTH = 0.55;
const SHELF_HEIGHT = 0.112;
const HEADROOM_FILL = 0.94;
const POP_SECONDS = 0.8;
const PORTHOLE_HEIGHT = 1.58;
const TRINKETS = {
  "lava-lamp": { build: buildLavaLamp, shelf: -0.42, depth: 0.05 },
  "space-cactus": { build: buildSpaceCactus, shelf: -0.27, depth: 0.06 },
  "fish-tank": { build: buildFishTank, shelf: 0, depth: 0.09 },
  "snow-globe": { build: buildSnowGlobe, shelf: 0.235, depth: 0.065 },
  "newtons-cradle": { build: buildNewtonsCradle, shelf: 0.4, depth: 0.06, turn: -0.25 },
  "astro-duck": { build: buildAstroDuck, porthole: { x: 0.02, y: PORTHOLE_HEIGHT - 0.185, z: -0.01, turn: Math.PI / 2 + 0.9, size: 1.3 } },
  "fuzzy-dice": { build: buildFuzzyDice, porthole: { x: -0.06, y: PORTHOLE_HEIGHT + 0.215, z: 0.03, turn: 0.4 } },
};

const overshoot = (value) => {
  const lift = 1.70158;
  const step = value - 1;
  return 1 + step * step * ((lift + 1) * step + lift);
};

const createTrinkets = ({ porthole, sounds }) => {
  const shelf = new THREE.Group();
  const built = {};
  let wanted = [];
  let clock = 0;

  const make = (id) => {
    const { build, shelf: across, depth, turn = 0, porthole: spot } = TRINKETS[id];
    const trinket = build({ sounds });
    const holder = new THREE.Group();

    holder.add(trinket.group);
    if (spot) {
      holder.position.set(spot.x, spot.y, spot.z);
      holder.rotation.y = spot.turn;
      holder.scale.setScalar(spot.size ?? 1);
      porthole.add(holder);
    } else {
      holder.position.set(across * SHELF_WIDTH, 0, -depth / 2 - 0.006);
      holder.rotation.y = turn;
      shelf.add(holder);
    }
    holder.traverse((object) => {
      if (object.isMesh) object.receiveShadow = true;
    });
    built[id] = { ...trinket, holder, shownAt: -Infinity };
    return built[id];
  };

  const show = (ids) => {
    wanted = ids.filter((id) => TRINKETS[id]);
    Object.keys(TRINKETS).forEach((id) => {
      const want = wanted.includes(id);
      const trinket = built[id] ?? (want ? make(id) : null);
      if (!trinket || trinket.holder.visible === want) return;
      trinket.holder.visible = want;
      if (want) trinket.shownAt = clock;
    });
  };

  const placeShelf = ({ x, y, z, width, headroom }) => {
    const fit = (headroom * HEADROOM_FILL) / SHELF_HEIGHT;
    shelf.position.set(x, y, z);
    shelf.scale.setScalar(Math.max(0.001, Math.min(THREE.MathUtils.clamp(width / SHELF_WIDTH, 0.5, 1.4), fit)));
  };

  const update = (time) => {
    const delta = Math.min(time - clock, 0.1);
    clock = time;
    wanted.forEach((id) => {
      const trinket = built[id];
      const grow = Math.min(1, (time - trinket.shownAt) / POP_SECONDS);
      trinket.group.scale.setScalar(grow < 1 ? Math.max(0.001, overshoot(ease(grow))) : 1);
      trinket.update(time, delta);
    });
  };

  return { shelf, show, placeShelf, update };
};

export default createTrinkets;
