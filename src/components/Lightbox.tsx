import { useEffect, useState } from "react";
import type { Screenshot } from "~/lib/content.server";

export function ScreenshotGallery({ shots, title }: { shots: Screenshot[]; title: string }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const prev = () => setIndex((i) => (i - 1 + shots.length) % shots.length);
  const next = () => setIndex((i) => (i + 1) % shots.length);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {shots.map((shot, i) => (
          <button
            key={shot.src}
            type="button"
            onClick={() => {
              setIndex(i);
              setOpen(true);
            }}
            className="overflow-hidden rounded-xl bg-o-pale transition hover:opacity-80"
            aria-label={`View screenshot: ${shot.alt}`}
          >
            <img src={shot.src} alt={shot.alt} className="aspect-[4/3] w-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} screenshots`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-5xl">
            <img src={shots[index]?.src} alt={shots[index]?.alt ?? ""} className="max-h-[78vh] w-full rounded-2xl object-contain" />
            <div className="mt-4 flex items-center justify-between gap-4 font-mono text-sm text-cream">
              <span>{shots[index]?.alt}</span>
              <span className="flex gap-2">
                <button type="button" onClick={prev} className="btn-o px-3 py-1.5" aria-label="Previous">←</button>
                <button type="button" onClick={next} className="btn-o px-3 py-1.5" aria-label="Next">→</button>
                <button type="button" onClick={() => setOpen(false)} className="btn-o px-3 py-1.5">close</button>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
