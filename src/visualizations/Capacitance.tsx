import { Experiment, type Data, type Metric } from "../components/Experiment";
import { fmt } from "../components/LabShell";
import { capConfigs } from "../content/chapter-05/labs";
import type { CapLab } from "../content/catalog";
import {
  electricAt,
  electric,
  potential,
  pairCap,
  equilateral,
  capLayout,
  capBundle,
  earthCap,
  twinCircuit,
  charging,
  chargingAt,
} from "../simulations/capacitance";
import { arg, mag } from "../math/complex";
import { Chart, colors, type Point } from "./Chart";
import { motion } from "./Motion";
import { BundleView, Bars } from "./LineGeometry";
import {
  ChargeField,
  PairPicture,
  EqualView,
  CapPositions,
  Images,
  Tower,
  ChargingPhasors,
} from "./CapGeometry";
const [mint, amber, , pink] = colors;
function cycle(hz: number) {
  const end = 1000 / hz;
  return {
    end,
    step: end / 24,
    rate: 5,
    unit: "ms",
    samples: 240,
    cycle: true,
  };
}
function electricStudy([r, x, rms, er, hz]: number[]): Data {
  const at = (t: number) => electricAt(r, x, rms, er, hz, t),
    z = electric(r, x, rms, er);
  const surface = electric(r, r, rms, er),
    bound = z.E * Math.SQRT2 || 1;
  return motion({
    ...cycle(hz),
    columns: ["E_kV_m", "D_nC_m2", "q_nC_m"],
    at: (t) => {
      const p = at(t);
      return [p.E, p.D, p.q];
    },
    lines: [[0, "E(x,t)"]],
    y: "E (kV/m)",
    extent: [-bound, bound],
    frame: (t) => {
      const p = at(t),
        dir =
          Math.abs(p.q) < 1e-9
            ? "ประจุเป็นศูนย์"
            : p.q > 0
              ? "สนามภายนอกชี้ออก"
              : "สนามภายนอกชี้เข้า";
      return (
        <div className="pair tx-pair">
          <ChargeField r={r} x={x} rms={rms} q={p.q} />
          <div className="line-data">
            <strong style={{ color: p.q < 0 ? amber : mint }}>{dir}</strong>
            <span style={{ color: pink }}>
              x = {fmt(x)} mm · {x < r ? "ในโลหะ" : x === r ? "ที่ผิว" : "นอกผิว"}
            </span>
            <span>q = {fmt(p.q)} nC/m</span>
            <span>D = {fmt(p.D)} nC/m²</span>
            <span style={{ color: mint }}>E = {fmt(p.E)} kV/m</span>
          </div>
        </div>
      );
    },
    metrics: [
      ["E ที่จุดวัด RMS", z.E, "kV/m"],
      ["E ที่ผิว RMS", surface.E, "kV/m"],
      ["E ยอดที่จุดวัด", z.E * Math.SQRT2, "kV/m"],
      ["D ที่จุดวัด RMS", z.D, "nC/m²"],
      ["คาบ", 1000 / hz, "ms"],
      ["ระยะ x/r", x / r],
    ],
    caption:
      "จุดสีชมพูคือหัววัด · ลูกศรบอกทิศสนามภายนอก รัศมีภาพและระยะหัววัดขยายเพื่อให้อ่านง่าย กราฟแสดงค่าขณะหนึ่ง ทิศออกจากแกนเป็นบวก",
  });
}
function potentialStudy([r, d1, d2, q, er]: number[]): Data {
  const z = potential(r, d1, d2, q, er);
  const lo = Math.min(d1, d2),
    hi = Math.max(d1, d2),
    end = Math.max(hi, lo + 0.001),
    scale = end - lo < 0.05 ? 1000 : 1;
  const series: Point[] = Array.from({ length: 201 }, (_, i) => {
    const x = lo * (end / lo) ** (i / 200);
    return [x * scale, electric(r, Math.max(r, 1000 * x), q, er).E];
  });
  const lim = Math.abs(series[0][1]) * 1.08 || 1;
  return {
    figure: (
      <>
        <div className="line-data">
          <span>
            D₁ = {fmt(d1)} m　→　D₂ = {fmt(d2)} m
          </span>
          <strong style={{ color: mint }}>V₁ − V₂ = {fmt(z.v, 5)} kV</strong>
          <span>
            {z.v > 0
              ? "จุด 1 มีศักย์สูงกว่า"
              : z.v < 0
                ? "จุด 2 มีศักย์สูงกว่า"
                : "ทั้งสองจุดมีศักย์เท่ากัน"}
          </span>
        </div>
        <Chart
          xUnit={scale === 1 ? "x (m)" : "x (mm)"}
          yUnit="E (kV/m)"
          domain={[lo * scale, end * scale]}
          range={q >= 0 ? [0, lim] : [-lim, 0]}
          series={[{ name: "สนามตามแนวรัศมี", points: series }]}
          areas={
            d1 === d2
              ? []
              : [
                  {
                    points: [
                      [lo * scale, 0],
                      ...series.filter(([x]) => x < hi * scale),
                      [hi * scale, d1 > d2 ? z.e1 : z.e2],
                      [hi * scale, 0],
                    ],
                    color: mint,
                  },
                ]
          }
          dots={[
            [d1 * scale, z.e1],
            [d2 * scale, z.e2],
          ]}
        />
      </>
    ),
    values: [
      ["V₁₂", z.v, "kV"],
      ["E₁", z.e1, "kV/m"],
      ["E₂", z.e2, "kV/m"],
      ["D₂ / D₁", z.ratio],
      ["ln(D₂ / D₁)", Math.log(z.ratio)],
    ],
    caption:
      "จุดแรกสีเขียว จุดปลายสีส้ม · แรเงาช่วงอินทิเกรต เมื่อเดินจากขวาไปซ้ายให้กลับเครื่องหมายของพื้นที่เชิงพีชคณิต" +
      (scale === 1000 ? " · แกนระยะใช้ mm ให้แปลงเป็น m ก่อนหาพื้นที่" : ""),
  };
}
function chargingStudy(v: number[]): Data {
  const [C, km, kv, hz, baseKV, baseMVA] = v,
    z = charging(C, km, kv, hz, baseKV, baseMVA);
  return motion({
    ...cycle(hz),
    columns: ["v_over_peak", "i_over_peak", "v_kV", "i_A", "p_phase_MW"],
    at: (t) => {
      const s = chargingAt(z, t);
      return [
        s.v / (Math.SQRT2 * z.V),
        s.i / (Math.SQRT2 * z.I),
        s.v,
        s.i,
        s.p,
      ];
    },
    lines: [
      [0, "v / Vยอด"],
      [1, "i / Iยอด"],
    ],
    y: "เทียบค่ายอด",
    extent: [-1.1, 1.1],
    frame: (t) => <ChargingPhasors z={z} t={t} />,
    metrics: [
      ["C รวมต่อเฟส", z.microF, "µF"],
      ["B รวมต่อเฟส", z.mS, "mS"],
      ["|Xc| ทั้งสาย", z.ohm, "Ω"],
      ["แรงดันเฟส RMS", z.V, "kV"],
      ["กระแสชาร์จ RMS", z.I, "A"],
      ["B บนฐาน", z.Bpu, "pu"],
      ["Q รับรวมสามเฟส", z.Qabs, "Mvar"],
      ["Q จ่ายรวมสามเฟส", z.Q, "Mvar"],
      ["เวลาที่นำ", 250 / hz, "ms"],
    ],
    caption:
      "เวกเตอร์ทั้งสองเทียบกับค่ายอดของตัวเอง อ่านค่าขณะหนึ่งบนแกนนอน กราฟเส้นทึบเป็นแรงดัน เส้นประเป็นกระแส · pₐ คือกำลังจริงขณะหนึ่งของเฟส a ค่าเฉลี่ยหนึ่งคาบเป็นศูนย์",
  });
}
function study(
  id: CapLab,
  v: number[],
  choices: number[],
  update: (v: number[]) => void,
): Data {
  const [a, b, c, d, e, f, g] = v;
  switch (id) {
    case "electric":
      return electricStudy(v);
    case "potential":
      return potentialStudy(v);
    case "paircap": {
      const { ab, n } = pairCap(a, b, c, d);
      return {
        figure: <PairPicture a={a} b={b} d={c} ab={ab.C} n={n?.C} />,
        values: [
          ["Cab", ab.C, "nF/km"],
          ["Bab", ab.Bmi, "µS/mi"],
          ["|Xab|", ab.Xmi, "kΩ·mi"],
          ["Cn", n?.C ?? null, "nF/km"],
          ["Bn", n?.Bmi ?? null, "µS/mi"],
          ["|Xn|", n?.Xmi ?? null, "kΩ·mi"],
          ["Bab ต่อ km", ab.B, "µS/km"],
          ["Bn ต่อ km", n?.B ?? null, "µS/km"],
        ],
        caption:
          (n
            ? "ด้านล่างคือ Cn สองตัวอนุกรมกัน หน่วย nF/km จุด n คือจุดกึ่งกลางทางไฟฟ้า"
            : "รัศมีต่างกัน แสดงเฉพาะค่าระหว่างสาย ขีดในช่อง n หมายถึงงดใช้สมมูลแบบสมมาตร") +
          ((1000 * c) / Math.max(a, b) < 50
            ? " · สายอยู่ใกล้กันมาก การประมาณประจุสม่ำเสมออาจคลาดเคลื่อน"
            : ""),
      };
    }
    case "eqcap": {
      const z = equilateral(a, b, c, d, e);
      return {
        figure: <EqualView z={z} d={b} r={a} />,
        values: [
          ["Cn", z.C, "nF/km"],
          ["Van RMS", z.V, "kV"],
          ["|qₐ|", z.q, "nC/m"],
          ["B ต่อ km", z.B, "µS/km"],
          ["I ชาร์จต่อเฟส", z.I, "A"],
          ["Q จ่ายสามเฟส", z.Q, "Mvar"],
        ],
        caption:
          "ภาพซ้ายแสดงระยะด้านเท่าโดยย่อ ภาพขวาอ้าง Van ที่ 0° ผลรวม Vab กับ Vac อยู่บนแกนเดียวกับ Van · จุดบนกราฟคือระยะที่เลือก",
      };
    }
    case "caplayout": {
      const z = capLayout(a, b, c, d, e, f, g);
      const sectionMetrics: Metric[] = z.sections.flatMap((p, i): Metric[] => [
        ["Re Vab ช่วง " + (i + 1), p.re, "kV"],
        ["Im Vab ช่วง " + (i + 1), p.im, "kV"],
      ]);
      return {
        figure: (
          <CapPositions z={z} move={(x, h) => update([a, b, x, h, e, f, g])} />
        ),
        values: [
          ["Deq", z.D, "m"],
          ["Cn", z.C, "nF/km"],
          ["|Xc| ต่อเฟส", z.Xmi, "kΩ·mi"],
          ["|Xc| ทั้งสาย", z.ohm, "Ω"],
          ["I ชาร์จต่อไมล์", z.IperMile, "A/mi"],
          ["I ชาร์จต่อเฟส", z.I, "A"],
          ["Q จ่ายสามเฟส", z.Q, "Mvar"],
          ["|Vab เฉลี่ย|", mag(z.avg), "kV"],
          ["มุม Vab เฉลี่ย", arg(z.avg), "°"],
          ...sectionMetrics,
        ],
        caption:
          "วงชมพูคือตำแหน่งที่ 2 · ตัวอักษรแสดงเฟสในแต่ละช่วง ปรับตำแหน่งแล้วสังเกตว่าเฟเซอร์รายช่วงเปลี่ยนได้ แม้เฟเซอร์เฉลี่ยจะยังเท่ากับแรงดันระหว่างสายที่กำหนด" +
          ((Math.min(...z.ds) * 1000) / a < 50
            ? " · ระยะน้อยกว่า 50 เท่าของรัศมี ผลประมาณอาจคลาดเคลื่อน"
            : ""),
      };
    }

    case "earth": {
      const z = earthCap(a, b, c, d, e, f);
      return {
        figure: <Images z={z} />,
        values: [
          ["Deq", z.D, "m"],
          ["H ตรงเฉลี่ยเรขาคณิต", z.Hs, "m"],
          ["H ทแยงเฉลี่ยเรขาคณิต", z.Hm, "m"],
          ["พจน์แก้ผลดิน", z.correction],
          ["C ไม่คิดดิน", z.bare.C, "nF/km"],
          ["C รวมผลดิน", z.ground.C, "nF/km"],
          ["C เพิ่ม", z.increase, "%"],
          ["B รวมผลดิน", z.ground.B, "µS/km"],
          ["|Xc| รวมผลดิน", z.ground.X, "kΩ·km"],
          ...z.mutual.map((v, i): Metric => [["H₁₂", "H₂₃", "H₃₁"][i], v, "m"]),
        ],
        caption:
          "เส้นระดับ 0 V คือผิวดิน วงประใต้ดินคือประจุภาพ ระยะที่เลือกแสดงด้วยเส้นทึบ หน่วย m · ภาพขยายความสูงและระยะด้านข้างแยกกัน คำนวณด้วยพิกัดจริง",
      };
    }
    case "capbundle": {
      const n = choices[0] + 1,
        all = [1, 2, 3, 4].map((k) => capBundle(k, a, b, c, d)),
        z = all[n - 1];
      return {
        figure: (
          <>
            <BundleView
              capacitive
              z={{ a: z.points, sb: z.rc }}
              d={b}
              spacing={c}
            />
            <Bars
              items={all.map((s, i) => [
                (i === n - 1 ? "• " : "") + (i + 1) + " เส้น",
                s.C,
              ])}
              unit="nF/km"
            />
          </>
        ),
        values: [
          ["รัศมีสำหรับ C", 1000 * z.rc, "mm"],
          ["Deq", z.D, "m"],
          ["Cn", z.C, "nF/km"],
          ["B", z.B, "µS/km"],
          ["|Xc|", z.X, "kΩ·km"],
          ["|Xc| ต่อไมล์", z.Xmi, "kΩ·mi"],
          ["C เพิ่มจากสายเดี่ยว", 100 * (z.C / all[0].C - 1), "%"],
        ],
        caption:
          "ภาพขยายหนึ่งมัด จุดหน้าแถบคือจำนวนเส้นที่เลือก ทุกแถบใช้ระยะระหว่างศูนย์กลางมัด" +
          (c / b < 15
            ? " · D/d ต่ำกว่า 15 ควรระวังความคลาดเคลื่อนของการประมาณระยะในมัดหลายเส้น"
            : ""),
      };
    }
    case "duplex": {
      const z = twinCircuit(a, b, c, d, e, f, choices[0] === 0);
      return {
        figure: <Tower z={z} />,
        values: [
          ["Deq", z.D, "ft"],
          ["Ds สำหรับ L", z.ds, "ft"],
          ["DsC สำหรับ C", z.rc, "ft"],
          ["L ต่อเฟส", z.inductive.L, "mH/km"],
          ["XL ต่อเฟส", z.inductive.Xmile, "Ω/mi"],
          ["C ต่อเฟส", z.C, "nF/km"],
          ["B ต่อเฟส", z.Bmi, "µS/mi"],
          ["B ต่อ km", z.B, "µS/km"],
          ...z.groups.map((v, i): Metric => [
            ["Dab", "Dbc", "Dca"][i],
            v,
            "ft",
          ]),
        ],
        caption:
          "ผลรวมสองวงจรต่อเฟส · เส้นทึบเชื่อมตัวนำฝั่งเดียวกัน เส้นประข้ามฝั่ง หารากที่สี่ของผลคูณระยะจริงทั้งสี่เพื่อหา GMD แต่ละคู่ ภาพจัดระยะเพื่อให้อ่านชื่อได้",
      };
    }
    case "charging":
      return chargingStudy(v);
  }
}
export default function Capacitance({ id }: { id: CapLab }) {
  return (
    <Experiment
      key={id}
      id={id}
      conf={capConfigs[id]}
      solve={(v, choices, update) => study(id, v, choices, update)}
    />
  );
}
