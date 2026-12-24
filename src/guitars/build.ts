/* turns a spec into a three.js guitar. everything is built in code, there are no model files.
   inches, bridge at the origin, y up the neck, z toward the player's audience. */
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { seeded, type Finish } from "./finishes";
import { BODIES, DECO_STICKS, HEADS, type BodyShape, type HeadShape, type Pt } from "./outlines";

export type Coat = "gloss" | "satin" | "matte";

export interface PickupSpec {
  id: "neck" | "middle" | "bridge";
  kind: "humbucker" | "covered" | "active" | "single" | "oval";
  y: number;
  color: string;
  /** the plastic frame around it */
  ring?: string;
  /** degrees */
  slant?: number;
}

export interface ControlSpec {
  kind: "knob" | "switch" | "button" | "jack" | "bar";
  x: number;
  y: number;
  color: string;
}

export interface GuitarSpec {
  body: BodyShape | "sticks" | "none";
  depth: number;
  /** how rounded the edges are */
  round?: number;
  /** how far in from the edge the rounding starts. bigger reads as a carved top */
  carve?: number;
  front: Finish;
  side: string;
  back: string | Finish;
  coat: Coat;
  /** dark routes with nothing in them. x, y, width, height */
  pockets?: [number, number, number, number][];
  /** cut all the way through */
  holes?: Pt[][];
  plates?: { outline: Pt[]; color: string; z?: number }[];
  /** no neck on it, so cut the slot where one would go, down to this y */
  pocketTo?: number;
  neck?: {
    scale: number;
    /** set for fanned frets. scale is the low side */
    trebleScale?: number;
    frets: number;
    /** the board's there, the frets aren't */
    fretless?: boolean;
    board: string;
    wood: string;
    inlay: "dots" | "blocks" | "bats" | "vees" | "none";
    inlayColor?: string;
    binding?: string;
    head: HeadShape | "headless";
    headFront: Finish;
    headSide: string;
    nut?: string;
  };
  /** midi notes, low to high. no strings, no sound */
  tuning?: number[];
  voice?: "electric" | "acoustic" | "nylon" | "bass";
  stringColor?: string;
  hardware: string;
  /** buttons on the tuners, if they don't match. null means nobody put tuners on it */
  tuners?: string | null;
  bridge?: "hardtail" | "tom" | "floyd" | "trem" | "headless" | "pinned" | "nylon" | "bass";
  bridgeColor?: string;
  pickups?: PickupSpec[];
  controls?: ControlSpec[];
  /** extra spots to fly to that aren't a part */
  spots?: Record<string, [number, number]>;
}

export interface StringLine {
  saddle: THREE.Vector3;
  nut: THREE.Vector3;
}

export interface BuiltGuitar {
  model: THREE.Group;
  /** how far up and down it goes, and how wide */
  top: number;
  bottom: number;
  halfWidth: number;
  /** named spots you can fly to */
  anchors: Record<string, THREE.Vector3>;
  strings: StringLine[];
  /** where fret n lands on a string, as a fraction of the way from the saddle to the nut */
  frets: number;
  boardEnd: number;
  uAmp: { value: number[] };
  uTime: { value: number };
  /** 0 is a guitar, 1 is a pile of parts */
  explode: (t: number) => void;
  /** repaint at another resolution */
  repaint: (pxPerInch: number) => void;
  dispose: () => void;
}

const BOARD_TOP = 0.36;
const NUT_Z = 0.46;
const SADDLE_Z = 0.66;

/* ---------- 2d ---------- */

function trace(pts: Pt[]): THREE.Vector2[] {
  const v = (p: Pt) => new THREE.Vector3(p[0], p[1], 0);
  const first = pts.findIndex((p) => p[2]);
  const out: THREE.Vector2[] = [];
  const push = (list: THREE.Vector3[]) => list.forEach((q) => out.push(new THREE.Vector2(q.x, q.y)));
  if (first < 0) {
    push(new THREE.CatmullRomCurve3(pts.map(v), true, "centripetal").getPoints(pts.length * 5).slice(0, -1));
    return out;
  }
  const loop = [...pts.slice(first), ...pts.slice(0, first), pts[first]];
  let run: Pt[] = [loop[0]];
  for (const p of loop.slice(1)) {
    run.push(p);
    if (!p[2]) continue;
    if (run.length === 2) push([v(run[0])]);
    else push(new THREE.CatmullRomCurve3(run.map(v), false, "centripetal").getPoints((run.length - 1) * 5).slice(0, -1));
    run = [p];
  }
  return out;
}

