const VOLUME = 0.7;
const NOISE_SECONDS = 2;

const KEYS = {
  key: { click: 2600, thock: 210, weight: 0.32, length: 0.035 },
  space: { click: 1500, thock: 150, weight: 0.4, length: 0.05 },
  back: { click: 3100, thock: 260, weight: 0.28, length: 0.03 },
  enter: { click: 1100, thock: 120, weight: 0.5, length: 0.07 },
};

const vary = (value, amount = 0.15) => value * (1 - amount + Math.random() * amount * 2);

const createSounds = () => {
  const context = new AudioContext();
  const master = context.createGain();
  const noise = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const samples = noise.getChannelData(0);
  let stopHum = null;

  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.random() * 2 - 1;
  }
  master.gain.value = VOLUME;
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

  const tone = ({ from, to = from, peak, decay, type = "sine", attack = 0.002, delay = 0 }) => {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + attack + decay);
    oscillator.connect(envelope(start, peak, attack, decay));
    oscillator.start(start);
    oscillator.stop(start + attack + decay + 0.05);
  };

  const startHum = () => {
    const start = context.currentTime;
    const gain = context.createGain();
    const hiss = context.createBufferSource();
    const hissFilter = context.createBiquadFilter();
    const sources = [hiss];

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
      sources.push(oscillator);
    });

    hiss.buffer = noise;
    hiss.loop = true;
    hissFilter.type = "highpass";
    hissFilter.frequency.value = 3000;
    const hissGain = context.createGain();
    hissGain.gain.value = 0.006;
    hiss.connect(hissFilter).connect(hissGain).connect(gain);
    hiss.start(start);

    return () => {
      const end = context.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, end);
      gain.gain.linearRampToValueAtTime(0, end + 0.3);
      sources.forEach((source) => source.stop(end + 0.35));
    };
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

  const powerOn = () => {
    context.resume();
    burst({ frequency: 700, peak: 0.45, decay: 0.08, type: "lowpass" });
    tone({ from: 90, to: 38, peak: 0.45, decay: 0.2 });
    tone({ from: 55, to: 70, peak: 0.1, decay: 0.9, type: "sawtooth", attack: 0.15, delay: 0.12 });
    tone({ from: 9000, to: 13000, peak: 0.008, decay: 0.5, delay: 0.2 });
    stopHum?.();
    stopHum = startHum();
  };

  const powerOff = () => {
    burst({ frequency: 900, peak: 0.3, decay: 0.05, type: "lowpass" });
    tone({ from: 320, to: 30, peak: 0.16, decay: 0.3 });
    stopHum?.();
    stopHum = null;
  };

  const setMuted = (muted) => {
    master.gain.setTargetAtTime(muted ? 0 : VOLUME, context.currentTime, 0.02);
  };

  return { key, print, powerOn, powerOff, setMuted };
};

export default createSounds;
