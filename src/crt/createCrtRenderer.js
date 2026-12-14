import { CURVATURE } from "./curve";
import { DISPLAY_SHADER, PERSISTENCE_SHADER, VERTEX_SHADER } from "./shaders";

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
};

const createProgram = (gl, fragmentSource) => {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }

  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let index = 0; index < count; index += 1) {
    const { name } = gl.getActiveUniform(program, index);
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  return { program, uniforms };
};

const createTexture = (gl, width, height) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (width) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  return texture;
};

const createTarget = (gl, width, height) => {
  const texture = createTexture(gl, width, height);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { texture, framebuffer };
};

const deleteTarget = (gl, { texture, framebuffer }) => {
  gl.deleteTexture(texture);
  gl.deleteFramebuffer(framebuffer);
};

const createCrtRenderer = (canvas) => {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  const persistence = createProgram(gl, PERSISTENCE_SHADER);
  const display = createProgram(gl, DISPLAY_SHADER);
  const textTexture = createTexture(gl);
  const buffer = gl.createBuffer();
  let targets = [];
  let current = 0;

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const resize = (width, height) => {
    canvas.width = width;
    canvas.height = height;
    targets.forEach((target) => deleteTarget(gl, target));
    targets = [createTarget(gl, width, height), createTarget(gl, width, height)];
  };

  const uploadText = (source) => {
    gl.bindTexture(gl.TEXTURE_2D, textTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };

  const render = ({ time, decay, power, scale, colour }) => {
    const previous = targets[current];
    const next = targets[1 - current];
    const { width, height } = canvas;

    gl.viewport(0, 0, width, height);

    gl.bindFramebuffer(gl.FRAMEBUFFER, next.framebuffer);
    gl.useProgram(persistence.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, previous.texture);
    gl.uniform1i(persistence.uniforms.uText, 0);
    gl.uniform1i(persistence.uniforms.uPrevious, 1);
    gl.uniform1f(persistence.uniforms.uDecay, decay);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(display.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, next.texture);
    gl.uniform1i(display.uniforms.uPhosphor, 0);
    gl.uniform2f(display.uniforms.uResolution, width, height);
    gl.uniform3f(display.uniforms.uColour, ...colour);
    gl.uniform1f(display.uniforms.uTime, time);
    gl.uniform1f(display.uniforms.uPower, power);
    gl.uniform1f(display.uniforms.uScale, scale);
    gl.uniform1f(display.uniforms.uCurvature, CURVATURE);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    current = 1 - current;
  };

  const destroy = () => {
    targets.forEach((target) => deleteTarget(gl, target));
    gl.deleteTexture(textTexture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(persistence.program);
    gl.deleteProgram(display.program);
  };

  return { resize, uploadText, render, destroy };
};

export default createCrtRenderer;
