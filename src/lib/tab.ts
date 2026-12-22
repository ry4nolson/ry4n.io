/* interactive tab blocks for posts. written as ```tab fences with yaml inside, see content/posts/README.md */

export const TUNINGS: Record<string, number[]> = {
  // midi notes, low string (6) to high string (1)
  "e standard": [40, 45, 50, 55, 59, 64],
  "drop d": [38, 45, 50, 55, 59, 64],
  "d standard": [38, 43, 48, 53, 57, 62],
  "drop c": [36, 43, 48, 53, 57, 62],
  "c standard": [36, 41, 46, 51, 55, 60],
};

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const noteName = (midi: number) => NAMES[((midi % 12) + 12) % 12];

export interface TabNote {
  /** guitar numbering: 6 is the low string, 1 the high one */
  string: number;
  fret: number;
  accent: boolean;
}

/** one eighth-note slot. empty notes = rest */
export interface TabStep {
  notes: TabNote[];
}

export interface Meter {
  label: string;
  /** eighth notes per beat: 2 for simple meters, 3 for compound */
  per: number;
  beats: number;
}

export interface Riff {
  name: string;
  by?: string;
  tuningName: string;
  tuning: number[];
  meter: Meter;
  /** other meters the reader can flip to */
  meters: Meter[];
  /** beats per minute, counted in the meter's beat */
  bpm: number;
  /** non-accented notes are palm muted unless this is false */
  pm: boolean;
  steps: TabStep[];
  note?: string;
  /** optional sections the reader can flip between. the first one shows by default. */
  parts?: { label: string; steps: TabStep[]; note?: string }[];
}

export interface BuilderSpec {
  tuningName: string;
  tuning: number[];
  meter: Meter;
  meters: Meter[];
  bpm: number;
  /** the string the melody lives on, and the one the chugs live on */
  high: number;
  low: number;
  /** starting accent frets, one per figure */
  accents: number[];
  chug: number;
}

export const MODES = ["original", "melody", "one", "muted"] as const;
export type ModeId = (typeof MODES)[number];

/** one riff heard four ways: as written, accents only, every note the same pitch, everything palm muted */
export interface ExperimentSpec {
  riff: Riff;
  /** the single note the last two modes are played on */
  one: { string: number; fret: number };
  /** real recordings, one loop per mode, all the same length as the tab. modes without a file use the sampled guitar. */
  takes?: { bpm: number; offset: number; files: Partial<Record<ModeId, string>> };
}

export type TabBlock =
  | { kind: "player"; title?: string; caption?: string; mixer: boolean; layout: "side" | "stack"; riffs: Riff[] }
  | { kind: "experiment"; title?: string; caption?: string; experiment: ExperimentSpec }
  | { kind: "builder"; title?: string; caption?: string; builder: BuilderSpec };

export function parseMeter(value: unknown): Meter {
  const m = String(value ?? "4/4").trim().match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m) throw new Error(`tab block: can't read meter "${value}"`);
  const top = Number(m[1]);
  const bottom = Number(m[2]);
  // 6/8, 9/8, 12/8 count in dotted quarters. everything else counts in its bottom number.
  if (bottom === 8 && top % 3 === 0 && top > 3) return { label: `${top}/${bottom}`, per: 3, beats: top / 3 };
  if (bottom === 8) return { label: `${top}/${bottom}`, per: 1, beats: top };
  if (bottom === 4) return { label: `${top}/${bottom}`, per: 2, beats: top };
  if (bottom === 2) return { label: `${top}/${bottom}`, per: 4, beats: top };
  throw new Error(`tab block: meter "${value}" isn't supported`);
}

function parseTuning(value: unknown): { name: string; notes: number[] } {
  const name = String(value ?? "E standard");
  const notes = TUNINGS[name.toLowerCase()];
  if (!notes) throw new Error(`tab block: unknown tuning "${name}". known: ${Object.keys(TUNINGS).join(", ")}`);
  return { name, notes };
}

/** "5:7> 6:3 6:0 6:3 | 5:7> 6:3"  ->  steps. "-" is a rest, ">" is an accent, "+" stacks notes */
export function parseTab(text: string): TabStep[] {
  return text
    .replace(/\|/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      if (tok === "-") return { notes: [] };
      const notes = tok.split("+").map((part) => {
        const m = part.match(/^([1-6]):(\d{1,2})(>?)$/);
        if (!m) throw new Error(`tab block: can't read "${part}". write string:fret, like 6:0 or 5:7>`);
        return { string: Number(m[1]), fret: Number(m[2]), accent: m[3] === ">" };
      });
      return { notes };
    });
}

