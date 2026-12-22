import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { getRiffAudio, type RiffAudio } from "~/lib/riffAudio";
import {
  builderSteps,
  modeSteps,
  MODES,
  noteName,
  pitchOf,
  stringName,
  usedStrings,
  type BuilderSpec,
  type ExperimentSpec,
  type Meter,
  type ModeId,
  type Riff,
  type TabBlock,
  type TabStep,
} from "~/lib/tab";

/* ---------- splitting post html around ```tab blocks ---------- */

export type PostSegment = { html: string } | { tab: TabBlock };

export function splitTabBlocks(html: string): PostSegment[] {
  const out: PostSegment[] = [];
  const re = /<div data-tab="([^"]*)"><\/div>/g;
  let last = 0;
  for (const m of html.matchAll(re)) {
    if (m.index > last) out.push({ html: html.slice(last, m.index) });
    out.push({ tab: JSON.parse(decodeURIComponent(m[1])) as TabBlock });
    last = m.index + m[0].length;
  }
  if (last < html.length) out.push({ html: html.slice(last) });
  return out.filter((s) => !("html" in s) || s.html.trim());
}

/* ---------- the sequencer ---------- */

interface Mix {
  tempo: number; // 0.5 - 1.25
  loop: boolean;
  click: boolean;
  chugs: number; // 0 - 1
  accents: number;
  hum: boolean;
}

const defaultMix: Mix = { tempo: 1, loop: true, click: false, chugs: 1, accents: 1, hum: false };

interface Seq {
  steps: TabStep[];
  tuning: number[];
  meter: Meter;
  bpm: number;
  pm: boolean;
  /** 0 drops the palm-muted notes without touching the timing */
  chugLevel?: number;
  /** a real recording of these steps. played one eighth-note slice at a time. */
  take?: { url: string; bpm: number; offset: number };
  /** things to have loaded before the clock starts */
  preload?: { midis: number[]; takes: string[] };
}

// only one thing plays at a time on the page
let stopOther: (() => void) | null = null;

