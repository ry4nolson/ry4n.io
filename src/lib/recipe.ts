// shared by the server (parsing frontmatter) and the browser (the interactive card).
// keep it free of node-only imports.

/** one size of the thing: a pan, a mold channel */
export interface RecipeSize {
  label: string;
  detail?: string;
  /** grams of dough per piece */
  each: number;
  untested?: boolean;
  /** its own how-many limits, like a 9 cavity tray. falls back to the recipe's */
  quantity?: RecipeQuantity;
  /** words for {tokens} that change with the size, over the recipe's `say` */
  say?: Record<string, string>;
}

export interface RecipeQuantity {
  min: number;
  max: number;
  default: number;
}

/**
 * amounts are for `dough` grams of dough and get scaled to whatever the cook picks.
 * - g: weighed, volume worked out from density (grams per tsp)
 * - ml: liquid, shows mL and cups
 * - tsp: volume only (beaten egg)
 * - perPiece: tsp per pan, one per size (butter and cornmeal for the pans)
 */
export interface RecipeIngredient {
  item: string;
  g?: number;
  ml?: number;
  tsp?: number;
  perPiece?: number[];
  density?: number;
  /** grams in a packet, so 7 g reads "1 packet" */
  packet?: number;
  /** hand-written cups text that wins over the worked-out one */
  cups?: string;
  /** a different base amount when an optional ingredient is skipped, keyed by its item name */
  ifSkipped?: Record<string, number>;
  note?: string;
  group?: string;
  optional?: boolean;
}

export interface RecipeOven {
  label: string;
  /** the number you set the dial to, used for preheat and bake */
  temp: string;
  /** "convection", shown after the temp on the bake line */
  mode?: string;
  rack?: string;
  /** a side note, like "Dark pan? 350F." */
  note?: string;
  /** one per size, like "15-19 min" */
  time: string[];
}

export interface RecipeTimer {
  label: string;
  minutes: number;
  hint?: string;
  /** use the selected oven's bake time instead of `minutes` */
  bake?: boolean;
}

export interface RecipeFact {
  label: string;
  /** fixed text, can use {tokens} */
  value?: string;
  /** or scale with the dough: perGram x total grams */
  perGram?: number;
  unit?: string;
  round?: number;
}

export interface RecipeStep {
  title?: string;
  do: string;
  done?: string;
  timer?: RecipeTimer;
  facts?: RecipeFact[];
  /** a photo under the step. "TODO: what it shows" renders a marked placeholder. */
  photo?: { src?: string; todo?: string; alt?: string };
}

export interface RecipeGear {
  label: string;
  url: string;
  /** size indexes it applies to, all when missing */
  sizes?: number[];
}

export interface Recipe {
  version?: string;
  yield?: string;
  time?: string;
  /** what one piece is called: bun, roll */
  noun: [string, string];
  quantity: RecipeQuantity;
  sizes: RecipeSize[];
  /** default words for {tokens}, sizes can override them */
  say: Record<string, string>;
  defaultSize: number;
  /** grams of dough the ingredient amounts make */
  dough: number;
  ingredients: RecipeIngredient[];
  ovens: RecipeOven[];
  steps: RecipeStep[];
  gear: RecipeGear[];
}

/* ---------- parsing (server side, but pure) ---------- */

type Raw = Record<string, unknown>;

const str = (v: unknown): string | undefined =>
  v === undefined || v === null || v === "" ? undefined : String(v);

const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : undefined;
};

/** a scalar applies to every size, a list is one value per size */
function perSize(v: unknown, n: number): string[] {
  if (Array.isArray(v)) {
    const items = v.map((x) => str(x) ?? "");
    return Array.from({ length: n }, (_, i) => items[i] ?? items[items.length - 1] ?? "");
  }
  const s = str(v) ?? "";
  return Array.from({ length: n }, () => s);
}

function parseTimer(v: unknown): RecipeTimer | undefined {
  if (v === undefined || v === null || v === false) return undefined;
  if (v === "bake") return { label: "bake", minutes: 0, bake: true };
  if (typeof v === "number") return { label: "timer", minutes: v };
  if (typeof v === "object") {
    const t = v as Raw;
    if (t.bake === true) return { label: str(t.label) ?? "bake", minutes: 0, bake: true, hint: str(t.hint) };
    const minutes = num(t.minutes);
    if (minutes === undefined) return undefined;
    return { label: str(t.label) ?? "timer", minutes, hint: str(t.hint) };
  }
  return undefined;
}

