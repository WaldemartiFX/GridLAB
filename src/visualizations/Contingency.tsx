import { Experiment, type Data } from "../components/Experiment";
import type { ContingencyLab } from "../content/catalog";
import { contingencyConfigs } from "../content/chapter-14/labs";
import { mag, sub, add, mul, c } from "../math/complex";
import {
  switching,
  piecewise,
  ward,
  fiveBus,
  evaluateCase,
  screen,
  relief,
  dcShift,
  factors,
} from "../simulations/contingency";
import { branches, branchNames } from "../simulations/contingencyData";
import { Mat, Table, dec as d, rect, phase } from "./NetworkDiagrams";
import { Chart, Diagram, colors, type Point } from "./Chart";
import "./network.css";
import "./contingency.css";
const [mint, amber, blue, pink] = colors;
const positions: Point[] = [
  [61, 210],
  [61, 113],
  [61, 16],
  [299, 210],
  [299, 113],
];
type Run = ReturnType<typeof evaluateCase>;
const name = (i: number) => branchNames[i];
function Network({
  run,
  focus,
  rating,
}: {
  run: Run;
  focus?: number;
  rating?: number;
}) {
  return (
    <>
      <div className="ad-heading">
        <span>AC · MW</span>
        <span>100 MVA BASE</span>
      </div>
      <Diagram
        label="แผนภาพเส้นเดียว 5 บัส ลูกศรแสดงทิศกำลังจริง เส้นประคือสายที่ปลด"
        box="0 0 360 226"
      >
        {run.branch.map(({ m, n, on, mw, k, mva }) => {
          const [x, y] = positions[m - 1],
            [u, v] = positions[n - 1],
            vertical = x === u;
          const hot = rating !== undefined && mva > rating + 1e-8;
          const color = !on ? amber : hot ? pink : k === focus ? mint : blue;
          const alpha =
            (Math.atan2(v - y, u - x) * 180) / Math.PI + (mw < 0 ? 180 : 0);
          const midX = (x + u) / 2,
            midY = (y + v) / 2;
          const tx = vertical ? x + (x < 100 ? -32 : 32) : midX;
          return (
            <g key={k}>
              <line
                x1={x}
                y1={y}
                x2={u}
                y2={v}
                stroke={color}
                strokeDasharray={on ? undefined : "5 5"}
                strokeWidth={hot || k === focus ? 3.5 : 1.8}
              />
              {on && Math.abs(mw) > 0.0001 ? (
                <path
                  d="M-6 -5L6 0L-6 5Z"
                  transform={
                    "translate(" +
                    (0.74 * x + 0.26 * u) +
                    " " +
                    (0.74 * y + 0.26 * v) +
                    ") rotate(" +
                    alpha +
                    ")"
                  }
                  fill={color}
                />
              ) : (
                !on && (
                  <path
                    d="M-5 -5L5 5M-5 5L5 -5"
                    stroke={color}
                    strokeWidth="2.5"
                    transform={"translate(" + midX + " " + midY + ")"}
                  />
                )
              )}
              <rect
                x={tx - 27}
                y={midY - 11}
                width="54"
                height="22"
                rx="5"
                fill={on ? "#102c43" : "#412f23"}
              />
              <text
                x={tx}
                y={midY + 4}
                textAnchor="middle"
                fill={color}
                fontSize="12"
              >
                {on ? (hot ? "! " : "") + Math.abs(mw).toFixed(1) : "OPEN"}
              </text>
            </g>
          );
        })}
        {positions.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="13" fill="#143852" stroke="#cde5ff" />
            <text x={x} y={y + 4} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        ))}
      </Diagram>
      <small>
        ลูกศรบอกทิศ P จริง · ตารางใช้เครื่องหมายตามทิศที่หัวแถว
        {rating !== undefined ? " · ! เกินพิกัด MVA" : ""}
      </small>
    </>
  );
}
function Voltages({ run }: { run: Run }) {
  return (
    <details>
      <summary>แรงดันบัส AC และมุม DC</summary>
      <Table
        title="ก่อนและหลังเหตุ · pu ∠ องศา"
        heads={["บัส", "AC ก่อน", "AC หลัง", "δ DC หลัง (rad)"]}
        rows={run.after.v.map((z, i) => [
          i + 1,
          phase(run.before.v[i]),
          phase(z),
          d(run.dc.angles[i]),
        ])}
      />
    </details>
  );
}

