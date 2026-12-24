import { useEffect, useState } from "react";
import type { GuitarWall, Pulse } from "~/guitars/scene";

/** how the 3d is running. put ?fps on the end of the address to see it, tap it to get rid of it */
export function FpsMeter({ wall, onClose }: { wall: React.RefObject<GuitarWall | null>; onClose: () => void }) {
  const [now, setNow] = useState<Pulse | null>(null);

  useEffect(() => {
    const w = wall.current;
    w?.measure(true);
    const timer = window.setInterval(() => setNow(wall.current?.pulse() ?? null), 500);
    return () => {
      window.clearInterval(timer);
      w?.measure(false);
    };
  }, [wall]);

  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="close the fps meter"
      className="fixed left-2 top-1/3 z-50 rounded-lg bg-ink/85 px-2.5 py-2 text-left font-mono text-[11px] leading-snug text-cream"
    >
      <span className={`block text-2xl font-bold leading-none ${!now || now.fps >= 50 ? "text-cream" : "text-o-light"}`}>{now ? Math.round(now.fps) : "--"} fps</span>
      {now && (
        <>
          <span className="mt-1 block">worst {Math.round(now.worst)}ms, js {now.js.toFixed(1)}ms</span>
          <span className="block">{now.ratio.toFixed(2)}x{now.mirror ? " mirror" : ""}{now.glow ? " glow" : ""}</span>
          <span className="block">{now.calls} draws, {Math.round(now.triangles / 1000)}k tris</span>
          <span className="block max-w-[190px] break-words opacity-70">{now.gpu}</span>
        </>
      )}
    </button>
  );
}