function parsePhoto(v: unknown): RecipeStep["photo"] {
  const raw = typeof v === "string" ? { src: v } : v && typeof v === "object" ? (v as Raw) : null;
  if (!raw) return undefined;
  const src = str(raw.src);
  if (!src) return undefined;
  const alt = str(raw.alt);
  return /^TODO\b/i.test(src) ? { todo: src.replace(/^TODO:?\s*/i, ""), alt } : { src, alt };
}

const list = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]) : []);

function parseQuantity(v: unknown, fallback = { min: 1, max: 12 }): RecipeQuantity {
  const q = (v ?? {}) as Raw;
  const min = num(q.min) ?? fallback.min;
  const max = num(q.max) ?? fallback.max;
  return { min, max, default: Math.min(max, Math.max(min, num(q.default) ?? min)) };
}

function parseSay(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object") return {};
  return Object.fromEntries(Object.entries(v as Raw).flatMap(([k, x]) => (str(x) === undefined ? [] : [[k, str(x)!]])));
}

/** the how-many limits for a size */
export function quantityFor(recipe: Recipe, size: number): RecipeQuantity {
  return recipe.sizes[size]?.quantity ?? recipe.quantity;
}

export function parseRecipe(data: Raw): Recipe {
  const sizes: RecipeSize[] = list(data.sizes).map((s) => ({
    label: str(s.label) ?? "",
    detail: str(s.detail),
    each: num(s.each) ?? 0,
    untested: s.untested === true,
    quantity: s.quantity && typeof s.quantity === "object" ? parseQuantity(s.quantity) : undefined,
    say: s.say ? parseSay(s.say) : undefined,
  }));
  const n = Math.max(1, sizes.length);
  const noun = str(data.noun) ?? "piece";

  const ingredients: RecipeIngredient[] = (Array.isArray(data.ingredients) ? data.ingredients : []).map((ing) => {
    // old format: plain strings like "500g bread flour"
    if (typeof ing !== "object" || ing === null) return { item: String(ing) };
    const i = ing as Raw;
    return {
      item: str(i.item) ?? "",
      g: num(i.g),
      ml: num(i.ml),
      tsp: num(i.tsp),
      perPiece: Array.isArray(i.perPiece) ? perSize(i.perPiece, n).map((x) => parseFloat(x)) : undefined,
      density: num(i.density),
      packet: num(i.packet),
      cups: str(i.cups),
      ifSkipped:
        i.ifSkipped && typeof i.ifSkipped === "object"
          ? Object.fromEntries(
              Object.entries(i.ifSkipped as Raw).flatMap(([k, v]) => (num(v) === undefined ? [] : [[k, num(v)!]]))
            )
          : undefined,
      note: str(i.note),
      group: str(i.group),
      optional: i.optional === true,
    };
  });

  const ovens: RecipeOven[] = list(data.ovens).map((o) => ({
    label: str(o.label) ?? "oven",
    temp: str(o.temp) ?? "",
    mode: str(o.mode),
    rack: str(o.rack),
    note: str(o.note),
    time: perSize(o.time, n),
  }));

  const steps: RecipeStep[] = (Array.isArray(data.steps) ? data.steps : []).map((s) => {
    if (typeof s !== "object" || s === null) return { do: String(s) };
    const st = s as Raw;
    const facts = list(st.facts).map((f) => ({
      label: str(f.label) ?? "",
      value: str(f.value),
      perGram: num(f.perGram),
      unit: str(f.unit),
      round: num(f.round),
    }));
    return {
      title: str(st.title),
      do: str(st.do) ?? "",
      done: str(st.done),
      timer: parseTimer(st.timer),
      facts: facts.length ? facts : undefined,
      photo: parsePhoto(st.photo),
    };
  });

  const gear: RecipeGear[] = list(data.gear)
    .map((g) => ({
      label: str(g.label) ?? "",
      url: str(g.url) ?? "",
      sizes: Array.isArray(g.sizes) ? g.sizes.map(Number) : undefined,
    }))
    .filter((g) => g.url.startsWith("https://"));

  return {
    version: str(data.version),
    yield: str(data.yield),
    time: str(data.time),
    noun: [noun, str(data.nouns) ?? `${noun}s`],
    quantity: parseQuantity(data.quantity),
    sizes,
    say: parseSay(data.say),
    defaultSize: Math.min(n - 1, num(data.defaultSize) ?? 0),
    dough: num(data.dough) ?? 0,
    ingredients,
    ovens,
    steps,
    gear,
  };
}

