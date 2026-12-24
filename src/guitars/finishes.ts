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

function quilt({ ctx, box, rnd }: Paint, light: string, dark: string, amount = 1) {
  ctx.save();
  ctx.lineCap = "round";
  for (let y = box.y; y < box.y + box.h; y += 0.42) {
    for (let x = box.x - 1; x < box.x + box.w; ) {
      const w = 0.9 + rnd() * 1.5;
      const yy = y + rnd() * 0.5;
      const lift = 0.16 + rnd() * 0.3;
      for (const [color, dy] of [[light, 0], [dark, -0.17]] as const) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = (0.12 + rnd() * 0.2) * amount;
        ctx.lineWidth = 0.1 + rnd() * 0.16;
        ctx.beginPath();
        ctx.moveTo(x, yy + dy);
        ctx.quadraticCurveTo(x + w / 2, yy + dy + lift, x + w, yy + dy);
        ctx.stroke();
      }
      x += w * 0.85;
    }
  }
  ctx.restore();
}

function grain({ ctx, box, rnd }: Paint, dark: string, amount = 1, wobble = 0.25) {
  ctx.save();
  ctx.strokeStyle = dark;
  for (let x = box.x; x < box.x + box.w; x += 0.09 + rnd() * 0.14) {
    ctx.globalAlpha = (0.05 + rnd() * 0.22) * amount;
    ctx.lineWidth = 0.02 + rnd() * 0.05;
    ctx.beginPath();
    let xx = x;
    ctx.moveTo(xx, box.y);
    for (let y = box.y; y < box.y + box.h; y += 1.6) {
      const next = xx + (rnd() - 0.5) * wobble;
      ctx.bezierCurveTo(xx, y + 0.6, next, y + 1, next, y + 1.6);
      xx = next;
    }
    ctx.stroke();
  }
  ctx.restore();
}

export const solid = (color: string): Finish => (p) => flood(p, color);

export const bound = (color: string, trim: string, width?: number): Finish => (p) => {
  flood(p, color);
  binding(p, trim, width);
};

export const wood = (base: string, dark: string, edge?: string): Finish => (p) => {
  flood(p, base);
  grain(p, dark, 1.4, 0.5);
  if (edge) burst(p, edge, 1.6, 0.5);
};

export const quilted = (o: { mid: string; light: string; dark: string; edge: string; reach: number; trim?: string }): Finish => (p) => {
  flood(p, o.mid);
  quilt(p, o.light, o.dark, 1.5);
  burst(p, o.edge, o.reach);
  quilt(p, o.light, o.dark, 0.35);
  if (o.trim) binding(p, o.trim);
};

export const sunburst: Finish = (p) => {
  const g = p.ctx.createRadialGradient(0, 1, 1, 0, 1, 8);
  g.addColorStop(0, "#e09a3a");
  g.addColorStop(0.6, "#a8551c");
  g.addColorStop(1, "#4a2210");
  flood(p, g);
  grain(p, "#3a1a08", 0.6);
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
  flood(p, "#ee6a22");
  grain(p, "#b84310", 0.7);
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
  flood(p, "#c65f3c");
  grain(p, "#7a2d18", 0.5);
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
  flood(p, g);
  grain(p, "#0c2a2a", 0.4, 0.15);
  binding(p, trim, 0.16);
};

/** wood tones for the sticks, each with grain that follows its own lean */
export const sticks: Finish = (p) => {
  const { ctx, rnd } = p;
  flood(p, "#a8661f");
  for (const s of DECO_STICKS) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((s.lean * Math.PI) / 180);
    ctx.beginPath();
    ctx.rect(-s.width / 2, -0.05, s.width, s.length + 0.1);
    ctx.clip();
    ctx.fillStyle = `hsl(${30 + s.tone * 5} ${62 + s.tone * 8}% ${44 + s.tone * 17}%)`;
    ctx.fillRect(-1, -1, 2, s.length + 2);
    grain({ ...p, rnd, box: { x: -0.5, y: -0.2, w: 1, h: s.length + 0.4 } }, "#6b3a0e", 1.7, 0.12);
    ctx.strokeStyle = "#5a300c";
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.05;
    ctx.strokeRect(-s.width / 2, 0, s.width, s.length);
    ctx.restore();
  }
};
