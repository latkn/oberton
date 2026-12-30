// Four open strings. Render the plucks once, then let Web Audio run the drone
// without relying on timers or the browser's foreground rendering rate.
(() => {
  'use strict';
  const rate = 22050;
  const tau = 2 * Math.PI;
  const sine = Float32Array.from({ length: 32768 }, (_, i) => Math.sin(tau * i / 32768));
  const bell = x => Math.exp(-0.5 * x * x);
  const cents = n => 2 ** (n / 1200);
  let plucks;

  function string(frequency, pick, stiffness) {
    const note = new Float32Array(8 * rate);
    const block = 192;
    for (let h = 1; h <= 24 && h * frequency < 5200; h++) {
      // The slight stretching of upper partials keeps the two Sa strings distinct.
      const hz = h * frequency * Math.sqrt(1 + stiffness * (h * h - 1));
      const step = hz * 32768 / rate;
      const body = 0.58 + 0.38 * bell((hz - 236) / 80) + 0.43 * bell((hz - 520) / 122)
        + 0.33 * bell((hz - 960) / 180) + 0.22 * bell((hz - 2250) / 450);
      const strength = body * (0.34 + 0.66 * Math.abs(Math.sin(Math.PI * pick * h))) / h ** 0.63;
      const loss = 0.3 + 0.00015 * hz;
      const duration = Math.min(8, 3.9 / loss);
      const last = Math.floor(duration * rate);
      let phase = (0.48 - pick / 2) * h * 32768 + 6200 * Math.sin(h * 6.7);
      let level = 0;
      for (let i = 0; i < last; i += block) {
        const end = Math.min(i + block, last);
        const t = end / rate;
        // Jawari: as the string grazes the curved bridge, different groups of
        // overtones bloom in succession instead of just getting quieter.
        const crest = 3.55 + 5.5 * t + 1.14 * Math.sin(4.2 * t + pick);
        const buzz = 2.34 * bell((h - crest) / (0.76 + 0.09 * crest))
          + 1.45 * bell((h - 2.24 * crest) / (1.15 + 0.18 * crest));
        const beat = 0.74 + 0.24 * Math.cos(0.013 * hz * t + 3.1 * h);
        const gain = strength * (beat + buzz) * Math.exp(-t * loss)
          * (1 - Math.exp(-180 * t)) * Math.min(1, (duration - t) * 1.8);
        const delta = (gain - level) / (end - i);
        const advance = step * (1 + 0.005 * Math.exp(-5.4 * t) + 0.00076 * Math.sin(3.2 * t + pick));
        for (let j = i; j < end; j++) {
          phase += advance;
          level += delta;
          note[j] += level * sine[phase & 32767];
        }
      }
    }
    // A very short, soft sound of the fingertip releasing the string.
    let noise = 0;
    for (let i = 0; i < rate * 0.12; i++) {
      noise = 0.63 * noise + 0.37 * (Math.random() * 2 - 1);
      note[i] += noise * 0.29 * Math.exp(-i / 550) * Math.min(1, i / 66);
    }
    return note;
  }

  function pattern(ctx, rootHz) {
    // Pa, Sa, Sa, low Sa. Transpose the individual strokes, not the rhythm.
    if (!plucks) {
      plucks = [string(165, 0.193, 0.000009), string(220, 0.171, 0.000006),
        string(220, 0.214, 0.000007), string(110, 0.235, 0.000016)];
    }
    const events = [];
    let cursor = 0;
    for (let cycle = 0; cycle < 6; cycle++) {
      const stretch = 0.96 + 0.09 * Math.random();
      for (let s = 0; s < 4; s++) {
        events.push({ s, start: Math.round(cursor * rate) });
        cursor += ([1.22, 0.99, 1.06, 1.93][s] + Math.random() * 0.115) * stretch;
      }
    }
    const buffer = ctx.createBuffer(1, Math.round(cursor * rate), rate);
    const data = buffer.getChannelData(0);
    for (const { s, start } of events) {
      const note = plucks[s];
      const speed = rootHz / 110 * cents([0.25, -1.45, 1.36, 0][s] + Math.random() * 1.2 - 0.6);
      const velocity = [1.01, 0.91, 0.87, 1.12][s] * (0.89 + Math.random() * 0.19);
      let dest = start;
      for (let p = 0; p < note.length - 1; p += speed) {
        const k = Math.floor(p);
        data[dest] += (note[k] + (note[k + 1] - note[k]) * (p - k)) * velocity;
        if (++dest === data.length) dest = 0;
      }
    }
    let energy = 0;
    for (let i = 0; i < data.length; i++) energy += data[i] * data[i];
    const scale = 0.16 / Math.sqrt(energy / data.length);
    for (let i = 0; i < data.length; i++) {
      const x = data[i] * scale;
      data[i] = x / Math.sqrt(1 + 1.8 * x * x);
    }
    return buffer;
  }

  window.createTanpura = function createTanpura(ctx, output, rootHz = 110, brightness = 0.5) {
    const src = ctx.createBufferSource();
    src.buffer = pattern(ctx, Math.min(147, Math.max(73, Number(rootHz) || 110)));
    src.loop = true;
    const color = ctx.createBiquadFilter();
    color.type = 'lowpass';
    color.Q.value = -3;
    const fade = ctx.createGain();
    function setTone(value, initial = false) {
      const tone = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
      const cutoff = 1210 * 6.6 ** tone;
      const now = ctx.currentTime;
      if (initial) color.frequency.value = cutoff;
      else color.frequency.setTargetAtTime(cutoff, now, 0.04);
      // Compensate for the overtones lost at the dark end of the range.
      fade.gain.setTargetAtTime(1 + 0.12 * (1 - tone) ** 3, now, 0.03);
    }
    src.connect(color);
    color.connect(fade);
    fade.connect(output);
    fade.gain.value = 0;
    setTone(brightness, true);
    src.start();
    let stopped = false;
    return {
      setTone(value) {
        if (!stopped) setTone(value);
      },
      dispose() {
        if (stopped) return;
        stopped = true;
        src.stop();
        src.disconnect();
        color.disconnect();
        fade.disconnect();
      }
    };
  };
})();