/* ---------- math for the card ---------- */

const TSP_PER_ML = 1 / 4.929;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** 0.375 -> "3/8", 1.5 -> "1 1/2" */
function fraction(value: number, denoms: number[]): string {
  const whole = Math.floor(value + 1e-9);
  const rest = value - whole;
  if (rest < 1e-6) return String(whole);
  let best = "";
  let bestErr = Infinity;
  for (const d of denoms) {
    const k = Math.round(rest * d);
    if (k === 0 || k === d) continue;
    const err = Math.abs(rest - k / d);
    if (err < bestErr - 1e-9) {
      bestErr = err;
      const g = gcd(k, d);
      best = `${k / g}/${d / g}`;
    }
  }
  return whole ? `${whole} ${best}` : best;
}

const CUPS = [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4];

/**
 * pick the simplest cup/tbsp/tsp combo close to `tsp`, like a person would write it.
 * adds "heaping" or "scant" when the simple version is off by more than a little.
 */
export function formatVolume(tsp: number): string {
  if (!(tsp > 0)) return "";
  const cupOptions = [0];
  for (let whole = 0; whole <= 8; whole++) {
    if (whole) cupOptions.push(whole);
    for (const f of CUPS) cupOptions.push(whole + f);
  }

  let best = { score: Infinity, text: "", value: 0 };
  for (const cups of cupOptions) {
    if (cups * 48 - tsp > tsp * 0.12) continue;
    const tbspOptions = cups ? [0, 1, 2, 3] : [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5];
    for (const tbsp of tbspOptions) {
      const left = tsp - cups * 48 - tbsp * 3;
      const step = tsp < 1.5 ? 1 / 8 : 1 / 4;
      const lo = Math.max(0, Math.floor(left / step) * step);
      const tspOptions = new Set([0, lo, lo + step].filter((t) => t < 2.9));
      for (const t of tspOptions) {
        // "1/2 tbsp + 2 tsp" is nobody's idea of a measurement
        if (t && tbsp % 1) continue;
        const value = cups * 48 + tbsp * 3 + t;
        if (value <= 0) continue;
        const err = Math.abs(value - tsp) / tsp;
        const parts = [cups, tbsp, t].filter(Boolean).length;
        const fiddly = (t * 8) % 2 ? 0.03 : 0; // eighths are a pain
        const bigTbsp = tbsp > 3 ? 0.05 : 0; // past 3 tbsp, use cups
        const score = err + (parts - 1) * 0.06 + fiddly + bigTbsp;
        if (score < best.score) {
          const bits: string[] = [];
          if (cups) bits.push(`${fraction(cups, [2, 3, 4])} ${cups > 1 ? "cups" : "cup"}`);
          if (tbsp) bits.push(`${fraction(tbsp, [2])} tbsp`);
          if (t) bits.push(`${fraction(t, [2, 4, 8])} tsp`);
          best = { score, text: bits.join(" + "), value };
        }
      }
    }
  }
  const off = (tsp - best.value) / tsp;
  if (off > 0.06) return `${best.text} heaping`;
  if (off < -0.06) return `${best.text} scant`;
  return best.text;
}

export function formatGrams(g: number): string {
  if (g < 10) return `${Math.round(g * 10) / 10} g`;
  return `${Math.round(g)} g`;
}

/** "340F convection", or just "375F" */
export function ovenHeat(o: RecipeOven): string {
  return o.mode ? `${o.temp} ${o.mode}` : o.temp;
}

/** the base amount, swapped if an optional ingredient it depends on is skipped */
function baseAmount(ing: RecipeIngredient, skipped: Set<string>): number | undefined {
  const base = ing.g ?? ing.ml ?? ing.tsp;
  if (!ing.ifSkipped) return base;
  for (const [item, alt] of Object.entries(ing.ifSkipped)) if (skipped.has(item)) return alt;
  return base;
}

/**
 * how much the dough shrinks when optional ingredients are skipped:
 * the skipped ones come out, and anything with an ifSkipped amount drops to it.
 */
