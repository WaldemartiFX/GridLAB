import { useState } from "react";
import { Experiment, type Data } from "../components/Experiment";
import { stabilityConfigs } from "../content/chapter-16/labs";
import type { StabilityLab } from "../content/catalog";
import { mag, rad } from "../math/complex";
import { seq } from "../math/matrix";
import {
  rotor,
  inertia,
  parallelLine,
  synchronizing,
  zeroTransfer,
  transfer,
  factors,
  clearingStudy,
} from "../simulations/stability";
import {
  classicalNetwork,
  multiSwing,
  handSwing,
  convergence,
} from "../simulations/multimachine";
import { type Report } from "../simulations/transientStability";
import { Chart, Diagram, colors, type Point, type Series } from "./Chart";
import { Mat, Table, dec as d, phase, rect } from "./NetworkDiagrams";
import "./network.css";
import "./stability.css";
const [mint, amber, blue, pink] = colors;
const degrees = (x: number | null) => (x === null ? null : x / rad);
const ms = (x: number | null) => (x === null ? null : x * 1000);
const val = (x: number | null) => (x === null ? "—" : d(x));
const verdict = {
  stable: "วกกลับก่อนข้ามมุมไม่เสถียร",
  lost: "หลุดซิงโครไนซ์ในการแกว่งครั้งแรก",
  steady: "อยู่ที่สมดุล",
  short: "ยังสรุปไม่ได้ในช่วงจำลอง",
  outside: "อยู่นอกเกณฑ์การแกว่งออกครั้งแรก",
  marginal: "ใกล้ขอบเขตวิกฤต",
  "no-equilibrium": "ไม่มีสมดุลเสถียรหลังตัด",
};
function line<T>(
  name: string,
  rows: T[],
  point: (r: T) => Point,
  dash?: string,
): Series {
  return { name, points: rows.map(point), dash };
}
function Plot({
  series,
  x = "t (ms)",
  y = "δ (°)",
  cursor,
}: {
  series: Series[];
  x?: string;
  y?: string;
  cursor?: number;
}) {
  const p = series.flatMap((s) => s.points),
    xs = p.map((a) => a[0]),
    ys = p.map((a) => a[1]);
  const lo = Math.min(...ys),
    hi = Math.max(...ys),
    pad = (hi - lo) * 0.08 || 0.1;
  return (
    <Chart
      domain={[Math.min(...xs), Math.max(...xs)]}
      range={[lo - pad, hi + pad]}
      xUnit={x}
      yUnit={y}
      series={series}
      cursor={cursor}
    />
  );
}
const labels = ["ก่อนฟอลต์", "ระหว่างฟอลต์", "หลังตัด"];
function stepControls(
  i: number,
  n: number,
  set: (i: number) => void,
  label: string,
) {
  return (
    <div className="ad-step">
      <div className="row">
        {["เริ่มต้น", "ก่อนหน้า", "ถัดไป", "สุดท้าย"].map((name, k) => (
          <button
            type="button"
            className="chip"
            key={name}
            disabled={k < 2 ? i === 0 : i === n}
            onClick={() => set([0, i - 1, i + 1, n][k])}
          >
            {name}
          </button>
        ))}
      </div>
      <input
        aria-label={label}
        type="range"
        min={0}
        max={n}
        value={i}
        onChange={(e) => set(+e.target.value)}
      />
      <div role="status">
        {label} {i} / {n}
      </div>
    </div>
  );
}
function rotation(v: number[]): Data {
  const a = rotor(...v),
    b = a.result;
  return {
    figure: (
      <>
        <div className="ad-heading">
          กำลังเร่ง {d(a.pa)} pu{" "}
          <span>{a.pa > 0 ? "เร่ง" : a.pa < 0 ? "ชะลอ" : "สมดุล"}</span>
        </div>
        <Plot
          series={[
            line("มุมไฟฟ้า", a.trace, (s) => [1000 * s.t, s.angle]),
            line("มุมกล", a.trace, (s) => [1000 * s.t, s.mech], "5 4"),
          ]}
          y="Δδ (°)"
        />
        <Table
          title="ปริมาณที่ความเร็วซิงโครนัส"
          heads={["ปริมาณ", "ค่า", "หน่วย"]}
          rows={[
            ["nₛ", a.ns, "rpm"],
            ["ωₛₘ", d(a.wm), "rad/s"],
            ["J", d(a.J, 2), "kg·m²"],
            ["แรงบิดเร่ง", d(a.torque, 2), "N·m"],
          ]}
        />
      </>
    ),
    caption:
      "มุมวัดจากตำแหน่งเริ่มต้นในกรอบที่หมุนด้วยความเร็วซิงโครนัส กราฟซ้อนกันเมื่อเครื่องมีสองขั้ว",
    values: [
      ["พลังงานจลน์เริ่มต้น", a.ke, "MJ"],
      ["ความเร่งไฟฟ้า", a.acc / rad, "°/s²"],
      ["มุมไฟฟ้าที่เปลี่ยน", b.angle, "°"],
      ["มุมกลที่เปลี่ยน", b.mech, "°"],
      ["ความเร็วปลายช่วง", b.rpm, "rpm"],
      ["Δω", b.dw, "pu"],
    ],
    trace: {
      columns: ["t (s)", "Δδe (deg)", "Δδm (deg)", "n (rpm)", "Δω (pu)"],
      rows: () => a.trace.map((s) => [s.t, s.angle, s.mech, s.rpm, s.dw]),
    },
  };
}
function base(v: number[]): Data {
  const a = inertia(...v),
    total = a.energy[0] + a.energy[1],
    share = a.energy[0] / total;
  return {
    figure: (
      <>
        <div className="ad-heading">
          พลังงานสะสม <span>{d(total)} MJ</span>
        </div>
        <div className="st-strip">
          <i style={{ width: 100 * share + "%", background: mint }} />
          <i style={{ width: 100 * (1 - share) + "%", background: amber }} />
        </div>
        <div className="ad-heading">
          <span style={{ color: mint }}>G1 · {d(share * 100, 2)}%</span>
          <span style={{ color: amber }}>G2 · {d((1 - share) * 100, 2)}%</span>
        </div>
        <Table
          title="เมื่อเปลี่ยนเป็นฐานระบบเดียวกัน"
          heads={["เครื่อง", "W (MJ)", "H (s)", "Pa (pu)", "δ̈ (°/s²)"]}
          rows={a.h.map((h, i) => [
            "G" + (i + 1),
            d(a.energy[i]),
            d(h),
            d(a.p[i]),
            d(a.acceleration[i]),
          ])}
        />
        <div className="ad-inspect">
          มุมเฉลี่ยถ่วงน้ำหนักด้วยความเฉื่อยมีความเร่ง <b>{d(a.coi)} °/s²</b>
          <br />
          มุมระหว่างเครื่องมีความเร่ง <b>{d(a.dd)} °/s²</b>
        </div>
      </>
    ),
    caption: "ใช้ H รวมเมื่อเครื่องแกว่งพร้อมกัน · ใช้ H₁₂ กับสมการมุมสัมพัทธ์ δ₁ − δ₂",
    values: [
      ["H รวม", a.sum, "s"],
      ["H₁₂", a.reduced, "s"],
      ["Pa₁₂", a.relative, "pu"],
      ["ความเร่งสัมพัทธ์", a.dd, "°/s²"],
    ],
    trace: {
      columns: [
        "เครื่อง",
        "พลังงาน (MJ)",
        "H ฐานระบบ (s)",
        "Pa ฐานระบบ (pu)",
        "acc (deg/s²)",
      ],
      rows: () =>
        a.h.map((h, i) => [i + 1, a.energy[i], h, a.p[i], a.acceleration[i]]),
    },
  };
}
type Curves = {
  pre: number;
  fault: number;
  post: number;
  pm: number;
  d0: number;
  dc?: number;
  du?: number | null;
  margin?: number | null;
};
const curve = (k: number, a = 0, b = Math.PI): Point[] =>
  seq(121).map((i) => {
    const delta = a + ((b - a) * i) / 120;
    return [delta / rad, k * Math.sin(delta)];
  });
