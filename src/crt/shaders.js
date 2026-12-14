export const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const PERSISTENCE_SHADER = `
precision mediump float;

uniform sampler2D uText;
uniform sampler2D uPrevious;
uniform float uDecay;
varying vec2 vUv;

void main() {
  float current = texture2D(uText, vUv).r;
  float previous = texture2D(uPrevious, vUv).r * uDecay - 0.004;
  gl_FragColor = vec4(vec3(max(current, previous)), 1.0);
}
`;

export const DISPLAY_SHADER = `
precision highp float;

uniform sampler2D uPhosphor;
uniform vec2 uResolution;
uniform vec3 uColour;
uniform float uTime;
uniform float uPower;
uniform float uScale;
uniform float uCurvature;
varying vec2 vUv;

const float PI = 3.14159265;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
}

vec2 curve(vec2 uv) {
  vec2 centred = uv - 0.5;
  return uv + centred * dot(centred, centred) * uCurvature;
}

float glowAt(vec2 uv, vec2 texel) {
  float glow = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 direction = vec2(cos(float(i) * PI * 0.25), sin(float(i) * PI * 0.25));
    glow += texture2D(uPhosphor, uv + direction * texel * 2.0).r;
    glow += texture2D(uPhosphor, uv + direction * texel * 5.0).r * 0.6;
    glow += texture2D(uPhosphor, uv + direction * texel * 11.0).r * 0.3;
  }
  return glow / 15.2;
}

void main() {
  vec2 uv = curve(vUv);
  vec2 texel = uScale / uResolution;

  float edge = 0.003;
  float inside = smoothstep(0.0, edge, uv.x) * smoothstep(0.0, edge, uv.y)
    * smoothstep(1.0, 1.0 - edge, uv.x) * smoothstep(1.0, 1.0 - edge, uv.y);
  float vignette = pow(clamp(16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y), 0.0, 1.0), 0.28);

  float warm = smoothstep(0.0, 0.2, uPower);
  float open = smoothstep(0.12, 0.5, uPower);
  float beam = step(abs(uv.y - 0.5), mix(0.002, 0.5, open)) * step(abs(uv.x - 0.5), 0.5 * warm);

  float sync = step(0.994, hash(vec2(floor(uTime * 6.0), 3.0)));
  vec2 source = uv + vec2(sync * sin(uv.y * 60.0 + uTime * 40.0) * 0.0025, 0.0);

  float core = texture2D(uPhosphor, source).r;
  float fringeRed = texture2D(uPhosphor, source + vec2(texel.x * 0.9, 0.0)).r;
  float fringeBlue = texture2D(uPhosphor, source - vec2(texel.x * 0.9, 0.0)).r;
  float glow = glowAt(source, texel);

  float scanline = 0.8 + 0.2 * cos(uv.y * uResolution.y / (3.0 * uScale) * PI * 2.0);
  float flicker = 0.975 + 0.025 * hash(vec2(floor(uTime * 30.0), 7.0));
  float roll = smoothstep(0.12, 0.0, abs(uv.y - (1.0 - fract(uTime * 0.06))));
  float grain = hash(gl_FragCoord.xy + fract(uTime * 13.0) * 97.0) - 0.5;

  vec3 phosphor = uColour * (core * 0.85 + glow * 0.9);
  phosphor.r += (fringeRed - core) * 0.18;
  phosphor.b += (fringeBlue - core) * 0.18;
  phosphor += vec3(0.55, 0.75, 0.6) * smoothstep(0.55, 1.0, core) * 0.22;
  phosphor *= scanline * flicker;

  vec3 lit = vec3(0.018, 0.034, 0.026) + phosphor + uColour * (roll * 0.035 + grain * 0.045);
  lit += uColour * (1.0 - smoothstep(0.25, 0.75, uPower)) * 0.9;

  vec3 unlit = vec3(0.045, 0.052, 0.048);
  vec3 colour = (unlit + lit * beam * warm) * vignette * inside;

  gl_FragColor = vec4(colour, 1.0);
}
`;
