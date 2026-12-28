/* the lights on the fretboard. a disc where each finger goes, the string lit up behind it, and a streak over to the next one.
   everything's in guitar inches and rides along on the guitar. three draw calls no matter how busy the song gets. */
import * as THREE from "three";
import { left } from "./build";
import { blank } from "./finishes";
import type { StringLine } from "./build";
import { noteAt, type Tab, type TabHit } from "./tab";

const DISCS = 28;
const LINES = 8;
const TRAILS = 8;
/** the highest number there's a picture of */
const TOP = 24;
const ORANGE = new THREE.Color("#ff9a3d").convertLinearToSRGB();
const WHITE = new THREE.Color(1, 1, 1);
/** how far ahead you get to see the next one */
const AHEAD = 1.3;

/** 0 to 24, white on nothing */
function digits() {
  const c = blank();
  c.width = c.height = 640;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.font = "800 74px ui-sans-serif, system-ui, -apple-system, Roboto, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i <= TOP; i++) g.fillText(String(i), (i % 5) * 128 + 64, Math.floor(i / 5) * 128 + 68, 104);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** a flat square, stamped out n times. each stamp gets its own numbers */
function stamps(n: number, wide: number, sizes: Record<string, number>) {
  const flat = new THREE.PlaneGeometry(1, 1, 1, wide);
  const g = new THREE.InstancedBufferGeometry();
  g.index = flat.index;
  g.setAttribute("position", flat.getAttribute("position"));
  for (const [name, size] of Object.entries(sizes)) {
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
  }
  g.instanceCount = 0;
  return g;
}

const looks = { transparent: true, depthTest: false, depthWrite: false } as const;

/** turns the show down behind the neck, so you can read it */
export function makeVeil() {
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 } },
      vertexShader: "varying vec2 vP; void main(){ vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float uOn; varying vec2 vP; void main(){ gl_FragColor = vec4(0.055, 0.035, 0.028, uOn * (0.7 + 0.24 * smoothstep(0.0, 0.42, length(vP)))); }",
    })
  );
  veil.renderOrder = 25;
  veil.visible = false;
  return veil;
}

export class NeckLights {
  readonly group = new THREE.Group();
  private map = digits();
  private discs: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private lines: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private trails: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();

