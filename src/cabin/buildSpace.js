import * as THREE from "three";
import { ATMOSPHERE_SHADER, MOON_SHADER, PLANET_SHADER, SKY_SHADER } from "./spaceShaders";

const toRadians = THREE.MathUtils.degToRad;

const UP = new THREE.Vector3(0, 1, 0);
const PLANET_RADIUS = 600;
const ALTITUDE = 55;
const ATMOSPHERE_HEIGHT = 12;
const HORIZON = toRadians(-1.5);
const BANK = toRadians(6);
const ORBIT_RATE = 0.0011;
const SUN_POWER = 2.0;
const SUN_VIEW = { right: -0.7, up: 0.45, forward: 0.55 };
const PLANET_TURN = new THREE.Euler(1.845, 0.719, -1.543);
const MOON = { distance: 900, radius: 18, right: toRadians(4.5), up: toRadians(4.5) };

const shaderMaterial = (shader, uniforms, extra) =>
  new THREE.ShaderMaterial({
    ...shader,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([key, value]) => [key, { value }])),
    ...extra,
  });

const buildSpace = (porthole) => {
  const group = new THREE.Group();
  const forward = porthole.direction.clone().normalize();
  const right = new THREE.Vector3().crossVectors(forward, UP).normalize();
  const viewUp = new THREE.Vector3().crossVectors(right, forward);
  const limb = Math.asin(PLANET_RADIUS / (PLANET_RADIUS + ALTITUDE));
  const nadir = forward
    .clone()
    .applyAxisAngle(right, -(limb - HORIZON))
    .applyAxisAngle(forward, BANK);
  const travel = right.clone().addScaledVector(nadir, -right.dot(nadir)).normalize();
  const orbitAxis = new THREE.Vector3().crossVectors(travel, nadir).normalize();
  const centre = porthole.position.clone().addScaledVector(nadir, PLANET_RADIUS + ALTITUDE);
  const sun = new THREE.Vector3()
    .addScaledVector(right, SUN_VIEW.right)
    .addScaledVector(viewUp, SUN_VIEW.up)
    .addScaledVector(forward, SUN_VIEW.forward)
    .normalize();
  const planetBase = new THREE.Quaternion().setFromEuler(PLANET_TURN);
  const skyBase = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0, 0.1));
  const orbit = new THREE.Quaternion();
  const inverse = new THREE.Quaternion();
  const atmosphere = { uCentre: centre, uRadius: PLANET_RADIUS, uSun: sun, uSunPower: SUN_POWER };

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 64, 32),
    shaderMaterial(SKY_SHADER, { uPixelAngle: 0.001 }, { side: THREE.BackSide, depthWrite: false }),
  );
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET_RADIUS, 256, 128),
    shaderMaterial(PLANET_SHADER, { ...atmosphere, uSunLocal: new THREE.Vector3(), uTime: 0 }),
  );
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET_RADIUS + ATMOSPHERE_HEIGHT, 256, 128),
    shaderMaterial(ATMOSPHERE_SHADER, atmosphere, {
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    }),
  );
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(MOON.radius, 64, 32),
    shaderMaterial(MOON_SHADER, { uSun: sun, uSunPower: SUN_POWER }),
  );

  sky.renderOrder = 1;
  planet.position.copy(centre);
  shell.position.copy(centre);
  moon.position
    .copy(porthole.position)
    .addScaledVector(forward.clone().applyAxisAngle(right, MOON.up).applyAxisAngle(UP, -MOON.right), MOON.distance);
  moon.rotation.set(0.3, 1.1, 0);
  group.add(sky, planet, shell, moon);

  const update = (time, camera, pixelAngle) => {
    orbit.setFromAxisAngle(orbitAxis, time * ORBIT_RATE);
    planet.quaternion.copy(orbit).multiply(planetBase);
    planet.material.uniforms.uSunLocal.value.copy(sun).applyQuaternion(inverse.copy(planet.quaternion).invert());
    planet.material.uniforms.uTime.value = time;
    sky.position.copy(camera.position);
    sky.quaternion.copy(orbit).multiply(skyBase);
    sky.material.uniforms.uPixelAngle.value = pixelAngle;
  };

  return { group, update };
};

export default buildSpace;
