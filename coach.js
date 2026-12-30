// Compare attacks on the AudioContext clock. A microphone onset alone cannot
// identify a hand or distinguish a bass stroke from an open tone.
class DjembeCoach {
  constructor() {
    this.reset();
  }

  reset() {
    this.targets = [];
    this.pending = null;
    this.latest = null;
  }

  expect(time, kind, duration) {
    if (!['B','T','S'].includes(kind) || !Number.isFinite(time) ||
        !Number.isFinite(duration) || duration <= 0) return;
    if (this.targets.some(note => Math.abs(note.time - time) < .001)) return;
    // Leave a gap between adjacent eighths. Ambiguous hits get no verdict.
    const radius = Math.min(.19, duration * .46);
    const tolerance = Math.min(.078, Math.max(.04, duration * .17));
    this.targets.push({ time, radius, tolerance, at: null, streak: 0 });
    if (this.targets.length > 32) this.targets.shift();

    // In follow mode a slightly early attack can arrive before the clock
    // schedules its note. Keep just the most recent unmatched onset.
    if (this.pending !== null && time - this.pending > .19) this.pending = null;
    if (this.pending !== null) this.hit(this.pending);
  }

  hit(time) {
    if (!Number.isFinite(time)) return;
    let best = -1, distance = Infinity;
    for (let i = 0; i < this.targets.length; i++) {
      const note = this.targets[i];
      const d = Math.abs(time - note.time);
      if (d < note.radius && d < distance) {
        best = i;
        distance = d;
      }
    }
    this.pending = best < 0 ? time : null;
    if (best < 0) return;
    const note = this.targets[best];
    // An echo cannot count twice. Prefer the closer attack on the same beat.
    if (note.at !== null && distance >= Math.abs(note.at - note.time)) return;
    note.at = time;
    const delta = time - note.time;
    // The detector timestamps the end of a 6 ms window. Allow some extra
    // input latency on the late side without guessing a device-specific offset.
    const previous = this.targets[best - 1];
    const run = previous && note.time - previous.time < 2 ? previous.streak : 0;
    note.streak = 0;
    if (delta < -note.tolerance) note.text = 'Чуть раньше';
    else if (delta > note.tolerance + .02) note.text = 'Чуть позже';
    else {
      note.streak = run + 1;
      note.text = note.streak >= 3 ? 'В пульс · ' + note.streak + ' подряд' : 'В пульс';
    }
    if (!this.latest || note.time >= this.latest.time) this.latest = note;
  }

  read(now) {
    const last = this.latest;
    return last && now >= last.at && now - last.at < 1.35 ? last.text : '';
  }
}
