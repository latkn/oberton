// Three mono instruments. In rhythmic mode only the gestures follow the clock.
(() => {
  'use strict';
  const rate = 16000, tau = 2 * Math.PI;
  const random = (lo, hi) => lo + (hi - lo) * Math.random();
  const unit = x => Math.min(1, Math.max(0, x));
  const tonic = hz => Math.min(147, Math.max(73, +hz || 110));
  const bell = x => Math.exp(-x * x);
  const ceiling = Float32Array.from({ length: 2049 }, (_, i) =>
    .74 * Math.tanh((i / 1024 - 1) / .74));

  function play(ctx, output, data, rms, dark, bright, lift, brightness) {
    let energy = 0;
    for (let i = 0; i < data.length; i++) energy += data[i] * data[i];
    const level = rms / Math.sqrt(energy / data.length || 1);
    const buffer = ctx.createBuffer(1, data.length, rate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) samples[i] = level * data[i];
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const voice = colorOutput(ctx, output, source, dark, bright, lift, brightness, () => source.stop());
    source.start();
    return voice;
  }

  function colorOutput(ctx, output, source, dark, bright, lift, brightness, release) {
    const color = ctx.createBiquadFilter();
    color.type = 'lowpass';
    color.Q.value = -3;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const soft = ctx.createWaveShaper();
    soft.curve = ceiling;
    source.connect(color).connect(gain).connect(soft).connect(output);
    let stopped = false;
    function adjust(value, initial) {
      if (stopped) return;
      const tone = Number.isFinite(value) ? unit(value) : .5;
      const hz = Math.min(ctx.sampleRate * .46, dark * (bright / dark) ** tone);
      if (initial) color.frequency.value = hz;
      else color.frequency.setTargetAtTime(hz, ctx.currentTime, .052);
      gain.gain.setTargetAtTime(1 + lift * (1 - tone) ** 3, ctx.currentTime, .048);
    }
    adjust(brightness, true);
    return {
      setTone(value) { adjust(value, false); },
      dispose() {
        if (stopped) return;
        stopped = true;
        release();
        source.disconnect();
        color.disconnect();
        gain.disconnect();
        soft.disconnect();
      }
    };
  }

  // The lips produce a rounded pressure pulse. The reed passes the frame
  // twice per vibration, accentuating the odd harmonics of a much sharper pulse.
  const size = 4096;
  const sine = Float32Array.from({ length: size }, (_, i) => Math.sin(tau * i / size));
  function harmonic(h, harp) {
    const a = harp ? (h % 2 ? 1 : .53) / h ** .39 : (h === 2 ? 1.65 : 1) / h ** .79;
    return a * bell(h / (harp ? 25 : 39));
  }
  function pulse(harp) {
    const wave = new Float32Array(size);
    for (let h = 1; h <= (harp ? 38 : 65); h++) {
      const strength = harmonic(h, harp);
      for (let i = 0; i < size; i++) wave[i] += strength * sine[(i * h) & (size - 1)];
    }
    return wave;
  }
  const lips = pulse(false), reed = pulse(true);

  // Narrow, moving bandpass with a fixed decay time. Interpolate the pole
  // coefficient across each block so tongue movements stay continuous.
  const block = 48;
  function formant(width) {
    const r = Math.exp(-Math.PI * width / rate);
    const k = (1 - r * r) / 2;
    let b = 0, slope = 0, y1 = 0, y2 = 0;
    return {
      aim(hz) {
        const target = 2 * r * Math.cos(tau * hz / rate);
        if (!b) b = target;
        slope = (target - b) / block;
      },
      tick(dx) {
        const y = k * dx + (b += slope) * y1 - r * r * y2;
        y2 = y1;
        y1 = y;
        return y;
      }
    };
  }

  function renderBreath(seconds, f0, harp, gesture) {
    const n = Math.round(seconds * rate);
    const seam = Math.round(.28 * rate);
    const data = new Float32Array(n + seam);
    const wave = harp ? reed : lips;
    const first = formant(harp ? 91 : 122);
    const second = formant(harp ? 170 : 238);
    const state = {};
    let phase = 0, step = 0, pressure = 0, air = 0;
    let x1 = 0, x2 = 0, previous = 0;
    for (let i = 0; i < data.length; i += block) {
      gesture(state, i / rate);
      first.aim(state.low);
      second.aim(state.high);
      const dp = (state.pressure - pressure) / block;
      const da = (state.air - air) / block;
      const ds = (f0 * state.pitch * size / rate - step) / block;
      const end = Math.min(i + block, data.length);
      for (let j = i; j < end; j++) {
        phase += (step += ds);
        if (phase >= size) phase -= size;
        const index = phase | 0;
        const pulse = wave[index] + (phase - index) * (wave[(index + 1) & (size - 1)] - wave[index]);
        const turbulence = Math.random() - .5;
        const x = pulse * (pressure += dp) + (turbulence + previous) * (air += da);
        previous = turbulence;
        const a = first.tick(x - x2), b = second.tick(x - x2);
        x2 = x1;
        x1 = x;
        data[j] = harp ? .095 * x + 2.45 * a + .83 * b
          : .38 * x + 1.68 * a + 1.31 * b + .29 * pressure * sine[index];
      }
    }
    for (let i = 0; i < seam; i++) {
      const t = i * Math.PI / (2 * seam);
      data[i] = data[i] * Math.sin(t) + data[n + i] * Math.cos(t);
    }
    return data.subarray(0, n);
  }

  // Two-bar gestures: eighth-note index, pressure, vowel, then either
  // release time (lips) or the initial harmonic of a moving vowel (reed).
  const didgeBeats = {
    pulse: [[0,1,.43,.46],[3,.83,.97,.29],[6,.8,.23,.22],
      [8,.98,.46,.45],[11,.88,.92,.3],[14,.73,.32,.23]],
    breath: [[0,.81,.39,.86],[4,.66,.68,.72],[8,.83,.44,.95],[13,.65,.58,.61]],
    answer: [[1,.85,.39,.42],[4,.94,.84,.38],[9,.81,.46,.39],
      [12,.93,.87,.36],[15,.6,.35,.19]]
  };
  const jawBeats = {
    pulse: [[0,.96,5,7],[2,.61,7,5],[4,.81,9,6],[6,.54,6,8],
      [8,.93,5,7],[10,.63,7,5],[12,.83,9,6],[14,.55,7,9]],
    breath: [[0,.81,5,7],[5,.66,8,6],[8,.78,6,8],[13,.65,7,5]],
    answer: [[1,.81,5,7],[4,.93,9,6],[9,.81,5,7],[12,.94,9,6],[15,.56,7,9]]
  };
  // The guide shows the two-bar base accents even when later bars vary.
  function guideSteps(choices, style, reference) {
    if (style === 'flow') return [];
    const events = Object.hasOwn(choices, style) ? choices[style] : reference;
    return events.map(([step, force]) => [step, force]);
  }
  window.didgeSteps = style => guideSteps(didgeBeats, style, didgeBeats.pulse);
  window.harpSteps = style => guideSteps(jawBeats, style, jawBeats.answer);

  // Convert the poles of the damped formant into the frequency and Q of a
  // Web Audio bandpass. Its width in Hz stays fixed as the vowel changes.
  function resonance(sampleRate, width, frequency, quality) {
    const r = Math.exp(-Math.PI * width / sampleRate);
    const radius = 2 * r / (1 + r * r);
    const factor = (1 + r * r) / (2 * (1 - r * r));
    const rad = tau / sampleRate;
    return (i, hz) => {
      const angle = Math.acos(radius * Math.cos(hz * rad));
      frequency[i] = angle / rad;
      quality[i] = factor * Math.sin(angle);
    };
  }

  function gestures(ctx, f0, harp, style) {
    const choices = harp ? jawBeats : didgeBeats;
    const reference = harp ? jawBeats.answer : didgeBeats.pulse;
    const events = Object.hasOwn(choices, style) ? choices[style] : reference;
    const slow = style === 'breath';
    // At 80 bpm 125 control intervals per eighth equal the original 3 ms
    // interpolation blocks. groove.loop maps this one-second buffer to 24 s.
    const data = ctx.createBuffer(7, 8000, 8000);
    const [pressure, pitch, air, lo, loQ, hi, hiQ] =
      Array.from({ length: 7 }, (_, i) => data.getChannelData(i));
    const low = resonance(ctx.sampleRate, harp ? 91 : 122, lo, loQ);
    const high = resonance(ctx.sampleRate, harp ? 170 : 238, hi, hiQ);
    for (let i = 0; i < data.length; i++) {
      const tick = (i + data.length - 1) % data.length;
      const t = tick * .003;
      let pos = tick % 2000 / 125;
      if (pos < events[0][0]) pos += 16;
      let j = events.length - 1;
      while (j > 0 && pos < events[j][0]) j--;
      let [step, v, h, d] = events[j];
      const age = (pos - step) * .375;
      const after = (events[(j + 1) % events.length][0] - step + 16) % 16 * .375 - age;
      if (style === 'trance' && tick >= 4000) {
        // Keep the pulse in place; only the tongue and accents shift in bars 5–8.
        const turn = tick >= 6000 ? -1 : 1;
        const change = turn * (j % 2 ? 1 : -1);
        v *= 1 + .055 * change;
        h += (harp ? .57 : .076) * change;
        d += (harp ? -.43 : .024) * turn;
      }
      if (!harp) {
        const pop = Math.exp(-age * 13) * (slow ? .42 : 1);
        const open = (1 - Math.exp(-age * (slow ? 7 : 13))) * Math.exp(-age / d);
        const mute = bell((after - .052) / .047) * (slow ? .54 : 1);
        const lip = bell((age - .084) / .063) * (slow ? .58 : 1);
        const vowel = .055 + 1.32 * h * open + .032 * Math.sin(12 * t) + .06 * lip;
        pressure[i] = (.32 + v * (.94 * open + .25 * pop + .13 * lip)) * (1 - .59 * mute);
        pitch[i] = f0 * (.003 * Math.sin(8.4 * t) + .002 * Math.sin(37 * t)
          - .018 * mute + .061 * pop + .018 * open);
        low(i, 202 + 580 * vowel);
        high(i, 685 + 1140 * (.18 + vowel) + 415 * pop);
        air[i] = .052 + .11 * pop + .16 * lip + .092 * mute;
      } else {
        const hit = Math.exp(-age * 23) * (slow ? .54 : 1);
        const vowel = h + (d - h) * Math.exp(-age * (slow ? 5 : 9))
          + 1.85 * Math.sin(8 * age) * Math.exp(-3.9 * age) + .24 * Math.sin(17 * t);
        // At the loop seam only the previous bar's reed tail is audible.
        const tail = t < .375 && events === reference ? Math.cos(Math.min(t / .28, 1) * Math.PI / 2) : 1;
        pressure[i] = tail * v * (1 - Math.exp(-age * (slow ? 57 : 160)))
          * Math.exp(-age / (slow ? .81 : .49)) * (1 - Math.exp(-after * 25));
        pitch[i] = f0 * (.032 * hit + .0018 * Math.sin(16 * t));
        low(i, f0 * vowel);
        high(i, 1740 + 445 * Math.sin(8 * age) + 305 * hit);
        air[i] = pressure[i] * (.118 + .70 * hit);
      }
    }
    return data;
  }

  function rhythmic(ctx, output, f0, brightness, groove, harp) {
    const curve = gestures(ctx, f0, harp, groove.style);
    const nodes = [], sources = [];
    function keep(node) {
      nodes.push(node);
      return node;
    }
    function gain(value, dest) {
      const g = keep(ctx.createGain());
      g.gain.value = value;
      if (dest) g.connect(dest);
      return g;
    }
    const control = keep(ctx.createChannelSplitter(7));
    function drive(index, param) {
      param.value = 0;
      control.connect(param, index);
    }
    // Match the reference loudness across the playable tuning range.
    const level = harp ? .427 * (f0 / 110) ** .335 : .322 * (f0 / 55) ** -.215;
    const mix = gain(level);
    const input = gain(1);
    input.connect(gain(harp ? .095 : .38, mix));
    for (const [channel, amount] of [[3, harp ? 2.45 : 1.68], [5, harp ? .83 : 1.31]]) {
      const band = keep(ctx.createBiquadFilter());
      band.type = 'bandpass';
      drive(channel, band.frequency);
      drive(channel + 1, band.Q);
      input.connect(band).connect(gain(amount, mix));
    }

    // The carrier oscillators keep their own phase at every tempo. Only the
    // pitch inflection, opening of the mouth and air pressure follow the loop.
    function carrier(dest, wave) {
      const oscillator = keep(ctx.createOscillator());
      if (wave) oscillator.setPeriodicWave(wave);
      oscillator.frequency.value = f0;
      control.connect(oscillator.frequency, 1);
      const pressure = gain(0, dest);
      drive(0, pressure.gain);
      oscillator.connect(pressure);
      sources.push(oscillator);
    }
    const imag = new Float32Array(harp ? 39 : 66);
    for (let h = 1; h < imag.length; h++) imag[h] = harmonic(h, harp);
    carrier(input, ctx.createPeriodicWave(new Float32Array(imag.length), imag, { disableNormalization: true }));
    if (!harp) carrier(gain(.29, mix));

    const noise = keep(ctx.createBufferSource());
    noise.buffer = ctx.createBuffer(1, 57941, rate);
    const samples = noise.buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < samples.length; i++) {
      const next = Math.random() - .5;
      samples[i] = next + previous;
      previous = next;
    }
    noise.loop = true;
    const breath = gain(0, input);
    drive(2, breath.gain);
    noise.connect(breath);
    sources.push(noise);

    const player = colorOutput(ctx, output, mix, harp ? 840 : 385, harp ? 6100 : 4770,
      .23, brightness, () => {
        for (const src of sources) src.stop();
        for (const node of nodes) node.disconnect();
      });
    groove.loop(curve, 24).connect(control);
    const start = ctx.currentTime;
    for (const src of sources) src.start(start);
    return player;
  }

  window.createDidgeridoo = function (ctx, output, rootHz = 110, brightness = .5, groove) {
    const f0 = tonic(rootHz) / 2;
    if (groove) return rhythmic(ctx, output, f0, brightness, groove, false);
    let inhale = 3.75, flutter = 0;
    const data = renderBreath(26.4, f0, false, (s, t) => {
      // The cheeks sustain the tone while the player takes a short breath.
      if (t > inhale + .93) inhale += random(3.9, 6.7);
      const breath = bell((t - inhale) / .17);
      const swell = bell((t - inhale - .26) / .21);
      const beat = t * 9.2 + 1.8 * Math.sin(t * 1.87) + .43 * Math.sin(t * 3.7);
      const tongue = (.5 + .5 * Math.cos(beat)) ** 4;
      const mouth = .49 + .26 * Math.sin(2.03 * t) + .17 * Math.cos(beat) + .08 * Math.sin(4.5 * t);
      flutter = .88 * flutter + .12 * random(-1, 1);
      s.pressure = .86 + .085 * Math.sin(2.5 * t) + .15 * tongue - .38 * breath + .17 * swell;
      s.pitch = 1 + .004 * Math.sin(4 * t) + .012 * flutter - .024 * breath + .009 * tongue;
      s.low = 218 + 434 * mouth + 132 * swell;
      s.high = 825 + 770 * (1 - mouth) + 455 * tongue;
      s.air = .085 + .48 * breath + .079 * tongue;
    });
    return play(ctx, output, data, .14, 385, 4770, .21, brightness);
  };

  window.createJawHarp = function (ctx, output, rootHz = 110, brightness = .5, groove) {
    const f0 = tonic(rootHz);
    if (groove) return rhythmic(ctx, output, f0, brightness, groove, true);
    const intervals = [.88, .53, 1.21, 1.78, .65, .43, .96, 2.24, .81, 1.39, .52, 1.78];
    let count = 0, next = .31, onset = -8, velocity = 0, decay = 1, start = 6, end = 9;
    const data = renderBreath(32.8, f0, true, (s, t) => {
      if (t >= next) {
        onset = next;
        const interval = intervals[count++ % intervals.length] * random(.91, 1.09);
        next += interval;
        velocity = random(.76, 1.06);
        decay = .42 + Math.min(.38, interval * .21);
        start = end;
        end = random(5, 14);
      }
      const age = t - onset;
      const snap = Math.exp(-age * 15);
      const vowel = end + (start - end) * Math.exp(-age * 6)
        + 2.65 * Math.sin(7 * age) * Math.exp(-age * 2) + .67 * Math.sin(5.2 * t);
      s.pressure = velocity * (1 - Math.exp(-age * 240)) * Math.exp(-age / decay);
      s.pitch = 1 + .031 * snap + .0021 * Math.sin(19 * t);
      s.low = f0 * vowel;
      s.high = 1740 + 645 * Math.sin(3.25 * t) + 405 * snap;
      s.air = s.pressure * (.08 + .76 * snap);
    });
    return play(ctx, output, data, .144, f0 * 8.5, 6150, .28, brightness);
  };

  function glass(hz) {
    const decay = 1.83 * (770 / hz) ** .34;
    const data = new Float32Array(Math.round(rate * decay * 5));
    // Paired resonances of a thin glass rim, with short, inharmonic upper modes.
    function mode(freq, amplitude, seconds) {
      if (freq > 6900) return;
      const step = size * freq / rate;
      const loss = Math.exp(-1 / (seconds * rate));
      const end = Math.min(data.length, Math.ceil(seconds * rate * 6));
      let phase = 0;
      for (let j = 0; j < end; j++) {
        data[j] += amplitude * sine[phase & (size - 1)];
        amplitude *= loss;
        phase += step;
      }
    }
    mode(hz, 1, decay);
    mode(hz + random(.65, 1.73), .43, decay * .74);
    mode(hz * 2.61, .38, .54);
    mode(hz * 4.83, .21, .19);
    mode(hz * 7.49, .12, .067);
    for (let i = 0; i < data.length; i++) {
      data[i] *= Math.min(1, i / 93, (data.length - i) / 1800);
    }
    return data;
  }

  window.createChimes = function (ctx, output, rootHz = 110, brightness = .5) {
    const f0 = tonic(rootHz);
    const notes = [5, 7, 10, 12, 15, 17, 19].map(key => glass(4 * f0 * 2 ** (key / 12)));
    const data = new Float32Array(54 * rate);
    let t = .19;
    while (t < 52) {
      const count = Math.floor(random(2, 6));
      const indices = [0, 1, 2, 3, 4, 5, 6];
      for (let j = 0; j < count; j++) {
        const key = indices.splice(Math.floor(random(0, indices.length)), 1)[0];
        const note = notes[key];
        const velocity = random(.66, 1) * (1 - .095 * j);
        let p = Math.round(t * rate) % data.length;
        for (let i = 0; i < note.length; i++) {
          data[p] += velocity * note[i];
          if (++p === data.length) p = 0;
        }
        t += random(.17, 1.06);
      }
      t += random(2.95, 6.05);
    }
    return play(ctx, output, data, .134, f0 * 9.2, 6980, .23, brightness);
  };
})();
