import { useState } from "react";
import { arg, c, mag, polar, type Complex } from "../math/complex";
import {
  instantaneous,
  bases,
  branch,
  compensation,
  load,
  nodes,
  rebase,
} from "../simulations/circuits";
import {
  LabShell,
  Metrics,
  ParameterControl,
  Export,
  csv,
  fmt,
  type Field,
} from "../components/LabShell";
import { Chart, colors, Diagram, type Point } from "./Chart";
import { EquationBlock } from "../components/EquationBlock";
type Id = "base" | "power" | "node" | "phasor";
const configs: Record<
  Id,
  { fields: Field[]; initial: number[]; alternate: number[]; hint: string }
> = {
  power: {
    fields: [
      ["แรงดัน RMS", "V", 1, 20000, 1],
      ["กระแส RMS", "A", 0, 2000, 0.1],
      ["มุม θ", "°", -180, 180, 1],
      ["เป้าหมาย PF", "", 0.01, 1, 0.01],
    ],
    initial: [400, 10, 30, 1],
    alternate: [400, 10, -30, 1],
    hint: "ลองเปลี่ยน θ จาก +30° เป็น −30° สังเกตว่าแกน Q กลับทิศ แต่ P เท่าเดิม",
  },
  base: {
    fields: [
      ["V ฐานเดิม", "kV", 0.1, 800, 0.1],
      ["S ฐานเดิม", "MVA", 0.1, 2000, 0.1],
      ["R หรือ X เดิม", "pu", -5, 5, 0.01],
      ["V ฐานใหม่", "kV", 0.1, 800, 0.1],
      ["S ฐานใหม่", "MVA", 0.1, 2000, 0.1],
    ],
    initial: [11, 50, 0.12, 22, 100],
    alternate: [18, 500, 0.25, 20, 100],
    hint: "ลองเพิ่มกำลังฐานใหม่เป็นสองเท่า โดยคงแรงดันฐานและอิมพีแดนซ์จริง",
  },
  node: {
    fields: [
      ["a · บัส 1 ลงดิน", "S", 0, 10, 0.1],
      ["b · บัส 2 ลงดิน", "S", 0, 10, 0.1],
      ["g · ระหว่างบัส", "S", 0, 10, 0.1],
      ["I₁", "A", -20, 20, 1],
      ["I₂", "A", -20, 20, 1],
    ],
    initial: [1, 1, 1, 3, 0],
    alternate: [1, 1, 0, 3, 0],
    hint: "ตั้ง g เป็นศูนย์เพื่อตัดสาขาเชื่อม แล้วดูว่าแรงดันบัส 2 เปลี่ยนอย่างไร",
  },
  phasor: {
    fields: [
      ["Va", "V", 0, 500, 1],
      ["∠Va", "°", -180, 180, 1],
      ["Vb", "V", 0, 500, 1],
      ["∠Vb", "°", -180, 180, 1],
      ["R", "Ω", 0, 100, 0.1],
      ["X", "Ω", -100, 100, 0.1],
    ],
    initial: [120, 30, 0, 0, 4, 3],
    alternate: [120, 0, 100, 0, 4, 3],
    hint: "ตั้งแรงดันสองขั้วให้มีขนาดเท่ากันแต่ต่างมุม ลองทำนาย Vab ก่อนอ่านผล",
  },
};
export function Rotor({ degrees }: { degrees: number }) {
  return (
    <Diagram label="ภาพแนวคิดมุมโรเตอร์ไฟฟ้ากับแกนอ้างอิงซิงโครนัส" box="0 0 200 172">
      <circle
        cx={100}
        cy={75}
        r="58"
        stroke="#5b7c95"
        fill="#132f48"
        strokeWidth={6}
      />
      <path d="M100 75H186" stroke="#fff" strokeDasharray="4 3" />
      <g transform={"rotate(" + -degrees + " 100 75)"}>
        <rect x="58" y="58" width="84" height="34" rx="16" fill="#477099" />
        <rect x="100" y="58" width="42" height="34" rx="14" fill={colors[0]} />
        <path
          d="M100 75H170l-7 -5v10l7 -5"
          stroke={colors[1]}
          strokeWidth="3"
        />
      </g>
      <circle cx="100" cy="75" r="6" fill="#fff" />
      <text x="100" y="161" textAnchor="middle">
        δ = {fmt(degrees, 2)}°
      </text>
    </Diagram>
  );
}
export function vectors(a: Complex, b: Complex, labels: string) {
  const scale = 73 / Math.max(mag(a), mag(b), 1e-10);
  return (
    <Diagram label={"เฟเซอร์ " + labels} box="-110 -97 220 197">
      <circle r="73" stroke="#325774" fill="none" />
      <path d="M-92 0H92M0 -85V85" stroke="#7092ab" />
      <line
        x1={a.re * scale}
        y1={-a.im * scale}
        x2={b.re * scale}
        y2={-b.im * scale}
        stroke="white"
        strokeDasharray="3 4"
      />
      {[a, b].map((v, i) => (
        <g key={i} stroke={colors[i]} fill={colors[i]}>
          <line
            x2={v.re * scale}
            y2={-v.im * scale}
            strokeWidth="2.5"
            strokeDasharray={i ? "6 3" : undefined}
          />
          <circle cx={v.re * scale} cy={-v.im * scale} r="3" />
        </g>
      ))}
      <text textAnchor="middle" y="96">
        {labels}
      </text>
    </Diagram>
  );
}
const rect = (z: Complex) =>
  fmt(z.re) + (z.im < 0 ? " − j" : " + j") + fmt(Math.abs(z.im));