const boundsOf = (pts: THREE.Vector2[]) => {
  const b = new THREE.Box2().setFromPoints(pts);
  return { x: b.min.x, y: b.min.y, w: b.max.x - b.min.x, h: b.max.y - b.min.y };
};

type Box = ReturnType<typeof boundsOf>;

/** a canvas texture that can redraw itself bigger when you get close */
class Painted {
  texture: THREE.CanvasTexture;
  private canvas = document.createElement("canvas");
  constructor(private finish: Finish, private pts: THREE.Vector2[], private box: Box, private pockets: [number, number, number, number][] = []) {
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }
  draw(ppi: number) {
    const { canvas, box } = this;
    const w = Math.round(box.w * ppi);
    const h = Math.round(box.h * ppi);
    if (canvas.width === w && canvas.height === h) return;
    this.texture.dispose(); // three won't resize one that's already on the gpu
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(w / box.w, 0, 0, -h / box.h, (-box.x * w) / box.w, h + (box.y * h) / box.h);
    const edge = new Path2D();
    this.pts.forEach((p, i) => (i ? edge.lineTo(p.x, p.y) : edge.moveTo(p.x, p.y)));
    edge.closePath();
    this.finish({ ctx, edge, box, rnd: seeded(4) });
    ctx.globalAlpha = 1;
    for (const [x, y, pw, ph] of this.pockets) {
      ctx.fillStyle = "#070504";
      ctx.beginPath();
      ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, 0.18);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,235,210,0.28)";
      ctx.lineWidth = 0.05;
      ctx.stroke();
    }
    this.texture.needsUpdate = true;
  }
}

/* ---------- 3d ---------- */

/** a flat slab with rounded edges. group 0 is the front, 1 the sides, 2 the back. uvs are the flat outline. */
function slab(pts: THREE.Vector2[], box: Box, depth: number, round: number, holes: THREE.Vector2[][] = [], carve = round) {
  const shape = new THREE.Shape(pts);
  shape.holes = holes.map((h) => new THREE.Path(h));
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - round * 2), bevelThickness: round, bevelSize: carve, bevelOffset: -carve, bevelSegments: round > 0.1 ? 5 : 1, steps: 1, curveSegments: 1,
  });
  raw.translate(0, 0, -(depth - round));
  const geo = toCreasedNormals(raw, 0.75);
  raw.dispose();
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const buckets: number[][] = [[], [], []];
  for (let i = 0; i < pos.count; i += 3) {
    const zs = [pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)];
    // keep the flat part flat. otherwise the rounded edge smears across the big triangles.
    if (Math.max(...zs) - Math.min(...zs) < 1e-4) for (let k = 0; k < 3; k++) nor.setXYZ(i + k, 0, 0, zs[0] > -depth / 2 ? 1 : -1);
    const front = Math.min(...zs) > -round - 1e-3;
    const back = Math.max(...zs) < -depth + round + 1e-3;
    buckets[front ? 0 : back ? 2 : 1].push(i, i + 1, i + 2);
  }
  const n = pos.count;
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const out = new THREE.BufferGeometry();
  let k = 0;
  buckets.forEach((list, g) => {
    out.addGroup(k, list.length, g);
    for (const i of list) {
      p.set([pos.getX(i), pos.getY(i), pos.getZ(i)], k * 3);
      q.set([nor.getX(i), nor.getY(i), nor.getZ(i)], k * 3);
      uv.set([(pos.getX(i) - box.x) / box.w, (pos.getY(i) - box.y) / box.h], k * 2);
      k++;
    }
  });
  geo.dispose();
  out.setAttribute("position", new THREE.BufferAttribute(p, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(q, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return out;
}

type Stuff = "metal" | "plastic" | "matte" | "lacquer";

const STUFF: Record<Stuff, THREE.MeshStandardMaterialParameters> = {
  metal: { metalness: 0.95, roughness: 0.24 },
  plastic: { metalness: 0, roughness: 0.32 },
  matte: { metalness: 0, roughness: 0.72 },
  lacquer: { metalness: 0, roughness: 0.42 },
};

/** the small parts all share four materials and get glued together, so a whole guitar is a handful of draw calls */
class Tray {
  private piles = new Map<Stuff, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, color: string, stuff: Stuff, m?: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g.clearGroups();
    if (m) g.applyMatrix4(m);
    const c = new THREE.Color(color);
    const colors = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (!this.piles.has(stuff)) this.piles.set(stuff, []);
    this.piles.get(stuff)!.push(g);
  }
  into(group: THREE.Group, mats: Record<Stuff, THREE.Material>) {
    for (const [stuff, list] of this.piles) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats[stuff]);
      list.forEach((g) => g.dispose());
      group.add(mesh);
    }
  }
}

