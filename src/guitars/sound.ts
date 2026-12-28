/* the strings. clean is a plucked string model, built per note the first time you hit it.
   dirty borrows the amp and samples from the riff player. browser only. */
import { RiffAudio } from "~/lib/riffAudio";
import { arrange, type Step } from "./song";

export type Voice = "electric" | "acoustic" | "nylon" | "bass";

const TONE: Record<Voice, { bright: number; decay: number; pick: number; seconds: number; body: [number, number][]; level: number }> = {
  electric: { bright: 0.55, decay: 0.9972, pick: 0.16, seconds: 3.2, body: [[220, 3], [2600, 4]], level: 0.5 },
  acoustic: { bright: 0.85, decay: 0.9962, pick: 0.2, seconds: 3, body: [[110, 6], [230, 5], [3800, 5]], level: 0.55 },
  nylon: { bright: 0.3, decay: 0.995, pick: 0.3, seconds: 2.4, body: [[120, 6], [280, 4]], level: 0.7 },
  bass: { bright: 0.3, decay: 0.9984, pick: 0.22, seconds: 4, body: [[90, 5], [700, 3]], level: 0.85 },
};

/** how far ahead the show gets scheduled, in seconds. a slow phone can hang this long before you hear it */
const AHEAD = 0.8;
/** leaves room so the big hits don't clip */
const LOUD = 0.8;

export class GuitarSound {
  private ctx = new AudioContext();
  private rig: RiffAudio | null = null;
  private notes = new Map<string, AudioBuffer>();
  private ringing = new Map<number, GainNode>();
  private bodies = new Map<Voice, AudioNode>();
  private out: DynamicsCompressorNode;
  dirty = false;
  private band: { timer: number; bus: GainNode; later: Set<number>; start: number } | null = null;
  /** everything goes through here, so stopping the show can cut notes that are already lined up */
  private stageOut: GainNode;
  private hiss: AudioBuffer | null = null;

  constructor() {
    this.out = this.ctx.createDynamicsCompressor();
    this.out.threshold.value = -14;
    this.out.ratio.value = 4;
    this.stageOut = this.ctx.createGain();
    this.stageOut.gain.value = LOUD;
    this.out.connect(this.stageOut);
    this.stageOut.connect(this.ctx.destination);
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
    this.rig ??= new RiffAudio(this.ctx, this.stageOut);
    void this.rig.prepare(tuning);
  }

  pluck(voice: Voice, midi: number, string: number, velocity: number, delay = 0, muted = false) {
    void this.ctx.resume();
    const at = this.ctx.currentTime + 0.004 + delay;
    if (this.dirty && !this.band && this.rig && voice === "electric") {
      this.rig.note({ midi, string, accent: false, muted: false }, at, velocity * 0.7);
      return;
    }
    const old = this.ringing.get(string);
    old?.gain.setTargetAtTime(0, at, 0.008);
    const src = this.ctx.createBufferSource();
    src.buffer = this.note(voice, midi);
    const gain = this.ctx.createGain();
    gain.gain.value = velocity * TONE[voice].level;
    if (muted) gain.gain.setTargetAtTime(0, at + 0.02, 0.022);
    src.connect(gain).connect(this.body(voice));
    src.start(at);
    this.ringing.set(string, gain);
  }

