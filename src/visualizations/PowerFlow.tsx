import { useState, type ReactNode } from "react";
import { Experiment, type Data, type Metric } from "../components/Experiment";
import type { FlowLab } from "../content/catalog";
import { flowConfigs, tolerances } from "../content/chapter-09/labs";
import {
  type Kind,
  type Run,
  type Step,
  equations,
  benchmark,
  twoBus,
  voltageRoots,
  parallelTap,
  solveFlow,
  dcFlow,
  compare,
  lineFlows,
} from "../simulations/powerFlow";
import { mag, arg, rad, sub, type Complex as C } from "../math/complex";
import { seq } from "../math/matrix";
import { Chart, Diagram, colors, type Point } from "./Chart";
import { Table, Mat, Stepper, dec, rect, phase } from "./NetworkDiagrams";
import "./network.css";
import "./impedance.css";
import "./powerFlow.css";

const [mint, amber, blue, pink] = colors;
const sci = (n: number) => (n === 0 ? "0" : n.toExponential(2));
const d = (n: number, k = 5) => dec(n, k);
const degrees = (z: C) => arg(z) ?? 0;
const pct = (n: number) => d(n * 100, 2);
const tag = (e: { i: number; j: number }) => e.i + 1 + "–" + (e.j + 1);
function Heading({ title, note }: { title: string; note: string }) {
  return (
    <div className="ad-heading">
      <b>{title}</b>
      <span>{note}</span>
    </div>
  );
}
function Tabs({ items }: { items: [string, ReactNode][] }) {
  const [pick, choose] = useState(0);
  return (
    <>
      <div className="ad-tabs">
        {items.map(([name], i) => (
          <button
            className="chip"
            key={name}
            aria-pressed={pick === i}
            onClick={() => choose(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {items[pick]?.[1]}
    </>
  );
}
function BusList({ s }: { s: Step }) {
  return (
    <Table
      title="แรงดันและกำลังฉีดที่คำนวณได้"
      heads={["บัส", "ชนิด", "|V| pu", "δ °", "P pu", "Q pu"]}
      rows={s.v.map((v, i) => [
        i + 1,
        s.kinds[i],
        d(mag(v), 6),
        d(degrees(v), 4),
        d(s.S[i].re),
        d(s.S[i].im),
      ])}
    />
  );
}
function OneLine({
  r,
  s,
  rating = Infinity,
  min = 0.95,
  max = 1.05,
}: {
  r: Run;
  s: Step;
  rating?: number;
  min?: number;
  max?: number;
}) {
  const n = s.v.length,
    five = n === 5;
  const spots: Point[] =
    n === 2
      ? [
          [49, 75],
          [289, 75],
        ]
      : [
          [57, 49],
          [283, 49],
          [57, 161],
          [283, 161],
          [57, 253],
        ];
  const lines = lineFlows(r.g, s.v);
  return (
    <div className="ad-network">
      <Diagram
        box={n === 2 ? "0 0 340 148" : five ? "0 0 340 290" : "0 0 340 207"}
        label={
          "ขนาดแรงดัน pu กับกำลังจริง " +
          (n === 2 ? "pu" : "MW") +
          " จากบัสแรกของแต่ละสาย " +
          lines
            .map(
              (e) =>
                tag(e) +
                " " +
                (e.on ? (n === 2 ? d(e.from.re, 4) : pct(e.from.re)) : "ปลด"),
            )
            .join(" · ") +
          (n === 2 ? " · รีแอกเตอร์ j6 pu จากบัส 1 ลงจุดอ้างอิง" : "")
        }
      >
        {lines.map((e, k) => {
          const [x, y] = spots[e.i],
            [a, b] = spots[e.j],
            horizontal = x !== a,
            mx = (a + x) / 2,
            my = (y + b) / 2;
          const reverse = e.from.re < 0,
            color = !e.on ? "#98adc3" : e.mva > rating ? pink : blue;
          const labelX = horizontal ? mx : x + (x < 170 ? 46 : -46);
          return (
            <g key={k}>
              <path
                d={"M" + x + " " + y + " L" + a + " " + b}
                stroke={color}
                strokeWidth="2"
                strokeDasharray={e.on ? undefined : "5 5"}
              />
              {e.on && Math.abs(e.from.re) > 1e-9 && (
                <path
                  transform={
                    "translate(" +
                    mx +
                    " " +
                    my +
                    ") rotate(" +
                    ((horizontal ? 0 : 90) + (reverse ? 180 : 0)) +
                    ")"
                  }
                  d="M-6 -5 L6 0 L-6 5Z"
                  fill={color}
                />
              )}
              <text
                textAnchor="middle"
                x={labelX}
                y={my + (horizontal ? -9 : 4)}
                fill={color}
              >
                {e.on
                  ? n === 2
                    ? d(Math.abs(e.from.re), 4) + " pu"
                    : d(Math.abs(e.from.re) * 100, 1)
                  : "OPEN"}
              </text>
            </g>
          );
        })}
        {s.v.map((v, i) => {
          const [x, y] = spots[i],
            warn = mag(v) < min || mag(v) > max;
          const color = warn ? amber : s.kinds[i] === "PQ" ? mint : "#edf6ff";
          const above = i < 2;
          return (
            <g key={i}>
              <rect
                x={x - 20}
                y={y - 12}
                width={40}
                height={24}
                rx={6}
                fill="#103248"
                stroke={color}
                strokeWidth="1.6"
              />
              <text
                x={x}
                y={y + 4.5}
                textAnchor="middle"
                fill={color}
                fontWeight="bold"
              >
                {i + 1}
              </text>
              <text
                x={five && i === 2 ? x + 49 : x}
                y={above ? y - 22 : five && i === 2 ? y + 29 : y + 32}
                textAnchor="middle"
                fill={color}
              >
                {d(mag(v), 4)}
              </text>
            </g>
          );
        })}
        {n === 2 && (
          <>
            <text x="169" y="99" textAnchor="middle">
              X = 0.25 pu
            </text>
            <path
              d="M49 87V95a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10V133M37 133H61M41 137H57M45 141H53"
              stroke={blue}
              strokeWidth="2"
              fill="none"
            />
            <text x="64" y="115">
              j6 pu
            </text>
          </>
        )}
        {n > 2 && (
          <text
            x="170"
            y="109"
            textAnchor="middle"
            fill="#b9d5ee"
            fontSize="12"
          >
            MW
          </text>
        )}
        {five && (
          <text x="150" y="248" fill={amber}>
            t = {d(r.g.lines[4].tap.re)}
          </text>
        )}
      </Diagram>
      <div className="ad-key">
        <b style={{ color: mint }}>|V| · pu / δ · °</b>
        {s.v.map((v, i) => (
          <div key={i}>
            {i + 1} · {s.kinds[i]}　{d(mag(v), 4)} ∠{d(degrees(v), 3)}°
          </div>
        ))}
        <small>
          ลูกศรแสดงทิศ P · ค่าที่ปลายเลขบัสน้อยกว่า {n === 2 ? "หน่วย pu" : "หน่วย MW"}
        </small>
      </div>
    </div>
  );
}
function Curve({ runs, k }: { runs: Run[]; k?: number }) {
  const steps = Math.max(1, ...runs.map((r) => r.iterations));
  const log = (x: number) => Math.log10(Math.max(x, 1e-14));
  const traces = runs.map((r, i) => ({
    name: r.method,
    points: r.steps.map((s, j): Point => [j, log(s.err)]),
    color: colors[i],
    dash: ["", "7 3", "2 3"][i],
  }));
  const level = log(runs[0].tol),
    values = traces.flatMap((s) => s.points.map((p) => p[1]));
  return (
    <Chart
      domain={[0, steps]}
      range={[
        Math.floor(Math.min(level, ...values)) - 1,
        Math.ceil(Math.max(0, ...values)) + 1,
      ]}
      xUnit="รอบ"
      yUnit="log₁₀ ε (pu)"
      series={[
        ...traces,
        {
          name: "เกณฑ์",
          points: [
            [0, level],
            [steps, level],
          ],
          dash: "4 4",
          color: pink,
        },
      ]}
      cursor={k}
      dots={k === undefined ? undefined : traces.map((t) => t.points[k])}
    />
  );
}
function Status({ r }: { r: Run }) {
  return (
    <div className="ad-inspect" role={r.converged ? "status" : "alert"}>
      <b>
        {r.method} · {r.converged ? "ลู่เข้าแล้ว" : "ยังไม่ลู่เข้า"} · {r.iterations} รอบ
      </b>
      <div>
        ε = {sci(r.final.err)} pu · เกณฑ์ {sci(r.tol)} pu
      </div>
      {!r.converged && <div>{r.reason} · แสดงเฉพาะค่าประมาณระหว่างคำนวณ</div>}
      {r.bound !== undefined && (
        <div>PV → PQ ที่บัส 4 · Q ผลิต = {pct(r.bound)} Mvar</div>
      )}
    </div>
  );
}
function Corrections({ s, r }: { s: Step; r: Run }) {
  const {
    spec: { rows, cols, p },
    mismatch,
  } = s;
  const headers = cols.map((t) =>
    t.startsWith("V") && r.relative && r.method === "NR"
      ? "Δ" + t + "/V"
      : "Δ" + t,
  );
  return (
    <>
      {s.sweep && (
        <Table
          title="ลำดับแทนค่า · pu"
          heads={["บัส", "Q สุทธิ", "V ก่อนปรับ", "V ที่ใช้ต่อ"]}
          rows={s.sweep.map((t) => [
            t.bus + 1,
            d(t.q, 6),
            rect(t.raw, 6),
            rect(t.next, 6),
          ])}
        />
      )}
      {s.J && (
        <Mat
          a={s.J}
          rows={rows}
          cols={headers}
          title={
            r.relative
              ? "J · ใช้การแก้ขนาดแรงดันสัมพัทธ์"
              : "J · ใช้การแก้ขนาดแรงดันโดยตรง"
          }
        />
      )}
      {r.fd && (
        <>
          <Mat
            a={r.fd.Bp}
            rows={rows.slice(0, p.length)}
            cols={cols.slice(0, p.length)}
            title="B̄P · แก้มุม"
          />
          <Mat
            a={r.fd.Bq}
            rows={rows.slice(p.length)}
            cols={cols.slice(p.length)}
            title="B̄Q · แก้ขนาดแรงดัน"
          />
        </>
      )}
      {s.halfQ && (
        <div className="ad-inspect">
          หลังแก้มุม · ΔQ / |V| = [{s.halfQ.map((q) => d(q, 6)).join(" · ")}] pu
        </div>
      )}
      <Table
        title="ค่าคลาดเคลื่อนก่อนก้าวถัดไป · pu"
        heads={
          s.dx
            ? ["สมการ", "กำหนด", "คำนวณ", "Δ", "การแก้", "ค่า"]
            : ["สมการ", "กำหนด", "คำนวณ", "Δ"]
        }
        rows={mismatch.map((x, i) => {
          const z = s.S[[...s.spec.p, ...s.spec.q][i]],
            calc = i < p.length ? z.re : z.im;
          return [
            rows[i],
            d(x + calc),
            d(calc),
            d(x, 7),
            ...(s.dx ? [headers[i], d(s.dx[i], 7)] : []),
          ];
        })}
      />
      {s.dx && (
        <small>
          Δδ เป็น rad ·{" "}
          {r.relative && r.method === "NR"
            ? "คูณขนาดเดิมด้วย 1 + ΔV/V"
            : "บวก ΔV ในหน่วย pu กับขนาดเดิม"}
        </small>
      )}
    </>
  );
}
function Inputs({ r, s }: { r: Run; s: Step }) {
  return (
    <>
      <Table
        title="ค่ากำหนดที่บัส · pu"
        heads={[
          "บัส",
          "ชนิด",
          "P โหลด",
          "Q โหลด",
          "P ผลิต",
          "Q ผลิต",
          "|V| สั่ง",
          "B ชันต์",
        ]}
        rows={r.g.buses.map((b, i) => [
          i + 1,
          s.kinds[i],
          d(b.pd),
          d(b.qd),
          i ? d(b.pg) : "หาเพิ่ม",
          s.kinds[i] === "PQ" ? d(b.qg) : "หาเพิ่ม",
          s.kinds[i] === "PQ" ? "—" : d(b.v),
          d(b.b),
        ])}
      />
      <Table
        title="ข้อมูลสาย · pu"
        heads={["สาย", "R", "X", "B ต่อปลาย"]}
        rows={r.g.lines.map((l) => [tag(l), d(l.r), d(l.x), d(l.half)])}
      />
      <small>
        บัส 1 กำหนดมุม 0° ·{" "}
        {r.g.buses.length === 2
          ? "รีแอกเตอร์ที่ Slack อยู่ใน B ชันต์"
          : "ฐาน 100 MVA · 230 kV"}
      </small>
    </>
  );
}
function Walk({ r }: { r: Run }) {
  const [step, go] = useState(0),
    k = Math.min(step, r.iterations),
    s = r.steps[k];
  const switched = r.steps.findIndex((t) => t.switched !== undefined);
  return (
    <>
      <Heading
        title={r.method + " · ITERATION " + k}
        note={"ε " + sci(s.err) + " pu"}
      />
      <OneLine r={r} s={s} />
      <Stepper
        max={r.iterations}
        go={go}
        step={k}
        description={
          "รอบ " +
          k +
          " · " +
          s.spec.size +
          " สมการ" +
          (s.switched !== undefined ? " · เริ่มจำกัด Q ที่บัส 4" : "")
        }
      />
      <div className="ad-flex">
        <button className="chip" onClick={() => go(0)}>
          จุดเริ่มต้น
        </button>
        {switched >= 0 && (
          <button className="chip" onClick={() => go(switched)}>
            จุดเปลี่ยน PV → PQ
          </button>
        )}
        <button className="chip" onClick={() => go(r.iterations)}>
          รอบสุดท้าย
        </button>
      </div>
      <Tabs
        items={[
          [
            r.method === "NR"
              ? "จาโคเบียน"
              : r.method === "FD"
                ? "แก้ P และ Q"
                : "แทนค่า",
            <Corrections s={s} r={r} />,
          ],
          ["ค่าบัส", <BusList s={s} />],
          ["การลู่เข้า", <Curve runs={[r]} k={k} />],
          ["Ybus", <Mat title="Ybus · pu" a={r.Y} />],
          ["ข้อมูลวงจร", <Inputs r={r} s={s} />],
        ]}
      />
      <Status r={r} />
      <small className="pf-scroll-tip">เลื่อนตารางแนวนอนเพื่อดูคอลัมน์ที่เหลือ</small>
    </>
  );
}
function trace(runs: Run[]): Data["trace"] {
  const n = runs[0].g.buses.length;
  return {
    columns: [
      "method",
      "iteration",
      "mismatch_pu",
      "equations",
      ...seq(n).flatMap((i) => [
        "V" + (i + 1) + "_pu",
        "delta" + (i + 1) + "_deg",
        "P" + (i + 1) + "_pu",
        "Q" + (i + 1) + "_pu",
        "PV" + (i + 1),
      ]),
    ],
    rows: () =>
      runs.flatMap((r) =>
        r.steps.map((s, k) => [
          ["GS", "NR", "FD"].indexOf(r.method) + 1,
          k,
          s.err,
          s.spec.size,
          ...s.v.flatMap((v, i) => [
            mag(v),
            degrees(v),
            s.S[i].re,
            s.S[i].im,
            +(s.kinds[i] === "PV"),
          ]),
        ]),
      ),
  };
}
function iter(r: Run, extra?: ReactNode): Data {
  const out = r.result,
    index = r.final.v.length === 2 ? 1 : 2;
  const values: Metric[] = [
    ["จำนวนรอบ", r.iterations],
    ["ε สุดท้าย", r.final.err, "pu"],
    ["|V" + (index + 1) + "|", out ? mag(r.final.v[index]) : null, "pu"],
    ["δ" + (index + 1), out ? degrees(r.final.v[index]) : null, "°"],
  ];
  if (index === 2)
    values.push(
      ["Q ผลิต 4", out ? 100 * out.generated[3].im : null, "Mvar"],
      ["สูญเสีย P", out?.heat ?? null, "MW"],
    );
  else
    values.push(
      ["δ₂", out ? degrees(r.final.v[1]) * rad : null, "rad"],
      ["Q ที่ Slack", out?.generated[0].im ?? null, "pu"],
    );
  return {
    figure: (
      <>
        <Walk r={r} />
        {extra}
      </>
    ),
    caption:
      "ค่าด้านล่างสรุปรอบสุดท้าย · ε คือ mismatch สูงสุด · CSV เก็บทุกรอบ (1 GS, 2 NR, 3 FD)",
    values,
    trace: trace([r]),
    extraColumns: { converged: +r.converged },
  };
}
function busTypes(options: number[]): Data {
  const types: Kind[] = [
      "Slack",
      ...options.map((v): Kind => (v ? "PV" : "PQ")),
    ],
    s = equations(types);
  return {
    figure: (
      <>
        <Heading
          title="BUS DATA · 9 BUS"
          note={"J · " + s.size + " × " + s.size}
        />
        <div className="pf-buses">
          {types.map((t, i) => (
            <div
              key={i}
              style={{
                borderColor: t === "PV" ? amber : t === "PQ" ? blue : mint,
              }}
            >
              <strong>
                {i + 1} · {t}
              </strong>
              <span>
                {t === "PV" ? "P, |V|" : t === "PQ" ? "P, Q" : "|V|, δ"}
              </span>
            </div>
          ))}
        </div>
        <div className="ad-inspect">
          <b>
            ΔP จำนวน {s.p.length} + ΔQ จำนวน {s.q.length} = {s.size} สมการ
          </b>
          <div>{s.rows.map((t) => "Δ" + t).join(" · ")}</div>
        </div>
        <Table
          title="กำหนดข้อมูล → หาตัวแปร"
          heads={["บัส", "ชนิด", "กำหนด", "หาจากการวนซ้ำ", "คำนวณตาม"]}
          rows={types.map((t, i) => [
            i + 1,
            t,
            ...(t === "Slack"
              ? ["|V|, δ", "—", "P, Q"]
              : t === "PQ"
                ? ["P, Q", "δ, |V|", "—"]
                : ["P, |V|", "δ", "Q"]),
          ])}
        />
      </>
    ),
    caption: "บนบัสแต่ละใบแสดงค่าที่กำหนด · ไม่มีสมการ mismatch ที่ Slack",
    values: [
      ["บัส PV", 8 - s.q.length],
      ["บัส PQ", s.q.length],
      ["มุมไม่ทราบค่า", 8],
      ["จำนวนสมการ", s.size],
    ],
  };
}

function operating(
  r: Run,
  tap: boolean,
  rating = Infinity,
  min = 0.95,
  max = 1.05,
): Data {
  if (min >= max) throw Error("กำหนดแรงดันต่ำสุดให้น้อยกว่าค่าสูงสุด");
  const o = r.result,
    s = r.final;
  const out: number[] = [];
  s.v.forEach((v, i) => {
    if (mag(v) < min || mag(v) > max) out.push(i + 1);
  });
  const high = o?.lines.filter((e) => e.mva > rating).map(tag) ?? [];
  const extraColumns: Record<string, number> = { converged: +r.converged };
  if (o) {
    s.v.forEach((v, i) => {
      extraColumns["V" + (i + 1) + "_pu"] = mag(v);
      extraColumns["angle" + (i + 1) + "_deg"] = degrees(v);
    });
    o.lines.forEach((e) => {
      const key = "line" + (e.i + 1) + "_" + (e.j + 1);
      extraColumns[key + "_Pij_MW"] = e.from.re * 100;
      extraColumns[key + "_Qij_Mvar"] = e.from.im * 100;
      extraColumns[key + "_Pji_MW"] = e.to.re * 100;
      extraColumns[key + "_Qji_Mvar"] = e.to.im * 100;
      extraColumns[key + "_series_A"] = e.amps;
      extraColumns[key + "_loss_MW"] = e.mw;
    });
  }
  return {
    figure: (
      <>
        <Heading
          title={tap ? "LTC · 3 → 5" : "AC · LINE FLOWS"}
          note={tap ? "t " + d(mag(r.g.lines[4].tap)) : "230 kV · 100 MVA"}
        />
        <OneLine r={r} s={s} min={min} max={max} rating={rating} />
        <Status r={r} />
        {o && (
          <>
            <div className="ad-inspect">
              {tap ? (
                <>
                  <b>
                    บัส 3 → บัส 5 · {d(mag(s.v[2]))} → {d(mag(s.v[4]))} pu
                  </b>
                  <div>หม้อแปลงใช้ Q = {d(o.lines[4].mvar, 4)} Mvar</div>
                </>
              ) : (
                <>
                  <b>
                    {out.length
                      ? "แรงดันนอกช่วงที่บัส " + out.join(" · ")
                      : "แรงดันอยู่ในช่วงทุกบัส"}
                  </b>
                  <div>
                    {high.length
                      ? "สายเกินพิกัด " + high.join(" · ")
                      : "ไม่มีสายเกินพิกัด"}{" "}
                    · ตรวจ MVA ทั้งสองปลาย
                  </div>
                  <div>ชันต์บัส 3 จ่ายจริง {pct(o.shunt)} Mvar</div>
                </>
              )}
            </div>
            <Tabs
              items={[
                [
                  "กำลังในสาย",
                  <Table
                    title="บวกเมื่อไหลจากบัสเข้าสาย · MW และ Mvar"
                    heads={["i–j", "Pij", "Qij", "Pji", "Qji", "MVA สูงสุด"]}
                    rows={o.lines.map((e) => [
                      tag(e),
                      ...(e.on
                        ? [
                            pct(e.from.re),
                            pct(e.from.im),
                            pct(e.to.re),
                            pct(e.to.im),
                            d(e.mva, 2),
                          ]
                        : ["ปลด", "—", "—", "—", "—"]),
                    ])}
                  />,
                ],
                [
                  "การสูญเสีย",
                  <Table
                    title="กระแสอนุกรมและการชาร์จรวมสองปลาย"
                    heads={[
                      "สาย",
                      "A",
                      "I²R MW",
                      "I²X Mvar",
                      "ชาร์จ Mvar",
                      "Q สุทธิ",
                    ]}
                    rows={o.lines.map((e) => [
                      tag(e),
                      d(e.amps, 2),
                      d(e.mw, 4),
                      d(e.mvar, 4),
                      d(e.charging * 100, 4),
                      d(e.loss.im * 100, 4),
                    ])}
                  />,
                ],
                [
                  "กำลังที่บัส",
                  <Table
                    title="กำลังผลิตและโหลด · MW และ Mvar"
                    heads={["บัส", "PG", "QG", "PD", "QD"]}
                    rows={r.g.buses.map((b, i) => [
                      i + 1,
                      pct(o.generated[i].re),
                      pct(o.generated[i].im),
                      pct(b.pd),
                      pct(b.qd),
                    ])}
                  />,
                ],
                ["Ybus", <Mat title="Ybus · pu" a={r.Y} />],
              ]}
            />
            <div className="ad-inspect">
              <b>
                ΣPG − ΣPD = {pct(o.total.re)} − {pct(o.demand.re)} ={" "}
                {pct(o.losses.re)} MW
              </b>
              <div>ตรวจสมดุล S · คลาดเคลื่อน {sci(o.balance)} pu</div>
            </div>
          </>
        )}
      </>
    ),
    caption: "ค่ากำลังเป็นผลรวมสามเฟส · ลูกศรชี้ตามทิศกำลังจริง · แรงดันสีส้มอยู่นอกช่วงตรวจ",
    extraColumns,
    values: [
      ["|V₃|", o ? mag(s.v[2]) : null, "pu"],
      tap
        ? ["|V₅|", o ? mag(s.v[4]) : null, "pu"]
        : ["บัสนอกช่วง", o ? out.length : null],
      ["สูญเสีย P", o?.heat ?? null, "MW"],
      ["ผลิต P รวม", o ? o.total.re * 100 : null, "MW"],
      ["ผลิต Q รวม", o ? o.total.im * 100 : null, "Mvar"],
      tap
        ? ["Q หม้อแปลง", o?.lines[4].mvar ?? null, "Mvar"]
        : ["สายเกินพิกัด", o ? high.length : null],
    ],
  };
}
function parallel([t, a, p, q]: number[]): Data {
  const x = parallelTap(t, a, p, q),
    [u, v] = x.out;
  return {
    figure: (
      <>
        <Heading title="TAP A ∥ B" note="X = 0.1 pu" />
        <Diagram label="วงจรขนานและกำลังที่จ่ายให้โหลดแต่ละทาง" box="0 0 350 178">
          <path
            d="M12 90H48 M48 44V136 M302 44V136 M302 90H338"
            stroke={mint}
            strokeWidth="3"
          />
          {[u, v].map((z, i) => (
            <g key={i} transform={"translate(0 " + (i ? 128 : 52) + ")"}>
              <path
                d="M48 0H83 M110 0H302"
                stroke={i ? amber : blue}
                strokeWidth="2"
              />
              <circle
                cx="92"
                cy="0"
                r="10"
                fill="none"
                stroke={i ? amber : blue}
                strokeWidth="2"
              />
              <circle
                cx="102"
                cy="0"
                r="10"
                fill="none"
                stroke={i ? amber : blue}
                strokeWidth="2"
              />
              <text x="58" y="-18" fill={i ? amber : blue}>
                {i ? "B · " + d(t) + " ∠" + d(a) + "°" : "A · 1 ∠0°"}
              </text>
              <text x="128" y="20">
                {rect(z, 4)} pu
              </text>
            </g>
          ))}
          <text x="14" y="80">
            1
          </text>
          <text x="326" y="80">
            2
          </text>
        </Diagram>
        <div className="ad-inspect">
          <b>V₁ = {rect(x.v1, 6)} pu</b>
          <div>
            V₂ = 1 ∠0° pu · กำลังออก A + B เทียบโหลด คลาดเคลื่อน {sci(x.err)} pu
          </div>
        </div>
        <Mat a={x.Y} title="Ybus ของหม้อแปลงขนาน · pu" />
      </>
    ),
    caption: "กำลังออกบวกหมายถึงจ่ายให้โหลด ค่าติดลบหมายถึงไหลย้อนทาง",
    values: [
      ["P จาก A", u.re, "pu"],
      ["P จาก B", v.re, "pu"],
      ["Q จาก A", u.im, "pu"],
      ["Q จาก B", v.im, "pu"],
      ["|V₁|", mag(x.v1), "pu"],
      ["δ₁", degrees(x.v1), "°"],
    ],
  };
}
function comparison(
  [load, alpha, resistance, max]: number[],
  tol: number,
): Data {
  const { runs, errors } = compare({ load, resistance }, { alpha, max, tol });
  const ok = runs.filter((r) => r.converged);
  return {
    figure: (
      <>
        <Heading title="GS · NR · FD" note={"ε ≤ " + sci(tol) + " pu"} />
        <Curve runs={runs} />
        <Table
          title="เปรียบเทียบที่จุดเริ่มเดียวกัน"
          heads={["วิธี", "รอบ", "สถานะ", "ε pu", "ต่างจาก NR pu", "สูญเสีย MW"]}
          rows={runs.map((r, i) => [
            r.method,
            r.iterations,
            r.converged ? "ผ่าน" : "ไม่ผ่าน",
            sci(r.final.err),
            errors[i] === null ? "—" : sci(errors[i]),
            r.result ? d(r.result.heat, 5) : "—",
          ])}
        />
        {runs.map(
          (r) =>
            !r.converged && (
              <div key={r.method} className="ad-inspect" role="alert">
                {r.method} · {r.reason}
              </div>
            ),
        )}
        <Table
          title="คำตอบที่ผ่านเกณฑ์ · pu และองศา"
          heads={["บัส", "GS", "NR", "FD"]}
          rows={seq(4).map((i) => [
            i + 1,
            ...runs.map((r) => (r.converged ? phase(r.final.v[i]) : "—")),
          ])}
        />
      </>
    ),
    caption:
      "กราฟแสดง log₁₀ ε โดยใช้ 10⁻¹⁴ เป็นขอบล่างเฉพาะการวาด · CSV วิธี 1 = GS, 2 = NR, 3 = FD",
    values: [
      ...runs.map((r): Metric => ["รอบ " + r.method, r.iterations]),
      ["วิธีที่ผ่านเกณฑ์", ok.length],
      ["GS เทียบ NR", errors[0], "pu"],
      ["FD เทียบ NR", errors[2], "pu"],
    ],
    trace: trace(runs),
  };
}
function solve(id: FlowLab, values: number[], opts: number[]): Data {
  const [a, b, c, e, f, h] = values,
    tol = tolerances[opts[0]];
  switch (id) {
    case "pfbus":
      return busTypes(opts);
    case "gsflow":
      return iter(
        solveFlow(benchmark({ load: b, gen: c, set: e }), {
          method: "GS",
          alpha: a,
          max: f,
          tol,
        }),
      );
    case "nrflow":
      return iter(
        solveFlow(
          benchmark({
            load: a,
            gen: b,
            set: c,
            demands: opts[2] ? values.slice(6) : undefined,
          }),
          {
            tol,
            max: e,
            limits: opts[1] ? [f / 100, h / 100] : undefined,
          },
        ),
      );
    case "pftwo": {
      const r = solveFlow(twoBus(a, b, c), { max: h, start: e, startAngle: f });
      const x = voltageRoots(a, b, c);
      return iter(
        r,
        <div className="ad-inspect">
          <b>ตรวจรากอิสระ · D = {d(x.d, 7)}</b>
          {x.d < 0 ? (
            <div>ไม่มีรากแรงดันจริงสำหรับโหลดและแหล่งจ่ายชุดนี้</div>
          ) : (
            x.roots.map((v, i) => (
              <div key={i}>
                ราก{!i ? "สูง" : "ต่ำ"} · {phase(v)} pu{" "}
                {r.converged
                  ? " · ต่าง " + sci(mag(sub(v, r.final.v[1]))) + " pu"
                  : ""}
              </div>
            ))
          )}
        </div>,
      );
    }
    case "pfstudy":
      return operating(
        solveFlow(benchmark({ load: a, gen: b, cap: c, open: opts[0] })),
        false,
        e,
        f,
        h,
      );
    case "pftap":
      return operating(solveFlow(benchmark({ tap: a, xt: b, load: c })), true);
    case "pfshift":
      return parallel(values);
    case "pffast": {
      const g = benchmark({ load: a, gen: b, resistance: c }),
        dc = dcFlow(g);
      const r = solveFlow(g, { method: "FD", max: e, tol });
      return iter(
        r,
        <details>
          <summary>เทียบมุมและกำลังกับ DC</summary>
          <Table
            title="มุมไฟฟ้า · องศา"
            heads={["บัส", "AC", "DC"]}
            rows={dc.angles.map((v, i) => [
              i + 1,
              r.converged ? d(degrees(r.final.v[i])) : "—",
              d(v / rad),
            ])}
          />
          <Table
            title="กำลังไหลจาก i ไป j · MW"
            heads={["i–j", "AC", "DC"]}
            rows={g.lines.map((l, i) => [
              tag(l),
              r.result ? pct(r.result.lines[i].from.re) : "—",
              d(dc.mw[i], 2),
            ])}
          />
          <Mat
            a={dc.B}
            title="B′ · ละ R และชันต์"
            rows={["2", "3", "4"]}
            cols={["2", "3", "4"]}
          />
        </details>,
      );
    }
    case "pfcompare":
      return comparison(values, tol);
  }
}
export default function PowerFlow({ id }: { id: FlowLab }) {
  return (
    <div className="z-lab pf-lab">
      <Experiment
        id={id}
        conf={flowConfigs[id]}
        solve={(values, opts) => solve(id, values, opts)}
      />
    </div>
  );
}
