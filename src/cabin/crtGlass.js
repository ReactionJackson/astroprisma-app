import * as THREE from "three";
import { random } from "./textures";

const GLASS_SEGMENTS = { x: 14, y: 10 };
const SCANLINE_PIXELS = 3;

export const CRT_TIME = { value: 0 };

const CRT_VERTEX = `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPosition;

void main() {
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vUv = uv;
  vViewPosition = -viewPosition.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewPosition;
}
`;

const CRT_FRAGMENT = `
uniform sampler2D uScreen;
uniform vec2 uTexel;
uniform float uLines;
uniform float uTime;
uniform float uPhase;
uniform float uGain;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPosition;

float hash(float value) {
  return fract(sin(value * 12.9898) * 43758.5453);
}

void main() {
  vec2 centred = vUv * 2.0 - 1.0;
  vec2 warped = centred * (1.0 + 0.07 * dot(centred, centred));
  vec2 uv = warped * 0.5 + 0.5;
  vec2 inner = step(vec2(0.0), uv) * step(uv, vec2(1.0));

  float cycle = uTime / 9.0 + uPhase;
  float epoch = floor(cycle);
  float local = fract(cycle) * 9.0;
  float start = 1.0 + hash(epoch + uPhase) * 6.0;
  float glitch = step(start, local) * step(local, start + 0.16) * step(0.45, hash(epoch + 7.1));
  float tear = glitch * smoothstep(0.09, 0.0, abs(uv.y - hash(epoch + 3.3)));
  uv.x += tear * (hash(floor(uTime * 40.0) + epoch) - 0.5) * 0.08;

  vec3 centre = texture2D(uScreen, uv).rgb;
  vec3 trail = texture2D(uScreen, uv - vec2(uTexel.x * 1.6, 0.0)).rgb;
  vec3 lead = texture2D(uScreen, uv + vec2(uTexel.x * 1.2, 0.0)).rgb;
  vec3 colour = centre * 0.82 + trail * 0.3 + lead * 0.12;

  float row = uv.y * uLines;
  float scan = 0.55 + 0.45 * pow(sin(row * 3.14159), 2.0);
  colour *= mix(0.78, scan, clamp(1.4 - fwidth(row) * 1.6, 0.0, 1.0));

  float roll = fract(uv.y * 0.85 + uTime * 0.07 + uPhase);
  float band = smoothstep(0.0, 0.05, roll) * smoothstep(0.16, 0.05, roll);
  float flicker = 0.975 + 0.025 * sin(uTime * 59.0 + uPhase * 40.0);
  float grain = hash(dot(floor(uv * vec2(180.0, 140.0)), vec2(1.0, 57.0)) + floor(uTime * 24.0));
  colour *= (1.0 + 0.14 * band + 0.3 * tear) * flicker;
  colour += vec3(0.6, 0.8, 0.7) * (grain - 0.5) * 0.01 * (1.0 + 1.5 * band);

  vec2 edge = abs(warped);
  float vignette = pow(clamp((1.0 - edge.x * edge.x * 0.85) * (1.0 - edge.y * edge.y * 0.85), 0.0, 1.0), 0.6);
  colour *= vignette * inner.x * inner.y * uGain;

  vec3 normal = normalize(vNormalView);
  vec3 view = normalize(vViewPosition);
  float facing = clamp(dot(normal, view), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 3.0);
  float glare = pow(max(dot(normal, normalize(view + vec3(-0.35, 0.8, 0.45))), 0.0), 60.0);
  float sheen = smoothstep(0.25, 0.0, abs(centred.x * 0.55 - centred.y * 0.8 + 0.55)) * (0.5 + 0.5 * centred.y);
  vec3 glass = vec3(0.010, 0.013, 0.015) + vec3(0.55, 0.62, 0.7) * (fresnel * 0.2 + glare * 0.22 + sheen * 0.025);

  gl_FragColor = vec4(colour + glass, 1.0);
}
`;

export const createGlass = (width, height, bulge) => {
  const geometry = new THREE.PlaneGeometry(width, height, GLASS_SEGMENTS.x, GLASS_SEGMENTS.y);
  const position = geometry.attributes.position;

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index) / (width / 2);
    const y = position.getY(index) / (height / 2);
    position.setZ(index, bulge * (1 - 0.55 * x * x) * (1 - 0.55 * y * y));
  }
  geometry.computeVertexNormals();
  return geometry;
};

export const createCrtMaterial = (texture, gain) => {
  const { width, height } = texture.image;

  return new THREE.ShaderMaterial({
    uniforms: {
      uScreen: { value: texture },
      uTexel: { value: new THREE.Vector2(1 / width, 1 / height) },
      uLines: { value: height / SCANLINE_PIXELS },
      uTime: CRT_TIME,
      uPhase: { value: random(0, 10) },
      uGain: { value: gain },
    },
    vertexShader: CRT_VERTEX,
    fragmentShader: CRT_FRAGMENT,
  });
};
