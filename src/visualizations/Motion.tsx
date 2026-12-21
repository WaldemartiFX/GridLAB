import { useState, type ReactNode } from "react";
import { type Data, type Metric } from "../components/Experiment";
import { fmt, Playback, useTime } from "../components/LabShell";
import { Chart, type Series, type Point } from "./Chart";
type Motion = {
  end: number;
  step: number;
  rate: number;
  unit: string;
  cycle: boolean;
  columns: string[];
  samples: number;
  jumps?: number[];
  plotTimes?: number[];
  at: (time: number) => number[];
  lines: [number, string][];
  y: string;
  extent: Point;
  frame: (time: number) => ReactNode;
  metrics: Metric[];
  caption: string;
};
function TimeInput({
  clock,
  unit,
}: {
  clock: ReturnType<typeof useTime>;
  unit: string;
}) {
  const [draft, edit] = useState<string | null>(null);
  const invalid =
    draft !== null &&
    (!draft || !Number.isFinite(+draft) || +draft < 0 || +draft > clock.end);
  return (
    <div>
      <label className="sm-time">
        t =
        <input
          type="number"
          aria-label={"กำหนดเวลา (" + unit + ")"}
          min={0}
          max={clock.end}
          step="any"
          inputMode="decimal"
          value={
            draft ??
            (clock.time === clock.end ? clock.end : +clock.time.toFixed(6))
          }
          aria-invalid={invalid}
          onFocus={() => clock.play(false)}
          onChange={(event) => {
            const raw = event.target.value;
            clock.play(false);
            edit(raw);
            if (raw && Number.isFinite(+raw) && +raw >= 0 && +raw <= clock.end)
              clock.seek(+raw);
          }}
          onBlur={() => edit(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape")
              event.currentTarget.blur();
          }}
        />
        {unit}
      </label>
      {invalid && (
        <small role="alert">
          0 ถึง {fmt(clock.end, 6)} {unit} · ยังใช้เวลาล่าสุด
        </small>
      )}
    </div>
  );
}
function Player({ m, series }: { m: Motion; series: Series[] }) {
  const clock = useTime(m.end, m.rate, m.cycle),
    t = clock.time;
  const state = m.at(t);
  return (
    <div ref={clock.ref}>
      {m.frame(t)}
      <Chart
        domain={[0, m.end]}
        range={m.extent}
        xUnit={"t (" + m.unit + ")"}
        yUnit={m.y}
        series={series}
        cursor={t}
        dots={m.lines.map(([i]) => [t, state[i]])}
      />
      <Playback
        clock={clock}
        unit={m.unit}
        step={m.step}
        readout={<TimeInput clock={clock} unit={m.unit} />}
      />
      <small>
        1× แสดง {fmt(m.rate)} {m.unit} ต่อวินาทีจริง · หนึ่งขั้น {fmt(m.step, 4)}{" "}
        {m.unit}
      </small>
    </div>
  );
}
export function motion(m: Motion): Data {
  const sample = (t: number) => [t, ...m.at(t)];
  const uniform = () =>
    Array.from({ length: m.samples + 1 }, (_, i) =>
      sample((i * m.end) / m.samples),
    );
  // The long view contains only smooth decays. Concentrate the plot near fault inception.
  const condensed = m.samples > 1000 && m.lines.every(([index]) => index !== 1);
  const rows = condensed
    ? Array.from({ length: 901 }, (_, i) => sample(m.end * (i / 900) ** 2))
    : uniform();
  const series = m.lines.map(([index, name], i) => ({
    name,
    dash: ["", "7 4", "2 4", "10 3 2 3"][i],
    points: m.jumps
      ? m.jumps.flatMap((t, j): Point[] => {
          const value = m.at(t)[index];
          return [
            [t, value],
            [m.jumps![j + 1] ?? m.end, value],
          ];
        })
      : (m.plotTimes?.map(sample) ?? rows).map(
          (row) => [row[0], row[index + 1]] as Point,
        ),
  }));
  return {
    values: m.metrics,
    caption: m.caption,
    figure: <Player key={m.end} m={m} series={series} />,
    trace: {
      columns: ["t_" + m.unit, ...m.columns],
      rows: condensed ? uniform : () => rows,
    },
  };
}
