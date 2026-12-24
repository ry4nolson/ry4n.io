/* what each guitar is made of. the words about them live in content/guitars/. */
import type { GuitarSpec } from "./build";
import {
  batwing, bound, bullseye, burl, diamond, donor, fabric, fade, printedTele, quilted, redStripe, scraps, solid, splatter, sticks, sunburst, texasBeard, through, wood, worn,
} from "./finishes";
import type { Pt } from "./outlines";

const E = [40, 45, 50, 55, 59, 64];
const ROSEWOOD = "#3b2218";
const EBONY = "#17120f";
const MAPLE = "#e2ae6a";
const BLACK = "#151515";
const CHROME = "#cfd0d2";
const GOLD = "#d9a944";

const blueQuilt = quilted({ mid: "#6f9fa0", light: "#d5e5bf", dark: "#1f4f6e", edge: "#123f78", reach: 2.9, trim: "#efe3bd" });

const STRAT_GUARD: Pt[] = [
  [-1.15, 8.7, 1], [-2.0, 8.5], [-3.0, 9.2], [-4.2, 9.4], [-4.4, 7.6], [-3.9, 5.6], [-3.4, 3.4], [-2.9, 1.2], [-1.8, 0.9, 1], [1.6, 0.9, 1],
  [2.0, -1.2], [3.2, -3.2], [4.3, -3.3], [4.9, -1.9], [4.5, 0.4], [3.9, 2.4], [3.7, 4.2], [4.1, 6.4], [4.3, 7.8], [3.6, 7.6], [2.6, 6.6], [1.6, 6.4], [1.15, 7.0, 1],
];

const BRIDGE_PLATE: Pt[] = [
  [-1.65, 0.45, 1], [-1.57, 0.67], [-1.35, 0.75, 1], [1.35, 0.75, 1], [1.57, 0.67], [1.65, 0.45, 1],
  [1.65, -2.05, 1], [1.57, -2.27], [1.35, -2.35, 1], [-1.35, -2.35, 1], [-1.57, -2.27], [-1.65, -2.05, 1],
];