function parseRiff(raw: Record<string, unknown>): Riff {
  const tuning = parseTuning(raw.tuning);
  const meter = parseMeter(raw.meter);
  const extra = Array.isArray(raw.meters) ? raw.meters.map(parseMeter) : [];
  const meters = [meter, ...extra.filter((m) => m.label !== meter.label)];
  const parts = Array.isArray(raw.parts)
    ? (raw.parts as Record<string, unknown>[]).map((p, i) => ({
        label: String(p.label ?? `part ${i + 1}`),
        steps: parseTab(String(p.tab ?? "")),
        note: p.note ? String(p.note) : undefined,
      }))
    : undefined;
  const steps = parts?.length ? parts[0].steps : parseTab(String(raw.tab ?? ""));
  if (!steps.length) throw new Error(`tab block: riff "${raw.name}" has no tab`);
  return {
    name: String(raw.name ?? "riff"),
    by: raw.by ? String(raw.by) : undefined,
    tuningName: tuning.name,
    tuning: tuning.notes,
    meter,
    meters,
    bpm: Number(raw.bpm ?? 120),
    pm: raw.pm !== false,
    steps,
    note: raw.note ? String(raw.note) : undefined,
    parts: parts?.length ? parts : undefined,
  };
}

export function parseTabBlock(raw: Record<string, unknown>): TabBlock {
  const title = raw.title ? String(raw.title) : undefined;
  const caption = raw.caption ? String(raw.caption) : undefined;
  if (raw.kind === "builder") {
    const tuning = parseTuning(raw.tuning);
    const meter = parseMeter(raw.meter);
    const extra = Array.isArray(raw.meters) ? raw.meters.map(parseMeter) : [];
    const accents = Array.isArray(raw.accents) ? raw.accents.map(Number) : [7, 7, 8, 5];
    return {
      kind: "builder",
      title,
      caption,
      builder: {
        tuningName: tuning.name,
        tuning: tuning.notes,
        meter,
        meters: [meter, ...extra.filter((m) => m.label !== meter.label)],
        bpm: Number(raw.bpm ?? 120),
        high: Number(raw.high ?? 5),
        low: Number(raw.low ?? 6),
        accents,
        chug: Number(raw.chug ?? 3),
      },
    };
  }
  if (raw.kind === "experiment") {
    const riff = parseRiff(raw);
    const one = parseTab(String(raw.one ?? ""))[0]?.notes[0];
    if (!one) throw new Error('tab block: an experiment needs "one", the single note to play, like 6:8');
    const t = raw.takes as Record<string, unknown> | undefined;
    const files: Partial<Record<ModeId, string>> = {};
    if (t) MODES.forEach((m) => t[m] && (files[m] = String(t[m])));
    const takes = t && Object.keys(files).length ? { bpm: Number(t.bpm ?? riff.bpm), offset: Number(t.offset ?? 0), files } : undefined;
    return { kind: "experiment", title, caption, experiment: { riff, one: { string: one.string, fret: one.fret }, takes } };
  }
  const list = Array.isArray(raw.riffs) ? raw.riffs : [raw];
  const riffs = list.map((r) => parseRiff(r as Record<string, unknown>));
  const long = riffs.some((r) => r.steps.length > 12 || r.parts?.some((p) => p.steps.length > 12));
  const layout = raw.layout === "side" || raw.layout === "stack" ? raw.layout : riffs.length > 1 && !long ? "side" : "stack";
  return { kind: "player", title, caption, mixer: raw.mixer === true, layout, riffs };
}

/** midi pitch of a note in a tuning */
export const pitchOf = (tuning: number[], n: TabNote) => tuning[6 - n.string] + n.fret;

/** string label for the left edge of a tab, like "A" or "D" */
export const stringName = (tuning: number[], s: number) => noteName(tuning[6 - s]);

/** strings a riff touches, drawn high to low like real tab */
export function usedStrings(steps: TabStep[]): number[] {
  const set = new Set<number>();
  steps.forEach((st) => st.notes.forEach((n) => set.add(n.string)));
  return [...set].sort((a, b) => a - b);
}

/** six-note cell from the post: HIGH low open low HIGH low */
export function builderSteps(b: { high: number; low: number; chug: number }, accents: number[]): TabStep[] {
  const hi = (fret: number): TabStep => ({ notes: [{ string: b.high, fret, accent: true }] });
  const lo = (fret: number): TabStep => ({ notes: [{ string: b.low, fret, accent: false }] });
  return accents.flatMap((a) => [hi(a), lo(b.chug), lo(0), lo(b.chug), hi(a), lo(b.chug)]);
}

/** the same riff, reshaped for each listening mode. the step count never changes, so the playhead can carry over. */
export function modeSteps(steps: TabStep[], one: { string: number; fret: number }, mode: ModeId): TabStep[] {
  if (mode === "original" || mode === "melody") return steps;
  return steps.map((st) => {
    if (!st.notes.length) return st;
    const accent = mode === "one" && st.notes.some((n) => n.accent);
    return { notes: [{ string: one.string, fret: one.fret, accent }] };
  });
}