let shared: Record<Stuff, THREE.Material> | null = null;
/** chrome needs a brighter room than paint does */
export function lightMetal(env: THREE.Texture) {
  const m = sharedMaterials().metal as THREE.MeshStandardMaterial;
  m.envMap = env;
  m.envMapIntensity = 0.95;
}
const sharedMaterials = () =>
  (shared ??= Object.fromEntries(
    Object.entries(STUFF).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ ...v, vertexColors: true })])
  ) as unknown as Record<Stuff, THREE.Material>);

const at = (x: number, y: number, z: number, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z);
/** a cylinder that stands up off the body */
const peg = (r: number, h: number, seg = 16, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg).rotateX(Math.PI / 2);
const block = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

/** a tapered bar up the neck. section() gives the cross section at y */
function loft(ys: number[], section: (y: number) => [number, number][]) {
  const rings = ys.map(section);
  const n = rings[0].length;
  const p: number[] = [];
  const v = (r: number, i: number) => p.push(rings[r][i % n][0], ys[r], rings[r][i % n][1]);
  for (let r = 0; r < ys.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      v(r, i); v(r, i + 1); v(r + 1, i);
      v(r, i + 1); v(r + 1, i + 1); v(r + 1, i);
    }
  }
  for (let i = 1; i < n - 1; i++) {
    v(0, 0); v(0, i + 1); v(0, i);
    const t = ys.length - 1;
    v(t, 0); v(t, i); v(t, i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  return toCreasedNormals(g, 0.6);
}

/** f(n) is how much string is left at fret n */
export const left = (n: number) => Math.pow(2, -n / 12);

export function buildGuitar(spec: GuitarSpec, ppi: number): BuiltGuitar {
  const model = new THREE.Group();
  const mats = sharedMaterials();
  const owned: { dispose: () => void }[] = [];
  const paints: Painted[] = [];
  const anchors: BuiltGuitar["anchors"] = {};
  const flights: { group: THREE.Group; to: THREE.Vector3 }[] = [];
  const part = (to: [number, number, number]) => {
    const group = new THREE.Group();
    model.add(group);
    flights.push({ group, to: new THREE.Vector3(...to) });
    return group;
  };
  const paint = (finish: Finish, pts: THREE.Vector2[], box: Box, pockets?: [number, number, number, number][]) => {
    const p = new Painted(finish, pts, box, pockets);
    p.draw(ppi);
    paints.push(p);
    owned.push(p.texture);
    return p.texture;
  };
  const coat = (extra: THREE.MeshPhysicalMaterialParameters, kind: Coat = spec.coat) => {
    const m = new THREE.MeshPhysicalMaterial({
      roughness: kind === "gloss" ? 0.38 : kind === "satin" ? 0.5 : 0.78,
      clearcoat: kind === "gloss" ? 0.9 : kind === "satin" ? 0.25 : 0,
      clearcoatRoughness: kind === "gloss" ? 0.12 : 0.4,
      ...extra,
    });
    owned.push(m);
    return m;
  };

  let bottom = -5;
  let top = 12;
  let halfWidth = 6.5;

  /* body */
  if (spec.body !== "none") {
    const group = part([0, 0, -3.5]);
    let geo: THREE.BufferGeometry;
    let pts: THREE.Vector2[];
    if (spec.body === "sticks") {
      const boxes = DECO_STICKS.map((s, i) => {
        const g = new RoundedBoxGeometry(s.width, s.length, spec.depth, 1, 0.05);
        g.clearGroups();
        g.translate(0, s.length / 2, -spec.depth / 2 - (i % 4) * 0.02);
        g.rotateZ((s.lean * Math.PI) / 180);
        g.translate(s.x, s.y, 0);
        return g;
      });
      geo = mergeGeometries(boxes);
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox!;
      pts = [new THREE.Vector2(min.x, min.y), new THREE.Vector2(max.x, min.y), new THREE.Vector2(max.x, max.y), new THREE.Vector2(min.x, max.y)];
      const box = boundsOf(pts);
      const pos = geo.getAttribute("position");
      const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - box.x) / box.w, (pos.getY(i) - box.y) / box.h);
      group.add(new THREE.Mesh(geo, coat({ map: paint(spec.front, pts, box, spec.pockets) })));
    } else {
      const y = spec.pocketTo;
      const slot: Pt[] = y === undefined ? [] : [[1.15, y, 1], [-1.15, y, 1]];
      pts = trace([...(BODIES[spec.body] as Pt[]), ...slot]);
      const box = boundsOf(pts);
      geo = slab(pts, box, spec.depth, spec.round ?? 0.16, (spec.holes ?? []).map(trace), spec.carve);
      const back = typeof spec.back === "string" ? { color: spec.back } : { map: paint(spec.back, pts, box) };
      group.add(new THREE.Mesh(geo, [coat({ map: paint(spec.front, pts, box, spec.pockets) }), coat({ color: spec.side }), coat(back)]));
    }
    owned.push(geo);
    const box = boundsOf(pts);
    bottom = box.y;
    halfWidth = Math.max(-box.x, box.x + box.w);
    top = box.y + box.h;
    (group.children[0] as THREE.Mesh).castShadow = true;
    anchors.body = new THREE.Vector3(0, box.y + box.h * 0.42, 0);
    anchors.back = new THREE.Vector3(0, box.y + box.h * 0.42, -spec.depth);

    if (spec.plates) {
      const tray = new Tray();
      const g = part([0, 0, 1.6]);
      for (const pl of spec.plates) {
        const o = trace(pl.outline);
        const s = slab(o, boundsOf(o), 0.09, 0.02);
        s.translate(0, 0, 0.09 + (pl.z ?? 0));
        tray.add(s, pl.color, "plastic");
      }
      tray.into(g, mats);
    }
  }

  for (const [name, [x, y]] of Object.entries(spec.spots ?? {})) anchors[name] = new THREE.Vector3(x, y, 0);

  /* neck */
  const strings: StringLine[] = [];
  let boardEnd = 0;
  const n = spec.tuning?.length ?? 6;
  const neck = spec.neck;
  const uAmp = { value: new Array(8).fill(0) as number[] };
  const uTime = { value: 0 };

  if (neck) {
    const group = part([0, 5, 0]);
    const tray = new Tray();
    const low = neck.scale;
    const high = neck.trebleScale ?? neck.scale;
    const wide = n === 7 ? 1.95 : n === 4 ? 1.6 : 1.7;
    const spread = n === 7 ? 1.22 : n === 4 ? 1.15 : 1.03;
    // with fanned frets, line it up so fret 8 is the straight one
    const skew = ((low - high) * left(8)) / 2;
    const fretAt = (f: number, t: number) => {
      const scale = low + (high - low) * t;
      return scale * left(f) + (t * 2 - 1) * skew;
    };
    const nutY = fretAt(0, 0.5);
    boardEnd = fretAt(neck.frets, 0.5) - 0.35;
    const widthAt = (y: number) => wide + (spread * 2 + 0.34 - wide) * (1 - y / nutY);
    const slopeAt = (f: number) => (fretAt(f, 1) - fretAt(f, 0)) / widthAt(fretAt(f, 0.5));

    const acoustic = spec.body === "acoustic";
    const heel = Math.max(boardEnd + 0.6, top - (acoustic ? 0.3 : 5));
    const ys = Array.from({ length: 9 }, (_, i) => heel + ((nutY - heel) * i) / 8);
    tray.add(
      loft(ys, (y) => {
        const w = widthAt(y) / 2;
        const d = 0.72 + (1 - y / nutY) * 0.3;
        return Array.from({ length: 15 }, (_, i) => {
          const a = (i / 14) * Math.PI;
          return [w * Math.cos(a), 0.1 - d * Math.pow(Math.sin(a), 0.8)] as [number, number];
        });
      }),
      neck.wood, "lacquer"
    );
    if (acoustic) tray.add(block(1.9, 1.5, 3.4, 0.3), neck.wood, "lacquer", at(0, top - 0.2, -1.6));

    // the board is a little rounded, so everything that sits on it bends too
    const bend = (g: THREE.BufferGeometry) => {
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.07 * Math.pow(p.getX(i) / (widthAt(p.getY(i)) / 2), 2));
      g.computeVertexNormals();
      return g;
    };
    const board = (grow: number, color: string, drop: number) =>
      tray.add(
        loft([boardEnd, (boardEnd + nutY) / 2, nutY], (y) => {
          const w = widthAt(y) / 2 + grow;
          const pts: [number, number][] = [[-w, 0.08]];
          for (let i = 0; i <= 8; i++) {
            const x = -w + (w * 2 * i) / 8;
            pts.push([x, BOARD_TOP - drop - 0.07 * (x / w) ** 2]);
          }
          pts.push([w, 0.08]);
          return pts;
        }),
        color, "matte"
      );
    board(0, neck.board, 0);
    if (neck.binding) board(0.055, neck.binding, 0.035);

    const onBoard = (g: THREE.BufferGeometry, x: number, y: number, slope: number) => {
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) + x, p.getY(i) + y + (p.getX(i) + x) * slope);
      return bend(g);
    };
    for (let f = 1; f <= neck.frets && !neck.fretless; f++) {
      const y = fretAt(f, 0.5);
      tray.add(onBoard(new THREE.BoxGeometry(widthAt(y) - 0.02, 0.085, 0.07, 8, 1, 1).translate(0, 0, BOARD_TOP + 0.015), 0, y, slopeAt(f)), "#d8d4cb", "metal");
    }
    const ink = neck.inlayColor ?? "#e9e4d6";
    for (const f of [3, 5, 7, 9, 12, 15, 17, 19, 21, 24]) {
      if (f > neck.frets || neck.inlay === "none") continue;
      const y = (fretAt(f, 0.5) + fretAt(f - 1, 0.5)) / 2;
      const gap = fretAt(f - 1, 0.5) - fretAt(f, 0.5);
      const w = widthAt(y);
      const lay = (g: THREE.BufferGeometry, x = 0) => tray.add(onBoard(g.translate(0, 0, BOARD_TOP + 0.004), x, y, slopeAt(f)), ink, "plastic");
      if (neck.inlay === "dots") {
        for (const x of f % 12 ? [0] : [-0.42, 0.42]) lay(new THREE.CircleGeometry(0.125, 14), x);
      } else if (neck.inlay === "blocks") {
        lay(new THREE.PlaneGeometry(w * 0.72, gap * 0.52, 8, 1));
      } else {
        const s = new THREE.Shape();
        if (neck.inlay === "vees") {
          [[-0.24, 0.18], [0, -0.2], [0.24, 0.18], [0.13, 0.18], [0, -0.03], [-0.13, 0.18]].forEach(([x, yy], i) => (i ? s.lineTo(x, yy) : s.moveTo(x, yy)));
        } else {
          [[-0.62, 0.22], [-0.2, 0.05], [0, 0.2], [0.2, 0.05], [0.62, 0.22], [0.34, -0.12], [0.1, -0.08], [0, -0.26], [-0.1, -0.08], [-0.34, -0.12]].forEach(([x, yy], i) =>
            i ? s.lineTo(x, yy) : s.moveTo(x, yy)
          );
        }
        lay(new THREE.ShapeGeometry(s));
      }
    }
    tray.add(onBoard(new THREE.BoxGeometry(widthAt(nutY) + 0.02, 0.17, 0.42, 8, 1, 1).translate(0, 0, 0.23), 0, nutY + 0.06, slopeAt(0)), neck.nut ?? "#e9e2cf", "plastic");

    /* head */
    const ends: THREE.Vector3[] = [];
    if (neck.head === "headless") {
      tray.add(block(1.8, 1.25, 0.75, 0.1), "#141414", "matte", at(0, nutY + 0.75, 0.05));
      for (let i = 0; i < n; i++) {
        const x = -0.7 + (1.4 * i) / (n - 1);
        tray.add(peg(0.1, 0.16), spec.hardware, "metal", at(x, nutY + (i % 2 ? 0.95 : 0.6), 0.46));
        ends.push(new THREE.Vector3(x, nutY + 0.5, 0.42));
      }
      top = nutY + 1.4;
      anchors.headstock = new THREE.Vector3(0, nutY + 0.5, 0.3);
    } else {
      const head = HEADS[neck.head];
      const pts = trace(head.outline as Pt[]);
      const box = boundsOf(pts);
      const geo = slab(pts, box, 0.56, 0.05);
      const lean = new THREE.Matrix4().makeTranslation(0, nutY + 0.1, 0.16).multiply(new THREE.Matrix4().makeRotationX((-head.tilt * Math.PI) / 180));
      geo.applyMatrix4(lean);
      owned.push(geo);
      const mesh = new THREE.Mesh(geo, [
        // heads lean back and catch the ceiling, so less shine up there
        coat({ map: paint(neck.headFront, pts, box) }, "matte"), coat({ color: neck.headSide }, "satin"), coat({ color: neck.headSide }, "satin"),
      ]);
      mesh.castShadow = true;
      group.add(mesh);
      const posts = n === head.posts.length || spec.tuners === null ? head.posts : head.posts.slice(0, n);
      for (const p of posts) {
        const put = (g: THREE.BufferGeometry, color: string, stuff: Stuff, x: number, z: number) => tray.add(g, color, stuff, lean.clone().multiply(at(p.x + x, p.y, z)));
        if (spec.tuners === null) {
          put(peg(0.17, 0.02), "#0a0807", "matte", 0, 0.008);
          continue;
        }
        const big = n === 4 ? 1.5 : 1;
        put(peg(0.2 * big, 0.1), spec.hardware, "metal", 0, 0.05);
        put(peg(0.1 * big, 0.42), spec.hardware, "metal", 0, 0.22);
        put(block(0.5 * big, 0.68 * big, 0.36), spec.hardware, "metal", 0, -0.72);
        put(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8).rotateZ(Math.PI / 2), spec.hardware, "metal", p.side * 0.62, -0.72);
        put(block(0.44 * big, 0.6 * big, 0.2 * big, 0.09), spec.tuners ?? spec.hardware, "metal", p.side * (0.98 + (big - 1) * 0.4), -0.72);
        ends.push(new THREE.Vector3(p.x, p.y, 0.24).applyMatrix4(lean));
      }
      top = nutY + 0.1 + box.y + box.h;
      anchors.headstock = new THREE.Vector3(0, 3.2, 0).applyMatrix4(lean);
    }
    anchors.neck = new THREE.Vector3(0, fretAt(9, 0.5), BOARD_TOP);
    tray.into(group, mats);
    (group.children.find((c) => (c as THREE.Mesh).material === mats.lacquer) as THREE.Mesh).castShadow = true;

    if (spec.tuning) {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        strings.push({
          saddle: new THREE.Vector3((t * 2 - 1) * spread, (t * 2 - 1) * skew, SADDLE_Z),
          nut: new THREE.Vector3((t * 2 - 1) * (wide / 2 - 0.16), fretAt(0, t), NUT_Z),
        });
      }
      const geo = stringGeometry(strings, ends, spec.voice === "bass", spec.bridge === "headless" ? 1.2 : 0.5);
      const mat = new THREE.MeshStandardMaterial({ color: spec.stringColor ?? "#dedbd4", metalness: 0.7, roughness: 0.35 });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uAmp = uAmp;
        shader.uniforms.uTime = uTime;
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aString;\nattribute float aBow;\nuniform float uAmp[8];\nuniform float uTime;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += aBow * uAmp[int(aString + 0.5)] * sin(uTime * (150.0 + aString * 23.0));");
      };
      owned.push(geo, mat);
      part([0, 0, 5.6]).add(new THREE.Mesh(geo, mat));
    }
    anchors.strings = new THREE.Vector3(0, boardEnd * 0.6, SADDLE_Z);
  }

  /* pickups */
  for (const p of spec.pickups ?? []) {
    const tray = new Tray();
    const group = part([0, 0, p.id === "neck" ? 4.6 : 3.6]);
    addPickup(tray, p, n, spec.hardware);
    tray.into(group, mats);
    anchors[`pickup-${p.id}`] = new THREE.Vector3(0, p.y, 0.4);
  }

  /* bridge */
  if (spec.bridge) {
    const tray = new Tray();
    addBridge(tray, spec.bridge, spec.bridgeColor ?? spec.hardware, n, strings);
    tray.into(part([0, -2.5, 2.4]), mats);
    anchors.bridge = new THREE.Vector3(0, spec.bridge === "tom" ? -0.8 : -0.4, 0.5);
  }

  /* knobs and such */
  if (spec.controls?.length) {
    const tray = new Tray();
    const mid = new THREE.Vector3();
    for (const c of spec.controls) {
      mid.add(new THREE.Vector3(c.x, c.y, 0.3));
      if (c.kind === "knob") {
        tray.add(peg(0.4, 0.5, 24, 0.34), c.color, spec.coat === "matte" ? "matte" : "plastic", at(c.x, c.y, 0.3));
        tray.add(new THREE.BoxGeometry(0.05, 0.3, 0.02), "#f3eee2", "plastic", at(c.x, c.y + 0.18, 0.555));
      } else if (c.kind === "switch") {
        tray.add(peg(0.24, 0.08), c.color, "metal", at(c.x, c.y, 0.05));
        tray.add(new THREE.CylinderGeometry(0.09, 0.06, 0.65, 10).rotateX(Math.PI / 2 - 0.35), c.color, "metal", at(c.x, c.y + 0.1, 0.36));
      } else if (c.kind === "button") {
        tray.add(peg(0.32, 0.12, 24), "#1a1a1a", "metal", at(c.x, c.y, 0.06));
        tray.add(peg(0.2, 0.12, 24), c.color, "plastic", at(c.x, c.y, 0.14));
      } else if (c.kind === "bar") {
        // a whammy bar, or half of one
        tray.add(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 10).rotateZ(-0.35), c.color, "metal", at(c.x, c.y, 0.85));
      } else {
        tray.add(peg(0.36, 0.08, 24), c.color, "metal", at(c.x, c.y, 0.05));
        tray.add(peg(0.17, 0.1, 16), "#060606", "matte", at(c.x, c.y, 0.06));
      }
    }
    tray.into(part([3, -0.5, 2.6]), mats);
    anchors.controls = mid.divideScalar(spec.controls.length);
  }

  return {
    model, top, bottom, halfWidth, anchors, strings, boardEnd, uAmp, uTime,
    frets: neck?.frets ?? 0,
    explode: (t) => flights.forEach((f) => f.group.position.copy(f.to).multiplyScalar(t)),
    repaint: (d) => paints.forEach((p) => p.draw(d)),
    dispose: () => {
      model.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      owned.forEach((o) => o.dispose());
    },
  };
}

