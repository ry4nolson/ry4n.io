/* a built guitar, flattened into plain arrays so a worker can hand it over without freezing the page.
   pack() is the worker's end, unpack() turns it back into something three.js can draw. */
import * as THREE from "three";
import { outlineOf, type Outline } from "./bump";
import { drawDent, type Dent } from "./dents";
import { grainSheet, blank } from "./finishes";
import { buildGuitar, sharedMaterials, stringMaterial, woodSheets, type GuitarSpec, type Painted, type RawGuitar, type StringLine, type Stuff } from "./build";

type Picture = ImageBitmap | HTMLCanvasElement;
type P3 = [number, number, number];

type Skin =
  | { is: "shared"; stuff: Stuff }
  | { is: "strings"; color: number }
  /** art is which painting, or which sheet of wood */
  | { is: "coat"; art: number | "neck" | "board" | null; color: number; roughness: number; clearcoat: number; clearcoatRoughness: number; side: THREE.Side; bump: number | null };

interface Piece {
  name: string;
  attributes: { name: string; size: number; array: Float32Array }[];
  index: Uint16Array | Uint32Array;
  groups: { start: number; count: number; materialIndex?: number }[];
  skins: Skin[];
  many: boolean;
  cast: boolean;
  receive: boolean;
}

export interface Packed {
  parts: { to: P3; spin: number; pieces: Piece[] }[];
  far: Piece[] | null;
  art: Picture[];
  face: RawGuitar["face"];
  outline: Outline;
  top: number; bottom: number; hang: number; halfWidth: number; frets: number; boardEnd: number;
  anchors: Record<string, P3>;
  strings: { saddle: P3; nut: P3 }[];
}

export interface BuiltGuitar extends Pick<Packed, "top" | "bottom" | "hang" | "halfWidth" | "frets" | "boardEnd" | "outline" | "face"> {
  model: THREE.Group;
  /** the same guitar for when it's an inch tall */
  far: THREE.Group | null;
  /** named spots you can fly to */
  anchors: Record<string, THREE.Vector3>;
  strings: StringLine[];
  uAmp: { value: number[] };
  uTime: { value: number };
  /** 0 is a guitar, 1 is a pile of parts */
  explode: (t: number) => void;
  /** pickups, knobs and strings throw shadows too. only worth it up close */
  detail: (on: boolean) => void;
  /** swap in a sharper paint job. nothing puts the first one back */
  wear: (art: Picture[] | null) => void;
  /** chip the paint. it stays chipped, sharp copy too, till you mend it */
  dent: (d: Dent) => void;
  mend: () => void;
  dispose: () => void;
}

/* ---------- the worker's end ---------- */

function skin(mat: THREE.Material, name: string, paints: Painted[]): Skin {
  const stuff = Object.entries(sharedMaterials()).find(([, m]) => m === mat);
  if (stuff) return { is: "shared", stuff: stuff[0] as Stuff };
  const m = mat as THREE.MeshPhysicalMaterial;
  if (name === "strings") return { is: "strings", color: m.color.getHex() };
  const wood = woodSheets();
  const art = !m.map ? null : m.map === wood.neck ? "neck" : m.map === wood.board ? "board" : paints.findIndex((p) => p.texture === m.map);
  return {
    is: "coat", art, color: m.color.getHex(), roughness: m.roughness, clearcoat: m.clearcoat, clearcoatRoughness: m.clearcoatRoughness, side: m.side,
    bump: m.bumpMap ? m.bumpScale : null,
  };
}

function piece(mesh: THREE.Mesh, paints: Painted[]): Piece {
  const g = mesh.geometry;
  return {
    name: mesh.name,
    attributes: Object.entries(g.attributes).map(([name, a]) => ({ name, size: a.itemSize, array: a.array as Float32Array })),
    index: g.index!.array as Uint16Array,
    groups: g.groups,
    skins: [mesh.material].flat().map((m) => skin(m, mesh.name, paints)),
    many: Array.isArray(mesh.material),
    cast: mesh.castShadow,
    receive: mesh.receiveShadow,
  };
}

const meshes = (o: THREE.Object3D) => {
  const list: THREE.Mesh[] = [];
  o.traverse((x) => (x as THREE.Mesh).isMesh && list.push(x as THREE.Mesh));
  return list;
};
const flat = (v: THREE.Vector3): P3 => [v.x, v.y, v.z];

/** cell is for the far copy. 0 if you don't need one */
export function pack(spec: GuitarSpec, ppi: number, cell: number): { packed: Packed; raw: RawGuitar } {
  const raw = buildGuitar(spec, ppi);
  const { top, bottom, hang, halfWidth, frets, boardEnd, paints } = raw;
  raw.model.updateMatrixWorld(true);
  const points = meshes(raw.model).map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld).getAttribute("position").array);
  const packed: Packed = {
    face: raw.face, outline: outlineOf(points, bottom, top),
    top, bottom, hang, halfWidth, frets, boardEnd,
    parts: raw.flights.map((f) => ({ to: flat(f.to), spin: f.spin, pieces: meshes(f.group).map((m) => piece(m, paints)) })),
    far: cell ? meshes(raw.far(cell)).map((m) => piece(m, paints)) : null,
    art: paints.map((p) => p.canvas),
    anchors: Object.fromEntries(Object.entries(raw.anchors).map(([k, v]) => [k, flat(v)])),
    strings: raw.strings.map((s) => ({ saddle: flat(s.saddle), nut: flat(s.nut) })),
  };
  return { packed, raw };
}

/** everything in there that can be handed over instead of copied */
export const cargo = (p: Packed): Transferable[] => [
  ...new Set([...p.parts.flatMap((x) => x.pieces), ...(p.far ?? [])].flatMap((x) => [x.index.buffer, ...x.attributes.map((a) => a.array.buffer)])),
  ...(p.art as ImageBitmap[]),
];

