import { useState } from "react";
import { Experiment, type Data } from "../components/Experiment";
import type { EstimationLab } from "../content/catalog";
import { estimationConfigs } from "../content/chapter-15/labs";
import { c, rad } from "../math/complex";
import {
  circuit,
  chiTail,
  noise,
  uncertainty,
  badMeter,
  dcEstimate,
  dcBranches,
  peak,
  project,
  type Diagnostic,
} from "../simulations/estimation";
import {
  two,
  twoEstimate,
  polarity,
  jacobianCase,
  scada,
  three,
} from "../simulations/estimateAC";
import { Diagram, Chart, colors, type Point } from "./Chart";
import { Table, Mat, dec as d } from "./NetworkDiagrams";
import "./network.css";
import "./estimation.css";

const [mint, amber, blue] = colors;
const asMatrix = (a: number[][]) => a.map((row) => row.map((v) => c(v)));
const nums = (a: number[]) => a.map((v) => d(v));
const reading = (v: number | null) => (v === null ? "—" : d(v));
const zi = (i: number) => "z" + (i + 1);
const status = (a: Diagnostic) =>
  a.reject === null
    ? "ไม่มีข้อมูลส่วนเกิน"
    : a.reject
      ? "เกินเกณฑ์ · ตรวจสอบข้อมูล"
      : "ต่ำกว่าเกณฑ์";
const prob = (p: number | null) =>
  p === null
    ? "—"
    : p === 0
      ? "< 10⁻³⁰⁰"
      : p < 0.0001
        ? p.toExponential(2)
        : d(p, 6);
const suspects = (a: Diagnostic, names: string[]) =>
  a.largest.map((i) => names[i]).join(" / ") || "—";
