/* a distorted rhythm guitar in the browser, no samples.
   plucked string model (karplus-strong with pick position and a pick click), then per side:
   tight + tube screamer push, two clipping stages, tone stack, and a speaker cab impulse.
   every note is played twice, panned hard left and right with a little human slop, like a
   double-tracked metal rhythm part. plus a hum voice for the hidden melody and a click. browser only. */

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export interface PlayNote {
  midi: number;
  string: number;
  accent: boolean;
  muted: boolean;
}

type Side = 0 | 1;

/* ---------- offline dsp helpers for building the cab impulse ---------- */

function biquad(data: Float32Array, sr: number, type: "lowpass" | "highpass" | "peak", f: number, q: number, gainDb = 0) {
  const w = (2 * Math.PI * f) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = Math.pow(10, gainDb / 40);
  let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
  if (type === "lowpass") {
    b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "highpass") {
    b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else {
    b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
  }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    data[i] = y;
  }
}

/** a closed-back 4x12 with v30-ish speakers, roughly. close mic, a hair off center. */
function cabImpulse(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 0.045);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  d[0] = 1;
  for (let i = 1; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5 * Math.exp(-i / (sr * 0.0022));
  biquad(d, sr, "highpass", 75, 0.7);
  biquad(d, sr, "peak", 115, 1.6, 6); // cabinet thump
  biquad(d, sr, "peak", 420, 1.2, -4);
  biquad(d, sr, "peak", 2400, 1.4, 5); // speaker presence bump
  biquad(d, sr, "peak", 4300, 3, -6); // cone breakup notch
  biquad(d, sr, "lowpass", 5600, 0.8);
  biquad(d, sr, "lowpass", 6800, 0.7); // speakers fall off a cliff up here
  return buf;
}

function clipCurve(drive: number, bias: number): Float32Array<ArrayBuffer> {
  const n = 4096;
  const c = new Float32Array(n);
  const norm = Math.tanh(drive * (1 + bias)) || 1;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    // a little asymmetry, like a tube stage, adds the even harmonics
    c[i] = (Math.tanh(drive * (x + bias)) - Math.tanh(drive * bias)) / norm;
  }
  return c;
}

/* ---------- the rig ---------- */

export class RiffAudio {
  ctx: BaseAudioContext;
  private amps: [GainNode, GainNode];
  private clean: GainNode;
  private plucks = new Map<string, AudioBuffer>();
  private ringing = new Map<string, { gain: GainNode; src: AudioBufferSourceNode }>();
  private hum: { osc: OscillatorNode; gain: GainNode } | null = null;

  constructor(ctx: BaseAudioContext = new AudioContext()) {
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 3;
    comp.attack.value = 0.005;
    comp.release.value = 0.12;
    comp.connect(master).connect(ctx.destination);

    const ir = cabImpulse(ctx);
    const rig = (pan: number): GainNode => {
      const input = ctx.createGain();
      // the tube screamer trick: cut the lows and push the mids before the amp sees them
      const tight = ctx.createBiquadFilter();
      tight.type = "highpass";
      tight.frequency.value = 110;
      tight.Q.value = 0.6;
      const ts = ctx.createBiquadFilter();
      ts.type = "peaking";
      ts.frequency.value = 720;
      ts.Q.value = 0.8;
      ts.gain.value = 7;
      const pre = ctx.createGain();
      pre.gain.value = 5;
      const stage1 = ctx.createWaveShaper();
      stage1.curve = clipCurve(2.2, 0.12);
      stage1.oversample = "4x";
      const couple = ctx.createBiquadFilter();
      couple.type = "highpass";
      couple.frequency.value = 60;
      const fizz = ctx.createBiquadFilter();
      fizz.type = "lowpass";
      fizz.frequency.value = 9000;
      const mid = ctx.createGain();
      mid.gain.value = 3.5;
      const stage2 = ctx.createWaveShaper();
      stage2.curve = clipCurve(3, 0.05);
      stage2.oversample = "4x";
      // tone stack: bass up a touch, mids scooped a little, presence up
      const bass = ctx.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 140;
      bass.gain.value = 3;
      const mids = ctx.createBiquadFilter();
      mids.type = "peaking";
      mids.frequency.value = 550;
      mids.Q.value = 0.7;
      mids.gain.value = -4;
      const presence = ctx.createBiquadFilter();
      presence.type = "peaking";
      presence.frequency.value = 3200;
      presence.Q.value = 0.9;
      presence.gain.value = 2;
      const cab = ctx.createConvolver();
      cab.normalize = true;
      cab.buffer = ir;
      const level = ctx.createGain();
      level.gain.value = 1.4;
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      input
        .connect(tight)
        .connect(ts)
        .connect(pre)
        .connect(stage1)
        .connect(couple)
        .connect(fizz)
        .connect(mid)
        .connect(stage2)
        .connect(bass)
        .connect(mids)
        .connect(presence)
        .connect(cab)
        .connect(level)
        .connect(panner)
        .connect(comp);
      return input;
    };
    this.amps = [rig(-0.85), rig(0.85)];

    this.clean = ctx.createGain();
    this.clean.gain.value = 1;
    this.clean.connect(comp);
  }