function PowerPlot({ a }: { a: Curves }) {
  const { d0, dc, du, pm, pre, fault, post } = a;
  const areas: { points: Point[]; color: string }[] = [];
  const shade = (K: number, x: number, y: number, color: string) =>
    areas.push({
      points: [[x / rad, pm], ...curve(K, x, y), [y / rad, pm]],
      color,
    });
  if (dc !== undefined && du != null && a.margin != null) {
    shade(fault, d0, dc, amber);
    shade(post, dc, du, blue);
  }
  const show = dc !== undefined && dc <= Math.PI;
  return (
    <>
      <Chart
        domain={[0, 180]}
        range={[0, 1.12 * Math.max(pre, post, pm)]}
        xUnit="δ (°)"
        yUnit="P (pu)"
        areas={areas}
        cursor={(show ? dc : d0) / rad}
        series={[
          { name: pre === post ? "ก่อนและหลัง" : labels[0], points: curve(pre) },
          { name: labels[1], points: curve(fault), dash: "5 4" },
          ...(pre === post
            ? []
            : [{ name: labels[2], points: curve(post), dash: "9 3 2 3" }]),
          {
            name: "Pm",
            points: [
              [0, pm],
              [180, pm],
            ],
            color: pink,
            dash: "3 4",
          },
        ]}
        dots={[
          [d0 / rad, pm],
          ...(show ? [[dc / rad, fault * Math.sin(dc)] as Point] : []),
        ]}
      />
      <small>
        {dc === undefined
          ? "เส้นขาวตรงกับมุมเริ่มต้น"
          : show
            ? "เส้นขาวตรงกับมุมตัดฟอลต์"
            : "มุมตัดเกิน 180° · เส้นขาวแสดงมุมเริ่มต้น"}
        {areas.length
          ? " · สีส้มเป็นพื้นที่เร่ง สีฟ้าเป็นพื้นที่หลังตัด คำนวณแบบมีเครื่องหมาย"
          : ""}
      </small>
    </>
  );
}
function Parallel({
  v,
  a,
}: {
  v: number[];
  a: ReturnType<typeof parallelLine>;
}) {
  const [stage, set] = useState(1);
  const x = 148 + (152 * v[4]) / 100,
    on = stage !== 2;
  return (
    <>
      <div className="ad-tabs">
        {labels.map((name, i) => (
          <button
            key={name}
            className="chip"
            aria-pressed={i === stage}
            onClick={() => set(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <Diagram
        label={
          "สายคู่ " + labels[stage] + " จุดฟอลต์ห่างจากต้นสาย " + v[4] + " เปอร์เซ็นต์"
        }
        box="0 0 380 145"
      >
        <g stroke={blue} strokeWidth="2" fill="none">
          <circle cx="24" cy="68" r="16" />
          <path d="M40 68H66M92 68H120V35H328V68H365M120 68V103H137M311 103H328V68" />
          <circle cx="74" cy="68" r="10" />
          <circle cx="84" cy="68" r="10" />
          <path d="M148 103H300" stroke={on ? blue : "#788fa2"} />
          <path
            d={
              on ? "M137 103h11M300 103h11" : "M137 103l11 -11M311 103l-11 -11"
            }
            stroke={on ? mint : amber}
            strokeWidth="3"
          />
          <path
            d="M120 22v94M328 22v94M365 48v40"
            strokeWidth="4"
            stroke={mint}
          />
          {stage === 1 && (
            <path
              d={"M" + x + " 81l-6 15h11l-7 19"}
              stroke={amber}
              strokeWidth="3"
            />
          )}
        </g>
        <g textAnchor="middle">
          <text x="24" y="72">
            G
          </text>
          <text x="79" y="43">
            T
          </text>
          <text x="360" y="36">
            ∞
          </text>
          <text x="222" y="23">
            j{v[3]}
          </text>
          <text x="222" y="133" fill={amber}>
            {stage === 1 ? "λ = " + v[4] + "%" : on ? "j" + v[3] : "OPEN"}
          </text>
          <text x="61" y="105" fill={mint}>
            E′ {d(a.e, 3)}
          </text>
        </g>
      </Diagram>
      <div className="ad-inspect">
        <b>{labels[stage]}</b> · X = {d([a.xpre, a.xfault, a.xpost][stage])} pu
        · Pe(δ₀) = {d([a.pre, a.fault, a.post][stage] * Math.sin(a.d0))} pu
      </div>
      <PowerPlot a={{ ...a, pm: v[0] }} />
      <Table
        title="เฟเซอร์ก่อนฟอลต์"
        heads={["ปริมาณ", "เชิงมุม (pu)", "เชิงฉาก (pu)"]}
        rows={[a.terminal, a.current, a.emf].map((z, i) => [
          ["Vt", "I", "E′"][i],
          phase(z),
          rect(z),
        ])}
      />
    </>
  );
}
function lineLab(v: number[]): Data {
  const a = parallelLine(v[0], v[1], v[2], v[3], v[4] / 100, v[5]);
  return {
    figure: <Parallel v={v} a={a} />,
    caption:
      "X คือรีแอกแตนซ์ถ่ายโอนระหว่าง E′ และบัสอนันต์ เปรียบเทียบกำลังทั้งสามช่วงที่มุมเริ่มต้นเดียวกัน",
    values: [
      ["|E′|", a.e, "pu"],
      ["δ₀", a.d0 / rad, "°"],
      ["K ก่อน", a.pre, "pu"],
      ["K ขณะฟอลต์", a.fault, "pu"],
      ["K หลัง", a.post, "pu"],
      ["กำลังเร่งเริ่มต้น", a.acc, "pu"],
    ],
    trace: {
      columns: ["มุม (deg)", "Pe ก่อน", "Pe ขณะฟอลต์", "Pe หลัง"],
      rows: () =>
        seq(181).map((i) => [
          i,
          ...[a.pre, a.fault, a.post].map((k) => k * Math.sin(i * rad)),
        ]),
    },
  };
}
function small(v: number[], o: number[]): Data {
  const a = synchronizing(v[0], v[1], v[2], v[3], v[4], !!o[0]);
  return {
    figure: (
      <>
        <div className="ad-inspect">
          <b>
            {a.sp > 0
              ? "ความชันบวก · มีแรงบิดคืนกลับ"
              : "ความชันลบ · รบกวนแล้วมุมเบี่ยงออก"}
          </b>
          <br />
          จุดสมดุล {d(a.d / rad)}° · Sp = {d(a.sp)} pu/rad
        </div>
        <Plot
          series={[
            line("สมการไซน์", a.trace, (r) => [r.offset, r.exact]),
            line("เส้นสัมผัส", a.trace, (r) => [r.offset, r.linear], "6 4"),
          ]}
          x="Δδ (°)"
          y="ΔPe (pu)"
          cursor={v[4]}
        />
        <Table
          title="ที่มุมรบกวนที่เลือก"
          heads={["Δδ (°)", "จริง (pu)", "เชิงเส้น (pu)", "ผลต่าง (pu)"]}
          rows={[
            [v[4], d(a.actual), d(a.predicted), d(a.actual - a.predicted)],
          ]}
        />
      </>
    ),
    caption:
      "อัตราเติบโตเป็นรากบวกของสมการเชิงเส้นที่จุดมุมสูง · — หมายถึงปริมาณที่ไม่ใช้กับจุดสมดุลนี้",
    values: [
      ["Sp", a.sp, "pu/rad"],
      ["ความถี่ธรรมชาติ", a.fn, "Hz"],
      ["คาบ", a.period, "s"],
      ["อัตราเติบโต", a.growth, "s⁻¹"],
      ["ΔPe จริง", a.actual, "pu"],
    ],
    trace: {
      columns: ["Δδ (deg)", "ΔPe จริง", "ΔPe เชิงเส้น"],
      rows: () => a.trace.map((t) => [t.offset, t.exact, t.linear]),
    },
  };
}
function AngleTime({ r }: { r: Report }) {
  return (
    <>
      <Plot
        series={[
          line("มุมโรเตอร์", r.samples, (s) => [1000 * s.t, s.d / rad]),
          ...(r.parameters.du === null
            ? []
            : [
                {
                  name: "δu",
                  points: [
                    [0, r.parameters.du / rad],
                    [1000 * r.samples.at(-1)!.t, r.parameters.du / rad],
                  ] as Point[],
                  dash: "5 4",
                },
              ]),
        ]}
        cursor={1000 * r.parameters.clear}
      />
      <small>เส้นขาวแสดงเวลาตัด · มุมหลังหลุดซิงโครไนซ์แสดงความต่อเนื่องของสมการ</small>
    </>
  );
}
function equal(v: number[], general: boolean): Data {
  const a = general ? transfer(...v) : zeroTransfer(...v);
  const r = "r" in a ? a.r : null;
  const outcome = r
    ? verdict[r.verdict]
    : a.margin === null
      ? "มุมตัดเลยจุดสมดุลไม่เสถียร"
      : Math.abs(a.margin) < 1e-7
        ? "ใกล้ขอบเขตวิกฤต"
        : a.margin > 0
          ? "มีพื้นที่ชะลอเพียงพอ"
          : "พื้นที่ชะลอไม่เพียงพอ";
  return {
    figure: (
      <>
        <div className="ad-inspect">
          <b>{outcome}</b>
          <br />
          δ₀ = {d(a.d0 / rad)}° · δc = {d(a.dc / rad)}° · δu ={" "}
          {val(degrees(a.du))}°
        </div>
        <PowerPlot a={a} />
        <Table
          title="สมดุลพื้นที่ · pu·rad"
          heads={["Aa", "Ad ที่มี", "Ad − Aa"]}
          rows={[[val(a.acc), val(a.dec), val(a.margin)]]}
        />
        {r?.reason && <div className="ad-inspect">{r.reason}</div>}
        {r && <AngleTime r={r} />}
      </>
    ),
    caption: "เวลาวิกฤตนับจากเริ่มฟอลต์ · — แสดงว่าค่าอยู่นอกขอบเขตของวิธีหรือยังคำนวณไม่ได้",
    values: [
      ["มุมตัด", a.dc / rad, "°"],
      ["CCA", degrees(a.cca), "°"],
      ["CCT", ms(a.cct), "ms"],
      ["ส่วนต่างพื้นที่", a.margin, "pu·rad"],
    ],
    trace: r
      ? reportTrace(r)
      : {
          columns: ["δ (deg)", "Pe ก่อนและหลัง", "Pe ขณะฟอลต์"],
          rows: () => seq(181).map((i) => [i, a.pre * Math.sin(i * rad), 0]),
        },
  };
}
function reportTrace(r: Report) {
  return {
    columns: ["t (s)", "ฟอลต์ (1=ใช่)", "δ (deg)", "Δω (pu)", "Pe (pu)"],
    rows: () =>
      r.samples.map((s) => [s.t, +(s.stage === "fault"), s.d / rad, s.w, s.pe]),
  };
}

function network(v: number[], o: number[]): Data {
  const a = classicalNetwork(4 + o[0], ...v),
    Y = [a.pre, a.fault, a.post][o[1]];
  const pe = a.electrical(Y, a.d0);
  const original = [a.full, a.grounded, a.opened][o[1]];
  const names =
    o[1] === 1
      ? ["1", "2", "3", String(9 - a.short)]
      : ["1", "2", "3", "4", "5"];
  return {
    figure: (
      <>
        <div className="ad-heading">
          Ybus · {labels[o[1]]} <span>100 MVA</span>
        </div>
        <Diagram
          label="เครื่องกำเนิด 1 ต่อบัส 4 และเครื่อง 2 ต่อบัส 5 มีบัสอนันต์ที่บัส 3"
          box="0 0 360 164"
        >
          <g stroke={blue} strokeWidth="2" fill="none">
            <circle cx="28" cy="36" r="18" />
            <circle cx="28" cy="128" r="18" />
            <path d="M46 36H311V128H46M115 117H301V128M115 19V53M115 111V145M311 20V145" />
            <path
              d="M115 53V111"
              stroke={o[1] === 2 ? "#8a9cac" : mint}
              strokeDasharray={o[1] === 2 ? "3 6" : undefined}
            />
            {o[1] === 1 && (
              <path
                d={
                  "M115 " +
                  (a.short === 4 ? 51 : 109) +
                  "h28v12m-10 0h20m-16 5h12m-9 5h6"
                }
                stroke={amber}
              />
            )}
          </g>
          <g textAnchor="middle">
            <text x="28" y="41">
              G1
            </text>
            <text x="28" y="133">
              G2
            </text>
            <text x="99" y="23">
              4
            </text>
            <text x="99" y="151">
              5
            </text>
            <text x="333" y="84">
              3 ∞
            </text>
            <text x="208" y="25">
              3–4
            </text>
            <text x="210" y="148">
              3–5 × 2
            </text>
            <text x="216" y="87" fill={amber}>
              {["4–5 ON", "V" + a.short + " = 0", "4–5 OPEN"][o[1]]}
            </text>
          </g>
        </Diagram>
        <Table
          title="กำลังไฟฟ้าที่มุมเริ่มต้น · pu"
          heads={["เครื่อง", "E′", "Pm", "Pe", "Pa"]}
          rows={a.emf.map((z, i) => [
            "G" + (i + 1),
            phase(z),
            a.pm[i],
            d(pe[i]),
            d(a.pm[i] - pe[i]),
          ])}
        />
        <Mat title="Y หลังลดรูป · pu" a={Y} />
        <details>
          <summary>ตรวจ Y ก่อนลดรูปและโหลดที่บัส 4 กับ 5</summary>
          <Mat
            title="โครงข่ายที่เลือก · pu"
            a={original}
            rows={names}
            cols={names}
          />
          <div className="ad-inspect">
            YL4 = {rect(a.loads[0])} · YL5 = {rect(a.loads[1])} pu
          </div>
        </details>
      </>
    ),
    caption:
      "ตรึงมุมเริ่มต้นเพื่อแยกผลการเปลี่ยนโครงข่าย ค่าจากตารางที่ปัดเศษทำให้ Pm กับ Pe ก่อนฟอลต์ต่างกันเล็กน้อย",
    values: [
      ["Pe₁", pe[0], "pu"],
      ["Pe₂", pe[1], "pu"],
      ["|Y₁₂|", mag(Y[0][1]), "pu"],
      ["|Y₁₃|", mag(Y[0][2]), "pu"],
      ["|Y₂₃|", mag(Y[1][2]), "pu"],
    ],
    trace: {
      columns: ["แถว", "คอลัมน์", "G (pu)", "B (pu)"],
      rows: () =>
        Y.flatMap((r, i) => r.map((z, j) => [i + 1, j + 1, z.re, z.im])),
    },
  };
}
function multi(v: number[], o: number[]): Data {
  const a = multiSwing(v[0], v[1], v[2], 4 + o[0]);
  return {
    figure: (
      <>
        <div className="ad-heading">
          มุมเทียบบัสอนันต์ <span>ตัดที่ {v[0]} ms</span>
        </div>
        {[0, 1].map((i) => (
          <div key={i}>
            <div className="ad-inspect">
              <b>
                G{i + 1} · {a.first[i]}
              </b>{" "}
              · δc = {d(a.atClear.angles[i], 3)}°
            </div>
            <Plot
              series={[
                line("δ" + (i + 1), a.trace, (s) => [s.t * 1000, s.angles[i]]),
              ]}
              cursor={v[0]}
            />
          </div>
        ))}
        <details>
          <summary>มุมสัมพัทธ์และความเร็ว</summary>
          <Plot
            series={[
              line("δ₁ − δ₂", a.trace, (s) => [
                s.t * 1000,
                s.angles[0] - s.angles[1],
              ]),
            ]}
            cursor={v[0]}
          />
          <Plot
            series={[0, 1].map((i) =>
              line(
                "G" + (i + 1),
                a.trace,
                (s) => [s.t * 1000, s.speed[i]],
                i ? "5 4" : undefined,
              ),
            )}
            y="Δω (pu)"
            cursor={v[0]}
          />
        </details>
      </>
    ),
    caption:
      "เส้นขาวคือเวลาตัด · สเกลแกนตั้งของแต่ละเครื่องต่างกัน · การข้ามมุมไม่เสถียรใช้ได้กับกรณีที่ทั้งสองเครื่องแยกทางไฟฟ้าหลังปลดสาย 4–5",
    values: [
      ["δ₁ เมื่อตัด", a.atClear.angles[0], "°"],
      ["δ₂ เมื่อตัด", a.atClear.angles[1], "°"],
      ["max |δ₁ − δ₂|", a.separation, "°"],
      ["δ₁ ที่ 1 s", a.trace.at(-1)!.angles[0], "°"],
    ],
    trace: {
      columns: [
        "เวลา (s)",
        "ฟอลต์ (1=ใช่)",
        "δ₁ (deg)",
        "δ₂ (deg)",
        "Δω₁",
        "Δω₂",
        "Pe₁",
        "Pe₂",
      ],
      rows: () =>
        a.trace.map((s) => [s.t, +s.during, ...s.angles, ...s.speed, ...s.pe]),
    },
  };
}
function Steps({
  a,
  clear,
}: {
  a: ReturnType<typeof handSwing>;
  clear: number;
}) {
  const [i, set] = useState(0);
  const row = a.trace[i],
    next = a.trace[i + 1];
  return (
    <>
      <div className="ad-heading">
        คำนวณทีละขั้น <span>k = {d(a.k)}</span>
      </div>
      <Plot
        series={[line("มุม", a.trace, (s) => [s.ms, s.angle])]}
        cursor={row.ms}
      />
      {stepControls(i, a.trace.length - 1, set, "ขั้นคำนวณ")}
      <div className="ad-inspect">
        <b>
          t = {row.ms} ms · δ = {d(row.angle)}°
        </b>
        <br />
        Pa ที่ใช้ = ({d(row.before)} + {d(row.after)}) / 2 = {d(row.used)} pu
        <br />
        {next ? (
          <>
            Δδ ถัดไป = {d(row.delta)} + ({d(row.change)}) = {d(next.delta)}°
            <br />δ ถัดไป = {d(row.angle)} + ({d(next.delta)}) ={" "}
            <b>{d(next.angle)}°</b>
          </>
        ) : (
          "สิ้นสุดช่วงจำลอง"
        )}
      </div>
      <div className="st-rows">
        <Table
          title={"ตัดที่ " + clear + " ms · เลือกเวลาเพื่อดูวิธีคำนวณ"}
          heads={["t (ms)", "Pa ที่ใช้", "kPa", "Δδ เข้า (°)", "δ (°)"]}
          rows={a.trace.map((s, j) => [
            <button
              type="button"
              aria-label={s.ms + " ms ดูขั้น " + j}
              aria-pressed={i === j}
              className={i === j ? "ad-hot" : ""}
              onClick={() => set(j)}
            >
              {s.ms}
            </button>,
            d(s.used),
            d(s.change),
            d(s.delta),
            d(s.angle),
          ])}
        />
      </div>
    </>
  );
}
function steps(v: number[], o: number[]): Data {
  const a = handSwing(v[0], [50, 25, 10][o[1]], o[0]);
  return {
    figure: <Steps key={[...v, ...o].join("/")} a={a} clear={v[0]} />,
    caption: "Δδ เข้า คือมุมที่เพิ่มจากแถวก่อนหน้า ส่วน kPa ในแถวปัจจุบันใช้หามุมของแถวถัดไป",
    values: [
      ["k", a.k, "°/pu"],
      ["มุมหลังขั้นแรก", a.trace[1].angle, "°"],
      ["มุมสูงสุดที่สุ่มได้", Math.max(...a.trace.map((t) => t.angle)), "°"],
      ["มุมที่ 1 s", a.trace.at(-1)!.angle, "°"],
    ],
    trace: {
      columns: [
        "เวลา (ms)",
        "Pa ซ้าย",
        "Pa ขวา",
        "Pa ที่ใช้",
        "kPa",
        "Δδ เข้า",
        "δ",
      ],
      rows: () =>
        a.trace.map((s) => [
          s.ms,
          s.before,
          s.after,
          s.used,
          s.change,
          s.delta,
          s.angle,
        ]),
    },
  };
}
function accuracy(v: number[], o: number[]): Data {
  const a = convergence(v[0], v[1], o[0]),
    names = ["Euler", "RK4", "RK4 ครึ่งขั้น"],
    runs = [a.euler, a.rk, a.half];
  return {
    figure: (
      <>
        <div className="ad-heading">
          การลู่เข้า <span>เครื่อง {o[0] + 1}</span>
        </div>
        <Plot
          series={runs.map((r, i) =>
            line(
              names[i],
              r,
              (s) => [s.ms, s.angle],
              [undefined, "7 4", "2 3"][i],
            ),
          )}
          cursor={v[0]}
        />
        <div className="ad-inspect">
          มุมอ้างอิงที่ 750 ms · <b>{d(a.ref, 7)}°</b>
          <br />
          ทุกเส้นเปลี่ยนสมการที่ {v[0]} ms
        </div>
        <Table
          title="เทียบกับ RK4 ขั้น 0.25 ms"
          heads={["วิธี", "จำนวนก้าว", "δ (°)", "|ผลต่าง| (°)"]}
          rows={a.rows.map((r, i) => [
            names[i],
            r.steps,
            d(r.value, 6),
            r.error.toExponential(3),
          ])}
        />
      </>
    ),
    caption:
      "เส้นขาวคือเวลาตัด · ผลต่างที่ปลายช่วงเป็นการตรวจที่เวลาเดียว CSV ใช้รหัสวิธี 1, 2, 3 ตามแถวในตาราง",
    values: [
      ["มุมอ้างอิง", a.ref, "°"],
      ["ผลต่าง Euler", a.rows[0].error, "°"],
      ["ผลต่าง RK4", a.rows[1].error, "°"],
      ["ผลต่าง RK4 ครึ่งขั้น", a.rows[2].error, "°"],
    ],
    trace: {
      columns: ["วิธี", "เวลา (ms)", "δ (deg)", "Δω (pu)", "Pa (pu)"],
      rows: () =>
        runs.flatMap((r, i) =>
          r.map((s) => [i + 1, s.ms, s.angle, s.dw, s.pa]),
        ),
    },
  };
}
function margin(v: number[]): Data {
  const a = factors(v[0], v[1], v[2], v[3] / 100, v[4], v[5]);
  return {
    figure: (
      <>
        <div className="ad-heading">
          ความเฉื่อยและเวลาวิกฤต <span>H = {v[0]} s</span>
        </div>
        {a.reason ? (
          <div className="ad-inspect">{a.reason}</div>
        ) : (
          <Plot
            series={[line("เวลาวิกฤต", a.trace, (s) => [s.h, s.t * 1000])]}
            x="H (s)"
            y="CCT (ms)"
            cursor={v[0]}
          />
        )}
        <Table
          title={"เพดานกำลังส่งเมื่อ X สุทธิต่อสายเท่ากับ " + d(a.x) + " pu"}
          heads={labels}
          rows={[[d(a.pre), d(a.fault), d(a.post)]]}
        />
        <PowerPlot a={{ ...a, pm: v[4] }} />
      </>
    ),
    caption: a.reason
      ? "ชุดนี้ไม่มีเวลาวิกฤต จึงไม่แสดงกราฟเทียบกับ H ลองเพิ่ม Pm จนขอบเขตปรากฏ"
      : "กราฟบนเปลี่ยนเฉพาะ H จึงใช้สัดส่วน √H ได้ เมื่อเปลี่ยนรีแอกแตนซ์ ระบบคำนวณเส้นกำลังและหาขอบเขตใหม่",
    values: [
      ["X สายสุทธิ", a.x, "pu"],
      ["δ₀", a.d0 / rad, "°"],
      ["CCA", degrees(a.cca), "°"],
      ["CCT", ms(a.cct), "ms"],
    ],
    trace: a.trace.length
      ? {
          columns: ["H ที่สำรวจ (s)", "CCT ที่สำรวจ (ms)"],
          rows: () => a.trace.map((s) => [s.h, 1000 * s.t]),
        }
      : undefined,
  };
}
function study(v: number[]): Data {
  const { r, reserve, duration, cycles } = clearingStudy(...v);
  const end = Math.max(duration, r.cct ?? 0, 0.05) * 1.1;
  return {
    figure: (
      <>
        <div className="ad-heading">
          ระยะเวลาตัดรวม <span>{d(1000 * duration)} ms</span>
        </div>
        <div className="st-strip">
          <i style={{ background: blue, width: v[0] / 10 / end + "%" }} />
          <i
            style={{
              background: amber,
              width: (100 * v[1]) / v[5] / end + "%",
            }}
          />
          {r.cct !== null && (
            <span style={{ left: (100 * r.cct) / end + "%" }} />
          )}
        </div>
        <div className="ad-heading">
          <span style={{ color: blue }}>รีเลย์ {v[0]} ms</span>
          <span style={{ color: amber }}>
            เบรกเกอร์ {d((1000 * v[1]) / v[5], 2)} ms
          </span>
        </div>
        <div className="ad-inspect">
          <b>{verdict[r.verdict]}</b>
          <br />
          {r.reason ||
            "ขีดขาวบนแถบคือเวลาวิกฤต " +
              val(ms(r.cct)) +
              " ms · ส่วนเผื่อ " +
              val(ms(reserve)) +
              " ms"}
        </div>
        <AngleTime r={r} />
        <Plot
          series={[line("ความเร็วเบี่ยงเบน", r.samples, (s) => [1000 * s.t, s.w])]}
          y="Δω (pu)"
          cursor={1000 * duration}
        />
      </>
    ),
    caption:
      "เวลาที่เหลือหลังรีเลย์เป็นขอบเขตเชิงทฤษฎี ค่าเป็นลบหมายถึงรีเลย์ใช้เวลาเกินขอบเขตแล้ว ผลนี้ใช้ในการศึกษาแบบจำลองเท่านั้น",
    values: [
      ["เวลาตัดรวม", 1000 * duration, "ms"],
      ["CCT", ms(r.cct), "ms"],
      ["ส่วนเผื่อเวลา", ms(reserve), "ms"],
      ["เวลาคงเหลือหลังรีเลย์", cycles, "รอบ"],
      ["δc", r.dc / rad, "°"],
      ["CCA", degrees(r.cca), "°"],
    ],
    trace: reportTrace(r),
  };
}
const solve = {
  strotor: rotation,
  stbase: base,
  stline: lineLab,
  stsync: small,
  stzero: (v: number[]) => equal(v, false),
  stfault: (v: number[]) => equal(v, true),
  stnetwork: network,
  stmulti: multi,
  ststep: steps,
  strk: accuracy,
  stmargin: margin,
  ststudy: study,
};
export default function Stability({ id }: { id: StabilityLab }) {
  return (
    <div className="st-lab">
      <Experiment id={id} conf={stabilityConfigs[id]} solve={solve[id]} />
    </div>
  );
}
