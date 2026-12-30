// A set of damped resonances per hit. All timing lives on the Web Audio clock.
(() => {
  'use strict';
  const between = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1;
    return Math.abs(x) < 0.52 ? x : Math.sign(x) * (0.52 + 0.25 * Math.tanh((Math.abs(x) - 0.52) * 4));
  });
  let noise;

  window.playStrike = function playStrike(ctx, output, rootHz, type) {
    const f = Math.max(73, Math.min(147, Number(rootHz) || 110)) * between(0.9992, 1.0008);
    const power = between(0.96, 1.04);
    const color = between(0.84, 1.13);
    const sum = ctx.createWaveShaper();
    sum.curve = clamp;
    sum.channelCount = 1;
    sum.channelCountMode = 'explicit';
    sum.connect(output);
    const active = new Set();
    const start = ctx.currentTime + 0.002;

    function ring(src, filter, delay, attack, level, decay) {
      const env = ctx.createGain();
      const t = start + delay;
      const end = Math.min(t + attack + 6.4 * decay, start + 13.7);
      const release = end - Math.min(decay * 0.4, 0.48);
      const peak = power * level;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(peak, t + attack);
      env.gain.exponentialRampToValueAtTime(peak * Math.exp((t + attack - release) / decay), release);
      env.gain.linearRampToValueAtTime(0, end);
      if (filter) src.connect(filter).connect(env);
      else src.connect(env);
      env.connect(sum);
      active.add(src);
      src.onended = () => {
        src.disconnect();
        if (filter) filter.disconnect();
        env.disconnect();
        active.delete(src);
        if (!active.size) sum.disconnect();
      };
      src.start(t);
      src.stop(end + 0.005);
    }

    function mode(hz, level, decay, attack, delay = 0, bend = 0) {
      if (hz > Math.min(10800, ctx.sampleRate * 0.46)) return;
      const src = ctx.createOscillator();
      src.frequency.value = hz;
      if (bend) {
        src.detune.setValueAtTime(bend, start + delay);
        src.detune.setTargetAtTime(0, start + delay, 0.31);
      }
      ring(src, null, delay, attack, level, decay);
    }

    function noiseBand(hz, q, level, decay, attack, delay = 0) {
      if (!noise) {
        noise = ctx.createBuffer(1, 26881, 22050);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      src.playbackRate.value = between(0.92, 1.08);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.value = hz;
      ring(src, filter, delay, attack, level, decay);
    }

    if (type === 0) {
      // Small departures from circular symmetry split each ringing mode in two.
      const note = 3 * f;
      const beat = between(0.88, 1.12);
      mode(note, 0.207, 3.38, 0.012);
      mode(note + beat, 0.119, 2.89, 0.014);
      mode(note * 2.704, 0.103 * color, 1.69, 0.006);
      mode(note * 2.704 + 2.53, 0.058 * color, 1.86, 0.008);
      mode(note * 5.13, 0.048 * color, 0.87, 0.004);
      mode(note * 5.13 + 5.7, 0.033 * color, 0.65, 0.005);
      mode(note * 8.19, 0.027 * color, 0.34, 0.002);
      mode(note * 11.85, 0.012 * color, 0.17, 0.002);
      noiseBand(1400, 0.95, 0.26 * color, 0.009, 0.0015);
    } else if (type === 1) {
      // The centre of the gong speaks first. As the plate flexes, the higher
      // modes swell and a wide band of shimmering harmonics emerges.
      mode(f * 0.667, 0.147, 2.85, 0.038, 0, -117);
      mode(f, 0.128, 3.02, 0.052, 0, 54);
      mode(f * 1.44, 0.088, 2.39, 0.029, 0, -39);
      mode(f * 1.935, 0.079, 1.82, 0.081, 0, 42);
      mode(f * 2.371, 0.056, 1.94, 0.17, 0, 21);
      const ratios = [2.87, 3.16, 3.195, 4.098, 4.73, 5.21, 6.61, 7.72, 8.39, 10.36, 12.51, 15.18];
      ratios.forEach((ratio, i) => {
        const attack = 0.12 + i * 0.043 + between(0, 0.12);
        mode(f * ratio * between(0.997, 1.003), color * 0.054 / (1 + i * 0.19),
          1.98 - 0.078 * i, attack, 0, between(-75, 58));
      });
      noiseBand(370, 0.65, 0.54, 0.052, 0.004);
      noiseBand(1240, 1.1, 0.147 * color, 1.64, 0.58);
      noiseBand(3130, 0.85, 0.078 * color, 1.02, 0.84);
    } else {
      // A gust catches a few tuned metal tubes in quick, uneven succession.
      const notes = [4, 4.5, 5, 6, 6.75, 8];
      let delay = 0;
      for (let i = 0; i < 5; i++) {
        // Avoid retriggering a still-ringing tube in opposite phase.
        const n = Math.floor(between(0, notes.length));
        const tube = f * notes.splice(n, 1)[0];
        const strength = [1, 0.85, 0.89, 0.7, 0.51][i];
        mode(tube, 0.175 * strength, 1.14, 0.003, delay);
        mode(tube + between(1.7, 3.2), 0.042 * strength, 0.77, 0.004, delay);
        mode(tube * 2.754, 0.077 * strength * color, 0.39, 0.0015, delay);
        mode(tube * 5.402, 0.034 * strength * color, 0.18, 0.001, delay);
        mode(tube * 8.933, 0.018 * strength * color, 0.056, 0.001, delay);
        noiseBand(3600, 1.2, 0.32 * strength * color, 0.009, 0.001, delay);
        delay += [0.143, 0.208, 0.33, 0.65, 0][i] * between(0.65, 1.31);
      }
    }

    return {
      dispose() {
        for (const src of active) src.stop();
        sum.disconnect();
      }
    };
  };
})();
