import { Link } from "react-router";
import { tagInfo } from "~/lib/tags";

export interface MosaicItem {
  key: string;
  href: string;
  external?: boolean;
  tag: string;
  kicker: string;
  title: string;
  blurb?: string;
  image?: string;
  /** a cutout that sits along the bottom in full color, instead of a photo behind the words */
  art?: string;
  /** a big number or word to show instead of a blurb */
  stat?: string;
  muted?: boolean;
}

// rows of 12 columns. chunks of three rotate through these so it never looks like a spreadsheet,
// and the last row always fills the width, so there are no holes.
const ROWS_OF_3 = [
  [5, 4, 3],
  [3, 5, 4],
  [4, 3, 5],
];
const COL: Record<number, string> = {
  3: "md:col-span-3",
  4: "md:col-span-4",
  5: "md:col-span-5",
  7: "md:col-span-7",
  12: "md:col-span-12",
};

const SHADES = [
  { tile: "", kicker: "" }, // index 0 uses the tag's own color
  { tile: "bg-o text-ink", kicker: "text-ink/70" },
  { tile: "bg-ink text-cream", kicker: "text-o" },
  { tile: "bg-o-pale text-ink", kicker: "text-o-dark" },
  { tile: "bg-o-light text-ink", kicker: "text-ink/70" },
];

function layout(count: number): number[] {
  const widths: number[] = [];
  let row = 0;
  let left = count;
  while (left > 0) {
    if (left === 1) widths.push(12);
    else if (left === 2 || left === 4) widths.push(...(row % 2 ? [5, 7] : [7, 5]));
    else widths.push(...ROWS_OF_3[row % ROWS_OF_3.length]);
    const used = left === 1 ? 1 : left === 2 || left === 4 ? 2 : 3;
    left -= used;
    row++;
  }
  return widths;
}

export function Mosaic({ items, emptyLabel }: { items: MosaicItem[]; emptyLabel?: string }) {
  if (items.length === 0) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-12">
        <div className="col-span-2 bg-ink p-8 text-cream md:col-span-12">
          <p className="kicker text-o">empty shelf</p>
          <p className="mt-3 text-4xl font-extrabold tracking-tight">{emptyLabel ?? "Nothing here yet."}</p>
        </div>
      </div>
    );
  }

  const widths = layout(items.length);
  let prevTile = "";
  const seen: Record<string, number> = {};
  return (
    <div className="grid grid-cols-2 md:grid-cols-12">
      {items.map((item, i) => {
        const w = widths[i];
        const firstRow = i < 3;
        const info = tagInfo(item.tag);
        // never put two same-colored tiles back to back
        // cycle shades within a tag so five code tiles aren't five identical bricks
        const n = (seen[item.tag] = (seen[item.tag] ?? -1) + 1);
        const shade = SHADES[n % SHADES.length];
        let tile: string = n === 0 ? info.tile : shade.tile;
        let kicker: string = n === 0 ? info.kicker : shade.kicker;
        if (tile === prevTile || item.muted) {
          tile = "bg-cream text-ink ring-1 ring-inset ring-ink/10";
          kicker = "text-o-dark";
        }
        prevTile = tile;
        const big = w >= 5;

        const inner = (
          <>
            {item.image && (
              <img
                src={item.image}
                alt=""
                loading={i < 3 ? "eager" : "lazy"}
                className="absolute inset-0 h-full w-full object-cover opacity-60 grayscale transition duration-300 group-hover:opacity-80 group-hover:grayscale-0"
              />
            )}
            {item.art && <img src={item.art} alt="" className="absolute inset-x-0 bottom-3 mx-auto w-[94%] max-w-[560px] transition duration-300 group-hover:-translate-y-1" />}
            {!item.image && !item.art && big && (
              <span
                className="pointer-events-none absolute -bottom-[0.2em] -right-[0.04em] select-none whitespace-nowrap text-[150px] font-extrabold leading-none tracking-[-0.05em] opacity-[0.12]"
                aria-hidden
              >
                {item.tag}
              </span>
            )}
            <span className={`kicker relative ${kicker}`}>{item.kicker}</span>
            <span
              className={`relative mt-2 block font-extrabold leading-none tracking-tight ${
                big ? "text-3xl md:text-[38px]" : "text-2xl"
              } ${item.muted ? "line-through decoration-2 opacity-60" : ""}`}
            >
              {item.title}
            </span>
            {item.stat && <span className="relative mt-2 block text-[96px] font-extrabold leading-[0.85] tracking-[-0.05em]">{item.stat}</span>}
            {item.blurb && (
              <span className={`relative mt-2 block max-w-[300px] text-sm leading-snug opacity-80 ${big ? "" : "line-clamp-3"}`}>
                {item.blurb}
              </span>
            )}
          </>
        );

        const cls = `group relative ${item.art ? "min-h-[320px]" : "min-h-[220px]"} overflow-hidden p-5 transition duration-200 hover:z-10 hover:scale-[1.015] md:p-6 ${firstRow ? "md:min-h-[320px]" : "md:min-h-[250px]"} ${big ? "col-span-2" : "col-span-1"} ${COL[w]} ${tile} animate-rise-in`;
        const style = { animationDelay: `${Math.min(i, 10) * 40}ms` };
        return item.external ? (
          <a key={item.key} href={item.href} className={cls} style={style} target="_blank" rel="noopener noreferrer">
            {inner}
          </a>
        ) : (
          <Link key={item.key} to={item.href} className={cls} style={style}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}
