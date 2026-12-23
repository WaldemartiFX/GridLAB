import { Experiment, type Data, type Metric } from "../components/Experiment";
import { fmt } from "../components/LabShell";
import type { TransmissionLab } from "../content/catalog";
import { routeConfigs } from "../content/chapter-06/labs";
import { mag, arg, mul, add, c, sub, type Complex } from "../math/complex";
import {
  base,
  line,
  operate,
  shortLoad,
  equivalent,
  circle,
  series,
  reactor,
  regulation,
  load,
  natural,
  dcLink,
  impulse,
  pulse,
  reflections,
  type Matrix,
} from "../simulations/transmission";
import { Chart, colors, Diagram, type Point } from "./Chart";
import { Bars } from "./LineGeometry";
import { CircleView, Drop, PiView, Lattice } from "./TransmissionDiagrams";
import { motion } from "./Motion";
const [mint, amber, blue, pink] = colors,
  root3 = Math.sqrt(3);
const kv = (p: Complex) => root3 * mag(p),
  amps = (p: Complex) => 1000 * mag(p);
function parts(name: string, p: Complex, unit = "", factor = 1): Metric[] {
  return [
    ["|" + name + "|", factor * mag(p), unit],
    ["∠" + name, arg(p), "°"],
  ];
}
function abcd(m: Matrix): Metric[] {
  return [
    ...parts("A", m.A),
    ...parts("B", m.B, "Ω"),
    ...parts("C", m.C, "µS", 1e6),
    ...parts("D", m.D),
    ["|AD − BC|", mag(sub(mul(m.A, m.D), mul(m.B, m.C)))],
  ];
}
type State = ReturnType<typeof operate>;
function results(z: State): Metric[] {
  return [
    ["Vₛ (L–L)", z.vs, "kV"],
    ["∠Vₛ", arg(z.S.V), "°"],
    ...parts("Iₛ", z.S.I, "A", 1000),
    ["Pₛ", z.power.re, "MW"],
    ["Qₛ", z.power.im, "Mvar"],
    ["P สูญเสีย", z.loss, "MW"],
    ["Vᵣ เมื่อปลดโหลด", z.open, "kV"],
    ["Regulation", z.reg, "%"],
  ];
}
function range(ys: number[], includeZero = false): Point {
  const min = includeZero ? Math.min(0, ...ys) : Math.min(...ys),
    max = includeZero ? Math.max(0, ...ys) : Math.max(...ys),
    pad = max - min > 1e-9 ? (max - min) * 0.1 : Math.abs(max) * 0.08 || 1;
  return [min - pad, max + pad];
}
const samples = (max: number, fn: (x: number) => number[]) =>
  Array.from({ length: 121 }, (_, i) => {
    const d = max * (i / 120);
    return [d, ...fn(d)];
  });
