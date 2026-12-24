/* the wall. holds every guitar, works out where each one should be, and moves them there.
   only draws when something is actually moving. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildGuitar, left, lightMetal, type BuiltGuitar } from "./build";
import { SPECS } from "./specs";

const FOV = 24;
const DIST = 100;
/** how close two fingers can get you */
const MAX_ZOOM = 7;
/** inches of wall you can see, top to bottom */
const VIEW_H = 2 * DIST * Math.tan(((FOV / 2) * Math.PI) / 180);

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
  delay: number;
  slot: { x: number; y: number; w: number; h: number } | null;
}

export interface StageInsets { top: number; right: number; bottom: number; left: number }

export interface WallEvents {
  onHover?: (slug: string | null) => void;
  onPick?: (slug: string) => void;
  /** string index counts from the low one */
  onPluck?: (slug: string, string: number, fret: number, velocity: number) => void;
  onReady?: () => void;
}

export class GuitarWall {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 20, 300);
  private wall: THREE.Mesh;
  private light: THREE.DirectionalLight;
  private hung = new Map<string, Hung>();
  private queue: string[];
  private w = 1;
  private h = 1;
  private ppi: number;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private dead = false;
  private pan = new Spring(0, 170, 26);
  private panMax = 0;
  private wallZ = new Spring(-1.3);
  private hovered: string | null = null;
  private selected: string | null = null;
  private visible: string[];
  private insets: StageInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  private focusPart: string | null = null;
  private sharp: string | null = null;
  private drag: null | { mode: "spin" | "pan" | "strum"; id: number; x: number; y: number; moved: number; prev: number[] | null; t: number; hinged?: boolean } = null;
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
  private amps = new Array(8).fill(0) as number[];
  private readonly off = new AbortController();
  private watcher: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement, slugs: string[], private events: WallEvents, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera.position.set(0, 0, DIST);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.3;
    lightMetal(this.scene.environment);
    pmrem.dispose();

    this.light = new THREE.DirectionalLight("#fff6ec", 2.5);
    this.light.position.set(-26, 38, 62);
    this.light.castShadow = true;
    this.light.shadow.mapSize.setScalar(2048);
    this.light.shadow.radius = 5;
    this.light.shadow.bias = -0.0006;
    this.light.shadow.normalBias = 0.05;
    this.scene.add(this.light, this.light.target);

    // the wall itself is the page's background color. this only catches shadows.
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(600, 200), new THREE.ShadowMaterial({ opacity: 0.26 }));
    this.wall.receiveShadow = true;
    this.scene.add(this.wall);

    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    this.ppi = small ? 24 : 34;
    this.visible = slugs.filter((s) => SPECS[s]);
    this.queue = [...this.visible];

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
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(canvas);
    this.resize();
  }

  /* ---------- what the page calls ---------- */

  show(o: { visible: string[]; selected: string | null; insets: StageInsets }) {
    const changed = o.selected !== this.selected;
    this.visible = o.visible.filter((s) => SPECS[s]);
    this.insets = o.insets;
    if (changed) {
      const old = this.selected && this.hung.get(this.selected);
      if (old) {
        old.apart.target = 0;
        // unwind the short way
        old.yaw.jump(Math.atan2(Math.sin(old.yaw.x), Math.cos(old.yaw.x)));
        old.pitch.target = 0;
        old.built.uAmp.value.fill(0);
      }
      this.selected = o.selected;
      this.focusPart = null;
      this.unzoom();
      this.amps.fill(0);
      this.hover(null);
      if (o.selected && !this.hung.has(o.selected)) this.queue = [o.selected, ...this.queue.filter((s) => s !== o.selected)];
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

  /** for the + and - buttons */
  zoomBy(factor: number) {
    const { insets } = this;
    this.zoomAt(factor, (insets.left + this.w - insets.right) / 2, (insets.top + this.h - insets.bottom) / 2);
  }

  /** shake a string. the sound happens somewhere else. */
  ring(string: number, velocity = 1) {
    this.amps[string] = 0.09 * velocity;
    this.wake();
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.dropPending();
    this.off.abort();
    this.watcher.disconnect();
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
    this.arrange();
  }

  private arrange() {
    const viewW = (VIEW_H * this.w) / this.h;
    const px = VIEW_H / this.h;
    const { insets, visible } = this;
    const freeH = this.h - insets.top - insets.bottom;
    const rows = visible.length > 7 ? 2 : 1;
    const cols = Math.ceil(visible.length / rows);
    const rowH = (freeH * px) / rows;
    const scale = Math.min((rowH * 0.92) / 44, 0.62);
    const pitch = Math.max(Math.min((viewW * 0.95) / Math.max(cols, 1), 19 * scale), 14.6 * scale);
    const midY = ((insets.bottom - insets.top) / 2) * px;
    const total = pitch * cols;
    this.panMax = this.selected ? this.panMax : Math.max(0, (total - viewW) / 2 + 1);
    this.pan.target = THREE.MathUtils.clamp(this.pan.target, -this.panMax, this.panMax);
    this.wallZ.target = this.selected ? -9 : -1.3;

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
        const fit = Math.min((freeH * px * 0.93) / (built.top - built.bottom), (freeW * px * 0.92) / (built.halfWidth * 2));
        const a = this.focusPart ? built.anchors[this.focusPart] : null;
        g.x.target = ((insets.left - insets.right) / 2) * px;
        g.y.target = midY;
        g.z.target = 4;
        // on a small screen the whole thing already fills it, so zoom relative to the free space instead
        const close = (Math.min(freeW, freeH) * px) / (this.focusPart === "body" || this.focusPart === "back" ? 17 : 8.5);
        g.scale.target = a ? Math.max(close, fit * 1.3) : g.apart.target ? fit * 0.84 : fit;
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
      } else {
        g.fx.target = 0;
        g.fy.target = mid;
        g.fz.target = 0;
        g.pitch.target = 0;
        g.apart.target = 0;
        const hot = !this.selected && this.hovered === g.slug;
        g.yaw.target = hot ? -0.38 : 0;
        if (this.selected || !g.slot) {
          // everything else falls off the wall
          g.y.target = -VIEW_H * 1.15;
          g.z.target = 0;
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
    const old = this.sharp && this.hung.get(this.sharp);
    if (old) {
      old.built.repaint(this.ppi);
      old.built.detail(false);
    }
    this.sharp = slug;
    const now = slug && this.hung.get(slug);
    if (!now) return;
    now.built.repaint(90);
    now.built.detail(true);
  }

  private springs(g: Hung) {
    return [g.x, g.y, g.z, g.scale, g.yaw, g.pitch, g.fx, g.fy, g.fz, g.apart];
  }

  private settle() {
    for (const g of this.hung.values()) this.springs(g).forEach((s) => s.jump());
    this.pan.jump();
    this.wallZ.jump();
    Object.values(this.zoom).forEach((s) => s.jump());
  }

  private hang(slug: string) {
    const built = buildGuitar(SPECS[slug], this.ppi);
    const root = new THREE.Group();
    const pivot = new THREE.Group();
    const slide = new THREE.Group();
    slide.add(built.model);
    pivot.add(slide);
    root.add(pivot);
    this.scene.add(root);
    const mid = (built.top + built.bottom) / 2;
    const g: Hung = {
      slug, built, root, pivot, slide,
      x: new Spring(0), y: new Spring(VIEW_H), z: new Spring(6), scale: new Spring(0.4),
      yaw: new Spring(0, 70, 13), pitch: new Spring(0, 70, 13),
      fx: new Spring(0), fy: new Spring(mid), fz: new Spring(0),
      apart: new Spring(0, 60, 13),
      delay: 0, slot: null,
    };
    this.hung.set(slug, g);
    this.arrange();
    // drop in right above its spot
    g.x.jump(g.x.target);
    g.scale.jump(g.scale.target);
    g.yaw.x = 0.9;
    if (slug === this.selected) g.yaw.target = -0.32;
    if (this.still) this.settle();
  }

  /* ---------- drawing ---------- */

  private wake() {
    if (this.raf || this.dead) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead) return;
    // build one per frame so the page never locks up
    if (this.queue.length) {
      this.hang(this.queue.shift()!);
      if (!this.queue.length) this.events.onReady?.();
    }
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.clock += dt;
    let busy = this.queue.length > 0;
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < steps; i++) {
      const d = dt / steps;
      for (const g of this.hung.values()) for (const s of this.springs(g)) if (s.step(d)) busy = true;
      if (this.pan.step(d)) busy = true;
      if (this.wallZ.step(d)) busy = true;
      for (const s of Object.values(this.zoom)) if (s.step(d)) busy = true;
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
    for (const g of this.hung.values()) this.place(g);
    this.wall.position.z = this.wallZ.x;
    this.lens();
    this.renderer.render(this.scene, this.camera);
    if (busy) this.raf = requestAnimationFrame(this.frame);
  };

  private place(g: Hung) {
    const onWall = g.slug !== this.selected;
    g.root.visible = g.y.x > -VIEW_H * 1.05 && Math.abs(g.x.x + (onWall ? this.pan.x : 0)) < (VIEW_H * this.w) / this.h / 2 + 10;
    if (!g.root.visible) return;
    g.root.position.set(g.x.x + (onWall ? this.pan.x : 0), g.y.x, g.z.x);
    g.root.scale.setScalar(g.scale.x);
    g.pivot.rotation.set(g.pitch.x, g.yaw.x, 0);
    g.slide.position.set(-g.fx.x, -g.fy.x, -g.fz.x);
    g.built.explode(Math.max(0, g.apart.x));
    g.root.updateMatrixWorld();
  }

  /** one finished frame, right now. this is how wall.jpg and row.webp got made. */
  snapshot() {
    while (this.queue.length) this.hang(this.queue.shift()!);
    this.settle();
    this.wall.position.z = this.wallZ.x;
    for (const g of this.hung.values()) this.place(g);
    this.lens();
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  }

  /* ---------- zoom ---------- */

  private lens() {
    const { by, x, y } = this.zoom;
    const z = Math.max(1, by.x);
    if (z < 1.001) {
      if (this.camera.view?.enabled) this.camera.clearViewOffset();
      return;
    }
    const keep = (v: number, size: number) => THREE.MathUtils.clamp(v * z - size / 2, 0, size * (z - 1));
    this.camera.setViewOffset(this.w * z, this.h * z, keep(x.x, this.w), keep(y.x, this.h), this.w, this.h);
  }

  /** zoom, keeping whatever's under (px, py) under it. moving is how far the fingers slid. */
  private zoomAt(factor: number, px: number, py: number, now = false, moving = { x: 0, y: 0 }) {
    if (!this.selected) return;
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
    eye.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x.target / this.w) * 2 - 1, 1 - (y.target / this.h) * 2), eye);
    const m = g.built.model.matrixWorld;
    const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0).applyMatrix4(m), new THREE.Vector3());
    if (!at) return;
    const on = at.clone().applyMatrix4(m.clone().invert());
    // looking at it edge on can land way out in space
    if (Math.abs(on.x) > g.built.halfWidth || on.y > g.built.top || on.y < g.built.bottom) return;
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
    if (!this.selected || this.overString(x, y, 7)) return;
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
    const wx = (x - this.w / 2) * px - this.pan.x;
    const wy = (this.h / 2 - y) * px;
    for (const g of this.hung.values()) {
      if (g.slot && Math.abs(wx - g.slot.x) <= g.slot.w / 2 && Math.abs(wy - g.slot.y) < g.slot.h / 2) return g.slug;
    }
    return null;
  }

  /** how far the pointer is to the right of each string in pixels, and which fret it's over */
  private overStrings(x: number, y: number) {
    const g = this.current();
    if (!g || !g.built.strings.length || g.apart.x > 0.05) return null;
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
    return { gaps, fret };
  }

  private overString(x: number, y: number, pad: number) {
    const s = this.overStrings(x, y);
    if (!s) return null;
    const near = Math.min(...s.gaps.map(Math.abs));
    return near < pad ? { ...s, string: s.gaps.findIndex((d) => Math.abs(d) === near) } : null;
  }

  private down = (e: PointerEvent) => {
    if (e.button) return;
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
    const base = { id: e.pointerId, x: p.x, y: p.y, moved: 0, prev: null, t: e.timeStamp };
    if (this.selected) {
      const slug = this.selected;
      const touch = e.pointerType === "touch";
      const s = this.overString(p.x, p.y, touch ? 12 : 7);
      if (s) {
        this.drag = { ...base, mode: "strum", prev: s.gaps };
        const fire = () => this.events.onPluck?.(slug, s.string, s.fret, 0.8);
        this.dropPending();
        if (touch) this.pending = { fire, timer: window.setTimeout(() => this.playPending(), 60) };
        else fire();
      } else this.drag = { ...base, mode: "spin" };
      this.canvas.style.cursor = this.drag.mode === "spin" ? "grabbing" : "crosshair";
    } else this.drag = { ...base, mode: "pan" };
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
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - d.t);
    d.x = p.x;
    d.y = p.y;
    d.t = e.timeStamp;
    const g = this.current();
    if (d.mode === "pan") {
      this.pan.target = THREE.MathUtils.clamp(this.pan.target + (dx * VIEW_H * 1.15) / this.h, -this.panMax, this.panMax);
      if (d.moved > 8) this.hover(null);
    } else if (d.mode === "spin" && g) {
      const zoomed = this.zoom.by.target > 1.02;
      if (zoomed && !d.hinged) this.setHinge(g);
      d.hinged = true;
      g.yaw.target += dx * 0.011;
      if (zoomed || e.pointerType !== "touch") g.pitch.target = THREE.MathUtils.clamp(g.pitch.target + dy * 0.006, -0.9, 0.9);
    } else if (d.mode === "strum") {
      if (d.moved > 6) this.playPending();
      const s = this.overStrings(p.x, p.y);
      if (s && d.prev && this.selected) {
        const hit = s.gaps.map((gap, i) => (gap > 0 !== d.prev![i] > 0 ? i : -1)).filter((i) => i >= 0);
        if (dx < 0) hit.reverse();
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
    this.canvas.style.cursor = this.selected ? "grab" : "";
    if (d?.mode === "pan" && d.moved < 8) {
      const slug = this.under(d.x, d.y);
      if (slug) this.events.onPick?.(slug);
    } else if (d?.mode === "pan" && e.pointerType === "touch") this.hover(null);
    else if (d?.mode === "spin" && d.moved < 10 && e.pointerType === "touch") {
      const again = e.timeStamp - this.tapped.t < 320 && Math.hypot(d.x - this.tapped.x, d.y - this.tapped.y) < 30;
      this.tapped = again ? { t: 0, x: 0, y: 0 } : { t: e.timeStamp, x: d.x, y: d.y };
      if (again) this.toggleZoom(d.x, d.y);
    }
  };

  private cancel = (e: PointerEvent) => {
    this.touches.delete(e.pointerId);
    if (!this.touches.size) this.pinch = null;
    this.dropPending();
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
    this.pan.target = THREE.MathUtils.clamp(this.pan.target - (e.deltaX * VIEW_H) / this.h, -this.panMax, this.panMax);
    this.wake();
  };
}
