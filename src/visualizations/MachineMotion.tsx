import { fmt } from "../components/LabShell";
import { colors, Diagram } from "./Chart";
import { mag, rad } from "../math/complex";
import {
  rotatingField,
  generated,
  parkStudy,
  faultEnvelope,
} from "../simulations/synchronousMachine";
import { motion } from "./Motion";
function Pointer({
  angle,
  length,
  color,
}: {
  angle: number;
  length: number;
  color: string;
}) {
  if (Math.abs(length) < 1e-8) return null;
  const n = Math.abs(length);
  return (
    <g
      transform={"rotate(" + (-angle + (length < 0 ? 180 : 0)) + ")"}
      fill={color}
      stroke={color}
    >
      <line x2={n} strokeWidth="2.5" />
      {n > 8 && <path d={"M" + n + " 0l-7 -3v6Z"} />}
    </g>
  );
}
const [mint, orange, blue, pink] = colors;
function PolarGrid() {
  return (
    <>
      <circle r={73} stroke="#45637d" fill="none" />
      <path d="M-85 0H85M0 -85V85" stroke="#395674" strokeDasharray="4 4" />
    </>
  );
}

function Shaft({
  poles,
  s,
}: {
  poles: number;
  s: ReturnType<typeof rotatingField>;
}) {
  return (
    <Diagram
      label={"โรเตอร์ " + poles + " ขั้ว มุมกล " + fmt(s.mechanical, 1) + " องศา"}
      box="-108 -100 216 223"
    >
      <circle r={87} stroke="#34506a" strokeWidth={10} fill="none" />
      {Array.from({ length: 36 }, (_, i) => (
        <path
          key={i}
          d="M82 0h9"
          stroke="#0d263c"
          strokeWidth={2}
          transform={"rotate(" + i * 10 + ")"}
        />
      ))}
      <path d="M73 0H101" stroke="white" strokeDasharray="3 3" />
      <g transform={"rotate(" + -s.mechanical + ")"}>
        {Array.from({ length: poles }, (_, i) => {
          const half = Math.PI / poles - 0.035,
            x = 73 * Math.cos(half),
            y = 73 * Math.sin(half),
            angle = (i * 360) / poles;
          return (
            <g key={i} transform={"rotate(" + angle + ")"}>
              <path
                d={
                  "M0 0 L" +
                  x +
                  " " +
                  -y +
                  " A73 73 0 0 1 " +
                  x +
                  " " +
                  y +
                  " Z"
                }
                fill={i % 2 ? "#254f7b" : "#08665f"}
              />
              <text
                x={52}
                y={5}
                textAnchor="middle"
                fill={i % 2 ? blue : mint}
                transform={"rotate(" + (s.mechanical - angle) + " 52 0)"}
              >
                {i % 2 ? "S" : "N"}
              </text>
            </g>
          );
        })}
        <circle r={27} fill="#122d47" stroke="#68879e" />
        <circle cx={69} r={4} fill={orange} />
        <circle r={6} fill="white" />
      </g>
      <text y={111} textAnchor="middle">
        θm = {fmt(s.mechanical, 1)}°
      </text>
    </Diagram>
  );
}

export function fieldMotion([hz, poles, peak]: number[], reverse: boolean) {
  const calc = (t: number) => rotatingField(hz, poles, peak, reverse, t),
    period = 1000 / hz;
  const s = calc(0);
  return motion({
    end: (period * poles) / 2,
    step: period / 24,
    rate: 5,
    unit: "ms",
    cycle: true,
    columns: [
      "Fa_At",
      "Fb_At",
      "Fc_At",
      "F_re_At",
      "F_im_At",
      "theta_e_deg",
      "theta_m_deg",
    ],
    samples: (120 * poles) / 2,
    at: (t) => {
      const z = calc(t);
      return [
        ...z.components,
        z.vector.re,
        z.vector.im,
        z.electrical,
        z.mechanical,
      ];
    },
    lines: [
      [0, "Fa"],
      [1, "Fb"],
      [2, "Fc"],
    ],
    y: "F (A·รอบ)",
    extent: [-peak, peak],
    frame: (t) => {
      const z = calc(t);
      return (
        <>
          <div className="pair machine-pair">
            <Shaft poles={poles} s={z} />
            <Diagram
              label="เวกเตอร์แรงขับแม่เหล็กแต่ละเฟสกับผลรวมในระนาบไฟฟ้า"
              box="-108 -100 216 223"
            >
              <PolarGrid />
              {z.components.map((v, i) => (
                <g key={i}>
                  <path
                    d="M-73 0H73"
                    transform={"rotate(" + -120 * i + ")"}
                    stroke="#52708a"
                    strokeDasharray="2 4"
                  />
                  <Pointer
                    angle={120 * i}
                    length={(v * 49) / peak}
                    color={colors[i]}
                  />
                </g>
              ))}
              <Pointer
                angle={Math.atan2(z.vector.im, z.vector.re) / rad}
                length={(mag(z.vector) * 49) / peak}
                color={pink}
              />
              <text x={87} y={5} fill={mint}>
                a
              </text>
              <text x={-47} y={-73} fill={orange}>
                b
              </text>
              <text x={-47} y={80} fill={blue}>
                c
              </text>
              <text y={111} textAnchor="middle">
                θe = {fmt(z.electrical, 1)}°
              </text>
            </Diagram>
          </div>
          <div className="legend">
            <span style={{ color: orange }}>● ตำแหน่งเพลา</span>
            <span style={{ color: pink }}>
              ลูกศรยาว · |ΣF| = {fmt(mag(z.vector))} A·รอบ
            </span>
          </div>
        </>
      );
    },
    metrics: [
      ["ความเร็วเพลา", s.rpm, "rpm"],
      ["จำนวนคู่ขั้ว", poles / 2],
      ["คาบไฟฟ้า", period, "ms"],
      ["หนึ่งรอบเพลา", (period * poles) / 2, "ms"],
      ["สนามรวม", mag(s.vector), "A·รอบ"],
    ],
    caption:
      "ภาพเพลาแสดงขั้ว N และ S สลับกัน ส่วนเวกเตอร์อยู่ในระนาบไฟฟ้า ลูกศรสั้นคือองค์ประกอบแต่ละเฟส ความเร็วติดลบหมายถึงหมุนตามเข็มนาฬิกา",
  });
}

