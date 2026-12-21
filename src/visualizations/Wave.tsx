import { useMemo, useState } from "react";
import { normal, waveform, type Wave } from "../simulations/threePhase";
import { rad } from "../math/complex";
import {
  csv,
  Export,
  fmt,
  LabShell,
  Metrics,
  ParameterControl,
  Playback,
  useTime,
} from "../components/LabShell";
import { Chart, colors, Diagram, type Point } from "./Chart";
export default function WaveLab({ compact = false }: { compact?: boolean }) {
  const [p, set] = useState<Wave>(normal),
    clock = useTime(40, 5, true);
  const model = useMemo(() => waveform(p), [p]);
  const data = useMemo(
    () =>
      Array.from({ length: 481 }, (_, j) => [
        j / 12,
        ...model.at(j / 12).map((x) => x.v),
      ]),
    [model],
  );
  const series = useMemo(
    () =>
      ["A", "B", "C"].map((name, i) => ({
        name,
        dash: ["", "9 3", "3 3"][i],
        points: data.map((r) => [r[0], r[i + 1]] as Point),
      })),
    [data],
  );
  const now = model.at(clock.time),
    top = Math.ceil(model.peak / 50) * 50;
  const controls = (
    <>
      <ParameterControl
        field={["แรงดันเฟส RMS", "V", 1, 500, 1]}
        value={p.volts}
        set={(volts) => set({ ...p, volts })}
      />
      <ParameterControl
        field={["มุมเริ่มต้น φ", "°", -180, 180, 1]}
        value={p.phase}
        set={(phase) => set({ ...p, phase })}
      />
      <div className="row flex-wrap">
        <label>
          ความถี่{" "}
          <select
            value={p.hz}
            onChange={(e) => set({ ...p, hz: +e.target.value })}
          >
            <option value={50}>50 Hz</option>
            <option value={60}>60 Hz</option>
          </select>
        </label>
        <label>
          ลำดับ{" "}
          <select
            value={p.sequence}
            onChange={(e) => set({ ...p, sequence: +e.target.value as 1 | -1 })}
          >
            <option value={1}>ABC</option>
            <option value={-1}>ACB</option>
          </select>
        </label>
      </div>
    </>
  );
  const chart = (
    <Chart
      series={series}
      xUnit="t (ms)"
      yUnit="v (V)"
      domain={[0, 40]}
      range={[-top, top]}
      cursor={clock.time}
      dots={now.map((x) => [clock.time, x.v])}
    />
  );
  const playback = (
    <>
      <Playback clock={clock} step={0.25} unit="ms" />
      <small>เวลาช้าลง · 1× แสดง 5 ms ต่อวินาทีจริง</small>
    </>
  );
  if (compact)
    return (
      <div ref={clock.ref} className="terminal">
        <div className="row">
          <span>{p.volts} V RMS · 120°</span>
          <button
            className="chip"
            onClick={() => set({ ...p, hz: p.hz === 50 ? 60 : 50 })}
          >
            {p.hz} Hz ⇄
          </button>
        </div>
        {chart}
        {playback}
      </div>
    );
  return (
    <LabShell
      reset={() => {
        set(normal);
        clock.reset();
      }}
      controls={
        <>
          {controls}
          <p>เปลี่ยนความถี่แล้วนับยอดคลื่นใน 40 ms จากนั้นสลับลำดับเฟสและสังเกต B กับ C</p>
        </>
      }
    >
      <div className="terminal" ref={clock.ref}>
        <div className="wavegrid">
          {chart}
          <Diagram
            label="เวกเตอร์หมุน ฉายแกนตั้งเป็นค่าแรงดันขณะนั้น"
            box="-110 -110 220 220"
          >
            <circle r="78" stroke="#50758b" fill="none" />
            <path stroke="#50758b" d="M-95 0H95M0-95V95" />
            {now.map(({ angle }, i) => {
              const a = angle * rad,
                x = Math.cos(a),
                y = -Math.sin(a);
              return (
                <g key={i} fill={colors[i]}>
                  <path
                    d={"M0 0L" + 78 * x + " " + 78 * y}
                    stroke={colors[i]}
                    strokeWidth={2.5}
                  />
                  <circle cx={78 * x} cy={78 * y} r={4} />
                  <text x={95 * x} y={95 * y + 5} textAnchor="middle">
                    {"ABC"[i]}
                  </text>
                </g>
              );
            })}
          </Diagram>
        </div>
        <div className="legend">
          {now.map(({ v }, i) => (
            <span key={i} style={{ color: colors[i] }}>
              {"ABC"[i]} {v.toFixed(2)} V
            </span>
          ))}
        </div>
        {playback}
      </div>
      <Metrics
        values={[
          ["V peak", model.peak, "V"],
          ["V line RMS", model.line, "V"],
          ["คาบ T", model.period, "ms"],
          ["มุมแยก", 120, "°"],
        ]}
      />
      <div className="row">
        <small>เวกเตอร์แสดงทิศแบบปรับขนาด · ฉายแกนตั้งแล้วคูณค่ายอด</small>
        <Export
          save={() => csv("wave", [["t_ms", "A_V", "B_V", "C_V"], ...data])}
        />
      </div>
    </LabShell>
  );
}
