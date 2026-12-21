import { Experiment, type Data, type Metric } from "../components/Experiment";
import { fmt } from "../components/LabShell";
import { lineConfigs } from "../content/chapter-04/labs";
import { type LineLab } from "../content/catalog";
import { arg, mag } from "../math/complex";
import {
  strands,
  wireResistance,
  tabulatedR,
  fieldAt,
  fieldCycle,
  outsideFlux,
  twoWire,
  threeWires,
  composite,
  lookup60,
  transposed,
  layout,
  bundle,
  series,
} from "../simulations/seriesLine";
import { motion } from "./Motion";
import { Chart, colors, Diagram, type Point } from "./Chart";
import {
  Bars,
  StrandView,
  WirePair,
  CurrentView,
  CompositeView,
  TriangleView,
  TranspositionView,
  BundleView,
  rect,
} from "./LineGeometry";

const [mint, orange, blue, pink] = colors;
const fluxUnit = "μWb·รอบ/m";
function magnetic([r, x, I, hz]: number[]) {
  const calc = (t: number) => fieldCycle(r, x, I, hz, t),
    T = 1000 / hz,
    peak = calc(0);
  const bound = peak.mT || 1;
  return motion({
    cycle: true,
    end: T,
    unit: "ms",
    rate: 5,
    step: T / 24,
    samples: 240,
    at: (t) => {
      const p = calc(t);
      return [p.mT, p.current, p.enclosed, p.H, p.linked];
    },
    columns: ["B_mT", "i_A", "i_enclosed_A", "H_A_m", "internal_linked_uWbt_m"],
    lines: [[0, "B(x,t)"]],
    y: "B (mT)",
    extent: [-bound, bound],
    frame: (t) => {
      const z = calc(t),
        ratio = z.current / (Math.SQRT2 * I),
        sense = ratio > 0 ? 1 : -1;
      const zoom = 85 / Math.max(r * 1.7, x),
        probe = x * zoom;
      const amplitude = Math.abs(ratio);
      return (
        <>
          <div className="pair tx-pair">
            <Diagram
              label="หน้าตัดลวด วงสนามตามกฎมือขวา และตำแหน่งวัด"
              box="-106 -101 212 214"
            >
              <circle
                r={r * zoom}
                fill="#16455c"
                stroke={blue}
                strokeWidth={2}
              />
              {amplitude > 1e-9 &&
                [0.4, 0.7, 1, 1.35, 1.66].map((u) => {
                  const R = r * zoom * u;
                  return (
                    <g
                      key={u}
                      opacity={0.18 + 0.8 * amplitude * Math.min(u, 1 / u)}
                      fill={mint}
                    >
                      <circle
                        r={R}
                        fill="none"
                        stroke={mint}
                        strokeWidth="1.5"
                      />
                      {R > 12 && (
                        <path d={"M0 " + -R + "l" + sense * 7 + " -4v8Z"} />
                      )}
                    </g>
                  );
                })}
              {amplitude > 1e-9 &&
                (ratio > 0 ? (
                  <circle r="4" fill={orange} />
                ) : (
                  <path
                    d="M-5 -5L5 5M-5 5L5 -5"
                    stroke={orange}
                    strokeWidth="2"
                  />
                ))}
              <line x2={probe} stroke={pink} strokeDasharray="3 3" />
              <circle cx={probe} r={4} fill={pink} />
              <text textAnchor="middle" y="106">
                x = {fmt(x)} mm
              </text>
            </Diagram>
            <div className="line-data">
              <span style={{ color: orange }}>i = {fmt(z.current)} A</span>
              <span>iₓ = {fmt(z.enclosed)} A</span>
              <span>H = {fmt(z.H)} A/m</span>
              <span style={{ color: mint }}>B = {fmt(z.mT, 5)} mT</span>
              <span>
                {amplitude < 1e-9
                  ? "สนามเป็นศูนย์"
                  : ratio > 0
                    ? "⊙ ออกจากจอ · ทวนเข็ม"
                    : "⊗ เข้าจอ · ตามเข็ม"}
              </span>
            </div>
          </div>
        </>
      );
    },
    metrics: [
      ["กระแสที่ล้อม", peak.part * 100, "%"],
      ["B ที่จุดวัด RMS", fieldAt(r, x, I).mT, "mT"],
      ["B ผิว RMS", fieldAt(r, r, I).mT, "mT"],
      ["L ภายใน", peak.internal, "mH/km"],
      ["λ ภายในถึง x", fieldAt(r, x, I).linked, fluxUnit],
      ["คาบ", T, "ms"],
    ],
    caption:
      "จุดสีชมพูวัดจากแกนลวด · วงสนามแสดงทิศตามกฎมือขวาและความเข้มสัมพัทธ์ · กราฟใช้ค่าขณะหนึ่ง ตารางใช้ขนาด RMS ของสนามและฟลักซ์คล้องภายใน",
  });
}
function study(
  id: LineLab,
  v: number[],
  opts: number[],
  update: (v: number[]) => void,
): Data {
  const [a, b, d, e, f, g, h, j, k] = v,
    [mode = 0, second = 0] = opts,
    n = mode + 1;
  switch (id) {
    case "strands": {
      const z = strands(mode, a);
      return {
        figure: <StrandView s={z} mm={a} />,
        values: [
          ["เส้น Al", z.al],
          ["เส้นเหล็ก", z.steel],
          ["พื้นที่ Al", z.area, "mm²"],
          ["พื้นที่ Al พัน cmil", z.kcmil, "kcmil"],
          ["เส้นผ่านศูนย์กลางเทียบเท่า", z.solid, "mm"],
        ],
        caption:
          "ภาพหน้าตัดเชิงแนวคิด · สีเขียวคืออะลูมิเนียม สีส้มคือแกนเหล็ก · เส้นผ่านศูนย์กลางเทียบเท่าคิดจากพื้นที่อะลูมิเนียมล้วน",
      };
    }
    case "resistance": {
      const z = wireResistance(mode, a, b, d, e, f),
        at = (t: number) => wireResistance(mode, a, b, t, e, f).rKm;
      const points = Array.from(
        { length: 141 },
        (_, i) => [i - 20, at(i - 20)] as Point,
      );
      return {
        figure: (
          <>
            <div className="legend">
              R = {fmt(z.total, 5)} Ω · I²R = {fmt(z.loss)} kW
            </div>
            <Chart
              series={[{ name: "Rdc", points }]}
              domain={[-20, 120]}
              range={[at(-20) * 0.95, at(120) * 1.05]}
              xUnit="t (°C)"
              yUnit="R (Ω/km)"
              cursor={d}
              dots={[[d, z.rKm]]}
            />
          </>
        ),
        values: [
          ["ก่อนตีเกลียว 20 °C", z.straight, "Ω/km"],
          ["หลังตีเกลียว 20 °C", z.r20, "Ω/km"],
          ["R ที่อุณหภูมิใช้งาน", z.rKm, "Ω/km"],
          ["R รวม", z.total, "Ω"],
          ["สูญเสียต่อเส้น", z.loss, "kW"],
        ],
        caption:
          "ความชันขึ้นกับวัสดุและพื้นที่หน้าตัด · แกนนอนคืออุณหภูมิตัวนำ ไม่ใช่เวลา · กำหนดอุณหภูมิแยกจากกระแส",
      };
    }
    case "rac": {
      const z = tabulatedR(a, b, d, e);
      return {
        figure: (
          <>
            <Bars
              items={[
                ["DC 20 °C", z.dc20],
                ["DC " + fmt(d) + " °C ที่แก้แล้ว", z.dc],
                ["AC " + fmt(d) + " °C", z.ac],
              ]}
              unit="Ω/km"
            />
            <div
              className="legend"
              style={{ color: z.ratio < 1 ? orange : mint }}
            >
              {z.ratio < 1
                ? "Rac ต่ำกว่า Rdc · ตรวจตัวนำ หน่วย และอุณหภูมิ"
                : "Rac เพิ่มจาก Rdc ที่อุณหภูมิเดียวกัน " + fmt(z.extra, 3) + "%"}
            </div>
          </>
        ),
        values: [
          ["Rdc ที่ 20 °C", z.dc20, "Ω/km"],
          ["Rdc ที่ t", z.dc, "Ω/km"],
          ["Rdc ในไมล์", z.dcMile, "Ω/mi"],
          ["Rac ที่ t", z.ac, "Ω/km"],
          ["Rac / Rdc", z.ratio],
          ["ส่วนต่าง", z.extra, "%"],
        ],
        caption: "แถบทั้งสามใช้หน่วย Ω/km · 1 mi = 5,280 ft = 1.609344 km",
      };
    }
    case "magnetic":
      return magnetic(v);
    case "outside": {
      const z = outsideFlux(a, b, d, e);
      const points = Array.from({ length: 201 }, (_, i) => {
        const x = b * (d / b) ** (i / 200);
        return [x, (0.2 * e) / x] as Point;
      });
      return {
        figure: (
          <>
            <div className="legend">
              λ₁₂ = {fmt(z.lambda, 5)} {fluxUnit}
            </div>
            <Chart
              series={[{ points, name: "B(x)" }]}
              domain={[b, d]}
              range={[0, z.b1 * 1.06]}
              xUnit="x (m)"
              yUnit="B (μT)"
              areas={[{ points: [[b, 0], ...points, [d, 0]], color: mint }]}
              dots={[
                [b, z.b1],
                [d, z.b2],
              ]}
            />
            <div className="legend">
              D₂ / D₁ = {fmt(d / b, 4)} · ln = {fmt(Math.log(d / b), 5)}
            </div>
          </>
        ),
        values: [
          ["B ที่ D₁", z.b1, "μT"],
          ["B ที่ D₂", z.b2, "μT"],
          ["λ₁₂", z.lambda, fluxUnit],
          ["L₁₂", z.L, "mH/km"],
        ],
        caption:
          "อินทิเกรตสนามตามแนวรัศมีจาก D₁ ถึง D₂ ต่อความยาวสายหนึ่งเมตร · สเกลแกนปรับตามขอบเขตที่เลือก ให้เทียบค่าตัวเลขประกอบ",
      };
    }
    case "twowire": {
      const z = twoWire(a, b, d, e);
      return {
        figure: (
          <>
            <WirePair r1={a} r2={b} D={d} />
            <Bars
              unit="mH/km"
              items={[
                ["L₁", z.a.L],
                ["L₂", z.b.L],
                ["L วงรอบ", z.L],
              ]}
            />
          </>
        ),
        values: [
          ["r′₁", z.ds1 * 1000, "mm"],
          ["r′₂", z.ds2 * 1000, "mm"],
          ["L₁", z.a.L, "mH/km"],
          ["L₂", z.b.L, "mH/km"],
          ["L วงรอบ", z.L, "mH/km"],
          ["X วงรอบ", z.X, "Ω/km"],
        ],
        caption:
          "ภาพขยายหน้าตัดเพื่อแสดงทิศกระแส · L₁ และ L₂ รวมฟลักซ์ภายในแล้ว บวกสองเส้นเพียงครั้งเดียวเพื่อหาค่าต่อวงรอบ",
      };
    }
    case "linkage": {
      const z = threeWires(a, b, d, e, f, g, h);
      const parts: Metric[] = z.terms.flatMap((v, i): Metric[] => [
        ["Re λ จาก " + "abc"[i], v.re, fluxUnit],
        ["Im λ จาก " + "abc"[i], v.im, fluxUnit],
      ]);
      return {
        figure: (
          <>
            <CurrentView
              values={[z.a, z.b, z.cc]}
              labels={["Ia", "Ib", "Ic"]}
            />
            <div className="line-data">
              {z.terms.map((v, i) => (
                <span key={i} style={{ color: colors[i] }}>
                  λ จาก {"abc"[i]} = {rect(v)}
                </span>
              ))}
              <strong>
                λa = {rect(z.lambda)} {fluxUnit}
              </strong>
            </div>
          </>
        ),
        values: [
          ["|Ic|", mag(z.cc), "A"],
          ["มุม Ic", arg(z.cc), "°"],
          ["|ΣI|", mag(z.net), "A"],
          ["|λa|", mag(z.lambda), fluxUnit],
          ["มุม λa", arg(z.lambda), "°"],
          ...parts,
        ],
        caption:
          "เรียงสาย a – b – c บนแนวราบ ใช้ Dac = Dab + Dbc · ค่าฟลักซ์คล้องทุกพจน์เป็น μWb·รอบ/m ให้รวมส่วนจริงและส่วนจินตภาพแยกกัน",
      };
    }
    case "composite": {
      const z = composite(n, second + 1, a, b, d, e, f, g);
      return {
        figure: <CompositeView key={n + "-" + second} z={z} />,
        values: [
          ["GMD", z.Dm, "m"],
          ["GMR ของ X", z.sx, "m"],
          ["GMR ของ Y", z.sy, "m"],
          ["L ของ X", z.Lx, "mH/km"],
          ["L ของ Y", z.Ly, "mH/km"],
          ["L วงรอบ", z.L, "mH/km"],
          ["L ต่อไมล์", z.Lmile, "mH/mi"],
        ],
        caption:
          "เลือกคู่ตัวนำเพื่อดูเส้นเชื่อม · GMD คิดทุกคู่ข้ามกลุ่ม ส่วน GMR นับทุกคู่ภายในรวมแนวทแยงที่แทนด้วย r′",
      };
    }
    case "lookup": {
      const z = lookup60(mode, a);
      return {
        figure: (
          <>
            <div className="line-data">
              <span>
                {z.lo} ft → {z.xlo} Ω/mi　·　{z.hi} ft → {z.xhi} Ω/mi
              </span>
              <span>
                Xd = {z.xlo} + {fmt(z.alpha, 5)} × ({z.xhi} − {z.xlo})
              </span>
            </div>
            <Bars
              unit="Ω/mi"
              items={[
                ["Xa · 1 ft", z.xa],
                ["Xd · ระยะ", z.xd],
                ["Xa + Xd", z.total],
                ["จาก GMR", z.direct],
              ]}
            />
          </>
        ),
        values: [
          ["GMR", z.ds, "ft"],
          ["Xa", z.xa, "Ω/mi"],
          ["Xd", z.xd, "Ω/mi"],
          ["รวมจากตาราง", z.total, "Ω/mi"],
          ["ตรงจาก GMR", z.direct, "Ω/mi"],
          ["ตาราง − สูตร", 1000 * z.diff, "mΩ/mi"],
          ["วงรอบสองเส้นเหมือนกัน", 2 * z.total, "Ω/mi"],
        ],
        caption:
          "ระยะอ้างอิง 1 ft · หน่วยต่อเส้น · การปัดเศษในตารางและการแทรกค่าทำให้ผลสองวิธีต่างกันเล็กน้อย",
      };
    }
    case "triangle": {
      const z = transposed(a, a, a, b, d, e);
      return {
        figure: <TriangleView D={a} ds={b} hz={e} />,
        values: [
          ["D / GMR", (a * 1000) / b],
          ["λa", mag(z.avg), fluxUnit],
          ["L ต่อเฟส", z.L, "mH/km"],
          ["X ต่อเฟส", z.X, "Ω/km"],
          ["X ต่อไมล์", z.Xmile, "Ω/mi"],
        ],
        caption:
          "ภาพแสดงรูปทรง ไม่ได้ใช้มาตราส่วนจริง · แกนนอนกราฟคือระยะด้าน เมื่อ GMR คงที่ L เพิ่มตามลอการิทึมของระยะ",
      };
    }
    case "transpose": {
      const z = layout(a, b, d, e, f, g);
      const parts: Metric[] = z.sections.flatMap(({ lambda }, i): Metric[] => [
        ["Re λa" + (i + 1), lambda.re, fluxUnit],
        ["Im λa" + (i + 1), lambda.im, fluxUnit],
      ]);
      return {
        figure: (
          <TranspositionView
            z={z}
            x={b}
            h={d}
            move={(x, y) => update([a, x, y, e, f, g])}
          />
        ),
        values: [
          ["Deq", z.D, "m"],
          ["L ต่อเฟส", z.L, "mH/km"],
          ["X ต่อเฟส", z.X, "Ω/km"],
          ["X ต่อไมล์", z.Xmile, "Ω/mi"],
          ["Re λa เฉลี่ย", z.avg.re, fluxUnit],
          ["Im λa เฉลี่ย", z.avg.im, fluxUnit],
          ...parts,
        ],
        caption:
          "วงสีชมพูคือตำแหน่ง 2 พิกัดมีหน่วย m · เปลี่ยนช่วงเพื่อดูการสลับเฟสในตำแหน่งเดิม ตารางแสดงค่าทั้งสามช่วง",
      };
    }
    case "bundle": {
      const z = bundle(n, a, b, d, e);
      const candidates = [1, 2, 3, 4].map((i) => bundle(i, a, b, d, e));
      return {
        figure: (
          <>
            <BundleView z={z} d={b} spacing={d} />
            <Bars
              items={candidates.map((s, i) => [
                (i + 1 === n ? "● " : "") + (i + 1) + " เส้น",
                s.X,
              ])}
              unit="Ω/km"
            />
          </>
        ),
        values: [
          ["GMR มัด", z.sb * 1000, "mm"],
          ["Deq กลางมัด", z.D, "m"],
          ["Deq ทุกคู่", z.actual, "m"],
          ["L ต่อเฟส", z.L, "mH/km"],
          ["X กลางมัด", z.X, "Ω/km"],
          ["X ทุกคู่", z.exactPairs.X, "Ω/km"],
          ["X ลดจากสายเดี่ยว", 100 * (1 - z.X / candidates[0].X), "%"],
        ],
        caption:
          "ภาพบนเป็นผังแนวสาย ภาพล่างขยายมัดหนึ่งเฟส · แถบคำนวณด้วยระยะกลางมัด · d ไม่มีผลต่อสายเดี่ยว",
      };
    }
    case "series": {
      const z = series(n, a, b, d, e, f, g, h, j, k);
      return {
        figure: (
          <>
            <div className="legend">Zφ = {rect(z.ohms)} Ω</div>
            <Diagram label="วงจรอนุกรมต่อเฟสผ่าน R และ jX" box="0 0 336 124">
              <path
                d="M20 57H74l7 -10 12 20 12 -20 12 20 12 -20 7 10H183q10 -28 20 0q10 -28 20 0q10 -28 20 0q10 -28 20 0H316"
                stroke={mint}
                fill="none"
                strokeWidth={2}
              />
              <g textAnchor="middle">
                <text x="105" y="26">
                  R
                </text>
                <text x="223" y="26">
                  jX
                </text>
                <text x="20" y="86">
                  S
                </text>
                <text x="316" y="86">
                  R
                </text>
                <text x="168" y="109">
                  {fmt(g)} km · {n} เส้น/เฟส
                </text>
              </g>
              <circle cx="20" cy="57" r="5" fill={orange} />
              <circle cx="316" cy="57" r="5" fill={blue} />
            </Diagram>
            <div className="legend" style={{ color: mint }}>
              Zφ = {rect(z.pu)} pu
            </div>
            <Chart
              series={[
                {
                  name: "3I²R",
                  points: Array.from({ length: 121 }, (_, i) => {
                    const current = (i * h) / 80;
                    return [
                      current,
                      (3 * current ** 2 * z.ohms.re) / 1e6,
                    ] as Point;
                  }),
                },
              ]}
              domain={[0, 1.5 * h]}
              range={[0, 2.4 * z.mw || 1]}
              xUnit="I (A)"
              yUnit="P (MW)"
              cursor={h}
              dots={[[h, z.mw]]}
            />
            <div className="legend">3I²X = {fmt(z.mvar, 4)} Mvar</div>
          </>
        ),
        values: [
          ["R เฟสต่อระยะ", f / n, "Ω/km"],
          ["L ต่อเฟส", z.z.L, "mH/km"],
          ["X เฟสต่อระยะ", z.z.X, "Ω/km"],
          ["R รวม", z.ohms.re, "Ω"],
          ["X รวม", z.ohms.im, "Ω"],
          ["|Z|", mag(z.ohms), "Ω"],
          ["มุม Z", arg(z.ohms), "°"],
          ["ฐาน Z", z.base, "Ω"],
          ["R บนฐาน", z.pu.re, "pu"],
          ["X บนฐาน", z.pu.im, "pu"],
          ["สูญเสียสามเฟส", z.mw, "MW"],
          ["Q ที่สายรับ", z.mvar, "Mvar"],
        ],
        caption:
          "อิมพีแดนซ์ต่อเฟสจากต้นส่ง S ถึงปลายรับ R · กำลังสูญเสียและกำลังรีแอกทีฟคิดรวมสามเฟส · ฐานแรงดันเป็นค่าระหว่างสาย",
      };
    }
  }
}
export default function Lines({ id }: { id: LineLab }) {
  return (
    <Experiment
      key={id}
      id={id}
      conf={lineConfigs[id]}
      solve={(values, options, update) => study(id, values, options, update)}
    />
  );
}