function pathChart(
  rows: number[][],
  col: number,
  name: string,
  unit: string,
  pos?: number,
  at?: number,
  xUnit = "R → S (km)",
) {
  const points = rows.map((a): Point => [a[0], a[col]]);
  return (
    <Chart
      domain={[0, points[120][0]]}
      range={range(points.map((p) => p[1]))}
      xUnit={xUnit}
      yUnit={unit}
      series={[{ name, points }]}
      cursor={pos}
      dots={pos !== undefined && at !== undefined ? [[pos, at]] : undefined}
    />
  );
}
function profile(v: number[], isSil: boolean): Data {
  const [km, r, x, b, vr, mw, q, probe] = v;
  const match = isSil ? natural(km, r, x, b, vr, mw) : null;
  const R = isSil ? null : load(vr, mw, q);
  const l = isSil ? null : line(km, r, x, b);
  const at = match ? match.at : (d: number) => l!.waves(d, R!.V, R!.I);
  const pos = match ? km : (km * probe) / 100,
    z = at(pos);
  const rows = samples(km, (d) => {
    const p = at(d);
    return [kv(p.V), amps(p.I), mag(p.forward), mag(p.reverse)];
  });
  return {
    figure: (
      <>
        <div className="line-data">
          <b style={{ color: mint }}>
            x = {fmt(pos)} km · V = {fmt(kv(z.V))} kV
          </b>
          <span>I = {fmt(amps(z.I))} A</span>
        </div>
        {pathChart(rows, 1, "|V| ระหว่างสาย", "kV", pos, kv(z.V))}
        {pathChart(rows, 2, "|I| ต่อเฟส", "A", pos, amps(z.I))}
      </>
    ),
    values: [
      ...(match
        ? ([
            ["Z₀", match.z0, "Ω"],
            ["SIL", match.sil, "MW"],
            ["Pᵣ", mw * match.sil, "MW"],
            ["Γᵣ", match.reflection],
            ["λ", match.lambda, "km"],
            ["ความเร็ว", match.speed, "km/ms"],
          ] as Metric[])
        : ([
            ["ระยะจาก R", pos, "km"],
            ["α", l!.gamma.re * 1000, "Np/1000 km"],
            ["β", l!.gamma.im * 1000, "rad/1000 km"],
          ] as Metric[])),
      ["|V| (L–L)", kv(z.V), "kV"],
      ["∠V", arg(z.V), "°"],
      ...parts("I", z.I, "A", 1000),
      ["|V⁺| ต่อเฟส", mag(z.forward), "kV"],
      ["|V⁻| ต่อเฟส", mag(z.reverse), "kV"],
    ],
    caption:
      "ซ้ายคือปลายรับ R ขวาคือต้นทาง S · คลื่น V⁺ เดินทางไปทางซ้ายและ V⁻ กลับไปทางขวา" +
      (match ? " · จุดอ่านค่าอยู่ที่ S" : ""),
    trace: {
      columns: ["x_km", "V_LL_kV", "I_A", "Vplus_phase_kV", "Vminus_phase_kV"],
      rows: () => rows,
    },
  };
}
function surgeStudy([peak, rise, end, left, right]: number[]): Data {
  const { z, at } = impulse(peak, rise, end, left, right);
  return motion({
    end,
    unit: "µs",
    step: end / 80,
    rate: end / 8,
    cycle: false,
    samples: 240,
    plotTimes: [0, rise, end],
    columns: ["V_kV", "I_kA", "I1_kA", "I2_kA"],
    lines: [[0, "แรงดันที่จุดร่วม"]],
    extent: [0, peak * z * 1.08],
    y: "kV",
    at: (t) => {
      const p = at(t);
      return [p.v, p.i, p.i1, p.i2];
    },
    frame: (t) => {
      const a = at(t);
      return (
        <Diagram
          box="0 0 324 144"
          label={"กระแสเข้า " + fmt(a.i) + " kA แยกซ้ายและขวา"}
        >
          <path d="M12 80H312 M162 30V80" stroke={blue} strokeWidth="2" />
          <path
            d="M154 48L162 60L170 48"
            fill="none"
            stroke={amber}
            strokeWidth="3"
          />
          <path
            d="M119 74L105 80L119 86M205 74L219 80L205 86"
            stroke={mint}
            fill="none"
            strokeWidth="3"
          />
          <circle cx="162" cy="80" r={5 + (9 * a.i) / peak} fill={amber} />
          <g textAnchor="middle">
            <text x="162" y="19" fill={amber}>
              i = {fmt(a.i)} kA
            </text>
            <text x="61" y="62">
              {fmt(a.i1)} kA
            </text>
            <text x="261" y="62">
              {fmt(a.i2)} kA
            </text>
            <text x="61" y="104">
              Z₁ {fmt(left)} Ω
            </text>
            <text x="261" y="104">
              Z₂ {fmt(right)} Ω
            </text>
            <text x="162" y="132" fill={mint}>
              v = {fmt(a.v)} kV
            </text>
          </g>
        </Diagram>
      );
    },
    metrics: [
      ["Z ขนาน", z, "Ω"],
      ["ยอดแรงดัน", peak * z, "kV"],
      ["ยอด i₁", at(rise).i1, "kA"],
      ["ยอด i₂", at(rise).i2, "kA"],
    ],
    caption:
      "พัลส์ที่จุดร่วมเดียวกัน · ลูกศรแสดงทิศอ้างอิงของกระแส ยอดคำนวณตรงที่เวลาขึ้นของพัลส์",
  });
}
function travelStudy([km, L, C, peak, width, p]: number[]): Data {
  const { z0, T, speed, duration, at } = pulse(km, L, C, peak, width / 100),
    pos = (km * p) / 100,
    end = T + duration;
  return motion({
    end,
    unit: "ms",
    step: T / 20,
    rate: T / 6,
    cycle: false,
    samples: 240,
    columns: ["V_probe_kV", "I_probe_kA"],
    lines: [[0, "แรงดัน ณ จุดวัด"]],
    extent: [0, peak * 1.1],
    y: "kV",
    at: (t) => {
      const a = at(pos, t);
      return [a.v, a.i];
    },
    frame: (t) => {
      const a = at(pos, t),
        rows = samples(km, (d) => [at(d, t).v]);
      return (
        <>
          <div className="line-data">
            <b style={{ color: mint }}>
              x = {fmt(pos)} km · t = {fmt(t / T)} T
            </b>
            <span>
              {fmt(a.v)} kV · {fmt(a.i * 1000)} A
            </span>
          </div>
          <Chart
            domain={[0, km]}
            range={[0, peak * 1.1]}
            xUnit="S → R (km)"
            yUnit="kV"
            series={[
              { name: "พัลส์บนสาย", points: rows.map(([x, y]) => [x, y]) },
            ]}
            cursor={pos}
            dots={[[pos, a.v]]}
          />
        </>
      );
    },
    metrics: [
      ["ความเร็ว", speed, "km/ms"],
      ["Z₀", z0, "Ω"],
      ["T", T, "ms"],
      ["เวลาถึงจุดวัด", pos / speed, "ms"],
      ["เวลาที่ยอดผ่าน", pos / speed + duration / 2, "ms"],
      ["ยอดกระแส", (peak * 1000) / z0, "A"],
    ],
    caption:
      "คลื่นเคลื่อนจาก S ไป R ด้วยความเร็วคงที่ · ปลายรับดูดกลืนพลังงานทั้งหมด กระแสมีรูปเดียวกับแรงดันและหารด้วย Z₀",
  });
}
function reflectStudy([E, z0, rs, rr, T, p]: number[], mode: number): Data {
  const s = reflections(E, z0, rs, [rr, null, 0, z0][mode], T),
    x = p / 100;
  const jumps = [
    ...new Set([
      0,
      T,
      2 * T,
      3 * T,
      4 * T,
      5 * T,
      6 * T,
      ...s.fronts.slice(0, 6).map((_, i) => (i + (i % 2 ? 1 - x : x)) * T),
    ]),
  ].sort((a, b) => a - b);
  const at = (t: number) => {
    const r = s.at(1, t),
      a = s.at(x, t);
    return [a.v, r.v, a.i, r.i, s.at(0, t).v];
  };
  return motion({
    end: 6 * T,
    step: T / 4,
    unit: "µs",
    rate: T / 2,
    cycle: false,
    samples: 240,
    jumps,
    columns: ["V_probe", "V_R", "I_probe_A", "I_R_A", "V_S"],
    at,
    lines: [
      [0, "จุดวัด"],
      [1, "ปลายรับ R"],
    ],
    y: "V",
    extent: range(
      jumps.flatMap((t) => at(t).slice(0, 2)),
      true,
    ),
    frame: (t) => {
      const [v, vr, i, ir] = at(t);
      return (
        <div className="pair tx-pair">
          <Lattice fronts={s.fronts} t={t / T} probe={x} />
          <div className="line-data">
            <b>t = {fmt(t / T)} T</b>
            <span style={{ color: pink }}>x = {fmt(p)}% ℓ</span>
            <b style={{ color: mint }}>
              {fmt(v)} V · {fmt(i)} A
            </b>
            <span style={{ color: amber }}>
              R · {fmt(vr)} V · {fmt(ir)} A
            </span>
            <small>เส้นทึบไป R · เส้นประกลับ S</small>
          </div>
        </div>
      );
    },
    metrics: [
      ["คลื่นแรก", s.initial, "V"],
      ["Γᵣ", s.gr],
      ["Γₛ", s.gs],
      ["Vᵣ ที่ T", s.at(1, T).v, "V"],
      ["Vᵣ ที่ 3T", s.at(1, 3 * T).v, "V"],
      ["Vᵣ ที่ 5T", s.at(1, 5 * T).v, "V"],
    ],
    caption:
      "อ่านเวลาในแผนภาพจากบนลงล่าง ตัวเลขบนเส้นคือแรงดันที่เพิ่มในแต่ละเที่ยว · กราฟใช้เวลาถึงจริง CSV เก็บทุก T/40",
  });
}

