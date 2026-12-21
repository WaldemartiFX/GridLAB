import { useState, type ReactNode } from "react";
import { Experiment, type Data } from "../components/Experiment";
import { economicConfigs } from "../content/chapter-13/labs";
import type { EconomicLab } from "../content/catalog";
import { mag } from "../math/complex";
import { seq } from "../math/matrix";
import * as E from "../simulations/economics";
import * as L from "../simulations/economicLoss";
import { Chart, Diagram, colors, type Point } from "./Chart";
import { Table, Mat, dec as d, rect } from "./NetworkDiagrams";
import "./network.css";
import "./economics.css";

const money = (v: number) =>
  v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const steps = (a: number, b: number, n = 100) =>
  seq(n + 1).map((i) => a + ((b - a) * i) / n);
const values = (row: number[], k = 3) => row.map((x) => d(x, k));
function Head({ title, note }: { title: string; note: string }) {
  return (
    <div className="ad-heading">
      <b>{title}</b>
      <span>{note}</span>
    </div>
  );
}
function Plot({
  rows,
  names,
  x,
  y,
  cursor,
  dots,
}: {
  rows: number[][];
  names: string[];
  x: string;
  y: string;
  cursor?: number;
  dots?: Point[];
}) {
  const ys = rows.flatMap((r) => r.slice(1)),
    low = Math.min(...ys),
    high = Math.max(...ys);
  const pad = Math.max((high - low) * 0.08, high === low ? 0.1 : 1e-8);
  return (
    <Chart
      xUnit={x}
      yUnit={y}
      domain={[rows[0][0], rows[rows.length - 1][0]]}
      range={[low - pad, high + pad]}
      cursor={cursor}
      dots={dots}
      series={names.map((name, i) => ({
        name,
        dash: ["", "7 4", "2 4", "10 3 2 3"][i],
        points: rows.map((r) => [r[0], r[i + 1]] as Point),
      }))}
    />
  );
}
function Walk({
  max,
  first = 0,
  label,
  children,
}: {
  max: number;
  first?: number;
  label: string;
  children: (i: number) => ReactNode;
}) {
  const [selected, set] = useState(first);
  const i = Math.min(selected, max);
  return (
    <>
      <div className="ad-step">
        <div className="row">
          <b>
            {label} {i} / {max}
          </b>
          <div className="ed-buttons">
            <button
              className="chip"
              disabled={i === first}
              onClick={() => set(first)}
            >
              แรก
            </button>
            <button
              className="chip"
              disabled={i === first}
              onClick={() => set(i - 1)}
              aria-label="ย้อนหนึ่งขั้น"
            >
              −
            </button>
            <button
              className="chip"
              aria-label="เลื่อนหนึ่งขั้น"
              disabled={i === max}
              onClick={() => set(i + 1)}
            >
              +
            </button>
            <button
              className="chip"
              disabled={i === max}
              onClick={() => set(max)}
            >
              สุดท้าย
            </button>
          </div>
        </div>
        <input
          type="range"
          min={first}
          max={max}
          value={i}
          aria-label={label}
          onChange={(e) => set(+e.target.value)}
        />
      </div>
      {children(i)}
    </>
  );
}
function costCurve([p, a, b, c]: number[]): Data {
  const u = { a, b, c, min: 100, max: 625 },
    f = (q: number) => E.cost(u, q),
    v = f(p);
  const q = Math.min(625, Math.max(100, Math.sqrt((2 * c) / a)));
  const rows = steps(100, 625, 105).map((x) => [
    x,
    f(x).average!,
    f(x).marginal,
    f(x).hourly,
  ]);
  return {
    figure: (
      <>
        <Head
          title="GENERATOR / 01"
          note={d(p) + " MW · $" + money(v.hourly) + "/h"}
        />
        <Plot
          rows={rows.map((r) => r.slice(0, 3))}
          names={["เฉลี่ย AC", "ส่วนเพิ่ม MC"]}
          x="P · MW"
          y="$/MWh"
          cursor={p}
          dots={[
            [p, v.average!],
            [p, v.marginal],
          ]}
        />
        <Plot
          rows={rows.map((r) => [r[0], r[3]])}
          names={["ต้นทุนรวม f"]}
          x="P · MW"
          y="$/h"
          cursor={p}
          dots={[[p, v.hourly]]}
        />
      </>
    ),
    caption:
      "ค่าต่ำสุดของ AC ในช่วงพิกัดอยู่ที่ " +
      d(q, 2) +
      " MW · เทียบความชัน ณ จุดกับต้นทุนเพิ่มจริงอีก 1 MW",
    values: [
      ["ต้นทุนรวม", v.hourly, "$/h"],
      ["เฉลี่ย", v.average, "$/MWh"],
      ["ส่วนเพิ่ม", v.marginal, "$/MWh"],
      ["เพิ่มจริง 1 MW", f(p + 1).hourly - v.hourly, "$/h"],
      ["จุด AC ต่ำสุด", q, "MW"],
      ["AC ต่ำสุด", f(q).average, "$/MWh"],
    ],
    trace: {
      columns: ["P_MW", "AC_USD_MWh", "MC_USD_MWh", "cost_USD_h"],
      rows: () => rows,
    },
  };
}
function plant([load, b, max]: number[]): Data {
  const units = [E.pair[0], { ...E.pair[1], b, max }];
  const at = (p: number) => E.dispatch(units, p),
    s = at(load);
  const breaks = units
    .flatMap((u) => [u.min, u.max].map((p) => u.a * p + u.b))
    .map((l) =>
      E.sum(
        units.map((u) => Math.min(u.max, Math.max(u.min, (l - u.b) / u.a))),
      ),
    );
  const points = [...new Set([...steps(200, 625 + max), ...breaks, load])].sort(
    (a, b) => a - b,
  );
  const rows = points.map((x) => {
    const r = at(x);
    return [x, ...r.p, r.lambda, r.hourly];
  });
  const equal =
    load / 2 <= max
      ? E.sum(units.map((u) => E.cost(u, load / 2).hourly))
      : null;
  return {
    figure: (
      <>
        <Head
          title="ECONOMIC DISPATCH"
          note={"λ = " + d(s.lambda) + " $/MWh"}
        />
        <Plot
          rows={rows.map((r) => r.slice(0, 3))}
          names={["G1", "G2"]}
          x="โหลด · MW"
          y="ผลิต · MW"
          cursor={load}
          dots={s.p.map((p) => [load, p])}
        />
        <Table
          title="จุดเดินเครื่อง"
          heads={["เครื่อง", "P · MW", "MC · $/MWh", "สถานะ"]}
          rows={units.map((u, i) => [
            "G" + (i + 1),
            d(s.p[i], 3),
            d(s.costs[i].marginal),
            s.p[i] <= u.min + 1e-7
              ? "MIN"
              : s.p[i] >= u.max - 1e-7
                ? "MAX"
                : "อิสระ",
          ])}
        />
        <Plot
          rows={rows.map((r) => [r[0], r[3]])}
          names={["λ โรงไฟฟ้า"]}
          x="โหลด · MW"
          y="$/MWh"
          cursor={load}
          dots={[[load, s.lambda]]}
        />
      </>
    ),
    caption:
      equal === null
        ? "แบ่งเท่ากันไม่ได้เพราะ G2 จะเกินพิกัด"
        : "เทียบแผนแบ่งเท่ากันที่ " +
          d(load / 2, 2) +
          " MW ต่อเครื่อง · $" +
          money(equal) +
          "/h",
    values: [
      ["G1", s.p[0], "MW"],
      ["G2", s.p[1], "MW"],
      ["λ", s.lambda, "$/MWh"],
      ["ต้นทุน", s.hourly, "$/h"],
      ["ประหยัดจากแบ่งเท่า", equal === null ? null : equal - s.hourly, "$/h"],
      ["ผลต่างสมดุล", s.residual, "MW"],
    ],
    trace: {
      columns: ["load_MW", "P1_MW", "P2_MW", "lambda_USD_MWh", "USD_h"],
      rows: () => rows,
    },
  };
}
function penalty([x, y, a, b]: number[]): Data {
  const at = (p: number, q: number) => L.localFactors(p, q, a * 1e-6, b * 1e-6),
    s = at(x, y);
  const rows = steps(100, 625, 105).map((p) => [p, ...at(p, p).price]);
  const diff = s.price[0] - s.price[1];
  const can = diff > 0 ? x > 100 && y < 625 : y > 100 && x < 625;
  return {
    figure: (
      <>
        <Head title="DELIVERED COST" note={d(s.delivered, 2) + " MW"} />
        <Plot
          rows={rows}
          names={["L₁ MC₁", "L₂ MC₂"]}
          x="Pᵢ · MW"
          y="$/MWh"
          dots={[
            [x, s.price[0]],
            [y, s.price[1]],
          ]}
        />
        <Table
          title="ต้นทุนต่อ MWh ที่ส่งถึงโหลด"
          heads={["เครื่อง", "∂PL/∂P", "L", "หน้าเครื่อง", "ปลายทาง"]}
          rows={s.price.map((v, i) => [
            "G" + (i + 1),
            ...values([s.gradient[i], s.factors[i], s.marginal[i], v], 5),
          ])}
        />
      </>
    ),
    caption:
      Math.abs(diff) < 1e-8
        ? "ต้นทุนส่วนเพิ่มที่ปลายทางเท่ากัน"
        : !can
          ? "ทิศปรับเพื่อลดต้นทุนติดขอบกำลังผลิต"
          : "หากคงโหลดปลายทาง ลองเพิ่ม G" +
            (diff > 0 ? 2 : 1) +
            " และลดอีกเครื่องตามกำลังที่ส่งถึงจริง",
    values: [
      ["การสูญเสีย", s.mw, "MW"],
      ["ส่งถึงโหลด", s.delivered, "MW"],
      ["L₁", s.factors[0]],
      ["L₂", s.factors[1]],
      ["ต้นทุนส่ง G1", s.price[0], "$/MWh"],
      ["ต้นทุนส่ง G2", s.price[1], "$/MWh"],
    ],
    trace: { columns: ["P_MW", "G1_USD_MWh", "G2_USD_MWh"], rows: () => rows },
  };
}
function grid(v: number[], transform: boolean): Data {
  const [level, gen, share] = v,
    s = L.lossNetwork(level, gen, share);
  const [x, y] = s.p,
    old = L.losses(x, y),
    updated = L.losses(x, y, s.B);
  const extraColumns = Object.fromEntries(
    s.B.flatMap((r, i) => r.map((x, j) => ["Bpu_" + (i + 1) + (j + 1), x])),
  );
  const line = (
    <>
      <Head title="4 BUS / AC" note={"100 MVA · " + d(5 * level) + " MW"} />
      <Diagram
        label="G1 และ G2 ต่างมีสายส่งไปบัสโหลด 3 และ 4 แสดงกำลังจริง MW"
        box="0 0 310 115"
      >
        <path
          d="M93 23H217L93 92H217L93 23"
          fill="none"
          stroke="#77a5c7"
          strokeWidth="2"
        />
        {[x, y, (5 * level * share) / 100, 5 * level * (1 - share / 100)].map(
          (p, i) => {
            const left = i < 2,
              Y = i % 2 ? 92 : 23,
              X = left ? 93 : 217,
              col = colors[+!left];
            return (
              <g key={i}>
                <rect
                  x={X - 4}
                  y={Y - 15}
                  width="8"
                  height="30"
                  rx="2"
                  fill={col}
                />
                <text
                  x={left ? 42 : 268}
                  y={Y - 4}
                  textAnchor="middle"
                  fill={col}
                >
                  {(left ? "G" : "D") + (i + 1)}
                </text>
                <text x={left ? 42 : 268} y={Y + 13} textAnchor="middle">
                  {d(p, 2)}
                </text>
              </g>
            );
          },
        )}
        <rect x="134" y="46" width="42" height="22" rx="5" fill="#12304b" />
        <text x="155" y="62" textAnchor="middle">
          MW
        </text>
      </Diagram>
    </>
  );
  if (transform)
    return {
      figure: (
        <>
          {line}
          <Table
            title="กระแสฉีดและค่าที่คำนวณคืน · pu"
            heads={["บัส", "I", "C I′"]}
            rows={s.currents.map((z, i) => [i + 1, rect(z), rect(s.iBack[i])])}
          />
          <div className="ad-inspect">
            Iᴅ = {rect(s.id)} pu
            <br />
            d₃ = {rect(s.d[0], 6)} · d₄ = {rect(s.d[1], 6)}
            <br />
            t₁ = {rect(s.t[0])} · t₂ = {rect(s.t[1])}
            <br />
            Iₙ⁰ = {rect(s.noLoad, 6)} pu
          </div>
          <Mat title="C = C₁ C₂" a={s.C} cols={["1", "2", "n"]} />
          <details>
            <summary>ดู C₁ และ C₂</summary>
            <Mat title="C₁ · กระจายโหลด" a={s.C1} cols={["1", "2", "D"]} />
            <Mat
              title="C₂ · เปลี่ยนจุดอ้างอิง"
              a={s.C2}
              rows={["1", "2", "D"]}
              cols={["1", "2", "n"]}
            />
          </details>
        </>
      ),
      caption: "ผลต่างใกล้ศูนย์ตรวจทั้งการสร้างกระแสเดิมและการรักษากำลังเชิงซ้อน",
      values: [
        ["Re d₃", s.d[0].re, "pu"],
        ["Im d₃", s.d[0].im, "pu"],
        ["|Iᴅ|", mag(s.id), "pu"],
        ["|Iₙ⁰|", mag(s.noLoad), "pu"],
        ["max |ΔI|", s.errI, "pu"],
        ["|ΔS|", s.errS, "pu"],
      ],
      extraColumns: Object.fromEntries(
        s.C.flatMap((r, i) =>
          r.flatMap((z, j) => [
            ["C" + (i + 1) + (j + 1) + "_re", z.re],
            ["C" + (i + 1) + (j + 1) + "_im", z.im],
          ]),
        ),
      ),
    };
  return {
    figure: (
      <>
        {line}
        <Table
          title="ตรวจการสูญเสีย · MW"
          heads={["วิธี", "PL", "ผลต่างจาก AC"]}
          rows={[
            ["AC · ΣI²R", d(s.heat, 6), "—"],
            ["B ใหม่", d(updated.mw, 6), d(updated.mw - s.heat, 6)],
            ["B ฐาน", d(old.mw, 6), d(old.mw - s.heat, 6)],
          ]}
        />
        <Table
          title="B ขยาย ณ จุดนี้ · คูณค่าที่เห็นด้วย 10⁻³"
          heads={["pu", "P₁", "P₂", "1"]}
          rows={s.B.map((r, i) => [
            ["P₁", "P₂", "1"][i],
            ...values(
              r.map((x) => x * 1000),
              6,
            ),
          ])}
        />
        <details>
          <summary>เทียบ B ฐานและดูแรงดัน</summary>
          <Table
            title="B จากหน้า 551 · ×10⁻³"
            heads={["pu", "P₁", "P₂", "1"]}
            rows={L.bookB.map((r, i) => [
              ["P₁", "P₂", "1"][i],
              ...values(
                r.map((x) => x * 1000),
                6,
              ),
            ])}
          />
          <Table
            title="Power flow"
            heads={["บัส", "V · pu", "I · pu"]}
            rows={s.v.map((z, i) => [i + 1, rect(z), rect(s.currents[i])])}
          />
        </details>
      </>
    ),
    caption:
      "B ใหม่ใช้แรงดันและกระแสของจุดนี้ ส่วน B ฐานตรึงไว้ที่กรณี 100% และ G2 = 318 MW",
    values: [
      ["G1 · Slack", x, "MW"],
      ["G2 · PV", y, "MW"],
      ["AC", s.heat, "MW"],
      ["B ใหม่", updated.mw, "MW"],
      ["B ฐาน", old.mw, "MW"],
      ["คลาดเคลื่อน B ฐาน", 100 * (old.mw / s.heat - 1), "%"],
    ],
    extraColumns,
  };
}
function lambda([load, factor, seed]: number[], compare: boolean): Data {
  const {
    result: r,
    history,
    equal,
    saving,
  } = L.economicLoss(load, factor, seed);
  if (compare) {
    const ideal = E.dispatch(E.pair, load),
      [x, y] = ideal.p;
    const loss = L.losses(
      x,
      y,
      L.bookB.map((row) => row.map((z) => z * factor)),
    );
    const rows = [
      [r.x, r.y, r.mw, r.delivered, r.hourly],
      [equal.x, equal.y, equal.mw, equal.delivered, equal.hourly],
      [x, y, loss.mw, loss.delivered, ideal.hourly],
    ];
    const names = ["ED รวม PL", "แบ่งเท่าชดเชย PL", "ED ละเลย PL"];
    return {
      figure: (
        <>
          <Head title="SAME DEMAND" note={d(load) + " MW"} />
          <div className="ed-bars">
            {rows.map(([p, q, , net], i) => (
              <div key={i}>
                <div>
                  {names[i]} · ถึงโหลด {d(net, 2)} MW
                </div>
                <div className="ed-track">
                  {[p, q].map((v, j) => (
                    <div
                      key={j}
                      style={{
                        width:
                          (100 * v) / Math.max(r.x + r.y, 2 * equal.x, load) +
                          "%",
                        background: colors[j],
                      }}
                    />
                  ))}
                </div>
                <small>
                  G1 {d(p, 2)} + G2 {d(q, 2)} MW
                </small>
              </div>
            ))}
          </div>
          <Table
            title="ต้นทุนและกำลังที่ขาด"
            heads={["แผน", "PL · MW", "ขาด · MW", "$/h"]}
            rows={rows.map((a, i) => [
              names[i],
              d(a[2], 3),
              i === 2 ? d(a[2], 3) : "0",
              money(a[4]),
            ])}
          />
        </>
      ),
      caption:
        "เทียบค่าใช้จ่ายสองแถวแรกเท่านั้น แถวสุดท้ายผลิตเท่าโหลดโดยยังไม่ได้บวกการสูญเสีย",
      values: [
        ["ED รวม PL", r.hourly, "$/h"],
        ["แบ่งเท่ารวม PL", equal.hourly, "$/h"],
        ["ประหยัด", saving, "$/h"],
        ["ส่งขาดถ้าไม่ชดเชย", loss.mw, "MW"],
        ["λ ส่งถึง", r.lambda, "$/MWh"],
        ["PL เมื่อทำ ED", r.mw, "MW"],
      ],
      trace: {
        columns: [
          "plan_1_ED_2_equal_3_ignore",
          "G1_MW",
          "G2_MW",
          "loss_MW",
          "received_MW",
          "USD_h",
        ],
        rows: () => rows.map((a, i) => [i + 1, ...a]),
      },
    };
  }
  const rows = history.map((s, i) => [
    i + 1,
    s.lambda,
    s.x,
    s.y,
    s.mw,
    s.residual,
  ]);
  return {
    figure: (
      <>
        <Head title="LAMBDA ITERATION" note={"เป้าหมาย " + d(load) + " MW"} />
        <Walk
          key={rows.length + "-" + load + "-" + seed + "-" + factor}
          first={1}
          max={rows.length}
          label="รอบคำนวณ"
        >
          {(n) => {
            const s = history[n - 1];
            return (
              <>
                {rows.length > 1 && (
                  <Plot
                    rows={rows.map((row) => [row[0], row[5]])}
                    names={["โหลด + PL − ผลิต"]}
                    x="รอบ"
                    y="r · MW"
                    cursor={n}
                    dots={[[n, s.residual]]}
                  />
                )}
                <div className="ad-inspect">
                  λ = {d(s.lambda, 7)} $/MWh
                  <br />
                  G1 + G2 − PL = {d(s.x, 4)} + {d(s.y, 4)} − {d(s.mw, 4)}
                  <br />
                  ส่งถึง {d(s.delivered, 6)} MW · r = {d(s.residual, 7)} MW
                  <br />
                  <b>
                    {n === rows.length
                      ? "ผ่านเกณฑ์"
                      : s.residual > 0
                        ? "กำลังขาด · เพิ่ม λ"
                        : "กำลังเกิน · ลด λ"}
                  </b>
                </div>
                <Table
                  title={"ผลรอบ " + n + " · ต้นทุน $/MWh"}
                  heads={["เครื่อง", "P · MW", "MC", "L", "L × MC"]}
                  rows={s.price.map((p, i) => [
                    "G" + (i + 1),
                    ...values(
                      [i ? s.y : s.x, s.costs[i].marginal, s.factors[i], p],
                      5,
                    ),
                  ])}
                />
              </>
            );
          }}
        </Walk>
      </>
    ),
    caption: "ค่าด้านล่างและผลที่ปักเป็นคำตอบรอบสุดท้าย · CSV เก็บทุกรอบ",
    values: [
      ["G1", r.x, "MW"],
      ["G2", r.y, "MW"],
      ["สูญเสีย", r.mw, "MW"],
      ["λ สุดท้าย", r.lambda, "$/MWh"],
      ["ต้นทุน", r.hourly, "$/h"],
      ["|r|", Math.abs(r.residual), "MW"],
    ],
    trace: {
      columns: [
        "k",
        "lambda_USD_MWh",
        "G1_MW",
        "G2_MW",
        "loss_MW",
        "residual_MW",
      ],
      rows: () => rows,
    },
  };
}
function governors([load, a, b]: number[], f: number): Data {
  const s = E.droop(load, f, [600, 500], [a, b]),
    initial = [400, 300],
    p = initial.map((x, i) => x + s.p[i]),
    after = [400 + load, 300];

  return {
    figure: (
      <>
        <Head title="PRIMARY CONTROL" note={d(s.hz, 4) + " Hz"} />
        <Chart
          xUnit="P · MW"
          yUnit="f · Hz"
          domain={[0, 600]}
          range={[f - 3, f + 4.2]}
          series={["G1", "G2"].map((name, i) => ({
            name,
            dash: i ? "6 4" : "",
            points: steps(0, i ? 500 : 600).map(
              (x) => [x, f - (x - initial[i]) / s.response[i]] as Point,
            ),
          }))}
          dots={p.map((x) => [x, s.hz])}
        />
        <Table
          title="จุดสมดุล · MW"
          heads={["ช่วง", "G1", "G2", "Hz"]}
          rows={[
            ["เดิม", ...initial, f],
            ["Governor", ...values(p), d(s.hz)],
            ["ปรับ G1", ...after, f],
          ]}
        />
      </>
    ),
    caption:
      "จุดบนกราฟคือสมดุลหลัง governor ทำงาน เมื่อเลื่อนจุดตั้ง G1 ให้รับโหลดเพิ่มทั้งหมด G2 จะกลับไปค่าเดิม",
    values: [
      ["Δf", s.df, "Hz"],
      ["ความถี่", s.hz, "Hz"],
      ["G1 เพิ่ม", s.p[0], "MW"],
      ["G2 เพิ่ม", s.p[1], "MW"],
      ["K₁", s.response[0], "MW/Hz"],
      ["K₂", s.response[1], "MW/Hz"],
    ],
    extraColumns: { G1_final_MW: after[0], G2_final_MW: after[1] },
  };
}
function control([trip, g, bias]: number[], area: number): Data {
  const run = E.areaControl(trip, g, bias, area),
    s = run[0],
    last = run[20],
    letters = ["A", "B", "C"];
  return {
    figure: (
      <>
        <Head
          title="TIE-LINE BIAS"
          note={"พื้นที่ " + letters[area] + " · −" + d(trip) + " MW"}
        />
        <Walk key={[trip, g, bias, area].join()} label="รอบ AGC" max={20}>
          {(k) => {
            const a = run[k];
            return (
              <>
                <Plot
                  rows={run.map((t) => [t.k, ...t.ace])}
                  names={letters.map((x) => "ACE " + x)}
                  x="รอบ AGC"
                  y="MW"
                  cursor={k}
                  dots={a.ace.map((v) => [k, v])}
                />
                <div className="ad-inspect">
                  <b>
                    รอบ {k} · {d(60 + a.df, 7)} Hz
                  </b>
                  <br />
                  Δf = {d(a.df * 1000, 5)} mHz · ผลรวม Δส่งออก ={" "}
                  {d(E.sum(a.net), 6)} MW
                </div>
                <Table
                  title="กำลังที่สมดุลแต่ละรอบ · MW"
                  heads={["เขต", "ACE", "Δส่งออก", "ส่งออก", "รับเพิ่ม¹", "คำสั่ง u"]}
                  rows={letters.map((x, i) => [
                    x,
                    ...values(
                      [
                        a.ace[i],
                        a.net[i],
                        a.interchange[i],
                        a.raised[i],
                        a.reference[i],
                      ],
                      3,
                    ),
                  ])}
                />
                <small>
                  ¹ กำลังเพิ่มจากเครื่องที่ยังเดินอยู่ รวมคำสั่ง u และการตอบสนอง droop ·
                  ค่าลบในช่องส่งออกหมายถึงนำเข้า
                </small>
              </>
            );
          }}
        </Walk>
      </>
    ),
    caption: "ตัวเลขด้านล่างแสดงรอบ 0 และ 20 · รอบเป็นลำดับการปรับจุดตั้ง ไม่ใช่เวลาจริง",
    values: [
      ["Δf เริ่ม", s.df * 1000, "mHz"],
      ...s.ace.map(
        (v, i) =>
          ["ACE " + letters[i] + " เริ่ม", v, "MW"] as [string, number, string],
      ),
      ["Δf รอบ 20", last.df * 1000, "mHz"],
      ["max |ACE| รอบ 20", Math.max(...last.ace.map(Math.abs)), "MW"],
    ],
    trace: {
      columns: [
        "round",
        "delta_Hz",
        ...["ACE", "export", "raised", "command"].flatMap((z) =>
          letters.map((x) => z + "_" + x + "_MW"),
        ),
      ],
      rows: () =>
        run.map((t) => [
          t.k,
          t.df,
          ...t.ace,
          ...t.interchange,
          ...t.raised,
          ...t.reference,
        ]),
    },
  };
}
function choices([load, reserve]: number[], out: boolean): Data {
  const states = E.candidates(load, reserve, out),
    available = states
      .filter((x) => x.ed)
      .sort((a, b) => a.production! - b.production!),
    best = available[0];
  if (!best)
    throw Error(
      "ไม่มีชุดเครื่องที่จ่ายโหลดพร้อมสำรองได้ ลองลดโหลดหรือสำรอง หรือนำ G4 กลับเข้าระบบ",
    );
  return {
    figure: (
      <>
        <Head title="FEASIBLE SET" note={"ถูกสุด · " + best.name} />
        <Table
          title="กำลังผลิตที่จัดสรร · MW"
          heads={["ชุด", "G1", "G2", "G3", "G4", "สูงสุด"]}
          rows={states.map((s) => [
            s.name,
            ...s.p.map((p, i) =>
              !s.on.includes(i) ? "ปิด" : s.ed ? d(p, 2) : "—",
            ),
            s.max,
          ])}
        />
        <Table
          title="ตรวจโหลดและสำรอง"
          heads={["ชุด", "ต่ำสุด MW", "เหลือ MW", "ต้นทุน 4 h · $"]}
          rows={states.map((s) => [
            s.name,
            s.min,
            s.max - load,
            s.reason || money(s.production!),
          ])}
        />
        <details>
          <summary>พิกัดและสัมประสิทธิ์ต้นทุน</summary>
          <Table
            title="ตาราง 13.5 · P หน่วย MW"
            heads={["ชุดผลิต", "ต่ำสุด", "สูงสุด", "a", "b", "c"]}
            rows={E.fleet.map((u, i) => [
              "G" + (i + 1),
              u.min,
              u.max,
              u.a,
              u.b,
              u.c,
            ])}
          />
        </details>
      </>
    ),
    caption:
      "ชุด " +
      best.name +
      " เดินเครื่อง " +
      best.on.map((i) => "G" + (i + 1)).join(" + ") +
      " · เปรียบเทียบเฉพาะต้นทุนผลิต ยังไม่รวมค่าเปลี่ยนสถานะ",
    values: [
      ["ผ่านเงื่อนไข", available.length, "ชุด"],
      ["ต้นทุนต่ำสุด", best.production, "$"],
      ["λ ชุดที่เลือก", best.ed!.lambda, "$/MWh"],
      ["กำลังสำรองจริง", best.max - load, "MW"],
    ],
    trace: {
      columns: ["state", "G1_MW", "G2_MW", "G3_MW", "G4_MW", "cost_USD"],
      rows: () =>
        available.map((x) => [Number(x.name.slice(1)), ...x.p, x.production!]),
    },
  };
}
function schedule(
  [start, stop, reserve, ...mid]: number[],
  out: boolean,
): Data {
  const loads = [1100, ...mid, 1100],
    r = E.commitment(loads, start, stop, reserve, out);
  const reference = loads.every((x) => E.daily.includes(x))
    ? E.commitment(loads, start, stop, reserve, out, true)
    : null;
  const path = (xs: { name: string }[]) => xs.map((s) => s.name).join(" → ");
  const rows = r.path.map((s, k) => [
    k + 1,
    loads[k],
    Number(s.name.slice(1)),
    ...s.p,
    s.production!,
    s.change,
    s.total,
  ]);
  return {
    figure: (
      <>
        <Head title="24 H / UNIT COMMITMENT" note={"$" + money(r.total)} />
        <div className="ed-plan">
          <b>ช่วง</b>
          {r.path.map((s, k) => (
            <span key={k}>{k + 1}</span>
          ))}
          {E.fleet.map((_, i) => [
            <b key={"g" + i}>G{i + 1}</b>,
            ...r.path.map((s, k) => (
              <span key={i + "-" + k} className={s.on.includes(i) ? "on" : ""}>
                {s.on.includes(i) ? "ON" : "–"}
              </span>
            )),
          ])}
          <b>ชุด</b>
          {r.path.map((s, k) => (
            <span key={k}>{s.name}</span>
          ))}
        </div>
        <small>เริ่ม 00.00 น. ช่วงละ 4 ชั่วโมง · ขีดหมายถึงปิดเครื่อง</small>
        <Table
          title="แผนต้นทุนต่ำสุด · กำลังผลิต MW"
          heads={["ช่วง", "โหลด", "G1", "G2", "G3", "G4", "ผลิต $", "เปลี่ยนชุด $"]}
          rows={r.path.map((s, k) => [
            k + 1,
            loads[k],
            ...values(s.p, 2),
            money(s.production!),
            money(s.change),
          ])}
        />
        <div className="ad-inspect">
          <b>แก้ ED ใหม่ทุกช่วง</b>
          <br />
          {path(r.path)}
          <br />$ {money(r.total)}
          <br />
          เลือกถูกสุดทีละช่วงรวมค่าเปลี่ยนชุด
          <br />
          {path(r.greedy)}
          <br />$ {money(r.greedyTotal)}
        </div>
        {reference ? (
          <div className="ad-inspect">
            <b>คำนวณซ้ำด้วยต้นทุนจากตาราง 13.6</b>
            <br />
            {path(reference.path)}
            <br />$ {money(reference.total)}
            <br />
            ที่ 1600 MW ค่า x1 ในตารางคือ $70,908 ส่วนสมการ (13.1) ให้
            {" $" + money(E.candidates(1600)[0].production!)}{" "}
            จึงอาจเลือกเส้นทางต่างกัน
          </div>
        ) : (
          <small>
            ไม่มีค่าตาราง 13.6 ครบสำหรับโหลดที่เลือก จึงแสดงเฉพาะผลที่แก้ ED ใหม่
          </small>
        )}
        <details>
          <summary>ดูต้นทุนสะสมย้อนหลัง 6 ช่วง</summary>
          <Table
            title="Fᵢ(k) · $ จากช่วง k จนจบวัน และชุดถัดไป"
            heads={["k", "ชุด", "ต้นทุนผลิต", "ไปชุด", "รวมถึงสิ้นวัน"]}
            rows={r.layers
              .slice()
              .reverse()
              .flatMap((layer, h) =>
                layer.map((s) => [
                  6 - h,
                  s.name,
                  money(s.production!),
                  E.states[s.next]?.name ?? "จบ",
                  money(s.total),
                ]),
              )}
          />
        </details>
      </>
    ),
    caption:
      "ค่าเริ่มและหยุดอยู่ในช่วงที่ออกจากชุดเดิม ค่าใช้จ่ายแสดงถึงเซนต์ในตารางก่อนปัดเพื่อสรุปด้านล่าง",
    values: [
      ["ต้นทุนรายวัน", r.total / 1000, "พัน $"],
      ["ผลิต", r.production / 1000, "พัน $"],
      ["เปลี่ยนชุด", r.changes, "$"],
      ["ประหยัดเทียบรายช่วง", r.greedyTotal - r.total, "$"],
      ["ทางเชื่อมที่ตรวจ", r.arcs],
      ["พลังงาน", 4 * E.sum(loads), "MWh"],
    ],
    extraColumns: {
      total_USD: r.total,
      greedy_USD: r.greedyTotal,
      table_USD: reference?.total ?? "N/A",
    },
    trace: {
      columns: [
        "stage",
        "load_MW",
        "state",
        "G1_MW",
        "G2_MW",
        "G3_MW",
        "G4_MW",
        "production_USD",
        "transition_USD",
        "remaining_USD",
      ],
      rows: () => rows,
    },
  };
}
function solve(id: EconomicLab, v: number[], o: number[]): Data {
  switch (id) {
    case "edplant":
      return plant(v);
    case "edcost":
      return costCurve(v);
    case "edpenalty":
      return penalty(v);
    case "edloss":
    case "edtransform":
      return grid(v, id === "edtransform");
    case "edlambda":
    case "edcompare":
      return lambda(v, id === "edcompare");
    case "eddroop":
      return governors(v, o[0] ? 50 : 60);
    case "edagc":
      return control(v, o[0]);
    case "edstates":
      return choices(v, !!o[0]);
    case "edcommit":
      return schedule(v, !!o[0]);
  }
}
export default function Economics({ id }: { id: EconomicLab }) {
  return (
    <div className="ed-lab">
      <Experiment
        id={id}
        conf={economicConfigs[id]}
        solve={(v, o) => solve(id, v, o)}
      />
    </div>
  );
}