export function doughShrink(recipe: Recipe, skipped: Set<string>): number {
  if (!recipe.dough || !skipped.size) return 1;
  let removed = 0;
  for (const ing of recipe.ingredients) {
    if (ing.tsp !== undefined || ing.perPiece) continue;
    const base = ing.g ?? ing.ml ?? 0;
    if (ing.optional && skipped.has(ing.item)) removed += base;
    else removed += base - (baseAmount(ing, skipped) ?? base);
  }
  return (recipe.dough - removed) / recipe.dough;
}

/** what one ingredient comes to for a quantity and size */
export function scaleIngredient(
  ing: RecipeIngredient,
  recipe: Recipe,
  qty: number,
  size: number,
  skipped: Set<string> = new Set()
) {
  const each = recipe.sizes[size]?.each ?? 0;
  const factor = recipe.dough ? (qty * each) / recipe.dough : 1;
  const base = baseAmount(ing, skipped);
  const swapped = base !== (ing.g ?? ing.ml ?? ing.tsp);
  if (ing.perPiece) {
    return { weight: "", volume: formatVolume((ing.perPiece[size] ?? 0) * qty) };
  }
  if (ing.ml !== undefined) {
    const ml = (base ?? 0) * factor;
    const cups = swapped ? undefined : cupsText(ing, factor);
    return { weight: `${Math.round(ml)} mL`, volume: cups ?? formatVolume(ml * TSP_PER_ML) };
  }
  if (ing.tsp !== undefined) return { weight: "", volume: formatVolume((base ?? 0) * factor) };
  if (ing.g !== undefined) {
    const g = (base ?? 0) * factor;
    let weight = formatGrams(g);
    if (ing.packet) {
      const packets = Math.round(g / ing.packet);
      if (packets >= 1 && Math.abs(g - packets * ing.packet) / g < 0.08) {
        weight = `${weight}, ${packets} ${packets === 1 ? "packet" : "packets"}`;
      }
    }
    const cups = swapped ? undefined : cupsText(ing, factor);
    return { weight, volume: cups ?? (ing.density ? formatVolume(g / ing.density) : "") };
  }
  return { weight: "", volume: "" };
}

/** the hand-written cups only hold for the batch they were written for */
function cupsText(ing: RecipeIngredient, factor: number): string | undefined {
  return ing.cups && Math.abs(factor - 1) < 0.005 ? ing.cups : undefined;
}

/** "15-19 min" -> [15, 19], "18 min" -> [18, 18] */
export function minutesRange(text: string): [number, number] | null {
  const m = text.match(/(\d+(?:\.\d+)?)(?:\s*(?:-|to|–)\s*(\d+(?:\.\d+)?))?/);
  if (!m) return null;
  const lo = parseFloat(m[1]);
  return [lo, m[2] ? parseFloat(m[2]) : lo];
}

/** swap {tokens} in step text for the picked quantity, size and oven */
export function fillTokens(text: string, recipe: Recipe, qty: number, size: number, oven: number, shrink = 1): string {
  const s = recipe.sizes[size];
  const o = recipe.ovens[oven];
  const values: Record<string, string | undefined> = {
    ...recipe.say,
    ...s?.say,
    pieces: String(qty),
    noun: qty === 1 ? recipe.noun[0] : recipe.noun[1],
    size: s?.label,
    each: s ? `${Math.round(s.each * shrink)} g` : undefined,
    total: s ? `${Math.round(s.each * shrink * qty)} g` : undefined,
    oven: o?.label.toLowerCase(),
    temp: o?.temp,
    mode: o?.mode ?? "",
    heat: o ? ovenHeat(o) : undefined,
    note: o?.note ?? "",
    bake: o?.time[size],
    rack: o?.rack,
  };
  const swap = (t: string) => t.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
  // twice, so a size's `say` words can carry tokens of their own
  return swap(swap(text))
    .replace(/ {2,}/g, " ")
    .trim();
}

export function factValue(f: RecipeFact, recipe: Recipe, qty: number, size: number, oven: number, shrink = 1): string {
  if (f.perGram) {
    const total = (recipe.sizes[size]?.each ?? 0) * shrink * qty;
    const r = f.round ?? 1;
    return `${Math.max(r, Math.round((f.perGram * total) / r) * r)}${f.unit ? ` ${f.unit}` : ""}`;
  }
  return fillTokens(f.value ?? "", recipe, qty, size, oven, shrink);
}