function useSequencer(mix: Mix) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [pos, setPos] = useState(-1);
  const mixRef = useRef(mix);
  mixRef.current = mix;
  const run = useRef<{
    id: string;
    seq: () => Seq;
    audio: RiffAudio;
    next: number;
    index: number;
    queue: { time: number; index: number }[];
    end: number | null;
    timer: number;
    raf: number;
  } | null>(null);

  const stop = useCallback(() => {
    const r = run.current;
    if (!r) return;
    window.clearInterval(r.timer);
    cancelAnimationFrame(r.raf);
    r.audio.silence();
    run.current = null;
    if (stopOther === stop) stopOther = null;
    setPlaying(null);
    setPos(-1);
  }, []);

  useEffect(() => stop, [stop]);

  // turning the hum off mid-riff should cut it now, not at the next accent
  useEffect(() => {
    const r = run.current;
    if (r && !mix.hum) r.audio.humTo(null, r.audio.ctx.currentTime, 0);
  }, [mix.hum]);

  const schedule = useCallback(() => {
    const r = run.current;
    if (!r) return;
    const ctx = r.audio.ctx;
    const m = mixRef.current;
    while (r.end === null && r.next < ctx.currentTime + 0.15) {
      const seq = r.seq();
      if (r.index >= seq.steps.length) {
        if (!m.loop) {
          r.end = r.next;
          r.audio.humTo(null, r.next, 0);
          break;
        }
        r.index = 0;
      }
      const i = r.index;
      const at = r.next;
      const step = seq.steps[i];
      const bar = seq.meter.per * seq.meter.beats;
      if (m.click && i % seq.meter.per === 0) r.audio.click(at, i % bar === 0);
      const dur = 60 / (seq.bpm * m.tempo) / seq.meter.per;
      if (seq.take && r.audio.hasTake(seq.take.url)) {
        // a real take: play this step's slice of it. slower than recorded leaves a gap, faster trims the tail.
        const recorded = 60 / seq.take.bpm / seq.meter.per;
        r.audio.slice(seq.take.url, seq.take.offset + i * recorded, Math.min(dur, recorded), at, 1);
      } else {
        step.notes.forEach((n) => {
          const midi = pitchOf(seq.tuning, n);
          const muted = seq.pm && !n.accent;
          const level = n.accent || !seq.pm ? m.accents : m.chugs * (seq.chugLevel ?? 1);
          r.audio.note({ midi, string: n.string, accent: n.accent, muted }, at, level);
        });
      }
      const accent = step.notes.find((n) => n.accent);
      if (m.hum && accent) r.audio.humTo(pitchOf(seq.tuning, accent) + 12, at, 1);
      r.queue.push({ time: at, index: i });
      r.next += dur;
      r.index += 1;
    }
    if (r.end !== null && ctx.currentTime > r.end + 0.25) stop();
  }, [stop]);

  const play = useCallback(
    (id: string, seq: () => Seq) => {
      if (run.current?.id === id) return stop();
      stop();
      stopOther?.();
      let audio: RiffAudio;
      try {
        audio = getRiffAudio();
      } catch {
        return; // no web audio, nothing to do
      }
      void audio.resume();
      const s = seq();
      const r = {
        id,
        seq,
        audio,
        next: audio.ctx.currentTime + 0.08,
        index: 0,
        queue: [] as { time: number; index: number }[],
        end: null as number | null,
        timer: 0,
        raf: 0,
      };
      run.current = r;
      stopOther = stop;
      setPlaying(id);
      // first play fetches the samples. start the clock once they're in.
      const midis = [...s.steps.flatMap((st) => st.notes.map((n) => pitchOf(s.tuning, n))), ...(s.preload?.midis ?? [])];
      void Promise.all([audio.prepare(midis), ...(s.preload?.takes ?? []).map((u) => audio.loadTake(u))]).then(() => {
        if (run.current !== r) return;
        r.next = audio.ctx.currentTime + 0.06;
        schedule();
        r.timer = window.setInterval(schedule, 25);
      });
      const frame = () => {
        const now = audio.ctx.currentTime;
        let cur = -1;
        while (r.queue.length && r.queue[0].time <= now) cur = r.queue.shift()!.index;
        if (cur >= 0) setPos(cur);
        r.raf = requestAnimationFrame(frame);
      };
      r.raf = requestAnimationFrame(frame);
    },
    [schedule, stop]
  );

  /** let the next step start clean. for flipping what's being played without stopping. */
  const flush = useCallback(() => {
    const r = run.current;
    if (r) r.audio.chokeAll(r.next);
  }, []);

  return { playing, pos, play, stop, flush };
}

/* ---------- the tab itself ---------- */

function countLabel(i: number, meter: Meter) {
  const inBeat = i % meter.per;
  const beat = Math.floor(i / meter.per) % meter.beats;
  if (inBeat === 0) return String(beat + 1);
  if (meter.per === 2) return "&";
  if (meter.per === 3) return inBeat === 1 ? "&" : "a";
  return ["", "e", "&", "a"][inBeat] ?? "";
}

/** long riffs wrap onto new lines at bar lines, like a printed tab */
/** `strings` pins which strings get a row, so the grid doesn't change height when the notes do */
export function TabGrid(props: { steps: TabStep[]; tuning: number[]; meter: Meter; pm: boolean; pos: number; hideChugs?: boolean; strings?: number[] }) {
  const bar = props.meter.per * props.meter.beats;
  const per = Math.max(bar, Math.floor(12 / bar) * bar);
  const lines: number[] = [];
  for (let at = 0; at < props.steps.length; at += per) lines.push(at);
  return (
    <div className="flex flex-col gap-3" role="img" aria-label={tabText(props.steps, props.tuning)}>
      {lines.map((start) => (
        <TabLine key={start} {...props} start={start} count={Math.min(per, props.steps.length - start)} />
      ))}
    </div>
  );
}

