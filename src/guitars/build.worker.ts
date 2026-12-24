/* builds guitars off to the side, so the page doesn't freeze while it happens */
import { grainSheet } from "./finishes";
import { cargo, pack } from "./pack";
import type { RawGuitar } from "./build";
import type { Answer, Job } from "./builder";
import { SPECS } from "./specs";

const post = self as unknown as { postMessage: (m: Answer, t: Transferable[]) => void };
const built = new Map<string, RawGuitar>();

const picture = (c: HTMLCanvasElement) => createImageBitmap(c, { imageOrientation: "flipY", premultiplyAlpha: "none" });
/** hands over the picture and gives the memory back */
const take = async (c: HTMLCanvasElement) => {
  const p = await picture(c);
  c.width = c.height = 1;
  return p;
};

/** the page's font isn't in here until we go get it */
let font: Promise<unknown> | null = null;
const letters = (css: string | null) =>
  (font ??= (async () => {
    if (!css) return;
    const sheet = await (await fetch(css)).text();
    const latin = sheet.split("@font-face").filter((f) => f.includes("Bricolage") && /U\+0000/.test(f)).pop();
    const src = latin?.match(/url\(([^)]+)\)/)?.[1];
    if (!src) return;
    const face = new FontFace("Bricolage Grotesque", `url(${src})`, { weight: "400 800" });
    await face.load();
    (self as unknown as { fonts: FontFaceSet }).fonts.add(face);
  })().catch(() => {})); // no font, plain letters

async function run(job: Job) {
  if (job.do === "wood") {
    const [neck, board] = await Promise.all([take(grainSheet("neck")), take(grainSheet("board"))]);
    return post.postMessage({ did: "wood", neck, board }, [neck, board]);
  }
  const { slug, ppi } = job;
  if (SPECS[slug].letters) await Promise.race([letters(job.css), new Promise((r) => setTimeout(r, 2500))]);
  if (job.do === "paint") {
    // whichever worker built it might not be this one
    const raw = built.get(slug) ?? pack(SPECS[slug], ppi, 0).raw;
    built.set(slug, raw);
    raw.paints.forEach((p) => p.draw(ppi));
    const art = await Promise.all(raw.paints.map((p) => take(p.canvas)));
    return post.postMessage({ did: "paint", slug, art }, art);
  }
  const { packed, raw } = pack(SPECS[slug], ppi, job.cell);
  built.set(slug, raw);
  packed.art = await Promise.all(raw.paints.map((p) => take(p.canvas)));
  post.postMessage({ did: "build", slug, packed }, cargo(packed));
}

let line: Promise<unknown> = Promise.resolve();
self.onmessage = (e: MessageEvent<Job>) => {
  const job = e.data;
  line = line.then(() => run(job)).catch((err) => post.postMessage({ did: "fail", job, why: String(err) }, []));
};