function Test({ a }: { a: Diagnostic }) {
  return (
    <div className="ad-inspect">
      <b>{status(a)}</b> · J = {d(a.J)} · ν = {a.df} · เกณฑ์ ={" "}
      {reading(a.threshold)} · p = {prob(a.p)}
    </div>
  );
}
function Residuals({ a, names }: { a: Diagnostic; names: string[] }) {
  const span = Math.max(a.max, 1);
  return (
    <div className="se-bars">
      <div className="ad-heading">
        ส่วนเหลือมาตรฐาน rᴺ <span>±{d(span, 2)}</span>
      </div>
      {a.normalized.map((v, i) => {
        const width = (50 * Math.abs(v ?? 0)) / span,
          hot = a.largest.includes(i);
        return (
          <div key={i} className="se-bar">
            <span>{names[i]}</span>
            <div aria-hidden="true">
              <i
                style={{
                  background: hot ? amber : mint,
                  left: (v && v < 0 ? 50 - width : 50) + "%",
                  width: width + "%",
                }}
              />
            </div>
            <span style={{ color: hot ? amber : mint }}>
              {v === null ? "—" : d(v, 3)}
            </span>
          </div>
        );
      })}
      <small>ซ้ายเป็นลบ · ขวาเป็นบวก · สีส้มแสดง |rᴺ| สูงสุด</small>
    </div>
  );
}
function Readings({
  a,
  names,
  title,
}: {
  a: Diagnostic;
  names: string[];
  title: string;
}) {
  return (
    <Table
      title={title}
      heads={["ช่อง", "z", "ค่าทำนาย", "r", "σ", "σ ของ r", "rᴺ"]}
      rows={names.map((t, i) => [
        t,
        ...nums([a.z[i], a.predicted[i], a.r[i], a.sigma[i], a.sd[i]]),
        reading(a.normalized[i]),
      ])}
    />
  );
}
function Circuit({ x, h }: { x: number[]; h: number[] }) {
  return (
    <Diagram
      label="วงจรประมาณแรงดันสองแหล่งผ่านตัวต้านทานห้าตัว ตัวละหนึ่งโอห์ม"
      box="0 0 380 188"
    >
      <g fill="none" stroke={blue} strokeWidth="2">
        <path d="M30 93V56H350V93M30 119V153H350V119M135 56V153M245 56V153M190 153v10m-13 0h26m-21 5h16m-11 5h6" />
        {[
          [85, 56, 0],
          [190, 56, 0],
          [295, 56, 0],
          [135, 109, 90],
          [245, 109, 90],
        ].map(([a, b, r], i) => (
          <g
            key={i}
            transform={"translate(" + a + " " + b + ") rotate(" + r + ")"}
          >
            <rect
              x="-19"
              y="-6"
              width="38"
              height="12"
              fill="#102c43"
              stroke={mint}
            />
          </g>
        ))}
        {[30, 350].map((x) => (
          <g key={x}>
            <circle cx={x} cy="106" r="14" />
            <path d={"M" + (x - 5) + " 101h10m-5 -5v10m-5 5h10"} />
          </g>
        ))}
      </g>
      <g textAnchor="middle" fill={mint}>
        {[135, 245].map((x) => (
          <circle key={x} cx={x} cy="56" r="4" />
        ))}
        <text x="79" y="22">
          I₁ → {d(h[0], 3)} A
        </text>
        <text x="301" y="22">
          {d(h[1], 3)} A ← I₂
        </text>
        <text x="190" y="43" fill={blue}>
          1 Ω
        </text>
        <text x="79" y="94">
          V₁
        </text>
        <text x="301" y="94">
          V₂
        </text>
        <text x="83" y="126">
          {d(x[0], 4)} V
        </text>
        <text x="297" y="126">
          {d(x[1], 4)} V
        </text>
        <text x="190" y="93" fill={amber}>
          u {d(h[2], 4)} V
        </text>
        <text x="190" y="121" fill={amber}>
          v {d(h[3], 4)} V
        </text>
      </g>
    </Diagram>
  );
}
function fitLab(v: number[]): Data {
  const a = circuit(v.slice(0, 4), v[4], v[5]),
    names = ["I₁ (A)", "I₂ (A)", "u (V)", "v (V)"];
  const gradient = project(a.HTW, a.r);
  return {
    figure: (
      <>
        <div className="ad-heading">
          วงจร DC · ค่าประมาณ <span>WLS</span>
        </div>
        <Circuit x={a.x} h={a.predicted} />
        <Table
          title="ค่าที่วัดได้และส่วนเหลือ"
          heads={["ช่อง", "z", "Hx̂", "r", "wᵢrᵢ²"]}
          rows={names.map((name, i) => [
            name,
            ...nums([
              a.z[i],
              a.predicted[i],
              a.r[i],
              (a.r[i] / a.sigma[i]) ** 2,
            ]),
          ])}
        />
        <details>
          <summary>ตรวจสมการปกติและเมทริกซ์เกน</summary>
          <Mat
            title="H · การวัด"
            rows={names}
            cols={["V₁", "V₂"]}
            a={asMatrix(a.H)}
          />
          <Table
            title="G x̂ = HᵀWz"
            heads={["แถว", "Gᵢ₁", "Gᵢ₂", "HᵀWz", "HᵀWr"]}
            rows={a.G.map((r, i) => [
              i + 1,
              ...nums([...r, project(a.HTW, a.z)[i]]),
              gradient[i].toExponential(2),
            ])}
          />
        </details>
      </>
    ),
    caption: "ตัวต้านทานทุกตัวมีค่า 1 Ω · ส่วนเหลือ r เท่ากับค่าที่วัดได้ลบค่าทำนาย",
    values: [
      ["V̂₁", a.x[0], "V"],
      ["V̂₂", a.x[1], "V"],
      ["J", a.J],
      ["max |HᵀWr|", peak(gradient)],
    ],
    trace: {
      columns: ["ช่อง", "ค่าทำนาย", "r", "σ", "w r²"],
      rows: () =>
        a.r.map((r, i) => [
          i + 1,
          a.predicted[i],
          r,
          a.sigma[i],
          (r / a.sigma[i]) ** 2,
        ]),
    },
  };
}
function noiseLab(v: number[]): Data {
  const a = noise(...v),
    mu = v[0],
    n = v[3];
  const bars: Point[] = a.bins.flatMap(
    (b) =>
      [
        [b.x - a.dx / 2, b.count / n / a.dx],
        [b.x + a.dx / 2, b.count / n / a.dx],
      ] as Point[],
  );
  const high =
    Math.max(...a.curve.map((p) => p.pdf), ...bars.map((p) => p[1])) * 1.1;
  const lo = mu - a.width,
    hi = mu + a.width;
  return {
    figure: (
      <>
        <div className="ad-heading">
          การกระจายของแรงดัน <span>N = {n}</span>
        </div>
        <Chart
          domain={[lo, hi]}
          range={[0, high]}
          xUnit="z (pu)"
          yUnit="density (1/pu)"
          cursor={mu}
          series={[
            { name: "ฮิสโทแกรม", points: bars },
            {
              name: "ความหนาแน่นปกติ",
              dash: "6 3",
              points: a.curve.map((p) => [p.x, p.pdf]),
            },
          ]}
          areas={[
            { color: mint, points: [[lo, 0], ...bars, [hi, 0]] },
            {
              color: blue,
              points: [
                [a.lo, 0],
                [a.lo, high],
                [a.hi, high],
                [a.hi, 0],
              ],
            },
          ]}
        />
        <Table
          title={"ช่วงรอบค่าจริง " + d(a.lo) + " ถึง " + d(a.hi) + " pu"}
          heads={["ข้อมูล", "เฉลี่ย (pu)", "σ หรือ s (pu)", "ในช่วง (%)"]}
          rows={[
            ["ทฤษฎี", ...nums([mu + v[2], v[1], 100 * a.probability])],
            ["สุ่ม", ...nums([a.mean, a.sd, 100 * a.observed])],
          ]}
        />
      </>
    ),
    caption: "เส้นขาวแสดงค่าจริง · พื้นสีฟ้าแสดงช่วง μ ± kσ · พื้นที่รวมของฮิสโทแกรมเท่ากับ 1",
    values: [
      ["ค่าเฉลี่ย", a.mean, "pu"],
      ["ส่วนเบี่ยงเบน s", a.sd, "pu"],
      ["ตัวอย่างในช่วง", 100 * a.observed, "%"],
      ["ตามทฤษฎี", 100 * a.probability, "%"],
    ],
    trace: {
      columns: ["ครั้ง", "z (pu)", "z−μ (pu)", "ในช่วง (1=ใช่)"],
      rows: () =>
        a.data.map((z, i) => [i + 1, z, z - mu, +(z >= a.lo && z <= a.hi)]),
    },
  };
}
function uncertaintyLab(v: number[]): Data {
  const a = uncertainty(...v);
  const points = a.samples.map((s) => [s.x[0] - 16, s.x[1] - 8] as Point);
  const max =
    Math.max(
      ...points.flat().map(Math.abs),
      ...a.states.map((s) => s.theory * 3.2),
    ) * 1.05;
  const u = 115 / max;
  return {
    figure: (
      <>
        <div className="ad-heading">
          ความคลาดเคลื่อนร่วม · V <span>N = {points.length}</span>
        </div>
        <Diagram
          label="แผนภาพกระจายความคลาดเคลื่อนของแรงดันทั้งสองค่า"
          box="0 0 340 283"
        >
          <g transform="translate(172 139)">
            <rect
              x="-115"
              y="-115"
              width="230"
              height="230"
              stroke="#395572"
              fill="none"
            />
            <path d="M-115 0H115M0 -115V115" stroke="#7697ad" />
            <rect
              x={-2 * a.states[0].theory * u}
              y={-2 * a.states[1].theory * u}
              width={4 * a.states[0].theory * u}
              height={4 * a.states[1].theory * u}
              stroke={amber}
              fill="none"
              strokeDasharray="5 4"
            />
            <path
              d={points
                .map(
                  ([x, y]) =>
                    "M" +
                    (x * u).toFixed(2) +
                    " " +
                    (-y * u).toFixed(2) +
                    "h.1",
                )
                .join("")}
              stroke={mint}
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity=".74"
            />
            <g textAnchor="middle">
              <text y="-124">V̂₂ − 8</text>
              <text y="135">V̂₁ − 16</text>
              {[-1, 1].map((i) => (
                <g key={i}>
                  <text x={115 * i} y="135">
                    {d(max * i, 3)}
                  </text>
                  <text x="-142" y={4 - 115 * i}>
                    {d(max * i, 3)}
                  </text>
                </g>
              ))}
            </g>
          </g>
        </Diagram>
        <Table
          title="การประมาณซ้ำ · V"
          heads={["สถานะ", "จริง", "เฉลี่ย", "s", "√(G⁻¹)ᵢᵢ"]}
          rows={a.states.map((s, i) => [
            "V" + (i + 1),
            ...nums([s.value, s.mean, s.sd, s.theory]),
          ])}
        />
        <Mat title="G⁻¹ · ความแปรปรวนร่วม (V²)" a={asMatrix(a.covariance)} />
      </>
    ),
    caption:
      "แต่ละจุดแทนการวัดหนึ่งชุด · กรอบประคือ ±2σ ของแต่ละแกนแยกกัน · ค่าเฉลี่ยของ J ตามทฤษฎีเท่ากับ 2",
    values: [
      ["s ของ V̂₁", a.states[0].sd, "V"],
      ["s ของ V̂₂", a.states[1].sd, "V"],
      ["σ ตามทฤษฎีทั้งสองแกน", a.states[0].theory, "V"],
      ["ค่าเฉลี่ย J", a.meanJ],
    ],
    trace: {
      columns: ["ครั้ง", "V̂₁ (V)", "V̂₂ (V)", "J"],
      rows: () => a.samples.map((s, i) => [i + 1, ...s.x, s.J]),
    },
  };
}
function TailChart({ a }: { a: Diagnostic }) {
  if (a.threshold === null || a.p === null) return null;
  const limit = a.threshold,
    end = 1.12 * Math.max(limit, a.J);
  const points: Point[] = Array.from({ length: 161 }, (_, i) => {
    const j = (i * end) / 160;
    return [j, chiTail(j, a.df)];
  });
  return (
    <>
      <Chart
        xUnit="J"
        yUnit="P(χ² ≥ J)"
        domain={[0, end]}
        range={[0, 1]}
        series={[
          { name: "หางขวา · ν = " + a.df, points },
          {
            name: "เกณฑ์ " + d(limit, 3),
            points: [
              [limit, 0],
              [limit, 1],
            ],
            dash: "5 4",
          },
        ]}
        cursor={a.J}
        dots={[[a.J, a.p]]}
        areas={[
          {
            color: amber,
            points: [
              [limit, 0],
              [end, 0],
              [end, 1],
              [limit, 1],
            ],
          },
        ]}
      />
      <small>เส้นขาวคือ J ที่คำนวณได้ · เขตสีส้มเริ่มตรงเกณฑ์ปฏิเสธสมมติฐาน</small>
    </>
  );
}
function badLab(v: number[], o: number[]): Data {
  const { all: a, next: b, k } = badMeter(v[0], v[1] / 100, o[0] - 1, v[2]),
    names = a.ids.map(zi);
  return {
    figure: (
      <>
        <div className="ad-heading">
          ก่อนตัดช่องวัด <span>α = {v[1]}%</span>
        </div>
        <Test a={a} />
        <TailChart a={a} />
        <Residuals a={a} names={names} />
        <div className="ad-inspect">
          <b>{k < 0 ? "เก็บทุกช่อง" : "ทดลองตัด " + zi(k)}</b> ·{" "}
          {k < 0 && a.reject ? "ค่าสูงสุดเท่ากันหลายช่อง" : status(b)} · p ={" "}
          {prob(b.p)}
        </div>
        <Table
          title="เปรียบเทียบผล WLS"
          heads={["ชุด", "ν", "J", "เกณฑ์", "V̂₁ (V)", "V̂₂ (V)"]}
          rows={[a, b].map((s, i) => [
            i ? "หลัง" : "ก่อน",
            s.df,
            d(s.J),
            reading(s.threshold),
            ...nums(s.x),
          ])}
        />
        <details>
          <summary>ตรวจส่วนเหลือและความแปรปรวน</summary>
          <Readings
            a={a}
            names={names}
            title="ก่อน · z1–2 เป็น A และ z3–4 เป็น V"
          />
          <Mat
            title="R′ · ก่อนตัด"
            rows={names}
            cols={names}
            a={asMatrix(a.Rprime)}
          />
          <Readings
            a={b}
            names={b.ids.map(zi)}
            title="หลัง · z1–2 เป็น A และ z3–4 เป็น V"
          />
        </details>
      </>
    ),
    caption:
      "ค่า p คือความน่าจะเป็นทางหางขวาภายใต้สมมติฐานของการทดสอบ · ต้องตรวจสอบช่องต้องสงสัยก่อนแก้ข้อมูลจริง",
    values: [
      ["J ก่อน", a.J],
      ["เกณฑ์ก่อน", a.threshold],
      ["max |rᴺ| ก่อน", a.max],
      ["ตัดช่องลำดับที่", k < 0 ? null : k + 1],
      ["J หลัง", b.J],
      ["เกณฑ์หลัง", b.threshold],
    ],
    trace: {
      columns: [
        "ชุด (0=ก่อน 1=หลัง)",
        "ช่อง",
        "z",
        "ค่าทำนาย",
        "r",
        "σ ของ r",
        "rN",
      ],
      rows: () =>
        [a, b].flatMap((s, t) =>
          s.ids.map((id, i) => [
            t,
            id + 1,
            s.z[i],
            s.predicted[i],
            s.r[i],
            s.sd[i],
            s.normalized[i]!,
          ]),
        ),
    },
  };
}
function dcLab(v: number[], o: number[]): Data {
  const {
    all: a,
    next: b,
    flows,
  } = dcEstimate(v[0], v[1], v[2], [[], [3], [4], [3, 4], [0, 2]][o[0]]);
  const pts = [
    [38, 90],
    [180, 35],
    [180, 145],
    [322, 90],
  ];
  return {
    figure: (
      <>
        <div className="ad-heading">
          โครงข่าย DC · 4 บัส <span>δ₁ = 0</span>
        </div>
        <Diagram label="ตำแหน่งช่องวัดกำลังในโครงข่ายสี่บัส" box="0 0 360 180">
          {dcBranches.map(([i, j], k) => {
            const [x, y] = pts[i - 1],
              [X, Y] = pts[j - 1],
              used = b.ids.includes(k);
            return (
              <g key={k}>
                <line
                  x1={x}
                  y1={y}
                  x2={X}
                  y2={Y}
                  stroke={used ? mint : amber}
                  strokeDasharray={used ? undefined : "5 4"}
                  strokeWidth="2"
                />
                <text
                  x={(x + X) / 2 + (k === 2 ? 17 : 0)}
                  y={
                    (y + Y) / 2 + (k === 2 ? 4 : k === 0 || k === 3 ? -11 : 20)
                  }
                  fill={used ? mint : amber}
                  textAnchor="middle"
                >
                  {zi(k)}
                </text>
              </g>
            );
          })}
          {pts.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="16" stroke={blue} fill="#102c43" />
              <text x={x} y={y + 5} textAnchor="middle">
                {i + 1}
              </text>
            </g>
          ))}
        </Diagram>
        <Test a={b} />
        <Table
          title="การวัดกำลังไฟฟ้า · pu"
          heads={["ช่อง", "สาย", "X", "z", "P̂", "rᴺ เดิม", "rᴺ ใหม่"]}
          rows={dcBranches.map(([i, j, x], k) => {
            const idx = b.ids.indexOf(k);
            return [
              zi(k),
              i + "→" + j,
              x,
              a.z[k],
              d(flows[k]),
              reading(a.normalized[k]),
              idx < 0 ? "ตัดออก" : reading(b.normalized[idx]),
            ];
          })}
        />
        <div className="ad-inspect">
          <b>ชุดเดิม · |rᴺ| สูงสุด {suspects(a, a.ids.map(zi))}</b>
          <br />
          {a.largest.length > 1
            ? "มีหลายช่องที่ค่าสูงสุดเท่ากัน จึงใช้เกณฑ์นี้ระบุสาเหตุเพียงช่องเดียวไม่ได้"
            : "ตรวจสอบร่วมกับข้อมูลมิเตอร์"}
        </div>
        <Mat
          title="H · คอลัมน์มุม (rad)"
          a={asMatrix(b.H)}
          rows={b.ids.map(zi)}
          cols={["δ₂", "δ₃", "δ₄"]}
        />
      </>
    ),
    caption:
      "เส้นประแสดงสายที่ตัดข้อมูลมิเตอร์ออก โดยสายยังเชื่อมต่ออยู่ · — หมายถึงความแปรปรวนของส่วนเหลือเป็นศูนย์",
    values: [
      ["δ₂", b.x[0], "rad"],
      ["δ₃", b.x[1], "rad"],
      ["δ₄", b.x[2], "rad"],
      ["J เดิม", a.J],
      ["J ใหม่", b.J],
      ["เกณฑ์ใหม่", b.threshold],
    ],
    trace: {
      columns: [
        "ช่อง",
        "ต้นทาง",
        "ปลายทาง",
        "X",
        "ใช้ (1=ใช่)",
        "z",
        "P̂",
        "rN เดิม",
      ],
      rows: () =>
        dcBranches.map((e, i) => [
          i + 1,
          ...e,
          +b.ids.includes(i),
          a.z[i],
          flows[i],
          a.normalized[i]!,
        ]),
    },
  };
}

