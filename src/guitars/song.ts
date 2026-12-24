/* the song for "play a show". frets are written against the lowest string, so it works on the seven string and
   the baritone too, just lower. a step is a sixteenth note. */

export interface Hit {
  /** counted from the low string. negative counts back from the high one */
  string: number;
  fret: number;
  muted?: boolean;
}

export interface Step {
  hits: Hit[];
  kick: boolean;
  snare: boolean;
  hat: boolean;
  crash: boolean;
  /** the bass guitar, in frets above the low string */
  bass: number | null;
}

export const BPM = 132;
export const STEP = 60 / BPM / 4;

const power = (f: number): Hit[] => [{ string: 0, fret: f }, { string: 1, fret: f + 2 }, { string: 2, fret: f + 2 }];
const chug = (): Hit[] => [{ string: 0, fret: 0, muted: true }, { string: 1, fret: 2, muted: true }];

interface Bar { play: (i: number) => Hit[]; kick: string; snare: string; hat: string; crash?: boolean; bass: number[] }

const on = (pattern: string, i: number) => pattern[i % 16] === "x";
const EIGHTHS = "x.x.x.x.x.x.x.x.";
const BACKBEAT = "....x.......x...";

/** x is a chug, a number rings a chord on that fret */
const riff = (line: string) => (i: number) => {
  const c = line[i % 16];
  return c === "x" ? chug() : c === "." ? [] : power(parseInt(c, 16));
};

/** "string:fret" per step. strings count down from the high one */
const lead = (line: string) => {
  const steps = line.split(" ");
  return (i: number): Hit[] => {
    const s = steps[i % 16];
    if (!s || s === ".") return [];
    const [string, fret] = s.split(":").map(Number);
    return [{ string: -string, fret }];
  };
};

const GALLOP = "x.xxx.xxx.xxx.xx";
const heavy = (line: string, bass: number[], crash = false): Bar => ({ play: riff(line), kick: GALLOP, snare: BACKBEAT, hat: EIGHTHS, bass, crash });
const open = (line: string, root: number, crash = false): Bar => ({ play: riff(line), kick: "x.....x.x.x.....", snare: BACKBEAT, hat: EIGHTHS, bass: [root], crash });
const solo = (line: string, root: number, crash = false): Bar => ({ play: lead(line), kick: "x..x..x.x..x..x.", snare: BACKBEAT, hat: EIGHTHS, bass: [root], crash });

const COUNT: Bar = { play: () => [], kick: "................", snare: "................", hat: "x...x...x...x...", bass: [] };

const BARS: Bar[] = [
  COUNT,
  heavy("x.xx3.xx5.xx6.5.", [0], true),
  heavy("x.xx3.xx5.xx3.2.", [0]),
  heavy("x.xx3.xx5.xx6.5.", [0]),
  heavy("x.xx7.xx6.xx5.3.", [0]),
  open("8.......a.......", 8, true),
  open("5.......7.....7.", 5),
  open("8.......a.......", 8, true),
  open("c.....a...8.7.5.", 3),
  solo("1:12 1:15 2:12 2:15 1:12 1:15 2:12 2:15 1:12 1:15 1:12 2:15 2:12 3:14 3:12 .", 0, true),
  solo("3:12 3:14 2:12 3:14 2:12 2:15 1:12 2:15 1:12 1:15 1:17 . 1:15 . 1:12 .", 3),
  solo("1:17 1:15 1:12 1:15 1:17 1:15 1:12 1:15 2:15 1:12 1:15 1:12 2:15 1:12 1:15 1:17", 5, true),
  solo("1:19 . . . 1:17 . 1:15 . 1:19 1:17 1:15 1:12 2:15 2:12 3:14 3:12", 7),
  heavy("x.xx3.xx5.xx6.5.", [0], true),
  heavy("x.xx3.xx5.xx3.2.", [0]),
  heavy("x.xx3.xx5.xx6.5.", [0], true),
  heavy("x.xx7.x.6.x.5.3.", [0]),
];

export const LENGTH = BARS.length * 16 + 1;

export function stepAt(n: number): Step {
  if (n === LENGTH - 1) return { hits: power(0), kick: true, snare: true, hat: false, crash: true, bass: 0 };
  const bar = BARS[Math.floor(n / 16)];
  const i = n % 16;
  const bass = bar.bass.length && i % 2 === 0 ? bar.bass[0] : null;
  return { hits: bar.play(i), kick: on(bar.kick, i), snare: on(bar.snare, i), hat: on(bar.hat, i), crash: !!bar.crash && i === 0, bass };
}