function connection(v: number[], o: number[], tie: boolean): Data {
  const s = tie ? piecewise(...v) : switching(v[0], v[1], v[2], !!o[1], !!o[0]);
  const labels = tie ? ["4→6", "4→7", "5→7"] : ["2→5", "4→5"];
  const peak = Math.max(...s.delta.map(mag));
  return {
    figure: (
      <>
        <div className="ad-heading">
          <span>{tie ? "I → II" : o[0] ? "REMOVE · −jX" : "ADD · +jX"}</span>
          <span>
            LOOP · {labels.length} × {labels.length}
          </span>
        </div>
        <Table
          title="แรงดันขณะยังไม่สับสาย → กระแสในวงรอบ"
          heads={["ขั้ว", "A V ก่อน (pu)", "I ชดเชย (pu)"]}
          rows={labels.map((l, i) => [
            l,
            rect(s.drop[i], 6),
            rect(s.currents[i], 6),
          ])}
        />
        <Mat
          title="Z วงรอบ · pu"
          symbol="Z"
          rows={labels}
          cols={labels}
          a={s.loop}
        />
        <Table
          title="ผลที่แต่ละบัส · pu"
          heads={["บัส", "ΔV", "|V| ก่อน", "|V| หลัง"]}
          rows={s.v.map((z, i) => [
            i + 1,
            rect(s.delta[i], 6),
            d(mag(s.base[i])),
            d(mag(z)),
          ])}
        />
      </>
    ),
    caption:
      (tie
        ? "สาย a และ b ใช้บัส 4 ร่วมกัน ส่วน b และ c ใช้บัส 7 ร่วมกัน"
        : o[0]
          ? "I ชดเชยเป็นกระแสในสาขาลบสมมติ กระแสจริงในสองสายที่เปิดเป็นศูนย์"
          : "โจทย์ น. 598 และวิธีทำ น. 599 ใช้ V₂ กับ V₅ สลับกัน") +
      " · ตรวจผลกับ Ybus ที่สร้างใหม่",
    values: [
      ...s.currents.map((z, i): [string, number, string] => [
        "|I| " + labels[i],
        mag(z),
        "pu",
      ]),
      ["max |ΔV|", peak, "pu"],
      ["κ∞ วงรอบ", s.condition],
      ["ต่างจาก Ybus", s.error, "pu"],
    ],
    trace: {
      columns: ["bus", "V0_re", "V0_im", "dV_re", "dV_im", "V1_re", "V1_im"],
      rows: () =>
        s.v.map((z, i) => [
          i + 1,
          s.base[i].re,
          s.base[i].im,
          s.delta[i].re,
          s.delta[i].im,
          z.re,
          z.im,
        ]),
    },
  };
}
function reduction(v: number[]): Data {
  const s = ward(...v),
    n = s.ids.length;
  return {
    figure: (
      <>
        <div className="ad-heading">
          <span>
            WARD · {9} → {n} BUS
          </span>
          <span>
            Y′ · {n} × {n}
          </span>
        </div>
        <div className="ct-nodes">
          {s.original.map((_, i) => (
            <span key={i} className={i < n ? "" : "ct-off"}>
              {i + 1}
            </span>
          ))}
        </div>
        <small>บัสที่ขีดฆ่าถูกกำจัดจากขวาไปซ้าย</small>
        <Table
          title="ผลการกำจัดทีละบัส"
          heads={["ตัดบัส", "พิวอต", "I ก่อนตัด (pu)"]}
          rows={s.history.map(({ p, ids, I, Y }) => [
            ids[p],
            rect(Y[p][p], 6),
            rect(I[p], 6),
          ])}
        />
        <Table
          title="กระแสฉีดที่เก็บไว้และแรงดัน · pu"
          heads={["บัส", "I เดิม", "I′", "V′"]}
          rows={s.ids.map((id, i) => [
            id,
            rect(s.original[i]),
            rect(s.I[i], 6),
            rect(s.v[i]),
          ])}
        />
        <Mat
          title="ส่วนท้ายของ Y′ · 3 บัสสุดท้าย (pu)"
          rows={s.ids.slice(-3).map(String)}
          cols={s.ids.slice(-3).map(String)}
          a={s.Y.slice(-3).map((r) => r.slice(-3))}
        />
        <details>
          <summary>ดูเมทริกซ์ Y′ ทั้งระบบ</summary>
          <Mat title="แอดมิตแตนซ์หลังลดรูป · pu" a={s.Y} />
        </details>
      </>
    ),
    caption:
      "ตรวจแรงดันหลังแทนกลับครบเก้าบัส และเทียบอินเวอร์ส Y′ กับบล็อกของ Zbus เดิมโดยใช้บัสชุดเดียวกัน",
    values: [
      ["บัสที่เหลือ", n],
      ["Im Y′₄₅", s.Y[3][4].im, "pu"],
      ["|I′₅|", mag(s.I[4]), "pu"],
      ["max |V ต่าง|", s.error, "pu"],
      ["‖Z ต่าง‖∞", s.zError, "pu"],
    ],
    trace: {
      columns: [
        "bus",
        "I_re",
        "I_im",
        "V_re",
        "V_im",
        ...s.ids.map((i) => "ImY_col" + i),
      ],
      rows: () =>
        s.ids.map((id, i) => [
          id,
          s.I[i].re,
          s.I[i].im,
          s.v[i].re,
          s.v[i].im,
          ...s.Y[i].map((z) => z.im),
        ]),
    },
  };
}

