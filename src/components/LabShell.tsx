import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Download, Pause, Play, RotateCcw, StepForward } from "lucide-react";
export const fmt = (n: number | null, k = 3) =>
  n === null
    ? "—"
    : Math.abs(n) > 1e5 ||
        (Math.abs(n) > 0 && Math.abs(n) < 10 ** -k && Math.abs(n) > 1e-11)
      ? n.toExponential(2)
      : String(+n.toFixed(k));
export type Field = [string, string, number, number, number];
export function ParameterControl({
  field,
  value,
  set,
}: {
  field: Field;
  value: number;
  set: (v: number) => void;
}) {
  const [label, unit, min, max, step] = field,
    id = useId();
  const [draft, edit] = useState<string | null>(null);
  const invalid =
    draft !== null &&
    (!draft || !Number.isFinite(+draft) || +draft < min || +draft > max);
  return (
    <div className="parameter">
      <div className="row">
        <label htmlFor={id}>
          {label} <small>{unit}</small>
        </label>
        <input
          id={id}
          aria-invalid={invalid}
          type="number"
          min={min}
          max={max}
          step="any"
          value={draft ?? +value.toPrecision(9)}
          onBlur={() => edit(null)}
          onChange={(e) => {
            const s = e.target.value;
            edit(s);
            if (s && Number.isFinite(+s) && +s >= min && +s <= max) set(+s);
          }}
        />
      </div>
      {invalid && (
        <small role="alert">
          ช่วง {min} ถึง {max} · ผลยังใช้ค่าล่าสุด
        </small>
      )}
      <input
        aria-label={label + " แถบเลื่อน"}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          edit(null);
          set(+e.target.value);
        }}
      />
    </div>
  );
}
export function LabShell({
  controls,
  children,
  reset,
}: {
  controls: ReactNode;
  children: ReactNode;
  reset: () => void;
}) {
  const [v, refresh] = useState(0);
  return (
    <div className="workspace">
      <section className="controlbox panel" key={v}>
        <div className="row mb-4">
          <b>ตั้งค่าการทดลอง</b>
          <button
            className="chip"
            onClick={() => {
              reset();
              refresh(v + 1);
            }}
          >
            <RotateCcw size={15} />
            คืนค่า
          </button>
        </div>
        {controls}
      </section>
      <div className="results">{children}</div>
    </div>
  );
}
export function Metrics({
  values,
}: {
  values: [string, number | string | null, string?][];
}) {
  return (
    <dl className="metrics">
      {values.map(([name, value, unit]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            {typeof value === "string" ? value : fmt(value)}{" "}
            <small>{unit}</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function csv(name: string, rows: (string | number)[][]) {
  const blob = new Blob(
    ["\uFEFF" + rows.map((row) => row.join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gridlab-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Export({ save }: { save: () => void }) {
  return (
    <button className="chip" onClick={save}>
      <Download size={15} />
      CSV
    </button>
  );
}
export function useTime(end: number, scale: number, loop = false) {
  const [time, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!playing || !ref.current) return;
    let last = 0,
      frame = 0,
      visible = false;
    function tick(now: number) {
      const elapsed = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      seek((t) => {
        const next = t + elapsed * scale * speed;
        return loop ? next % end : Math.min(next, end);
      });
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(ref.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [playing, speed, scale, end, loop]);
  useEffect(() => {
    if (time >= end && !loop) play(false);
  }, [time, end, loop]);
  return {
    time: Math.min(time, end),
    seek,
    playing,
    play,
    speed,
    rate,
    end,
    ref,
    reset: () => {
      seek(0);
      play(false);
      rate(1);
    },
  };
}
export function Playback({
  readout,
  clock,
  step,
  unit,
}: {
  readout?: ReactNode;
  clock: ReturnType<typeof useTime>;
  step: number;
  unit: string;
}) {
  const { time, seek, playing, play, speed, rate, end } = clock;
  return (
    <div className="playback">
      <input
        aria-label="เวลาแสดงผล"
        type="range"
        min="0"
        step="any"
        max={end}
        value={time}
        onChange={(e) => {
          play(false);
          seek(+e.target.value);
        }}
      />
      <div className="row flex-wrap">
        <div className="flex items-center gap-2">
          <button
            className="chip"
            aria-label={playing ? "หยุด" : "เล่น"}
            onClick={() => {
              if (time >= end) seek(0);
              play(!playing);
            }}
          >
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button
            className="chip"
            aria-label="เลื่อนหนึ่งขั้น"
            onClick={() => {
              play(false);
              seek(Math.min(end, time + step));
            }}
          >
            <StepForward size={17} />
          </button>
          <select
            aria-label="ความเร็ว"
            value={speed}
            onChange={(e) => rate(+e.target.value)}
          >
            {[0.25, 0.5, 1, 2, 4].map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
        </div>
        {readout ?? (
          <span>
            t = {time.toFixed(3)} {unit}
          </span>
        )}
      </div>
    </div>
  );
}
