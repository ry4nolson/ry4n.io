/* guitars hitting each other. every one is a pendulum with an outline, and only next door neighbors can reach. */

/** how far it sticks out to each side, from the bottom up, in inches */
export interface Outline {
  from: number;
  step: number;
  left: number[];
  right: number[];
}

/** points come in as x, y, z, x, y, z */
export function outlineOf(points: ArrayLike<number>[], bottom: number, top: number, step = 0.8): Outline {
  const n = Math.max(1, Math.ceil((top - bottom) / step));
  const left = new Array<number>(n).fill(Infinity);
  const right = new Array<number>(n).fill(-Infinity);
  for (const p of points) for (let i = 0; i < p.length; i += 3) {
    const k = Math.floor((p[i + 1] - bottom) / step);
    if (k < 0 || k >= n) continue;
    left[k] = Math.min(left[k], p[i]);
    right[k] = Math.max(right[k], p[i]);
  }
  // long straight parts don't have a corner in every slice
  for (const side of [left, right]) {
    let last = -1;
    for (let k = 0; k < n; k++) {
      if (!Number.isFinite(side[k])) continue;
      for (let j = last + 1; j < k; j++) side[j] = last < 0 ? side[k] : side[last] + ((side[k] - side[last]) * (j - last)) / (k - last);
      last = k;
    }
    for (let j = last + 1; j < n; j++) side[j] = last < 0 ? 0 : side[last];
  }
  return { from: bottom, step, left, right };
}

/** one hanging guitar, flat against the wall */
export interface Hanging {
  outline: Outline;
  /** where the hook is on the guitar, and on the wall */
  hang: number;
  x: number;
  y: number;
  scale: number;
  /** positive swings the bottom to the right */
  roll: number;
}

export interface Touch {
  /** how far they're into each other */
  deep: number;
  /** where, on the wall */
  x: number;
  y: number;
  /** and where on each guitar, in its own inches */
  a: { x: number; y: number };
  b: { x: number; y: number };
}

const into = (h: Hanging, x: number, y: number) => {
  const c = Math.cos(h.roll), s = Math.sin(h.roll);
  const dx = (x - h.x) / h.scale, dy = (y - h.y) / h.scale;
  return { x: dx * c + dy * s, y: -dx * s + dy * c + h.hang };
};
const outOf = (h: Hanging, x: number, y: number) => {
  const c = Math.cos(h.roll), s = Math.sin(h.roll);
  const dy = y - h.hang;
  return { x: h.x + (x * c - dy * s) * h.scale, y: h.y + (x * s + dy * c) * h.scale };
};

/** a is on the left. the deepest spot where they overlap, or null */
export function touch(a: Hanging, b: Hanging): Touch | null {
  let best: Touch | null = null;
  const check = (me: Hanging, it: Hanging, side: "left" | "right") => {
    const mine = me.outline[side];
    const { outline } = it;
    for (let k = 0; k < mine.length; k++) {
      const at = { x: mine[k], y: me.outline.from + (k + 0.5) * me.outline.step };
      const w = outOf(me, at.x, at.y);
      const p = into(it, w.x, w.y);
      const j = Math.floor((p.y - outline.from) / outline.step);
      if (j < 0 || j >= outline.left.length) continue;
      const l = outline.left[j], r = outline.right[j];
      const deep = (side === "right" ? p.x - l : r - p.x) * it.scale;
      // all the way out the other side isn't a touch
      if (deep <= (best?.deep ?? 0) || deep > (r - l) * it.scale) continue;
      const edge = { x: side === "right" ? l : r, y: p.y };
      best = { deep, x: w.x, y: w.y, a: side === "right" ? at : edge, b: side === "right" ? edge : at };
    }
  };
  check(a, b, "right");
  check(b, a, "left");
  return best;
}
