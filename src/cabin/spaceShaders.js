const NOISE = `
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p, int octaves, float footprint) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 10; octave++) {
    if (octave >= octaves) break;
    value += amplitude * mix(noise(p), 0.5, smoothstep(0.25, 0.6, footprint));
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    footprint *= 2.03;
    amplitude *= 0.5;
  }
  return value;
}

float ridged(vec3 p, int octaves, float footprint) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 10; octave++) {
    if (octave >= octaves) break;
    float ridge = 1.0 - abs(noise(p) * 2.0 - 1.0);
    value += amplitude * mix(ridge * ridge, 0.42, smoothstep(0.25, 0.6, footprint));
    p = p * 2.07 + vec3(4.1, 2.3, 7.7);
    footprint *= 2.07;
    amplitude *= 0.5;
  }
  return value;
}

vec3 bumpNormal(vec3 position, vec3 normal, float height) {
  vec3 dx = dFdx(position);
  vec3 dy = dFdy(position);
  vec3 r1 = cross(dy, normal);
  vec3 r2 = cross(normal, dx);
  float det = dot(dx, r1);
  vec3 gradient = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * normal - gradient);
}
`;

const ATMOSPHERE = `
const vec3 BETA_RAYLEIGH = vec3(0.0615, 0.143, 0.351);
const float BETA_MIE = 0.22;
const float HEIGHT_RAYLEIGH = 0.755;
const float HEIGHT_MIE = 0.113;
const float MIE_G = 0.76;

uniform vec3 uCentre;
uniform float uRadius;
uniform vec3 uSun;
uniform float uSunPower;

float column(float altitude, float cosZenith, float scale) {
  float x = (uRadius + altitude) / scale;
  float density = exp(-altitude / scale);
  float c = sqrt(1.5707963 * x);
  if (cosZenith >= 0.0) return scale * density * c / ((c - 1.0) * cosZenith + 1.0);
  float sinZenith = sqrt(max(1.0 - cosZenith * cosZenith, 0.0));
  float tangent = (uRadius + altitude) * sinZenith - uRadius;
  float c0 = sqrt(1.5707963 * x * sinZenith);
  return scale * (2.0 * c0 * exp(-max(tangent, 0.0) / scale) - density * c / ((1.0 - c) * cosZenith + 1.0));
}

vec2 columns(float altitude, float cosZenith) {
  return vec2(column(altitude, cosZenith, HEIGHT_RAYLEIGH), column(altitude, cosZenith, HEIGHT_MIE));
}

vec3 extinction(vec2 amount) {
  return BETA_RAYLEIGH * amount.x + BETA_MIE * 1.11 * amount.y;
}

vec3 sunlightAt(float altitude, float cosZenith) {
  float horizon = -sqrt(max(1.0 - pow(uRadius / (uRadius + altitude), 2.0), 0.0));
  float lit = smoothstep(horizon - 0.012, horizon + 0.012, cosZenith);
  return uSunPower * exp(-extinction(columns(altitude, max(cosZenith, horizon + 0.002)))) * lit;
}

vec3 inscatter(vec2 amount, float mu, vec3 light) {
  vec3 rayleigh = BETA_RAYLEIGH * amount.x;
  vec3 mie = vec3(BETA_MIE * amount.y);
  vec3 depth = rayleigh + mie * 1.11;
  float g2 = MIE_G * MIE_G;
  float phaseRayleigh = 0.1875 * (1.0 + mu * mu);
  float phaseMie = 0.375 * (1.0 - g2) * (1.0 + mu * mu) / ((2.0 + g2) * pow(1.0 + g2 - 2.0 * MIE_G * mu, 1.5));
  return light * (rayleigh * phaseRayleigh + mie * phaseMie) / max(depth, vec3(1e-5)) * (1.0 - exp(-depth));
}
`;

