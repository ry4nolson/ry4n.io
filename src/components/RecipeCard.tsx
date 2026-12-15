import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  doughShrink,
  factValue,
  fillTokens,
  minutesRange,
  ovenHeat,
  quantityFor,
  scaleIngredient,
  type Recipe,
} from "~/lib/recipe";

/* everything the cook touches, saved per recipe so a locked phone doesn't wipe it */
interface CookState {
  /** -1 means "use the recipe's default" */
  qty: number;
  size: number;
  units: "weight" | "volume";
  oven: number;
  have: number[];
  /** optional ingredients the cook is leaving out */
  skip: number[];
  done: number[];
  /** step index -> when the timer started (ms) */
  timers: Record<number, number>;
  weighed: string;
}

const blank = (): CookState => ({
  qty: -1,
  size: -1,
  units: "weight",
  oven: 0,
  have: [],
  skip: [],
  done: [],
  timers: {},
  weighed: "",
});

function useCookState(slug: string) {
  const key = `recipe:${slug}`;
  const [state, setState] = useState<CookState>(blank);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setState({ ...blank(), ...JSON.parse(saved) });
    } catch {
      /* private mode or junk, start fresh */
    }
    loaded.current = true;
  }, [key]);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* fine */
    }
  }, [key, state]);

  return [state, setState] as const;
}

const toggle = (list: number[], i: number) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i]);

