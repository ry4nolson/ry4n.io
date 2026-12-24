/* a double-tracked distorted rhythm guitar in the browser.
   main sound: sampled distortion guitar from two free soundfonts (FluidR3 GM, CC BY 3.0, and
   MusyngKite, CC BY-SA 3.0, both via github.com/gleitz/midi-js-soundfonts), one per side, panned
   hard left and right with a little human slop. palm mutes are the same samples choked and darkened.
   if the samples can't load, it falls back to a plucked string model through a modeled amp and cab.
   plus a hum voice for the hidden melody and a click. browser only. */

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
  private samples = new Map<string, { buf: AudioBuffer; onset: number }>();
  private loading = new Map<string, Promise<void>>();
  private sampleBus: [GainNode, GainNode];
  private ringing = new Map<string, { gain: GainNode; src: AudioBufferSourceNode }>();
  private hum: { osc: OscillatorNode; gain: GainNode } | null = null;
  private takes = new Map<string, AudioBuffer>();
  private takeLoading = new Map<string, Promise<boolean>>();
  private slices = new Set<{ gain: GainNode; src: AudioBufferSourceNode }>();

  constructor(ctx: BaseAudioContext = new AudioContext(), out: AudioNode = ctx.destination) {
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 3;
    comp.attack.value = 0.005;
    comp.release.value = 0.12;
    comp.connect(master).connect(out);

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

    // the samples are already distorted. just tame the fizz and pan them.
    const bus = (pan: number): GainNode => {
      const input = ctx.createGain();
      input.gain.value = 0.38;
      const lows = ctx.createBiquadFilter();
      lows.type = "highpass";
      lows.frequency.value = 70;
      const thump = ctx.createBiquadFilter();
      thump.type = "peaking";
      thump.frequency.value = 120;
      thump.Q.value = 1;
      thump.gain.value = 2.5;
      const fizz = ctx.createBiquadFilter();
      fizz.type = "lowpass";
      fizz.frequency.value = 6500;
      fizz.Q.value = 0.6;
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      input.connect(lows).connect(thump).connect(fizz).connect(panner).connect(comp);
      return input;
    };
    this.sampleBus = [bus(-0.8), bus(0.8)];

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

  private static FONTS = ["fluid", "musyng"] as const;
  private static RANGE = [34, 66] as const;

  private loadSample(font: string, midi: number): Promise<void> {
    const key = `${font}:${midi}`;
    let p = this.loading.get(key);
    if (p) return p;
    p = fetch(`/audio/guitar/${font}/${midi}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => this.ctx.decodeAudioData(data))
      .then((buf) => {
        // mp3s start with a little silence. find the pick so timing is tight. normalize the level.
        const d = buf.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
        let onset = 0;
        while (onset < d.length && Math.abs(d[onset]) < peak * 0.05) onset++;
        const scale = peak > 0 ? 0.8 / peak : 1;
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const ch = buf.getChannelData(c);
          for (let i = 0; i < ch.length; i++) ch[i] *= scale;
        }
        this.samples.set(key, { buf, onset: Math.max(0, onset - 32) / buf.sampleRate });
      })
      .catch(() => {
        /* missing note, the nearest one gets repitched */
      });
    this.loading.set(key, p);
    return p;
  }

  /** load what a riff needs before it starts, then grab the rest of the neck in the background */
  async prepare(midis: number[]) {
    const need = [...new Set(midis)].filter((m) => m >= RiffAudio.RANGE[0] && m <= RiffAudio.RANGE[1]);
    await Promise.all(RiffAudio.FONTS.flatMap((f) => need.map((m) => this.loadSample(f, m))));
    for (let m = RiffAudio.RANGE[0]; m <= RiffAudio.RANGE[1]; m++) RiffAudio.FONTS.forEach((f) => void this.loadSample(f, m));
  }

  private nearestSample(side: Side, midi: number) {
    const font = RiffAudio.FONTS[side];
    for (let d = 0; d <= 4; d++) {
      for (const m of d ? [midi - d, midi + d] : [midi]) {
        const hit = this.samples.get(`${font}:${m}`);
        if (hit) return { ...hit, rate: Math.pow(2, (midi - m) / 12) };
      }
    }
    return null;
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
    const sample = this.nearestSample(side, n.midi);
    if (sample) return this.sampleVoice(n, t, level, side, key, sample);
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

  private sampleVoice(n: PlayNote, t: number, level: number, side: Side, key: string, sample: { buf: AudioBuffer; onset: number; rate: number }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = sample.buf;
    src.playbackRate.value = sample.rate * (1 + (side ? 1 : -1) * 0.001);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    // palm mute: the hand on the bridge kills the top and the sustain, the thump stays
    tone.frequency.value = n.muted ? 1300 : 14000;
    tone.Q.value = n.muted ? 1.1 : 0.5;
    const gain = ctx.createGain();
    const peak = (n.muted ? 1.25 : 1) * level * (0.88 + Math.random() * 0.12);
    gain.gain.setValueAtTime(peak, t);
    if (n.muted) gain.gain.setTargetAtTime(0, t + 0.05, 0.045);
    else gain.gain.setTargetAtTime(peak * 0.6, t + 0.15, 0.6);
    src.connect(tone).connect(gain).connect(this.sampleBus[side]);
    src.start(t, sample.onset);
    src.stop(t + (n.muted ? 0.4 : 2.5));
    this.ringing.set(key, { gain, src });
    src.onended = () => {
      if (this.ringing.get(key)?.src === src) this.ringing.delete(key);
    };
  }

  /* ---------- recorded takes ---------- */

  /** fetch a real recording of a whole riff. resolves false if it isn't there. */
  loadTake(url: string): Promise<boolean> {
    let p = this.takeLoading.get(url);
    if (p) return p;
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => this.ctx.decodeAudioData(data))
      .then((buf) => {
        this.takes.set(url, buf);
        return true;
      })
      .catch(() => false);
    this.takeLoading.set(url, p);
    return p;
  }

  hasTake(url: string) {
    return this.takes.has(url);
  }

  /** play one eighth note's worth of a take. the sequencer calls this once per step, so the
      speed slider, loop, click and playhead all work the same as they do with samples. */
  slice(url: string, offset: number, dur: number, at: number, level: number) {
    const buf = this.takes.get(url);
    if (!buf || level <= 0.001) return;
    const ctx = this.ctx;
    // start a hair early so the fade-in is over before the pick lands
    const lead = Math.min(0.005, offset);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    const start = Math.max(ctx.currentTime, at - lead);
    const end = at + dur - 0.001;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.max(lead, 0.002));
    gain.gain.setValueAtTime(level, end - 0.004);
    gain.gain.linearRampToValueAtTime(0, end);
    src.connect(gain).connect(this.clean);
    src.start(start, Math.max(0, offset - lead));
    src.stop(end + 0.01);
    const v = { gain, src };
    this.slices.add(v);
    src.onended = () => this.slices.delete(v);
  }

  /** stop whatever is still ringing at a given time. used when the reader flips modes mid-riff. */
  chokeAll(at: number) {
    [...this.ringing.keys()].forEach((k) => this.choke(k, at));
    this.slices.forEach((v) => {
      v.gain.gain.cancelScheduledValues(at);
      v.gain.gain.setTargetAtTime(0, at, 0.006);
      try {
        v.src.stop(at + 0.06);
      } catch {
        /* already stopped */
      }
    });
    this.slices.clear();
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
    this.chokeAll(at);
    this.humTo(null, at, 0);
  }
}

let shared: RiffAudio | null = null;
export function getRiffAudio(): RiffAudio {
  shared ??= new RiffAudio();
  return shared;
}
