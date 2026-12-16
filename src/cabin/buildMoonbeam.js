import * as THREE from "three";
import { chance, createDotTexture } from "./textures";

const MOTES = 700;
const END_RADIUS = 0.26;
const FADE_IN = 0.32;
const START_SHRINK = 0.92;
const UP = new THREE.Vector3(0, 1, 0);

const BEAM_VERTEX = `
varying vec3 vWorld;
varying vec3 vNormalWorld;
varying float vAlong;
varying float vAngle;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vAlong = 1.0 - uv.y;
  vAngle = atan(position.z, position.x);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const BEAM_FRAGMENT = `
uniform vec3 uColour;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vNormalWorld;
varying float vAlong;
varying float vAngle;

void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float along = clamp(vAlong, 0.0, 1.0);
  float core = pow(clamp(abs(dot(normalize(vNormalWorld), view)), 0.0, 1.0), 1.8);
  float fade = smoothstep(0.04, ${FADE_IN}, along) * pow(1.0 - along, 1.2);
  float rays = 0.72 + 0.28 * sin(vAngle * 7.0 + uTime * 0.11) * sin(vAngle * 19.0 - uTime * 0.07 + along * 3.0);
  float drift = 0.86 + 0.14 * sin(along * 16.0 - uTime * 0.35 + vAngle * 2.0);
  gl_FragColor = vec4(uColour * core * fade * rays * drift, 1.0);
}
`;

const buildMoonbeam = ({ from, to, radius, colour }) => {
  const group = new THREE.Group();
  const axis = to.clone().sub(from);
  const length = axis.length();
  const direction = axis.clone().normalize();
  const side = new THREE.Vector3().crossVectors(direction, UP).normalize();
  const across = new THREE.Vector3().crossVectors(side, direction);
  const startRadius = radius * START_SHRINK;
  const uniforms = { uColour: { value: new THREE.Color(colour).multiplyScalar(0.3) }, uTime: { value: 0 } };
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(startRadius, END_RADIUS, length, 64, 1, true),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const motes = Array.from({ length: MOTES }, () => ({
    along: 0.04 + chance() * 0.9,
    reach: Math.sqrt(chance()) * 1.15,
    angle: chance() * Math.PI * 2,
    phase: [chance(), chance(), chance()].map((value) => value * 40),
    twinkle: 0.4 + chance() * 1.6,
    size: 0.4 + chance() * 0.6,
  }));
  const positions = new Float32Array(MOTES * 3);
  const colours = new Float32Array(MOTES * 3);
  const geometry = new THREE.BufferGeometry();
  const tint = new THREE.Color(colour);
  const point = new THREE.Vector3();
  const offset = new THREE.Vector3();

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  beam.position.copy(from).addScaledVector(axis, 0.5);
  beam.quaternion.setFromUnitVectors(UP, direction.clone().negate());
  beam.userData.noShadow = true;

  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map: createDotTexture(),
      size: 0.0032,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );

  const glow = (position) => {
    offset.copy(position).sub(from);
    const along = offset.dot(direction) / length;
    if (along <= 0 || along >= 1) return 0;
    const reach = startRadius + (END_RADIUS - startRadius) * along;
    const distance = offset.addScaledVector(direction, -along * length).length() / reach;
    const fade = THREE.MathUtils.smoothstep(along, 0.04, FADE_IN) * (1 - along) ** 1.2;
    return Math.max(0, 1 - distance * distance) * fade;
  };

  const update = (time) => {
    motes.forEach(({ along, reach, angle, phase, twinkle, size }, index) => {
      const ring = (startRadius + (END_RADIUS - startRadius) * along) * reach;
      point
        .copy(from)
        .addScaledVector(direction, along * length)
        .addScaledVector(side, Math.cos(angle) * ring)
        .addScaledVector(across, Math.sin(angle) * ring);
      point.x += Math.sin(time * 0.21 + phase[0]) * 0.014;
      point.y += Math.sin(time * 0.17 + phase[1]) * 0.012 - ((time * 0.004 + phase[2]) % 1) * 0.03;
      point.z += Math.sin(time * 0.13 + phase[2]) * 0.014;
      point.toArray(positions, index * 3);
      const shine = glow(point) * size * (0.55 + 0.45 * Math.sin(time * twinkle + phase[0])) * 1.7;
      colours[index * 3] = tint.r * shine;
      colours[index * 3 + 1] = tint.g * shine;
      colours[index * 3 + 2] = tint.b * shine;
    });
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    uniforms.uTime.value = time;
  };

  update(0);
  geometry.computeBoundingSphere();
  group.add(beam, points);
  return { group, glow, update };
};

export default buildMoonbeam;
