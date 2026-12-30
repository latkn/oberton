// Dry resonators for the melodic pattern. A cached note is shared by all
// overlapping voices, with independent pitch and dynamics for each strike.
(() => {
  'use strict';
  const rate = 24000;
  const ms = rate / 1000;
  const sine = Float32Array.from({ length: 32768 }, (_, n) => Math.sin(2 * Math.PI * n / 32768));
  const pole = duration => Math.exp(-1 / (duration * ms));
  const bank = new Map();

  function makeNote(ctx, kind, f) {
    const pan = kind === 'handpan';
    const sustain = Math.min(1.17, Math.max(0.79, (260 / f) ** 0.21));
    const buffer = ctx.createBuffer(1, Math.ceil(rate * sustain * (pan ? 3.9 : 2.95)), rate);
    const samples = buffer.getChannelData(0);

    // Each mode rings independently. Pitch settles after the initial flex.
    // The slow attack of the shell modes creates the handpan's after-ring.
    function mode(hz, amplitude, attack, decay, bend = 0, phase = 0) {
      if (hz > 9200) return;
      const step = hz * 32768 / rate;
      const relax = pole(pan ? 30 : 17);
      const rise = pole(attack);
      const fall = pole(decay);
      const count = Math.min(samples.length, Math.ceil(6.5 * decay * ms));
      let onset = 1;
      let delta = step * bend;
      for (let i = 0; i < count; i++) {
        samples[i] += amplitude * (1 - onset) * sine[phase & 32767];
        phase += step + delta;
        delta *= relax;
        onset *= rise;
        amplitude *= fall;
      }
    }

    if (pan) {
      // Tuned steel field, octave and twelfth. The neighbours are very
      // slightly detuned to let the partials swell and recede at different rates.
      mode(f, 0.81, 3.8, 602 * sustain, -0.018);
      mode(f, 0.42, 2.2, 45, -0.018);
      mode(f * 2.0016, 0.55, 10, 438 * sustain, 0.013, 1920);
      mode(f * 2.9965, 0.39, 21, 365 * sustain, -0.008, 15800);
      mode(f * 2 + 2.09, 0.093, 39, 394 * sustain, 0, 25700);
      mode(f * 3 - 3.2, 0.061, 52, 313 * sustain, 0, 5400);
      mode(f * 4.18, 0.128, 3.9, 69, 0.016);
      mode(f * 6.43, 0.096, 2.8, 42, -0.012);
      mode(f * 3, 0.18, 2.7, 32, -0.02, 17666);
      mode(733, 0.128, 1.8, 14, -0.046, 3700);
      mode(89, 0.34, 3.5, 65, 0.065);
      mode(238, 0.173, 2.9, 26, -0.036, 11500);
    } else {
      // A plucked steel tine has widely spaced, non-harmonic bending modes.
      // The wooden box keeps its own resonances across the keyboard.
      const ratio = 5.72 + 0.24 * Math.sin(f * 0.015);
      const sparkle = Math.min(1.15, (320 / f) ** 0.78);
      mode(f, 0.94, 2.3, 437 * sustain, 0.005);
      mode(f, 0.38, 1.5, 35, 0.005);
      mode(f + 2.38, 0.093, 34, 336 * sustain, 0, 8700);
      mode(f * ratio, 0.4 * sparkle, 1.55, 94 * sustain, 0.003);
      mode(f * (2.54 * ratio), 0.105 * sparkle, 1.3, 23, 0.004);
      mode(f * 2.006, 0.082, 6, 103, 0.003, 17500);
      mode(194, 0.37, 2.3, 40, 0.025);
      mode(427, 0.31, 2.1, 21, -0.018, 9300);
      mode(973, 0.19, 1.8, 12, 0.009);
    }

    // Muted finger contact. Reuse the same grain whenever this key repeats.
    let seed = Math.round(f * 1021), soft = 0, body = 0;
    const fall = pole(pan ? 15 : 10), rise = pole(1.7);
    let onset = 1, force = pan ? 1.8 : 0.85;
    for (let i = 0; i < 96 * ms; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      soft += (seed / 2147483648 - 1 - soft) * (pan ? 0.23 : 0.34);
      body += (soft - body) * 0.047;
      samples[i] += force * (1 - onset) * (soft - body);
      onset *= rise;
      force *= fall;
    }

    const windowSize = 180 * ms;
    let energy = 0;
    for (let i = 0; i < windowSize; i++) energy += samples[i] * samples[i];
    const scale = 0.121 / Math.sqrt(energy / windowSize);
    for (let i = 0; i < samples.length; i++) {
      samples[i] *= scale * Math.min(1, (samples.length - 1 - i) / (52 * ms));
    }
    return buffer;
  }

  window.createPlucks = function createPlucks(ctx) {
    const active = new Map();
    let closed = false;
    return {
      hit(type, when, intensity, output, hz) {
        if (closed || !(intensity > 0) || !Number.isFinite(hz) || hz <= 0) return;
        if (type !== 'kalimba' && type !== 'handpan') return;
        const velocity = Math.min(1, intensity);
        const note = Math.round(12 * Math.log2(hz / 440));
        const reference = 440 * 2 ** (note / 12);
        const key = type + note;
        if (!bank.has(key)) {
          if (bank.size >= 32) bank.delete(bank.keys().next().value);
          bank.set(key, makeNote(ctx, type, reference));
        }
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        const level = velocity * (0.989 + Math.random() * 0.022);
        const start = Math.max(when, ctx.currentTime);
        src.buffer = bank.get(key);
        src.playbackRate.value = hz / reference * (0.99977 + 0.00046 * Math.random());
        gain.gain.setValueAtTime(level * (0.8 + velocity * 0.2), start);
        gain.gain.linearRampToValueAtTime(level, start + 0.041);
        src.connect(gain).connect(output);
        active.set(src, gain);
        src.onended = () => {
          src.disconnect();
          gain.disconnect();
          active.delete(src);
        };
        src.start(start);
      },
      dispose() {
        closed = true;
        for (const [src, gain] of active) {
          src.onended = null;
          src.stop();
          src.disconnect();
          gain.disconnect();
        }
        active.clear();
      }
    };
  };
})();