export const SPECS: Record<string, GuitarSpec> = {
  schecter: {
    shimmer: 1.5, body: "superstrat", depth: 1.7, round: 0.3, carve: 0.6, front: blueQuilt, side: "#14314f", back: "#14314f", coat: "gloss",
    neck: { joint: "bolt", screws: "ferrules", scale: 25.5, frets: 24, board: ROSEWOOD, wood: "#b98a55", inlay: "bats", binding: "#efe3bd", head: "pointed", headFront: blueQuilt, headSide: "#14314f", nut: "#222222" },
    tuning: E, hardware: "#3a3a3d", bridge: "hardtail",
    pickups: [{ id: "neck", kind: "humbucker", y: 5.0, color: BLACK }, { id: "bridge", kind: "humbucker", y: 1.5, color: BLACK }],
    controls: [{ kind: "knob", x: 3.3, y: 0.4, color: BLACK }, { kind: "knob", x: 4.0, y: -1.8, color: BLACK }, { kind: "switch", x: 3.0, y: -3.2, color: "#3a3a3d" }],
  },
  kardinal: {
    shimmer: 1.5, body: "doublecut", depth: 1.7, round: 0.3, carve: 0.6, coat: "gloss",
    front: quilted({ mid: "#e9a012", light: "#ffd34a", dark: "#8f4a06", edge: "#8c3408", reach: 2.5, trim: "#d8a878" }),
    side: "#7a3213", back: through("#7a3213", "#8a3f1d", "#3a160a"),
    neck: { joint: "through", scale: 25, frets: 24, board: EBONY, wood: "#8a3f1d", inlay: "dots", head: "slanted", headFront: wood("#a8451d", "#5a1e0a"), headSide: "#8a3f1d", nut: "#1a1a1a" },
    tuning: E, hardware: "#2e2e30", bridge: "hardtail",
    pickups: [{ id: "neck", kind: "active", y: 4.7, color: BLACK }, { id: "bridge", kind: "active", y: 1.7, color: BLACK }],
    controls: [{ kind: "knob", x: 4.1, y: 0.4, color: BLACK }, { kind: "knob", x: 4.8, y: -1.9, color: BLACK }, { kind: "switch", x: 3.0, y: -3.2, color: "#3a3a3d" }],
  },
  headless: {
    raw: "#8f2c14", body: "coffin", depth: 1.7, round: 0.05, front: fabric, side: "#a93315", back: scraps, coat: "satin",
    neck: { joint: "bolt", scale: 24.75, frets: 22, board: "#4a2c22", wood: "#c98a4a", inlay: "dots", head: "headless", headFront: solid(BLACK), headSide: BLACK, nut: "#1a1a1a" },
    tuning: E, hardware: "#77787a", bridge: "headless", bridgeColor: "#232325",
    pickups: [{ id: "neck", kind: "humbucker", y: 5.7, color: BLACK }, { id: "bridge", kind: "humbucker", y: 1.6, color: BLACK }],
    controls: [{ kind: "switch", x: 2.6, y: 3.6, color: "#4a4a4c" }, { kind: "knob", x: 3.0, y: -0.2, color: BLACK }],
  },
  deco: {
    body: "sticks", depth: 1.6, front: sticks, side: "#a8661f", back: "#a8661f", coat: "satin", pockets: [[0, 2.5, 2.9, 1.6]], spots: { "pickup-hole": [0, 2.5] },
    neck: { joint: "bolt", scale: 25.5, frets: 24, board: "#2a1b14", wood: "#b8824a", inlay: "dots", head: "jackson", headFront: wood("#b98a54", "#5e3a18"), headSide: "#9c6c3a", nut: "#8a8a8c" },
    // it's hanging on the wall with no strings and no pickup, so that's how it is here
    hardware: CHROME, bridge: "floyd",
    controls: [{ kind: "knob", x: 2.3, y: 0.6, color: "#a8621f" }],
  },
  baritone: {
    letters: true, raw: "#c98d52", body: "texas", depth: 1.6, round: 0.1, front: texasBeard, side: "#ee7424", back: "#e5681c", coat: "satin",
    plates: [{ outline: [[2.2, 1.6, 1], [3.0, 2.4], [3.8, 1.9], [4.7, -0.2], [4.6, -1.0, 1], [3.4, -1.2]], color: "#17130f" }, { outline: BRIDGE_PLATE, color: "#17130f" }],
    neck: { joint: "bolt", scale: 27, frets: 21, board: EBONY, wood: "#7a4a28", inlay: "blocks", binding: "#efe6cc", head: "headless", headFront: solid("#3a2a20"), headSide: "#3a2a20" },
    tuning: [35, 40, 45, 50, 54, 59], hardware: "#2e2e30", bridge: "headless", bridgeColor: "#1b1b1d",
    pickups: [{ id: "neck", kind: "oval", y: 6.4, color: "#17130f" }, { id: "bridge", kind: "single", y: 2.1, color: "#17130f", ring: "#17130f", slant: -10 }],
    controls: [{ kind: "switch", x: 3.3, y: 1.0, color: "#77787a" }, { kind: "jack", x: 4.0, y: -0.5, color: "#9a9a9c" }],
  },
  tele: {
    body: "telecaster", depth: 1.7, round: 0.14, front: printedTele, side: "#e8741c", back: "#e8741c", coat: "gloss",
    neck: { joint: "bolt", skunk: true, scale: 25.5, frets: 21, board: MAPLE, wood: "#d99e58", inlay: "dots", inlayColor: "#161412", head: "tele", headFront: wood("#e2ae6a", "#b87a34"), headSide: "#d99e58" },
    tuning: E, hardware: GOLD, bridge: "hardtail", bridgeColor: "#2a2a2c",
    pickups: [{ id: "neck", kind: "humbucker", y: 6.0, color: BLACK, ring: "#ffe100" }, { id: "bridge", kind: "humbucker", y: 1.9, color: BLACK, ring: "#ffe100" }],
    controls: [{ kind: "knob", x: 3.2, y: 1.2, color: "#b9babd" }, { kind: "switch", x: 4.2, y: -0.8, color: CHROME }],
  },
  jag: {
    raw: "#e07412", body: "offset", depth: 1.7, round: 0.3, carve: 0.6, front: donor, side: "#ef7d14", back: "#ef7d14", coat: "matte", hardware: BLACK,
    pocketTo: 6.0,
    pockets: [[0, 1.6, 2.9, 1.6]],
  },
  silvertone: {
    body: "batwing", depth: 1.6, round: 0.08, front: batwing, side: "#0d0d0e", back: "#0d0d0e", coat: "gloss",
    neck: { joint: "bolt", scale: 25.5, frets: 24, board: "#4a2c1c", wood: "#1a1413", inlay: "dots", head: "beak", headFront: redStripe, headSide: "#0d0d0e", nut: "#e9dcb8" },
    tuning: E, hardware: "#3a3a3d", bridge: "tom", bridgeColor: "#77777a",
    pickups: [{ id: "neck", kind: "humbucker", y: 5.9, color: "#d98a55", ring: "#141414" }, { id: "bridge", kind: "humbucker", y: 1.9, color: "#d98a55", ring: "#141414" }],
    controls: [{ kind: "knob", x: 4.5, y: -1.7, color: BLACK }, { kind: "button", x: 5.4, y: -3.0, color: "#b9b9b4" }, { kind: "knob", x: 6.5, y: -4.7, color: BLACK }],
  },
  signed: {
    body: "strat", depth: 1.7, round: 0.32, carve: 0.5, front: sunburst, side: "#140b07", back: "#140b07", coat: "gloss",
    plates: [{ outline: STRAT_GUARD, color: "#f3efe4" }],
    neck: { joint: "bolt", skunk: true, scale: 25.5, frets: 21, board: "#4a2c1c", wood: MAPLE, inlay: "dots", head: "strat", headFront: wood("#e2ae6a", "#b87a34"), headSide: "#d99e58" },
    tuning: E, hardware: CHROME, bridge: "trem",
    pickups: [
      { id: "neck", kind: "single", y: 6.1, color: "#f7f4ea" }, { id: "middle", kind: "single", y: 3.9, color: "#f7f4ea" },
      { id: "bridge", kind: "single", y: 1.8, color: "#f7f4ea", slant: 9 },
    ],
    controls: [
      { kind: "knob", x: 2.9, y: 1.2, color: "#f7f4ea" }, { kind: "knob", x: 3.5, y: -0.4, color: "#f7f4ea" }, { kind: "knob", x: 3.9, y: -2.0, color: "#f7f4ea" },
      { kind: "switch", x: 2.7, y: 2.9, color: "#f7f4ea" }, { kind: "jack", x: 5.2, y: -2.5, color: CHROME },
    ],
  },
  bullseye: {
    body: "singlecut", depth: 1.8, round: 0.14, front: bullseye, side: "#efece2", back: "#efece2", coat: "gloss",
    neck: { joint: "set", scale: 24.75, frets: 22, board: ROSEWOOD, wood: "#5a3420", inlay: "blocks", binding: "#efe9d8", head: "book", headFront: diamond, headSide: "#121212" },
    tuning: E, hardware: GOLD, bridge: "tom", bridgeColor: "#cfc6a8",
    pickups: [{ id: "neck", kind: "active", y: 6.2, color: BLACK, ring: "#141414" }, { id: "bridge", kind: "active", y: 1.7, color: BLACK, ring: "#141414" }],
    controls: [
      { kind: "knob", x: 3.6, y: -0.4, color: BLACK }, { kind: "knob", x: 5.2, y: -0.8, color: BLACK }, { kind: "knob", x: 3.2, y: -2.6, color: BLACK },
      { kind: "knob", x: 4.8, y: -3.0, color: BLACK }, { kind: "switch", x: -3.4, y: 8.4, color: GOLD },
    ],
  },
  ibanez: {
    body: "gax", depth: 1.7, round: 0.32, carve: 0.5, front: worn, side: "#17120f", back: "#17120f", coat: "satin",
    neck: { joint: "bolt", scale: 24.75, frets: 22, board: ROSEWOOD, wood: "#2a1a14", inlay: "dots", head: "slanted", headFront: worn, headSide: "#17120f" },
    tuning: E, hardware: CHROME, bridge: "tom",
    pickups: [{ id: "neck", kind: "humbucker", y: 5.7, color: BLACK, ring: "#141414" }, { id: "bridge", kind: "humbucker", y: 1.9, color: BLACK, ring: "#141414" }],
    controls: [
      { kind: "knob", x: 4.0, y: 0.9, color: "#b9b5a9" }, { kind: "knob", x: 2.7, y: -0.5, color: "#b9b5a9" }, { kind: "knob", x: 4.3, y: -1.7, color: "#b9b5a9" },
      { kind: "knob", x: 2.9, y: -3.0, color: "#b9b5a9" }, { kind: "switch", x: 3.0, y: 2.0, color: CHROME },
    ],
  },
  legator: {
    body: "horned", depth: 1.6, round: 0.3, carve: 0.22, front: solid("#5d666e"), side: "#565f67", back: "#565f67", coat: "matte",
    neck: { joint: "bolt", screws: "ferrules", scale: 27, trebleScale: 25.5, frets: 24, board: "#5a3626", wood: "#a8683c", inlay: "dots", head: "reverse7", headFront: solid("#4c545b"), headSide: "#8a4a2c", nut: "#141414" },
    tuning: [35, 40, 45, 50, 55, 59, 64], hardware: "#1d1d1f", bridge: "hardtail",
    pickups: [{ id: "neck", kind: "humbucker", y: 5.0, color: BLACK, slant: 4 }, { id: "bridge", kind: "humbucker", y: 1.9, color: BLACK, slant: 15 }],
    controls: [{ kind: "switch", x: 3.6, y: 2.4, color: "#2e2e30" }, { kind: "button", x: 3.0, y: 1.0, color: "#c9242b" }, { kind: "knob", x: 3.9, y: -0.6, color: BLACK }],
  },
  eart: {
    shimmer: 1, body: "eart", depth: 1.6, round: 0.12, front: burl, side: "#1b1a1c", back: "#1b1a1c", coat: "satin",
    neck: { joint: "bolt", screws: "ferrules", scale: 25.5, frets: 24, board: "#4a2a24", wood: "#a86f42", inlay: "dots", head: "headless", headFront: solid(BLACK), headSide: BLACK, nut: "#1a1a1a" },
    tuning: E, hardware: "#77787a", bridge: "headless", bridgeColor: "#1f1f21",
    pickups: [{ id: "neck", kind: "covered", y: 4.9, color: "#a9abad" }, { id: "bridge", kind: "covered", y: 1.9, color: "#a9abad" }],
    controls: [{ kind: "bar", x: 2.6, y: 1.4, color: "#1f1f21" }, { kind: "switch", x: 3.6, y: 3.0, color: "#2e2e30" }, { kind: "knob", x: 3.5, y: 1.2, color: BLACK }, { kind: "knob", x: 4.2, y: -0.4, color: BLACK }],
  },
  xaviere: {
    shimmer: 1.5, body: "singlecut", depth: 1.8, round: 0.24, carve: 0.6, coat: "gloss",
    front: quilted({ mid: "#1f8a4a", light: "#5fd07f", dark: "#07331c", edge: "#04190f", reach: 2.9, trim: "#e6e2cf" }),
    side: "#0a2015", back: "#0a2015",
    neck: { joint: "set", scale: 24.75, frets: 22, board: ROSEWOOD, wood: "#5a3420", inlay: "dots", binding: "#e6e2cf", head: "book", headFront: bound("#131313", "#e6e2cf", 0.1), headSide: "#131313" },
    tuning: E, hardware: CHROME, bridge: "tom",
    pickups: [{ id: "neck", kind: "covered", y: 6.2, color: "#c9c9cb", ring: "#efdca4" }, { id: "bridge", kind: "covered", y: 1.9, color: "#c9c9cb", ring: "#efdca4" }],
    controls: [
      { kind: "knob", x: 4.9, y: -0.4, color: "#a85a24" }, { kind: "knob", x: 3.2, y: -1.4, color: "#a85a24" }, { kind: "knob", x: 4.9, y: -2.6, color: "#a85a24" },
      { kind: "knob", x: 3.3, y: -3.6, color: "#a85a24" }, { kind: "switch", x: -3.4, y: 8.6, color: "#efe6cc" },
    ],
  },
  luna: {
    body: "acoustic", depth: 4.2, round: 0.12, coat: "satin",
    front: (p) => {
      wood("#8a5230", "#3a1a0c", "#4a2412")(p);
      const { ctx } = p;
      ctx.fillStyle = "#0a0605";
      ctx.beginPath();
      ctx.ellipse(0, 6.0, 1.95, 2.0, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = "#1f0f08";
      ctx.lineWidth = 0.28;
      ctx.stroke();
      ctx.strokeStyle = "#cbb48c";
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.ellipse(0, 6.0, 2.18, 2.23, 0, 0, 7);
      ctx.stroke();
    },
    side: "#3a1a14", back: "#3a1a14",
    neck: { joint: "set", scale: 25.5, frets: 20, board: EBONY, wood: "#4a2618", inlay: "dots", head: "book", headFront: wood("#4a2a1a", "#1f0f08"), headSide: "#3a1a14" },
    tuning: E, voice: "acoustic", stringColor: "#c99a5a", hardware: CHROME, bridge: "pinned", bridgeColor: "#15110f",
  },
  tagima: {
    body: "florentine", depth: 2.2, round: 0.12, coat: "satin",
    front: (p) => {
      fade("#6fae92", "#2f4f9e", "#e9e2c4")(p);
      p.ctx.fillStyle = "#0c1512";
      for (const [x, y] of [[-3.9, 8.6], [-3.1, 9.3], [-2.4, 8.7], [-3.1, 8.0], [-3.9, 7.5]]) {
        p.ctx.beginPath();
        p.ctx.arc(x, y, 0.32, 0, 7);
        p.ctx.fill();
      }
    },
    side: "#24386e", back: "#24386e",
    neck: { joint: "set", scale: 25.5, frets: 22, board: ROSEWOOD, wood: "#5a3420", inlay: "dots", head: "paddle", headFront: wood("#3a2318", "#170c07"), headSide: "#5a3420" },
    tuning: E, voice: "nylon", hardware: CHROME, tuners: "#efe9d8", bridge: "nylon", bridgeColor: "#17120f",
  },
  bass: {
    shimmer: 0.8, body: "bass", depth: 1.7, round: 0.34, carve: 0.5, front: wood("#cf9a5b", "#8a5620"), side: "#c08a4c", back: "#c08a4c", coat: "satin",
    neck: { joint: "bolt", scale: 34, frets: 20, board: ROSEWOOD, wood: "#d9a566", inlay: "dots", head: "bass4", headFront: wood("#d9a566", "#a8733a"), headSide: "#d0995a" },
    tuning: [28, 33, 38, 43], voice: "bass", hardware: "#8d8d90", bridge: "bass",
    pickups: [{ id: "neck", kind: "single", y: 7.6, color: BLACK }, { id: "bridge", kind: "single", y: 2.4, color: BLACK }],
    controls: [{ kind: "knob", x: 3.8, y: 1.6, color: BLACK }, { kind: "knob", x: 4.5, y: 0, color: BLACK }, { kind: "knob", x: 4.8, y: -1.7, color: BLACK }],
  },
  blue: {
    body: "superstrat", depth: 1.7, round: 0.3, carve: 0.6, front: solid("#1c2c5e"), side: "#18264f", back: "#18264f", coat: "satin",
    pockets: [[0, 4.9, 2.8, 1.5], [0, 1.6, 2.8, 1.5]],
    neck: { joint: "bolt", scale: 25.5, frets: 22, fretless: true, board: "#4257ab", wood: "#1d1a19", inlay: "none", head: "paddle", headFront: wood("#3a322b", "#15110e"), headSide: "#1d1a19", nut: "#8a8478" },
    tuners: null, hardware: BLACK,
  },
  splatter: {
    body: "singlecut", depth: 1.8, round: 0.14, front: splatter, side: "#170b09", back: "#170b09", coat: "gloss",
    pockets: [[0, 6.2, 2.8, 1.5], [0, 1.9, 2.8, 1.5], [4.4, -0.6, 0.4, 0.4], [3.1, -1.6, 0.4, 0.4], [4.9, -2.6, 0.4, 0.4], [3.6, -3.6, 0.4, 0.4], [-3.4, 8.5, 0.5, 0.5]],
    neck: { joint: "set", scale: 24.75, frets: 22, board: "#5a3626", wood: "#170b09", inlay: "vees", head: "fork", headFront: splatter, headSide: "#170b09", nut: "#8a6a48" },
    tuners: null, hardware: BLACK,
  },
  logo: {
    raw: "#2e2e30", body: "telecaster", depth: 1.7, round: 0.14, front: bound("#0f0f10", "#e8761f", 0.16), side: "#e8761f", back: "#0f0f10", coat: "gloss", hardware: BLACK,
    pocketTo: 6.6, spots: { beard: [-3.4, -2] },
    holes: [
      // neck pickup slot
      [[-1.5, 5.7, 1], [1.5, 5.9, 1], [1.5, 5.4, 1], [-1.5, 5.2, 1]],
      // bridge pickup
      [[-1.5, 2.1, 1], [-0.9, 2.8, 1], [1.0, 2.6, 1], [1.5, 1.7, 1], [0.9, 1.0, 1], [-0.7, 1.3, 1]],
      // controls
      [[3.0, 2.6], [3.4, 3.2], [3.8, 2.6], [4.2, 0], [4.3, -2.2], [3.9, -2.8], [3.5, -2.2], [3.2, 0.2]],
      // the beard. the mustache curls up on both ends
      [[-4.9, -0.2, 1], [-4.3, -1.0], [-3.4, -0.7, 1], [-2.5, -1.0], [-1.9, -0.2, 1], [-1.7, -1.4], [-2.1, -2.6], [-3.4, -3.7], [-4.7, -2.6], [-5.1, -1.4]],
    ],
  },
};