export function study(
  id: TransmissionLab,
  v: number[],
  o: number[],
  update: (next: number[]) => void,
): Data {
  if (id === "surge") return surgeStudy(v);
  if (id === "travel") return travelStudy(v);
  if (id === "reflect") return reflectStudy(v, o[0]);
  if (id === "profile" || id === "sil") return profile(v, id === "sil");
  const [km, r, x, b, vr, mw, q, last] = v;
  if (id === "hvdc") {
    const h = dcLink(km, r, x, b, vr / 100);
    return {
      figure: (
        <>
          <div className="line-data">
            <b style={{ color: mint }}>AC → + / − DC → AC</b>
            <span>
              {fmt(x)} kV → {fmt(h.vr)} kV · {fmt(b)} kA
            </span>
          </div>
          <div className="pair tx-pair">
            <Bars
              items={[
                ["AC ต้นทาง", h.input],
                ["DC ต้นทาง", x * b],
                ["DC ปลายรับ", h.vr * b],
                ["AC ปลายรับ", h.output],
              ]}
              unit="MW"
            />
            <Bars
              items={[
                ["สูญเสียในสาย", h.loss],
                ["ทั้งสองสถานี", h.conversion],
              ]}
              unit="MW"
            />
          </div>
        </>
      ),
      values: [
        ["R วงรอบ", h.ohm, "Ω"],
        ["แรงดันรับ DC", h.vr, "kV"],
        ["AC ขาเข้า", h.input, "MW"],
        ["AC ขาออก", h.output, "MW"],
        ["สูญเสียในสาย", h.loss, "MW"],
        ["สูญเสียที่สถานี", h.conversion, "MW"],
        [
          "ประสิทธิภาพรวม",
          h.efficiency === null ? null : h.efficiency * 100,
          "%",
        ],
      ],
      caption:
        "กราฟกำลังส่งและกำลังสูญเสียใช้สเกลแยกกัน · ที่กระแสศูนย์ไม่กำหนดประสิทธิภาพรวม",
    };
  }
  if (id === "shortline") {
    const p = shortLoad(vr, mw, o[0] === 1),
      s = operate(line(km, r, x, 3).short, b, p.mw, p.q);
    return {
      figure: (
        <>
          <Drop vr={s.R.V} vs={s.S.V} />
          <div className="line-data">
            <b style={{ color: mint }}>
              Vᵣ {fmt(b)} kV → Vₛ {fmt(s.vs)} kV
            </b>
            <span>Regulation {fmt(s.reg)}%</span>
          </div>
        </>
      ),
      values: [["Pᵣ", p.mw, "MW"], ["Qᵣ", p.q, "Mvar"], ...results(s)],
      caption:
        "เฟเซอร์ต่อเฟส · เส้นประคือผลบวก Vᵣ + ZI · แรงดันในตารางใช้ค่าระหว่างสาย",
    };
  }
  const l = line(km, r, x, b),
    m = l.long;
  if (id === "lineparams") {
    const z = base(vr, mw);
    return {
      figure: (
        <>
          <PiView
            top={"Z = " + fmt(l.Z.re) + " + j" + fmt(l.Z.im) + " Ω"}
            left={"j" + fmt(l.Y.im * 5e5) + " µS"}
            right={"j" + fmt(l.Y.im * 5e5) + " µS"}
            flow={fmt(km) + " km"}
          />
          <div className="line-data">
            <b>
              {" "}
              Z = {fmt(l.Z.re / z.ohm, 5)} + j{fmt(l.Z.im / z.ohm, 5)} pu
            </b>
            <span>Y = j{fmt(l.Y.im * z.ohm, 5)} pu</span>
          </div>
        </>
      ),
      values: [
        ["R รวม", l.Z.re, "Ω"],
        ["X รวม", l.Z.im, "Ω"],
        ["b รวม", l.Y.im * 1e6, "µS"],
        ["Z ฐาน", z.ohm, "Ω"],
        ["I ฐาน", z.kA, "kA"],
        ["R", l.Z.re / z.ohm, "pu"],
        ["X", l.Z.im / z.ohm, "pu"],
        ["b", l.Y.im * z.ohm, "pu"],
      ],
      caption:
        "รูปแสดงการแบ่ง Y เป็นสองแขนของ nominal π · เลือกแบบจำลองตามความแม่นยำที่ต้องการ",
    };
  }
  if (id === "exactpi") {
    const { arm, branch } = equivalent(m),
      half = l.Y.im * 5e5;
    return {
      figure: (
        <>
          <PiView
            top={"|Z′| = " + fmt(mag(branch)) + " Ω"}
            left="Y′ / 2"
            right="Y′ / 2"
            flow={fmt(km) + " km"}
          />
          <div className="pair tx-pair">
            <Bars
              unit="Ω"
              items={[
                ["|Z| nominal", mag(l.Z)],
                ["|Z′| exact", mag(branch)],
              ]}
            />
            <Bars
              unit="µS"
              items={[
                ["|Y/2| nominal", half],
                ["|Y′/2| exact", mag(arm) * 1e6],
              ]}
            />
          </div>
        </>
      ),
      values: [
        ...parts("Z", l.Z, "Ω"),
        ...parts("Z′", branch, "Ω"),
        ...parts("Y/2", c(0, l.Y.im / 2), "µS", 1e6),
        ...parts("Y′/2", arm, "µS", 1e6),
        ["|Z′/Z|", mag(branch) / mag(l.Z)],
        ["|Y′/Y|", (mag(arm) * 1e6) / half],
      ],
      caption: "กราฟคู่แสดงขนาดของแต่ละแขน แยกหน่วย Ω กับ µS · ตรวจมุมประกอบในตาราง",
    };
  }
  if (id === "powercircle") {
    const z = circle(m, vr, mw, q);
    return {
      figure: (
        <>
          <div className="pair tx-pair">
            <CircleView data={z} />
            <div className="line-data">
              <b style={{ color: mint }}>● {fmt(z.point.re)} MW</b>
              <b>{fmt(z.point.im)} Mvar</b>
              <span>δ = {fmt(q)}°</span>
              <span style={{ color: amber }}>■ P สูงสุด {fmt(z.max)} MW</span>
              <button
                className="chip"
                onClick={() => update([...v.slice(0, 6), z.peak])}
              >
                มุมกำลังสูงสุด
              </button>
            </div>
          </div>
        </>
      ),
      values: [
        ["Pᵣ", z.point.re, "MW"],
        ["Qᵣ", z.point.im, "Mvar"],
        ["P สูงสุด", z.max, "MW"],
        ["δ ที่ P สูงสุด", z.peak, "°"],
        ["K แนวนอน", z.center.re, "MW"],
        ["K แนวตั้ง", z.center.im, "Mvar"],
        ["รัศมี", z.radius, "MVA"],
        ...parts("B", m.B, "Ω"),
      ],
      caption: "จุดกลมคือกำลังรับที่มุม δ ส่วนจุดสี่เหลี่ยมคือขอบขวา · สเกลสองแกนเท่ากัน",
    };
  }
  if (id === "seriescomp") {
    const split = o[0] ? last / 100 : undefined,
      comp = series(l, q / 100, split),
      a = circle(m, vr, mw, 0),
      d = circle(comp, vr, mw, 0);
    return {
      figure: (
        <>
          <PiView
            top={"−j" + fmt((l.Z.im * q) / 100) + " Ω"}
            left={o[0] ? undefined : "Y′ / 2"}
            right={o[0] ? undefined : "Y′ / 2"}
            split={split}
            flow={o[0] ? "p = " + fmt(last) + "%" : "Z′ − jXc"}
          />
          <Bars
            unit="MW"
            items={[
              ["Pmax เดิม", a.max],
              ["Pmax ชดเชย", d.max],
            ]}
          />
        </>
      ),
      values: [
        ["Xc", (l.Z.im * q) / 100, "Ω"],
        ["|B| เดิม", mag(m.B), "Ω"],
        ["Pmax เดิม", a.max, "MW"],
        ["Pmax ใหม่", d.max, "MW"],
        ["δ ที่ Pmax", d.peak, "°"],
        ...abcd(comp),
      ],
      caption:
        "ใช้ X รวมของสายเป็นฐานในการชดเชย · ค่าสูงสุดจากวงกลมกำลังเมื่อกำหนดขนาดแรงดันสองปลาย",
    };
  }
  if (id === "nominalpi") {
    const s = operate(l.nominal, vr, mw, q),
      half = c(0, l.Y.im / 2),
      ir = mul(half, s.R.V),
      is = mul(half, s.S.V),
      iz = add(ir, s.R.I);
    return {
      figure: (
        <>
          <PiView
            top={"Z = " + fmt(l.Z.re) + " + j" + fmt(l.Z.im) + " Ω"}
            left={fmt(amps(is)) + " A"}
            right={fmt(amps(ir)) + " A"}
            flow={"|Iz| " + fmt(amps(iz)) + " A"}
          />
          <div className="line-data">
            <span>
              |Iₛ| = {fmt(amps(s.S.I))} A · |Iᵣ| = {fmt(amps(s.R.I))} A
            </span>
          </div>
        </>
      ),
      values: [
        ["I ชาร์จ R", amps(ir), "A"],
        ["I ชาร์จ S", amps(is), "A"],
        ["|Iz|", amps(iz), "A"],
        ["|Iᵣ|", amps(s.R.I), "A"],
        ...results(s),
        ...abcd(l.nominal),
      ],
      caption: "ค่าข้างแขนขนานคือขนาดกระแสชาร์จแต่ละด้าน · รวมกระแสด้วยเฟเซอร์",
    };
  }
  const s = operate(m, vr, mw, q);
  if (id === "shuntcomp") {
    const a = reactor(l, last / 100).A,
      z = regulation(s.vs, vr, a);
    return {
      figure: (
        <Bars
          items={[
            ["มีโหลด", vr],
            ["ปลดโหลด", s.open],
            ["ต่อรีแอกเตอร์", z.open],
          ]}
          unit="kV"
        />
      ),
      values: [
        ["Vₛ คงที่", s.vs, "kV"],
        ["Vᵣ เดิมเมื่อปลด", s.open, "kV"],
        ["Vᵣ ต่อรีแอกเตอร์", z.open, "kV"],
        ["Regulation เดิม", s.reg, "%"],
        ["หลังชดเชย", z.reg, "%"],
        ["ซัสเซปแตนซ์รีแอกเตอร์", -l.Y.im * last * 1e4, "µS"],
        ["Q รีแอกเตอร์", (z.open ** 2 * l.Y.im * last) / 100, "Mvar"],
        ...parts("A รวม", a),
      ],
      caption: "ทุกแท่งแสดงขนาดแรงดันระหว่างสายด้าน R · เปลี่ยนเฉพาะวงจรเมื่อไม่มีโหลด",
    };
  }
  if (id === "compareline") {
    const a = operate(l.short, vr, mw, q),
      n = operate(l.nominal, vr, mw, q);
    const comparison = (name: string, h: State): Metric[] => [
      ["Vₛ " + name, h.vs, "kV"],
      ["Iₛ " + name, amps(h.S.I), "A"],
      ["Reg " + name, h.reg, "%"],
      ["ΔV " + name, s.vs ? 100 * (h.vs / s.vs - 1) : null, "%"],
      [
        "ΔI " + name,
        mag(s.S.I) ? 100 * (mag(h.S.I) / mag(s.S.I) - 1) : null,
        "%",
      ],
    ];
    return {
      figure: (
        <div className="pair tx-pair">
          <Bars
            items={[
              ["Short", a.vs],
              ["Nominal π", n.vs],
              ["Long", s.vs],
            ]}
            unit="kV"
          />
          <Bars
            items={[
              ["Short", amps(a.S.I)],
              ["Nominal π", amps(n.S.I)],
              ["Long", amps(s.S.I)],
            ]}
            unit="A"
          />
        </div>
      ),
      values: [
        ["Vₛ Long", s.vs, "kV"],
        ["Iₛ Long", amps(s.S.I), "A"],
        ["Reg Long", s.reg, "%"],
        ...comparison("Short", a),
        ...comparison("π", n),
      ],
      caption:
        "แรงดันระหว่างสายและกระแสที่ S · Δ บวกเมื่อแบบประมาณให้ขนาดสูงกว่าสายกระจาย",
    };
  }
  const z = base(vr, last);
  return {
    figure: (
      <>
        <div className="line-data">
          <b style={{ color: mint }}>
            S · {fmt(s.vs)} kV ∠{fmt(arg(s.S.V))}°
          </b>
          <span>
            {fmt(amps(s.S.I))} A → {fmt(km)} km → {fmt(amps(s.R.I))} A
          </span>
          <b style={{ color: amber }}>R · {fmt(vr)} kV ∠0°</b>
        </div>
        <Bars
          items={[
            ["Pₛ", s.power.re],
            ["Pᵣ", mw],
            ["สูญเสีย", s.loss],
          ]}
          unit="MW"
        />
      </>
    ),
    values: [
      ...results(s),
      ["Vₛ", s.vs / vr, "pu"],
      ["Iₛ", mag(s.S.I) / z.kA, "pu"],
      ["αℓ", l.gamma.re * km, "Np"],
      ["βℓ", l.gamma.im * km, "rad"],
      ["λ", (2 * Math.PI) / l.gamma.im, "km"],
      ...parts("Zc", l.zc, "Ω"),
      ...abcd(m),
    ],
    caption: "ใช้ Vᵣ เป็นแกนอ้างอิงและฐานแรงดัน · ค่าบนแท่งเป็นกำลังจริงรวมสามเฟส",
  };
}
export default function Transmission({ id }: { id: TransmissionLab }) {
  return (
    <Experiment
      key={id}
      id={id}
      conf={routeConfigs[id]}
      solve={(v, o, u) => study(id, v, o, u)}
    />
  );
}
