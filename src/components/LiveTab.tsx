import { useEffect, useRef } from "react";
import { noteAt, noteName, type Tab } from "~/guitars/tab";

/** how far across the playhead sits */
const HEAD = 0.27;
const FONT = "ui-sans-serif, system-ui, -apple-system, Roboto, sans-serif";

interface Props {
  tab: Tab;
  tuning: number[];
  /** where the song is, in seconds */
  clock: () => number;
  /** no scrolling. it turns the page every bar instead */
  still: boolean;
}

/** the tab going by. a canvas, because a thousand moving numbers is a lot of page */
export function LiveTab({ tab, tuning, clock, still }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    let raf = 0;
    let [w, h, dpr] = [0, 0, 1];
    const fit = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    };
    const size = new ResizeObserver(fit);
    size.observe(c);
    fit();

    const strings = tuning.length;
    const names = [...tuning].reverse().map(noteName);
    const top = 20;
    /* room for two digits in every step, even on the fast ones */
    const speed = 23 / tab.step;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!w) return;
      const gap = (h - top - 22) / (strings - 1);
      const t = clock();
      const i = noteAt(tab, t);
      const edge = 34;
      const head = still ? edge + 14 : Math.max(edge + 40, w * HEAD);
      let from = t;
      if (still) {
        // one page is as many bars as fit
        const bar = Math.max(0, tab.bars.filter((b) => b <= t + 0.001).length - 1);
        const long = (tab.bars[1] ?? tab.seconds) * speed;
        const fits = Math.max(1, Math.floor((w - head) / long));
        from = tab.bars[bar - (bar % fits)];
      }
      const x = (at: number) => head + (at - from) * speed;
      const y = (string: number) => top + (strings - 1 - string) * gap;
      const fade = (px: number) => Math.min(1, Math.max(0, (px - edge) / 26), Math.max(0, (w - px) / 40));

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.lineWidth = 1;
      g.textBaseline = "middle";
      g.textAlign = "center";
      g.strokeStyle = "rgba(255,244,234,.38)";
      g.beginPath();
      for (let s = 0; s < strings; s++) {
        const line = Math.round(y(s)) + 0.5;
        g.moveTo(edge - 6, line);
        g.lineTo(w, line);
      }
      g.stroke();
      g.font = `700 12px ${FONT}`;
      g.fillStyle = "rgba(255,244,234,.75)";
      names.forEach((n, s) => g.fillText(n, 16, top + s * gap + 1));

      g.font = `600 10px ${FONT}`;
      tab.bars.forEach((at, b) => {
        const px = Math.round(x(at) - 11) + 0.5;
        if (px < edge || px > w) return;
        g.globalAlpha = fade(px);
        g.fillStyle = "rgba(255,244,234,.55)";
        g.fillRect(px, top, 1, gap * (strings - 1));
        g.fillText(String(b + 1), px, top - 11);
      });
      g.globalAlpha = 1;

      const here = still ? x(Math.max(t, 0)) : head;
      const glow = g.createLinearGradient(here - 34, 0, here, 0);
      glow.addColorStop(0, "rgba(255,244,234,0)");
      glow.addColorStop(1, "rgba(255,244,234,.16)");
      g.fillStyle = glow;
      g.fillRect(here - 34, top - 6, 34, gap * (strings - 1) + 12);
      g.fillStyle = "rgba(255,244,234,.9)";
      g.fillRect(here - 0.5, top - 6, 1.5, gap * (strings - 1) + 12);

      g.font = `800 15px ${FONT}`;
      let muteFrom: number | null = null;
      const mute = (to: number) => {
        if (muteFrom === null) return;
        const line = Math.round(h - 7) + 0.5;
        g.strokeStyle = "rgba(255,244,234,.55)";
        g.setLineDash([5, 3]);
        g.beginPath();
        g.moveTo(Math.max(edge, muteFrom), line);
        g.lineTo(to, line);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = "rgba(255,244,234,.55)";
        g.fillRect(to, line - 4, 1, 8);
        muteFrom = null;
      };
      for (let k = Math.max(0, noteAt(tab, from - head / speed)); k < tab.notes.length; k++) {
        const note = tab.notes[k];
        const px = x(note.at);
        if (px > w + 20) break;
        const now = k === i && t - note.at < 1.2;
        if (note.muted) muteFrom ??= px - 8;
        else mute(x(tab.notes[k - 1]?.at ?? 0) + 9);
        g.globalAlpha = now ? 1 : fade(px) * (k <= i ? 0.4 : 1);
        for (const n of note.hits) {
          const word = String(n.fret);
          const wide = word.length > 1 ? 24 : 16;
          const py = y(n.string);
          if (now) {
            g.fillStyle = "#fff";
            g.beginPath();
            g.roundRect(px - wide / 2, py - 9, wide, 18, 5);
            g.fill();
            g.fillStyle = "#17120f";
          } else {
            // break the line behind it, so you can read it
            g.fillStyle = "rgba(23,18,15,.85)";
            g.fillRect(px - wide / 2 + 1, py - 1, wide - 2, 3);
            g.fillStyle = k === i + 1 ? "#ff9a3d" : "#fff4ea";
          }
          g.fillText(word, px, py + 1);
        }
      }
      mute(w);
      g.globalAlpha = 1;
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
    };
  }, [tab, tuning, clock, still]);

  return <canvas ref={canvas} className="block w-full" style={{ height: 42 + (tuning.length - 1) * 16 }} role="img" aria-label="the tab, going by as it plays" />;
}
