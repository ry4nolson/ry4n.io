/* the strings. clean is a plucked string model, built per note the first time you hit it.
   dirty borrows the amp and samples from the riff player. browser only. */
import { RiffAudio } from "~/lib/riffAudio";

export type Voice = "electric" | "acoustic" | "nylon" | "bass";

const TONE: Record<Voice, { bright: number; decay: number; pick: number; seconds: number; body: [number, number][]; level: number }> = {
  electric: { bright: 0.55, decay: 0.9972, pick: 0.16, seconds: 3.2, body: [[220, 3], [2600, 4]], level: 0.5 },
  acoustic: { bright: 0.85, decay: 0.9962, pick: 0.2, seconds: 3, body: [[110, 6], [230, 5], [3800, 5]], level: 0.55 },
  nylon: { bright: 0.3, decay: 0.995, pick: 0.3, seconds: 2.4, body: [[120, 6], [280, 4]], level: 0.7 },
  bass: { bright: 0.3, decay: 0.9984, pick: 0.22, seconds: 4, body: [[90, 5], [700, 3]], level: 0.85 },
};

export class GuitarSound {
  private ctx = new AudioContext();
  private rig: RiffAudio | null = null;
  private notes = new Map<string, AudioBuffer>();
  private ringing = new Map<number, GainNode>();
  private bodies = new Map<Voice, AudioNode>();
  private out: DynamicsCompressorNode;
  dirty = false;

  constructor() {
    this.out = this.ctx.createDynamicsCompressor();
    this.out.threshold.value = -14;
    this.out.ratio.value = 4;
    this.out.connect(this.ctx.destination);
  }

  private body(voice: Voice) {
    let first = this.bodies.get(voice);
    if (first) return first;
    const filters = TONE[voice].body.map(([f, gain]) => {
      const b = this.ctx.createBiquadFilter();
      b.type = "peaking";
      b.frequency.value = f;
      b.Q.value = 0.9;
      b.gain.value = gain;
      return b;
    });
    filters.reduce((a, b) => (a.connect(b), b)).connect(this.out);
    first = filters[0];
    this.bodies.set(voice, first);
    return first;
  }

  private note(voice: Voice, midi: number) {
    const key = `${voice}:${midi}`;
    const have = this.notes.get(key);
    if (have) return have;
    const t = TONE[voice];
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * t.seconds), sr);
    const d = buf.getChannelData(0);
    // the averaging in the loop is half a sample long. the rest of the fraction gets interpolated so it's in tune.
    const period = sr / (440 * Math.pow(2, (midi - 69) / 12)) - 0.5;
    const n = Math.floor(period);
    const frac = period - n;
    let soft = 0;
    for (let i = 0; i < n + 2; i++) {
      soft += t.bright * (Math.random() * 2 - 1 - soft);
      d[i] = soft;
    }
    const at = Math.max(1, Math.round(n * t.pick));
    for (let i = n + 1; i >= at; i--) d[i] -= d[i - at] * 0.8;
    for (let i = n + 2; i < d.length; i++) {
      const a = d[i - n] * (1 - frac) + d[i - n - 1] * frac;
      const b = d[i - n - 1] * (1 - frac) + d[i - n - 2] * frac;
      d[i] = 0.5 * (a + b) * t.decay;
    }
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    const fade = sr * 0.3;
    for (let i = 0; i < d.length; i++) d[i] = (d[i] / peak) * Math.min(1, (d.length - i) / fade);
    this.notes.set(key, buf);
    return buf;
  }

  setDirty(on: boolean, tuning: number[]) {
    this.dirty = on;
    this.hush();
    if (!on) return;
    this.rig ??= new RiffAudio(this.ctx);
    void this.rig.prepare(tuning);
  }

  pluck(voice: Voice, midi: number, string: number, velocity: number, delay = 0) {
    void this.ctx.resume();
    const at = this.ctx.currentTime + 0.004 + delay;
    if (this.dirty && this.rig && voice === "electric") {
      this.rig.note({ midi, string, accent: false, muted: false }, at, velocity * 0.7);
      return;
    }
    const old = this.ringing.get(string);
    old?.gain.setTargetAtTime(0, at, 0.008);
    const src = this.ctx.createBufferSource();
    src.buffer = this.note(voice, midi);
    const gain = this.ctx.createGain();
    gain.gain.value = velocity * TONE[voice].level;
    src.connect(gain).connect(this.body(voice));
    src.start(at);
    this.ringing.set(string, gain);
  }

  hush() {
    const now = this.ctx.currentTime;
    this.ringing.forEach((g) => g.gain.setTargetAtTime(0, now, 0.04));
    this.ringing.clear();
    this.rig?.chokeAll(now);
  }

  close() {
    void this.ctx.close();
  }
}
