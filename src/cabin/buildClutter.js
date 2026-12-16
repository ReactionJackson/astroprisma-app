import * as THREE from "three";
import { createCremaTexture, createEnamelMaps, createRingTexture } from "./textures";

const MUG = { radius: 0.039, height: 0.089, wall: 0.0024, coffee: 0.07, rim: 0.0022 };
const STEAM = { width: 0.06, height: 0.14, strength: 0.07 };

const STEAM_VERTEX = `
varying vec2 vUv;

void main() {
  vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vUv = uv;
  centre.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
  gl_Position = projectionMatrix * centre;
}
`;

const STEAM_FRAGMENT = `
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  vec2 blend = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x),
    blend.y
  );
}

float fbm(vec2 point) {
  float total = 0.0;
  float amount = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    total += noise(point) * amount;
    point *= 2.03;
    amount *= 0.5;
  }
  return total;
}

void main() {
  float height = vUv.y;
  float sway = sin(height * 5.0 + uTime * 0.7 + uSeed) * 0.12 * height + sin(height * 11.0 - uTime * 1.3 + uSeed * 2.0) * 0.04 * height;
  float across = vUv.x - 0.5 - sway;
  float spread = 0.08 + 0.26 * height;
  float column = exp(-across * across / (spread * spread));
  float wisps = fbm(vec2(across * 7.0 + uSeed, height * 3.2 - uTime * 0.45));
  float fade = smoothstep(0.0, 0.12, height) * (1.0 - smoothstep(0.3, 1.0, height));
  float density = column * fade * smoothstep(0.32, 0.78, wisps);
  gl_FragColor = vec4(vec3(0.86, 0.82, 0.8) * density * ${STEAM.strength.toFixed(3)}, 1.0);
}
`;

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  return item;
};

const enamel = (extra) => new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.12, ...extra });

const mugWall = () => {
  const steps = 12;
  const points = [new THREE.Vector2(0, 0), new THREE.Vector2(MUG.radius - 0.004, 0), new THREE.Vector2(MUG.radius - 0.0012, 0.0015)];
  for (let step = 0; step <= steps; step += 1) points.push(new THREE.Vector2(MUG.radius, 0.004 + ((MUG.height - 0.004) * step) / steps));
  const geometry = new THREE.LatheGeometry(points, 64);
  const { position, uv } = geometry.attributes;
  for (let index = 0; index < uv.count; index += 1) uv.setY(index, position.getY(index) / MUG.height);
  return geometry;
};

const buildSteam = (uniforms, seed, x, z) => {
  const steam = mesh(
    new THREE.PlaneGeometry(STEAM.width, STEAM.height).translate(0, STEAM.height / 2, 0),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uSeed: { value: seed } },
      vertexShader: STEAM_VERTEX,
      fragmentShader: STEAM_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    x,
    MUG.coffee,
    z,
  );
  steam.userData.noShadow = true;
  return steam;
};

export const buildMug = () => {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 } };
  const outside = enamel(createEnamelMaps());
  const inside = enamel({ color: 0xe8e3d6, side: THREE.BackSide });
  const blue = enamel({ color: 0x1d3566 });
  const handle = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(MUG.radius - 0.001, 0.074, 0),
      new THREE.Vector3(MUG.radius + 0.018, 0.071, 0),
      new THREE.Vector3(MUG.radius + 0.025, 0.05, 0),
      new THREE.Vector3(MUG.radius + 0.018, 0.026, 0),
      new THREE.Vector3(MUG.radius - 0.001, 0.022, 0),
    ]),
    32,
    0.0042,
    10,
  );
  const ring = mesh(
    new THREE.PlaneGeometry(0.1, 0.1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: createRingTexture(), transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }),
    -0.07,
    0.0003,
    0.045,
  );

  ring.userData.noShadow = true;
  ring.receiveShadow = true;
  group.add(
    mesh(mugWall(), outside),
    mesh(new THREE.CylinderGeometry(MUG.radius - MUG.wall, MUG.radius - MUG.wall, MUG.height - 0.004, 48, 1, true), inside, 0, MUG.height / 2 + 0.002, 0),
    mesh(new THREE.TorusGeometry(MUG.radius - MUG.wall / 2, MUG.rim, 10, 64).rotateX(Math.PI / 2), blue, 0, MUG.height, 0),
    mesh(new THREE.CircleGeometry(MUG.radius - MUG.wall, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: createCremaTexture(), roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }), 0, MUG.coffee, 0),
    mesh(handle, outside),
    ring,
    buildSteam(uniforms, 0, -0.006, 0),
    buildSteam(uniforms, 7.3, 0.008, 0.004),
  );

  return {
    group,
    update: (time) => {
      uniforms.uTime.value = time;
    },
  };
};
