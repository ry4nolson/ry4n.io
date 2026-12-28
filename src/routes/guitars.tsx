import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, PrefetchPageLinks, useLoaderData, useNavigate, useParams } from "react-router";
import { FpsMeter } from "~/components/FpsMeter";
import { LiveTab } from "~/components/LiveTab";
import type { Route } from "./+types/guitars";
import type { GuitarSpec } from "~/guitars/build";
import type { GuitarWall } from "~/guitars/scene";
import type { SONGS } from "~/guitars/song";
import type { GuitarSound } from "~/guitars/sound";
import { noteName, readTab, type Tab } from "~/guitars/tab";
import { guitarPages } from "~/lib/guitarPages";
import { getGuitar, listGuitars, type Backdrop } from "~/lib/guitars.server";
import { getPage } from "~/lib/pages.server";
import { pageSeo } from "~/lib/seo";

/** the picture for link previews, and for browsers that can't do 3d */
const STILL = "/guitars/wall.jpg";

export function loader() {
  const { title, cardTitle, description, headingHtml, html, data } = getPage("guitars");
  const guitars = listGuitars();
  const shelves = Object.entries((data.shelves ?? {}) as Record<string, unknown>)
    .map(([id, label]) => ({ id, label: String(label), count: guitars.filter((g) => g.shelves.includes(id)).length }))
    .filter((s) => s.count > 0);
  const word = (key: string) => (data[key] ? String(data[key]) : "");
  return {
    page: { title, cardTitle, description },
    headingHtml, html, guitars, shelves,
    pages: guitars.map((g) => getGuitar(g.slug)!),
    all: word("all"), hint: word("hint"), listHeading: word("listHeading"),
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData ? pageSeo(loaderData.page, "", STILL) : [];
}

// nothing on the wall changes when you pick one
export const shouldRevalidate = () => false;

/** paint is the same color as bg, for the 3d wall behind it */
export const BACKDROP: Record<Backdrop, { bg: string; paint: string; dark: boolean }> = {
  orange: { bg: "bg-o", paint: "#f26a1b", dark: false },
  light: { bg: "bg-o-light", paint: "#ff9a52", dark: false },
  pale: { bg: "bg-o-pale", paint: "#ffd2ad", dark: false },
  dark: { bg: "bg-o-dark", paint: "#c2410c", dark: true },
  black: { bg: "bg-ink", paint: "#4b423b", dark: true },
  cream: { bg: "bg-cream", paint: "#fff4ea", dark: false },
};

export interface StageContext {
  /** which part the camera is on */
  part: string | null;
  look: (part: string | null) => void;
  /** 3d is up and running */
  live: boolean;
  /** it tried and this browser can't */
  flat: boolean;
  next: { slug: string; title: string };
  prev: { slug: string; title: string };
}

type Status = "loading" | "live" | "flat";

export default function Guitars() {
  const { headingHtml, html, guitars, pages, shelves, all, hint, listHeading } = useLoaderData<typeof loader>();
  const { guitarSlug } = useParams();
  const navigate = useNavigate();
  const index = guitars.findIndex((g) => g.slug === guitarSlug);
  const picked = index >= 0 ? guitars[index] : null;

  const [shelf, setShelf] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [hovered, setHovered] = useState<string | null>(null);
  const [part, setPart] = useState<string | null>(null);
  const [apart, setApart] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [playing, setPlaying] = useState(false);
  /** what's on the strip while you're looking down the neck. null is the regular show */
  const [tab, setTab] = useState<Tab | null>(null);
  /** which one you like better. it sticks till you leave */
  const [down, setDown] = useState(true);
  const [still, setStill] = useState(false);
  const [hurt, setHurt] = useState<string[]>([]);
  const [spec, setSpec] = useState<GuitarSpec | null>(null);

  const [fps, setFps] = useState(false);
  useEffect(() => setFps(new URLSearchParams(window.location.search).has("fps")), []);

  useEffect(() => pages.forEach((g) => guitarPages.set(g.slug, g)), [pages]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const wall = useRef<GuitarWall | null>(null);
  const sound = useRef<GuitarSound | null>(null);
  const kit = useRef<{ specs: Record<string, GuitarSpec>; Sound: typeof GuitarSound; songs: typeof SONGS } | null>(null);
  const go = useRef(navigate);
  go.current = navigate;

  const visible = useMemo(() => guitars.filter((g) => !shelf || g.shelves.includes(shelf)).map((g) => g.slug), [guitars, shelf]);

  const pluck = useCallback((slug: string, string: number, fret: number, velocity: number, delay = 0) => {
    const s = kit.current?.specs[slug];
    if (!s?.tuning || !kit.current) return;
    sound.current ??= new kit.current.Sound();
    sound.current.pluck(s.voice ?? "electric", s.tuning[string] + fret, string, velocity, delay);
    window.setTimeout(() => wall.current?.ring(string, velocity), delay * 1000);
  }, []);

  /** two of them knocked together, or one hit the floor */
  const clash = useCallback((slugs: string[], power: number, crash = false) => {
    if (!kit.current) return;
    const { specs, Sound } = kit.current;
    sound.current ??= new Sound();
    const notes = slugs.flatMap((s) => {
      const open = specs[s]?.tuning ?? [];
      return crash ? open : open.length ? [open[Math.floor(Math.random() * open.length)]] : [];
    });
    sound.current.clash(power, notes, crash);
  }, []);

  /* three.js only loads here, and only in the browser */
  useEffect(() => {
    let gone = false;
    Promise.all([import("~/guitars/scene"), import("~/guitars/specs"), import("~/guitars/sound"), import("~/guitars/song")])
      .then(([{ GuitarWall }, { SPECS }, { GuitarSound }, { SONGS }]) => {
        if (gone || !canvas.current) return;
        kit.current = { specs: SPECS, Sound: GuitarSound, songs: SONGS };
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setStill(still);
        wall.current = new GuitarWall(
          canvas.current,
          guitars.map((g) => g.slug),
          { onHover: setHovered, onPick: (slug) => go.current(`/guitars/${slug}`), onPluck: pluck,
            onClash: (a, b, power) => clash([a, b], power),
            onCrash: (slug) => window.setTimeout(() => clash([slug], 0.8, true), 550),
            onHurt: (slug, bad) => setHurt((h) => (bad ? [...h, slug] : h.filter((s) => s !== slug))),
          },
          still
        );
        setStatus("live");
      })
      .catch(() => !gone && setStatus("flat")); // no webgl, or the download died
    return () => {
      gone = true;
      wall.current?.dispose();
      wall.current = null;
      sound.current?.close();
      sound.current = null;
    };
  }, [guitars, pluck, clash]);

  const slug = picked?.slug ?? null;

  /* tell the wall what to show, and how much of it the text is covering */
  useEffect(() => {
    if (status !== "live") return;
    const place = () => {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      const w = canvas.current?.clientWidth ?? 0;
      wall.current?.show({
        visible,
        selected: slug,
        backdrop: slug ? BACKDROP[guitars.find((g) => g.slug === slug)!.backdrop].paint : null,
        insets: slug
          ? { top: 20, right: wide ? w * 0.42 : 0, bottom: 92, left: 0 }
          : { top: (intro.current?.offsetHeight ?? 0) + 8, right: 0, bottom: wide ? 64 : 48, left: 0 },
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [status, visible, slug, guitars, tab]);

  useEffect(() => {
    setPart(null);
    setApart(false);
    setHovered(null);
    setPlaying(false);
    setTab(null);
    sound.current?.stop();
    wall.current?.setShow(false);
    sound.current?.hush();
    const s = (slug && kit.current?.specs[slug]) || null;
    setSpec(s);
    if (sound.current?.dirty && s?.tuning) sound.current.setDirty(true, s.tuning);
  }, [slug, status]);

  const look = useCallback((next: string | null) => {
    setApart(false);
    wall.current?.takeApart(false);
    setPart(next);
    wall.current?.focus(next);
  }, []);

  const around = (step: number) => guitars[(Math.max(index, 0) + step + guitars.length) % guitars.length];
  const next = around(1);
  const prev = around(-1);

  useEffect(() => {
    if (!slug) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "Escape") go.current("/guitars");
      if (e.key === "ArrowRight") go.current(`/guitars/${next.slug}`, { preventScrollReset: true });
      if (e.key === "ArrowLeft") go.current(`/guitars/${prev.slug}`, { preventScrollReset: true });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [slug, next.slug, prev.slug]);

  const strum = () => {
    if (!slug || !spec?.tuning) return;
    // an open E, or whatever these shapes turn into on the odd ones
    const shape = spec.tuning.length === 6 ? [0, 2, 2, 1, 0, 0] : spec.tuning.length === 7 ? [0, 0, 2, 2, 1, 0, 0] : [0, 2, 2, 1];
    shape.forEach((fret, i) => pluck(slug, i, fret, 0.8, i * 0.028));
  };

  const toggleDirt = () => {
    if (!kit.current || !spec?.tuning) return;
    sound.current ??= new kit.current.Sound();
    sound.current.setDirty(!dirty, spec.tuning);
    setDirty(!dirty);
    wall.current?.setDirty(!dirty);
  };

  const clock = useCallback(() => wall.current?.songTime ?? 0, []);

  const stop = useCallback(() => {
    sound.current?.stop();
    wall.current?.setShow(false);
    setPlaying(false);
    setTab(null);
  }, []);

  /** down the neck, or out in the crowd */
  const watch = (neck: boolean) => {
    const next = neck && slug && spec?.tuning ? readTab(slug, spec.tuning) : null;
    setTab(next);
    wall.current?.watch(next, () => sound.current?.position() ?? null);
    // on a phone it takes over the whole screen
    if (next && !window.matchMedia("(min-width: 1024px)").matches) window.scrollTo({ top: 0 });
  };

  const play = () => {
    const song = slug && kit.current?.songs[slug];
    if (!kit.current || !song || !spec?.tuning) return;
    if (playing) return stop();
    sound.current ??= new kit.current.Sound();
    const high = spec.tuning.length;
    setPart(null);
    setApart(false);
    setPlaying(true);
    wall.current?.setShow(true, song.bpm, song.calm);
    watch(down);
    void sound.current.play(
      slug,
      spec.voice ?? "electric",
      spec.tuning,
      (step, n) => {
        const w = wall.current;
        const beat = n / song.beat;
        if (step.cut) w?.cut();
        if (step.crash) w?.hit("crash", beat);
        if (step.snare && step.snare !== "g") w?.hit("snare", beat);
        else if (step.kick) w?.hit("kick", beat);
        step.hits.forEach((h) => w?.ring(high - h.string, h.muted ? 0.4 : 0.9));
      },
      stop
    );
  };

  /* browsers slow the clock way down on hidden tabs, and the band falls apart */
  useEffect(() => {
    if (!playing) return;
    const leave = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, [playing, stop]);

  const look3d = status === "live";
  const backdrop = BACKDROP[picked?.backdrop ?? "black"];
  const tool = `rounded-full px-[11px] py-2 font-mono text-xs sm:px-4 sm:text-[13px] font-bold transition ${
    backdrop.dark || tab ? "bg-cream text-ink hover:bg-o-light" : "bg-ink text-cream hover:bg-cream hover:text-ink"
  }`;
  const photo = pages[index]?.photos[0];
  const hoveredTitle = guitars.find((g) => g.slug === hovered)?.title;
  const context: StageContext = { part, look, live: look3d, flat: status === "flat", next, prev };

  return (
    <>
      {!picked && <PrefetchPageLinks page={`/guitars/${guitars[0].slug}`} />}
      {fps && look3d && <FpsMeter wall={wall} onClose={() => setFps(false)} />}
      {/* the color goes on the outside too, so it still fills the column once the header scrolls away */}
      <div className={`relative transition-colors duration-500 ${picked && status !== "flat" ? `lg:grid lg:grid-cols-[58%_42%] ${backdrop.bg}` : ""}`}>
        <div
          className={`relative transition-colors duration-500 lg:col-span-2 lg:col-start-1 lg:row-start-1 ${backdrop.bg} ${
            picked && status === "flat" ? "hidden" : picked ? `${tab ? "h-[calc(100svh-76px)]" : "h-[62svh]"} min-h-[400px] lg:sticky lg:top-0 lg:h-[calc(100svh-76px)] lg:self-start` : "h-[calc(100svh-76px)] min-h-[560px]"
          }`}
        >
          {status === "flat" && !picked && <img src={STILL} alt="" className="absolute inset-x-0 bottom-0 h-[60%] w-full object-contain" />}
          <canvas
            ref={canvas}
            className={`absolute inset-0 h-full w-full touch-pan-y select-none ${status === "flat" ? "hidden" : ""}`}
            role="img"
            aria-label={picked ? `3d model of ${picked.title}` : "3d wall of guitars. the same guitars are listed below."}
          />

          {!picked && (
            <div ref={intro} className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-[1280px] px-5 pt-5 sm:px-10">
              <div className="lg:flex lg:items-end lg:justify-between lg:gap-10">
                <h1 className="wall text-[52px] text-cream sm:text-[76px]" dangerouslySetInnerHTML={{ __html: headingHtml }} />
                <div className="copy mt-3 max-w-sm leading-snug text-cream/85 lg:mt-0" dangerouslySetInnerHTML={{ __html: html }} />
              </div>
              <div className="pointer-events-auto sm:pointer-events-none sm:[&>*]:pointer-events-auto -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                {[{ id: null, label: all, count: guitars.length }, ...shelves].map((s) => (
                  <button
                    key={s.id ?? "all"}
                    type="button"
                    aria-pressed={shelf === s.id}
                    onClick={() => setShelf(s.id)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 font-mono text-[13px] font-bold transition ${
                      shelf === s.id ? "bg-o text-ink" : "bg-cream text-ink ring-1 ring-inset ring-ink/20 hover:ring-ink"
                    }`}
                  >
                    {s.label} <span className="font-normal opacity-70">{s.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!picked && look3d && (
            <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-3xl font-extrabold tracking-tight sm:text-4xl" aria-hidden>
              {hoveredTitle ? <span className="text-o">{hoveredTitle}</span> : <span className="font-mono text-xs font-normal tracking-normal text-cream/70">{hint}</span>}
            </p>
          )}

          {picked && look3d && (
            <>
              <Link to="/guitars" className={`${tool} absolute left-4 top-4 sm:left-10`}>← the wall</Link>
              <div className="absolute right-4 top-4 flex gap-1.5 lg:right-[44%]">
                <button type="button" className={`${tool} w-9 !px-0 text-center sm:w-10`} aria-label="zoom out" onClick={() => wall.current?.zoomBy(1 / 1.7)}>−</button>
                <button type="button" className={`${tool} w-9 !px-0 text-center sm:w-10`} aria-label="zoom in" onClick={() => wall.current?.zoomBy(1.7)}>+</button>
              </div>
              {tab && spec?.tuning && (
                <>
                  <div className="pointer-events-none absolute inset-x-0 top-[60px] bg-gradient-to-b from-ink/0 via-ink/90 via-30% to-ink/0 py-3 pl-1 sm:pl-7 lg:right-[42%]">
                    <LiveTab tab={tab} tuning={spec.tuning} clock={clock} still={still} />
                  </div>
                  <div className="pointer-events-none absolute bottom-[104px] left-4 w-[104px] rounded-xl bg-ink/80 p-2 text-cream ring-1 ring-cream/15 sm:bottom-20 sm:left-10 sm:w-36 sm:p-2.5">
                    {photo && <img src={photo.src} alt="" className="mb-2 aspect-square w-full rounded-md object-cover" />}
                    <p className="text-sm font-extrabold leading-tight tracking-tight sm:text-base">{picked.title}</p>
                    <p className="mt-1 font-mono text-[11px] leading-snug text-o-light">
                      {tab.bpm} bpm
                      <br />
                      {spec.tuning.map(noteName).join(" ")}
                    </p>
                  </div>
                </>
              )}
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center gap-1.5 sm:left-10 sm:gap-2 lg:right-[44%]">
                {!tab && <button type="button" className={tool} onClick={() => wall.current?.flip()}>flip it</button>}
                {spec?.neck && !playing && (
                  <button
                    type="button"
                    className={tool}
                    aria-pressed={apart}
                    onClick={() => {
                      setPart(null);
                      setApart(!apart);
                      wall.current?.takeApart(!apart);
                    }}
                  >
                    {apart ? "put it back" : "take it apart"}
                  </button>
                )}
                {spec?.tuning && !playing && <button type="button" className={tool} onClick={strum}>strum it</button>}
                {slug && hurt.includes(slug) && <button type="button" className={tool} onClick={() => wall.current?.mend(slug)}>fix it</button>}
                {spec?.tuning && slug && kit.current?.songs[slug] && (
                  <button type="button" className={`${tool} !bg-o !text-ink ring-1 ring-ink/25 hover:!bg-o-light`} aria-pressed={playing} onClick={play}>
                    {playing ? "stop the show" : "play a show"}
                  </button>
                )}
                {playing && (
                  <button
                    type="button"
                    className={tool}
                    onClick={() => {
                      setDown(!tab);
                      watch(!tab);
                    }}
                  >
                    {tab ? "see the show" : "see the tab"}
                  </button>
                )}
                {spec?.tuning && !spec.voice && !playing && (
                  <button type="button" className={tool} aria-pressed={dirty} onClick={toggleDirt}>{dirty ? "dirty" : "clean"}</button>
                )}
                <span className={`hidden font-mono text-xs ${tab ? "" : "xl:inline"} ${backdrop.dark || playing || (dirty && spec?.tuning) ? "text-cream/80" : "text-ink/70"}`}>
                  {spec?.tuning ? "drag to spin. drag the strings to play. double click to zoom." : "drag to spin. double click to zoom."}
                </span>
              </div>
            </>
          )}
        </div>
        <Outlet context={context} />
      </div>

      {!picked && (
        <section className="mx-auto max-w-[1280px] px-5 pt-16 sm:px-10">
          <h2 className="kicker text-o-dark">{listHeading}</h2>
          <ul className="mt-4 border-t border-ink/15">
            {guitars.map((g) => (
              <li key={g.slug} className="border-b border-ink/15">
                <Link to={`/guitars/${g.slug}`} className="group grid gap-1 py-4 sm:grid-cols-[1.2fr_1fr] sm:items-baseline sm:gap-8">
                  <span className="text-2xl font-extrabold leading-tight tracking-tight transition group-hover:text-o sm:text-4xl">
                    {g.title}
                    {g.draft && <span className="kicker ml-2 align-middle text-o-dark">draft</span>}
                  </span>
                  <span className="text-ink/75">{g.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
