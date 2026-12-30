(function () {
  'use strict';

  // This same detector runs in the audio worklet and the compatibility path.
  // Each 6 ms window retains only bass and high-frequency energies.
  function detector(rate, sensitivity, send) {
    const size = Math.round(rate * .006);
    const dcRate = 1 - Math.exp(-2 * Math.PI * 45 / rate);
    const splitRate = 1 - Math.exp(-2 * Math.PI * 670 / rate);
    const bass = { history: [], envelope: 0, floor: 0 };
    const edge = { history: [], envelope: 0, floor: 0 };
    let dc = 0, body = 0, count = 0, lowPower = 0, highPower = 0;
    let frames = 0, meter = 0, last = -Infinity, lastPeak = 0, candidate = null;
    let minimum, aboveFloor, attack, scale;

    function setSensitivity(value) {
      const s = value / 100;
      minimum = .032 * .025 ** s;
      aboveFloor = 4.8 - 2.7 * s;
      attack = 2.65 - 1.14 * s;
      scale = 7 * 2 ** ((s - .5) * 1.6);
    }
    setSensitivity(sensitivity);

    function update(band, value, time) {
      // The short peak follower rejects sustained notes. The slower noise
      // estimate adjusts to changes in the room without learning each strike.
      const threshold = Math.max(minimum, band.floor * aboveFloor, band.envelope * attack);
      band.envelope = Math.max(value, band.envelope * .88);
      if (frames <= 250) {
        band.history.push(value);
        if (frames === 250) {
          band.history.sort((a, b) => a - b);
          band.floor = band.history[165];
          band.history.length = 0;
        }
      } else if (time - last > .13 && !candidate) {
        const change = Math.min(value - band.floor, band.floor + minimum);
        band.floor += change * (change < 0 ? .022 : .007);
      }
      return value / threshold;
    }

    function frame(low, high, time) {
      frames++;
      const level = Math.hypot(low, high);
      meter = Math.max(level, meter * .948);
      if (frames % 5 === 0) send({ level: Math.min(1, Math.sqrt(4 * meter)) });
      const rise = Math.max(update(bass, low, time), update(edge, high, time));
      if (frames <= 250) {
        if (frames === 250) send({ ready: true });
        return;
      }
      if (candidate) {
        // Wait two more windows for a useful velocity and reject isolated clicks.
        candidate.peak = Math.max(candidate.peak, level);
        candidate.energy += level * level;
        if (++candidate.age === 2) {
          const echo = lastPeak * .47 * Math.exp(-Math.max(0, candidate.time - last - .1) / .046);
          if (candidate.peak > echo && candidate.energy > 1.07 * candidate.peak ** 2) {
            last = candidate.time;
            lastPeak = candidate.peak;
            send({ time: last, strength: 1 - Math.exp(-scale * candidate.peak) });
          }
          candidate = null;
        }
      } else if (rise > 1 && time - last >= .10) {
        candidate = { time, peak: level, energy: level * level, age: 0 };
      }
    }

    function feed(samples, time) {
      for (let i = 0; i < samples.length; i++) {
        dc += dcRate * (samples[i] - dc);
        const x = samples[i] - dc;
        body += splitRate * (x - body);
        lowPower += body * body;
        highPower += (x - body) ** 2;
        if (++count === size) {
          frame(Math.sqrt(lowPower / size), Math.sqrt(highPower / size), time + (i + 1) / rate);
          count = 0;
          lowPower = highPower = 0;
        }
      }
    }
    return { feed, setSensitivity };
  }

  // Prefer one beat per attack but allow a skipped beat or subdivisions.
  // Require three consistent intervals, weighted toward the most recent ones.
  function tempo(times, time) {
    if (time - times.at(-1) > 2.3) times.length = 0;
    times.push(time);
    if (times.length > 10) times.shift();
    const unknown = { bpm: null, confidence: 0 };
    if (times.length < 4) return unknown;
    const gaps = times.slice(1).map((t, i) => t - times[i]).reverse();
    const ratios = [[1, 1], [.5, .82], [2, .70], [.25, .65], [1.5, .60]];
    let best = 0, result = unknown;
    for (const gap of gaps) {
      for (const [ratio] of ratios) {
        const period = gap / ratio;
        if (period < .342 || period > 1.125) continue;
        let score = 0, total = 0, matched = 0, count = 0, sum = 0, direct = 0, halves = 0;
        for (let i = 0; i < gaps.length; i++) {
          const weight = .82 ** i;
          total += weight;
          for (const [multiple, preference] of ratios) {
            // Only infer sixteenths when eighths would exceed the tempo range.
            if (multiple === .25 && gaps[i] > .173) continue;
            const delta = Math.abs(gaps[i] - period * multiple);
            const tolerance = Math.max(.025, period * multiple * (multiple > 1 ? .06 : .10));
            if (delta > tolerance) continue;
            score += weight * preference * (1 - .45 * delta / tolerance);
            matched += weight;
            if (multiple === 1) direct++;
            if (multiple === .5 || multiple === .25) halves++;
            sum += weight * gaps[i] / multiple;
            count++;
            break;
          }
        }
        if (count < 3 || matched < .82 * total || score <= best) continue;
        if (halves + direct < Math.max(3, count * .42) || score < .54 * total) continue;
        if (count === 3 && direct > 0 && direct < 3) continue;
        best = score;
        result = {
          bpm: Math.min(170, Math.max(55, Math.round(60 * matched / sum))),
          confidence: Math.min(1, score / total) * Math.min(1, count / 5)
        };
      }
    }
    return result;
  }

  const modules = new WeakMap();
  const name = 'oberton-djembe';
  function load(ctx) {
    if (!modules.has(ctx)) {
      const code = `${detector.toString()}
        registerProcessor('${name}', class extends AudioWorkletProcessor {
          constructor(options) {
            super();
            this.configure(options.processorOptions);
            this.port.onmessage = e => this.configure(e.data);
          }
          configure({ generation, sensitivity, stop }) {
            if (stop) { this.stopped = true; return; }
            if (generation !== this.generation) {
              this.generation = generation;
              this.mic = detector(sampleRate, sensitivity, data =>
                this.port.postMessage({ generation, data }));
            } else {
              this.mic.setSensitivity(sensitivity);
            }
          }
          process(inputs) {
            if (this.stopped) return false;
            if (inputs[0][0]) this.mic.feed(inputs[0][0], currentTime);
            return true;
          }
        });`;
      // Chromium rejects blob: worklet imports on file: pages. Embed the
      // identical module in a local data: URL there, without a network fetch.
      const local = () => ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,' + encodeURIComponent(code));
      if (location.protocol === 'file:') {
        modules.set(ctx, local());
      } else {
        const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
        modules.set(ctx, ctx.audioWorklet.addModule(url).catch(local).finally(() => URL.revokeObjectURL(url)));
      }
    }
    return modules.get(ctx);
  }

  window.createListener = function (ctx, stream, { sensitivity = 50, onHit, onReady, onLevel } = {}) {
    const input = ctx.createMediaStreamSource(stream);
    const times = [];
    const limit = n => Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50;
    sensitivity = limit(sensitivity);
    let generation = 0, disposed = false, node, mute, fallback;
    const settings = () => ({ generation, sensitivity });
    function receive(data) {
      if (disposed) return;
      if (data.ready) onReady?.();
      else if (data.level !== undefined) onLevel?.(data.level);
      else onHit?.({ ...data, ...tempo(times, data.time) });
    }
    function useFallback() {
      if (disposed) return;
      fallback = detector(ctx.sampleRate, sensitivity, receive);
      node = ctx.createScriptProcessor(512, 1, 1);
      // ScriptProcessor requires an output connection. Its output stays empty
      // and the independent zero-gain sink also prevents any monitoring.
      mute = ctx.createGain();
      mute.gain.value = 0;
      let nextBlock = null;
      node.onaudioprocess = e => {
        if (disposed) return;
        const block = e.inputBuffer;
        const now = ctx.currentTime - block.duration;
        if (nextBlock === null || Math.abs(nextBlock - now) > .025) nextBlock = now;
        fallback.feed(block.getChannelData(0), nextBlock);
        nextBlock += block.duration;
      };
      input.connect(node);
      node.connect(mute);
      mute.connect(ctx.destination);
    }
    function disconnect() {
      input.disconnect();
      if (node?.port) {
        node.onprocessorerror = null;
        node.port.onmessage = null;
        node.port.postMessage({ stop: true });
        node.port.close();
      } else if (node) {
        node.onaudioprocess = null;
      }
      node?.disconnect();
      mute?.disconnect();
    }
    if (ctx.audioWorklet && window.AudioWorkletNode) {
      load(ctx).then(() => {
        if (disposed) return;
        node = new AudioWorkletNode(ctx, name, {
          numberOfInputs: 1, numberOfOutputs: 0,
          channelCount: 1, channelCountMode: 'explicit',
          processorOptions: settings()
        });
        node.port.onmessage = e => {
          if (e.data.generation === generation) receive(e.data.data);
        };
        node.onprocessorerror = () => {
          if (disposed) return;
          disconnect();
          times.length = 0;
          useFallback();
        };
        input.connect(node);
      }).catch(useFallback);
    } else {
      useFallback();
    }
    return {
      setSensitivity(n) {
        if (disposed) return;
        sensitivity = limit(n);
        if (fallback) fallback.setSensitivity(sensitivity);
        else node?.port.postMessage(settings());
      },
      calibrate() {
        if (disposed) return;
        generation++;
        times.length = 0;
        if (fallback) fallback = detector(ctx.sampleRate, sensitivity, receive);
        else node?.port.postMessage(settings());
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        disconnect();
      }
    };
  };
})();
