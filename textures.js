// Mono sound sources. The audio thread loops the rendered material without
// depending on timers in the foreground tab.
(() => {
  'use strict';
  const rate = 16000;
  const tau = 2 * Math.PI;
  const random = Math.random;
  // Xorshift32 keeps the initial render of the noise layers inexpensive.
  let seed = random() * 0x7fffffff | 1;
  function noise() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed / 2147483648;
  }
  const unit = x => Math.min(1, Math.max(0, x));
  const ease = x => (x = unit(x), x * x * (3 - 2 * x));
  const root = hz => Math.min(147, Math.max(73, +hz || 110));

  // A damped resonator with approximately constant noise power as it moves.
  function resonance(width) {
    const r = Math.exp(-Math.PI * width / rate);
    const gain = Math.sqrt(2 * (1 - r * r));
    let b = 0, c = 0, y1 = 0, y2 = 0;
    return {
      tune(hz) {
        const w = tau * hz / rate;
        b = 2 * r * Math.cos(w);
        c = gain * Math.sin(w);
      },
      sample(x) {
        const out = c * x + b * y1 - r * r * y2;
        y2 = y1;
        y1 = out;
        return out;
      }
    };
  }

  // A short overlap at the join removes discontinuities in the noise filters.
  function layer(ctx, seconds, rms, render) {
    const n = Math.round(seconds * rate);
    const overlap = Math.round(rate * .23);
    const a = new Float32Array(n + overlap);
    render(a);
    for (let i = 0; i < overlap; i++) {
      const t = i / overlap * Math.PI * .5;
      a[i] = Math.sin(t) * a[i] + Math.cos(t) * a[i + n];
    }
    let energy = 0;
    for (let i = 0; i < n; i++) energy += a[i] * a[i];
    const scale = rms / Math.sqrt(energy / n || 1);
    const buffer = ctx.createBuffer(1, n, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = scale * a[i];
    return buffer;
  }

  function play(ctx, output, brightness, dark, bright, buffers, levels = []) {
    const color = ctx.createBiquadFilter();
    color.type = 'lowpass';
    color.Q.value = -3;
    const cutoff = v => Math.min(ctx.sampleRate * .46, dark * (bright / dark) ** unit(v));
    color.frequency.value = cutoff(brightness);
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'highpass';
    rumble.frequency.value = 34;
    rumble.Q.value = -3;
    const soft = ctx.createWaveShaper();
    soft.curve = Float32Array.from({ length: 2049 }, (_, i) => .83 * Math.tanh((i / 1024 - 1) / .83));
    const fade = ctx.createGain();
    fade.gain.value = 0;
    color.connect(rumble).connect(soft).connect(fade).connect(output);
    const start = ctx.currentTime + .01;
    const controls = [];
    const sources = buffers.map((buffer, i) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      if (levels[i]) {
        const gain = ctx.createGain();
        gain.gain.value = levels[i](unit(brightness));
        source.connect(gain).connect(color);
        controls.push({ gain, amplitude: levels[i] });
      } else source.connect(color);
      source.start(start);
      return source;
    });
    fade.gain.setTargetAtTime(1, start, .09);
    return {
      setTone(value) {
        if (!sources.length) return;
        color.frequency.setTargetAtTime(cutoff(value), ctx.currentTime, .065);
        for (const { gain, amplitude } of controls) {
          gain.gain.setTargetAtTime(amplitude(unit(value)), ctx.currentTime, .075);
        }
      },
      dispose() {
        for (const source of sources) {
          source.stop();
          source.disconnect();
        }
        sources.length = 0;
        controls.forEach(({ gain }) => gain.disconnect());
        color.disconnect();
        rumble.disconnect();
        soft.disconnect();
        fade.disconnect();
      }
    };
  }

  window.createWind = function (ctx, output, rootHz = 110, brightness = .5) {
    const f0 = root(rootHz) * 4;
    const gusts = layer(ctx, 32.7, .125, a => {
      const valley = resonance(125), wind = resonance(410), air = resonance(930);
      let strength = 0, edge = 0;
      for (let i = 0; i < a.length; i++) {
        if (!(i % 128)) {
          const t = i / rate;
          strength = .55 + .22 * Math.sin(t * .69) + .13 * Math.sin(1.33 * t + .7)
            + .09 * Math.sin(2.81 * t - .8);
          edge = strength * (.75 + .25 * Math.sin(4.5 * t + Math.cos(t)));
          valley.tune(132 + strength * 101);
          wind.tune(350 + strength * 460);
          air.tune(1030 + edge * 1050);
        }
        a[i] = (.35 + strength) * valley.sample(noise())
          + strength * wind.sample(noise()) + edge * .36 * air.sample(noise());
      }
    });
    const whistle = layer(ctx, 21.3, .035, a => {
      const pipe = resonance(13);
      let level = 0;
      for (let i = 0; i < a.length; i++) {
        if (!(i % 128)) {
          const t = i / rate;
          level = (.54 + .3 * Math.sin(.88 * t) + .16 * Math.sin(1.93 * t)) ** 2;
          pipe.tune(f0 * (.983 + .022 * level + .006 * Math.sin(3.2 * t)));
        }
        a[i] = level * pipe.sample(noise());
      }
    });
    return play(ctx, output, brightness, 510, 5400, [gusts, whistle]);
  };

  window.createFire = function (ctx, output, rootHz = 110, brightness = .5) {
    const flame = layer(ctx, 17.8, .092, a => {
      const low = resonance(180), mid = resonance(410), hiss = resonance(1430);
      low.tune(154);
      mid.tune(560);
      hiss.tune(1780);
      let level = .65, target = level, flicker = 0, flutter = 0;
      for (let i = 0; i < a.length; i++) {
        if (!(i % 128)) {
          target = .65 + .15 * Math.cos(2.05 * i / rate) + .09 * Math.sin(5.5 * i / rate);
          flutter = .79 * flutter + .21 * noise();
        }
        level += .008 * (target - level);
        flicker += .016 * (flutter - flicker);
        a[i] = low.sample(noise()) * (level + .25 * flicker)
          + mid.sample(noise()) * .27 * (level + .52 * flicker)
          + hiss.sample(noise()) * .13 * (level + flicker);
      }
    });
    const embers = layer(ctx, 31.1, .037, a => {
      // Round the attack and keep the short bursts out of the low flame band.
      function snap(t, size) {
        const start = Math.round(t * rate);
        const attack = rate * (.0035 + .005 * random());
        const decay = .009 + size * .018;
        const crack = resonance(680 + 380 * random());
        crack.tune(1350 + (1 - size) * 1480 + 410 * random());
        const wood = resonance(370);
        wood.tune(720 + 490 * random());
        const loss = Math.exp(-1 / (decay * rate));
        let env = size;
        const end = Math.min(a.length - start, rate * decay * 7);
        for (let i = 0; i < end; i++) {
          a[start + i] += env * ease(i / attack) * (crack.sample(noise()) + .51 * wood.sample(noise()));
          if (i >= attack) env *= loss;
        }
      }
      for (let t = .1; t < a.length / rate; t += .04 + random() ** 2 * .44) {
        const size = .28 + .56 * random();
        snap(t, size);
        for (let j = 0; j < 4 && random() < .62; j++) {
          snap(t + .022 + .16 * random(), size * (.25 + .46 * random()));
        }
      }
      // Quiet, closely spaced embers fill the gaps between larger bursts.
      for (let t = 0; t < a.length / rate; t += .009 + .052 * random()) {
        snap(t, .045 + .135 * random());
      }
    });
    // Bound the crackle independently so a cluster never masks the fire bed.
    const data = embers.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = .14 * Math.tanh(data[i] / .14);
    return play(ctx, output, brightness, 1350, 4900, [flame, embers],
      [null, tone => 1.1 * tone]);
  };

  // Semitones above the drone, then duration in seconds. Rests belong to
  // the player breathing between phrases, not to a metronome.
  const phrases = [
    [[19, 1.65], [17, .41], [15, .55], [12, 2.45]],
    [[12, .7], [15, 1.15], [19, 2.32]],
    [[22, .36], [24, 1.85], [22, .67], [19, 1.93]],
    [[17, 1.39], [15, .51], [12, 2.66]],
    [[7, .7], [12, 1.83], [15, .28], [12, 1.1]],
    [[19, 1.46], [22, .45], [19, .62], [17, 1.95]],
    [[15, 1.6], [17, .22], [15, .4], [12, 2.42]],
    [[24, 1.7], [19, .84], [15, .67], [12, 2.06]]
  ];

  function flutePhrase(a, start, score, tonic, velocity) {
    const bore = resonance(72), jet = resonance(1180);
    jet.tune(2480);
    const duration = score.reduce((sum, note) => sum + note[1], 0);
    const offset = Math.round(start * rate);
    let phase = 0, index = 0, onset = 0, last = score[0][0], flutter = 0;
    let pressure = 0, breath = 0, step = 0;
    const block = 64;
    for (let i = 0; i < duration * rate; i += block) {
      const t = (i + block) / rate;
      if (index + 1 < score.length && t >= onset + score[index][1]) {
        last = score[index][0];
        onset += score[index++][1];
      }
      const age = t - onset, left = duration - t;
      const finger = ease(age / .075);
      const key = last + (score[index][0] - last) * finger;
      const vib = Math.sin(tau * t * 4.81 + .66 * Math.sin(4.4 * t));
      flutter = .88 * flutter + .12 * noise();
      const bend = .13 * ease(age / .9) * vib - .76 * Math.exp(-t * 12)
        - .46 * ease(1 - left / .55) + .065 * flutter;
      const hz = tonic * 2 ** ((key + bend) / 12);
      bore.tune(2 * hz);
      const envelope = velocity * ease(t / .23) * ease(left / .65);
      const intensity = .92 + .051 * Math.sin(3.55 * t) + .032 * vib + .096 * flutter;
      const target = envelope * intensity * (index ? .84 + .16 * finger : 1);
      const air = velocity * ease(t / .055) * ease(left / .24)
        * (.061 + .16 * Math.exp(-t * 6) + .048 * (1 - finger));
      const dp = (target - pressure) / block, db = (air - breath) / block;
      const ds = (tau * hz / rate - step) / block;
      for (let j = 0; j < block; j++) {
        phase += (step += ds);
        if (phase > tau) phase -= tau;
        pressure += dp;
        breath += db;
        const s = Math.sin(phase), h2 = 1 - 2 * s * s;
        const tone = s + .18 * pressure * h2 + .09 * s * (1 + 2 * h2)
          + .035 * pressure * (2 * h2 * h2 - 1);
        a[offset + i + j] = pressure * tone + breath * (bore.sample(noise()) + .76 * jet.sample(noise()));
      }
    }
  }

  window.createFlute = function (ctx, output, rootHz = 110, brightness = .5) {
    const tonic = root(rootHz);
    let cursor = .36;
    const events = phrases.map(phrase => {
      const start = cursor;
      const score = phrase.map(([key, seconds]) => [key, seconds * (.91 + random() * .18)]);
      cursor += score.reduce((sum, note) => sum + note[1], 0) + 4.3 + random() * 6;
      return { start, score };
    });
    const melody = layer(ctx, cursor, .109, a => {
      for (const { start, score } of events) {
        flutePhrase(a, start, score, tonic, .82 + random() * .24);
      }
    });
    return play(ctx, output, brightness, 6 * tonic, 51 * tonic, [melody]);
  };
})();