function TabLine({
  steps: all,
  tuning,
  meter,
  pm,
  pos: globalPos,
  hideChugs,
  strings: pinned,
  start,
  count,
}: {
  steps: TabStep[];
  tuning: number[];
  meter: Meter;
  pm: boolean;
  pos: number;
  hideChugs?: boolean;
  strings?: number[];
  start: number;
  count: number;
}) {
  const steps = all.slice(start, start + count);
  const strings = pinned ?? usedStrings(all);
  const bar = meter.per * meter.beats;
  const n = steps.length;
  const pos = globalPos - start;
  const muted = steps.map((st) => pm && st.notes.length > 0 && st.notes.every((x) => !x.accent));
  const cols = `1.5rem repeat(${n}, minmax(1.45rem, 2.4rem))`;

  const cell = (i: number, extra = "") =>
    `relative flex h-9 items-center justify-center ${(start + i) % bar === 0 ? "border-l border-cream/40" : ""} ${
      i === n - 1 ? "border-r border-cream/40" : ""
    } ${i === pos ? "bg-cream/[0.08]" : ""} ${extra}`;

  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1" aria-hidden>
      <div className="inline-grid min-w-full font-mono" style={{ gridTemplateColumns: cols }}>
        {/* palm mute row */}
        <span />
        {steps.map((_, i) => (
          <span key={`pm${i}`} className={cell(i, "h-6 text-[10px] font-bold tracking-wider text-cream/50")}>
            {muted[i] && (
              <>
                <span className={`absolute right-0 top-1/2 border-t border-dashed border-cream/30 ${i === 0 || !muted[i - 1] ? "left-1/2" : "left-0"}`} />
                {(i === 0 || !muted[i - 1]) && <span className="relative bg-ink px-0.5">PM</span>}
              </>
            )}
          </span>
        ))}

        {/* strings, high on top like real tab */}
        {strings.map((s) => (
          <Row key={s}>
            <span className="flex h-9 items-center text-xs font-bold text-cream/50">{stringName(tuning, s)}</span>
            {steps.map((st, i) => {
              const note = st.notes.find((x) => x.string === s);
              const on = i === pos;
              const ghost = note && !note.accent && pm;
              return (
                <span key={i} className={cell(i)}>
                  <span className="absolute inset-x-0 top-1/2 h-px bg-cream/25" />
                  {note && (
                    <span
                      className={`relative z-10 grid h-6 min-w-[1.3rem] place-items-center rounded-md px-0.5 text-xs font-bold sm:h-7 sm:min-w-[1.6rem] sm:px-1 sm:text-sm transition duration-75 ${
                        note.accent
                          ? on
                            ? "scale-125 bg-o-light text-ink shadow-[0_0_18px_rgba(242,106,27,0.7)]"
                            : "bg-o text-ink"
                          : on
                            ? "scale-110 bg-cream text-ink"
                            : hideChugs
                              ? "bg-ink text-cream/20 ring-1 ring-cream/10"
                              : ghost
                                ? "bg-ink text-cream/70 ring-1 ring-cream/25"
                                : "bg-ink text-cream ring-1 ring-cream/40"
                      }`}
                    >
                      {note.fret}
                    </span>
                  )}
                </span>
              );
            })}
          </Row>
        ))}

        {/* picking hand */}
        <span />
        {steps.map((st, i) => {
          const acc = st.notes.some((x) => x.accent);
          return (
            <span key={`a${i}`} className={cell(i, `h-7 text-base font-bold ${acc ? "text-o" : "text-cream/35"}`)}>
              {st.notes.length ? (acc ? ">" : "·") : ""}
            </span>
          );
        })}

        {/* counting, with a bracket per beat */}
        <span />
        {steps.map((_, i) => {
          const first = (start + i) % meter.per === 0;
          const lastIn = (start + i) % meter.per === meter.per - 1 || i === n - 1;
          return (
            <span key={`c${i}`} className={`${cell(i, "h-8 items-start")}`}>
              <span
                className={`absolute inset-x-0 top-1 border-b-2 border-cream/25 ${first ? "left-1 border-l-2 rounded-bl" : ""} ${
                  lastIn ? "right-1 border-r-2 rounded-br" : ""
                } h-2`}
              />
              <span className={`relative mt-3 text-[11px] ${first ? "font-bold text-o-light" : "text-cream/45"}`}>{countLabel(start + i, meter)}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

/** plain text version for screen readers */
function tabText(steps: TabStep[], tuning: number[]) {
  return (
    "tab: " +
    steps
      .map((st) =>
        st.notes.length
          ? st.notes.map((n) => `${noteName(pitchOf(tuning, n))} ${stringName(tuning, n.string)} string fret ${n.fret}${n.accent ? " accented" : ""}`).join(" and ")
          : "rest"
      )
      .join(", ")
  );
}

/* ---------- controls ---------- */

function Pill({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold transition ${
        on ? "bg-ink text-o" : "text-ink ring-1 ring-ink/25 hover:ring-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  show,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  show: string;
}) {
  return (
    <label className="flex min-w-[9rem] flex-1 items-center gap-2 font-mono text-xs">
      <span className="w-14 shrink-0 font-bold text-ink/70">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-o"
      />
      <span className="w-10 shrink-0 text-right tabular-nums text-ink/60">{show}</span>
    </label>
  );
}

function Controls({ mix, setMix, mixer }: { mix: Mix; setMix: (m: Mix) => void; mixer: boolean }) {
  const set = <K extends keyof Mix>(k: K, v: Mix[K]) => setMix({ ...mix, [k]: v });
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-o-pale/60 p-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Slider label="speed" value={mix.tempo} min={0.4} max={1.25} step={0.05} onChange={(v) => set("tempo", v)} show={`${Math.round(mix.tempo * 100)}%`} />
        <div className="flex flex-wrap gap-2">
          <Pill on={mix.loop} onClick={() => set("loop", !mix.loop)}>
            loop
          </Pill>
          <Pill on={mix.click} onClick={() => set("click", !mix.click)} title="click on every beat">
            click
          </Pill>
          {mixer && (
            <Pill on={mix.hum} onClick={() => set("hum", !mix.hum)} title="sing the accents an octave up, like a second instrument">
              hum the melody
            </Pill>
          )}
        </div>
      </div>
      {mixer && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Slider label="chugs" value={mix.chugs} min={0} max={1} step={0.05} onChange={(v) => set("chugs", v)} show={`${Math.round(mix.chugs * 100)}`} />
          <Slider label="accents" value={mix.accents} min={0} max={1} step={0.05} onChange={(v) => set("accents", v)} show={`${Math.round(mix.accents * 100)}`} />
          <div className="flex gap-2">
            <Pill on={mix.chugs === 0} onClick={() => setMix({ ...mix, chugs: mix.chugs === 0 ? 1 : 0, accents: 1 })}>
              accents only
            </Pill>
            <Pill on={mix.accents === 0} onClick={() => setMix({ ...mix, accents: mix.accents === 0 ? 1 : 0, chugs: 1 })}>
              chugs only
            </Pill>
          </div>
        </div>
      )}
    </div>
  );
}

function PlayButton({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${on ? "stop" : "play"} ${label}`}
      className={`grid h-12 w-12 shrink-0 place-items-center rounded-full transition ${
        on ? "bg-cream text-ink" : "bg-o text-ink hover:bg-o-light"
      }`}
    >
      {on ? (
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
          <rect x="3" y="3" width="10" height="10" rx="1.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="ml-0.5 h-5 w-5" fill="currentColor">
          <path d="M4 2.5v11a.5.5 0 0 0 .76.43l9-5.5a.5.5 0 0 0 0-.86l-9-5.5A.5.5 0 0 0 4 2.5z" />
        </svg>
      )}
    </button>
  );
}

function MeterSwitch({ meters, value, onChange }: { meters: Meter[]; value: number; onChange: (i: number) => void }) {
  if (meters.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="count it in" className="flex items-center gap-2 font-mono text-xs">
      <span className="text-cream/50">count it in</span>
      {meters.map((m, i) => (
        <button
          key={m.label}
          type="button"
          role="radio"
          aria-checked={i === value}
          onClick={() => onChange(i)}
          className={`rounded-full px-3 py-1 font-bold transition ${i === value ? "bg-o text-ink" : "text-cream ring-1 ring-cream/30 hover:ring-cream"}`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- blocks ---------- */

function RiffCard({
  riff,
  id,
  seqer,
  mix,
}: {
  riff: Riff;
  id: string;
  seqer: ReturnType<typeof useSequencer>;
  mix: Mix;
}) {
  const [meterIdx, setMeterIdx] = useState(0);
  const meter = riff.meters[meterIdx] ?? riff.meter;
  // when the reader recounts in a compound meter, keep the eighth notes moving at the same speed
  const bpm = (riff.bpm * riff.meter.per) / meter.per;
  const on = seqer.playing === id;
  const [partIdx, setPartIdx] = useState(0);
  const part = riff.parts?.[partIdx];
  const steps = part?.steps ?? riff.steps;
  const note = part ? part.note : riff.note;
  const live = useRef({ riff, steps, meter, bpm });
  live.current = { riff, steps, meter, bpm };
  const seq = useCallback(
    () => ({ steps: live.current.steps, tuning: live.current.riff.tuning, meter: live.current.meter, bpm: live.current.bpm, pm: live.current.riff.pm }),
    []
  );

  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-2xl bg-ink p-5 text-cream">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {riff.by && <p className="kicker text-o">{riff.by}</p>}
          <p className="mt-1 text-2xl font-extrabold leading-tight tracking-tight">{riff.name}</p>
          <p className="mt-1 font-mono text-xs text-cream/55">
            {riff.tuningName} · {meter.label} · {Math.round(bpm * mix.tempo)} bpm
          </p>
        </div>
        <PlayButton on={on} onClick={() => seqer.play(id, seq)} label={riff.name} />
      </div>
      <MeterSwitch meters={riff.meters} value={meterIdx} onChange={setMeterIdx} />
      {riff.parts && riff.parts.length > 1 && (
        <div role="radiogroup" aria-label="section" className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {riff.parts.map((p, i) => (
            <button
              key={p.label}
              type="button"
              role="radio"
              aria-checked={i === partIdx}
              onClick={() => setPartIdx(i)}
              className={`rounded-full px-3 py-1 font-bold transition ${i === partIdx ? "bg-o text-ink" : "text-cream ring-1 ring-cream/30 hover:ring-cream"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      <TabGrid steps={steps} tuning={riff.tuning} meter={meter} pm={riff.pm} pos={on ? seqer.pos : -1} hideChugs={mix.chugs === 0} />
      {note && <p className="font-mono text-xs leading-5 text-cream/55">{note}</p>}
    </div>
  );
}

function PlayerBlock({ block }: { block: Extract<TabBlock, { kind: "player" }> }) {
  const [mix, setMix] = useState<Mix>(defaultMix);
  const seqer = useSequencer(mix);
  const base = useId();
  return (
    <div className="flex flex-col gap-4">
      <Controls mix={mix} setMix={setMix} mixer={block.mixer} />
      <div className={`grid gap-4 ${block.layout === "side" ? "md:grid-cols-2" : ""}`}>
        {block.riffs.map((r, i) => (
          <RiffCard key={i} riff={r} id={`${base}-${i}`} seqer={seqer} mix={mix} />
        ))}
      </div>
    </div>
  );
}

const MODE_INFO: Record<ModeId, { label: string; note: string }> = {
  original: { label: "original riff", note: "the riff as written. real pitches, real palm muting." },
  melody: { label: "melody only", note: "the accents by themselves. the palm-muted notes are gone, the timing isn't." },
  one: { label: "one note", note: "every note is the same pitch. the palm muting is the only thing left from the riff." },
  muted: { label: "all muted", note: "same pitch, everything palm muted. straight eighth notes." },
};

function ExperimentBlock({ spec }: { spec: ExperimentSpec }) {
  const { riff, one, takes } = spec;
  const [mix, setMix] = useState<Mix>(defaultMix);
  const [mode, setMode] = useState<ModeId>("original");
  const [recorded, setRecorded] = useState<Partial<Record<ModeId, boolean>>>({});
  const seqer = useSequencer(mix);
  const id = useId();
  const on = seqer.playing === id;
  const steps = useMemo(() => modeSteps(riff.steps, one, mode), [riff.steps, one, mode]);
  const strings = useMemo(() => usedStrings(riff.steps), [riff.steps]);
  const oneMidi = pitchOf(riff.tuning, { ...one, accent: false });
  const live = useRef({ steps, mode });
  live.current = { steps, mode };
  const seq = useCallback((): Seq => {
    const m = live.current.mode;
    const url = takes?.files[m];
    return {
      steps: live.current.steps,
      tuning: riff.tuning,
      meter: riff.meter,
      bpm: riff.bpm,
      pm: true,
      chugLevel: m === "melody" ? 0 : 1,
      take: url && takes ? { url, bpm: takes.bpm, offset: takes.offset } : undefined,
      preload: { midis: [oneMidi], takes: Object.values(takes?.files ?? {}) },
    };
  }, [riff, takes, oneMidi]);

  const play = () => {
    seqer.play(id, seq);
    // find out which modes have a real recording behind them, so the card can say so
    if (takes && !on) {
      try {
        const audio = getRiffAudio();
        MODES.forEach((m) => {
          const url = takes.files[m];
          if (url) void audio.loadTake(url).then((ok) => setRecorded((r) => ({ ...r, [m]: ok })));
        });
      } catch {
        /* no web audio */
      }
    }
  };
  const pick = (m: ModeId) => {
    if (m === mode) return;
    seqer.flush();
    setMode(m);
  };

  return (
    <div className="flex flex-col gap-4">
      <Controls mix={mix} setMix={setMix} mixer={false} />
      <div className="flex min-w-0 flex-col gap-4 rounded-2xl bg-ink p-5 text-cream">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {riff.by && <p className="kicker text-o">{riff.by}</p>}
            <p className="mt-1 text-2xl font-extrabold leading-tight tracking-tight">{riff.name}</p>
            <p className="mt-1 font-mono text-xs text-cream/55">
              {riff.tuningName} · {riff.meter.label} · {Math.round(riff.bpm * mix.tempo)} bpm · {recorded[mode] ? "real take" : "sampled guitar"}
            </p>
          </div>
          <PlayButton on={on} onClick={play} label={riff.name} />
        </div>
        <div role="radiogroup" aria-label="what to listen to" className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
          {MODES.map((m, i) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={m === mode}
              onClick={() => pick(m)}
              className={`rounded-xl px-3 py-2 text-left font-bold transition ${m === mode ? "bg-o text-ink" : "text-cream ring-1 ring-cream/30 hover:ring-cream"}`}
            >
              <span className={`block text-[10px] font-normal ${m === mode ? "text-ink/60" : "text-cream/45"}`}>{i + 1}</span>
              {MODE_INFO[m].label}
            </button>
          ))}
        </div>
        <TabGrid steps={steps} tuning={riff.tuning} meter={riff.meter} pm pos={on ? seqer.pos : -1} hideChugs={mode === "melody"} strings={strings} />
        <p className="font-mono text-xs leading-5 text-cream/55">{MODE_INFO[mode].note}</p>
      </div>
    </div>
  );
}

// minor scale degrees, so random riffs come out sounding like they belong
const MINOR = [0, 2, 3, 5, 7, 8, 10];

function BuilderBlock({ spec }: { spec: BuilderSpec }) {
  const [mix, setMix] = useState<Mix>({ ...defaultMix, click: false });
  const [accents, setAccents] = useState(spec.accents);
  const [chug, setChug] = useState(spec.chug);
  const [meterIdx, setMeterIdx] = useState(0);
  const seqer = useSequencer(mix);
  const meter = spec.meters[meterIdx] ?? spec.meter;
  const bpm = (spec.bpm * spec.meter.per) / meter.per;
  const steps = useMemo(() => builderSteps({ high: spec.high, low: spec.low, chug }, accents), [spec, chug, accents]);
  const live = useRef({ steps, meter, bpm });
  live.current = { steps, meter, bpm };
  const seq = useCallback(() => ({ ...live.current, tuning: spec.tuning, pm: true }), [spec.tuning]);
  const id = useId();
  const on = seqer.playing === id;
  const root = spec.tuning[6 - spec.low];
  const highOpen = spec.tuning[6 - spec.high];

  const nudge = (i: number, d: number) => setAccents((a) => a.map((f, j) => (j === i ? Math.max(0, Math.min(17, f + d)) : f)));
  const roll = () => {
    const ok = Array.from({ length: 13 }, (_, f) => f).filter((f) => f > 0 && MINOR.includes((((highOpen + f - root) % 12) + 12) % 12));
    setAccents((a) => a.map(() => ok[Math.floor(Math.random() * ok.length)]));
  };

  return (
    <div className="flex flex-col gap-4">
      <Controls mix={mix} setMix={setMix} mixer />
      <div className="flex flex-col gap-5 rounded-2xl bg-ink p-5 text-cream">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="kicker text-o">your turn</p>
            <p className="mt-1 text-2xl font-extrabold leading-tight tracking-tight">four notes, then fill the gaps</p>
            <p className="mt-1 font-mono text-xs text-cream/55">
              {spec.tuningName} · {meter.label} · {Math.round(bpm * mix.tempo)} bpm
            </p>
          </div>
          <PlayButton on={on} onClick={() => seqer.play(id, seq)} label="your riff" />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {accents.map((f, i) => (
            <div key={i} className="flex flex-col items-center gap-2 rounded-xl bg-cream/[0.06] p-3">
              <span className="kicker text-cream/45">note {i + 1}</span>
              <span className="text-3xl font-extrabold text-o">{noteName(highOpen + f)}</span>
              <div className="flex items-center gap-2 font-mono text-xs">
                <button type="button" aria-label={`note ${i + 1} down`} onClick={() => nudge(i, -1)} className="grid h-7 w-7 place-items-center rounded-full ring-1 ring-cream/30 hover:bg-cream hover:text-ink">
                  –
                </button>
                <span className="w-12 text-center text-cream/60">fret {f}</span>
                <button type="button" aria-label={`note ${i + 1} up`} onClick={() => nudge(i, 1)} className="grid h-7 w-7 place-items-center rounded-full ring-1 ring-cream/30 hover:bg-cream hover:text-ink">
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="text-cream/50">chug note</span>
            <button type="button" aria-label="chug note down" onClick={() => setChug((c) => Math.max(1, c - 1))} className="grid h-7 w-7 place-items-center rounded-full ring-1 ring-cream/30 hover:bg-cream hover:text-ink">
              –
            </button>
            <span className="w-24 whitespace-nowrap text-center font-bold">
              {noteName(root + chug)} <span className="font-normal text-cream/50">fret {chug}</span>
            </span>
            <button type="button" aria-label="chug note up" onClick={() => setChug((c) => Math.min(12, c + 1))} className="grid h-7 w-7 place-items-center rounded-full ring-1 ring-cream/30 hover:bg-cream hover:text-ink">
              +
            </button>
          </div>
          <MeterSwitch meters={spec.meters} value={meterIdx} onChange={setMeterIdx} />
          <button type="button" onClick={roll} className="rounded-full bg-o px-3.5 py-1.5 font-bold text-ink hover:bg-o-light">
            roll four random notes
          </button>
        </div>

        <TabGrid steps={steps} tuning={spec.tuning} meter={meter} pm pos={on ? seqer.pos : -1} hideChugs={mix.chugs === 0} />
      </div>
    </div>
  );
}

export function TabBlockView({ block }: { block: TabBlock }) {
  return (
    <figure className="my-12">
      {block.title && <p className="kicker mb-3 text-o-dark">{block.title}</p>}
      {block.kind === "builder" ? (
        <BuilderBlock spec={block.builder} />
      ) : block.kind === "experiment" ? (
        <ExperimentBlock spec={block.experiment} />
      ) : (
        <PlayerBlock block={block} />
      )}
      {block.caption && <figcaption className="mt-3 font-mono text-xs leading-5 text-ink/60">{block.caption}</figcaption>}
    </figure>
  );
}