  constructor() {
    this.discs = new THREE.Mesh(
      stamps(DISCS, 1, { aAt: 3, aLook: 4, aColor: 3 }),
      new THREE.ShaderMaterial({
        ...looks, uniforms: { uMap: { value: this.map } },
        // it always faces you, and the far ones don't shrink as much as they should, so you can read them
        vertexShader: `attribute vec3 aAt; attribute vec4 aLook; attribute vec3 aColor; varying vec2 vP; varying vec4 vLook; varying vec3 vColor;
          void main(){ vP = position.xy * 4.4; vLook = aLook; vColor = aColor; vec4 v = modelViewMatrix * vec4(aAt, 1.0);
            float inch = length(modelViewMatrix[0].xyz); v.xy += vP * aLook.y * inch * pow(-v.z / 40.0, 0.55); gl_Position = projectionMatrix * v; }`,
        fragmentShader: `uniform sampler2D uMap; varying vec2 vP; varying vec4 vLook; varying vec3 vColor;
          void main(){ float r = length(vP); float e = fwidth(r) * 1.2;
            float disc = 1.0 - smoothstep(1.0 - e, 1.0, r); float ring = disc * smoothstep(0.84 - e, 0.84, r);
            vec2 cell = vec2(mod(vLook.x, 5.0), 4.0 - floor(vLook.x / 5.0)); vec2 q = clamp(vP * 0.5 / 0.92 + 0.5, 0.0, 1.0);
            float ink = r < 0.92 ? texture2D(uMap, (cell + q) / 5.0).a : 0.0;
            float halo = pow(max(0.0, 1.0 - r / 2.2), 2.4) * vLook.w * (1.0 - disc);
            vec3 c = mix(vec3(0.05, 0.043, 0.04), vColor, max(ring, ink)); float a = disc * vLook.z;
            gl_FragColor = vec4(mix(vColor, c, disc), max(a * mix(0.88, 1.0, max(ring, ink)), halo * vLook.z)); }`,
      })
    );
    this.lines = new THREE.Mesh(
      stamps(LINES, 1, { aFrom: 3, aTo: 3, aHeat: 1, aColor: 3 }),
      new THREE.ShaderMaterial({
        ...looks, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `attribute vec3 aFrom; attribute vec3 aTo; attribute float aHeat; attribute vec3 aColor; varying vec2 vP; varying float vHeat; varying vec3 vColor;
          void main(){ vP = position.xy + vec2(0.0, 0.5); vHeat = aHeat; vColor = aColor; vec3 p = mix(aFrom, aTo, vP.y);
            p.x += position.x * (0.16 + 0.12 * aHeat); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        fragmentShader: `varying vec2 vP; varying float vHeat; varying vec3 vColor;
          void main(){ float x = abs(vP.x) * 2.0; float core = 1.0 - smoothstep(0.12, 0.34, x); float soft = pow(1.0 - x, 2.5) * 0.5;
            gl_FragColor = vec4(vColor * (core + soft) * vHeat, 1.0); }`,
      })
    );
    this.trails = new THREE.Mesh(
      stamps(TRAILS, 22, { aFrom: 3, aTo: 3, aGo: 3, aColor: 3 }),
      new THREE.ShaderMaterial({
        ...looks, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        // aGo is how far along the head is, how high it jumps, and how bright
        vertexShader: `attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 aGo; attribute vec3 aColor; varying vec2 vP; varying float vLit; varying vec3 vColor;
          vec4 way(float t){ vec3 p = mix(aFrom, aTo, t); p.z += sin(t * 3.14159) * aGo.y; p.x += sin(t * 3.14159) * aGo.y * 0.45; return modelViewMatrix * vec4(p, 1.0); }
          void main(){ vP = position.xy + vec2(0.0, 0.5); float tail = max(0.0, aGo.x - 0.62); float t = mix(tail, aGo.x, vP.y);
            vec4 v = way(t); vec2 d = way(t + 0.02).xy - way(t - 0.02).xy; vec2 n = normalize(vec2(-d.y, d.x) + 1e-5);
            v.xy += n * position.x * 0.26 * length(modelViewMatrix[0].xyz) * (0.15 + 0.85 * vP.y); vLit = aGo.z; vColor = aColor; gl_Position = projectionMatrix * v; }`,
        fragmentShader: `varying vec2 vP; varying float vLit; varying vec3 vColor;
          void main(){ float x = abs(vP.x) * 2.0; float a = (1.0 - smoothstep(0.1, 0.5, x)) + pow(1.0 - x, 2.0) * 0.5;
            gl_FragColor = vec4(vColor * a * vP.y * vP.y * vLit, 1.0); }`,
      })
    );
    [this.lines, this.trails, this.discs].forEach((m, i) => {
      m.frustumCulled = false;
      m.renderOrder = 30 + i;
      this.group.add(m);
    });
    this.group.visible = false;
  }

  /** where that finger goes. just behind the fret, or on the nut when it's open */
  spot(strings: StringLine[], hit: TabHit, to: THREE.Vector3) {
    const line = strings[hit.string];
    const along = hit.fret ? left(hit.fret) + (left(hit.fret - 1) - left(hit.fret)) * 0.42 : 1;
    return to.copy(line.saddle).lerp(line.nut, along);
  }

  /** t is where the song is, on is 0 to 1. calm leaves out the streaks */
  update(tab: Tab, strings: StringLine[], t: number, on: number, calm: boolean) {
    this.group.visible = on > 0.01;
    if (!this.group.visible) return;
    const i = noteAt(tab, t);
    const now = tab.notes[i];
    const next = tab.notes[i + 1];
    const wait = next ? next.at - t : Infinity;
    const count = { discs: 0, lines: 0, trails: 0 };
    const put = (g: THREE.BufferGeometry, name: string, n: number, ...v: number[]) => (g.getAttribute(name) as THREE.BufferAttribute).array.set(v, n * v.length);
    const disc = (h: TabHit, c: THREE.Color, size: number, alpha: number, halo: number) => {
      if (count.discs >= DISCS || alpha < 0.02) return;
      const g = this.discs.geometry;
      const p = this.spot(strings, h, this.to);
      put(g, "aAt", count.discs, p.x, p.y, p.z);
      put(g, "aLook", count.discs, Math.min(TOP, h.fret), size, alpha * on, halo);
      put(g, "aColor", count.discs++, c.r, c.g, c.b);
    };
    const same = (a: TabHit, b: TabHit) => a.string === b.string && a.fret === b.fret;

    // the last one, on its way out
    const old = tab.notes[i - 1];
    if (old && now) old.hits.forEach((h) => !now.hits.some((x) => same(x, h)) && disc(h, WHITE, 0.23, 0.45 * Math.exp(-(t - now.at) * 14), 0));
    // what's coming
    if (next && wait < AHEAD) {
      const near = Math.min(1, (AHEAD - wait) / 0.25);
      next.hits.forEach((h) => !now?.hits.some((x) => same(x, h)) && disc(h, ORANGE, 0.23 + 0.04 * Math.max(0, 1 - wait * 4), near * 0.95, 0.5));
    }
    if (now) {
      const since = t - now.at;
      const pop = calm ? 0 : Math.exp(-since * 11);
      const fade = i === tab.notes.length - 1 ? Math.exp(-since * 0.7) : 0.75 + 0.25 * Math.exp(-Math.max(0, since - 0.5) * 1.6);
      for (const h of now.hits) {
        disc(h, WHITE, (now.hits.length > 1 ? 0.23 : 0.27) + pop * 0.06, fade, h.muted ? 0.35 : 0.9);
        if (count.lines >= LINES) continue;
        const g = this.lines.geometry;
        const a = this.spot(strings, h, this.to);
        const b = strings[h.string].saddle;
        put(g, "aFrom", count.lines, a.x, a.y, a.z);
        put(g, "aTo", count.lines, b.x, b.y, b.z);
        // muted ones die right away
        put(g, "aHeat", count.lines, Math.exp(-since * (h.muted ? 8 : 1.5)) * (h.muted ? 0.55 : 1) * on);
        put(g, "aColor", count.lines++, 1, 0.93, 0.84);
      }
    }
    if (now && next && !calm) {
      const gap = next.at - now.at;
      const go = Math.min(1, (t - now.at) / gap);
      if (gap < 2.5) next.hits.forEach((h, k) => {
        const start = now.hits[Math.min(k, now.hits.length - 1)];
        if (same(h, start) || count.trails >= TRAILS) return;
        const a = this.spot(strings, start, this.from);
        const b = this.spot(strings, h, this.to);
        const g = this.trails.geometry;
        put(g, "aFrom", count.trails, a.x, a.y, a.z);
        put(g, "aTo", count.trails, b.x, b.y, b.z);
        put(g, "aGo", count.trails, go * go * (3 - 2 * go), 0.35 + Math.min(1.2, a.distanceTo(b) * 0.22), Math.min(1, go * 5) * on);
        put(g, "aColor", count.trails++, ORANGE.r, ORANGE.g * (1.25 - go * 0.25), ORANGE.b * (2 - go));
      });
    }
    for (const [mesh, n] of [[this.discs, count.discs], [this.lines, count.lines], [this.trails, count.trails]] as const) {
      mesh.visible = n > 0;
      mesh.geometry.instanceCount = n;
      for (const a of Object.values(mesh.geometry.attributes)) if (a instanceof THREE.InstancedBufferAttribute) a.needsUpdate = true;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.map.dispose();
    for (const m of [this.discs, this.lines, this.trails]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
