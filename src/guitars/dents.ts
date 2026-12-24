/* what a hit does to the paint. */
import { seeded } from "./finishes";

export interface Dent {
  /** on the guitar, in inches */
  x: number;
  y: number;
  /** 0 to 1 */
  hard: number;
  /** which way is in, toward the middle of the body. radians */
  inward: number;
  seed: number;
}

export interface Box { x: number; y: number; w: number; h: number }

/** a chip down to the wood, and a few cracks if it was a good one */
export function drawDent(canvas: HTMLCanvasElement, box: Box, wood: string, d: Dent) {
  const g = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  g.save();
  g.setTransform(w / box.w, 0, 0, -h / box.h, (-box.x * w) / box.w, h + (box.y * h) / box.h);
  const rnd = seeded(d.seed);
  const size = 0.32 + d.hard * 0.85;
  const chip = (cx: number, cy: number, r: number) => {
    const pts = Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2;
      const k = r * (0.55 + rnd() * 0.6);
      return [cx + Math.cos(a) * k * 0.8, cy + Math.sin(a) * k * 1.25];
    });
    const trace = (grow: number) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, cx + (x - cx) * grow, cy + (y - cy) * grow));
      g.closePath();
    };
    // primer, then wood, then a shadow where the paint's still thick
    trace(1.22);
    g.fillStyle = "#efe4d0";
    g.fill();
    trace(1);
    g.fillStyle = wood;
    g.fill();
    g.strokeStyle = "rgba(30,14,6,0.55)";
    g.lineWidth = 0.05;
    g.stroke();
    g.save();
    g.clip();
    g.strokeStyle = "rgba(60,30,10,0.35)";
    g.lineWidth = 0.035;
    for (let x = cx - r; x < cx + r; x += 0.13) {
      g.beginPath();
      g.moveTo(x, cy - r * 1.6);
      g.lineTo(x + (rnd() - 0.5) * 0.15, cy + r * 1.6);
      g.stroke();
    }
    g.restore();
  };
  chip(d.x, d.y, size);
  for (let i = 0; i < Math.round(d.hard * 4); i++) chip(d.x + Math.cos(d.inward) * rnd() * size * 2.2, d.y + (rnd() - 0.5) * size * 4, 0.08 + rnd() * 0.14);
  if (d.hard > 0.45) {
    g.lineCap = "round";
    for (let i = 0; i < 2 + d.hard * 2; i++) {
      let a = d.inward + (rnd() - 0.5) * 1.7;
      let [x, y] = [d.x, d.y];
      g.beginPath();
      g.moveTo(x, y);
      const long = 3 + d.hard * 6 * rnd();
      for (let k = 0; k < long; k++) {
        a += (rnd() - 0.5) * 0.9;
        x += Math.cos(a) * 0.42;
        y += Math.sin(a) * 0.42;
        g.lineTo(x, y);
      }
      g.strokeStyle = "rgba(20,10,5,0.75)";
      g.lineWidth = 0.05;
      g.stroke();
    }
  }
  g.restore();
}