export function generationMotion([hz, m, field, delta]: number[]) {
  const calc = (t: number) => generated(hz, m, field, delta, t),
    period = 1000 / hz,
    s = calc(0),
    peak = s.peak || 1;
  return motion({
    end: period,
    step: period / 24,
    rate: 5,
    unit: "ms",
    cycle: true,
    samples: 240,
    columns: [
      "ea_V",
      "eb_V",
      "ec_V",
      "lambda_a_Wbt",
      "lambda_b_Wbt",
      "lambda_c_Wbt",
      "theta_d_deg",
    ],
    at: (t) => {
      const z = calc(t);
      return [...z.emf, ...z.flux, z.theta];
    },
    lines: [
      [0, "ea"],
      [1, "eb"],
      [2, "ec"],
    ],
    extent: [-peak, peak],
    y: "e (V)",
    frame: (t) => {
      const z = calc(t);
      return (
        <div className="pair machine-pair">
          <Diagram
            label="ตำแหน่งแกน d และ q เทียบแกนเฟส a"
            box="-110 -103 220 214"
          >
            <PolarGrid />
            <Pointer angle={z.theta} length={75} color={orange} />
            <Pointer angle={z.theta - 90} length={64} color={mint} />
            {["d", "q"].map((label, i) => {
              const a = (z.theta - i * 90) * rad;
              return (
                <text
                  key={i}
                  x={88 * Math.cos(a)}
                  y={5 - 88 * Math.sin(a)}
                  textAnchor="middle"
                  fill={i ? mint : orange}
                >
                  {label}
                </text>
              );
            })}
          </Diagram>
          <div className="sm-data">
            <span>θd = {fmt(z.theta % 360, 1)}°</span>
            <span style={{ color: orange }}>
              λa = {fmt(z.flux[0], 4)} Wb·รอบ
            </span>
            {z.emf.map((v, i) => (
              <span key={i} style={{ color: colors[i] }}>
                e{"abc"[i]} = {fmt(v)} V
              </span>
            ))}
          </div>
        </div>
      );
    },
    metrics: [
      ["ยอดแรงดัน", s.peak, "V"],
      ["RMS ต่อเฟส", s.rms, "V"],
      ["RMS สาย Y", s.line, "V"],
      ["คาบ", period, "ms"],
    ],
    caption:
      "แกน a อยู่ทางขวา · แกน d นำ q อยู่ 90° ไฟฟ้า · ความยาวลูกศรแสดงทิศแกนเท่านั้น แรงดันในกราฟคำนวณจากอนุพันธ์ฟลักซ์คล้อง",
  });
}