function stringGeometry(lines: StringLine[], ends: THREE.Vector3[], bass: boolean, tail: number) {
  const pos: number[] = [], nor: number[] = [], id: number[] = [], bow: number[] = [];
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number, i: number, segs: number, live: boolean) => {
    const dir = b.clone().sub(a).normalize();
    const u = new THREE.Vector3(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
    const w = u.clone().cross(dir);
    const ring = (s: number, k: number) => {
      const ang = (k / 5) * Math.PI * 2;
      const o = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang));
      const p = a.clone().lerp(b, s / segs).addScaledVector(o, r);
      pos.push(p.x, p.y, p.z);
      nor.push(o.x, o.y, o.z);
      id.push(i);
      bow.push(live ? Math.sin((Math.PI * s) / segs) : 0);
    };
    for (let s = 0; s < segs; s++)
      for (let k = 0; k < 5; k++) {
        ring(s, k); ring(s, k + 1); ring(s + 1, k);
        ring(s, k + 1); ring(s + 1, k + 1); ring(s + 1, k);
      }
  };
  lines.forEach((l, i) => {
    const t = i / (lines.length - 1);
    const r = (bass ? 0.055 : 0.03) - t * (bass ? 0.025 : 0.018);
    tube(l.saddle, l.nut, r, i, 20, true);
    if (ends[i]) tube(l.nut, ends[i], r, i, 1, false);
    tube(l.saddle.clone().add(new THREE.Vector3(0, -tail, -0.3)), l.saddle, r, i, 1, false);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aString", new THREE.Float32BufferAttribute(id, 1));
  g.setAttribute("aBow", new THREE.Float32BufferAttribute(bow, 1));
  return g;
}

function addPickup(tray: Tray, p: PickupSpec, n: number, hardware: string) {
  const rot = ((p.slant ?? 0) * Math.PI) / 180;
  const m = (x: number, y: number, z: number) => new THREE.Matrix4().makeRotationZ(rot).multiply(at(x, y, z)).premultiply(at(0, p.y, 0));
  const w = n === 7 ? 3.15 : n === 4 ? 3.6 : 2.72;
  const span = n === 7 ? 2.3 : n === 4 ? 2.2 : 1.96;
  const poles = (y: number, z: number, color: string, r = 0.09) => {
    for (let i = 0; i < n; i++) tray.add(peg(r, 0.06, 12), color, "metal", m(-span / 2 + (span * i) / (n - 1), y, z));
  };
  if (p.ring) {
    tray.add(block(w + 0.8, 1.85, 0.2, 0.06), p.ring, "plastic", m(0, 0, 0.09));
    for (const x of [-1, 1]) for (const y of [-1, 1]) tray.add(peg(0.06, 0.03, 8), hardware, "metal", m((x * (w + 0.55)) / 2, y * 0.78, 0.2));
  }
  if (p.kind === "humbucker") {
    tray.add(block(w + 0.1, 1.5, 0.2), "#101010", "matte", m(0, 0, 0.16));
    for (const y of [-0.36, 0.36]) {
      tray.add(block(w, 0.68, 0.3, 0.13), p.color, "plastic", m(0, y, 0.26));
      poles(y, 0.42, "#c9c6bf");
    }
  } else if (p.kind === "covered") {
    tray.add(block(w, 1.46, 0.42, 0.12), p.color, "metal", m(0, 0, 0.22));
    poles(0.36, 0.44, "#b9b5ab", 0.07);
  } else if (p.kind === "active") {
    tray.add(block(w, 1.48, 0.42, 0.08), p.color, "matte", m(0, 0, 0.22));
  } else if (p.kind === "single") {
    tray.add(block(3.1, 0.72, 0.4, 0.3), p.color, "plastic", m(0, 0, 0.2));
    poles(0, 0.41, "#c9c6bf");
  } else {
    tray.add(new THREE.CylinderGeometry(0.5, 0.56, 0.3, 28).rotateX(Math.PI / 2).scale(3.1, 1, 1), p.color, "matte", m(0, 0, 0.12));
    tray.add(block(2.7, 0.5, 0.2, 0.2), "#050505", "plastic", m(0, 0, 0.32));
  }
}

function addBridge(tray: Tray, kind: NonNullable<GuitarSpec["bridge"]>, color: string, n: number, lines: StringLine[]) {
  const xs = lines.length ? lines.map((l) => [l.saddle.x, l.saddle.y] as const) : Array.from({ length: n }, (_, i) => [-1.03 + (2.06 * i) / (n - 1), 0] as const);
  const saddles = (w: number, h: number, dy: number, z = 0.48) => {
    for (const [x, y] of xs) tray.add(block(w, h, 0.3, 0.06), color, "metal", at(x, y + dy, z));
  };
  const span = xs[xs.length - 1][0] * 2;
  if (kind === "hardtail") {
    if (n === 7) for (const [x, y] of xs) tray.add(block(0.36, 1.7, 0.24, 0.04), color, "metal", at(x, y - 0.4, 0.12));
    else tray.add(block(span + 0.75, 1.75, 0.16, 0.05), color, "metal", at(0, -0.4, 0.08));
    saddles(0.3, 0.8, -0.2, 0.42);
  } else if (kind === "bass") {
    tray.add(block(3.1, 2.3, 0.16, 0.05), color, "metal", at(0, -0.8, 0.08));
    saddles(0.5, 1.0, -0.2, 0.42);
  } else if (kind === "tom") {
    tray.add(block(3.3, 0.48, 0.3, 0.12), color, "metal", at(0, 0, 0.4));
    for (const [x] of xs) tray.add(new THREE.BoxGeometry(0.16, 0.34, 0.14), color, "metal", at(x, 0, 0.58));
    tray.add(block(4.0, 0.55, 0.42, 0.18), color, "metal", at(0, -1.7, 0.42));
    for (const s of [-1, 1]) {
      tray.add(peg(0.22, 0.6), color, "metal", at(s * 1.45, 0, 0.2));
      tray.add(peg(0.3, 0.66), color, "metal", at(s * 1.78, -1.7, 0.3));
    }
  } else if (kind === "floyd") {
    tray.add(block(3.4, 1.0, 0.2, 0.08), color, "metal", at(0, 0.25, 0.22));
    saddles(0.34, 1.5, -0.35, 0.42);
    tray.add(block(2.9, 0.5, 0.36, 0.1), color, "metal", at(0, -1.35, 0.42));
    for (const [x] of xs) tray.add(peg(0.12, 0.3, 12), "#2a2a2a", "metal", at(x, -1.35, 0.68));
    for (const s of [-1, 1]) tray.add(peg(0.22, 0.4), color, "metal", at(s * 1.45, 0.62, 0.2));
  } else if (kind === "trem") {
    tray.add(block(2.9, 1.5, 0.12, 0.04), color, "metal", at(0, -0.3, 0.2));
    saddles(0.38, 0.75, -0.12, 0.42);
  } else if (kind === "headless") {
    tray.add(block(2.8, 2.3, 0.24, 0.05), color, "metal", at(0, -0.6, 0.14));
    for (const [x, y] of xs) {
      tray.add(block(0.32, 1.7, 0.36, 0.05), color, "metal", at(x, y - 0.45, 0.4));
      tray.add(peg(0.09, 0.08, 10), "#d9b25a", "metal", at(x, y - 0.1, 0.6));
      tray.add(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 12), color, "metal", at(x, y - 1.95, 0.34));
    }
  } else if (kind === "pinned") {
    const wing: Pt[] = [[-3.2, 0.1], [-1.6, 0.42], [0, 0.45], [1.6, 0.42], [3.2, 0.1], [2.6, -0.5], [1.4, -1.15], [0, -1.2], [-1.4, -1.15], [-2.6, -0.5]];
    const o = trace(wing);
    const g = slab(o, boundsOf(o), 0.36, 0.08);
    g.translate(0, 0, 0.36);
    tray.add(g, color, "matte");
    tray.add(block(2.7, 0.12, 0.34, 0.04), "#eee7d6", "plastic", at(0, 0, 0.45));
    for (const [x] of xs) tray.add(peg(0.1, 0.14, 10), "#eee7d6", "plastic", at(x, -0.65, 0.4));
  } else {
    tray.add(block(6.4, 1.0, 0.28, 0.1), color, "matte", at(0, -0.3, 0.14));
    tray.add(block(2.9, 1.15, 0.42, 0.06), color, "matte", at(0, -0.3, 0.2));
    tray.add(block(2.6, 0.13, 0.4, 0.04), "#eee7d6", "plastic", at(0, 0, 0.46));
    tray.add(block(2.5, 0.35, 0.1, 0.04), "#eee7d6", "plastic", at(0, -0.6, 0.42));
  }
}
