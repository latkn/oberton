// Render the short, dry one-shots once. Each scheduled hit only needs a
// buffer source and a gain, irrespective of how many resonances made it.
(() => {
  'use strict';
  const rate = 32000;
  const ms = rate / 1000;
  const lengths = { shaker: 148, hat: 126, clave: 154, tamb: 246, low: 262, rim: 111, bell: 344, seed: 198 };
  const vary = (a, b) => a + (b - a) * Math.random();
  const sine = Float32Array.from({ length: 16384 }, (_, i) => Math.sin(2 * Math.PI * i / 16384));
  const bank = new Map(Object.keys(lengths).map(type => [type, []]));

  function render(ctx, type, variant) {
    const sound = ctx.createBuffer(1, lengths[type] * ms, rate);
    const data = sound.getChannelData(0);
    const bright = 0.72 + variant * 0.12;
    const pole = duration => Math.exp(-1 / (ms * duration));

    // Damped mode with an initial tension transient. Times in milliseconds.
    function tone(hz, amplitude, decay, delay = 0, attack = 0.3, bend = 0) {
      const start = Math.round(delay * ms);
      const end = Math.min(data.length, start + Math.ceil(6 * ms * decay));
      const step = hz * 16384 / rate;
      const fall = pole(decay), rise = pole(attack), relax = pole(10);
      let phase = vary(0, 1000), onset = 1, delta = bend * 16384 / rate;
      for (let i = start; i < end; i++) {
        data[i] += (1 - onset) * amplitude * sine[phase & 16383];
        phase += step + delta;
        delta *= relax;
        amplitude *= fall;
        onset *= rise;
      }
    }

    // Band-limited contact noise, with compensation for each band's width.
    function dust(hz, q, amplitude, decay, delay = 0, attack = 0.2) {
      const start = Math.round(delay * ms);
      const end = Math.min(data.length, start + Math.ceil(6 * ms * decay));
      const w = 2 * Math.PI * hz / rate;
      const a = Math.sin(w) / (2 * q);
      const g = a / (1 + a), b1 = 2 * Math.cos(w) / (1 + a), b2 = (a - 1) / (1 + a);
      const fall = pole(decay), rise = pole(attack);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, onset = 1;
      amplitude *= Math.sqrt(3 / g);
      for (let i = start; i < end; i++) {
        const x = Math.random() * 2 - 1;
        const y = g * (x - x2) + b1 * y1 + b2 * y2;
        data[i] += (1 - onset) * amplitude * y;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        amplitude *= fall;
        onset *= rise;
      }
    }

    switch (type) {
      case 'shaker':
        dust(3300, 1.5, 0.61, 19, 0, 3.2);
        dust(6400, 1.65, 0.79 * bright, 23, 1.6, 5);
        dust(5410, 1.8, 0.54 * bright, 15, vary(11, 17), 3);
        break;
      case 'hat':
        dust(8100, 1.3, 0.72 * bright, 16, 0, 0.32);
        dust(4830, 3.2, 0.42, 12);
        for (const f of [3165, 4102, 4357, 5679, 5848, 6847, 7301, 8667, 9221]) {
          tone(f * vary(0.996, 1.004), vary(0.22, 0.34), vary(9, 24), 0, 0.42, 31);
        }
        break;
      case 'clave':
        tone(1620, 0.93, 18, 0, 0.35, 38);
        tone(825, 0.49, 11);
        tone(3540, 0.37 * bright, 8);
        tone(4720, 0.21 * bright, 4);
        dust(1870, 2.2, 0.47, 6);
        break;
      case 'tamb':
        // Pairs of loose brass discs hit the frame at slightly different times.
        for (const delay of [0, vary(6, 12), vary(17, 26), vary(38, 55)]) {
          const force = 1 - delay / 70;
          dust(4800, 1.7, 0.58 * force * bright, 11, delay);
          dust(1930, 2.2, 0.29 * force, 9, delay);
          for (const f of [2260, 3040, 4190, 6120]) {
            const hz = f * vary(0.95, 1.05);
            tone(hz, 0.12 * force, vary(18, 34), delay);
            tone(hz + vary(12, 47), 0.1 * force * bright, vary(17, 26), delay + 0.45);
          }
        }
        break;
      case 'low':
        tone(109, 1, 44, 0, 1.55, 66);
        tone(177, 0.42, 29, 0.3, 1, 44);
        tone(243, 0.21, 23, 0, 0.5, 35);
        dust(470, 1.5, 0.42, 8, 0, 0.55);
        dust(1470, 1.25, 0.15 * bright, 5);
        break;
      case 'rim':
        tone(514, 0.7, 11, 0, 0.18, 30);
        tone(872, 0.67, 14);
        tone(1472, 0.44, 10, 0.4);
        tone(3263, 0.35 * bright, 8);
        dust(2020, 1.05, 0.57 * bright, 5);
        dust(3570, 1.4, 0.28, 4, vary(2, 4));
        break;
      case 'bell':
        tone(551, 0.84, 55, 0, 0.5, 9);
        tone(824, 0.74, 49, 0, 0.33, 5);
        tone(853, 0.27, 33);
        tone(1653, 0.19, 30);
        tone(3023, 0.14 * bright, 12);
        tone(1443, 0.29, 15);
        tone(2479, 0.24 * bright, 17);
        dust(1700, 1.2, 0.38, 4);
        break;
      case 'seed':
        // Individual grains arrive in a loose scatter rather than one hiss.
        dust(1490, 1.6, 0.09, 44, 0, 3);
        for (let i = 0; i < 19; i++) {
          const delay = 3.2 * i + vary(0, 3) + 0.25 * i * i;
          const force = vary(0.42, 1) * (1 - delay / 190);
          const hz = vary(1050, 2600);
          tone(hz, force, vary(1.3, 2.7), delay, 0.11);
          dust(hz * 1.6, 2.1, force * bright * 0.85, 1.35, delay);
        }
        break;
    }

    // Match short-term level without making isolated impacts excessively loud.
    const windowSize = 80 * ms;
    let energy = 0;
    for (let i = 0; i < windowSize; i++) energy += data[i] * data[i];
    const scale = 0.13 / Math.sqrt(energy / windowSize);
    energy = 0;
    for (let i = 0; i < data.length; i++) {
      const x = data[i] * scale;
      const tail = Math.min(1, (data.length - 1 - i) / (5 * ms));
      data[i] = tail * x / Math.sqrt(1 + 4 * x * x);
      if (i < windowSize) energy += data[i] * data[i];
    }
    // Account for the slight high-frequency loss when these samples are
    // interpolated at the device rate and at a different velocity.
    const target = type === 'hat' || type === 'shaker' ? 0.134 : 0.123;
    const match = target / Math.sqrt(energy / windowSize);
    for (let i = 0; i < data.length; i++) {
      const x = data[i] * match;
      data[i] = Math.abs(x) < 0.42 ? x : Math.sign(x) * (0.42 + 0.085 * Math.tanh((Math.abs(x) - 0.42) / 0.085));
    }
    return sound;
  }

  window.createPercussion = function createPercussion(ctx) {
    const active = new Map();
    const recent = new Map();
    let closed = false;
    const sample = (type, variant) => bank.get(type)[variant] ??= render(ctx, type, variant);
    // Warm up between frames. If the first beat arrives sooner, generate only
    // that stroke immediately. Playback never depends on the idle callback.
    const types = Object.keys(lengths);
    let pending = types.length * 4;
    function warm() {
      if (closed) return;
      const i = --pending;
      sample(types[i % types.length], Math.floor(i / types.length));
      if (pending) window.requestIdleCallback(warm);
    }
    if (window.requestIdleCallback && [...bank.values()].some(list => list.filter(Boolean).length < 4)) {
      window.requestIdleCallback(warm);
    }
    return {
      hit(type, when, intensity, output) {
        if (closed || !(intensity > 0) || !bank.has(type)) return;
        const velocity = Math.min(1, intensity);
        let variant = Math.min(3, Math.floor(velocity + vary(0, 3)));
        if (variant === recent.get(type)) variant = (variant + 1) % 4;
        recent.set(type, variant);
        const source = ctx.createBufferSource();
        const level = ctx.createGain();
        source.buffer = sample(type, variant);
        source.playbackRate.value = vary(0.985, 1.015) * (0.945 + 0.055 * velocity);
        level.gain.value = velocity * vary(0.975, 1.025);
        source.connect(level).connect(output);
        active.set(source, level);
        source.onended = () => {
          source.disconnect();
          level.disconnect();
          active.delete(source);
        };
        source.start(when);
      },
      dispose() {
        closed = true;
        for (const [source, level] of active) {
          source.onended = null;
          source.stop();
          source.disconnect();
          level.disconnect();
        }
        active.clear();
      }
    };
  };
})();
