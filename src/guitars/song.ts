/* the songs for "play a show". every guitar with strings has its own.

   a bar is one token per step, with spaces between:
     .            nothing
     x            a palm muted chug on the low strings
     5            a power chord, that fret on the lowest string
     3/7          tab. third string, seventh fret. 1 is the skinny one
     5/0+4/2      two strings at once
     G            a chord the song named
     !  or  ^     on the end: muted, or just the top strings
   or no spaces at all, one character a step, when it's only chugs and power chords (a is 10, b is 11).

   bass is however many notes you want, spread evenly over the bar, in frets above the guitar's low string. */

export interface Hit {
  /** counted from the high string, like tab */
  string: number;
  fret: number;
  muted: boolean;
}

export interface Step {
  hits: Hit[];
  kick: boolean;
  /** x is a hit, g is a quiet one, r is the rim */
  snare: string;
  /** x is closed, o is open */
  hat: string;
  crash: boolean;
  bass: { fret: number; long: number } | null;
  loud: boolean;
  /** true every couple of bars. the camera moves here */
  cut: boolean;
}

interface Groove { kick: string; snare: string; hat: string }

interface Part { guitar: string[]; bass?: string[]; drums: keyof typeof GROOVES; tone?: "clean" | "dirty" }

export interface Song {
  bpm: number;
  /** steps in a beat. 4 is straight, 3 is a shuffle */
  beat: 3 | 4;
  /** how late the off steps land, 0 to about 0.3 */
  swing?: number;
  tone: "clean" | "dirty";
  /** no fire, and the crowd takes it easy */
  calm?: boolean;
  chords?: Record<string, string>;
  parts: Record<string, Part>;
  play: string;
  end: string;
}

const E8 = "x.x.x.x.x.x.x.x.";
const BACK = "....x.......x...";
const GROOVES = {
  none: { kick: "................", snare: "................", hat: "................" },
  count: { kick: "................", snare: "................", hat: "x...x...x...x..." },
  rock: { kick: "x.....x.x.x.....", snare: BACK, hat: E8 },
  gallop: { kick: "x.xxx.xxx.xxx.xx", snare: BACK, hat: E8 },
  drive: { kick: "x..x..x.x..x..x.", snare: BACK, hat: E8 },
  thrash: { kick: "x...x...x...x...", snare: "..x...x...x...x.", hat: E8 },
  double: { kick: "xxxxxxxxxxxxxxxx", snare: BACK, hat: "x...x...x...x..." },
  half: { kick: "x..x..x....xx...", snare: "........x.......", hat: "x...x...x...o..." },
  punk: { kick: "x.....x.x.....x.", snare: BACK, hat: "o.o.o.o.o.o.o.o." },
  funk: { kick: "x..x..x...x..x..", snare: "....x..g.g..x..g", hat: "xxxxxxxxxxxxxxox" },
  train: { kick: "x...x...x...x...", snare: "ggxgggxgggxgggxg", hat: "................" },
  surf: { kick: "x.....x.x.....x.", snare: "....x.x.....x...", hat: E8 },
  bossa: { kick: "x.....xxx.....xx", snare: "r..r..r...r..r..", hat: E8 },
  folk: { kick: "x.......x.x.....", snare: "....r.......r...", hat: E8 },
  seven: { kick: "x.....x...x...", snare: "....x.......x.", hat: "x.x.x.x.x.x.x." },
  sevenSoft: { kick: "x.......x.....", snare: "....r.......r.", hat: "x.x.x.x.x.x.x." },
  shuffle: { kick: "x.....x....x", snare: "...x.....x..", hat: "x.xx.xx.xx.x" },
  stomp: { kick: "x.xx..x.xx..", snare: "...x.....x..", hat: "x..x..x..x.." },
  slow: { kick: "x....xx.....", snare: "...x.....x..", hat: "xxxxxxxxxxxx" },
} satisfies Record<string, Groove>;

const times = (n: number, s: string) => Array.from({ length: n }, () => s).join(" ");
/** the same bass note over and over */
const pump = (n: number, fret: number) => times(n, String(fret));

