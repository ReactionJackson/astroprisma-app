import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import buildRoom from "./buildRoom";
import { FOV } from "./camera";
import buildSpace from "./buildSpace";
import { GRAIN_SHADER } from "./spaceShaders";
import { reseed } from "./textures";

const MONITOR_Z = -0.5;
const MONITOR_DISTANCE = 0.7;
const EYE = new THREE.Vector3(0, 1.26, MONITOR_Z + MONITOR_DISTANCE);
const MONITOR_BODY = 0.42;
const HEAD_RANGE = { x: 0.015, y: 0.008 };
const HEAD_EASING = 1.4;
const MAX_PIXEL_RATIO = 1.25;
const HIDDEN_COVERAGE = 0.9;
const MSAA_SAMPLES = 4;
const TRANSMISSION_SCALE = 0.5;

const warmUp = (renderer, scene, camera, target) => {
  renderer.setRenderTarget(target);
  renderer.compile(scene, camera);
  renderer.setRenderTarget(null);
  scene.traverse(({ material }) =>
    [material].flat().forEach((item) => {
      if (!item) return;
      Object.values(item).forEach((value) => value?.isTexture && !value.isRenderTargetTexture && renderer.initTexture(value));
    }),
  );
};

const disposeScene = (scene) =>
  scene.traverse(({ geometry, material }) => {
    geometry?.dispose();
    [material].flat().forEach((item) => {
      if (!item) return;
      Object.values(item).forEach((value) => value?.isTexture && value.dispose());
      item.dispose();
    });
  });

const createCabin = (canvas, { onParallax, sounds }) => {
  reseed();
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 5000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = buildRoom({ sounds });
  const space = buildSpace({ position: EYE, direction: room.porthole.position.clone().sub(EYE).normalize() });
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: MSAA_SAMPLES }),
  );
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.9);
  const grain = new ShaderPass(GRAIN_SHADER);
  const raycaster = new THREE.Raycaster();
  const head = new THREE.Vector2();
  const target = new THREE.Vector2();
  let focal = 1;
  let visible = true;
  let powered = false;
  let glow = 0;
  let last = performance.now();
  let frame = 0;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.transmissionResolutionScale = TRANSMISSION_SCALE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.06;
  pmrem.dispose();
  scene.add(room.group, space.group);
  camera.position.copy(EYE);

  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(grain);
  warmUp(renderer, scene, camera, composer.readBuffer);

  const pointAtMonitorDepth = (x, y, width, height) => {
    raycaster.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const { origin, direction } = raycaster.ray;
    return origin.clone().addScaledVector(direction, (MONITOR_Z - origin.z) / direction.z);
  };

  const resize = (width, height, monitor) => {
    visible = (monitor.width * monitor.height) / (width * height) < HIDDEN_COVERAGE;
    if (!visible) onParallax(0, 0);
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    camera.position.copy(EYE);
    camera.updateMatrixWorld();
    focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

    const middle = monitor.left + monitor.width / 2;
    room.placeMonitor({
      centre: pointAtMonitorDepth(middle, monitor.top + monitor.height / 2, width, height),
      base: pointAtMonitorDepth(middle, monitor.top + monitor.height, width, height),
      width: (monitor.width * MONITOR_DISTANCE) / focal,
      height: (monitor.height * MONITOR_DISTANCE) / focal,
      depth: MONITOR_BODY,
      eye: EYE,
    });
    renderer.shadowMap.needsUpdate = true;
  };

  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const time = now / 1000;
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!visible) return;

    head.lerp(target, 1 - Math.exp(-delta * HEAD_EASING));
    const shiftX = head.x * HEAD_RANGE.x;
    const shiftY = head.y * HEAD_RANGE.y;
    camera.position.set(EYE.x + shiftX, EYE.y - shiftY, EYE.z);
    onParallax((-shiftX * focal) / MONITOR_DISTANCE, (-shiftY * focal) / MONITOR_DISTANCE);

    glow += ((powered ? 1 : 0) - glow) * (1 - Math.exp(-delta * (powered ? 1.6 : 6)));
    if (room.update(time, glow)) renderer.shadowMap.needsUpdate = true;
    space.update(time, camera, 1 / focal);
    grain.uniforms.uTime.value = time;
    composer.render(delta);
  };

  frame = requestAnimationFrame(tick);

  return {
    resize,
    setPointer: (x, y) => target.set(x, y),
    setDecor: room.setDecor,
    setPowered: (value) => {
      powered = value;
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      composer.dispose();
      disposeScene(scene);
      scene.environment.dispose();
      renderer.dispose();
    },
  };
};

export default createCabin;
