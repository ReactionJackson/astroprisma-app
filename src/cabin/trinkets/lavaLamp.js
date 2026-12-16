import * as THREE from "three";
import { TAU, glow, lathe, part, standard, tube, wave } from "./kit";

const VESSEL_BOTTOM = 0.034;
const VESSEL_TOP = 0.084;
const FLUID_INSET = 0.0009;
const POOL_DEPTH = 0.0035;
const MERGE = 0.0046;
const STEPS = 80;
const BLOBS = [
  { size: 0.0052, period: 19, phase: 0, drift: 0.2 },
  { size: 0.0042, period: 23, phase: 2.1, drift: 0.9 },
  { size: 0.0036, period: 16, phase: 4.2, drift: 1.7 },
  { size: 0.0047, period: 27, phase: 1.1, drift: 2.6 },
  { size: 0.003, period: 13, phase: 3.3, drift: 3.9 },
  { size: 0.0024, period: 11, phase: 5.4, drift: 5.1 },
];
const VESSEL = [
  [0.0118, VESSEL_BOTTOM],
  [0.0142, 0.042],
  [0.0172, 0.056],
  [0.0164, 0.066],
  [0.0128, 0.077],
  [0.0098, VESSEL_TOP],
];

const glslFloat = (value) => value.toFixed(5);

const RADIUS_GLSL = VESSEL.slice(1)
  .map(([r1, y1], index) => {
    const [r0, y0] = VESSEL[index];
    return `if (y < ${glslFloat(y1)}) return mix(${glslFloat(r0)}, ${glslFloat(r1)}, clamp((y - ${glslFloat(y0)}) / ${glslFloat(y1 - y0)}, 0.0, 1.0));`;
  })
  .join("\n  ");

const LAVA_VERTEX = `
varying vec3 vLocal;
varying vec3 vCamera;
varying vec3 vNormal;

void main() {
  vLocal = position;
  vNormal = normal;
  vCamera = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LAVA_FRAGMENT = `
#define BLOBS ${BLOBS.length * 2}
#define STEPS ${STEPS}
#define BOTTOM ${glslFloat(VESSEL_BOTTOM)}
#define TOP ${glslFloat(VESSEL_TOP)}
#define INSET ${glslFloat(FLUID_INSET)}
#define MERGE ${glslFloat(MERGE)}

uniform vec4 uBlobs[BLOBS];
uniform float uPool;
uniform float uTime;
uniform vec3 uLiquid;
uniform vec3 uHot;
uniform vec3 uCool;
varying vec3 vLocal;
varying vec3 vCamera;
varying vec3 vNormal;

float radiusAt(float y) {
  ${RADIUS_GLSL}
  return ${glslFloat(VESSEL.at(-1)[0])};
}

float smin(float a, float b) {
  float h = max(MERGE - abs(a - b), 0.0) / MERGE;
  return min(a, b) - h * h * MERGE * 0.25;
}

float wax(vec3 p) {
  float shape = p.y - uPool - 0.0005 * sin(p.x * 900.0 + uTime * 0.8) * sin(p.z * 830.0 - uTime * 0.6);
  for (int index = 0; index < BLOBS; index++) {
    shape = smin(shape, length(p - uBlobs[index].xyz) - uBlobs[index].w);
  }
  shape += 0.00012 * sin(p.x * 620.0 + uTime) * sin(p.y * 540.0 - uTime * 1.3) * sin(p.z * 580.0 + uTime * 0.7);
  return max(shape, length(p.xz) - radiusAt(p.y) + INSET + 0.0003);
}

vec3 normalAt(vec3 p) {
  const vec2 e = vec2(0.00012, -0.00012);
  return normalize(e.xyy * wax(p + e.xyy) + e.yyx * wax(p + e.yyx) + e.yxy * wax(p + e.yxy) + e.xxx * wax(p + e.xxx));
}

