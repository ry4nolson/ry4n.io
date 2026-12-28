/* the song as something to look at. who's playing what, and when. the strip at the top and the lights on the neck both read this. */
import { arrange } from "./song";

export interface TabHit {
  /** counted from the low string, like the 3d ones */
  string: number;
  fret: number;
  muted: boolean;
}

export interface TabNote { at: number; hits: TabHit[]; muted: boolean }

export interface Tab {
  bpm: number;
  /** seconds in one step */
  step: number;
  seconds: number;
  notes: TabNote[];
  /** when each bar starts */
  bars: number[];
}

export function readTab(slug: string, tuning: number[]): Tab | null {
  const show = arrange(slug, tuning);
  if (!show) return null;
  const { song, steps, seconds } = show;
  return {
    bpm: song.bpm,
    step: 60 / song.bpm / song.beat,
    seconds,
    notes: steps.filter((s) => s.hits.length).map((s) => ({
      at: s.at,
      hits: s.hits.map((h) => ({ string: tuning.length - h.string, fret: h.fret, muted: h.muted })),
      muted: s.hits.every((h) => h.muted),
    })),
    bars: steps.filter((s) => s.bar).map((s) => s.at),
  };
}

/** which note you're hearing at t. -1 is before the first one */
export function noteAt(tab: Tab, t: number) {
  let lo = 0;
  let hi = tab.notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tab.notes[mid].at <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (midi: number) => NAMES[midi % 12];
