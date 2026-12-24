/* makes models cheaper to draw. phones choke on corners way before they choke on pixels. */
import * as THREE from "three";

/** share the corners that are the same instead of sending each one three or six times.
    with a cell size (inches), everything inside a cell lands on one spot and whatever goes flat is dropped.
    that's for things too small on screen to tell. */
export function weld(geo: THREE.BufferGeometry, cell = 0) {
  const names = Object.keys(geo.attributes);
  const from = names.map((k) => geo.getAttribute(k) as THREE.BufferAttribute);
  const pos = geo.getAttribute("position");
  const total = pos.count;
  // how close counts as the same
  const fine = names.map((k) => (k === "position" ? 1e4 : k === "normal" ? (cell ? 1.5 : 200) : k === "uv" && cell ? 0 : 2000));
  let bits = 8;
  while (1 << bits < total * 2) bits++;
  const mask = (1 << bits) - 1;

  /** gives every corner the number of the first one just like it */
  const match = (width: number, key: (i: number, to: Int32Array, at: number) => void) => {
    const slots = new Int32Array(mask + 1).fill(-1);
    const keys = new Int32Array(total * width);
    const same = new Int32Array(total);
    for (let i = 0; i < total; i++) {
      const at = i * width;
      key(i, keys, at);
      let h = 17;
      for (let k = 0; k < width; k++) h = Math.imul(h ^ keys[at + k], 0x9e3779b1) ^ (h >>> 15);
      h = (h ^ (h >>> 13)) & mask;
      for (;;) {
        const j = slots[h];
        if (j < 0) {
          slots[h] = i;
          same[i] = i;
          break;
        }
        let k = 0;
        while (k < width && keys[j * width + k] === keys[at + k]) k++;
        if (k === width) {
          same[i] = j;
          break;
        }
        h = (h + 1) & mask;
      }
    }
    return same;
  };

  const spot = cell
    ? match(3, (i, to, at) => {
        to[at] = Math.round(pos.getX(i) / cell);
        to[at + 1] = Math.round(pos.getY(i) / cell);
        to[at + 2] = Math.round(pos.getZ(i) / cell);
      })
    : null;
  const width = from.reduce((n, a) => n + a.itemSize, 0);
  const same = match(width, (i, to, at) => {
    from.forEach((a, n) => {
      const src = spot && names[n] === "position" ? spot[i] : i;
      for (let k = 0; k < a.itemSize; k++) to[at++] = Math.round(a.array[src * a.itemSize + k] * fine[n]);
    });
  });

  const index: number[] = [];
  const kept: number[] = [];
  const put = new Int32Array(total).fill(-1);
  const corner = (i: number) => geo.index?.getX(i) ?? i;
  const out = new THREE.BufferGeometry();
  const count = geo.index?.count ?? total;
  for (const g of geo.groups.length ? geo.groups : [{ start: 0, count, materialIndex: -1 }]) {
    const start = index.length;
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const tri = [corner(i), corner(i + 1), corner(i + 2)];
      const [a, b, c] = spot ? tri.map((v) => spot[v]) : tri.map((v) => same[v]);
      if (a === b || b === c || a === c) continue;
      for (const v of tri) {
        const s = same[v];
        if (put[s] < 0) put[s] = kept.push(s) - 1;
        index.push(put[s]);
      }
    }
    if (g.materialIndex! >= 0) out.addGroup(start, index.length - start, g.materialIndex);
  }
  from.forEach((a, n) => {
    const { itemSize } = a;
    const to = new Float32Array(kept.length * itemSize);
    kept.forEach((s, i) => {
      const src = spot && names[n] === "position" ? spot[s] : s;
      for (let k = 0; k < itemSize; k++) to[i * itemSize + k] = a.array[src * itemSize + k];
    });
    out.setAttribute(names[n], new THREE.BufferAttribute(to, itemSize));
  });
  out.setIndex(new THREE.BufferAttribute(kept.length > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
  return out;
}