/* ---------- the page's end ---------- */

const isBitmap = (i: Picture): i is ImageBitmap => typeof ImageBitmap !== "undefined" && i instanceof ImageBitmap;

/** bitmaps come over already upside down, which is how the gpu likes them */
function hangPicture(t: THREE.Texture, image: Picture) {
  t.dispose(); // three won't resize one that's already on the gpu
  t.image = image;
  t.flipY = !isBitmap(image);
  t.needsUpdate = true;
}

export function setWood(neck: Picture, board: Picture) {
  hangPicture(woodSheets().neck, neck);
  hangPicture(woodSheets().board, board);
}

/** the same thing without a worker */
export const drawWood = () => setWood(grainSheet("neck"), grainSheet("board"));

export function unpack(p: Packed): BuiltGuitar {
  const uAmp = { value: new Array(8).fill(0) as number[] };
  const uTime = { value: 0 };
  const owned: { dispose: () => void }[] = [];
  const shared = sharedMaterials();
  const art = p.art.map((image) => {
    const t = new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    hangPicture(t, image);
    owned.push(t);
    return t;
  });
  // the near and far copies wear the same paint
  const made = new Map<string, THREE.Material>();
  const material = (s: Skin) => {
    if (s.is === "shared") return shared[s.stuff];
    const key = JSON.stringify(s);
    let m = made.get(key);
    if (m) return m;
    if (s.is === "strings") m = stringMaterial(`#${s.color.toString(16).padStart(6, "0")}`, uAmp, uTime);
    else {
      const { color, roughness, clearcoat, clearcoatRoughness, side } = s;
      const map = s.art === null ? null : typeof s.art === "number" ? art[s.art] : woodSheets()[s.art];
      m = new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness, side, map, ...(s.bump === null ? {} : { bumpMap: map, bumpScale: s.bump }) });
    }
    made.set(key, m);
    owned.push(m);
    return m;
  };
  const mesh = (x: Piece) => {
    const g = new THREE.BufferGeometry();
    for (const a of x.attributes) g.setAttribute(a.name, new THREE.BufferAttribute(a.array, a.size));
    g.setIndex(new THREE.BufferAttribute(x.index, 1));
    x.groups.forEach((k) => g.addGroup(k.start, k.count, k.materialIndex));
    owned.push(g);
    const skins = x.skins.map(material);
    const m = new THREE.Mesh(g, x.many ? skins : skins[0]);
    m.name = x.name;
    m.castShadow = x.cast;
    m.receiveShadow = x.receive;
    return m;
  };
  const group = (list: Piece[]) => {
    const g = new THREE.Group();
    if (list.length) g.add(...list.map(mesh));
    return g;
  };
  const vec = (v: P3) => new THREE.Vector3(...v);

  const model = new THREE.Group();
  const flights = p.parts.map((f) => {
    const g = group(f.pieces);
    model.add(g);
    return { group: g, to: vec(f.to), spin: f.spin };
  });
  model.updateMatrixWorld(true);
  const small = Object.values(shared) as THREE.Material[];
  const { top, bottom, hang, halfWidth, frets, boardEnd } = p;
  let sharp: Picture[] | null = null;
  const { face } = p;
  const dents: Dent[] = [];
  /** the front, with the damage on it. only exists once there is some */
  let beat: HTMLCanvasElement | null = null;
  const redo = () => {
    if (!face) return;
    const clean = (sharp ?? p.art)[face.art];
    beat = null;
    if (!dents.length) return hangPicture(art[face.art], clean);
    beat = blank();
    beat.width = clean.width;
    beat.height = clean.height;
    const g = beat.getContext("2d")!;
    if (!isBitmap(clean)) g.drawImage(clean, 0, 0);
    else {
      g.setTransform(1, 0, 0, -1, 0, clean.height);
      g.drawImage(clean, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    dents.forEach((d) => drawDent(beat!, face.box, face.wood, d));
    hangPicture(art[face.art], beat);
  };

  return {
    model, top, bottom, hang, halfWidth, frets, boardEnd, uAmp, uTime, face, outline: p.outline,
    far: p.far && group(p.far),
    anchors: Object.fromEntries(Object.entries(p.anchors).map(([k, v]) => [k, vec(v)])),
    strings: p.strings.map((s) => ({ saddle: vec(s.saddle), nut: vec(s.nut) })),
    explode: (t) => flights.forEach((f) => {
      f.group.position.copy(f.to).multiplyScalar(t);
      f.group.rotation.set(f.spin * 0.12 * t, f.spin * 0.3 * t, 0);
    }),
    detail: (on) => meshes(model).forEach((m) => {
      if (small.includes(m.material as THREE.Material)) m.castShadow = m.receiveShadow = on;
      else if (m.name === "strings") m.castShadow = on;
    }),
    wear: (next) => {
      if (next === sharp) return;
      sharp = next;
      art.forEach((t, i) => hangPicture(t, (next ?? p.art)[i]));
      if (dents.length) redo();
    },
    dent: (d) => {
      if (!face) return;
      dents.push(d);
      if (dents.length > 40) dents.shift();
      if (!beat) return redo();
      drawDent(beat, face.box, face.wood, d);
      art[face.art].needsUpdate = true;
    },
    mend: () => {
      if (!dents.length) return;
      dents.length = 0;
      redo();
    },
    dispose: () => owned.forEach((o) => o.dispose()),
  };
}

/** a copy, for when the canvas is about to get painted over */
export const copyOf = (from: HTMLCanvasElement) => {
  const c = blank();
  c.width = from.width;
  c.height = from.height;
  c.getContext("2d")!.drawImage(from, 0, 0);
  return c;
};