/* helpers for the ones that repeat a hand pattern over different chords */
const strum = (c: string) => `${c} . . . ${c} . ${c}^ . . . ${c}^ . ${c} . ${c}^ .`;
const pick = (low: string, a: string, b: string, c: string, top: string) => `${low} . ${b} . ${c} . ${a} . ${top} . ${b} . ${c} . ${a} .`;
const bossa = (low: string, top: string) => `${low} . . ${top} . . ${top} . ${low} . ${top} . . ${top} . .`;
const stab = (c: string) => `${c} . . . ${c} . ${c} . . . ${c} . ${c} . . .`;
const boogie = (a: string, b: string) => `${a} . ${a} ${b} . ${b} ${a} . ${a} ${b} . ${b}`;
const seven = (a: string, b: string, c: string, d: string) => `${a} . ${b} . ${c} . ${d} . ${c} . ${b} . ${c} .`;

export const SONGS: Record<string, Song> = {
  // the one he grabs without thinking. straight ahead metal
  schecter: {
    bpm: 132, beat: 4, tone: "dirty",
    parts: {
      in: { guitar: ["................"], drums: "count" },
      riff: { guitar: ["x.xx3.xx5.xx6.5.", "x.xx3.xx5.xx3.2.", "x.xx3.xx5.xx6.5.", "x.xx7.xx6.xx5.3."], bass: Array(4).fill(pump(8, 0)), drums: "gallop" },
      big: { guitar: ["8.......a.......", "5.......7.....7.", "8.......a.......", "c.....a...8.7.5."], bass: [pump(8, 8), pump(8, 5), pump(8, 8), pump(8, 12)], drums: "rock" },
      solo: {
        guitar: [
          "1/12 1/15 2/12 2/15 1/12 1/15 2/12 2/15 1/12 1/15 1/12 2/15 2/12 3/14 3/12 .",
          "3/12 3/14 2/12 3/14 2/12 2/15 1/12 2/15 1/12 1/15 1/17 . 1/15 . 1/12 .",
          "1/17 1/15 1/12 1/15 1/17 1/15 1/12 1/15 2/15 1/12 1/15 1/12 2/15 1/12 1/15 1/17",
          "1/19 . . . 1/17 . 1/15 . 1/19 1/17 1/15 1/12 2/15 2/12 3/14 3/12",
        ],
        bass: [pump(8, 0), pump(8, 3), pump(8, 5), pump(8, 7)], drums: "drive",
      },
    },
    play: "in riff big solo riff", end: "0",
  },

  // clean and pretty in seven, then not
  kardinal: {
    bpm: 138, beat: 4, tone: "clean",
    parts: {
      pretty: {
        guitar: [seven("5/7", "4/9", "3/9", "2/8"), seven("5/3", "4/5", "3/4", "2/5"), seven("6/3", "4/5", "3/4", "2/3"), seven("5/5", "4/7", "3/7", "2/7")],
        bass: ["0", "8", "3", "10"], drums: "sevenSoft",
      },
      heavy: { guitar: ["x.xx.x7.x.5.3.", "x.xx.x8.x.7.5.", "x.xx.x7.x.5.3.", "3.x3.x5.x5.7.."], bass: [pump(7, 0), pump(7, 0), pump(7, 0), "3 3 3 5 5 7 7"], drums: "seven", tone: "dirty" },
      lead: {
        guitar: [
          "2/12 . . 2/15 . 1/12 . 1/14 . 1/15 . 1/14 . .",
          "1/12 . . 2/15 . 2/12 . 3/14 . 3/12 . 3/14 . .",
          "1/15 . . 1/14 . 1/12 . 1/19 . 1/17 . 1/15 . .",
          "1/14 . . 1/12 . 1/14 . 1/17 . 1/14 . . . .",
        ],
        bass: [pump(7, 0), pump(7, 8), pump(7, 3), pump(7, 10)], drums: "seven", tone: "dirty",
      },
    },
    play: "pretty heavy lead heavy pretty", end: "6/0+5/2+4/2+3/0+2/0+1/0",
  },

  // funk. it's made of old clothes, it should dance
  headless: {
    bpm: 104, beat: 4, swing: 0.16, tone: "clean",
    chords: { E9: "5/7+4/6+3/7+2/7", A7: "4/5+3/6+2/5" },
    parts: {
      e: {
        guitar: ["E9 . . E9! . E9! E9 . . E9! E9 . E9! . E9 .", "E9 . . E9! . E9! E9 . 5/5 . 5/7 . 4/5 . 4/7 ."],
        bass: Array(2).fill("0 . . 0 . . 10 12 . . 0 . 7 . 10 ."), drums: "funk",
      },
      a: {
        guitar: ["A7 . . A7! . A7! A7 . . A7! A7 . A7! . A7 .", "A7 . . A7! . A7! A7 . 4/7 . 4/5 . 5/7 . 5/5 ."],
        bass: Array(2).fill("5 . . 5 . . 15 17 . . 5 . 12 . 15 ."), drums: "funk",
      },
      solo: {
        guitar: ["2/12 . 3/14 . 2/12 2/15 . 2/12 . . 3/14 3/12 . 3/14 . .", "1/12 . . 2/15 . 2/12 . 3/14 . 3/12 4/14 . 3/12 . . ."],
        bass: Array(2).fill("0 . . 0 . . 10 12 . . 0 . 7 . 10 ."), drums: "funk",
      },
    },
    play: "e e a e solo a e", end: "E9",
  },

  // a western, because texas
  baritone: {
    bpm: 126, beat: 4, tone: "clean",
    chords: { G: "5/3+4/2+3/0+2/1", D: "4/5+3/4+2/3+1/3", A: "5/5+4/4+3/2+2/3", "F#": "5/2+4/1+3/4+1/2" },
    parts: {
      ride: {
        guitar: ["6/0 . . . 6/3 . 6/5 . 5/2 . . . . . 6/5 .", "6/3 . . . 6/2 . 6/3 . 6/0 . . . . . . .", "6/0 . . . 6/3 . 6/5 . 5/2 . . . 5/5 . 5/3 .", "5/2 . . . . . 6/5 . 5/2 . . . . . . ."],
        bass: ["0 7 0 7", "0 7 0 7", "0 7 0 7", "7 2 7 2"], drums: "train",
      },
      town: {
        guitar: ["G", "D", "A", "F#"].map((c) => `${c} . . . ${c} . ${c}! ${c}! ${c} . . . ${c} . ${c}! ${c}!`),
        bass: ["8 15 8 15", "3 10 3 10", "10 17 10 17", "7 14 7 14"], drums: "train",
      },
      showdown: {
        guitar: ["0...3.5.7.....5.", "3...2.3.0.......", "0...3.5.7...a.8.", "7.....5.7......."],
        bass: [pump(8, 0), "3 3 2 3 0 0 0 0", pump(8, 0), pump(8, 7)], drums: "surf", tone: "dirty",
      },
    },
    play: "ride town showdown showdown", end: "0",
  },

  // country. it's a tele
  tele: {
    bpm: 116, beat: 4, tone: "clean",
    chords: { hi: "2/8+1/7", up: "2/10+1/8", top: "2/12+1/10" },
    parts: {
      g: {
        guitar: ["6/3 . 5/1 5/2 . 4/0 . 4/2 . 4/0 5/2 . 5/0 . 6/3 .", "6/3 . 5/1 5/2 . 4/0 . 4/2 . 3/0 . 3/0 4/3 4/2 4/0 ."],
        bass: ["3 10 3 10", "3 10 3 10"], drums: "train",
      },
      turn: {
        guitar: ["5/3 . 4/1 4/2 . 3/0 . 3/2 . 3/0 4/2 . 4/0 . 5/3 .", "4/0 . 3/2 . 2/3 . 3/2 . 4/0 . 3/2 . 2/1 . 2/3 ."],
        bass: ["8 15 8 15", "10 17 10 17"], drums: "train",
      },
      twang: {
        guitar: ["hi . hi . up . top . . . up . hi . . .", "1/3 . 2/5 2/3 . 3/4 . 3/2 3/0 . 4/2 . 4/0 . 5/2 ."],
        bass: ["3 10 3 10", "3 10 3 2"], drums: "train",
      },
    },
    play: "g g turn g twang twang turn g", end: "6/3+5/2+4/0+3/0+2/0+1/3",
  },

  // it came out of a hurricane. thrash
  silvertone: {
    bpm: 184, beat: 4, tone: "dirty",
    parts: {
      storm: { guitar: ["x.xxx.xx1.xxx.3.", "x.xxx.xx1.0.3.1.", "x.xxx.xx1.xxx.3.", "x.xxx.xx6.5.3.1."], bass: Array(4).fill(pump(8, 0)), drums: "thrash" },
      surge: { guitar: ["5.5.3.3.1.1.0.0.", "5.5.3.3.1.1.3.3.", "5.5.3.3.1.1.0.0.", "8.8.7.7.5.5.3.1."], bass: Array(4).fill("5 5 3 3 1 1 0 0"), drums: "double" },
      solo: {
        guitar: [
          "1/12 1/13 1/15 1/13 1/12 2/15 2/13 2/15 1/12 1/13 1/15 1/13 1/12 2/15 2/13 2/12",
          "3/14 3/16 2/13 2/15 1/12 2/15 2/13 3/16 3/14 3/16 2/13 2/15 1/12 1/13 1/15 1/17",
          "1/20 . 1/19 . 1/17 1/19 1/17 1/15 1/13 . 1/15 . 1/13 1/12 2/15 2/13",
          "1/12 2/15 2/13 1/12 2/15 2/13 1/13 1/12 2/15 1/15 1/13 1/12 1/17 1/15 1/19 .",
        ],
        bass: [pump(8, 0), pump(8, 5), pump(8, 1), pump(8, 0)], drums: "double",
      },
      wreck: { guitar: ["0...x.x.1...x.x.", "0...x.x.3.1.0...", "0...x.x.1...x.x.", "6...5...3...1..."], bass: ["0 0 1 1", "0 0 3 0", "0 0 1 1", "6 5 3 1"], drums: "half" },
    },
    play: "storm surge storm solo wreck storm", end: "0",
  },

  // slow blues. that one's got feelings
  signed: {
    bpm: 62, beat: 3, tone: "dirty", calm: true,
    parts: {
      ask: {
        guitar: ["3/7 . 2/5 2/8 . . 2/5 . 3/7 3/5 . 4/7", "4/7 . . . . 4/5 4/7 . 3/5 3/7 . .", "1/5 . 1/8 1/5 . 2/8 2/6 . . 2/5 . 3/7", "2/5 . . . . 3/7 3/5 . 4/7 . . ."],
        bass: ["5 . 12 5", "5 . 12 5", "10 . 5 10", "5 . 12 5"], drums: "slow",
      },
      answer: {
        guitar: ["1/8 . . 1/10 . 1/8 1/5 . . 2/8 . .", "1/7 . . 1/10 . 1/7 2/8 . . 1/3 . .", "1/5 . 2/8 2/5 . 3/7 3/5 . 3/7 2/5 2/8 1/5", "1/4 . . 1/7 . 1/4 2/5 . . . . ."],
        bass: ["1 . 8 1", "3 . 10 3", "5 . 12 5", "0 . 7 0"], drums: "slow",
      },
    },
    play: "ask answer", end: "6/5+5/7+4/7+3/5+2/5+1/5",
  },

  // big dumb stomp
  bullseye: {
    bpm: 98, beat: 3, tone: "dirty",
    parts: {
      stomp: { guitar: ["0.x3.x5.x3.x", "0.x3.x6.53..", "0.x3.x5.x3.x", "0.x7.x6.53.."], bass: ["0 3 5 3", "0 3 6 3", "0 3 5 3", "0 7 6 3"], drums: "stomp" },
      lift: { guitar: ["5.x5.x3.x3.x", "0.x0.x..3.5."], bass: ["5 5 3 3", "0 0 3 5"], drums: "shuffle" },
      solo: {
        guitar: [
          "1/12 2/15 1/12 2/12 1/12 2/15 3/14 2/12 3/14 3/12 3/14 4/14",
          "1/15 1/12 2/15 1/15 1/12 2/15 1/17 1/15 1/12 2/15 2/12 3/14",
          "1/19 . 1/17 1/19 . 1/15 1/17 . 1/15 1/12 . .",
          "1/22 . . 1/19 . . 1/22 . . . . .",
        ],
        bass: [pump(4, 0), pump(4, 0), pump(4, 5), pump(4, 7)], drums: "shuffle",
      },
    },
    play: "stomp lift solo stomp", end: "0",
  },

  // punk, to go with the paint job
  ibanez: {
    bpm: 184, beat: 4, tone: "dirty",
    parts: {
      loud: { guitar: ["5.5.5.5.5.5.5.5.", "1.1.1.1.1.1.1.1.", "8.8.8.8.8.8.8.8.", "3.3.3.3.3.3.3.5."], bass: [pump(8, 5), pump(8, 1), pump(8, 8), pump(8, 3)], drums: "punk" },
      hold: { guitar: ["5!", "1!", "8!", "3!"].map((c) => `${times(8, `${c} .`)}`), bass: [pump(8, 5), pump(8, 1), pump(8, 8), pump(8, 3)], drums: "rock" },
      sing: {
        guitar: [
          "5/7+3/9 . . . 5/7+3/9 . 5/5+3/7 . 5/3+3/5 . . . 5/5+3/7 . . .",
          "5/3+3/5 . . . 5/3+3/5 . 5/0+3/2 . 5/3+3/5 . . . . . . .",
          "5/7+3/9 . . . 5/7+3/9 . 5/5+3/7 . 5/7+3/9 . . . 5/10+3/12 . . .",
          "5/5+3/7 . . . 5/5+3/7 . 5/3+3/5 . 5/2+3/4 . . . . . . .",
        ],
        bass: [pump(8, 5), pump(8, 1), pump(8, 8), pump(8, 3)], drums: "punk",
      },
    },
    play: "loud hold loud sing sing loud", end: "5",
  },

  // seven strings and a killswitch. the stutters are the killswitch
  legator: {
    bpm: 96, beat: 4, tone: "dirty",
    parts: {
      quiet: { guitar: ["5/2 . . 4/4 . . 3/4 . . 2/3 . . 3/4 . 4/4 .", "6/3 . . 4/5 . . 3/4 . . 2/3 . . 3/4 . 4/5 ."], bass: ["0", "8"], drums: "none", tone: "clean" },
      low: { guitar: ["x..x..x.x..xx...", "x..x..x.1..3....", "x..x..x.x..xx...", "x..x..6.5..3.1.."], bass: ["0 . . 0 . . 0 . 0 . . 0 0 . . .", "0 . . 0 . . 0 . 1 . . 3 . . . .", "0 . . 0 . . 0 . 0 . . 0 0 . . .", "0 . . 0 . . 6 . 5 . . 3 . 1 . ."], drums: "half" },
      cut: { guitar: ["0.0.000.0.0.000.", "3.3.333.1.1.111."], bass: ["0 0", "3 1"], drums: "half" },
    },
    play: "quiet low cut low", end: "0",
  },

  // it has a floating trem, so it surfs
  eart: {
    bpm: 164, beat: 4, tone: "clean",
    chords: { Am: "5/0+4/2+3/2+2/1", F: "4/3+3/2+2/1+1/1", Dm: "4/0+3/2+2/3+1/1", E: "6/0+5/2+4/2+3/1" },
    parts: {
      wave: {
        guitar: [
          `${times(4, "5/0")} 5/2 5/2 5/3 5/3 ${times(4, "5/2")} 5/0 5/0 6/4 6/4`,
          `${times(4, "5/0")} 5/3 5/3 4/0 4/0 ${times(8, "4/2")}`,
          `${times(4, "4/3")} 4/2 4/2 4/0 4/0 ${times(4, "4/2")} 4/0 4/0 5/3 5/3`,
          `${times(4, "5/2")} 5/3 5/3 5/2 5/2 ${times(8, "5/0")}`,
        ],
        bass: [pump(8, 5), pump(8, 5), pump(8, 10), "0 0 0 0 5 5 5 5"], drums: "surf",
      },
      beach: { guitar: ["Am", "F", "Dm", "E"].map(stab), bass: [pump(8, 5), pump(8, 1), pump(8, 10), pump(8, 0)], drums: "surf" },
      high: { guitar: ["1/5 . . . 1/8 . 1/7 . 1/5 . . . 1/4 . 1/5 .", "1/7 . . . . . 1/5 . 1/4 . . . 2/5 . . ."], bass: [pump(8, 5), pump(8, 0)], drums: "surf" },
    },
    play: "wave beach wave high high wave", end: "Am",
  },

  // a bar band on a friday
  xaviere: {
    bpm: 132, beat: 3, tone: "dirty",
    parts: {
      lick: {
        guitar: ["3/7 . 2/5 2/8 . 2/5 3/7 . 3/5 4/7 . .", "1/5 . 1/8 1/5 . 2/8 1/5 . 2/8 2/5 . 3/7", "1/8 . 1/5 2/8 . 1/5 1/8 . 1/5 1/10 . 1/8", "1/5 . . 2/8 . 2/5 3/7 . 3/5 4/7 . ."],
        bass: ["5 9 12 14", "5 9 12 14", "10 14 17 14", "5 9 12 7"], drums: "shuffle",
      },
      twelve: {
        guitar: "AAAADDAAEDAE".split("").map((c) => (c === "A" ? boogie("5/0+4/2", "5/0+4/4") : c === "D" ? boogie("4/0+3/2", "4/0+3/4") : boogie("6/0+5/2", "6/0+5/4"))),
        bass: "AAAADDAAEDAE".split("").map((c) => (c === "A" ? "5 9 12 14" : c === "D" ? "10 14 17 19" : "0 4 7 9")), drums: "shuffle",
      },
    },
    play: "lick twelve", end: "5/0+4/2+3/2+2/2",
  },

  // campfire
  luna: {
    bpm: 94, beat: 4, tone: "clean", calm: true,
    chords: { G: "6/3+5/2+4/0+3/0+2/3+1/3", C: "5/3+4/2+3/0+2/3+1/3", Em: "6/0+5/2+4/2+3/0+2/3+1/3", D: "4/0+3/2+2/3+1/2" },
    parts: {
      pick: {
        guitar: [pick("6/3", "4/0", "3/0", "2/3", "1/3"), pick("5/3", "4/2", "3/0", "2/3", "1/3"), pick("6/0", "4/2", "3/0", "2/3", "1/3"), pick("4/0", "3/2", "3/2", "2/3", "1/2")],
        drums: "none",
      },
      strum: { guitar: ["G", "C", "Em", "D"].map(strum), bass: ["3 . 3 10", "8 . 8 3", "0 . 0 7", "10 . 10 5"], drums: "folk" },
    },
    play: "pick strum strum", end: "G",
  },

  // bossa nova. nylon strings, it's basically the law
  tagima: {
    bpm: 136, beat: 4, tone: "clean", calm: true,
    parts: {
      comp: {
        guitar: [
          bossa("6/5", "4/5+3/5+2/5"), bossa("5/5", "4/4+3/5+2/5"), bossa("6/3", "4/4+3/4+2/3"), bossa("5/3", "4/5+3/4+2/5"),
          bossa("6/2", "4/2+3/2+2/1"), bossa("5/2", "4/1+3/2+2/0"), bossa("6/0", "4/2+3/0+2/0"), bossa("6/0", "4/2+3/0+2/3"),
        ],
        drums: "bossa",
      },
      tune: {
        guitar: ["1/5 . . . 1/7 . 1/8 . 1/7 . . . 1/5 . . .", "1/5 . . . 1/2 . . . 2/5+3/5 . . . . . . .", "2/3 . . . 1/3 . . . 1/7 . . . 1/5 . 1/3 .", "1/3+2/5 . . . 1/0 . . . 5/3+3/4 . . . . . . ."],
        bass: ["5 . . 5 0 . . 0", "10 . . 10 5 . . 5", "3 . . 3 10 . . 10", "8 . . 8 3 . . 3"], drums: "bossa",
      },
      home: { guitar: [bossa("6/5", "4/5+3/5+2/5"), bossa("5/5", "4/4+3/5+2/5"), bossa("6/3", "4/4+3/4+2/3"), bossa("6/3", "4/4+3/4+2/3")], drums: "bossa" },
    },
    play: "comp tune home", end: "6/3+4/4+3/4+2/3",
  },

  // for once the bass gets the solo
  bass: {
    bpm: 102, beat: 4, swing: 0.14, tone: "clean",
    parts: {
      e: { guitar: ["4/0 . . 4/0 . 2/2 4/0! . . 4/0 . 2/0 2/2 . 4/3 .", "4/0 . . 4/0 . 2/2 4/0! . 3/5 . 3/2 . 4/3 . 3/0 ."], drums: "funk" },
      a: { guitar: ["3/0 . . 3/0 . 1/2 3/0! . . 3/0 . 1/0 1/2 . 3/3 .", "3/0 . . 3/0 . 1/2 3/0! . 3/5 . 3/3 . 3/2 . 4/3 ."], drums: "funk" },
      solo: { guitar: ["1/9 . 1/7 1/9 . 2/9 . 2/7 2/9 . 1/7 . 2/9 2/7 3/7 .", "1/12 . 1/9 1/12 . 1/9 1/7 . 2/9 1/7 1/9 . 4/0 . 2/2 ."], drums: "funk" },
    },
    play: "e e a e solo a e", end: "4/0+2/2",
  },
};

