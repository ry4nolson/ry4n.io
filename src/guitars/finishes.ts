/* paint jobs. each one draws the front of a guitar on a 2d canvas, in inches, y up. */
import { DECO_STICKS } from "./outlines";

export interface Paint {
  ctx: CanvasRenderingContext2D;
  /** the outline of whatever is getting painted */
  edge: Path2D;
  box: { x: number; y: number; w: number; h: number };
  rnd: () => number;
}

export type Finish = (p: Paint) => void;

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flood = ({ ctx, box }: Paint, fill: string | CanvasGradient) => {
  ctx.fillStyle = fill;
  ctx.fillRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2);
};

/** darkens in from the outline, the way a spray gun does */
function burst({ ctx, edge }: Paint, color: string, width: number, strength = 1) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineJoin = "round";
  const steps = 26;
  for (let i = 1; i <= steps; i++) {
    ctx.globalAlpha = 0.13 * strength;
    ctx.lineWidth = (width * 2 * i) / steps;
    ctx.stroke(edge);
  }
  ctx.restore();
}

function binding({ ctx, edge }: Paint, color: string, width = 0.2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2;
  ctx.stroke(edge);
}

/* ---------- wood, one pixel at a time ---------- */

const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** smooth bumps, 0 to 1 */
export function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** a canvas, whether or not there's a page to make one on */
export const blank = () => (typeof document === "undefined" ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement("canvas"));

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** fill the box by asking what color every point is. dark at 0, base at 0.5, light at 1 */
function figure({ ctx, box }: Pick<Paint, "ctx" | "box">, [dark, base, light]: string[], shade: (x: number, y: number) => number, ppi = 44) {
  ppi = Math.min(ppi, ctx.getTransform().a || ppi); // no point drawing more than it'll show
  const w = Math.ceil(box.w * ppi);
  const h = Math.ceil(box.h * ppi);
  const c = blank();
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  const [d, m, l] = [rgb(dark), rgb(base), rgb(light)];
  for (let j = 0, k = 0; j < h; j++) {
    const y = box.y + box.h - j / ppi;
    for (let i = 0; i < w; i++, k += 4) {
      const t = Math.min(1, Math.max(0, shade(box.x + i / ppi, y))) * 2;
      const [p, q, f] = t < 1 ? [d, m, t] : [m, l, t - 1];
      img.data[k] = p[0] + (q[0] - p[0]) * f;
      img.data[k + 1] = p[1] + (q[1] - p[1]) * f;
      img.data[k + 2] = p[2] + (q[2] - p[2]) * f;
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  ctx.save();
  ctx.translate(box.x, box.y + box.h);
  ctx.scale(1, -1);
  ctx.drawImage(c, 0, 0, w / ppi, h / ppi);
  ctx.restore();
}

/** quilted maple. rows of pillows that wander and run into each other */
const quiltShade = (x: number, y: number) => {
  const drift = noise(x * 0.55 + 7, y * 0.5) * 2.3 + noise(x * 1.7, y * 0.9 + 40) * 0.55;
  const row = y * 1.35 + drift;
  const pillow = Math.pow(Math.abs(Math.sin(row * Math.PI)), 0.55);
  const lit = row - Math.floor(row);
  const breakup = noise(x * 0.8 + 90, y * 1.5);
  return 0.02 + pillow * 0.55 + (0.5 - lit) * 0.6 * pillow + (breakup - 0.5) * 0.6 + (noise(x * 26, y * 1.6) - 0.5) * 0.09;
};

/** straight-ish grain with darker growth lines and pores */
const grainShade = (seed: number) => (x: number, y: number) => {
  const wander = noise(x * 0.35 + seed, y * 0.09) * 2.6 + noise(x * 1.1, y * 0.22 + seed) * 0.5;
  const ring = Math.sin((x * 1.5 + wander) * 4.2);
  const streak = noise(x * 13 + wander * 2, y * 0.35 + seed);
  const pore = noise(x * 38, y * 1.7) > 0.8 ? -0.13 : 0;
  return 0.5 + ring * 0.13 + (streak - 0.5) * 0.42 + pore;
};

const mix = (a: string, b: string, t: number) => {
  const p = rgb(a), q = rgb(b);
  return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

function grain(p: Pick<Paint, "ctx" | "box">, base: string, dark: string, seed = 3) {
  figure(p, [mix(base, dark, 0.75), base, mix(base, "#fff2d8", 0.22)], grainShade(seed));
}

/** near-white grain that gets multiplied by a color. for necks and fretboards */
export function grainSheet(kind: "neck" | "board") {
  const c = blank();
  c.width = 256;
  c.height = 2048;
  const ctx = c.getContext("2d")!;
  ctx.setTransform(64, 0, 0, -64, 128, 2048);
  const box = { x: -2, y: 0, w: 4, h: 32 };
  if (kind === "neck") figure({ ctx, box }, ["#a88a6c", "#efe2d2", "#ffffff"], (x, y) => 0.32 + grainShade(12)(x, y) * 0.6, 64);
  else figure({ ctx, box }, ["#4a3f3a", "#c9beb6", "#ffffff"], (x, y) => {
    const s = grainShade(31)(x * 1.6, y);
    return s + (noise(x * 55, y * 2.6) > 0.72 ? -0.28 : 0.08);
  }, 64);
  return c;
}

export const solid = (color: string): Finish => (p) => flood(p, color);

export const bound = (color: string, trim: string, width?: number): Finish => (p) => {
  flood(p, color);
  binding(p, trim, width);
};

export const wood = (base: string, dark: string, edge?: string): Finish => (p) => {
  grain(p, base, dark);
  if (edge) burst(p, edge, 1.6, 0.5);
};

export const quilted = (o: { mid: string; light: string; dark: string; edge: string; reach: number; trim?: string }): Finish => (p) => {
  figure(p, [o.dark, o.mid, o.light], quiltShade);
  burst(p, o.edge, o.reach, 0.8);
  if (o.trim) binding(p, o.trim);
};

export const sunburst: Finish = (p) => {
  grain(p, "#c47a2a", "#6a3210", 8);
  burst(p, "#7a3510", 4.6, 0.35);
  burst(p, "#140b07", 2.4, 1.3);
};

export const bullseye: Finish = (p) => {
  flood(p, "#f4f1e8");
  const { ctx } = p;
  ctx.fillStyle = "#121212";
  for (const [r0, r1] of [[0, 1.55], [2.45, 3.35], [4.4, 5.35], [6.5, 7.5], [8.7, 9.7], [10.9, 11.9]]) {
    ctx.beginPath();
    ctx.arc(0, 0.9, r1, 0, 7);
    if (r0) ctx.arc(0, 0.9, r0, 0, 7, true);
    ctx.fill();
  }
  binding(p, "#f4f1e8", 0.22);
};

export const diamond: Finish = (p) => {
  flood(p, "#121212");
  binding(p, "#f4f1e8", 0.14);
  const { ctx } = p;
  ctx.fillStyle = "#e9e4d6";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.06, 1.3);
    ctx.lineTo(s * 0.5, 2.6);
    ctx.lineTo(s * 0.06, 3.9);
    ctx.fill();
  }
};

/** the texas beard company baritone. engraved, then dyed with food coloring */
export const texasBeard: Finish = (p) => {
  const { ctx, box } = p;
  grain(p, "#ea6820", "#b84310", 21);
  ctx.save();
  ctx.fillStyle = "#33180c";
  ctx.font = "800 0.62px 'Arial Narrow', 'Bricolage Grotesque', sans-serif";
  ctx.textBaseline = "middle";
  let col = 0;
  for (let x = box.x; x < box.x + box.w + 1; x += 0.82, col++) {
    for (let y = box.y - 3 - (col % 3) * 1.9; y < box.y + box.h + 3; y += 5.6) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 2);
      ctx.scale(1, -1);
      ctx.fillText("TEXAS BEARD CO.", 0, 0, 4.4);
      ctx.beginPath();
      ctx.arc(4.98, 0, 0.33, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  // f-hole
  ctx.fillStyle = "#140a05";
  ctx.beginPath();
  ctx.moveTo(-3.6, 1.0);
  ctx.quadraticCurveTo(-3.0, 3.4, -2.9, 4.8);
  ctx.quadraticCurveTo(-3.5, 3.2, -3.75, 1.0);
  ctx.fill();
};

/** the printed tele. rings, and orange wherever two of them cross */
export const printedTele: Finish = (p) => {
  const { ctx } = p;
  flood(p, "#f2d21f");
  const r = 4.15;
  const rows = [12.6, 7.1, 1.6, -3.9, -9.4];
  for (const s of [-1, 1]) {
    for (let i = 0; i < rows.length - 1; i++) {
      ctx.save();
      for (const y of [rows[i], rows[i + 1]]) {
        const c = new Path2D();
        c.arc(s * 5.3, y, r, 0, 7);
        ctx.clip(c);
      }
      ctx.fillStyle = "#f5821f";
      ctx.fillRect(-9, -12, 18, 30);
      ctx.restore();
    }
    for (const y of rows) {
      ctx.beginPath();
      ctx.arc(s * 5.3, y, r, 0, 7);
      ctx.strokeStyle = "#58aee0";
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.strokeStyle = "#151515";
      ctx.lineWidth = 0.46;
      ctx.stroke();
    }
  }
  binding(p, "#58aee0", 0.16);
};

/** dish soap masks the paint, so every color ends up as a web of thin lines */
export const splatter: Finish = (p) => {
  const { ctx, box, rnd } = p;
  flood(p, "#150a08");
  ctx.save();
  ctx.lineCap = "round";
  const area = box.w * box.h;
  for (const [color, n, w] of [["#b8121b", 4.6, 0.13], ["#d92c1a", 1.8, 0.09], ["#150a08", 2.2, 0.12], ["#f0801c", 2.0, 0.06], ["#150a08", 0.8, 0.09], ["#ffb52a", 1.0, 0.04]] as const) {
    ctx.strokeStyle = color;
    for (let i = 0; i < area * n; i++) {
      const x = box.x + rnd() * box.w;
      const y = box.y + rnd() * box.h;
      const a = rnd() * Math.PI * 2;
      const l = 0.5 + rnd() * 2.2;
      ctx.lineWidth = w * (0.4 + rnd() * 1.1);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (Math.cos(a) * l) / 2 + (rnd() - 0.5) * 0.9, y + (Math.sin(a) * l) / 2 + (rnd() - 0.5) * 0.9, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  }
  ctx.restore();
};

export const burl: Finish = (p) => {
  const { ctx, box, rnd } = p;
  flood(p, "#6a2f96");
  const tones = ["#3c1360", "#8b45b8", "#b27bc9", "#4d1a78", "#c79a8e", "#2b0c47"];
  ctx.save();
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
    ctx.globalAlpha = 0.08 + rnd() * 0.22;
    ctx.beginPath();
    ctx.ellipse(box.x + rnd() * box.w, box.y + rnd() * box.h, 0.08 + rnd() * 0.75, 0.05 + rnd() * 0.3, rnd() * 3, 0, 7);
    ctx.fill();
  }
  // the knots
  for (let i = 0; i < 46; i++) {
    const x = box.x + rnd() * box.w;
    const y = box.y + rnd() * box.h;
    for (let k = 0; k < 24; k++) {
      ctx.fillStyle = rnd() > 0.4 ? "#2a0a30" : "#d9a679";
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x + (rnd() - 0.5) * 0.8, y + (rnd() - 0.5) * 0.8, 0.02 + rnd() * 0.07, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
  binding(p, "#b98a5e", 0.09);
};

function weave({ ctx, box, rnd }: Paint, light: string, dark: string, amount = 1) {
  ctx.save();
  const s = 0.13;
  let row = 0;
  for (let y = box.y; y < box.y + box.h; y += s, row++) {
    for (let x = box.x + (row % 2 ? s : 0); x < box.x + box.w; x += s * 2) {
      ctx.globalAlpha = (0.2 + rnd() * 0.3) * amount;
      ctx.fillStyle = light;
      ctx.fillRect(x, y, s * 0.9, s * 0.8);
      ctx.fillStyle = dark;
      ctx.fillRect(x + s, y, s * 0.9, s * 0.8);
    }
  }
  ctx.restore();
}

export const fabric: Finish = (p) => {
  flood(p, "#e2481a");
  weave(p, "#ff7434", "#a82a0c");
  p.ctx.globalAlpha = 0.3;
  p.ctx.fillStyle = "#8f2208";
  for (const x of [-2.2, 1.5]) p.ctx.fillRect(x, p.box.y, 0.06, p.box.h);
  p.ctx.globalAlpha = 1;
};

/** the back of the headless, where you can see what went in the resin */
export const scraps: Finish = (p) => {
  const { ctx, box, rnd } = p;
  flood(p, "#c9461f");
  const tones = ["#1d1412", "#d9b48a", "#b3201c", "#e8642a", "#7a2a18", "#2a1a16", "#e0c39a", "#8f1414"];
  for (let i = 0; i < 190; i++) {
    ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
    ctx.globalAlpha = 0.75;
    const x = box.x + rnd() * box.w;
    const y = box.y + rnd() * box.h;
    const r = 0.25 + rnd() * 0.8;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const q = r * (0.5 + rnd() * 0.7);
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 1.5);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  weave(p, "#ffb27a", "#200c08", 0.3);
};

export const worn: Finish = (p) => {
  const { ctx, rnd } = p;
  grain(p, "#c65f3c", "#7a2d18", 17);
  ctx.save();
  // what's left of the flat black
  const patches = [
    [-3.6, 6.4, 1.1, 2.4], [-2.9, 2.6, 1.5, 2.6], [0.4, 5.0, 2.4, 0.9], [2.9, 4.2, 0.9, 2.6], [0, -4.6, 5.2, 1.9], [-4.6, -2.3, 1.4, 2.2],
    [4.9, -2.6, 1.0, 1.7], [2.7, 1.1, 0.8, 1.5], [-1, 0.4, 0.8, 1.3], [3.6, 8.0, 0.5, 1.1],
  ];
  for (const [x, y, rx, ry] of patches) {
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = "#17120f";
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.ellipse(x + (rnd() - 0.5) * rx * 0.7, y + (rnd() - 0.5) * ry * 0.7, rx * (0.45 + rnd() * 0.45), ry * (0.45 + rnd() * 0.45), (rnd() - 0.5) * 0.5, 0, 7);
      ctx.fill();
    }
  }
  // sandpaper
  ctx.strokeStyle = "#d9805a";
  for (let i = 0; i < 500; i++) {
    ctx.globalAlpha = 0.1;
    ctx.lineWidth = 0.02;
    const x = p.box.x + rnd() * p.box.w;
    const y = p.box.y + rnd() * p.box.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.3 + rnd(), y + (rnd() - 0.5) * 0.7);
    ctx.stroke();
  }
  ctx.restore();
  burst(p, "#17120f", 1.0, 1.5);
};

export const batwing: Finish = (p) => {
  const { ctx } = p;
  flood(p, "#0d0d0e");
  ctx.fillStyle = "#b3161c";
  for (const s of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(s * 4.0, 11);
    ctx.quadraticCurveTo(s * 3.7, 8.4, s * 2.6, 8.0);
    ctx.quadraticCurveTo(s * 4.8, 7.2, s * 5.2, 4.6);
    ctx.lineTo(s * 7, 4.6);
    ctx.lineTo(s * 7, 11);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 6.2, 3);
    ctx.lineTo(s * 4.3, 1.9);
    ctx.quadraticCurveTo(s * 5.0, 0.6, s * 5.9, -1.2);
    ctx.quadraticCurveTo(s * 7.4, -3.8, s * 8.5, -7.6);
    ctx.lineTo(s * 10, -7.6);
    ctx.lineTo(s * 10, 3);
    ctx.fill();
  }
  // the inside of the notch, where the red wraps around
  ctx.strokeStyle = "#b3161c";
  ctx.lineWidth = 0.3;
  for (const s of [1, -1]) {
    ctx.beginPath();
    ctx.arc(s * 5.2, 3.5, 1.45, 0, 7);
    ctx.stroke();
  }
};

export const redStripe: Finish = (p) => {
  flood(p, "#0d0d0e");
  const { ctx } = p;
  ctx.save();
  ctx.strokeStyle = "#9c1420";
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(1.6, 6.8);
  ctx.quadraticCurveTo(2.2, 6.2, 1.8, 5.2);
  ctx.quadraticCurveTo(1.35, 3.8, 2.15, 1.6);
  ctx.stroke();
  ctx.restore();
};

/** the donor body. two filament colors that don't know about each other */
export const donor: Finish = (p) => {
  flood(p, "#ef7d14");
  const { ctx } = p;
  ctx.fillStyle = "#121110";
  for (const poly of [
    [[-1.0, 5.6], [0.8, 6.8], [1.6, 5.2], [3.4, 5.6], [3.8, 3.6], [2.4, 2.4], [1.2, 3.0], [-0.4, 1.8], [-1.8, 2.8], [-0.7, 4.0]],
    [[-3.0, 0.4], [-1.2, 0.0], [0.4, 1.0], [2.2, -0.4], [1.8, -2.2], [-0.4, -3.2], [-1.0, -2.2], [-2.8, -2.4], [-3.4, -4.4], [-6.2, -3.4], [-4.4, -1.4]],
    [[3.6, -4.8], [4.4, -2.6], [6.2, -1.8], [8, -2.4], [7, -6]],
    [[2.4, 8.0], [3.6, 7.2], [4.8, 7.8], [4.4, 10.6], [3, 10.6]],
    [[4.2, 1.4], [5.6, 2.4], [7.4, 1.6], [7.2, 0], [5.2, 0]],
  ]) {
    ctx.beginPath();
    for (const [x, y] of poly) ctx.lineTo(x, y);
    ctx.fill();
  }
  // layer lines
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = "#000";
  for (let y = p.box.y; y < p.box.y + p.box.h; y += 0.14) ctx.fillRect(p.box.x, y, p.box.w, 0.05);
  ctx.globalAlpha = 1;
};

export const fade = (top: string, bottom: string, trim: string): Finish => (p) => {
  const g = p.ctx.createLinearGradient(0, 4.5, 0, -2);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  grain(p, "#c9c9c4", "#6f706c", 5);
  p.ctx.save();
  p.ctx.globalAlpha = 0.86;
  flood(p, g);
  p.ctx.restore();
  binding(p, trim, 0.16);
};

/** wood tones for the sticks, each with grain that follows its own lean */
export const sticks: Finish = (p) => {
  const { ctx } = p;
  flood(p, "#a8661f");
  DECO_STICKS.forEach((s, i) => {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((s.lean * Math.PI) / 180);
    ctx.beginPath();
    ctx.rect(-s.width / 2, -0.05, s.width, s.length + 0.1);
    ctx.clip();
    const base = mix("#a5631f", "#d9a05a", s.tone);
    grain({ ctx, box: { x: -0.5, y: -0.1, w: 1, h: s.length + 0.2 } }, base, "#6b3a0e", i * 9 + 2);
    ctx.strokeStyle = "#5a300c";
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.05;
    ctx.strokeRect(-s.width / 2, 0, s.width, s.length);
    ctx.restore();
  });
};

const STRIP = 14;
/** a neck-through from behind: the neck wood runs all the way down the middle */
export const through = (wings: string, neck: string, stripe: string): Finish => (p) => {
  grain(p, wings, mix(wings, "#1a0a04", 0.7), 6);
  const strip = (w: number, base: string, seed: number) =>
    grain({ ctx: p.ctx, box: { x: -w / 2, y: p.box.y - 0.1, w, h: p.box.h + 0.2 } }, base, mix(base, "#1a0a04", 0.7), seed);
  strip(2.56, stripe, 2);
  strip(2.3, neck, STRIP);
};

export const neckStrip = (base: string): Finish => (p) => grain(p, base, mix(base, "#1a0a04", 0.7), STRIP);