void main() {
  vec3 direction = normalize(vLocal - vCamera);
  vec3 point = vLocal;
  float travel = 0.0;
  float nearest = 1.0;
  bool hit = false;

  for (int step = 0; step < STEPS; step++) {
    point = vLocal + direction * travel;
    if (point.y > TOP || point.y < BOTTOM - 0.002 || length(point.xz) > radiusAt(point.y) - INSET + 0.0004) break;
    float gap = wax(point);
    nearest = min(nearest, gap);
    if (gap < 0.00005) {
      hit = true;
      break;
    }
    travel += max(gap * 0.7, 0.0001);
  }

  float sheen = 0.12 * pow(1.0 - abs(dot(normalize(vNormal), direction)), 4.0);
  float warmth = exp(-((vLocal.y + point.y) * 0.5 - BOTTOM) / 0.016);
  vec3 liquid = uLiquid * (0.12 + 1.1 * warmth) + uHot * 0.16 * exp(-max(nearest, 0.0) / 0.0018) * (0.25 + warmth);
  if (!hit) {
    gl_FragColor = vec4(liquid + sheen, 0.95);
    return;
  }

  vec3 normal = normalAt(point);
  float height = clamp((point.y - BOTTOM) / (TOP - BOTTOM), 0.0, 1.0);
  float below = 0.5 + 0.5 * clamp(-normal.y, 0.0, 1.0);
  float thin = clamp(1.0 + wax(point - normal * 0.0028) / 0.0028, 0.0, 1.0);
  float rim = pow(1.0 - abs(dot(normal, direction)), 2.5);
  vec3 base = mix(uHot, uCool, smoothstep(0.05, 0.85, height));
  vec3 colour = base * (0.28 + 0.55 * below) * (1.0 - 0.35 * height) + uHot * (thin * 0.28 + rim * 0.32);
  gl_FragColor = vec4(mix(colour, liquid, (1.0 - exp(-travel * 45.0)) * 0.3) + sheen, 1.0);
}
`;

const vesselRadius = (height) => {
  const index = VESSEL.findIndex(([, y]) => y >= height);
  if (index <= 0) return VESSEL[0][0];
  const [r0, y0] = VESSEL[index - 1];
  const [r1, y1] = VESSEL[index];
  return r0 + ((r1 - r0) * (height - y0)) / (y1 - y0);
};

const buildBase = (metal) => {
  const base = new THREE.Group();
  const shell = part(
    lathe([
      [0, 0],
      [0.0238, 0],
      [0.0242, 0.0016],
      [0.0236, 0.0034],
      [0.0206, 0.012],
      [0.0172, 0.022],
      [0.0136, 0.0312],
      [0.0128, 0.0334],
      [0.0122, 0.035],
      [0, 0.035],
    ], 64),
    metal,
  );
  const foot = part(new THREE.TorusGeometry(0.0236, 0.0011, 8, 64).rotateX(Math.PI / 2), standard(0x111111, 0.6), 0, 0.0012, 0);
  const stars = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0013, 5), glow("#ffb36b", 2.4), 9);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const unit = new THREE.Vector3(1, 1, 1);

  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * TAU;
    const radius = 0.0185;
    const tilt = new THREE.Euler(-0.42, angle, 0, "YXZ");
    quaternion.setFromEuler(tilt);
    matrix.compose(new THREE.Vector3(Math.sin(angle) * radius, 0.0158, Math.cos(angle) * radius), quaternion, unit);
    stars.setMatrixAt(index, matrix);
  }
  base.add(shell, foot, stars);
  return base;
};

const buildCap = (metal) =>
  part(
    lathe([
      [0, 0.0995],
      [0.0035, 0.0995],
      [0.0042, 0.098],
      [0.0098, 0.0852],
      [0.0104, VESSEL_TOP],
      [0, VESSEL_TOP],
    ], 48),
    metal,
  );

const buildLavaLamp = () => {
  const group = new THREE.Group();
  const metal = standard(0xb87333, 0.28, 1);
  const uniforms = {
    uBlobs: { value: Array.from({ length: BLOBS.length * 2 }, () => new THREE.Vector4()) },
    uPool: { value: VESSEL_BOTTOM + POOL_DEPTH },
    uTime: { value: 0 },
    uLiquid: { value: new THREE.Color(0x5a1490) },
    uHot: { value: new THREE.Color(0xff9a2a) },
    uCool: { value: new THREE.Color(0xd0261a) },
  };
  const lava = new THREE.ShaderMaterial({ uniforms, vertexShader: LAVA_VERTEX, fragmentShader: LAVA_FRAGMENT, transparent: true, depthWrite: false });
  const fluid = part(lathe(VESSEL.map(([r, y]) => [r - FLUID_INSET, y]), 48), lava);
  const light = new THREE.PointLight(0xff6a3a, 0.08, 0.6, 2);
  const cord = part(
    tube([
      [0, 0.002, -0.022],
      [0, 0.0012, -0.04],
      [0.008, -0.001, -0.07],
      [0.004, 0.0012, -0.1],
    ], 0.0012, 24),
    standard(0x1a1a1a, 0.55),
  );
  const switchBox = part(new THREE.BoxGeometry(0.006, 0.003, 0.01), standard(0x2a2a2a, 0.4), 0.0005, 0.0013, -0.05);
  const rocker = part(new THREE.BoxGeometry(0.003, 0.0012, 0.005), standard(0xd23a2a, 0.35), 0.0005, 0.0032, -0.05);

  rocker.rotation.x = 0.25;
  light.position.set(0, 0.06, 0);
  group.add(buildBase(metal), buildCap(metal), fluid, light, cord, switchBox, rocker);

  const update = (time) => {
    const low = VESSEL_BOTTOM + POOL_DEPTH;
    let heat = 0;
    BLOBS.forEach(({ size, period, phase, drift }, index) => {
      const cycle = (time / period + phase / TAU) % 1;
      const rise = 0.5 - 0.5 * Math.cos(cycle * TAU);
      const climb = Math.sin(cycle * TAU);
      const radius = size * (1 + 0.06 * wave(time, 1.3, phase));
      const height = low - size + rise * (VESSEL_TOP - size - 0.002 - low + size);
      const room = Math.max(0, vesselRadius(height) - FLUID_INSET - radius * 1.1);
      const angle = drift + time * 0.05;
      const x = Math.cos(angle) * room * 0.55;
      const z = Math.sin(angle) * room * 0.55;
      uniforms.uBlobs.value[index * 2].set(x, height, z, radius);
      uniforms.uBlobs.value[index * 2 + 1].set(x * 0.9, height - Math.sign(climb) * radius * (0.7 + 0.9 * Math.abs(climb)), z * 0.9, radius * 0.6);
      heat += rise;
    });
    uniforms.uPool.value = low + 0.0003 * wave(time, 0.7);
    uniforms.uTime.value = time;
    light.intensity = 0.06 + 0.03 * (heat / BLOBS.length) + 0.01 * wave(time, 3.1);
  };

  return { group, update };
};

export default buildLavaLamp;
