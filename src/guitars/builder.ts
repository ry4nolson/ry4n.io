/* hands out the work of building guitars. to workers if the browser's up for it, otherwise it does it right here. */
import type { RawGuitar } from "./build";
import { copyOf, drawWood, pack, setWood, unpack, type BuiltGuitar, type Packed } from "./pack";
import { SPECS } from "./specs";

export type Job =
  | { do: "wood" }
  | { do: "build"; slug: string; ppi: number; cell: number; css: string | null }
  | { do: "paint"; slug: string; ppi: number; css: string | null };
export type Answer =
  | { did: "wood"; neck: ImageBitmap; board: ImageBitmap }
  | { did: "build"; slug: string; packed: Packed }
  | { did: "paint"; slug: string; art: ImageBitmap[] }
  | { did: "fail"; job: Job; why: string };

interface Hand { worker: Worker; busy: Job | null }

export class Builder {
  private hands: Hand[] = [];
  private jobs: Job[] = [{ do: "wood" }];
  private wood = false;
  private early: { slug: string; packed: Packed }[] = [];
  private paints = new Map<string, (art: Packed["art"]) => void>();
  private raws = new Map<string, RawGuitar>();
  private left: Set<string>;
  private css = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="Bricolage"]')?.href ?? null;

  constructor(slugs: string[], private ppi: number, private cell: number, private onBuilt: (slug: string, built: BuiltGuitar) => void, private onWake: () => void) {
    this.left = new Set(slugs);
    this.jobs.push(...slugs.map((slug): Job => this.build(slug)));
    try {
      const n = (navigator.hardwareConcurrency ?? 2) >= 6 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const worker = new Worker(new URL("./build.worker.ts", import.meta.url), { type: "module" });
        const hand: Hand = { worker, busy: null };
        worker.onmessage = (e: MessageEvent<Answer>) => this.answer(hand, e.data);
        worker.onerror = () => this.quit();
        this.hands.push(hand);
      }
      this.hands.forEach((h) => this.next(h));
    } catch {
      this.quit();
    }
  }

  /** how many aren't on the wall yet */
  get waiting() {
    return this.left.size;
  }

  private build(slug: string): Job {
    return { do: "build", slug, ppi: this.ppi, cell: this.cell, css: this.css };
  }

  private next(h: Hand) {
    const job = this.jobs.shift();
    h.busy = job ?? null;
    if (job) h.worker.postMessage(job);
  }

  private answer(h: Hand, a: Answer) {
    if (a.did === "fail") {
      // old safari can't draw in there
      if (a.job.do !== "paint") return this.quit();
      this.paints.delete(a.job.slug);
    } else if (a.did === "wood") {
      setWood(a.neck, a.board);
      this.wood = true;
      this.early.splice(0).forEach((x) => this.hand(x.slug, x.packed));
    } else if (a.did === "paint") {
      this.paints.get(a.slug)?.(a.art);
      this.paints.delete(a.slug);
    } else if (this.wood) this.hand(a.slug, a.packed);
    else this.early.push(a);
    this.next(h);
  }

  private hand(slug: string, packed: Packed) {
    if (!this.left.delete(slug)) return;
    this.onBuilt(slug, unpack(packed));
  }

  /** no workers after all. one at a time from here on, see step() */
  private quit() {
    this.dispose();
    this.onWake();
  }

  /** without workers, builds the next one. call it once a frame */
  step() {
    if (this.hands.length || !this.left.size) return;
    this.now([...this.left][0]);
  }

  /** right this second */
  now(slug: string) {
    if (!this.left.has(slug)) return;
    if (!this.wood) drawWood();
    this.wood = true;
    const { packed, raw } = pack(SPECS[slug], this.ppi, this.cell);
    packed.art = raw.paints.map((p) => copyOf(p.canvas));
    this.raws.set(slug, raw);
    this.hand(slug, packed);
  }

  /** somebody's waiting on this one */
  first(slug: string) {
    if (!this.left.has(slug)) return;
    const i = this.jobs.findIndex((j) => j.do === "build" && j.slug === slug);
    if (i > 0) this.jobs.unshift(...this.jobs.splice(i, 1));
    const order = [slug, ...this.left];
    this.left = new Set(order);
  }

  /** a sharper paint job, whenever it's ready */
  paint(slug: string, ppi: number, done: (art: Packed["art"]) => void) {
    if (!this.hands.length) {
      const raw = this.raws.get(slug) ?? pack(SPECS[slug], this.ppi, 0).raw;
      this.raws.set(slug, raw);
      raw.paints.forEach((p) => p.draw(ppi));
      return done(raw.paints.map((p) => copyOf(p.canvas)));
    }
    this.paints.set(slug, done);
    this.jobs.unshift({ do: "paint", slug, ppi, css: this.css });
    const free = this.hands.find((h) => !h.busy);
    if (free) this.next(free);
  }

  dispose() {
    this.hands.forEach((h) => h.worker.terminate());
    this.hands = [];
    this.paints.clear();
  }
}
