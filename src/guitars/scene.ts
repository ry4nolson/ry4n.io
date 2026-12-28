/* the wall. holds every guitar, works out where each one should be, and moves them there.
   only draws when something is moving, and backs off if the phone can't keep up. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { left, lightMetal } from "./build";
import { Builder } from "./builder";
import { touch, type Hanging } from "./bump";
import { Gig, Glow } from "./gig";
import type { Dent } from "./dents";
import type { BuiltGuitar } from "./pack";
import { makeVeil, NeckLights } from "./neck";
import { makeHook, ORANGE, Room } from "./room";
import { SPECS } from "./specs";
import { noteAt, type Tab } from "./tab";

/** half is shadows and glow every other frame.
    what to give up when it's too slow, in order. the first one is everything */
const STEPS = [
  { ratio: 2, half: false, mirror: true, glow: true },
  { ratio: 1.5, half: false, mirror: true, glow: true },
  { ratio: 1.5, half: true, mirror: false, glow: true },
  { ratio: 1.25, half: true, mirror: false, glow: true },
  { ratio: 1.25, half: true, mirror: false, glow: false },
  { ratio: 1, half: true, mirror: false, glow: false },
];
/** a guitar on the wall can swing this far, roughly. radians */
const SWING = 0.7;
const MEMORY = "wall-steps";

const DIST = 62;
/** how close two fingers can get you */
const MAX_ZOOM = 7;
/** inches of wall you can see, top to bottom */
const VIEW_H = 42.5;
const FOV = (2 * Math.atan(VIEW_H / 2 / DIST) * 180) / Math.PI;
const CHARCOAL = "#4b423b";
const NIGHT = new THREE.Color("#3a322c");
/** how long it keeps swaying after you leave it alone, in seconds */
const BORED = 14;

/** where the camera goes during a show. a new one every couple of bars. turn is radians, near is inches, low is how far it drops */
const SHOTS = [
  { turn: 0, near: 0, low: 0 },
  { turn: -0.55, near: 5, low: 7 },
  { turn: 0.5, near: 9, low: 3 },
  { turn: -0.2, near: -9, low: -5 },
  { turn: 0.62, near: 3, low: 8 },
  { turn: -0.45, near: 12, low: 0 },
  { turn: 0.15, near: -6, low: 6 },
];

/** looking down the neck. how far the guitar is from you, and how far back it's leaning (radians) */
const NECK = { away: 40, lean: -1.0, turn: 0.07 };
/** how much of the song the camera's thinking about, in seconds */
const FOLLOW = 2.1;

class Spring {
  v = 0;
  target: number;
  constructor(public x: number, private k = 120, private c = 20) {
    this.target = x;
  }
  step(dt: number) {
    this.v += (this.k * (this.target - this.x) - this.c * this.v) * dt;
    this.x += this.v * dt;
    if (Math.abs(this.target - this.x) < 1e-4 && Math.abs(this.v) < 1e-3) {
      this.x = this.target;
      this.v = 0;
      return false;
    }
    return true;
  }
  jump(x = this.target) {
    this.x = this.target = x;
    this.v = 0;
  }
}

interface Hung {
  slug: string;
  built: BuiltGuitar;
  root: THREE.Group;
  /** spins */
  pivot: THREE.Group;
  /** slides, so whatever you're looking at sits on the pivot */
  slide: THREE.Group;
  x: Spring; y: Spring; z: Spring; scale: Spring;
  yaw: Spring; pitch: Spring;
  fx: Spring; fy: Spring; fz: Spring;
  apart: Spring;
  /** 1 is following the curve of the wall, 0 is out in front of you */
  bend: Spring;
  hook: THREE.Mesh | null;
  /** hanging off its hook, like a pendulum. twist is it turning on the hook while it does */
  swing: Spring;
  twist: Spring;
  /** how easily this one gets going. no two swing the same */
  loose: number;
  /** all of the above, so nobody has to list them every frame */
  all: Spring[];
  /** 1 is mint, 0 is coming off the wall */
  health: number;
  /** seconds since it got knocked off, or null */
  fall: number | null;
  /** chips that haven't been painted on yet */
  chips: Dent[];
  /** a paint job waiting for it to hold still. null is the everyday one */
  coat: Parameters<BuiltGuitar["wear"]>[0] | undefined;
  landed: boolean;
  /** which way it tumbles when it leaves the wall */
  tumble: number;
  slot: { x: number; y: number; w: number; h: number } | null;
}

export interface StageInsets { top: number; right: number; bottom: number; left: number }

/** what the fps meter reads */
export interface Pulse { fps: number; worst: number; js: number; ratio: number; mirror: boolean; glow: boolean; calls: number; triangles: number; gpu: string }

export interface WallEvents {
  onHover?: (slug: string | null) => void;
  onPick?: (slug: string) => void;
  /** string index counts from the low one */
  onPluck?: (slug: string, string: number, fret: number, velocity: number) => void;
  /** two of them knocked together. power is 0 to 1 */
  onClash?: (a: string, b: string, power: number) => void;
  /** one came off the wall */
  onCrash?: (slug: string) => void;
  onHurt?: (slug: string, hurt: boolean) => void;
  onReady?: () => void;
}

