/* a tiny distorted guitar in the browser. plucked string synth (karplus-strong), palm mute filter,
   a drive stage and a fake cab. plus a hum voice for the hidden melody and a click. browser only. */

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export interface PlayNote {
  midi: number;
  string: number;
  accent: boolean;
  muted: boolean;
}

export class RiffAudio {
  ctx: AudioContext;
  private amp: GainNode;
  private clean: GainNode;
  private plucks = new Map<number, AudioBuffer>();
  private ringing = new Map<number, { gain: GainNode; src: AudioBufferSourceNode }>();
  private hum: { osc: OscillatorNode; gain: GainNode } | null = null;

  constructor() {
    const ctx = new AudioContext();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(master).connect(ctx.destination);

    // amp: tighten the lows, push it into a soft clipper, then roll off fizz like a 4x12 would
    this.amp = ctx.createGain();
    this.amp.gain.value = 1;
    const tight = ctx.createBiquadFilter();
    tight.type = "highpass";
    tight.frequency.value = 90;
    const boost = ctx.createGain();
    boost.gain.value = 9;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 3.2) * 0.9 + Math.tanh(x * 12) * 0.1;
    }
    shaper.curve = curve;
    shaper.oversample = "4x";
    const thump = ctx.createBiquadFilter();
    thump.type = "peaking";
    thump.frequency.value = 110;
    thump.gain.value = 5;
    thump.Q.value = 1;
    const scoop = ctx.createBiquadFilter();
    scoop.type = "peaking";
    scoop.frequency.value = 650;
    scoop.gain.value = -5;
    scoop.Q.value = 0.9;
    const cab = ctx.createBiquadFilter();
    cab.type = "lowpass";
    cab.frequency.value = 4200;
    cab.Q.value = 0.8;
    const cab2 = ctx.createBiquadFilter();
    cab2.type = "lowpass";
    cab2.frequency.value = 6500;
    const out = ctx.createGain();
    out.gain.value = 0.32;
    this.amp.connect(tight).connect(boost).connect(shaper).connect(thump).connect(scoop).connect(cab).connect(cab2).connect(out).connect(comp);

    this.clean = ctx.createGain();
    this.clean.gain.value = 1;
    this.clean.connect(comp);
  }

  resume() {
    return this.ctx.resume();
  }

  private pluck(midi: number): AudioBuffer {
    const cached = this.plucks.get(midi);
    if (cached) return cached;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 2.2);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    // averaging filter adds half a sample of delay, the fraction handles the rest so it's in tune
    const delay = sr / freq(midi) - 0.5;
    const n = Math.floor(delay);
    const frac = delay - n;
    // pick attack: noise, a little lowpassed so it's not all sizzle
    let last = 0;
    for (let i = 0; i < n + 2; i++) {
      last = last * 0.35 + (Math.random() * 2 - 1) * 0.65;
      out[i] = last;
    }
    const decay = midi < 45 ? 0.9985 : 0.997;
    for (let i = n + 2; i < len; i++) {
      const a = 0.5 * (out[i - n] + out[i - n - 1]);
      const b = 0.5 * (out[i - n - 1] + out[i - n - 2]);
      out[i] = ((1 - frac) * a + frac * b) * decay;
    }
    // normalize so low and high strings hit the amp about the same
    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
    if (peak > 0) for (let i = 0; i < len; i++) out[i] /= peak;
    this.plucks.set(midi, buf);
    return buf;
  }

  /** warm the cache so the first hit doesn't stutter */
  prepare(midis: number[]) {
    midis.forEach((m) => this.pluck(m));
  }

  private choke(string: number, at: number) {
    const v = this.ringing.get(string);
    if (!v) return;
    v.gain.gain.cancelScheduledValues(at);
    v.gain.gain.setTargetAtTime(0, at, 0.008);
    try {
      v.src.stop(at + 0.08);
    } catch {
      /* already stopped */
    }
    this.ringing.delete(string);
  }

  note(n: PlayNote, at: number, level: number) {
    if (level <= 0.001) {
      // still choke the string, a silent pick still stops the old note
      this.choke(n.string, at);
      return;
    }
    const ctx = this.ctx;
    this.choke(n.string, at);
    const src = ctx.createBufferSource();
    src.buffer = this.pluck(n.midi);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = n.muted ? 520 : 5200;
    tone.Q.value = n.muted ? 1.4 : 0.6;
    const gain = ctx.createGain();
    const peak = (n.muted ? 0.9 : 1) * level;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.003);
    // palm mutes die fast. open notes ring.
    gain.gain.setTargetAtTime(0, at + 0.01, n.muted ? 0.045 : 0.5);
    src.connect(tone).connect(gain).connect(this.amp);
    src.start(at);
    src.stop(at + (n.muted ? 0.4 : 2.1));
    this.ringing.set(n.string, { gain, src });
    src.onended = () => {
      if (this.ringing.get(n.string)?.src === src) this.ringing.delete(n.string);
    };
  }

  /** the melody you hum along with. holds until the next accent. */
  humTo(midi: number | null, at: number, level: number) {
    const ctx = this.ctx;
    if (this.hum) {
      const old = this.hum;
      old.gain.gain.cancelScheduledValues(at);
      old.gain.gain.setTargetAtTime(0, at, 0.02);
      old.osc.stop(at + 0.2);
      this.hum = null;
    }
    if (midi === null || level <= 0.001) return;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq(midi);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    const depth = ctx.createGain();
    depth.gain.value = freq(midi) * 0.006;
    lfo.connect(depth).connect(osc.frequency);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.22 * level, at + 0.03);
    osc.connect(gain).connect(this.clean);
    osc.start(at);
    lfo.start(at);
    osc.onended = () => lfo.stop();
    this.hum = { osc, gain };
  }

  click(at: number, strong: boolean) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.frequency.value = strong ? 1760 : 1100;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(strong ? 0.35 : 0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    osc.connect(gain).connect(this.clean);
    osc.start(at);
    osc.stop(at + 0.06);
  }

  /** cut everything right now */
  silence() {
    const at = this.ctx.currentTime;
    [...this.ringing.keys()].forEach((s) => this.choke(s, at));
    this.humTo(null, at, 0);
  }
}

let shared: RiffAudio | null = null;
export function getRiffAudio(): RiffAudio {
  shared ??= new RiffAudio();
  return shared;
}