/* ---------- small pieces ---------- */

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; sub?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`rounded-full px-4 py-2 text-left font-mono text-sm font-bold transition ${
              on ? "bg-ink text-cream" : "text-ink ring-1 ring-ink/25 hover:ring-ink"
            }`}
          >
            {o.label}
            {o.sub && <span className={`ml-2 font-normal ${on ? "text-o-light" : "text-ink/50"}`}>{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

function Box({ on, dim }: { on: boolean; dim?: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition ${
        on ? "border-ink bg-ink text-o" : dim ? "border-dashed border-ink/25" : "border-ink/40 bg-cream"
      }`}
    >
      {on && (
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

function clock(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/* three short beeps and a buzz. needs a tap first to unlock audio on phones. */
function useAlarm() {
  const ctx = useRef<AudioContext | null>(null);
  const unlock = useCallback(() => {
    try {
      ctx.current ??= new AudioContext();
      void ctx.current.resume();
    } catch {
      /* no audio, the screen still flips */
    }
  }, []);
  const ring = useCallback(() => {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    const ac = ctx.current;
    if (!ac) return;
    [0, 0.35, 0.7].forEach((t) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ac.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.25);
      osc.connect(gain).connect(ac.destination);
      osc.start(ac.currentTime + t);
      osc.stop(ac.currentTime + t + 0.3);
    });
  }, []);
  return { unlock, ring };
}

function useWakeLock() {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const lock = useRef<WakeLockSentinel | null>(null);

  useEffect(() => setSupported("wakeLock" in navigator), []);

  const request = useCallback(async () => {
    try {
      lock.current = await navigator.wakeLock.request("screen");
      lock.current.addEventListener("release", () => setOn(false));
      setOn(true);
    } catch {
      setOn(false);
    }
  }, []);

  // the lock drops when the tab hides, grab it again when it comes back
  const want = useRef(false);
  useEffect(() => {
    const again = () => {
      if (want.current && document.visibilityState === "visible") void request();
    };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [request]);

  const flip = useCallback(() => {
    if (on) {
      want.current = false;
      void lock.current?.release();
    } else {
      want.current = true;
      void request();
    }
  }, [on, request]);

  return { supported, on, flip };
}

/** a marked hole where a photo goes, dev only */
export function PhotoTodo({ text, tall }: { text: string; tall?: boolean }) {
  // only while writing. the live site never shows an unfinished hole.
  if (!import.meta.env.DEV) return null;
  return (
    <div
      className={`grid w-full place-items-center border-2 border-dashed border-o-dark/60 bg-o-pale/40 p-6 text-center ${
        tall ? "aspect-[21/9]" : "aspect-[16/9] max-w-xl"
      }`}
    >
      <p className="font-mono text-sm">
        <span className="kicker text-o-dark">photo todo</span>
        <span className="mt-1 block text-ink/70">{text}</span>
      </p>
    </div>
  );
}

/* ---------- the card ---------- */

export function RecipeCard({ slug, recipe }: { slug: string; recipe: Recipe }) {
  const [state, setState] = useCookState(slug);
  const set = (patch: Partial<CookState>) => setState((s) => ({ ...s, ...patch }));
  const { unlock, ring } = useAlarm();
  const wake = useWakeLock();

  const sizeIdx = state.size < 0 ? recipe.defaultSize : Math.min(state.size, recipe.sizes.length - 1);
  const limits = quantityFor(recipe, sizeIdx);
  const { min, max } = limits;
  const qty = state.qty < 0 ? limits.default : Math.min(max, Math.max(min, state.qty));
  const ovenIdx = Math.min(state.oven, Math.max(0, recipe.ovens.length - 1));
  const size = recipe.sizes[sizeIdx];
  const skipKey = state.skip.join(",");
  const skipped = useMemo(
    () => new Set(state.skip.map((i) => recipe.ingredients[i]?.item).filter(Boolean) as string[]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recipe.ingredients, skipKey]
  );
  const shrink = useMemo(() => doughShrink(recipe, skipped), [recipe, skipped]);
  const amounts = useMemo(
    () => recipe.ingredients.map((ing) => scaleIngredient(ing, recipe, qty, sizeIdx, skipped)),
    [recipe, qty, sizeIdx, skipped]
  );
  const oven = recipe.ovens[ovenIdx];
  const hasVolume = amounts.some((a) => a.volume);
  const hasWeight = amounts.some((a) => a.weight);
  const groups = useMemo(() => {
    const out: { name?: string; items: { ing: Recipe["ingredients"][number]; i: number }[] }[] = [];
    recipe.ingredients.forEach((ing, i) => {
      const last = out[out.length - 1];
      if (last && last.name === ing.group) last.items.push({ ing, i });
      else out.push({ name: ing.group, items: [{ ing, i }] });
    });
    return out;
  }, [recipe.ingredients]);
  const fill = (text: string) => fillTokens(text, recipe, qty, sizeIdx, ovenIdx, shrink);

  /* timers tick off wall clock time, so a backgrounded tab catches up */
  const [now, setNow] = useState(() => Date.now());
  const running = Object.keys(state.timers).length > 0;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const timerMinutes = useCallback(
    (i: number) => {
      const t = recipe.steps[i]?.timer;
      if (!t) return 0;
      if (t.bake) return minutesRange(oven?.time[sizeIdx] ?? "")?.[0] ?? 0;
      return t.minutes;
    },
    [recipe.steps, oven, sizeIdx]
  );

  const rung = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const [k, start] of Object.entries(state.timers)) {
      const id = `${k}:${start}`;
      if (!rung.current.has(id) && now - start >= timerMinutes(Number(k)) * 60_000) {
        rung.current.add(id);
        ring();
      }
    }
  }, [now, state.timers, timerMinutes, ring]);

  const startTimer = (i: number) => {
    unlock();
    setState((s) => ({ ...s, timers: { ...s.timers, [i]: Date.now() } }));
  };
  const stopTimer = (i: number) =>
    setState((s) => {
      const timers = { ...s.timers };
      delete timers[i];
      return { ...s, timers };
    });

  /* show the closest timer in the tab title, so it's visible from another tab */
  useEffect(() => {
    const entries = Object.entries(state.timers);
    if (!entries.length) return;
    const original = document.title;
    const [k, start] = entries
      .map(([k, start]) => [Number(k), start] as const)
      .sort((a, b) => a[1] + timerMinutes(a[0]) * 60_000 - (b[1] + timerMinutes(b[0]) * 60_000))[0];
    const left = start + timerMinutes(k) * 60_000 - now;
    const label = fill(recipe.steps[k]?.timer?.label ?? "timer");
    document.title = left > 0 ? `${clock(left)} ${label}` : `DONE: ${label}`;
    return () => {
      document.title = original;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, state.timers, timerMinutes, recipe.steps, sizeIdx]);

  const current = recipe.steps.findIndex((_, i) => !state.done.includes(i));
  const weighed = parseFloat(state.weighed);
  const pieces = qty;
  const each = size ? Math.round(size.each * shrink) : 0;
  const total = size ? Math.round(size.each * shrink * qty) : 0;
  const gear = recipe.gear.filter((g) => !g.sizes || g.sizes.includes(sizeIdx));

  const reset = () =>
    setState((s) => ({ ...blank(), qty: s.qty, size: s.size, units: s.units, oven: s.oven, skip: s.skip }));

  return (
    <section className="mt-12" aria-label="recipe">
      {/* ---- controls ---- */}
      <div className="bg-o p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="kicker text-ink/70">step 1: how many, how big</p>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-sm">
            {recipe.version && (
              <div className="flex gap-2">
                <dt className="text-ink/60">version</dt>
                <dd className="font-bold">v{recipe.version}</dd>
              </div>
            )}
            {recipe.time && (
              <div className="flex gap-2">
                <dt className="text-ink/60">takes</dt>
                <dd className="font-bold">{recipe.time}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex items-center gap-1" role="group" aria-label="how many">
            <button
              type="button"
              aria-label="fewer"
              disabled={qty <= min}
              onClick={() => set({ qty: qty - 1, weighed: "" })}
              className="grid h-12 w-12 place-items-center rounded-full text-2xl font-bold ring-1 ring-ink/25 transition hover:ring-ink disabled:opacity-30 disabled:hover:ring-ink/25"
            >
              −
            </button>
            <output aria-live="polite" className="min-w-[5.5rem] text-center">
              <span className="block text-5xl font-extrabold leading-none tracking-tight tabular-nums">{qty}</span>
              <span className="font-mono text-xs font-bold">{qty === 1 ? recipe.noun[0] : recipe.noun[1]}</span>
            </output>
            <button
              type="button"
              aria-label="more"
              disabled={qty >= max}
              onClick={() => set({ qty: qty + 1, weighed: "" })}
              className="grid h-12 w-12 place-items-center rounded-full text-2xl font-bold ring-1 ring-ink/25 transition hover:ring-ink disabled:opacity-30 disabled:hover:ring-ink/25"
            >
              +
            </button>
          </div>
          {recipe.sizes.length > 1 && (
            <Segmented
              label="size"
              value={sizeIdx}
              onChange={(v) =>
                // a size with its own count (a 9 cavity tray) starts full, and so does leaving one
                set({
                  size: v,
                  weighed: "",
                  ...(recipe.sizes[v]?.quantity || size?.quantity ? { qty: -1 } : {}),
                })
              }
              options={recipe.sizes.map((sz, i) => ({
                value: i,
                label: sz.label,
                sub: sz.untested ? `${sz.detail ? `${sz.detail}, ` : ""}untested` : sz.detail,
              }))}
            />
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-ink/15 pt-5">
          {hasVolume && hasWeight && (
            <Segmented
              label="units"
              value={state.units}
              onChange={(v) => set({ units: v })}
              options={[
                { value: "weight", label: "grams" },
                { value: "volume", label: "cups" },
              ]}
            />
          )}
          {recipe.ovens.length > 1 && (
            <Segmented
              label="oven"
              value={ovenIdx}
              onChange={(v) => set({ oven: v })}
              options={recipe.ovens.map((o, i) => ({ value: i, label: o.label.toLowerCase() }))}
            />
          )}
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            {wake.supported && (
              <button
                type="button"
                onClick={wake.flip}
                aria-pressed={wake.on}
                className={`rounded-full px-4 py-2 font-mono text-sm font-bold transition ${
                  wake.on ? "bg-ink text-o" : "ring-1 ring-ink/25 hover:ring-ink"
                }`}
              >
                {wake.on ? "screen stays on" : "keep screen on"}
              </button>
            )}
            <button
              type="button"
              onClick={reset}
              className="rounded-full px-4 py-2 font-mono text-sm font-bold ring-1 ring-ink/25 transition hover:ring-ink"
            >
              start over
            </button>
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[380px_1fr]">
        {/* ---- ingredients ---- */}
        <aside className="h-fit lg:sticky lg:top-6">
          <div className="flex items-baseline justify-between">
            <p className="kicker text-o-dark">you need</p>
            <p className="font-mono text-xs text-ink/50">
              {state.have.length}/{recipe.ingredients.length - state.skip.length} out
            </p>
          </div>
          {groups.map(({ name, items }) => (
            <div key={name ?? "all"} className={name ? "mt-5 first:mt-3" : "mt-3"}>
              {name && <p className="kicker border-b-2 border-ink pb-1.5 text-ink/70">{name}</p>}
              <ul>
                {items.map(({ ing, i }) => {
                  const have = state.have.includes(i);
                  const skipped = state.skip.includes(i);
                  const { weight: w, volume: v } = amounts[i];
                  const main = state.units === "volume" ? v || w : w || v;
                  const alt = state.units === "volume" ? (v ? w : "") : w ? v : "";
                  return (
                    <li key={i} className="flex items-start gap-2 border-b border-ink/15">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={have}
                        disabled={skipped}
                        onClick={() => set({ have: toggle(state.have, i) })}
                        className="flex flex-1 gap-3 py-3 text-left disabled:cursor-default"
                      >
                        <Box on={have} dim={skipped} />
                        <span
                          className={`flex-1 transition ${
                            skipped ? "text-ink/35" : have ? "text-ink/40 line-through decoration-o decoration-2" : ""
                          }`}
                        >
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <span className="font-semibold">
                              {ing.item}
                              {ing.optional && (
                                <span className="kicker ml-2 rounded-sm bg-o-pale px-1.5 py-0.5 align-middle text-o-dark">
                                  {skipped ? "skipped" : "optional"}
                                </span>
                              )}
                            </span>
                            {main && !skipped && <span className="font-mono text-sm font-bold">{main}</span>}
                          </span>
                          {alt && !skipped && <span className="block text-right font-mono text-xs text-ink/50">{alt}</span>}
                          {ing.note && <span className="mt-1 block text-sm text-ink/60">{ing.note}</span>}
                        </span>
                      </button>
                      {ing.optional && (
                        <button
                          type="button"
                          aria-pressed={skipped}
                          onClick={() =>
                            set({ skip: toggle(state.skip, i), have: state.have.filter((x) => x !== i) })
                          }
                          className="mt-3 shrink-0 rounded-full px-3 py-1 font-mono text-xs font-bold ring-1 ring-ink/25 transition hover:ring-ink"
                        >
                          {skipped ? "use it" : "skip"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {total > 0 && (
            <div className="mt-6 bg-ink p-5 text-cream">
              <p className="kicker text-o">the split</p>
              <p className="mt-2 font-mono text-sm text-cream/70">
                about {total} g of dough, {pieces} {pieces === 1 ? recipe.noun[0] : recipe.noun[1]} of about {each} g
              </p>
              {pieces > 1 && (
                <label className="mt-4 block">
                  <span className="font-mono text-xs text-cream/60">what does yours weigh?</span>
                  <span className="mt-1 flex items-center gap-2">
                    <input
                      inputMode="decimal"
                      value={state.weighed}
                      onChange={(e) => set({ weighed: e.target.value.replace(/[^\d.]/g, "") })}
                      placeholder={String(total)}
                      className="w-28 rounded-md bg-cream px-3 py-2 font-mono text-lg font-bold text-ink placeholder:text-ink/30"
                    />
                    <span className="font-mono text-sm">g</span>
                  </span>
                </label>
              )}
              {pieces > 1 && weighed > 0 && (
                <p className="mt-4 text-3xl font-extrabold tracking-tight">
                  {pieces} × <span className="text-o">{Math.round(weighed / pieces)} g</span>
                </p>
              )}
            </div>
          )}

          {oven && (
            <div className="mt-6 border-t-4 border-o pt-4">
              <p className="kicker text-o-dark">bake</p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight">
                {ovenHeat(oven)}, {oven.time[sizeIdx]}
              </p>
              <p className="font-mono text-sm text-ink/60">
                {oven.label.toLowerCase()}
                {oven.rack && `, ${oven.rack}`}
              </p>
              {oven.note && <p className="mt-1 font-mono text-sm font-bold">{oven.note}</p>}
            </div>
          )}

          {gear.length > 0 && (
            <div className="mt-6">
              <p className="kicker text-o-dark">gear</p>
              <ul className="mt-2 space-y-1">
                {gear.map((g) => (
                  <li key={g.url}>
                    <a
                      href={g.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="font-semibold text-o-dark underline decoration-2 underline-offset-4 hover:text-o"
                    >
                      {g.label} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        {/* ---- steps ---- */}
        <div>
          <div className="flex items-baseline justify-between">
            <p className="kicker text-o-dark">step 2: same method every time</p>
            <p className="font-mono text-xs text-ink/50">
              {state.done.length}/{recipe.steps.length} done
            </p>
          </div>
          <ol className="mt-3 space-y-3">
            {recipe.steps.map((step, i) => {
              const done = state.done.includes(i);
              const isCurrent = i === current;
              const started = state.timers[i];
              const mins = timerMinutes(i);
              const left = started ? started + mins * 60_000 - now : 0;
              const over = started && left <= 0;
              return (
                <li
                  key={i}
                  className={`transition ${
                    isCurrent ? "bg-o-pale" : done ? "opacity-50" : "bg-transparent ring-1 ring-inset ring-ink/10"
                  }`}
                >
                  <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 p-4 sm:gap-x-5 sm:p-5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`step ${i + 1} done`}
                      onClick={() => set({ done: toggle(state.done, i) })}
                      className={`grid h-10 w-10 place-items-center rounded-full font-mono text-lg sm:h-11 sm:w-11 font-bold transition ${
                        done ? "bg-ink text-o" : isCurrent ? "bg-o text-ink" : "ring-2 ring-ink/25 hover:ring-ink"
                      }`}
                    >
                      {done ? "✓" : i + 1}
                    </button>
                    <div className={`grid gap-x-6 gap-y-3 ${step.done ? "md:grid-cols-[1fr_minmax(0,0.8fr)]" : ""}`}>
                      <div>
                        {step.title && <p className="text-xl font-extrabold tracking-tight">{fill(step.title)}</p>}
                        <p className="leading-7 text-ink/85">{fill(step.do)}</p>
                      </div>
                      {step.done && (
                        <div className="border-l-4 border-o pl-4">
                          <p className="kicker text-ink/50">move on when</p>
                          <p className="mt-1 leading-7 text-ink/85">{fill(step.done)}</p>
                        </div>
                      )}
                      {step.photo && (
                        <div className="md:col-span-full">
                          {step.photo.src ? (
                            <img src={step.photo.src} alt={step.photo.alt ?? ""} className="w-full max-w-xl" loading="lazy" />
                          ) : (
                            <PhotoTodo text={step.photo.todo ?? ""} />
                          )}
                        </div>
                      )}
                      {step.facts && step.facts.length > 0 && (
                        <dl className="flex flex-wrap gap-2 md:col-span-full">
                          {step.facts.map((f) => (
                            <div key={f.label} className="flex items-baseline gap-2 bg-cream px-3 py-1.5 ring-1 ring-inset ring-ink/15">
                              <dt className="font-mono text-xs text-ink/60">{f.label}</dt>
                              <dd className="font-mono text-sm font-bold">{factValue(f, recipe, qty, sizeIdx, ovenIdx, shrink)}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {step.timer && mins > 0 && (
                        <div className="flex flex-wrap items-center gap-3 md:col-span-full">
                          {started ? (
                            <>
                              <span
                                role="timer"
                                className={`rounded-full px-4 py-2 font-mono text-lg font-bold tabular-nums ${
                                  over ? "animate-pulse bg-o-dark text-cream" : "bg-ink text-cream"
                                }`}
                              >
                                {over ? `+${clock(-left)}` : clock(left)}
                              </span>
                              <span className="font-mono text-sm font-bold">
                                {over ? `${fill(step.timer.label)}: check it` : fill(step.timer.label)}
                              </span>
                              <button
                                type="button"
                                onClick={() => stopTimer(i)}
                                className="font-mono text-sm font-bold text-ink/60 underline decoration-2 underline-offset-4 hover:text-ink"
                              >
                                stop
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startTimer(i)}
                              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 font-mono text-sm font-bold text-cream transition hover:bg-o hover:text-ink"
                            >
                              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="8" cy="9" r="5.5" />
                                <path d="M8 6v3l2 1.5M6.5 1.5h3" strokeLinecap="round" />
                              </svg>
                              {fill(step.timer.label)}, {mins} min
                            </button>
                          )}
                          {step.timer.hint && <span className="font-mono text-xs text-ink/50">{fill(step.timer.hint)}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
