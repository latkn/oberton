// Two throat singers. All timing lives in the audio graph, including the breaths.
(function () {
  'use strict';

  const tau = 2 * Math.PI;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const gaussian = x => Math.exp(-x * x);
  const rate = 200;
  const period = 33.6;

  // [entrance, release, partials brought out by the mouth, relative strength]
  const parts = [
    [[0, 9.5, [8, 8, 9, 10, 9, 8, 6], 1], [15.2, 26.4, [6, 8, 9, 9, 12, 10, 9, 8], .97]],
    [[7.1, 17.5, [4, 6, 6, 8, 6, 5, 4], .87], [24.5, 33.7, [6, 6, 5, 4, 4, 6, 4], .86]]
  ];

  function gesture(data, part, f0) {
    const [loud, pitch, first, second, whistle, breath, focus] =
      Array.from({ length: data.numberOfChannels }, (_, i) => data.getChannelData(i));
    let tremor = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const time = t < part[0][0] - .45 ? t + period : t >= part[0][0] + period - .45 ? t - period : t;
      const [start, end, tune, level] = time < part[1][0] - .45 ? part[0] : part[1];
      const a = time - start;
      const b = end - time;
      const progress = clamp(a / (end - start));
      const beat = progress * (tune.length - 1);
      const j = Math.min(tune.length - 2, Math.floor(beat));
      const partial = tune[j] + (tune[j + 1] - tune[j]) * ease((beat - j - .57) / .42);
      const vowel = .5 - .35 * Math.cos(2.62 * tau * progress) + .13 * Math.sin(2.8 * a);
      const body = level * ease(a / .67) * ease(b / 1.24);
      const vibrato = Math.sin(tau * 4.65 * t + .7 * Math.sin(tau * .79 * t));
      tremor = .67 * tremor + 8 * (Math.random() - .5);

      loud[i] = body * (.78 + .19 * Math.sin(2.37 * a) + .033 * vibrato);
      pitch[i] = tremor + (8 + 5.2 * Math.sin(2.4 * a)) * vibrato * ease(a / 1.9) +
        9 * Math.sin(1.37 * t) - 78 * Math.exp(-6 * Math.max(0, a)) - 27 * ease(1 - b);
      first[i] = 253 + 297 * vowel;
      second[i] = 696 + 619 * vowel;
      whistle[i] = f0 * partial;
      breath[i] = .46 * body + gaussian((a + .03) / .22) + .47 * gaussian((b - .31) / .38);
      focus[i] = ease(a / 1.8) * ease(b / 1.6) * (.8 + .17 * Math.sin(2 * t));
    }
  }

  // Two-bar phrases at the reference tempo. Each note gives the eighth-note
  // offset, accent, resonant partial and decay time in seconds.
  const phrases = {
    pulse: [
      [[0, 1, 6, .46], [3, .84, 8, .28], [5, .73, 9, .24],
       [8, 1, 6, .43], [11, .90, 8, .26], [13, .77, 6, .32]],
      [[0, .20, 4, .6], [5, .49, 6, .47], [8, .23, 4, .5], [12, .42, 6, .44]]
    ],
    breath: [
      [[0, .65, 6, 1.52], [8, .62, 8, 1.36]],
      [[0, .15, 4, 1.18], [4, .43, 6, 1.54], [12, .36, 4, 1.29]]
    ],
    answer: [
      [[0, 1, 6, .45], [2, .75, 8, .31], [8, .96, 6, .48], [10, .78, 9, .32]],
      [[1, .19, 4, .27], [5, .78, 6, .34], [7, .54, 4, .21],
       [9, .21, 4, .28], [13, .82, 6, .33], [15, .55, 4, .23]]
    ]
  };
  window.chantSteps = style => {
    if (style === 'flow') return [];
    const phrase = Object.hasOwn(phrases, style) ? phrases[style] : phrases.pulse;
    return phrase[0].map(([step, force]) => [step, force]);
  };
  const groovePeriod = 24;
  function rhythmicGesture(data, singer, f0, style) {
    const [loud, pitch, first, second, whistle, breath, focus] =
      Array.from({ length: 7 }, (_, i) => data.getChannelData(i));
    const sequence = (phrases[style] || phrases.pulse)[singer];
    const soft = style === 'breath';
    const eighth = .375;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      let x = (t / eighth) % 16;
      if (x < sequence[0][0]) x += 16;
      let j = sequence.length - 1;
      while (j > 0 && x < sequence[j][0]) j--;
      const [start, force, h, decay] = sequence[j];
      const age = eighth * (x - start);
      const next = sequence[(j + 1) % sequence.length][0];
      const left = eighth * (((next - start + 16) % 16) - (x - start));
      const pulse = force * (1 - Math.exp(-age * (soft ? 5 : 18))) *
        Math.exp(-age / decay) * ease(left / (soft ? .46 : .17));
      const vowel = .09 + (.83 + .46 * (h - 6)) * pulse;
      let partial = h;
      // In bars 5–8 change just the overtone on a few syllables, leaving
      // their vowel shapes and the accents of the original pulse intact.
      if (style === 'trance' && t >= 12) {
        if (singer && start === (t < 18 ? 8 : 0)) partial = 8;
        if (!singer && t < 18 && start === 5) partial = 8;
        if (!singer && t >= 18 && start === 11) partial = 16;
      }
      loud[i] = (singer ? .05 : .28) + pulse * (singer ? .68 : 1.04);
      pitch[i] = Math.sin(29 * t) * 4 + 9 * Math.sin(2.1 * t) + 16 * pulse - 5;
      first[i] = 214 + 316 * vowel;
      second[i] = 620 + 560 * vowel;
      whistle[i] = f0 * (partial - .55 * Math.exp(-age / .07));
      breath[i] = pulse * .84 + .035;
      focus[i] = .15 + pulse * 1.12;
    }
  }

  window.createVoices = function (ctx, output, rootHz = 110, brightness = .5, groove) {
    const nodes = [], sources = [], controls = [];
    function keep(node) {
      nodes.push(node);
      return node;
    }
    function gain(value, dest) {
      const node = keep(ctx.createGain());
      node.gain.value = value;
      if (dest) node.connect(dest);
      return node;
    }
    function loop(buffer, speed) {
      const node = keep(ctx.createBufferSource());
      node.buffer = buffer;
      node.loop = true;
      node.playbackRate.value = speed;
      sources.push(node);
      return node;
    }
    function band(source, hz, q, amount, dest) {
      const filter = keep(ctx.createBiquadFilter());
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      filter.Q.value = q;
      source.connect(filter);
      const send = gain(amount, dest);
      filter.connect(send);
      return { filter, send };
    }
    // Alternate strong and weak pulses at half the perceived pitch. Independent
    // odd partials control the depth of the low, rattling register.
    function glottis(f0, odd, pitch, dest) {
      const size = 1 + Math.floor(9000 / f0);
      const sine = new Float32Array(size);
      for (let i = odd ? 1 : 2; i < size; i += 2) {
        const k = i / 2;
        sine[i] = Math.exp(-((k * f0 / 3400) ** 2)) / (k ** .85);
      }
      const osc = keep(ctx.createOscillator());
      osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(size), sine, { disableNormalization: true }));
      osc.frequency.value = f0 * .5;
      pitch.connect(osc.detune, 1);
      osc.connect(dest);
      sources.push(osc);
    }

    const mix = gain(0);
    const ceiling = keep(ctx.createWaveShaper());
    ceiling.curve = Float32Array.from({ length: 2049 }, (_, i) => .81 * Math.tanh((i / 1024 - 1) / .81));
    mix.connect(ceiling);
    ceiling.connect(output);
    const noise = ctx.createBuffer(1, 48000, 16000);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    parts.forEach((part, singer) => {
      const f0 = rootHz * (singer ? 1.5 : 1);
      // Slow control signals share one loop, so pitch, formants and phrasing stay aligned.
      const data = ctx.createBuffer(7, Math.round((groove ? groovePeriod : period) * rate), 8000);
      const control = keep(ctx.createChannelSplitter(7));
      if (groove) {
        rhythmicGesture(data, singer, f0, groove.style);
        groove.loop(data, groovePeriod).connect(control);
      } else {
        gesture(data, part, f0);
        loop(data, rate / data.sampleRate).connect(control);
      }

      const envelope = gain(0, mix);
      control.connect(envelope.gain, 0);
      const source = gain(1);
      const rough = gain(.2, source);
      glottis(f0, false, control, source);
      glottis(f0, true, control, rough);
      const direct = gain(.8, envelope);
      const lower = keep(ctx.createBiquadFilter());
      lower.type = 'lowpass';
      lower.frequency.value = 385;
      lower.Q.value = -4;
      source.connect(lower);
      lower.connect(direct);
      const chest = band(source, 0, 5.3, 1.5, envelope);
      const mouth = band(source, 0, 8, 1, envelope);
      control.connect(chest.filter.frequency, 2);
      control.connect(mouth.filter.frequency, 3);
      const shine = gain(0, envelope);
      control.connect(shine.gain, 6);
      const whistle = band(source, 0, 38, 4, shine);
      control.connect(whistle.filter.frequency, 4);
      control.connect(whistle.filter.detune, 1);
      const breath = gain(0, mix);
      control.connect(breath.gain, 5);
      const air = loop(noise, singer ? .91 : 1);
      band(air, 1140, 1.8, .37, breath);
      band(air, 2820, 3.2, .22, breath);

      controls.push(t => {
        const change = (node, value) => node.gain.setTargetAtTime(value, ctx.currentTime, .085);
        change(rough, .45 - .38 * t);
        change(direct, .89 - .29 * t);
        change(chest.send, 2.58 - .82 * t);
        change(mouth.send, 1.32 + 1.47 * t);
        change(whistle.send, (1.4 + 11.9 * t ** 1.1) * (singer ? .77 : 1));
      });
    });

    function setTone(value) {
      for (const adjust of controls) adjust(clamp(value));
    }
    setTone(brightness);
    const start = ctx.currentTime + .02;
    mix.gain.setTargetAtTime(.174, start, .09);
    sources.forEach(node => node.start(start));
    return {
      setTone,
      dispose() {
        for (const node of sources) node.stop();
        for (const node of nodes) node.disconnect();
        controls.length = nodes.length = sources.length = 0;
      }
    };
  };
})();