  resume() {
    return this.ctx instanceof AudioContext ? this.ctx.resume() : Promise.resolve();
  }

  /** one plucked string. each side gets its own take, so left and right never match exactly. */
  private pluck(midi: number, side: Side): AudioBuffer {
    const key = `${midi}:${side}`;
    const cached = this.plucks.get(key);
    if (cached) return cached;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 2.4);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    // the averaging filter adds half a sample of delay, the fraction handles the rest so it's in tune
    const delay = sr / freq(midi) - 0.5;
    const n = Math.floor(delay);
    const frac = delay - n;

    // excitation: a pick is a short bright snap, not a full period of white noise
    const exc = new Float32Array(n + 2);
    let lp = 0;
    for (let i = 0; i < exc.length; i++) {
      lp = lp * 0.2 + (Math.random() * 2 - 1) * 0.8;
      exc[i] = lp;
    }
    // picking near the bridge cancels some harmonics. this comb is that.
    const pickAt = Math.max(1, Math.round(n * (0.1 + side * 0.025)));
    for (let i = exc.length - 1; i >= pickAt; i--) exc[i] -= exc[i - pickAt] * 0.9;
    for (let i = 0; i < exc.length; i++) out[i] = exc[i];

    // loop: two-point average (string losses), fractional delay for tuning,
    // and a stiffer high-end loss on wound strings so the brightness fades like a real one
    const low = midi < 48;
    const decay = low ? 0.9988 : 0.9975;
    const damp = low ? 0.35 : 0.2;
    let prev = 0;
    for (let i = n + 2; i < len; i++) {
      const a = 0.5 * (out[i - n] + out[i - n - 1]);
      const b = 0.5 * (out[i - n - 1] + out[i - n - 2]);
      const s = ((1 - frac) * a + frac * b) * decay;
      prev = prev * damp + s * (1 - damp);
      out[i] = prev;
    }

    // the pick hitting the string: a couple ms of click on top
    const clickLen = Math.floor(sr * 0.004);
    for (let i = 0; i < clickLen; i++) out[i] += (Math.random() * 2 - 1) * 0.35 * (1 - i / clickLen);

    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
    if (peak > 0) for (let i = 0; i < len; i++) out[i] /= peak;
    this.plucks.set(key, buf);
    return buf;
  }

  /** warm the cache so the first hit doesn't stutter */
  prepare(midis: number[]) {
    [...new Set(midis)].forEach((m) => {
      this.pluck(m, 0);
      this.pluck(m, 1);
    });
  }

  private choke(key: string, at: number) {
    const v = this.ringing.get(key);
    if (!v) return;
    v.gain.gain.cancelScheduledValues(at);
    v.gain.gain.setTargetAtTime(0, at, 0.006);
    try {
      v.src.stop(at + 0.06);
    } catch {
      /* already stopped */
    }
    this.ringing.delete(key);
  }

  private voice(n: PlayNote, at: number, level: number, side: Side) {
    const ctx = this.ctx;
    const key = `${side}:${n.string}`;
    // two players never hit at the exact same instant or the exact same pitch
    const t = at + Math.random() * 0.009;
    this.choke(key, t);
    if (level <= 0.001) return;
    const src = ctx.createBufferSource();
    src.buffer = this.pluck(n.midi, side);
    src.playbackRate.value = 1 + (side ? 1 : -1) * 0.0012 + (Math.random() - 0.5) * 0.0008;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    // palm mutes kill the top end but keep the thump. open notes stay bright.
    tone.frequency.value = n.muted ? 900 : 7500;
    tone.Q.value = n.muted ? 0.9 : 0.5;
    const gain = ctx.createGain();
    const peak = (n.muted ? 1 : 0.9) * level * (0.9 + Math.random() * 0.1);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.002);
    gain.gain.setTargetAtTime(n.muted ? peak * 0.25 : peak * 0.7, t + 0.004, n.muted ? 0.025 : 0.25);
    gain.gain.setTargetAtTime(0, t + (n.muted ? 0.06 : 0.6), n.muted ? 0.04 : 0.5);
    src.connect(tone).connect(gain).connect(this.amps[side]);
    src.start(t);
    src.stop(t + (n.muted ? 0.35 : 2.3));
    this.ringing.set(key, { gain, src });
    src.onended = () => {
      if (this.ringing.get(key)?.src === src) this.ringing.delete(key);
    };
  }

  note(n: PlayNote, at: number, level: number) {
    this.voice(n, at, level, 0);
    this.voice(n, at, level, 1);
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
    gain.gain.linearRampToValueAtTime(0.2 * level, at + 0.03);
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
    gain.gain.setValueAtTime(strong ? 0.3 : 0.18, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    osc.connect(gain).connect(this.clean);
    osc.start(at);
    osc.stop(at + 0.06);
  }

  /** cut everything right now */
  silence() {
    const at = this.ctx.currentTime;
    [...this.ringing.keys()].forEach((k) => this.choke(k, at));
    this.humTo(null, at, 0);
  }
}

let shared: RiffAudio | null = null;
export function getRiffAudio(): RiffAudio {
  shared ??= new RiffAudio();
  return shared;
}