/* ---------- reading them ---------- */

function read(token: string, song: Song, strings: number): Hit[] {
  if (token === ".") return [];
  const muted = token.endsWith("!") || token === "x";
  const top = token.endsWith("^");
  const name = token.replace(/[!^]$/, "");
  if (name === "x") return [{ string: strings, fret: 0, muted }, { string: strings - 1, fret: 2, muted }];
  if (/^\d+$/.test(name)) return [0, 2, 2].map((up, i) => ({ string: strings - i, fret: Number(name) + up, muted }));
  const hits = (song.chords?.[name] ?? name).split("+").map((n) => {
    const [string, fret] = n.split("/").map(Number);
    return { string, fret, muted };
  });
  return top ? hits.filter((h) => h.string <= 3) : hits;
}

/** a compact bar has no spaces, and its frets are one digit each */
const tokens = (bar: string) => (bar.includes(" ") ? bar.split(" ") : bar.split("").map((c) => (/[0-9a-f]/.test(c) ? String(parseInt(c, 16)) : c)));

/** the whole song, one step at a time. at is in seconds */
export function arrange(slug: string, tuning: number[]): { song: Song; steps: (Step & { at: number })[]; seconds: number } | null {
  const song = SONGS[slug];
  if (!song) return null;
  const strings = tuning.length;
  const step = 60 / song.bpm / song.beat;
  const steps: (Step & { at: number })[] = [];
  let bars = 0;
  for (const name of song.play.split(" ")) {
    const part = song.parts[name];
    const groove = GROOVES[part.drums];
    part.guitar.forEach((bar, b) => {
      const line = tokens(bar);
      const bass = part.bass?.[b]?.split(" ") ?? [];
      const every = line.length / (bass.length || 1);
      line.forEach((token, i) => {
        const note = bass.length && i % every === 0 ? bass[i / every] : ".";
        let rest = 1;
        while (bass[i / every + rest] === ".") rest++;
        steps.push({
          at: (steps.length + (i % 2 ? song.swing ?? 0 : 0)) * step,
          hits: read(token, song, strings),
          kick: groove.kick[i] === "x",
          snare: groove.snare[i].replace(".", ""),
          hat: groove.hat[i].replace(".", ""),
          crash: b === 0 && i === 0 && !song.calm && part.drums !== "count" && part.drums !== "none",
          bass: note === "." ? null : { fret: Number(note), long: rest * every * step },
          loud: (part.tone ?? song.tone) === "dirty",
          cut: i === 0 && bars > 0 && bars % 2 === 0,
        });
      });
      bars++;
    });
  }
  const loud = song.tone === "dirty";
  const last = read(song.end, song, strings);
  const home = Math.min(...last.map((h) => tuning[strings - h.string] + h.fret)) - tuning[0];
  steps.push({ at: steps.length * step, hits: last, kick: true, snare: song.calm ? "" : "x", hat: "", crash: !song.calm, bass: song.parts[song.play.split(" ").at(-1)!].bass ? { fret: home, long: 2 } : null, loud, cut: false });
  return { song, steps, seconds: steps.length * step };
}
