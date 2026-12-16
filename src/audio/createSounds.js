const VOLUME = 0.7;
const NOISE_SECONDS = 8;
const DRONE_LEVEL = 0.7;
const DRONE_FADE_SECONDS = 8;
const DRONE_NOTE = 41.2;
const DRONE_BEAT = 0.3;
const STEP_LEVELS = 8;
const STEP_CURVE = Float32Array.from({ length: 512 }, (_, index) => Math.round(((index / 511) * 2 - 1) * STEP_LEVELS) / STEP_LEVELS);
const JINGLE = [
  [523, 0, 0.12],
  [392, 0.09, 0.12],
  [523, 0.18, 0.12],
  [659, 0.27, 0.24],
  [587, 0.45, 0.12],
  [659, 0.54, 0.12],
  [784, 0.63, 0.65],
];

const KEYS = {
  key: { click: 2600, thock: 210, weight: 0.32, length: 0.035 },
  space: { click: 1500, thock: 150, weight: 0.4, length: 0.05 },
  back: { click: 3100, thock: 260, weight: 0.28, length: 0.03 },
  enter: { click: 1100, thock: 120, weight: 0.5, length: 0.07 },
};

const vary = (value, amount = 0.15) => value * (1 - amount + Math.random() * amount * 2);

const createSounds = (muted) => {
  const context = new AudioContext();
  let droning = false;
  const master = context.createGain();
  const noise = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const samples = noise.getChannelData(0);

  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.random() * 2 - 1;
  }
  master.gain.value = muted ? 0 : VOLUME;
  master.connect(context.destination);

  const envelope = (start, peak, attack, decay) => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
    gain.connect(master);
    return gain;
  };

  const burst = ({ frequency, peak, decay, q = 1.2, type = "bandpass", delay = 0 }) => {
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.buffer = noise;
    source.connect(filter).connect(envelope(start, peak, 0.001, decay));
    source.start(start, Math.random() * (NOISE_SECONDS - 0.5));
    source.stop(start + decay + 0.05);
  };

  const tone = ({ from, to = from, peak, decay, type = "sine", attack = 0.002, delay = 0, stepped = false }) => {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const output = envelope(start, peak, attack, decay);
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + attack + decay);
    if (stepped) {
      const steps = context.createWaveShaper();
      steps.curve = STEP_CURVE;
      oscillator.connect(steps).connect(output);
    } else oscillator.connect(output);
    oscillator.start(start);
    oscillator.stop(start + attack + decay + 0.05);
  };

  const startHum = () => {
    const start = context.currentTime;
    const gain = context.createGain();
    const hiss = context.createBufferSource();
    const hissFilter = context.createBiquadFilter();

    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(1, start + 1.5);
    gain.connect(master);

    [
      [50, 0.03],
      [100, 0.012],
      [15600, 0.0016],
    ].forEach(([frequency, level]) => {
      const oscillator = context.createOscillator();
      const oscillatorGain = context.createGain();
      oscillator.frequency.value = frequency;
      oscillatorGain.gain.value = level;
      oscillator.connect(oscillatorGain).connect(gain);
      oscillator.start(start);
    });

    hiss.buffer = noise;
    hiss.loop = true;
    hissFilter.type = "highpass";
    hissFilter.frequency.value = 3000;
    const hissGain = context.createGain();
    hissGain.gain.value = 0.006;
    hiss.connect(hissFilter).connect(hissGain).connect(gain);
    hiss.start(start);
  };

  const drift = (param, rate, depth) => {
    const lfo = context.createOscillator();
    const amount = context.createGain();
    lfo.frequency.value = rate;
    amount.gain.value = depth;
    lfo.connect(amount).connect(param);
    lfo.start();
  };

  const filtered = (input, type, frequency, q) => {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    input.connect(filter);
    return filter;
  };

  const layer = (input, level, output) => {
    const gain = context.createGain();
    gain.gain.value = level;
    input.connect(gain).connect(output);
    return gain;
  };

  const startDrone = () => {
    const start = context.currentTime;
    const drone = context.createGain();
    const sub = context.createOscillator();
    const engine = context.createGain();
    const rumble = context.createBufferSource();
    const air = context.createBufferSource();

    drone.gain.setValueAtTime(0, start);
    drone.gain.linearRampToValueAtTime(DRONE_LEVEL, start + DRONE_FADE_SECONDS);
    drone.connect(master);

    sub.frequency.value = DRONE_NOTE;
    layer(sub, 0.05, drone);
    sub.start(start);

    [DRONE_NOTE, DRONE_NOTE + DRONE_BEAT].forEach((frequency) => {
      const oscillator = context.createOscillator();
      oscillator.type = "sawtooth";
      oscillator.frequency.value = frequency;
      oscillator.connect(engine);
      oscillator.start(start);
    });
    const engineFilter = filtered(engine, "lowpass", 170, 0.9);
    layer(engineFilter, 0.035, drone);
    drift(engineFilter.frequency, 0.045, 50);

    rumble.buffer = noise;
    rumble.loop = true;
    const rumbleFilter = filtered(rumble, "lowpass", 120, 0.5);
    drift(layer(filtered(rumbleFilter, "lowpass", 120, 0.5), 0.5, drone).gain, 0.07, 0.15);
    drift(rumbleFilter.frequency, 0.05, 40);
    rumble.start(start);

    air.buffer = noise;
    air.loop = true;
    drift(layer(filtered(air, "bandpass", 400, 0.5), 0.06, drone).gain, 0.029, 0.025);
    air.start(start, NOISE_SECONDS / 2);
  };

  const key = (kind) => {
    const { click, thock, weight, length } = KEYS[kind];
    burst({ frequency: vary(click), peak: vary(weight, 0.2), decay: vary(length) });
    tone({ from: vary(thock), to: thock * 0.55, peak: weight * 0.35, decay: length });
    tone({ from: vary(4300, 0.08), peak: 0.012, decay: 0.025, type: "triangle" });
    if (kind === "enter") burst({ frequency: 2400, peak: 0.18, decay: 0.03, delay: 0.07 });
  };

  const print = () => {
    burst({ frequency: vary(5200, 0.2), peak: vary(0.05, 0.4), decay: 0.012, q: 3 });
  };

  const chirp = () => {
    const count = 3 + Math.floor(Math.random() * 3);
    for (let index = 0; index < count; index += 1) {
      const from = vary(900, 0.45);
      tone({ from, to: from * vary(1.3, 0.2), peak: 0.035, decay: 0.045, type: "square", delay: index * 0.06 });
    }
  };

  const jingle = () => {
    JINGLE.forEach(([frequency, delay, length]) => {
      tone({ from: frequency, peak: 0.04, decay: length, type: "square", delay });
      tone({ from: frequency / 2, peak: 0.14, decay: length * 1.3, type: "triangle", delay, stepped: true });
    });
    tone({ from: 3136, to: 4186, peak: 0.012, decay: 0.09, type: "square", delay: 0.63 });
  };

  const clack = () => {
    burst({ frequency: vary(4200, 0.1), peak: 0.03, decay: 0.012, q: 6 });
    tone({ from: vary(2600, 0.05), peak: 0.012, decay: 0.03 });
  };

  const wake = () => {
    context.resume();
    if (droning) return;
    droning = true;
    startDrone();
  };

  const powerOn = () => {
    wake();
    burst({ frequency: 700, peak: 0.45, decay: 0.08, type: "lowpass" });
    tone({ from: 90, to: 38, peak: 0.45, decay: 0.2 });
    tone({ from: 55, to: 70, peak: 0.1, decay: 0.9, type: "sawtooth", attack: 0.15, delay: 0.12 });
    tone({ from: 9000, to: 13000, peak: 0.008, decay: 0.5, delay: 0.2 });
    startHum();
  };

  const setMuted = (next) => master.gain.setTargetAtTime(next ? 0 : VOLUME, context.currentTime, 0.05);

  return { key, print, chirp, jingle, clack, wake, powerOn, setMuted };
};

export default createSounds;