const WORLD_VERTEX = `
varying vec3 vLocal;
varying vec3 vNormalWorld;
varying vec3 vPositionWorld;

void main() {
  vLocal = normalize(position);
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPositionWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const SKY_SHADER = {
  vertexShader: `
    varying vec3 vDirection;

    void main() {
      vDirection = position;
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = clip.xyww;
    }
  `,
  fragmentShader: `
    uniform float uPixelAngle;
    varying vec3 vDirection;

    ${NOISE}

    vec3 starTint(float t) {
      vec3 hot = vec3(0.62, 0.72, 1.0);
      vec3 white = vec3(1.0, 0.97, 0.93);
      vec3 warm = vec3(1.0, 0.8, 0.58);
      vec3 cool = vec3(1.0, 0.6, 0.42);
      if (t < 0.3) return mix(hot, white, t / 0.3);
      if (t < 0.8) return mix(white, warm, (t - 0.3) / 0.5);
      return mix(warm, cool, (t - 0.8) / 0.2);
    }

    vec3 starLayer(vec3 direction, float scale, float density, float boost) {
      vec3 point = direction * scale;
      vec3 cell = floor(point);
      vec3 centre = cell + 0.25 + hash33(cell) * 0.5;
      float present = step(1.0 - density, hash13(cell + 11.0));
      float brightness = pow(hash13(cell + 3.0), 8.0) * 6.0 + 0.12;
      float size = uPixelAngle * scale * 0.7;
      float distance = length(point - centre);
      float core = exp(-distance * distance / (size * size));
      float halo = exp(-distance / (size * 2.5)) * 0.06 * smoothstep(1.0, 3.0, brightness);
      return starTint(hash13(cell + 7.0)) * (core + halo) * brightness * present * boost;
    }

    void main() {
      vec3 direction = normalize(vDirection);
      vec3 galaxyNormal = normalize(vec3(0.35, 0.9, -0.25));
      float latitude = dot(direction, galaxyNormal);
      float band = exp(-latitude * latitude / 0.03);
      float core = exp(-latitude * latitude / 0.005);
      float detail = fbm(direction * 5.0, 7, 0.0);
      float dust = ridged(direction * 9.0 + 4.0, 6, 0.0);

      vec3 milky = mix(vec3(0.14, 0.18, 0.42), vec3(1.0, 0.8, 0.6), core * 0.7 + detail * 0.25);
      milky *= band * (0.15 + detail * detail * 1.4);
      milky *= 1.0 - smoothstep(0.35, 0.65, dust) * band * 0.8;
      milky += vec3(0.5, 0.12, 0.2) * pow(fbm(direction * 14.0 + 21.0, 5, 0.0), 6.0) * band * 0.6;

      vec3 nebula = vec3(0.32, 0.1, 0.42) * pow(fbm(direction * 2.2 + 9.0, 6, 0.0), 3.0) * 0.35;
      nebula += vec3(0.04, 0.2, 0.32) * pow(fbm(direction * 3.1 + 2.0, 6, 0.0), 4.0) * 0.3;

      vec3 stars = starLayer(direction, 40.0, 0.08, 2.2);
      stars += starLayer(direction, 100.0, 0.07 + band * 0.1, 1.1);
      stars += starLayer(direction, 180.0, 0.07 + band * 0.15, 0.65);
      stars += starLayer(direction, 250.0, 0.05 + band * 0.15, 0.45);

      gl_FragColor = vec4(milky * 0.5 + nebula + stars, 1.0);
    }
  `,
};

export const PLANET_SHADER = {
  vertexShader: WORLD_VERTEX,
  fragmentShader: `
    uniform vec3 uSunLocal;
    uniform float uTime;
    varying vec3 vLocal;
    varying vec3 vNormalWorld;
    varying vec3 vPositionWorld;

    ${NOISE}
    ${ATMOSPHERE}

    const float SEA = 0.5;
    const float CLOUD_ALTITUDE = 1.1;

    const vec3 OCEAN_DEEP = vec3(0.002, 0.014, 0.05);
    const vec3 OCEAN_SHALLOW = vec3(0.01, 0.075, 0.095);
    const float HAZE = 0.7;
    const vec3 JUNGLE = vec3(0.01, 0.028, 0.008);
    const vec3 FOREST = vec3(0.02, 0.038, 0.014);
    const vec3 GRASS = vec3(0.055, 0.07, 0.028);
    const vec3 SAVANNA = vec3(0.13, 0.1, 0.05);
    const vec3 DESERT = vec3(0.3, 0.19, 0.095);
    const vec3 ROCK = vec3(0.11, 0.095, 0.085);
    const vec3 TUNDRA = vec3(0.12, 0.12, 0.105);
    const vec3 SNOW = vec3(0.75, 0.78, 0.82);

    vec3 swirlAt(vec3 p) {
      vec3 drift = p * 6.0 + vec3(uTime * 0.0012, 0.0, uTime * 0.0005);
      return vec3(fbm(drift + 31.0, 4, 0.0), fbm(drift + 47.0, 4, 0.0), fbm(drift + 59.0, 4, 0.0)) - 0.5;
    }

    float cloudAt(vec3 p, vec3 swirl, float footprint, out float tops) {
      vec3 q = p + vec3(uTime * 0.0004, 0.0, uTime * 0.00015) + swirl * 0.06;
      float systems = fbm(q * 7.0 + 40.0, 5, footprint * 7.0);
      float coverage = smoothstep(0.36, 0.64, systems);
      float detail = fbm(q * 60.0, 8, footprint * 60.0);
      float threshold = mix(0.68, 0.38, coverage);
      float cumulus = smoothstep(threshold, threshold + 0.1, detail);
      float streaks = fbm(vec3(q.x * 30.0, q.y * 140.0, q.z * 30.0) + swirl * 6.0, 6, footprint * 140.0);
      float cirrus = smoothstep(0.55, 0.75, streaks) * smoothstep(0.45, 0.6, fbm(q * 4.0 + 80.0, 4, 0.0));
      tops = cumulus * (detail - threshold) * 4.0;
      return clamp(cumulus + cirrus * 0.4, 0.0, 1.0);
    }

    void main() {
      vec3 p = normalize(vLocal);
      vec3 up = normalize(vPositionWorld - uCentre);
      vec3 toCamera = normalize(cameraPosition - vPositionWorld);
      float footprint = length(fwidth(p));
      float latitude = abs(p.y);

      vec3 warp = vec3(fbm(p * 2.5, 4, 0.0), fbm(p * 2.5 + 5.2, 4, 0.0), fbm(p * 2.5 + 9.7, 4, 0.0)) - 0.5;
      float continent = fbm(p * 3.5 + warp * 1.2 + 3.0, 10, footprint * 3.5);
      float coastWidth = max(fwidth(continent), 0.002);
      float land = smoothstep(SEA - coastWidth, SEA + coastWidth, continent);
      float elevation = max(continent - SEA, 0.0);
      float mountains = ridged(p * 14.0 + warp * 2.0, 8, footprint * 14.0) * smoothstep(0.0, 0.07, elevation);
      float moisture = fbm(p * 5.0 + warp + 17.0, 6, footprint * 5.0);
      moisture += 0.2 * (1.0 - smoothstep(0.0, 0.25, latitude)) - 0.14 * exp(-pow((latitude - 0.45) / 0.12, 2.0));
      moisture += (fbm(p * 40.0 + 23.0, 5, footprint * 40.0) - 0.5) * 0.25;
      float temperature = 1.0 - latitude * 1.15 - elevation * 2.5 - mountains * 0.35;
      float grain = 0.75 + 0.5 * fbm(p * 140.0, 5, footprint * 140.0);

      vec3 wet = mix(FOREST, JUNGLE, smoothstep(0.6, 0.85, temperature));
      vec3 ground = mix(DESERT, SAVANNA, smoothstep(0.3, 0.42, moisture));
      ground = mix(ground, GRASS, smoothstep(0.42, 0.5, moisture));
      ground = mix(ground, wet, smoothstep(0.5, 0.6, moisture));
      ground = mix(ground, TUNDRA, smoothstep(0.32, 0.18, temperature));
      ground = mix(ground, ROCK, smoothstep(0.35, 0.6, mountains));
      ground = mix(ground, SNOW, smoothstep(0.12, 0.02, temperature + mountains * 0.05));
      ground *= grain;

      float depth = smoothstep(0.0, 0.07, SEA - continent);
      vec3 ocean = mix(OCEAN_SHALLOW, OCEAN_DEEP, depth);
      float seaIce = smoothstep(0.86, 0.92, latitude + (fbm(p * 12.0, 4, footprint * 12.0) - 0.5) * 0.12);
      ocean = mix(ocean, SNOW * 0.8, seaIce);

      vec3 albedo = mix(ocean, ground, land);
      float height = (elevation * 3.0 + mountains * 0.8) * land;

      vec3 swirl = swirlAt(p);
      float tops;
      float cloud = cloudAt(p, swirl, footprint, tops);
      vec3 sunTangent = uSunLocal - p * dot(uSunLocal, p);
      vec3 shadowPoint = p + sunTangent * (CLOUD_ALTITUDE / uRadius) / max(dot(uSunLocal, p), 0.12);
      float shadowTops;
      float shadow = 1.0 - cloudAt(shadowPoint, swirl, footprint, shadowTops) * 0.75;

      float sunUp = dot(up, uSun);
      vec3 sunlight = sunlightAt(0.0, sunUp);
      vec3 landNormal = bumpNormal(vPositionWorld, up, height);
      vec3 cloudNormal = bumpNormal(vPositionWorld, up, tops * 0.5);

      vec3 colour = albedo * sunlight * max(dot(landNormal, uSun), 0.0) * shadow;
      colour += albedo * sunlightAt(HEIGHT_RAYLEIGH, sunUp) * vec3(0.25, 0.4, 0.7) * 0.08;

      vec3 halfway = normalize(uSun + toCamera);
      float facing = max(dot(up, halfway), 0.0);
      float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(up, toCamera), 0.0), 5.0);
      float glint = pow(facing, 900.0) * 40.0 + pow(facing, 60.0) * 0.4;
      colour += sunlight * glint * fresnel * (1.0 - land) * (1.0 - seaIce) * shadow;

      float cloudLight = 0.25 + 0.75 * max(dot(cloudNormal, uSun), 0.0);
      vec3 cloudColour = vec3(0.86, 0.89, 0.94) * (0.7 + 0.3 * cloud) * sunlightAt(CLOUD_ALTITUDE, sunUp) * cloudLight;
      colour = mix(colour, cloudColour, cloud);

      float night = 1.0 - smoothstep(-0.14, 0.03, sunUp);
      float population = smoothstep(0.55, 0.75, fbm(p * 9.0 + 70.0, 4, footprint * 9.0));
      population *= land * (1.0 - smoothstep(0.35, 0.6, mountains)) * smoothstep(0.25, 0.4, moisture);
      population *= 0.35 + (1.0 - smoothstep(0.0, 0.05, elevation)) * 1.3;
      float sparkle = step(0.8, hash13(floor(p * 1400.0))) * (0.5 + hash13(floor(p * 1400.0) + 2.0));
      float lights = mix(sparkle, 0.25, smoothstep(0.3, 1.0, footprint * 1400.0)) * population;
      colour += vec3(1.0, 0.6, 0.28) * lights * night * (1.0 - cloud * 0.85) * 0.9;

      float viewCos = max(dot(up, toCamera), 0.0);
      vec2 amount = columns(0.0, viewCos) * HAZE;
      colour = colour * exp(-extinction(amount));
      colour += inscatter(amount, dot(-toCamera, uSun), sunlightAt(HEIGHT_RAYLEIGH, sunUp)) * 0.85;

      gl_FragColor = vec4(colour, 1.0);
    }
  `,
};

export const ATMOSPHERE_SHADER = {
  vertexShader: WORLD_VERTEX,
  fragmentShader: `
    varying vec3 vPositionWorld;

    ${ATMOSPHERE}

    const float AIRGLOW_ALTITUDE = 9.0;

    void main() {
      vec3 ray = normalize(vPositionWorld - cameraPosition);
      float along = dot(uCentre - cameraPosition, ray);
      vec3 closest = cameraPosition + ray * along;
      float altitude = max(length(closest - uCentre) - uRadius, 0.0);
      if (along < 0.0) discard;

      vec3 up = normalize(closest - uCentre);
      float sunUp = dot(up, uSun);
      vec2 amount = 2.0 * columns(altitude, 0.0);
      vec3 colour = inscatter(amount, dot(ray, uSun), sunlightAt(altitude, sunUp)) * 0.85;

      float night = 1.0 - smoothstep(-0.2, 0.05, sunUp);
      float airglow = exp(-pow((altitude - AIRGLOW_ALTITUDE) / 0.7, 2.0)) * night;
      colour += vec3(0.1, 0.55, 0.2) * airglow * 0.05;

      vec3 transmittance = exp(-extinction(amount));
      gl_FragColor = vec4(colour, 1.0 - dot(transmittance, vec3(0.3333)));
    }
  `,
};

export const MOON_SHADER = {
  vertexShader: WORLD_VERTEX,
  fragmentShader: `
    uniform vec3 uSun;
    uniform float uSunPower;
    varying vec3 vLocal;
    varying vec3 vNormalWorld;
    varying vec3 vPositionWorld;

    ${NOISE}

    vec2 craters(vec3 p) {
      vec3 cell = floor(p);
      vec3 f = fract(p);
      float bowl = 0.0;
      float rim = 0.0;
      for (int x = -1; x <= 1; x++) {
        for (int y = -1; y <= 1; y++) {
          for (int z = -1; z <= 1; z++) {
            vec3 offset = vec3(float(x), float(y), float(z));
            vec3 centre = offset + hash33(cell + offset);
            float radius = 0.2 + 0.3 * hash13(cell + offset + 5.0);
            float distance = length(f - centre) / radius;
            bowl = max(bowl, 1.0 - smoothstep(0.0, 1.0, distance));
            rim = max(rim, exp(-pow((distance - 1.0) * 4.0, 2.0)));
          }
        }
      }
      return vec2(bowl, rim);
    }

    void main() {
      vec3 p = normalize(vLocal);
      float footprint = length(fwidth(p));
      float maria = smoothstep(0.46, 0.58, fbm(p * 2.2 + 4.0, 5, 0.0));
      vec2 large = craters(p * 5.0);
      vec2 small = craters(p * 16.0);
      float height = -large.x * 0.6 + large.y * 0.45 - small.x * 0.25 + small.y * 0.18;
      height += fbm(p * 40.0, 4, footprint * 40.0) * 0.15;

      vec3 albedo = mix(vec3(0.17, 0.165, 0.158), vec3(0.075, 0.072, 0.07), maria);
      albedo *= 0.85 + 0.3 * fbm(p * 24.0, 4, footprint * 24.0) + small.y * 0.25;

      vec3 normal = bumpNormal(vPositionWorld, normalize(vNormalWorld), height * 0.6);
      float diffuse = max(dot(normal, uSun), 0.0);
      gl_FragColor = vec4(albedo * uSunPower * diffuse * 1.5 + albedo * 0.004, 1.0);
    }
  `,
};

export const GRAIN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 point) {
      return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 colour = texture2D(tDiffuse, vUv);
      float grain = hash(vUv * 1200.0 + fract(uTime * 7.0) * 100.0) - 0.5;
      float vignette = smoothstep(1.05, 0.3, length((vUv - 0.5) * vec2(1.15, 1.3)));
      colour.rgb = colour.rgb * mix(0.4, 1.0, vignette) + grain * 0.035;
      gl_FragColor = colour;
    }
  `,
};
