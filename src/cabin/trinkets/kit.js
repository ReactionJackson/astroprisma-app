import * as THREE from "three";

export const TAU = Math.PI * 2;

export { default as seeded } from "../../utils/seeded";

export const standard = (color, roughness, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const physical = (color, roughness, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...extra });

export const glow = (colour, strength) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), toneMapped: false });

export const glass = (opacity = 0.16, tint = 0xe6f2ff) =>
  physical(tint, 0.04, {
    metalness: 0,
    transparent: true,
    opacity,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

export const part = (geometry, material, x = 0, y = 0, z = 0) => {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  return item;
};

export const lathe = (points, segments = 48) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );

export const tube = (points, radius, segments = 32) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
    segments,
    radius,
    8,
  );

export const canvasTexture = (width, height, draw, { repeat = false } = {}) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
};

export const dotTexture = () =>
  canvasTexture(32, 32, (context) => {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.5, "rgba(255, 255, 255, 0.7)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
  });

export const ease = (value) => value * value * (3 - 2 * value);

export const wave = (time, speed, phase = 0) => Math.sin(time * speed + phase);