const L = factors().L;
function currents(id: ContingencyLab, v: number[], o: number[]): Data {
  const shift = id === "ctshift",
    pair = id === "ctpair",
    watch = o.at(-1)!,
    out = o.slice(0, -1);
  const run = evaluateCase(out, shift ? v[1] : v[0], shift ? v[0] : 0);
  const l = run.branch[watch],
    f = run.factors[watch];
  const naive = out.reduce(
    (z, k) => add(z, mul(c(L[watch][k]), run.branch[k].base)),
    l.base,
  );
  const detail = !l.on
    ? "สายที่ติดตามถูกปลด กระแสจริงเป็นศูนย์ เลือกสายที่ยังต่ออยู่เพื่อดูผลการกระจาย"
    : shift
      ? "K₁ − K₅ = " +
        d(l.gain, 6) +
        " · ΔI ≈ " +
        d((l.gain * v[0]) / 100, 6) +
        " pu"
      : pair
        ? "หากบวกผลแยกกันจะได้ " +
          rect(naive) +
          " pu · ใช้ปัจจัยร่วมจะได้ " +
          rect(l.predicted) +
          " pu"
        : "L = " + d(f[0], 6) + " · ΔI = " + rect(l.change, 6) + " pu";
  return {
    figure: (
      <>
        <Network run={run} focus={watch} />
        <div className="ad-inspect">
          <b>{name(watch)}</b> · {detail}
        </div>
        <Table
          title="กระแสสายที่ติดตาม · pu"
          heads={["วิธี", "Re + j Im", "ขนาด ∠ มุม"]}
          rows={[
            ["ฐาน", rect(l.base), phase(l.base)],
            ["Zbus", rect(l.predicted), phase(l.predicted)],
            ["AC", rect(l.actual), phase(l.actual)],
          ]}
        />
        <Table
          title="ตัวประกอบและขนาดกระแสทุกสาย"
          heads={[
            "สาย",
            ...(shift ? ["K₁", "K₅"] : pair ? ["L′a", "L′b"] : ["LODF"]),
            "|I| ฐาน",
            "|I| Zbus",
            "|I| AC",
          ]}
          rows={run.branch.map((r) => [
            name(r.k),
            ...(shift
              ? [d(run.K[r.k][0]), d(run.K[r.k][4])]
              : run.factors[r.k].map((x) => d(x, 6))),
            d(mag(r.base)),
            d(mag(r.predicted)),
            d(mag(r.actual)),
          ])}
        />
        <Voltages run={run} />
      </>
    ),
    caption:
      "ลูกศรในภาพใช้ MW จาก AC หลังเปลี่ยนระบบ ตารางกระแสใช้ pu จากฐานเดียวกัน ความต่างของขนาดอาจเล็กแม้มุมต่างกันมาก",
    values: [
      ["|I| ฐาน", mag(l.base), "pu"],
      ["|I| Zbus", mag(l.predicted), "pu"],
      ["|I| AC", mag(l.actual), "pu"],
      ["ขนาดต่างกัน", Math.abs(mag(l.predicted) - mag(l.actual)), "pu"],
      ["ผลต่างเฟเซอร์", mag(sub(l.predicted, l.actual)), "pu"],
      pair
        ? ["ตัวหาร D", run.denominator]
        : shift
          ? ["K₁ − K₅", l.gain]
          : ["LODF", f[0]],
    ],
    trace: {
      columns: [
        "from",
        "to",
        "on",
        "X_pu",
        "I0_re",
        "I0_im",
        "Iest_re",
        "Iest_im",
        "Iac_re",
        "Iac_im",
        "K1",
        "K5",
        ...out.map((_, i) => "L" + (i + 1)),
      ],
      rows: () =>
        run.branch.map((r) => [
          r.m,
          r.n,
          +r.on,
          r.x,
          r.base.re,
          r.base.im,
          r.predicted.re,
          r.predicted.im,
          r.actual.re,
          r.actual.im,
          run.K[r.k][0],
          run.K[r.k][4],
          ...run.factors[r.k],
        ]),
    },
  };
}
function compareDC(v: number[], o: number[]): Data {
  const run = dcShift(o[0], v[1], v[0]),
    l = run.lines[o[1]];
  return {
    figure: (
      <>
        <Network run={run} focus={l.k} />
        <div className="ad-inspect">
          <b>{name(l.k)}</b> ·{" "}
          {l.on
            ? "หลังปลด " +
              d(l.start, 3) +
              " MW บวกผลจากการย้าย " +
              d(l.gain, 5) +
              " × " +
              v[0] +
              " ได้ " +
              d(l.estimate, 3) +
              " MW"
            : "สายนี้ถูกปลดแล้ว เปลี่ยนสายติดตามเพื่อดูการย้ายกำลัง"}
        </div>
        <Table
          title="ผลการย้ายกำลัง · MW"
          heads={["สาย", "AC หลังปลด", "ΔP", "ฐาน AC + ΔP", "DC ล้วน", "AC ใหม่"]}
          rows={run.lines.map((r) => [
            name(r.k),
            d(r.start, 3),
            d(r.delta, 3),
            d(r.estimate, 3),
            d(r.dc, 3),
            d(r.mw, 3),
          ])}
        />
        <Voltages run={run} />
      </>
    ),
    caption:
      "ฐาน AC หลังปลดใช้กำลังผลิตเดิม ส่วน DC ล้วนแก้มุมใหม่ทั้งระบบหลังย้ายกำลัง ตรวจซ้ำกับ LODF ที่ใช้ฐาน DC",
    values: [
      ["ΔP จากการย้าย", l.delta, "MW"],
      ["ฐาน AC + ΔP", l.estimate, "MW"],
      ["DC ล้วน", l.dc, "MW"],
      ["AC ใหม่", l.mw, "MW"],
      ["DC ล้วน − AC", l.dc - l.mw, "MW"],
      ["ต่างจาก DC ตรง", run.dcError, "MW"],
    ],
    trace: {
      columns: [
        "from",
        "to",
        "AC_out_MW",
        "K_transfer",
        "dP_MW",
        "estimate_MW",
        "DC_MW",
        "AC_final_MW",
      ],
      rows: () =>
        run.lines.map((r) => [
          r.m,
          r.n,
          r.start,
          r.gain,
          r.delta,
          r.estimate,
          r.dc,
          r.mw,
        ]),
    },
  };
}
function ranking(v: number[]): Data {
  const { cases, base, violations } = screen(...v),
    top = cases[0];
  const width =
    Math.max(110, ...cases.map((r) => r.worst.loading), base.worst.loading) *
    1.02;
  return {
    figure: (
      <>
        <div className="ad-heading">
          <span>N−1 · AC LOADING</span>
          <span>6 / 6 CASES</span>
        </div>
        <small>สายที่ปลด · % พิกัดสูงสุดของสายที่ยังต่ออยู่ · ขีดขาวที่ 100%</small>
        <div className="ct-rank">
          {[{ ...base, k: -1 }, ...cases].map(({ k, worst, over }) => (
            <div key={k}>
              <span>{k < 0 ? "ฐาน" : name(k)}</span>
              <div className="ct-track">
                <div
                  style={{
                    width: (100 * worst.loading) / width + "%",
                    background: k < 0 ? blue : over ? amber : mint,
                  }}
                />
                <i style={{ left: 10000 / width + "%" }} />
              </div>
              <span>
                {over ? "! " : ""}
                {worst.loading.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
        <div className="ad-inspect">
          <b>ปลด {name(top.k)}</b> · สาย {name(top.worst.k)} รับภาระสูงสุด{" "}
          {d(top.worst.mva, 2)} MVA · ฐานเดิมเกินพิกัด {base.over} สาย แรงดันต่ำ{" "}
          {base.low.length} บัส
        </div>
        <Table
          title="อันดับตาม MVA สูงสุด · ! หมายถึงเกินพิกัด"
          heads={[
            "ปลด",
            "หนักสุด",
            "MVA",
            "เกิน (สาย)",
            "V ต่ำสุด",
            "บัสต่ำ",
            "DC max |MW|",
          ]}
          rows={cases.map((r) => [
            name(r.k),
            name(r.worst.k),
            d(r.worst.mva, 2),
            r.over,
            d(r.vmin, 4),
            r.low.join(" / ") || "–",
            d(r.dcMax, 2),
          ])}
        />
      </>
    ),
    caption:
      "กรณีแรงดันต่ำอาจอยู่ลำดับท้ายได้ คอลัมน์ DC ใช้กำลังจริงสูงสุดของทั้งระบบ จึงอาจมาจากคนละสายกับ MVA สูงสุด",
    values: [
      ["เกินเกณฑ์ใด ๆ", violations, "/ 6"],
      ["โหลดเกิน", cases.filter((r) => r.over).length, "กรณี"],
      ["แรงดันต่ำ", cases.filter((r) => r.low.length).length, "กรณี"],
      ["ฐานเดิม", base.worst.loading, "%"],
      ["สูงสุด N−1", top.worst.loading, "%"],
      ["V ต่ำสุด N−1", Math.min(...cases.map((r) => r.vmin)), "pu"],
    ],
    trace: {
      columns: [
        "rank",
        "open_from",
        "open_to",
        "max_from",
        "max_to",
        "MVA",
        "percent",
        "over_count",
        "Vmin_pu",
        "low_count",
        "DCmax_MW",
      ],
      rows: () =>
        cases.map((r, i) => [
          i + 1,
          branches[r.k][0],
          branches[r.k][1],
          r.worst.m,
          r.worst.n,
          r.worst.mva,
          r.worst.loading,
          r.over,
          r.vmin,
          r.low.length,
          r.dcMax,
        ]),
    },
  };
}
function overload(v: number[], o: number[]): Data {
  const { run, summary, samples, best } = relief(o[0], v[2], v[1], v[0]),
    w = summary.worst;
  return {
    figure: (
      <>
        <div className="ad-heading">
          <span>AC · {name(w.k)}</span>
          <span>
            {d(w.loading, 2)}% · {summary.over ? "OVERLOAD" : "WITHIN RATING"}
          </span>
        </div>
        <Chart
          domain={[-30, 90]}
          range={[0, 1.12 * Math.max(100, ...samples.map((s) => s.loading))]}
          xUnit="5 → 1 (MW)"
          yUnit="MVA (%)"
          series={[
            { name: "โหลดสูงสุด", points: samples.map((s) => [s.mw, s.loading]) },
            {
              name: "พิกัด",
              points: [
                [-30, 100],
                [90, 100],
              ],
              dash: "5 4",
            },
          ]}
          cursor={v[0]}
          dots={[
            [v[0], w.loading],
            [best.mw, best.loading],
          ]}
        />
        <div className="ad-inspect">
          จุดต่ำสุดที่ตรวจทุก 5 MW · <b>{best.mw} MW</b> เหลือ {d(best.loading, 2)}%
          ที่สาย {name(best.index)}{" "}
          {best.loading > 100 + 1e-8 ? "· ยังเกินพิกัด" : ""}
        </div>
        <Network run={run} focus={w.k} rating={v[1]} />
        <Table
          title="สายที่ยังจ่ายไฟ เรียงตามภาระ"
          heads={["สาย", "|S| MVA", "พิกัด %", "เหลือ MVA"]}
          rows={summary.rows.map((l) => [
            name(l.k),
            d(l.mva, 2),
            d(l.loading, 2),
            d(v[1] - l.mva, 2),
          ])}
        />
      </>
    ),
    caption:
      "จุดเขียวคือค่าที่เลือกจริง จุดส้มคือค่าต่ำสุดในชุดทดลอง ค่าติดลบในช่องเหลือบอกขนาดที่เกินพิกัด",
    values: [
      ["โหลดเกิน", summary.over, "สาย"],
      ["MVA สูงสุด", w.mva, "MVA"],
      ["เหลือ", v[1] - w.mva, "MVA"],
      ["ใช้พิกัด", w.loading, "%"],
      ["ย้ายที่จุดต่ำสุด", best.mw, "MW"],
      ["ต่ำสุดในชุด", best.loading, "%"],
    ],
    trace: {
      columns: ["transfer_MW", "from", "to", "peak_MVA", "percent", "Vmin_pu"],
      rows: () =>
        samples.map((s) => [
          s.mw,
          branches[s.index][0],
          branches[s.index][1],
          s.peak,
          s.loading,
          s.vmin,
        ]),
    },
  };
}
function SystemData({ load, shift }: { load: number; shift: number }) {
  const g = fiveBus(load, shift);
  return (
    <details>
      <summary>ข้อมูลระบบ 5 บัสและสายส่ง</summary>
      <Table
        title="กำลังที่กำหนดหลังปรับโหลดและการผลิต"
        heads={["บัส", "ชนิด", "โหลด MW", "โหลด Mvar", "ผลิต MW", "B ชันต์ pu"]}
        rows={g.buses.map((b, i) => [
          i + 1,
          b.kind,
          d(100 * b.pd),
          d(100 * b.qd),
          i === 0 ? "สมดุล" : d(100 * b.pg),
          d(b.b),
        ])}
      />
      <Table
        title="สายส่งในระบบปกติ · ฐาน 100 MVA"
        heads={["ทิศอ้างอิง", "X (pu)"]}
        rows={branches.map(([, , x], i) => [name(i), x])}
      />
      <small>
        Slack ที่ 1∠0° · บัส 5 คุม |V| = 1 pu · กำลังจริงรวมที่โหลด {d(load * 3.2, 2)}{" "}
        MW
      </small>
    </details>
  );
}
function solve(id: ContingencyLab, v: number[], o: number[]): Data {
  switch (id) {
    case "ctmulti":
    case "cttie":
      return connection(v, o, id === "cttie");
    case "ctward":
      return reduction(v);
  }
  const data =
    id === "ctdc"
      ? compareDC(v, o)
      : id === "ctscan"
        ? ranking(v)
        : id === "ctlimit"
          ? overload(v, o)
          : currents(id, v, o);
  const load =
    id === "ctlimit" ? v[2] : id === "ctshift" || id === "ctdc" ? v[1] : v[0];
  const shift =
    id === "ctscan" ? v[2] : id === "ctout" || id === "ctpair" ? 0 : v[0];
  return {
    ...data,
    figure: (
      <>
        {data.figure}
        <SystemData load={load} shift={shift} />
      </>
    ),
  };
}
export default function Contingency({ id }: { id: ContingencyLab }) {
  return (
    <div className="ct-lab">
      <Experiment
        id={id}
        conf={contingencyConfigs[id]}
        solve={(v, o) => solve(id, v, o)}
      />
    </div>
  );
}