export function parkMotion([hz, amps, lag, delta, offset]: number[]) {
  const calc = (t: number) => parkStudy(hz, amps, lag, delta, offset, t),
    period = 1000 / hz,
    s = calc(0),
    peak = Math.SQRT2 * amps + Math.abs(offset) || 1;
  const scale = 65 / (Math.sqrt(3) * amps || 1);
  return motion({
    end: period,
    step: period / 24,
    rate: 5,
    unit: "ms",
    cycle: true,
    samples: 240,
    columns: [
      "ia_A",
      "ib_A",
      "ic_A",
      "id_A",
      "iq_A",
      "i0_A",
      "inverse_error_A",
    ],
    at: (t) => {
      const z = calc(t);
      return [...z.abc, ...z.dq, z.error];
    },
    lines: [
      [0, "ia"],
      [1, "ib"],
      [2, "ic"],
    ],
    extent: [-peak, peak],
    y: "i (A)",
    frame: (t) => {
      const z = calc(t),
        [d, q, o] = z.dq;
      return (
        <div className="pair machine-pair">
          <Diagram
            label="แกนหมุน d และ q กับเวกเตอร์กระแสในระนาบไฟฟ้า"
            box="-103 -105 206 210"
          >
            <PolarGrid />
            <g transform={"rotate(" + -z.theta + ")"}>
              <path
                d="M-78 0H78 M0 -78V78"
                stroke="#8ca4bd"
                strokeDasharray="6 4"
              />
              <line
                x1={d * scale}
                y1="0"
                x2={d * scale}
                y2={q * scale}
                stroke={orange}
                strokeWidth="2"
              />
              <Pointer angle={0} length={d * scale} color={mint} />
              <Pointer
                angle={-Math.atan2(q, d) / rad}
                length={Math.hypot(d, q) * scale}
                color={pink}
              />
            </g>
            {["d", "q"].map((name, i) => {
              const a = (z.theta - i * 90) * rad;
              return (
                <text
                  key={name}
                  x={89 * Math.cos(a)}
                  y={5 - 89 * Math.sin(a)}
                  fill={colors[i]}
                  textAnchor="middle"
                >
                  {name}
                </text>
              );
            })}
          </Diagram>
          <div className="sm-data">
            <span>θd = {fmt(z.theta % 360, 1)}°</span>
            <span style={{ color: mint }}>id = {fmt(d)} A</span>
            <span style={{ color: orange }}>iq = {fmt(q)} A</span>
            <span>i₀ = {fmt(o)} A</span>
            <span>Δmax = {fmt(z.error, 6)} A</span>
          </div>
        </div>
      );
    },
    metrics: [
      ["id", s.dq[0], "A"],
      ["iq", s.dq[1], "A"],
      ["i₀", s.dq[2], "A"],
      ["ผลรวม i²", s.dq.reduce((sum, x) => sum + x * x, 0), "A²"],
    ],
    caption:
      "ลูกศรสีชมพูคือเวกเตอร์กระแสจาก id และ iq ในกรอบสเตเตอร์ แกนหมุนตาม θd ส่วน Δmax คือความคลาดเคลื่อนสูงสุดในการแปลงกลับทั้งสามเฟส",
  });
}

export function decayMotion(
  [e, xd, x1, x2, t1, t2, hz]: number[],
  long: boolean,
) {
  const z = faultEnvelope(e, xd, x1, x2, t1, t2, hz),
    end = long ? 5 : 0.2;
  const max = Math.SQRT2 * z.initial;
  return motion({
    end,
    step: 1 / (hz * 12),
    rate: long ? 1 : 0.05,
    unit: "s",
    cycle: false,
    samples: Math.max(480, Math.ceil(32 * hz * end)),
    columns: [
      "I_rms_pu",
      "i_ac_pu",
      "transient_pu",
      "subtransient_pu",
      "steady_pu",
    ],
    at: (t) => {
      const p = z.at(t);
      return [p.rms, p.instant, p.transient, p.subtransient, z.steady];
    },
    lines: long
      ? [
          [0, "I RMS"],
          [2, "ส่วน T′"],
          [3, "ส่วน T″"],
          [4, "คงตัว"],
        ]
      : [
          [0, "I RMS"],
          [1, "i AC"],
        ],
    extent: long ? [0, z.initial * 1.05] : [-max, max],
    y: "I (pu)",
    frame: (t) => {
      const p = z.at(t);
      return (
        <>
          <div className="legend">
            I RMS = {fmt(p.rms, 5)} pu · i AC = {fmt(p.instant, 5)} pu
          </div>
          <Diagram label="ส่วนประกอบของกระแสสมมาตร" box="0 0 352 116">
            {[z.steady, p.transient, p.subtransient].map((v, i) => (
              <g key={i} transform={"translate(0 " + (i * 37 + 5) + ")"}>
                <text x="4" y="16">
                  {["I∞", "ΔI′", "ΔI″"][i]}
                </text>
                <rect
                  x="49"
                  y="5"
                  width={204}
                  height="11"
                  rx="4"
                  fill="#2d4b64"
                />
                <rect
                  x="49"
                  y="5"
                  width={(204 * v) / z.initial}
                  height="11"
                  rx="4"
                  fill={[pink, blue, "#ffb66c"][i]}
                />
                <text x="344" y="16" textAnchor="end">
                  {fmt(v, 4)}
                </text>
              </g>
            ))}
          </Diagram>
        </>
      );
    },
    metrics: [
      ["I″ เริ่มต้น", z.initial, "pu"],
      ["I′ ต่อเส้นกลับ", z.prime, "pu"],
      ["I∞ คงตัว", z.steady, "pu"],
      ["I ที่ 1 คาบ", z.at(1 / hz).rms, "pu"],
      ["I ที่ 5 คาบ", z.at(5 / hz).rms, "pu"],
    ],
    caption:
      "แถบทั้งสามรวมได้ I RMS ณ เวลาเคอร์เซอร์ · ค่ายอดของคลื่น AC เท่ากับ √2 เท่าของซอง RMS เมื่อแอมพลิจูดคงที่ · I′ เป็นค่าจากการต่อซองช่วงทรานเชียนต์กลับมาที่ t = 0",
  });
}