  private lastClash = 0;
  /** two of them knocking together. open strings ring a little. crash is one hitting the floor */
  clash(power: number, notes: number[], crash = false) {
    const { ctx } = this;
    if (ctx.state !== "running") {
      void ctx.resume(); // the browser wants a tap first
      return;
    }
    const at = ctx.currentTime + 0.004;
    if (at - this.lastClash < 0.05 && !crash) return;
    this.lastClash = at;
    this.hiss ??= this.noise();
    const thump = (freq: number, q: number, level: number, fade: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.hiss;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq * (0.85 + Math.random() * 0.3);
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(level, at);
      g.gain.exponentialRampToValueAtTime(0.0008, at + fade);
      src.connect(f).connect(g).connect(this.out);
      src.start(at, Math.random() * 0.4, fade + 0.05);
    };
    thump(crash ? 95 : 230, 2.2, power * (crash ? 3.4 : 1.7), crash ? 0.5 : 0.13);
    thump(1500, 1.2, power * 0.4, crash ? 0.3 : 0.05);
    for (const midi of notes) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * (1 + (Math.random() - 0.5) * 0.012);
      const g = ctx.createGain();
      const fade = crash ? 2.2 : 0.9;
      g.gain.setValueAtTime(power * 0.09, at);
      g.gain.exponentialRampToValueAtTime(0.0005, at + fade);
      o.connect(g).connect(this.out);
      o.start(at);
      o.stop(at + fade);
    }
  }

  /* ---------- the show ---------- */

  /** plays that guitar's song. onStep runs when you'd hear it, not when it gets scheduled */
  async play(slug: string, voice: Voice, tuning: number[], onStep: (step: Step, n: number) => void, onEnd: () => void) {
    this.stop();
    const show = arrange(slug, tuning);
    if (!show) return onEnd();
    const { song, steps, seconds } = show;
    void this.ctx.resume();
    this.hush();
    const bus = this.ctx.createGain();
    bus.gain.value = song.calm ? 0.34 : 0.5;
    bus.connect(this.out);
    const band = (this.band = { timer: 0, bus, later: new Set<number>(), start: Infinity });
    this.crowd(this.ctx.currentTime, 3.2, song.calm ? 0.12 : 0.2);
    const midi = (h: Step["hits"][number]) => tuning[tuning.length - h.string] + h.fret;
    // work out the clean notes before it starts, so it isn't doing that and playing at the same time
    for (const s of steps) if (!s.loud) s.hits.forEach((h) => this.note(voice, midi(h)));
    const heavy = steps.filter((s) => s.loud).flatMap((s) => s.hits.map(midi));
    if (heavy.length) {
      this.rig ??= new RiffAudio(this.ctx, this.stageOut);
      // if the samples are slow it starts anyway and fakes it till they show up
      await Promise.race([this.rig.prepare(heavy), new Promise((r) => window.setTimeout(r, 2200))]);
      if (this.band !== band) return;
    }
    // these two carry a lot of low end
    const quiet = voice === "bass" ? 0.45 : voice === "nylon" ? 0.55 : 1;
    const start = (band.start = this.ctx.currentTime + 0.12);
    let n = 0;
    const later = (at: number, run: () => void) => {
      const id = window.setTimeout(() => {
        band.later.delete(id);
        run();
      }, Math.max(0, (at - this.ctx.currentTime) * 1000));
      band.later.add(id);
    };
    const ahead = () => {
      while (n < steps.length && start + steps[n].at < this.ctx.currentTime + AHEAD) {
        const k = n++;
        const step = steps[k];
        const at = start + step.at;
        // the page hung for a while. skip what you missed
        if (at < this.ctx.currentTime - 0.05) continue;
        if (k && step.loud !== steps[k - 1].loud) {
          this.rig?.chokeAll(at);
          this.ringing.forEach((g) => g.gain.setTargetAtTime(0, at, 0.05));
          this.ringing.clear();
        }
        // a chord is a lot of strings. one note has to carry on its own
        const alone = step.hits.length < 3;
        // up close a strum isn't all at once
        const roll = step.loud || step.hits.length < 4 ? 0 : 0.011;
        step.hits.forEach((h, i) => {
          const string = tuning.length - h.string;
          if (step.loud) this.rig!.note({ midi: midi(h), string, accent: false, muted: h.muted }, at, h.muted ? 0.62 : alone ? 0.85 : 0.55);
          else this.pluck(voice, midi(h), string, (h.muted ? 0.45 : alone ? 0.95 : 0.6) * quiet, at - this.ctx.currentTime + i * roll, h.muted);
        });
        this.drums(step, at, bus);
        if (step.bass) this.low(tuning[0] - 12 + step.bass.fret, at, step.bass.long, bus);
        later(at, () => onStep(step, k));
      }
      if (n < steps.length) return;
      window.clearInterval(band.timer);
      const end = start + seconds;
      this.crowd(end, 4.5, song.calm ? 0.2 : 0.34);
      later(end + 3, () => {
        if (this.band === band) this.band = null;
        onEnd();
      });
    };
    band.timer = window.setInterval(ahead, 60);
    ahead();
  }

  /** how far into the song your ears are. under 0 is it getting ready */
  position() {
    if (!this.band) return null;
    return Math.max(-0.5, this.ctx.currentTime - this.band.start - (this.ctx.outputLatency || 0));
  }

  stop() {
    const b = this.band;
    if (!b) return;
    this.band = null;
    window.clearInterval(b.timer);
    b.later.forEach((id) => window.clearTimeout(id));
    const now = this.ctx.currentTime;
    b.bus.gain.setTargetAtTime(0, now, 0.05);
    const loud = this.stageOut.gain;
    loud.cancelScheduledValues(now);
    loud.setTargetAtTime(0, now, 0.03);
    loud.setValueAtTime(LOUD, now + AHEAD + 0.1);
    window.setTimeout(() => b.bus.disconnect(), 600);
    this.hush();
  }

  private noise() {
    if (this.hiss) return this.hiss;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this.hiss = buf);
  }

  /** a puff of noise. most of a drum kit is this */
  private puff(at: number, long: number, level: number, type: BiquadFilterType, f: number, to: AudioNode) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise();
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + long);
    src.connect(filter).connect(gain).connect(to);
    src.start(at, Math.random());
    src.stop(at + long + 0.02);
  }

  private tone(at: number, long: number, level: number, from: number, down: number, to: AudioNode, type: OscillatorType = "sine") {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(down, at + long * 0.35);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + long);
    osc.connect(gain).connect(to);
    osc.start(at);
    osc.stop(at + long + 0.02);
  }

  private drums(s: Step, at: number, to: AudioNode) {
    if (s.kick) {
      this.tone(at, 0.2, 0.85, 165, 48, to);
      this.puff(at, 0.015, 0.25, "highpass", 2500, to);
    }
    if (s.snare === "r") {
      this.tone(at, 0.05, 0.3, 1750, 1500, to, "triangle");
      this.puff(at, 0.02, 0.2, "bandpass", 2600, to);
    } else if (s.snare) {
      const hard = s.snare === "g" ? 0.28 : 1;
      this.tone(at, 0.13, 0.4 * hard, 260, 175, to, "triangle");
      this.puff(at, s.snare === "g" ? 0.08 : 0.19, 0.5 * hard, "highpass", 1400, to);
    }
    if (s.hat) this.puff(at, s.hat === "o" ? 0.24 : 0.05, 0.13, "highpass", 8000, to);
    if (s.crash) this.puff(at, 1.7, 0.32, "highpass", 4800, to);
  }

  private low(midi: number, at: number, long: number, to: AudioNode) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = f < 34 ? f * 2 : f;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, at);
    filter.frequency.exponentialRampToValueAtTime(220, at + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(0.3, at + 0.006);
    gain.gain.setTargetAtTime(0, at + long * 0.85, 0.02);
    osc.connect(filter).connect(gain).connect(to);
    osc.start(at);
    osc.stop(at + long + 0.15);
  }

  /** a room full of people, from far enough away that it's mostly air */
  private crowd(at: number, long: number, level: number) {
    const bus = this.band?.bus;
    if (!bus) return;
    for (const [f, q, l] of [[650, 0.8, 1], [1250, 1.4, 0.8], [2600, 1.1, 0.35]]) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise();
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = f;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(level * l, at + long * 0.25);
      gain.gain.linearRampToValueAtTime(level * l * 0.6, at + long * 0.6);
      gain.gain.linearRampToValueAtTime(0, at + long);
      src.connect(filter).connect(gain).connect(bus);
      src.start(at, Math.random());
      src.stop(at + long + 0.05);
    }
  }

  hush() {
    const now = this.ctx.currentTime;
    this.ringing.forEach((g) => g.gain.setTargetAtTime(0, now, 0.04));
    this.ringing.clear();
    this.rig?.chokeAll(now);
  }

  close() {
    this.stop();
    void this.ctx.close();
  }
}