export class GuitarWall {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 4, 260);
  private world = new THREE.Group();
  private room: Room;
  private rim: THREE.DirectionalLight;
  private flash: THREE.PointLight;
  private light: THREE.DirectionalLight;
  private hung = new Map<string, Hung>();
  private builder: Builder;
  private ready = false;
  /** never mind the entrance */
  private rush = false;
  /** how much each pair overlaps just hanging there, and when they last hit */
  private pairs = new Map<string, { slack: number; hit: number }>();
  private seed = 1;
  /** it's a phone */
  private small: boolean;
  private w = 1;
  private h = 1;
  private ppi: number;
  private raf = 0;
  private inFrame = false;
  private again = false;
  private last = 0;
  private clock = 0;
  private dead = false;
  private pan = new Spring(0, 120, 17);
  /** tight, so the wall stays under your finger */
  private grip = new Spring(0, 1100, 62);
  /** you let go and it's still rolling */
  private coast = false;
  private panMax = 0;
  private wallZ = new Spring(-1.3);
  private floor = new Spring(-60, 60, 15);
  private house = new Spring(1, 40, 13);
  private ampIn = new Spring(0, 50, 13);
  /** where you're standing, -1 to 1. the mouse moves it, or tilting the phone */
  private lean = { x: new Spring(0, 40, 12), y: new Spring(0, 40, 12) };
  private held = { x: 0, y: 0 };
  private level: { x: number; y: number } | null = null;
  private radius = 60;
  /** how big they are on the wall */
  private hangs = 0.5;
  private tint = new THREE.Color(CHARCOAL);
  private paint = new THREE.Color();
  private tintTo = new THREE.Color(CHARCOAL);
  private gig: Gig;
  private glow = new Glow();
  private playing = false;
  /** 0 is a normal night, 1 is a show */
  private stage = new Spring(0, 14, 6.5);
  private shot = { turn: new Spring(0, 5, 3.6), near: new Spring(0, 5, 3.6), low: new Spring(0, 5, 3.6) };
  private beat = 0;
  private bpm = 120;
  /** slow songs keep the lasers low */
  private calm = false;
  private shots = 1;
  private lastHit = -1;
  private thump = 0;
  /** the song as tab, when you're watching it go by on the neck. on is 0 to 1, y and wide are the bit of neck in view */
  private neck = {
    tab: null as Tab | null, clock: (() => null) as () => number | null, t: 0, closer: 1,
    on: new Spring(0, 22, 9), y: new Spring(18, 12, 6.8), wide: new Spring(8, 12, 6.8),
  };
  private lights = new NeckLights();
  private veil = makeVeil();
  private fire = 0;
  private energy = 0;
  private dirty = false;
  private touched = 0;
  private onScreen = true;
  /** step is where it is in STEPS, one for the wall and one for a show. skip throws out the first few frames after a change */
  private pace = { times: [] as number[], sum: 0, skip: 30, step: [0, 0], done: [false, false] };
  private shadow = { was: 0, late: true, odd: false };
  private meter = { on: false, gaps: [] as number[], js: 0, gpu: "" };
  private hovered: string | null = null;
  private selected: string | null = null;
  private visible: string[];
  private insets: StageInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  private focusPart: string | null = null;
  private sharp: string | null = null;
  private drag: null | { mode: "spin" | "pan" | "strum"; id: number; x: number; y: number; from: { x: number; y: number }; going: boolean; hit: string | null; moved: number; prev: number[] | null; t: number; vx: number; hinged?: boolean } = null;
  /** magnifies the finished picture. x and y are the spot in the middle, in unzoomed pixels */
  private zoom = { by: new Spring(1, 170, 26), x: new Spring(0, 170, 26), y: new Spring(0, 170, 26) };
  /** where the guitar turns from, once you've zoomed in on something */
  private hinge: { at: THREE.Vector3; on: THREE.Vector3 } | null = null;
  private touches = new Map<number, { x: number; y: number }>();
  private pinch: { gap: number; x: number; y: number } | null = null;
  /** a string you touched. it waits a beat in case a second finger is on the way */
  private pending: { timer: number; fire: () => void } | null = null;
  private tapped = { t: 0, x: 0, y: 0 };
  private touchedAt = -1e4;
  private pressed = 0;
  private grabbed = false;
  /** how far up the string your finger is */
  private touching: number | null = null;
  private amps = new Array(8).fill(0) as number[];
  private readonly off = new AbortController();
  private watcher: ResizeObserver;
  private seen: IntersectionObserver;

  constructor(private canvas: HTMLCanvasElement, slugs: string[], private events: WallEvents, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // only when something that throws one moved. see shade()
    this.renderer.shadowMap.autoUpdate = false;
    this.camera.position.set(0, 0, DIST);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.3;
    lightMetal(this.scene.environment);
    pmrem.dispose();

    this.light = new THREE.DirectionalLight("#fff6ec", 2.5);
    this.light.position.set(-26, 38, 62);
    this.light.castShadow = true;
    this.light.shadow.radius = 5;
    this.light.shadow.bias = -0.0006;
    this.light.shadow.normalBias = 0.05;
    this.scene.add(this.light, this.light.target);

    // orange from behind, so the black ones don't disappear
    this.rim = new THREE.DirectionalLight(ORANGE, 1.6);
    this.rim.position.set(40, 14, -18);
    this.flash = new THREE.PointLight("#ff8a3c", 0, 60, 1.4);
    this.scene.add(this.rim, this.flash, this.world);

    const small = (this.small = Math.min(window.innerWidth, window.innerHeight) < 700);
    this.room = new Room(small);
    this.gig = new Gig(this.room.amp.group, small);
    this.world.add(this.room.group, this.gig.group);
    this.scene.add(this.gig.crowd, this.veil);
    this.veil.position.z = -10;
    this.veil.scale.set(260, 160, 1);
    this.renderer.autoClear = false;
    // one frame is a few passes. count them together
    this.renderer.info.autoReset = false;
    this.light.shadow.mapSize.setScalar(small ? 1024 : 2048);
    try {
      const seen: unknown = JSON.parse(sessionStorage.getItem(MEMORY) ?? "null");
      if (Array.isArray(seen) && seen.length === 2 && seen.every((n) => STEPS[n])) this.pace.step = seen as number[];
    } catch { /* nothing saved, start at the top */ }
    this.ppi = small ? 24 : 34;
    this.visible = slugs.filter((s) => SPECS[s]);

    const { signal } = this.off;
    canvas.addEventListener("pointerdown", this.down, { signal });
    canvas.addEventListener("pointermove", this.move, { signal });
    canvas.addEventListener("pointerup", this.up, { signal });
    canvas.addEventListener("pointercancel", this.cancel, { signal });
    canvas.addEventListener("pointerleave", () => !this.drag && this.hover(null), { signal });
    canvas.addEventListener("wheel", this.wheel, { signal, passive: false });
    canvas.addEventListener("dblclick", this.double, { signal });
    // two fingers belong to the guitar. one still scrolls the page.
    const both = (e: TouchEvent) => this.selected && e.touches.length > 1 && e.cancelable && e.preventDefault();
    canvas.addEventListener("touchstart", both, { signal, passive: false });
    canvas.addEventListener("touchmove", both, { signal, passive: false });
    if (!this.still) {
      window.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch" || !this.onScreen) return;
        this.stand((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      }, { signal, passive: true });
      // phones that make you ask first just don't get this one
      window.addEventListener("deviceorientation", this.tilt, { signal });
    }
    document.addEventListener("visibilitychange", () => !document.hidden && this.wake(), { signal });
    this.seen = new IntersectionObserver(([e]) => {
      this.onScreen = e.isIntersecting;
      if (this.onScreen) this.wake();
    });
    this.seen.observe(canvas);
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(canvas);
    // the ones in the middle first, they're the ones you can see
    const cols = Math.ceil(this.visible.length / (this.visible.length > 7 ? 2 : 1));
    const out = (s: string) => Math.abs((this.visible.indexOf(s) % cols) - (cols - 1) / 2);
    const order = [...this.visible].sort((a, b) => out(a) - out(b));
    this.builder = new Builder(order, this.ppi, small ? 0.15 : 0, (slug, built) => this.arrive(slug, built), () => this.wake());
    this.resize();
  }

  /* ---------- what the page calls ---------- */

  show(o: { visible: string[]; selected: string | null; insets: StageInsets; backdrop: string | null }) {
    const changed = o.selected !== this.selected;
    this.visible = o.visible.filter((s) => SPECS[s]);
    this.insets = o.insets;
    this.tintTo.set(o.backdrop ?? CHARCOAL);
    this.poke();
    if (changed) {
      const old = this.selected && this.hung.get(this.selected);
      if (old) {
        old.apart.target = 0;
        // unwind the short way
        old.yaw.jump(Math.atan2(Math.sin(old.yaw.x), Math.cos(old.yaw.x)));
        old.pitch.target = 0;
        old.built.uAmp.value.fill(0);
      }
      this.watch(null);
      this.selected = o.selected;
      this.focusPart = null;
      this.unzoom();
      this.amps.fill(0);
      this.hover(null);
      if (o.selected) this.builder.first(o.selected);
      const now = o.selected && this.hung.get(o.selected);
      if (now) now.yaw.target = -0.32;
    }
    this.arrange();
  }

  /** fly to a named part. null backs out to the whole guitar. */
  focus(part: string | null) {
    this.focusPart = part;
    this.unzoom();
    const g = this.current();
    if (g) {
      const turns = Math.round(g.yaw.target / (Math.PI * 2)) * Math.PI * 2;
      g.yaw.target = turns + (part === "back" ? Math.PI - 0.3 : part === "joint" ? Math.PI - 0.55 : part ? -0.28 : -0.32);
      g.pitch.target = part === "joint" ? -0.2 : part ? 0.12 : 0;
    }
    this.arrange();
  }

  flip() {
    const g = this.current();
    if (!g) return;
    g.yaw.target += Math.PI;
    this.wake();
  }

  takeApart(on: boolean) {
    const g = this.current();
    if (!g) return;
    if (on !== !!g.apart.target) this.unzoom();
    g.apart.target = on ? 1 : 0;
    this.focusPart = null;
    if (on) {
      g.yaw.target = Math.round(g.yaw.target / (Math.PI * 2)) * Math.PI * 2 - 0.95;
      g.pitch.target = 0.18;
    }
    this.arrange();
  }

  /** lights down, amp on */
  setDirty(on: boolean) {
    this.dirty = on;
    this.arrange();
    this.poke();
  }

  /** lights out, everything comes down from the ceiling */
  setShow(on: boolean, bpm = 120, calm = false) {
    if (on === this.playing) return;
    this.playing = on;
    if (!on) this.watch(null);
    this.bpm = bpm;
    this.calm = calm;
    this.beat = 0;
    this.stage.target = on ? 1 : 0;
    this.shots = 1;
    // a show is more to draw, so it never starts out fancier than the wall was
    if (on) this.pace.step[1] = Math.max(...this.pace.step);
    this.look(on && !this.still ? 1 : 0);
    this.applyLooks();
    if (on) {
      const g = this.current();
      this.focusPart = null;
      this.unzoom();
      if (g) {
        g.apart.target = 0;
        g.yaw.target = Math.round(g.yaw.target / (Math.PI * 2)) * Math.PI * 2 - 0.2;
        g.pitch.target = 0;
      }
    }
    this.arrange();
    this.poke();
  }

  /** down the neck, with the notes lit up. null goes back to the show. clock is where the song is, in seconds */
  watch(tab: Tab | null, clock: () => number | null = () => null) {
    const { neck } = this;
    const was = !!neck.tab;
    if (!tab && !was) return;
    const g = this.current();
    if (tab && !g?.built.strings.length) return;
    neck.on.target = tab ? 1 : 0;
    if (tab && g) {
      Object.assign(neck, { tab, clock, t: clock() ?? 0, closer: 1 });
      this.unzoom();
      this.aim(true);
      g.slide.add(this.lights.group);
    } else {
      neck.tab = null;
      this.lights.group.visible = false;
      if (g) {
        g.yaw.target = -0.2;
        g.pitch.target = 0;
      }
    }
    if (this.still) neck.on.jump();
    this.arrange();
    this.poke();
  }

  /** where the song is. the strip on the page goes by this too, so they can't drift apart */
  get songTime() {
    return this.neck.t;
  }

  /** point it at the notes you're about to play */
  private aim(now = false) {
    const { neck } = this;
    const g = this.current();
    if (!neck.tab || !g) return;
    const { strings } = g.built;
    const { notes } = neck.tab;
    const nut = strings[0].nut.y;
    let low = Infinity;
    let high = -Infinity;
    const p = new THREE.Vector3();
    for (let i = this.still ? 0 : Math.max(0, noteAt(neck.tab, neck.t)); i < notes.length && (this.still || notes[i].at < neck.t + FOLLOW); i++) {
      for (const h of notes[i].hits) {
        const { y } = this.lights.spot(strings, h, p);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    if (low < Infinity) {
      // a bit low. the near end runs out of screen before the far end does
      neck.y.target = Math.min(nut - 1.5, (low + high) / 2 - 0.4 - (high - low) * 0.1);
      neck.wide.target = high - low + 1.5;
    }
    if (now || this.still) [neck.y, neck.wide].forEach((s) => s.jump());
    const px = (this.w - this.insets.left - this.insets.right) / this.h;
    // on a phone the card's in the corner, so scoot over
    g.x.target = px < 0.9 ? 1.5 : 0;
    g.y.target = -1.5;
    g.z.target = DIST - NECK.away;
    g.scale.target = THREE.MathUtils.clamp(26 / neck.wide.x, 2.5, Math.min(4, 2.6 + px * 1.6)) * neck.closer;
    g.fx.target = 0;
    g.fy.target = neck.y.x;
    g.fz.target = 0.4;
    // spin it if you want. it comes back when you let go
    if (!this.drag) {
      g.yaw.target = NECK.turn;
      g.pitch.target = NECK.lean;
    }
    if (this.still) g.all.forEach((s) => s.jump());
  }

  private look(i: number) {
    const s = SHOTS[i % SHOTS.length];
    // there's less room to swing around on a phone
    const tight = Math.min(1, this.w / this.h);
    this.shot.turn.target = s.turn * (0.7 + 0.3 * tight);
    this.shot.near.target = s.near * tight;
    this.shot.low.target = s.low;
  }

  /** the camera goes somewhere else */
  cut() {
    if (!this.still && this.playing) this.look(++this.shots);
  }

  /** the drummer */
  hit(kind: "kick" | "snare" | "crash", beat: number) {
    if (this.still || !this.playing) return;
    this.beat = beat;
    // fast songs would strobe. never more than a couple of flashes a second
    const soon = this.clock - this.lastHit < 0.36;
    if (!soon) this.lastHit = this.clock;
    if (!soon) this.thump = Math.max(this.thump, (kind === "kick" ? 0.6 : kind === "snare" ? 0.8 : 1) * (this.calm ? 0.5 : 1));
    const g = this.current();
    if (g && !soon) g.swing.v += kind === "snare" ? 0.5 : kind === "kick" ? -0.22 : 0;
    if (kind === "crash") {
      this.fire = 1;
      const spot = this.gigSize();
      for (const s of [-1.5, -0.5, 0.5, 1.5]) this.room.sparks.burst(new THREE.Vector3(spot.middle + s * spot.wide * 0.29, this.floor.x + 3, -5), 22, 1.9);
      this.room.ripple(spot.middle, 0, 1);
    }
    this.poke();
  }

  private gigSize() {
    const viewW = (VIEW_H * this.w) / this.h;
    const { left: l, right: r } = this.insets;
    return { middle: (((l - r) / 2) * VIEW_H) / this.h, wide: viewW * (1 - (l + r) / this.w) };
  }

  /** keeps it drawing nonstop, so there's always something to measure */
  measure(on: boolean) {
    this.meter.on = on;
    this.meter.gaps = [];
    if (on && !this.meter.gpu) {
      const gl = this.renderer.getContext();
      const names = gl.getExtension("WEBGL_debug_renderer_info");
      this.meter.gpu = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    }
    this.wake();
  }

  /** the last second or so. null if it isn't drawing */
  pulse(): Pulse | null {
    const { gaps, js, gpu } = this.meter;
    if (!this.raf || !gaps.length) return null;
    const { calls, triangles } = this.renderer.info.render;
    return {
      fps: (gaps.length * 1000) / gaps.reduce((a, b) => a + b, 0), worst: Math.max(...gaps), js,
      ratio: this.renderer.getPixelRatio(), mirror: this.looks.mirror, glow: this.looks.glow, calls, triangles, gpu,
    };
  }

  /** for the + and - buttons */
  zoomBy(factor: number) {
    const { insets } = this;
    this.zoomAt(factor, (insets.left + this.w - insets.right) / 2, (insets.top + this.h - insets.bottom) / 2);
  }

  /** shake a string. the sound happens somewhere else. */
  ring(string: number, velocity = 1) {
    this.amps[string] = 0.09 * velocity;
    const loud = this.dirty || this.playing;
    this.energy = Math.min(1, this.energy + (this.playing ? 0.08 : loud ? 0.55 : 0.3) * velocity);
    const g = this.current();
    const line = g?.built.strings[string];
    if (g && line && !this.still && !this.neck.tab) {
      const p = line.saddle.clone().lerp(line.nut, this.touching ?? 0.08 + Math.random() * 0.12).applyMatrix4(g.built.model.matrixWorld);
      if (!this.playing) this.room.ripple(p.x, p.y, (loud ? 0.9 : 0.4) * velocity);
      this.room.sparks.burst(this.world.worldToLocal(p), Math.round((this.playing ? 5 : loud ? 26 : 9) * velocity), loud ? 1.15 : 0.7);
    }
    this.poke();
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.dropPending();
    this.off.abort();
    this.watcher.disconnect();
    this.seen.disconnect();
    this.builder.dispose();
    window.clearTimeout(this.pressed);
    this.lights.dispose();
    this.veil.geometry.dispose();
    this.veil.material.dispose();
    this.gig.dispose();
    this.glow.dispose();
    this.room.dispose();
    this.hung.forEach((g) => g.built.dispose());
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  /* ---------- layout ---------- */

  private current() {
    return this.selected ? this.hung.get(this.selected) : undefined;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    this.unzoom(true);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.looks.ratio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const s = this.light.shadow.camera;
    const half = (VIEW_H * w) / h / 2 + 6;
    s.left = -Math.min(half, 70);
    s.right = Math.min(half, 70);
    s.top = VIEW_H / 2 + 8;
    s.bottom = -VIEW_H / 2 - 8;
    s.near = 20;
    s.far = 160;
    s.updateProjectionMatrix();
    this.shadow.late = true;
    this.arrange();
    // changing the size wipes the picture, so don't wait for the next frame
    if (this.hung.size) this.draw(0);
  }

  private arrange() {
    const viewW = (VIEW_H * this.w) / this.h;
    this.radius = Math.max(viewW, 30);
    const px = VIEW_H / this.h;
    const { insets, visible } = this;
    const freeH = this.h - insets.top - insets.bottom;
    const rows = visible.length > 7 ? 2 : 1;
    const cols = Math.ceil(visible.length / rows);
    const rowH = (freeH * px) / rows;
    const scale = Math.min((rowH * 0.86) / 44, 0.62);
    this.hangs = scale;
    this.pairs.clear();
    const pitch = Math.max(Math.min((viewW * 0.84) / Math.max(cols, 1), 19 * scale), 16.2 * scale);
    const midY = ((insets.bottom - insets.top) / 2) * px;
    const total = pitch * cols;
    this.panMax = this.selected ? this.panMax : Math.max(0, (total - viewW * 0.88) / 2 + 1);
    if (!this.drag) this.pan.target = THREE.MathUtils.clamp(this.pan.target, -this.panMax, this.panMax);
    this.wallZ.target = this.playing ? -28 : this.selected ? -20 : -1.3;
    this.floor.target = -60;
    this.ampIn.target = 0;
    this.house.target = 1;

    for (const g of this.hung.values()) {
      const { built } = g;
      const mid = (built.top + built.bottom) / 2;
      const i = visible.indexOf(g.slug);
      if (i >= 0) {
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? visible.length - cols * (rows - 1) : cols;
        g.slot = {
          x: ((i % cols) - (inRow - 1) / 2) * pitch,
          y: midY + ((rows - 1) / 2 - row) * rowH,
          w: pitch, h: rowH,
        };
      } else g.slot = null;

      if (g.slug === this.selected) {
        const freeW = this.w - insets.left - insets.right;
        const fit = Math.min((freeH * px * 0.88) / (built.top - built.bottom), (freeW * px * 0.92) / (built.halfWidth * 2));
        g.bend.target = 0;
        const a = this.focusPart ? built.anchors[this.focusPart] : null;
        g.x.target = ((insets.left - insets.right) / 2) * px;
        g.y.target = midY;
        g.z.target = 4;
        // on a small screen the whole thing already fills it, so zoom relative to the free space instead
        const close = (Math.min(freeW, freeH) * px) / (this.focusPart === "body" || this.focusPart === "back" ? 17 : 8.5);
        g.scale.target = a ? Math.max(close, fit * 1.3) : g.apart.target ? fit * 0.74 : fit;
        const spec = SPECS[g.slug];
        const plugged = !!spec.tuning && (!spec.voice || spec.voice === "electric" || spec.voice === "bass");
        if (this.dirty && plugged && spec.voice !== "bass") this.house.target = 0.2;
        if (this.playing) this.house.target = 0.12;
        if (!a) {
          this.floor.target = midY - ((built.top - built.bottom) / 2) * fit - 1.1;
          this.ampIn.target = plugged && !g.apart.target && !this.neck.tab ? 1 : 0;
        }
        g.fx.target = a?.x ?? 0;
        g.fy.target = a?.y ?? mid;
        g.fz.target = a?.z ?? 0;
        if (this.hinge) {
          // you've got it where you want it. leave it there.
          const { at, on } = this.hinge;
          [g.x, g.y, g.z].forEach((s, k) => (s.target = at.getComponent(k)));
          [g.fx, g.fy, g.fz].forEach((s, k) => (s.target = on.getComponent(k)));
        }
        this.sharpen(g.slug);
        this.aim();
      } else if (g.fall !== null) {
        // already on its way down
        if (this.selected) this.rehang(g);
      } else {
        g.fx.target = 0;
        g.fy.target = mid;
        g.fz.target = 0;
        g.pitch.target = 0;
        g.apart.target = 0;
        g.bend.target = 1;
        const hot = !this.selected && this.hovered === g.slug;
        g.yaw.target = hot ? -0.38 : 0;
        if (this.selected || !g.slot) {
          // everything else falls off the wall
          g.y.target = -VIEW_H * 1.25;
          g.z.target = 14;
          g.yaw.target = g.tumble * 2.2;
          g.pitch.target = g.tumble * 1.3;
        } else {
          g.x.target = g.slot.x;
          g.y.target = g.slot.y;
          g.z.target = hot ? 5 : 0;
          g.scale.target = scale * (hot ? 1.06 : 1);
        }
      }
    }
    if (!this.selected) this.sharpen(null);
    if (this.still) this.settle();
    this.wake();
  }

  /** the one you're holding gets a better paint job */
  private sharpen(slug: string | null) {
    if (this.sharp === slug) return;
    this.shadow.late = true;
    const old = this.sharp && this.hung.get(this.sharp);
    if (old) {
      old.coat = null;
      old.built.detail(false);
    }
    this.sharp = slug;
    const now = slug && this.hung.get(slug);
    if (!now) return;
    this.builder.paint(now.slug, this.small ? 64 : 90, (art) => {
      if (this.sharp !== now.slug || this.dead) return;
      now.coat = art;
      this.wake();
    });
    now.built.detail(true);
  }

  private settle() {
    for (const g of this.hung.values()) g.all.forEach((s) => s.jump());
    this.pan.jump();
    [this.wallZ, this.floor, this.house, this.ampIn, this.stage].forEach((s) => s.jump());
    this.tint.copy(this.tintTo);
    Object.values(this.zoom).forEach((s) => s.jump());
  }

  /** fresh off the bench. the gpu gets a look at it first, so it doesn't freeze halfway across the room */
  private arrive(slug: string, built: BuiltGuitar) {
    if (this.dead) return built.dispose();
    if (this.still || this.rush) {
      this.hang(slug, built);
      if (!this.builder.waiting && !this.ready) this.finish();
      return;
    }
    const go = () => {
      if (this.dead) return built.dispose();
      if (!this.hung.has(slug)) this.hang(slug, built);
      if (!this.builder.waiting && !this.ready) this.finish();
    };
    const show = built.far ?? built.model;
    this.renderer.compileAsync(show, this.camera, this.scene).then(go, go);
    show.traverse((o) => [(o as THREE.Mesh).material].flat().forEach((m) => {
      const map = (m as THREE.MeshStandardMaterial | undefined)?.map;
      if (map) this.renderer.initTexture(map);
    }));
  }

  /** everybody's here. get the show's effects ready now, so the first one doesn't hitch */
  private finish() {
    this.ready = true;
    this.events.onReady?.();
    void this.renderer.compileAsync(this.scene, this.camera);
    this.gig.warm(this.renderer);
  }

  private hang(slug: string, built: BuiltGuitar) {
    const root = new THREE.Group();
    const pivot = new THREE.Group();
    const slide = new THREE.Group();
    slide.add(built.model);
    if (built.far) slide.add(built.far);
    pivot.add(slide);
    root.add(pivot);
    this.world.add(root);
    const hook = SPECS[slug].neck ? makeHook() : null;
    if (hook) this.world.add(hook);
    const mid = (built.top + built.bottom) / 2;
    // the long ones swing slower
    const spin = ((this.hung.size * 0.618) % 1) - 0.5;
    const g: Hung = {
      slug, built, root, pivot, slide,
      x: new Spring(0), y: new Spring(0, 70, 14), z: new Spring(0, 34, 10), scale: new Spring(0.4),
      yaw: new Spring(0, 70, 13), pitch: new Spring(0, 70, 13),
      fx: new Spring(0), fy: new Spring(mid), fz: new Spring(0),
      apart: new Spring(0, 60, 13), bend: new Spring(1, 60, 14),
      hook, swing: new Spring(0, (34 + spin * 14) * (40 / Math.max(26, built.top - built.bottom)), 1.15 + spin * 0.4), twist: new Spring(0, 24 + spin * 9, 1.5),
      loose: 1 + spin * 0.5, all: [], coat: undefined, health: 1, fall: null, chips: [], landed: false, tumble: (this.hung.size % 2 ? 1 : -1) * (0.7 + ((this.hung.size * 7) % 5) / 8), slot: null,
    };
    g.all = [g.x, g.y, g.z, g.scale, g.yaw, g.pitch, g.fx, g.fy, g.fz, g.apart, g.bend, g.swing, g.twist];
    this.hung.set(slug, g);
    this.arrange();
    this.enter(g);
    if (slug === this.selected) g.yaw.target = -0.32;
    if (this.still) this.settle();
  }

  /** comes in from over your shoulder, spinning */
  private enter(g: Hung) {
    g.x.jump(g.x.target);
    g.scale.jump(g.scale.target);
    Object.assign(g.y, { x: g.y.target * 0.4 - 6, v: 0 });
    Object.assign(g.z, { x: 44, v: 0 });
    Object.assign(g.yaw, { x: 5 * g.tumble, v: 0 });
    g.pitch.jump(0);
    g.swing.jump(0);
    g.twist.jump(0);
    g.landed = false;
  }

  /* ---------- hitting each other ---------- */

  private hangingAt(g: Hung, roll: number): Hanging {
    const scale = g.scale.x;
    return { outline: g.built.outline, hang: g.built.hang, x: g.x.x, y: g.y.x + (g.built.hang - g.fy.x) * scale, scale, roll };
  }

  /** next door neighbors only. shoves them apart and trades their speed */
  private bump() {
    const { visible } = this;
    const cols = Math.ceil(visible.length / (visible.length > 7 ? 2 : 1));
    // up isn't solid. leaning out, flying in or falling, you miss the neighbors
    const solid = (g?: Hung) => g && g.slot && g.fall === null && g.landed && Math.abs(g.z.x) < 2 && g.bend.x > 0.9;
    for (let i = 0; i + 1 < visible.length; i++) {
      if ((i + 1) % cols === 0) continue;
      const a = this.hung.get(visible[i]);
      const b = this.hung.get(visible[i + 1]);
      if (!a || !b || !solid(a) || !solid(b)) continue;
      const [ra, rb] = [a, b].map((g) => SWING * Math.tanh(g.swing.x / SWING));
      if (Math.abs(ra) + Math.abs(rb) < 0.006) continue;
      const key = a.slug + b.slug;
      let pair = this.pairs.get(key);
      if (!pair) this.pairs.set(key, (pair = { slack: touch(this.hangingAt(a, 0), this.hangingAt(b, 0))?.deep ?? 0, hit: -1 }));
      const at = [this.hangingAt(a, ra), this.hangingAt(b, rb)];
      const t = touch(at[0], at[1]);
      const deep = t ? t.deep - pair.slack : 0;
      if (!t || deep <= 0.01) continue;
      // the further down from the hook, the easier it is to push
      const arm = [at[0].y - t.y, at[1].y - t.y].map((v) => Math.max(2, v));
      const long = [a, b].map((g) => (g.built.hang - g.built.bottom) * g.scale.x);
      const give = arm.map((v, k) => (v / long[k]) ** 2);
      // the roll on screen bends off near the end of the swing, so go back and forth between that and the spring
      const bend = [ra, rb].map((v) => Math.max(0.2, 1 - (v / SWING) ** 2));
      const closing = a.swing.v * bend[0] * arm[0] - b.swing.v * bend[1] * arm[1];
      const total = give[0] + give[1];
      a.swing.x -= (deep * give[0]) / total / arm[0] / bend[0];
      b.swing.x += (deep * give[1]) / total / arm[1] / bend[1];
      if (closing <= 0) continue;
      const push = (1.55 * closing) / total;
      a.swing.v -= (push * give[0]) / arm[0] / bend[0];
      b.swing.v += (push * give[1]) / arm[1] / bend[1];
      a.twist.v += closing * 0.03;
      b.twist.v += closing * 0.03;
      if (closing < 4 || this.clock - pair.hit < 0.12) continue;
      pair.hit = this.clock;
      this.hurt(a, b, t, closing);
    }
  }

  private hurt(a: Hung, b: Hung, t: NonNullable<ReturnType<typeof touch>>, speed: number) {
    // they bump a little settling in. nobody did that
    if (!this.grabbed) return;
    const power = THREE.MathUtils.clamp(speed / 55, 0, 1);
    this.events.onClash?.(a.slug, b.slug, power);
    // a tap's just a tap
    if (speed < 13) return;
    const spot = new THREE.Object3D();
    this.onCurve(t.x + this.pan.x, t.y, 1, 1, spot);
    this.room.sparks.burst(spot.position, Math.round(3 + power * 16), 0.35 + power * 0.5);
    for (const [g, at, side] of [[a, t.a, 1], [b, t.b, -1]] as const) {
      const hard = THREE.MathUtils.clamp(power * (0.6 + Math.random() * 0.6), 0.05, 1);
      const { face } = g.built;
      const room = face && at.y > face.box.y && at.y < face.box.y + face.box.h;
      if (room) g.chips.push({ x: at.x - side * 0.15, y: at.y, hard, inward: side > 0 ? Math.PI : 0, seed: this.seed++ });
      if (g.health === 1) this.events.onHurt?.(g.slug, true);
      g.health -= 0.03 + hard * 0.13;
      if (g.health <= 0) this.knockOff(g);
    }
  }

  private knockOff(g: Hung) {
    g.fall = 0;
    g.y.v = 14;
    g.z.v = 46;
    this.events.onCrash?.(g.slug);
    if (this.hovered === g.slug) this.hover(null);
  }

  /** good as new */
  private rehang(g: Hung) {
    g.fall = null;
    g.health = 1;
    g.chips = [];
    g.built.mend();
    this.events.onHurt?.(g.slug, false);
  }

  /** the luthier's in */
  mend(slug: string) {
    const g = this.hung.get(slug);
    if (!g) return;
    this.rehang(g);
    const p = new THREE.Vector3(g.x.x, g.y.x, g.z.x + 4);
    if (!this.still) this.room.sparks.burst(p, 40, 1);
    this.poke();
  }

  /** gravity, for the ones that came off */
  private drop(d: number) {
    for (const g of this.hung.values()) {
      if (g.fall === null) continue;
      const before = g.fall;
      g.fall += d;
      if (g.fall < 2.6) {
        g.y.target = g.y.x;
        g.y.v -= 330 * d;
        g.y.x = Math.max(g.y.x, -VIEW_H * 1.5);
        g.z.target = 12;
        g.pitch.target = g.tumble * 1.6;
        g.yaw.target = g.tumble * 1.4;
        // about when it'd hit the floor
        if (before < 0.55 && g.fall >= 0.55) {
          this.room.ripple(g.x.x + this.pan.x, -VIEW_H / 2, 1);
          for (const o of this.hung.values()) if (o !== g && o.fall === null) o.swing.v += (Math.random() - 0.5) * 0.7;
        }
      } else {
        this.rehang(g);
        this.arrange();
        this.enter(g);
      }
    }
  }

  /* ---------- drawing ---------- */

  private wake() {
    // in the middle of one already. asking twice would leave two loops running, and they never go away
    if (this.inFrame) {
      this.again = true;
      return;
    }
    if (this.raf || this.dead || !this.onScreen || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** you did something, so it stays lively for a bit */
  private poke() {
    this.touched = performance.now();
    this.wake();
  }

  private stand(x: number, y: number) {
    // a hand's never perfectly still. don't wake up for that, but don't move in steps either
    if (!this.raf && !this.inFrame && Math.abs(x - this.lean.x.target) + Math.abs(y - this.lean.y.target) < 0.05) return;
    this.lean.x.target = THREE.MathUtils.clamp(x, -1, 1);
    this.lean.y.target = THREE.MathUtils.clamp(y, -1, 1);
    this.wake();
  }

  private tilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null || !this.onScreen) return;
    // however you're holding it is level. it catches up slowly if you shift around.
    this.level ??= { x: e.gamma, y: e.beta };
    const side = e.gamma - this.level.x;
    const front = e.beta - this.level.y;
    if (Math.abs(side) > 60 || Math.abs(front) > 60) this.level = null;
    else {
      this.level.x += side * 0.006;
      this.level.y += front * 0.006;
      this.held.x += (side / 18 - this.held.x) * 0.12;
      this.held.y += (front / 18 - this.held.y) * 0.12;
      this.stand(this.held.x, this.held.y);
    }
  };

  private get looks() {
    return STEPS[this.pace.step[+this.playing]];
  }

  private applyLooks() {
    Object.assign(this.pace, { times: [], sum: 0, skip: 6 });
    const ratio = Math.min(window.devicePixelRatio, this.looks.ratio);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
  }

  /** if frames are slow, go down a step. it remembers until you close the tab */
  private keepUp(ms: number) {
    const p = this.pace;
    const which = +this.playing;
    if (ms > 1000 || p.done[which]) return; // came back from somewhere else
    if (p.skip > 0) {
      p.skip--;
      return;
    }
    p.times.push(ms);
    p.sum += ms;
    // half a second or so of evidence, or a dozen frames when they're really dragging
    if (p.times.length < 45 && !(p.times.length >= 8 && p.sum > 800)) return;
    // the one in the middle. a single hiccup isn't a slow phone
    const usual = p.times.sort((a, b) => a - b)[p.times.length >> 1];
    p.times = [];
    p.sum = 0;
    if (usual < 20) return;
    if (p.step[which] < STEPS.length - 1) p.step[which]++;
    else {
      p.done[which] = true;
      // still exactly 30 with everything off means the phone is capping it (low power mode), so none of that was the problem
      if (usual > 32 && usual < 35) p.step[which] = 1;
    }
    this.applyLooks();
    try {
      sessionStorage.setItem(MEMORY, JSON.stringify(p.step));
    } catch { /* private window. it'll just work it out again */ }
  }

  /** redraw the shadows if anything that throws one moved. when it's struggling, every other frame */
  private shade(on: number) {
    const { shadow } = this;
    let now = this.wallZ.x + this.floor.x * 3 + this.world.rotation.y * 71 + this.world.position.z * 5 + this.ampIn.x * 13 + this.pan.x * 7 + on;
    let k = 1;
    for (const g of this.hung.values()) {
      if (!g.root.visible) continue;
      const m = g.slide.matrixWorld.elements;
      for (const i of [0, 1, 2, 4, 5, 6, 12, 13, 14]) now += m[i] * (1 + ((k++ * 0.618) % 1));
      now += g.apart.x;
    }
    if (Math.abs(now - shadow.was) > 1e-4) shadow.late = true;
    shadow.was = now;
    shadow.odd = !shadow.odd;
    if (!shadow.late || (this.looks.half && !this.still && shadow.odd)) return false;
    shadow.late = false;
    return true;
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead) return;
    this.inFrame = true;
    this.again = false;
    const { meter } = this;
    const began = performance.now();
    if (meter.on) {
      meter.gaps.push(now - this.last);
      while (meter.gaps.length > 1 && meter.gaps.reduce((a, b) => a + b, 0) > 1000) meter.gaps.shift();
    }
    this.builder.step();
    if (this.ready) this.keepUp(now - this.last);
    const dt = Math.min(Math.max(0, now - this.last) / 1000, 0.05);
    this.last = now;
    this.clock += dt;
    let busy = meter.on || this.builder.waiting > 0 || this.room.sparks.alive;
    if (!this.still && this.selected && now - this.touched < BORED * 1000) busy = true;
    this.energy = this.energy < 0.004 ? 0 : this.energy * Math.exp(-dt * 2);
    if (this.energy || this.playing) busy = true;
    this.beat += (dt * this.bpm) / 60;
    this.thump *= Math.exp(-dt * 7);
    this.fire = this.fire < 0.01 ? 0 : this.fire * Math.exp(-dt * 1.9);
    if (this.fire) busy = true;
    if (!this.still) for (const g of this.hung.values()) {
      if (g.landed || this.selected || g.z.x > 1.5 || !g.slot) continue;
      g.landed = true;
      g.swing.v += g.tumble * 2.4;
      this.room.ripple(g.x.x, g.y.x, 0.5);
      this.room.sparks.burst(new THREE.Vector3(g.x.x, g.y.x + (g.built.hang - (g.built.top + g.built.bottom) / 2) * g.scale.x, 1), 5, 0.7);
    }
    if (Math.abs(this.tint.r - this.tintTo.r) + Math.abs(this.tint.g - this.tintTo.g) + Math.abs(this.tint.b - this.tintTo.b) > 0.004) {
      this.tint.lerp(this.tintTo, 1 - Math.exp(-dt * 6));
      busy = true;
    } else this.tint.copy(this.tintTo);
    if (this.neck.tab) {
      const { neck } = this;
      neck.t += dt;
      // the audio clock moves in little jumps, so follow it instead of copying it
      const off = (neck.clock() ?? neck.t) - neck.t;
      neck.t += Math.abs(off) > 0.12 ? off : off * 0.12;
      this.aim();
    }
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < steps; i++) {
      const d = dt / steps;
      for (const g of this.hung.values()) for (const s of g.all) if (s.step(d)) busy = true;
      const was = this.pan.v;
      if (this.movePan(d)) busy = true;
      // drag the wall and they all swing. it's the starting and stopping that does it, plus a little wind
      if (!this.selected && !this.still) {
        const jerk = this.pan.v - was;
        for (const g of this.hung.values()) {
          g.swing.v -= (jerk * 0.05 + this.pan.v * d * 0.3) * g.loose * g.bend.x;
          g.twist.v += (jerk * 0.03 + this.pan.v * d * 0.14) * g.tumble * g.bend.x;
        }
        this.bump();
        this.drop(d);
      }
      for (const s of [this.neck.on, this.neck.y, this.neck.wide, this.stage, this.shot.turn, this.shot.near, this.shot.low]) if (s.step(d)) busy = true;
      for (const s of [this.wallZ, this.floor, this.house, this.ampIn, this.lean.x, this.lean.y]) if (s.step(d)) busy = true;
      for (const s of Object.values(this.zoom)) if (s.step(d)) busy = true;
    }
    // chips, one guitar a frame
    for (const g of this.hung.values()) {
      if (g.fall !== null) busy = true;
      if (!g.chips.length) continue;
      busy = true;
      g.chips.splice(0).forEach((c) => g.built.dent(c));
      break;
    }
    // new paint goes on once it's holding still, one a frame
    for (const g of this.hung.values()) {
      if (g.coat === undefined) continue;
      busy = true;
      if (Math.abs(g.x.v) + Math.abs(g.y.v) + Math.abs(g.z.v) + Math.abs(g.scale.v) * 20 > 3) continue;
      g.built.wear(g.coat);
      g.coat = undefined;
      break;
    }
    const cur = this.current();
    if (cur) {
      this.amps.forEach((a, i) => {
        const next = a < 0.002 ? 0 : a * Math.exp(-dt * 2.6);
        this.amps[i] = next;
        if (next) busy = true;
        cur.built.uAmp.value[i] = next;
      });
      cur.built.uTime.value = this.clock % 60;
    }
    this.draw(dt);
    meter.js += (performance.now() - began - meter.js) * 0.1;
    this.inFrame = false;
    if ((busy || this.again || this.shadow.late) && !this.raf && !this.dead) this.raf = requestAnimationFrame(this.frame);
  };

  private movePan(d: number) {
    const { pan, grip } = this;
    if (this.drag?.mode === "pan" && this.drag.going) {
      Object.assign(grip, { x: pan.x, v: pan.v, target: pan.target });
      grip.step(d);
      pan.x = grip.x;
      pan.v = grip.v;
      return true;
    }
    if (!this.coast) return pan.step(d);
    pan.v *= Math.exp(-d * 2.7);
    pan.x += pan.v * d;
    pan.target = THREE.MathUtils.clamp(pan.x, -this.panMax, this.panMax);
    // slowed down, or ran off the end. the spring takes it from here
    if (Math.abs(pan.v) < 1.5 || pan.target !== pan.x) this.coast = false;
    return true;
  }

  /** a spot on the curved wall. s is how far along it, out is how far off it */
  private onCurve(s: number, y: number, out: number, bend: number, to: THREE.Object3D) {
    const turn = s / this.radius;
    const r = this.radius - out;
    to.position.set(THREE.MathUtils.lerp(s, Math.sin(turn) * r, bend), y, THREE.MathUtils.lerp(out, this.radius - Math.cos(turn) * r, bend));
    to.rotation.y = -turn * bend;
    return Math.abs(turn);
  }

  private place(g: Hung) {
    const picked = g.slug === this.selected;
    const along = g.x.x + this.pan.x * g.bend.x;
    // it breathes a little while you're looking at it
    const calm = this.still ? 0 : THREE.MathUtils.clamp(1 - (performance.now() - this.touched) / (BORED * 1000), 0, 1);
    const sway = picked && !this.focusPart && this.zoom.by.target < 1.02 ? Math.min(1, calm * 3) : 0;
    const turn = this.onCurve(along, g.y.x + Math.sin(this.clock * 1.3) * 0.22 * sway * (1 - this.neck.on.x), g.z.x, g.bend.x, g.root);
    g.root.visible = g.y.x > -VIEW_H * 1.2 && turn < 1.1;
    if (g.hook) {
      g.hook.visible = !this.selected && !!g.slot && turn < 1.1;
      if (g.hook.visible && g.slot) {
        const { built } = g;
        this.onCurve(g.slot.x + this.pan.x, g.slot.y + (built.hang - (built.top + built.bottom) / 2) * g.scale.target, this.wallZ.x, 1, g.hook);
        g.hook.scale.setScalar(g.scale.target);
      }
    }
    if (!g.root.visible) return;
    if (g.built.far) {
      const close = picked || g.apart.x > 0.01 || g.scale.x > this.hangs * 1.5;
      g.built.model.visible = close;
      g.built.far.visible = !close;
    }
    g.root.scale.setScalar(g.scale.x);
    // gets harder to push the further out it is, instead of hitting a stop
    const down = picked ? THREE.MathUtils.clamp(this.neck.on.x, 0, 1) : 0;
    const roll = SWING * Math.tanh(g.swing.x / SWING) * (1 - down * 0.93) + down * 0.05;
    const twist = 0.5 * Math.tanh(g.twist.x / 0.5) * g.bend.x;
    const drop = g.built.hang - g.fy.x;
    g.pivot.position.set(Math.sin(roll) * drop * (1 - down), (1 - Math.cos(roll)) * drop * (1 - down), 0);
    g.pivot.rotation.set(g.pitch.x, g.yaw.x + twist + Math.sin(this.clock * 0.8) * 0.07 * sway, roll, "ZXY");
    g.slide.position.set(-g.fx.x, -g.fy.x, -g.fz.x);
    g.built.explode(Math.max(0, g.apart.x));
    g.root.updateMatrixWorld();
  }

  private draw(dt: number) {
    const { selected, insets, energy } = this;
    for (const g of this.hung.values()) this.place(g);
    const viewW = (VIEW_H * this.w) / this.h;
    const middle = (((insets.left - insets.right) / 2) * VIEW_H) / this.h;
    const dark = 1 - (this.house.x - 0.2) / 0.8;
    const lamp = 0.75 + energy * 0.5;

    // you, moving your head
    const on = THREE.MathUtils.clamp(this.stage.x, 0, 1);
    const shake = this.still ? 0 : this.playing ? this.thump * this.thump * 0.3 : this.dirty ? energy * energy * 0.45 : 0;
    const close = 1 / Math.max(1, this.zoom.by.x);
    this.camera.position.set(
      (this.lean.x.x * (selected ? 7 : 9) + Math.sin(this.clock * 91) * shake) * close,
      (-this.lean.y.x * 4 + Math.cos(this.clock * 77) * shake) * close,
      DIST
    );
    // the show turns the whole stage instead of moving you, so the guitar stays out from behind the words
    const neck = THREE.MathUtils.clamp(this.neck.on.x, 0, 1);
    const calm = on * close * (1 - neck);
    const spin = this.shot.turn.x * calm;
    this.camera.position.y = Math.max(this.camera.position.y - this.shot.low.x * calm, selected ? this.floor.x + 3 : -99);
    this.camera.lookAt(0, 0, 0);
    this.world.rotation.y = spin;
    this.world.position.set(middle * (1 - Math.cos(spin)), 0, middle * Math.sin(spin) + (this.shot.near.x + this.thump * 1.6) * calm);

    const { room } = this;
    if (selected) {
      room.pool(0, middle, 3, 21, 0.75, "#fff0dc");
      room.pool(1, middle - viewW * 0.42, this.floor.x + 2, 15, lamp * (0.25 + dark * 1.6), ORANGE);
      room.pool(2, middle + viewW * 0.42, this.floor.x + 2, 15, lamp * (0.25 + dark * 1.6), ORANGE);
      room.pool(3, middle, 18, 14, dark * lamp, "#ff9a52");
    } else {
      const drift = this.still ? 0 : this.clock * 0.35;
      const wide = Math.max(viewW * 0.2, 8);
      room.pool(0, Math.sin(drift) * viewW * 0.3, 9, wide, 2.1, "#ffe2c0");
      room.pool(1, Math.sin(drift + 2.1) * viewW * 0.4, -10, wide, 2.6, ORANGE);
      room.pool(2, Math.sin(drift + 4.2) * viewW * 0.4, 8, wide, 2.6, ORANGE);
      room.pool(3, Math.sin(drift * 0.8 + 1) * viewW * 0.35, -8, wide, 1.6, "#ffcf9e");
    }
    const house = this.house.x * (selected ? 0.62 : 0.34) * (1 - neck * 0.85);
    room.update({
      dt, time: this.clock, radius: this.radius + 1.3, wallZ: this.wallZ.x, floor: this.floor.x, house, dark, energy, show: on,
      tint: this.paint.copy(this.tint).lerp(NIGHT, dark * 0.6), pixel: this.renderer.getPixelRatio() * (this.h / 800), middle,
    });
    room.floor.material.color.multiplyScalar(1 - neck * 0.82);
    const amp = room.amp;
    amp.group.visible = this.ampIn.x > 0.02 && this.floor.x > -45;
    const size = Math.min(0.56, viewW / 90 + 0.16);
    if (amp.group.visible) {
      amp.group.scale.setScalar(size);
      const free = viewW * (1 - (insets.left + insets.right) / this.w);
      amp.group.position.set(middle - free * 0.31 - (1 - this.ampIn.x) * 60, this.floor.x, -11);
      amp.group.rotation.y = 0.32;
    }
    if (amp.group.visible || on > 0) {
      amp.pump(this.clock, energy * (this.dirty || this.playing ? 1 : 0.5), dark);
    }
    const { wide } = this.gigSize();
    const lift = this.radius + 1.3;
    this.gig.air(true);
    this.gig.update({
      on, time: this.clock, beat: this.beat, thump: this.thump, fire: this.fire, lights: !this.still, calm: this.calm, energy, floor: this.floor.x, middle, wide,
      size,
      place: (s, y, to) => {
        // same curve as the wall, a few inches in front of it
        const turn = s / lift;
        to.position.set(Math.sin(turn) * (lift - 5), y, this.wallZ.x + lift - Math.cos(turn) * (lift - 5));
        to.rotation.set(0, -turn, 0);
      },
    });
    this.gig.seat(this.camera, this.zoom.by.x > 1.15 ? 0 : on * (1 - neck));
    this.light.intensity = 2.5 * (0.45 + 0.55 * this.house.x);
    this.scene.environmentIntensity = 0.3 * (0.4 + 0.6 * this.house.x);
    this.rim.intensity = 1.6 + (dark * 3 + energy * 2) * (1 - on * 0.75);
    this.flash.intensity = selected ? energy * (this.playing ? 90 : this.dirty ? 420 : 130) + this.fire * 260 : 0;
    this.flash.position.set(middle, this.floor.x + 12, 22);

    const cur = this.current();
    if (neck > 0.01 && cur && this.neck.tab) {
      this.lights.update(this.neck.tab, cur.built.strings, this.neck.t, neck, this.still);
      // a work light that follows your hand
      this.flash.intensity = THREE.MathUtils.lerp(this.flash.intensity, 130, neck);
      this.flash.position.lerp(new THREE.Vector3(-7, 11, DIST - NECK.away + 8), neck);
    }
    this.flash.color.setRGB(1, THREE.MathUtils.lerp(0.254, 0.7, neck), THREE.MathUtils.lerp(0.045, 0.42, neck));

    this.veil.visible = neck > 0.01;
    this.veil.material.uniforms.uOn.value = neck;
    this.veil.position.x = middle;
    this.lens(neck);
    const { renderer } = this;
    renderer.info.reset();
    renderer.clear();
    if (selected && neck < 0.5 && this.looks.mirror && this.floor.x > -45) {
      // the reflection. everything drawn again upside down, and then the floor goes over it.
      this.world.scale.y = -1;
      this.world.position.y = this.floor.x * 2;
      room.floor.visible = this.gig.crowd.visible = false;
      this.gig.air(false);
      room.flip(true);
      this.light.shadow.intensity = 0;
      renderer.render(this.scene, this.camera);
      this.light.shadow.intensity = 1;
      room.flip(false);
      room.floor.visible = true;
      this.gig.air(true);
      this.gig.crowd.visible = on > 0.01;
      this.world.scale.y = 1;
      this.world.position.y = 0;
      renderer.clearDepth();
    }
    if (this.shade(on)) renderer.shadowMap.needsUpdate = true;
    renderer.render(this.scene, this.camera);
    const glow = selected ? Math.max(0, dark) * (0.3 + this.thump * 0.2 + this.fire * 0.12) : 0;
    if (this.looks.glow && glow > 0.03) this.glow.render(renderer, glow, !this.looks.half || this.still || this.shadow.odd);
  }

  /** one finished frame, right now. this is how wall.jpg and row.webp got made. */
  snapshot() {
    this.rush = true;
    this.visible.forEach((s) => this.builder.now(s));
    this.settle();
    this.draw(0);
    return this.canvas.toDataURL("image/png");
  }

  /* ---------- zoom ---------- */

  private lens(neck: number) {
    const { by, x, y } = this.zoom;
    const z = Math.max(1, by.x);
    // the words are covering one side, so the middle of the picture isn't the middle of the screen
    const aside = (neck * (this.insets.right - this.insets.left)) / 2;
    if (z < 1.001 && !aside) {
      if (this.camera.view?.enabled) this.camera.clearViewOffset();
      return;
    }
    const keep = (v: number, size: number) => THREE.MathUtils.clamp(v * z - size / 2, 0, size * (z - 1));
    this.camera.setViewOffset(this.w * z, this.h * z, (z < 1.001 ? 0 : keep(x.x, this.w)) + aside, z < 1.001 ? 0 : keep(y.x, this.h), this.w, this.h);
  }

  /** zoom, keeping whatever's under (px, py) under it. moving is how far the fingers slid. */
  private zoomAt(factor: number, px: number, py: number, now = false, moving = { x: 0, y: 0 }) {
    if (!this.selected) return;
    if (this.neck.tab) {
      this.neck.closer = THREE.MathUtils.clamp(this.neck.closer * Math.sqrt(factor), 0.6, 1.7);
      return this.wake();
    }
    const { by, x, y } = this.zoom;
    const from = by.target;
    const to = THREE.MathUtils.clamp(from * factor, 1, MAX_ZOOM);
    const slide = (s: Spring, p: number, d: number, size: number) => {
      const half = size / 2;
      const under = (p - d - half) / from + s.target;
      s.target = THREE.MathUtils.clamp(under - (p - half) / to, half / to, size - half / to);
      if (now) s.jump();
    };
    slide(x, px, moving.x, this.w);
    slide(y, py, moving.y, this.h);
    by.target = to;
    if (now) by.jump();
    if (to < 1.02) this.unzoom();
    // zoomed in, one finger turns the guitar every way there is. otherwise up and down scrolls the page.
    else this.canvas.style.touchAction = "none";
    if (this.still) this.settle();
    this.wake();
  }

  private unzoom(now = false) {
    this.zoom.by.target = 1;
    this.zoom.x.target = this.w / 2;
    this.zoom.y.target = this.h / 2;
    if (now) Object.values(this.zoom).forEach((s) => s.jump());
    this.canvas.style.touchAction = "";
    if (!this.hinge) return;
    this.hinge = null;
    const g = this.current();
    if (g) g.pitch.target = this.focusPart ? 0.12 : 0;
    this.arrange();
  }

  /** turn from whatever's in the middle of the screen, so it doesn't swing out of view */
  private setHinge(g: Hung) {
    if (g.apart.target) return;
    const { x, y } = this.zoom;
    const eye = new THREE.PerspectiveCamera(FOV, this.w / this.h, 1, 300);
    eye.position.copy(this.camera.position);
    eye.quaternion.copy(this.camera.quaternion);
    eye.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x.target / this.w) * 2 - 1, 1 - (y.target / this.h) * 2), eye);
    const m = g.built.model.matrixWorld;
    const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0).applyMatrix4(m), new THREE.Vector3());
    if (!at) return;
    const on = at.clone().applyMatrix4(m.clone().invert());
    // looking at it edge on can land way out in space
    if (Math.abs(on.x) > g.built.halfWidth || on.y > g.built.top || on.y < g.built.bottom) return;
    this.world.worldToLocal(at);
    this.hinge = { at, on };
    [g.x, g.y, g.z].forEach((s, k) => s.jump(at.getComponent(k)));
    [g.fx, g.fy, g.fz].forEach((s, k) => s.jump(on.getComponent(k)));
  }

  private double = (e: MouseEvent) => {
    if (performance.now() - this.touchedAt < 800) return; // phones send this on top of the double tap
    const p = this.local(e);
    this.toggleZoom(p.x, p.y);
  };

  private toggleZoom(x: number, y: number) {
    if (!this.selected || this.neck.tab || this.overString(x, y, 7)) return;
    if (this.zoom.by.target < 1.02) return this.zoomAt(2.6, x, y);
    this.unzoom();
    if (this.still) this.settle();
    this.wake();
  }

  private dropPending() {
    if (this.pending) window.clearTimeout(this.pending.timer);
    this.pending = null;
  }

  private playPending() {
    const p = this.pending;
    this.dropPending();
    p?.fire();
  }

  private twoFingers() {
    const [a, b] = [...this.touches.values()];
    return { gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  /* ---------- hands ---------- */

  private hover(slug: string | null) {
    if (slug === this.hovered) return;
    this.hovered = slug;
    this.canvas.style.cursor = slug ? "pointer" : this.selected ? "grab" : "";
    this.events.onHover?.(slug);
    this.arrange();
  }

  private local(e: MouseEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private under(x: number, y: number) {
    const px = VIEW_H / this.h;
    const spot = new THREE.Object3D();
    let best: string | null = null;
    let nearest = Infinity;
    for (const g of this.hung.values()) {
      if (!g.slot || g.fall !== null || this.onCurve(g.slot.x + this.pan.x, g.slot.y, 0, 1, spot) > 1.1) continue;
      const near = DIST / (DIST - spot.position.z);
      const p = spot.position.project(this.camera);
      const dx = Math.abs(((p.x + 1) / 2) * this.w - x) * px;
      const dy = Math.abs(((1 - p.y) / 2) * this.h - y) * px;
      if (dx > (g.slot.w / 2) * near + 0.3 || dy > (g.slot.h / 2) * near || dx + dy > nearest) continue;
      nearest = dx + dy;
      best = g.slug;
    }
    return best;
  }

  /** what a finger landed on. goes by where they really are, swinging and all, and close counts */
  private touchingOne(x: number, y: number) {
    let best: string | null = null;
    let nearest = 26;
    const flat = (g: Hung, up: number) => {
      const p = new THREE.Vector3(0, up, 0).applyMatrix4(g.slide.matrixWorld).project(this.camera);
      return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h };
    };
    for (const g of this.hung.values()) {
      if (!g.slot || !g.root.visible || g.fall !== null) continue;
      const a = flat(g, g.built.top);
      const b = flat(g, g.built.bottom);
      const [vx, vy] = [b.x - a.x, b.y - a.y];
      const long = Math.max(1, Math.hypot(vx, vy));
      const t = THREE.MathUtils.clamp(((x - a.x) * vx + (y - a.y) * vy) / (long * long), 0, 1);
      // skinny up top, wide at the bottom
      const wide = (g.built.halfWidth * long) / (g.built.top - g.built.bottom) * (t > 0.55 || g.built.top < 20 ? 0.85 : 0.2);
      const miss = Math.hypot(x - a.x - vx * t, y - a.y - vy * t) - wide;
      if (miss >= nearest) continue;
      nearest = miss;
      best = g.slug;
    }
    return best;
  }

  /** how far the pointer is to the right of each string in pixels, and which fret it's over */
  private overStrings(x: number, y: number) {
    const g = this.current();
    if (!g || !g.built.strings.length || g.apart.x > 0.05 || this.neck.tab) return null;
    if (Math.cos(g.yaw.x) * Math.cos(g.pitch.x) < 0.35) return null; // looking at the back
    const m = g.built.model.matrixWorld;
    const flat = (v: THREE.Vector3) => {
      const p = v.clone().applyMatrix4(m).project(this.camera);
      return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h };
    };
    let along = 0;
    const gaps = g.built.strings.map((s) => {
      const a = flat(s.saddle);
      const b = flat(s.nut);
      const t = (y - a.y) / (b.y - a.y);
      along += t / g.built.strings.length;
      return x - (a.x + (b.x - a.x) * t);
    });
    if (along < 0.01 || along > 0.995) return null;
    // perspective is mild enough that the straight-line fraction lands on the right fret
    let fret = 0;
    const nut = g.built.strings[0].nut.y;
    if (along * nut > g.built.boardEnd) while (fret < g.built.frets && left(fret) > along) fret++;
    return { gaps, fret, along: THREE.MathUtils.clamp(along, 0, 1) };
  }

  private overString(x: number, y: number, pad: number) {
    const s = this.overStrings(x, y);
    if (!s) return null;
    const near = Math.min(...s.gaps.map(Math.abs));
    return near < pad ? { ...s, string: s.gaps.findIndex((d) => Math.abs(d) === near) } : null;
  }

  private down = (e: PointerEvent) => {
    if (e.button) return;
    this.grabbed = true;
    this.poke();
    const p = this.local(e);
    if (e.pointerType === "touch") {
      this.touchedAt = performance.now();
      this.touches.set(e.pointerId, p);
      if (this.selected && this.touches.size === 2) {
        this.dropPending();
        this.drag = null;
        this.pinch = this.twoFingers();
        this.canvas.setPointerCapture(e.pointerId);
      }
      if (this.pinch) return;
    }
    const base = { id: e.pointerId, x: p.x, y: p.y, from: p, going: false, hit: null, moved: 0, prev: null, t: e.timeStamp, vx: 0 };
    if (this.selected) {
      const slug = this.selected;
      const touch = e.pointerType === "touch";
      const s = this.overString(p.x, p.y, touch ? 12 : 7);
      if (s) {
        this.drag = { ...base, mode: "strum", prev: s.gaps };
        const fire = () => {
          this.touching = s.along;
          this.events.onPluck?.(slug, s.string, s.fret, 0.8);
        };
        this.dropPending();
        if (touch) this.pending = { fire, timer: window.setTimeout(() => this.playPending(), 60) };
        else fire();
      } else this.drag = { ...base, mode: "spin" };
      this.canvas.style.cursor = this.drag.mode === "spin" ? "grabbing" : "crosshair";
    } else {
      // grabbing it while it's flying by is a grab, not a pick
      const fast = Math.abs(this.pan.v) > 45;
      const hit = fast ? null : e.pointerType === "touch" ? this.touchingOne(p.x, p.y) : this.under(p.x, p.y);
      this.drag = { ...base, mode: "pan", hit };
      this.coast = false;
      this.pan.target = THREE.MathUtils.clamp(this.pan.x, -this.panMax, this.panMax);
      // it leans out so you know you got it
      window.clearTimeout(this.pressed);
      if (hit && e.pointerType === "touch") this.pressed = window.setTimeout(() => this.drag?.hit === hit && !this.drag.going && this.hover(hit), 45);
    }
    this.canvas.setPointerCapture(e.pointerId);
  };

  private move = (e: PointerEvent) => {
    const p = this.local(e);
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, p);
    if (this.pinch) {
      if (this.touches.size < 2) return;
      const was = this.pinch;
      const is = (this.pinch = this.twoFingers());
      this.zoomAt(is.gap / was.gap, is.x, is.y, true, { x: is.x - was.x, y: is.y - was.y });
      return;
    }
    const d = this.drag;
    if (!d) {
      if (e.pointerType === "touch") return;
      if (this.selected) {
        this.canvas.style.cursor = this.overString(p.x, p.y, 7) ? "crosshair" : "grab";
      } else this.hover(this.under(p.x, p.y));
      return;
    }
    if (d.id !== e.pointerId) return;
    if (d.mode === "pan" && !d.going) {
      // a finger never lands perfectly still, so it has to really go somewhere before it counts
      if (Math.hypot(p.x - d.from.x, p.y - d.from.y) < (e.pointerType === "touch" ? 13 : 5)) return;
      Object.assign(d, { going: true, x: p.x, y: p.y, t: e.timeStamp });
      this.hover(null);
      this.wake();
      return;
    }
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - d.t);
    d.vx = d.vx * 0.6 + (dx / Math.max(1, e.timeStamp - d.t)) * 0.4;
    d.x = p.x;
    d.y = p.y;
    d.t = e.timeStamp;
    const g = this.current();
    if (d.mode === "pan") {
      // it gives a little past the ends
      const past = Math.abs(this.pan.target) > this.panMax && this.pan.target * dx > 0;
      this.pan.target += ((dx * VIEW_H) / this.h) * (past ? 0.3 : 1.05);
    } else if (d.mode === "spin" && g) {
      const zoomed = this.zoom.by.target > 1.02;
      if (zoomed && !d.hinged) this.setHinge(g);
      d.hinged = true;
      g.yaw.target += dx * 0.011;
      if (this.neck.tab) g.yaw.target = THREE.MathUtils.clamp(g.yaw.target, -0.8, 0.8);
      if (zoomed || e.pointerType !== "touch") g.pitch.target = THREE.MathUtils.clamp(g.pitch.target + dy * 0.006, -0.9, 0.9);
    } else if (d.mode === "strum") {
      if (d.moved > 6) this.playPending();
      const s = this.overStrings(p.x, p.y);
      if (s && d.prev && this.selected) {
        const hit = s.gaps.map((gap, i) => (gap > 0 !== d.prev![i] > 0 ? i : -1)).filter((i) => i >= 0);
        if (dx < 0) hit.reverse();
        this.touching = s.along;
        for (const i of hit) this.events.onPluck?.(this.selected, i, s.fret, THREE.MathUtils.clamp(0.55 + speed * 0.4, 0.55, 1));
      }
      d.prev = s?.gaps ?? null;
    }
    this.wake();
  };

  private up = (e: PointerEvent) => {
    this.touches.delete(e.pointerId);
    if (this.pinch) {
      // wait for the last finger, or letting go turns into a spin
      if (!this.touches.size) this.pinch = null;
      return;
    }
    this.playPending();
    const d = this.drag;
    this.drag = null;
    this.touching = null;
    if (d && d.moved > 12 && e.timeStamp - d.t < 60 && !this.still) {
      // let go while it's moving and it keeps going
      const g = this.current();
      if (d.mode === "spin" && g && !this.neck.tab && this.zoom.by.target < 1.02) g.yaw.target += THREE.MathUtils.clamp(d.vx * 1.9, -7, 7);
      this.poke();
    }
    this.canvas.style.cursor = this.selected ? "grab" : "";
    if (d?.mode === "pan" && !d.going) {
      window.clearTimeout(this.pressed);
      if (d.hit) {
        this.hover(d.hit);
        this.events.onPick?.(d.hit);
      }
    } else if (d?.mode === "pan") this.letGo();
    else if (d?.mode === "spin" && d.moved < 10 && e.pointerType === "touch") {
      const again = e.timeStamp - this.tapped.t < 320 && Math.hypot(d.x - this.tapped.x, d.y - this.tapped.y) < 30;
      this.tapped = again ? { t: 0, x: 0, y: 0 } : { t: e.timeStamp, x: d.x, y: d.y };
      if (again) this.toggleZoom(d.x, d.y);
    }
  };

  private letGo() {
    window.clearTimeout(this.pressed);
    this.hover(null);
    this.coast = !this.still && Math.abs(this.pan.v) > 4 && Math.abs(this.pan.x) < this.panMax;
    this.pan.target = THREE.MathUtils.clamp(this.pan.x, -this.panMax, this.panMax);
    this.wake();
  }

  private cancel = (e: PointerEvent) => {
    // the page is scrolling now
    if (this.drag?.mode === "pan") {
      this.drag = null;
      this.letGo();
    }
    this.touches.delete(e.pointerId);
    if (!this.touches.size) this.pinch = null;
    this.dropPending();
    this.touching = null;
    this.drag = null;
  };

  private wheel = (e: WheelEvent) => {
    // a trackpad pinch shows up as a wheel with ctrl held down
    if (this.selected && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      const p = this.local(e);
      this.zoomAt(Math.exp(-THREE.MathUtils.clamp(e.deltaY, -60, 60) * 0.011), p.x, p.y, true);
      return;
    }
    if (this.selected || !this.panMax || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    this.coast = false;
    this.pan.target = THREE.MathUtils.clamp(this.pan.target - (e.deltaX * VIEW_H) / this.h, -this.panMax, this.panMax);
    this.wake();
  };
}