type AC = ReturnType<typeof twoEstimate>;
function Iterations({ a }: { a: AC }) {
  const [index, choose] = useState(0),
    last = a.iterations;
  const s = a.steps[index];
  const points: Point[] = a.steps.map((q, i) => [i, Math.log10(1 + q.J)]);
  return (
    <>
      <div className="ad-heading">
        เกาส์–นิวตัน{" "}
        <span>
          รอบ {index} / {last}
        </span>
      </div>
      <Diagram label="สายส่งสองบัสและรีแอกเตอร์ขนานที่บัสหนึ่ง" box="0 0 360 132">
        <path
          d="M55 54H305M55 54V98M43 98h24m-20 5h16m-12 5h8"
          stroke={blue}
          strokeWidth="2"
          fill="none"
        />
        <path d="M55 35V69M305 35V69" stroke={mint} strokeWidth="6" />
        <path d="M180 49l10 5-10 5" fill={blue} />
        <rect
          x="49"
          y="73"
          width="12"
          height="18"
          fill="#102c43"
          stroke={amber}
        />
        <g textAnchor="middle">
          <text x="55" y="23">
            |V₁| {d(s.x[2], 4)}
          </text>
          <text x="305" y="23">
            |V₂| {d(s.x[1], 4)}
          </text>
          <text x="180" y="39" fill={blue}>
            P₁₂ {d(s.predicted[3], 4)}
          </text>
          <text x="180" y="78">
            j0.25
          </text>
          <text x="86" y="88" fill={amber}>
            j6
          </text>
          <text x="285" y="98" fill={mint}>
            δ₂ {d(s.x[0] / rad, 3)}°
          </text>
        </g>
      </Diagram>
      <div className="ad-step">
        <div className="row">
          {["เริ่มต้น", "ก่อนหน้า", "ถัดไป", "รอบสุดท้าย"].map((name, i) => (
            <button
              type="button"
              key={name}
              className="chip"
              disabled={i < 2 ? !index : index === last}
              onClick={() => choose([0, index - 1, index + 1, last][i])}
            >
              {name}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={index}
          aria-label="รอบคำนวณ"
          onChange={(e) => choose(+e.target.value)}
        />
        <div role="status">
          รอบ {index} · J = {d(s.J)} · max |Δx| = {s.err.toExponential(3)}
        </div>
      </div>
      <Table
        title="สถานะและก้าวที่คำนวณได้"
        heads={["ตัวแปร", "xₖ", "Δxₖ"]}
        rows={a.fields.map((f, j) => [
          f + (j ? " (pu)" : " (rad)"),
          ...nums([s.x[j], s.dx[j]]),
        ])}
      />
      <Chart
        domain={[0, Math.max(1, last)]}
        range={[0, Math.max(1, ...points.map((p) => p[1])) * 1.05]}
        series={[{ name: "การลู่เข้า", points }]}
        cursor={index}
        dots={[points[index]]}
        xUnit="k"
        yUnit="log₁₀(1 + J)"
      />
      <details>
        <summary>ตรวจ h, r, H และ G ในรอบที่เลือก</summary>
        <Table
          title="การวัด · pu"
          heads={["ช่อง", "z", "h", "r", "σ"]}
          rows={a.names.map((name, i) => [
            name,
            ...nums([a.z[i], s.predicted[i], s.r[i], a.sigma[i]]),
          ])}
        />
        <Mat
          title="H · จาโคเบียน"
          a={asMatrix(s.H)}
          rows={a.names}
          cols={a.fields}
        />
        <Mat
          title="G · เมทริกซ์เกน"
          a={asMatrix(s.G)}
          rows={a.fields}
          cols={a.fields}
        />
      </details>
      <div className="ad-heading">ผลเมื่อสิ้นสุดการคำนวณ</div>
      <Test a={a} />
      <Residuals a={a} names={a.names} />
    </>
  );
}
function acLab(v: number[]): Data {
  const a = twoEstimate(v);
  return {
    figure: <Iterations a={a} key={v.join("/")} />,
    caption:
      "แรงดันและกำลังอยู่ในหน่วย pu · ตัวเลขสรุปเป็นผลรอบสุดท้าย · CSV เก็บทุกก้าวตั้งแต่รอบ 0",
    values: [
      ["δ₂", a.x[0], "rad"],
      ["|V₂|", a.x[1], "pu"],
      ["|V₁|", a.x[2], "pu"],
      ["จำนวนรอบ", a.iterations],
      ["J สุดท้าย", a.J],
      ["max |rᴺ|", a.max],
    ],
    trace: {
      columns: [
        "k",
        "δ₂ (rad)",
        "U₂",
        "U₁",
        "Δδ₂",
        "ΔU₂",
        "ΔU₁",
        "J ณ รอบ k",
        "r₁",
        "r₂",
        "r₃",
        "r₄",
        "r₅",
      ],
      rows: () => a.steps.map((s, i) => [i, ...s.x, ...s.dx, s.J, ...s.r]),
    },
  };
}
function polarityLab(v: number[]): Data {
  const set = polarity(...v),
    [a, b, f] = set,
    q = two.at(b.x).h[4],
    labels = ["ตามที่วัด", "ตัด Q₂₁", "กลับขั้ว"];
  const limit = Math.max(
    ...set.map((r) => Math.log10(1 + r.J / r.threshold!)),
    0.5,
  );
  return {
    figure: (
      <>
        <div className="ad-heading">Q₂₁ · 3 สมมติฐาน</div>
        <div className="ad-inspect">
          ใช้สี่ช่องแรกทำนายได้ <b>{d(q, 6)} pu</b>
          <br />
          ส่วนต่างจากค่าที่วัด {d(v[0] - q)} pu · หลังกลับขั้ว {d(-v[0] - q)} pu
        </div>
        <div className="se-tests">
          {set.map((s, i) => (
            <div key={i}>
              {labels[i]} · {status(s)}
              <div>
                <i
                  style={{
                    background: s.reject ? amber : mint,
                    width:
                      (100 * Math.log10(1 + s.J / s.threshold!)) / limit + "%",
                  }}
                />
                <span style={{ left: (100 * Math.log10(2)) / limit + "%" }} />
              </div>
            </div>
          ))}
        </div>
        <small>แกน log₁₀(1 + J/เกณฑ์) · เส้นขาวตรงกับ J เท่ากับเกณฑ์</small>
        <Table
          title="ผลทดสอบที่ α = 1%"
          heads={["ข้อมูล", "ν", "J", "เกณฑ์", "p"]}
          rows={set.map((s, i) => [
            labels[i],
            s.df,
            d(s.J),
            reading(s.threshold),
            prob(s.p),
          ])}
        />
        <Table
          title="สถานะที่ประมาณได้"
          heads={["ข้อมูล", "δ₂ (rad)", "|V₂| (pu)", "|V₁| (pu)"]}
          rows={set.map((s, i) => [labels[i], ...nums(s.x)])}
        />
        <details>
          <summary>เทียบส่วนเหลือมาตรฐาน</summary>
          {set.map((s, i) => (
            <div key={i}>
              <b>{labels[i]}</b>
              <Residuals a={s} names={s.names} />
            </div>
          ))}
        </details>
      </>
    ),
    caption:
      "การกลับขั้วเป็นสมมติฐานสำหรับตรวจสอบ · ต้องยืนยันทิศทางของมิเตอร์ก่อนเปลี่ยนข้อมูล",
    values: [
      ["Q₂₁ จากสี่ช่อง", q, "pu"],
      ["J ตามที่วัด", a.J],
      ["J เมื่อตัด", b.J],
      ["J เมื่อกลับขั้ว", f.J],
    ],
    trace: {
      columns: ["กรณี (1 ถึง 3)", "δ₂", "U₂", "U₁", "ν", "J", "เกณฑ์", "p"],
      rows: () =>
        set.map((s, i) => [i + 1, ...s.x, s.df, s.J, s.threshold!, s.p!]),
    },
  };
}
type Jacobian = ReturnType<typeof jacobianCase>;
function Inspect({ a }: { a: Jacobian }) {
  const [[i, j], set] = useState<Point>([a.names.indexOf("P2→3"), 0]);
  const name = a.names[i],
    unit = j < 3 ? "pu/rad" : "pu/pu";
  return (
    <>
      <div className="ad-heading">
        Hₓ · {a.names.length} × 7 <span>δ₁ = 0</span>
      </div>
      <div className="ad-inspect" role="status">
        <b>
          ∂{name}/∂{a.fields[j]} = {d(a.H[i][j], 8)} {unit}
        </b>
        <br />
        ผลต่างกลาง {d(a.D[i][j], 8)} · ผลต่างสัมบูรณ์{" "}
        {Math.abs(a.H[i][j] - a.D[i][j]).toExponential(2)}
        <br />
        {a.pattern[i][j]
          ? Math.abs(a.H[i][j]) < 1e-10
            ? "ขึ้นกับตัวแปรนี้ แต่อนุพันธ์ใกล้ศูนย์ที่จุดทำงานนี้"
            : "ช่องวัดขึ้นกับตัวแปรนี้"
          : "ศูนย์ตามโครงสร้าง · ช่องวัดไม่ขึ้นกับตัวแปรนี้"}
      </div>
      <small>เลือกสมาชิกในตารางเพื่อดูอนุพันธ์ทั้งสองวิธี · เลื่อนตารางเพื่อดูทุกคอลัมน์</small>
      <div className="se-matrix">
        <Mat
          title="อนุพันธ์ของค่าที่วัดเทียบกับสถานะ"
          symbol="H"
          a={asMatrix(a.H)}
          rows={a.names}
          cols={a.fields}
          pick={(r, k) => set([r, k])}
          marked={[i, j]}
        />
      </div>
      <Table
        title="จุดทำงานของระบบ"
        heads={["บัส", "มุม (°)", "|V| (pu)"]}
        rows={[0, 1, 2, 3].map((t) => [
          t + 1,
          d(t ? a.x[t - 1] / rad : 0),
          a.x[3 + t],
        ])}
      />
    </>
  );
}
function jacLab(v: number[], o: number[]): Data {
  const a = jacobianCase(v[0], v[1], v[2], v[3], !!o[0]);
  return {
    figure: <Inspect a={a} key={o[0]} />,
    caption:
      "โครงสร้างบอกจำนวนตำแหน่งที่อาจมีค่า · จำนวนที่ไม่เป็นศูนย์นับเมื่อ |Hᵢⱼ| > 10⁻¹⁰",
    values: [
      ["จำนวนแถว", a.names.length],
      ["ตำแหน่งที่อาจมีค่า", a.links],
      ["สมาชิกที่ไม่เป็นศูนย์", a.H.flat().filter((t) => Math.abs(t) > 1e-10).length],
      ["ผลต่างสูงสุด", a.error],
    ],
    extraColumns: { ลำดับช่อง: a.names.join(" "), ลำดับสถานะ: a.fields.join(" ") },
    trace: {
      columns: [
        "แถว",
        "คอลัมน์",
        "ขึ้นกับตัวแปร (1=ใช่)",
        "H",
        "ผลต่างกลาง",
        "ผลต่างสัมบูรณ์",
      ],
      rows: () =>
        a.H.flatMap((r, i) =>
          r.map((h, j) => [
            i + 1,
            j + 1,
            +a.pattern[i][j],
            h,
            a.D[i][j],
            Math.abs(h - a.D[i][j]),
          ]),
        ),
    },
  };
}
function gridLab(v: number[], o: number[]): Data {
  const {
    truth,
    actual,
    base: a,
    next: b,
    suspect,
    sigma,
    z,
  } = scada(v[0], v[1], v[2], [5, 6, 7, 8, 9, 3, 4][o[0]], !!o[1]);
  const pred = three.at(b.x).h;
  return {
    figure: (
      <>
        <div className="ad-heading">
          SCADA · ค่าประมาณ <span>{b.ids.length} / 10 ช่อง</span>
        </div>
        <Diagram label="ขนาดและมุมแรงดันของระบบสามบัส" box="0 0 360 198">
          <path
            d="M58 140L180 49L302 140Z"
            stroke={blue}
            strokeWidth="2"
            fill="none"
          />
          <g textAnchor="middle">
            <text x="82" y="87" fill={blue}>
              j0.10
            </text>
            <text x="279" y="87" fill={blue}>
              j0.08
            </text>
            <text x="180" y="131" fill={blue}>
              j0.05
            </text>
            {[
              [180, 49],
              [58, 140],
              [302, 140],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle r="15" cx={x} cy={y} stroke={mint} fill="#102c43" />
                <text x={x} y={y + 4}>
                  {i + 1}
                </text>
                <text
                  x={i ? (i === 1 ? 75 : 285) : x}
                  y={i ? 181 : 21}
                  fill={mint}
                >
                  {d(b.x[2 + i], 4)} ∠{i ? d(b.x[i - 1] / rad, 2) : 0}°
                </text>
              </g>
            ))}
          </g>
        </Diagram>
        <div className="ad-inspect">
          <b>
            {suspect === null
              ? "ยังไม่ระบุช่องต้องสงสัย"
              : "ช่องต้องสงสัย " + a.names[suspect]}
          </b>{" "}
          · {b === a ? "ใช้ครบทุกช่อง" : "ตัดแล้วประมาณใหม่"}
          <br />
          ชุดเดิม J = {d(a.J)} · เกณฑ์ {reading(a.threshold)}
        </div>
        <Residuals a={a} names={a.names} />
        <small>แถบแสดงข้อมูลก่อนตัด · ผลทดสอบด้านล่างใช้ชุดที่เลือก</small>
        <Test a={b} />
        <Table
          title="เทียบสถานะกับค่าจริงที่ใช้จำลอง"
          heads={["ตัวแปร", "จริง", "เดิม", "ผลที่เลือก", "ผลต่าง"]}
          rows={b.fields.map((f, i) => [
            f + (i < 2 ? " (rad)" : " (pu)"),
            ...nums([truth[i], a.x[i], b.x[i], b.x[i] - truth[i]]),
          ])}
        />
        <details>
          <summary>ตรวจข้อมูลทั้งสิบช่องและสถานะการใช้งาน</summary>
          <Table
            title="ค่าที่วัดและค่าที่ทำนาย · pu"
            heads={["ช่อง", "จริง", "z", "σ", "h(x̂)", "ใช้งาน"]}
            rows={a.names.map((name, i) => [
              name,
              ...nums([actual[i], z[i], sigma[i], pred[i]]),
              b.ids.includes(i) ? "ใช้" : "ตัดออก",
            ])}
          />
          <Readings a={b} names={b.names} title="ส่วนเหลือของชุดที่เลือก · pu" />
        </details>
      </>
    ),
    caption:
      "ข้อมูลสังเคราะห์หนึ่งช่วงเวลา · ตัวประมาณใช้เฉพาะ z, σ และแบบจำลอง · หากเกินเกณฑ์หลังตัด ให้ตรวจสาเหตุอื่นร่วมด้วย",
    values: [
      ["J ก่อน", a.J],
      ["J ชุดที่เลือก", b.J],
      ["เกณฑ์", b.threshold],
      ["ช่องต้องสงสัยลำดับที่", suspect === null ? null : suspect + 1],
      ["δ₃", b.x[1], "rad"],
      ["|V₃|", b.x[4], "pu"],
    ],
    extraColumns: { ลำดับช่อง: a.names.join(" ") },
    trace: {
      columns: [
        "ช่อง",
        "ค่าจริง",
        "z",
        "σ",
        "rN ก่อน",
        "ใช้งาน (1=ใช่)",
        "ค่าทำนายใหม่",
      ],
      rows: () =>
        a.names.map((_, i) => [
          i + 1,
          actual[i],
          z[i],
          sigma[i],
          a.normalized[i]!,
          +b.ids.includes(i),
          pred[i],
        ]),
    },
  };
}
const solvers = {
  sefit: fitLab,
  senoise: noiseLab,
  seuncert: uncertaintyLab,
  sebad: badLab,
  sedc: dcLab,
  seac: acLab,
  sepolarity: polarityLab,
  sejac: jacLab,
  segrid: gridLab,
};
export default function Estimation({ id }: { id: EstimationLab }) {
  return (
    <div className="se-lab">
      <Experiment id={id} conf={estimationConfigs[id]} solve={solvers[id]} />
    </div>
  );
}