const ratioBars = (a: number, b: number, label: string) => (
  <Diagram label={label} box="0 0 340 128">
    {[a, b].map((n, i) => (
      <g key={i}>
        <rect
          x={64}
          y={20 + 54 * i}
          width={(200 * n) / Math.max(a, b)}
          height={14}
          rx={6}
          fill={colors[i]}
        />
        <text x={10} y={33 + 54 * i}>
          {i ? "2" : "1"}
        </text>
        <text x={64} y={52 + 54 * i}>
          {fmt(n)} {label}
        </text>
      </g>
    ))}
  </Diagram>
);
function solve(id: Id, [a, b, d, e, f, g]: number[], three: boolean) {
  let figure: React.ReactNode,
    values: [string, number | string | null, string?][],
    raw: Record<string, number | null>;
  if (id === "power") {
    const { p, q, s, pf } = load(a, b, d, three),
      u = s ? 118 / s : 0,
      x = 170 + p * u,
      y = 145 - q * u;
    const corr = p > 1e-8 && q >= 0 ? compensation(p, q, e) : null;
    const samples = Array.from({ length: 241 }, (_, k) =>
      instantaneous(a, b, d, three, (k * Math.PI) / 120),
    );
    const lines = [...(three ? ["A", "B", "C"] : []), "p รวม"].map(
      (name, i) => ({
        name,
        dash: ["", "8 3", "3 4", ""][i],
        points: samples.map(
          (value, k) => [1.5 * k, value.phase[i] ?? value.total] as Point,
        ),
      }),
    );
    const direction = !s
      ? "ไม่มีกระแส"
      : Math.abs(p) < 1e-8
        ? "รีแอกทีฟล้วน"
        : p < 0
          ? "จ่าย P ออก"
          : Math.abs(q) < 1e-8
            ? "Unity"
            : q > 0
              ? "Lagging · ล้าหลัง"
              : "Leading · นำ";
    figure = (
      <>
        <Diagram label="สามเหลี่ยมกำลัง แกนนอน P แกนตั้ง Q" box="0 0 340 285">
          <path d="M15 145H325M170 15V275" stroke="#4b6b86" />
          <text x={310} y={137}>
            P
          </text>
          <text x={180} y={20}>
            Q
          </text>
          <polygon points={`170,145 ${x},145 ${x},${y}`} fill="#62f4d422" />
          <path d={`M170 145H${x}`} stroke={colors[0]} strokeWidth="3" />
          <path
            d={`M${x} 145V${y}`}
            stroke={colors[1]}
            strokeWidth="3"
            strokeDasharray="5 2"
          />
          <path d={`M170 145L${x} ${y}`} stroke={colors[2]} strokeWidth="3" />
          <circle cx={x} cy={y} r="4" fill="white" />
        </Diagram>
        <div className="legend">
          S = {rect(c(p, q))} VA · {direction}
        </div>
        <Chart
          series={lines}
          domain={[0, 360]}
          range={[-(s || 1) * (three ? 1.1 : 2), (s || 1) * (three ? 1.1 : 2)]}
          xUnit="ωt (°)"
          yUnit="p (W)"
        />
        <small>
          {three
            ? "กำลังทันทีแต่ละเฟสของวงจร Y สมมูลรวมกันได้ P คงที่"
            : "กำลังทันทีสั่นสองรอบต่อหนึ่งคาบแรงดัน"}
        </small>
      </>
    );
    values = [
      ["P", p, "W"],
      ["Q", q, "var"],
      ["|S|", s, "VA"],
      ["|PF|", pf],
      [
        "Qc เพื่อชดเชย",
        corr === null
          ? "เฉพาะโหลด P > 0, Q ≥ 0"
          : corr < -1e-9
            ? "PF ถึงเป้าแล้ว"
            : fmt(Math.max(corr, 0)) + " kvar",
      ],
    ];
    raw = { P_W: p, Q_var: q, S_VA: s, PF: pf };
  } else if (id === "base") {
    const old = bases(a, b),
      next = bases(e, f),
      z = rebase(d, a, b, e, f);
    figure = (
      <>
        {ratioBars(old.ohm, next.ohm, "Ω")}
        <div className="legend">1 ฐานเดิม · 2 ฐานใหม่</div>
      </>
    );
    values = [
      ["Z ฐานเดิม", old.ohm, "Ω"],
      ["I ฐานเดิม", old.amps, "A"],
      ["ค่าจริง", z.actual, "Ω"],
      ["Z ฐานใหม่", next.ohm, "Ω"],
      ["I ฐานใหม่", next.amps, "A"],
      ["ค่าใหม่", fmt(z.next, 6), "pu"],
    ];
    raw = {
      Zold_ohm: old.ohm,
      Iold_A: old.amps,
      actual_ohm: z.actual,
      Znew_ohm: next.ohm,
      Inew_A: next.amps,
      new_pu: z.next,
    };
  } else if (id === "node") {
    const { v1, v2, flow, det } = nodes(a, b, d, e, f);
    figure = (
      <>
        <Diagram
          label="สาขา a และ b ลงกราวด์ g เชื่อมบัส 1 และ 2"
          box="0 0 340 145"
        >
          <g stroke={colors[0]} fill="none" strokeWidth={2}>
            <path d="M60 18V55M280 18V55" />
            {d > 0 && <path d="M60 42H280" />}
            {a > 0 && <path d="M60 55V120" />}
            {b > 0 && <path d="M280 55V120" />}
            <path d="M45 120H75M52 126H68M265 120H295M272 126H288" />
          </g>
          <text x={35} y={17}>
            1
          </text>
          <text x={292} y={17}>
            2
          </text>
          <text x={170} y={32} textAnchor="middle">
            g = {d}
          </text>
          <text x={70} y={90}>
            a = {a}
          </text>
          <text x={205} y={90}>
            b = {b}
          </text>
        </Diagram>
        <EquationBlock
          tex={
            "Y_{bus}=\\begin{bmatrix}" +
            fmt(a + d) +
            "&" +
            fmt(-d) +
            "\\\\" +
            fmt(-d) +
            "&" +
            fmt(b + d) +
            "\\end{bmatrix}"
          }
        />
      </>
    );
    values = [
      ["V₁", v1, "V"],
      ["V₂", v2, "V"],
      ["I₁₂", flow, "A"],
      ["det Y", det, "S²"],
    ];
    raw = { V1_V: v1, V2_V: v2, I12_A: flow, det_S2: det };
  } else {
    const va = polar(a, b),
      vb = polar(d, e),
      { drop, current, absorbed } = branch(va, vb, c(f, g));
    figure = (
      <>
        <Diagram box="0 0 340 90" label="แบบจำลองสาขา a ไป b มี R และ jX อนุกรม">
          <g stroke={colors[0]} strokeWidth={2.5} fill="none">
            <path d="M30 20V70M310 20V70M30 45H90M150 45H185M249 45H310" />
            <path
              d={
                f === 0
                  ? "M90 45H150"
                  : "M90 45L96 33L108 57L120 33L132 57L144 33L150 45"
              }
            />
            <path
              d={
                g < 0
                  ? "M185 45H211M211 26V64M223 26V64M223 45H249"
                  : g > 0
                    ? "M185 45q8-24 16 0q8-24 16 0q8-24 16 0q8-24 16 0"
                    : "M185 45H249"
              }
            />
            <path d="M40 25H80l-7-4v8l7-4" />
          </g>
          <text x="14" y="26">
            a
          </text>
          <text x="318" y="26">
            b
          </text>
          <text x="47" y="18">
            Iab
          </text>
          <text x="120" y="80" textAnchor="middle">
            {f} Ω
          </text>
          <text x="217" y="80" textAnchor="middle">
            j({g}) Ω
          </text>
        </Diagram>
        {vectors(va, vb, "Va ━ / Vb ┄")}
        <div className="legend">
          Va = {rect(va)} V · Vb = {rect(vb)} V
        </div>
      </>
    );
    values = [
      ["Vab", rect(drop), "V"],
      ["|Vab|", mag(drop), "V"],
      ["∠Vab", arg(drop), "°"],
      ["Iab", rect(current), "A"],
      ["|Iab|", mag(current), "A"],
      ["∠Iab", arg(current), "°"],
      ["S สาขา", rect(absorbed), "VA"],
    ];
    raw = {
      Vab_re: drop.re,
      Vab_im: drop.im,
      Iab_re: current.re,
      Iab_im: current.im,
    };
  }
  return { figure, values, raw };
}
export default function Calculator({
  id,
  lesson,
}: {
  id: Id;
  lesson?: number;
}) {
  const conf = configs[id],
    initial =
      lesson === 1
        ? conf.alternate
        : lesson === 8
          ? [100, 0, 0, 0, 3, 4]
          : lesson === 2
            ? [200, 5, 60, 1]
            : lesson === 3
              ? [100, 10, 36.87, 1]
              : conf.initial;
  const [values, update] = useState(initial),
    [three, set] = useState(lesson !== 2 && lesson !== 3);
  let result;
  try {
    const { figure, values: out, raw } = solve(id, values, three);
    result = (
      <>
        <div className="terminal">{figure}</div>
        <Metrics values={out} />
        <Export
          save={() =>
            csv(id, [
              [
                ...conf.fields.map((x) => x[0] + " (" + x[1] + ")"),
                ...(id === "power" ? ["phases"] : []),
                ...Object.keys(raw),
              ],
              [
                ...values,
                ...(id === "power" ? [three ? 3 : 1] : []),
                ...Object.values(raw).map((v) => v ?? "undefined"),
              ],
            ])
          }
        />
      </>
    );
  } catch (e) {
    result = (
      <div className="callout" role="alert">
        {String(e)}
      </div>
    );
  }
  return (
    <LabShell
      reset={() => {
        update(initial);
        set(lesson !== 2 && lesson !== 3);
      }}
      controls={
        <>
          {id === "power" && (
            <label className="row mb-4">
              ระบบ
              <select
                value={three ? 3 : 1}
                onChange={(e) => set(+e.target.value === 3)}
              >
                <option value={3}>3 เฟสสมดุล</option>
                <option value={1}>1 เฟส</option>
              </select>
            </label>
          )}
          {conf.fields.map((field, i) => (
            <ParameterControl
              key={field[0]}
              field={
                id === "power" && three && i < 2
                  ? [
                      i ? "กระแสสาย RMS" : "แรงดันสาย RMS",
                      field[1],
                      field[2],
                      field[3],
                      field[4],
                    ]
                  : field
              }
              value={values[i]}
              set={(v) => update(values.map((x, k) => (k === i ? v : x)))}
            />
          ))}
          <button
            className="chip"
            onClick={() => update(lesson === 1 ? conf.initial : conf.alternate)}
          >
            ลองชุดที่ 2
          </button>
          <p>{conf.hint}</p>
        </>
      }
    >
      {result}
    </LabShell>
  );
}
