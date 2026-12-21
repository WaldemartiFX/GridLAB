import { useId } from "react";
import { type MachineLab } from "../content/catalog";
import { machineConfigs } from "../content/chapter-03/labs";
import { Experiment, type Data } from "../components/Experiment";
import { fmt } from "../components/LabShell";
import { c, mag, polar, rad } from "../math/complex";
import { bases, generator } from "../simulations/circuits";
import {
  machineCircuit,
  excitation,
  capability,
  capabilityBand,
  type Limits,
  dqVoltage,
  reactances,
  parallelFault,
} from "../simulations/synchronousMachine";
import {
  fieldMotion,
  generationMotion,
  parkMotion,
  decayMotion,
} from "./MachineMotion";
import { Rotor, vectors } from "./Calculators";
import { Chart, colors, Diagram, type Point } from "./Chart";

const [mint, orange, blue, pink] = colors;
const limits = ["กระแสสเตเตอร์", "สนามโรเตอร์", "กำลังต้นกล", "มุมจำกัด"];
function CapabilityPlot({
  l,
  p,
  q,
  choose,
}: {
  l: Limits;
  p: number;
  q: number;
  choose: (p: number, q: number) => void;
}) {
  const id = useId();
  const z = capability(p, q, l);
  const span = Math.max(
    1,
    Math.ceil(4 * Math.max(z.stator, p, Math.abs(q))) / 4,
  );
  const unit = 164 / span,
    X = (x: number) => 54 + x * unit,
    Y = (y: number) => 193 - y * unit;
  const upper: Point[] = [],
    lower: Point[] = [];
  const bound = Math.min(l.pm, z.rotor, z.stator);
  for (let i = 0; i <= 360; i++) {
    const a = (bound * i) / 360,
      band = capabilityBand(a, l);
    if (band) {
      upper.push([X(a), Y(band.high)]);
      lower.push([X(a), Y(band.low)]);
    }
  }
  const ok = !z.violations.length;
  return (
    <div className="sm-cap">
      <div className="legend">
        {limits.map((n, i) => (
          <span key={n} style={{ color: colors[i] }}>
            {["━", "┅", "┈", "╌"][i]} {n}
          </span>
        ))}
      </div>
      <Diagram
        label="แผนภาพขีดความสามารถ P–Q เลือกจุดได้ด้วยตัวปรับ P และ Q"
        box="0 0 268 394"
      >
        <defs>
          <clipPath id={id}>
            <rect x={54} y={29} width={164} height={328} />
          </clipPath>
        </defs>
        <text x={54} y={17}>
          Q (pu)
        </text>
        <text x={226} y={197}>
          P
        </text>
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i}>
            <path
              d={"M54 " + (29 + 41 * i) + "h164"}
              stroke={i === 4 ? "#b2ccde" : "#294862"}
            />
            <text x={47} textAnchor="end" y={33 + 41 * i}>
              {fmt(((4 - i) * span) / 4, 2)}
            </text>
            {i <= 4 && (
              <>
                <path
                  d={"M" + (54 + i * 41) + " 29v328"}
                  stroke={i ? "#294862" : "#b2ccde"}
                />
                <text textAnchor="middle" x={54 + i * 41} y="375">
                  {fmt((i * span) / 4, 2)}
                </text>
              </>
            )}
          </g>
        ))}
        <g clipPath={"url(#" + id + ")"} strokeWidth={2} fill="none">
          <polygon
            points={upper.concat(lower.reverse()).join(" ")}
            fill={mint}
            opacity=".19"
          />
          <circle cx={54} cy={193} r={unit * z.stator} stroke={mint} />
          <circle
            cx={54}
            cy={Y(-z.offset)}
            r={unit * z.rotor}
            stroke={orange}
            strokeDasharray="7 3"
          />
          <path
            d={"M" + X(l.pm) + " 29V357"}
            stroke={blue}
            strokeDasharray="2 3"
          />
          <path
            d={"M54 " + Y(-z.offset) + "L218 " + Y(span * z.slope - z.offset)}
            stroke={pink}
            strokeDasharray="12 4 2 4"
          />
          <path
            d={"M54 " + Y(q) + "H" + X(p) + "V193"}
            stroke="white"
            strokeDasharray="3 4"
            strokeWidth="1"
          />
          {z.band && (
            <line
              x1={X(p)}
              x2={X(p)}
              y1={Y(z.band.high)}
              y2={Y(z.band.low)}
              stroke={mint}
              strokeWidth="4"
            />
          )}
        </g>
        <circle
          cx={X(p)}
          cy={Y(q)}
          r={5}
          fill={ok ? mint : "#fa7474"}
          stroke="#fff"
          strokeWidth={1.5}
        />
        <text x={135} y={392} textAnchor="middle">
          P (pu)
        </text>
        <rect
          x="54"
          y="29"
          width="164"
          height="328"
          fill="transparent"
          style={{ cursor: "crosshair" }}
          onClick={(ev) => {
            const r = ev.currentTarget.getBoundingClientRect();
            const clip = (val: number) =>
              Math.max(-2.5, Math.min(2.5, Math.round(val * 100) / 100));
            choose(
              Math.max(0, clip(((ev.clientX - r.left) * span) / r.width)),
              clip((1 - (2 * (ev.clientY - r.top)) / r.height) * span),
            );
          }}
        />
      </Diagram>
      <div
        className="legend"
        role="status"
        style={{ color: ok ? mint : "#ffaaa5" }}
      >
        {ok
          ? "อยู่ในขอบเขตแบบจำลอง"
          : "เกินขอบ · " + z.violations.map((i) => limits[i]).join(" / ")}
      </div>
      <div className="legend">
        P = {fmt(p)} · Q = {fmt(q)} pu
      </div>
    </div>
  );
}

function study(
  id: MachineLab,
  vals: number[],
  options: number[],
  update: (v: number[]) => void,
): Data {
  const [a, b, d, e, f, g, h, j, k] = vals,
    second = options[0] === 1;
  switch (id) {
    case "field":
      return fieldMotion(vals, second);
    case "generation":
      return generationMotion(vals);
    case "park":
      return parkMotion(vals);
    case "decrement":
      return decayMotion(vals, second);
    case "machine": {
      const z = machineCircuit(a, b, d, e, f, second),
        base = bases(h, g);
      return {
        figure: (
          <>
            <Diagram label="วงจรต่อเฟส เลือกทิศกระแสตามโหมด" box="0 0 352 133">
              <g fill="none" stroke="#97b4ca" strokeWidth="2">
                <path d="M40 49V28H94l6 -7 10 14 10 -14 10 14 10 -14 6 7H170q8 -20 16 0t16 0q8 -20 16 0t16 0H316M40 89V110H316" />
                <circle cx="40" cy="69" r="20" stroke={mint} />
                <path d="M27 69q6 -15 13 0t13 0" stroke={mint} />
              </g>
              <g textAnchor="middle">
                <text x="120" y="15">
                  R
                </text>
                <text x="200" y="15">
                  jXd
                </text>
                <text x="76" y="73">
                  E
                </text>
                <text x="316" y="73">
                  V
                </text>
                <text x="257" y="74">
                  Ia
                </text>
                <text x="174" y="101">
                  {second ? "MOTOR" : "GENERATOR"}
                </text>
              </g>
              <path
                d={
                  second
                    ? "M286 54H228l9 -5m-9 5l9 5"
                    : "M228 54H286l-9 -5m9 5l-9 5"
                }
                stroke={orange}
                strokeWidth={2}
                fill="none"
              />
              {[28, 110].map((y) => (
                <circle key={y} cx={316} cy={y} r={4} fill={orange} />
              ))}
            </Diagram>
            <div className="pair">
              {vectors(z.e, c(a), "E ━ / V ┄")}
              {vectors(z.current, c(a), "Ia ━ / V ┄")}
            </div>
          </>
        ),
        caption:
          "เส้นประขาวจาก V ไป E แทนแรงดันตกคร่อมตามทิศกระแสออก · รูปขวาใช้สเกล pu และทิศ Ia ตามลูกศรในวงจร · P และ Q บวกเมื่อจ่ายเข้าบัส",
        values: [
          ["|E|", mag(z.e), "pu"],
          ["δ", z.delta, "°"],
          ["P ออก", z.terminal.re, "pu"],
          ["Q ออก", z.terminal.im, "pu"],
          ["P ออกจริง", z.terminal.re * g, "MW"],
          ["Q ออกจริง", z.terminal.im * g, "Mvar"],
          ["สูญเสียทองแดง", z.copper * g, "MW"],
          ["P ภายใน", z.internal.re * g, "MW"],
          ["กระแสสาย", base.amps * b, "A"],
          ["|E| สาย", mag(z.e) * h, "kV"],
        ],
      };
    }
    case "angle": {
      const z = generator(a, b, d, e);
      return {
        figure: (
          <>
            <div className="pair">
              <Rotor degrees={e} />
              {vectors(polar(a, e), c(b), "E ━ / V ┄")}
            </div>
            <Chart
              series={[
                {
                  name: "P(δ)",
                  points: Array.from(
                    { length: 361 },
                    (_, i) =>
                      [i - 180, z.max * Math.sin((i - 180) * rad)] as Point,
                  ),
                },
              ]}
              domain={[-180, 180]}
              range={[-z.max, z.max]}
              xUnit="δ (°)"
              yUnit="P (pu)"
              cursor={e}
              dots={[[e, z.p]]}
            />
          </>
        ),
        caption:
          "ภาพแนวคิดมุมไฟฟ้าในกรอบซิงโครนัส · กำลังบวกไหลจาก E ไป V ผ่าน jX · ความชันบอกการเปลี่ยนกำลังเฉพาะที่เมื่อ E และ V คงที่",
        values: [
          ["P", z.p, "pu"],
          ["Q รับ", z.qr, "pu"],
          ["Q ส่ง", z.qs, "pu"],
          ["P สูงสุด", z.max, "pu"],
          ["Q ที่ X รับ", mag(z.current) ** 2 * d, "pu"],
          ["|I|", mag(z.current), "pu"],
          ["Re I", z.current.re, "pu"],
          ["Im I", z.current.im, "pu"],
          ["dP/dδ", z.max * Math.cos(e * rad), "pu/rad"],
        ],
      };
    }
    case "excitation": {
      const z = excitation(a, b, d, e);
      const low = Math.max(0.000001, z.min),
        high = Math.max(z.normal * 1.5, e * 1.1);
      const points = Array.from({ length: 241 }, (_, i) => {
        const x = low + ((high - low) * i) / 240;
        return [x, excitation(a, b, d, x).amps] as Point;
      });
      points.push([z.normal, Math.abs(a) / b], [e, z.amps]);
      points.sort((x, y) => x[0] - y[0]);
      return {
        figure: (
          <>
            <div className="legend">
              {Math.abs(z.qr) < 1e-10
                ? "Q = 0"
                : z.qr > 0
                  ? "กระตุ้นเกิน · จ่าย Q"
                  : "กระตุ้นต่ำ · รับ Q"}
            </div>
            <Chart
              domain={[low, high]}
              range={[0, Math.max(...points.map((v) => v[1])) * 1.06]}
              xUnit="E (pu)"
              yUnit="|Ia| (pu)"
              series={[{ name: "V-curve", points }]}
              cursor={e}
              dots={[
                [e, z.amps],
                [z.normal, Math.abs(a) / b],
              ]}
            />
            <div className="legend">
              <span style={{ color: mint }}>● จุดทำงาน</span>
              <span style={{ color: orange }}>● Q = 0</span>
            </div>
          </>
        ),
        caption:
          "เมื่อ P และ V คงที่ กระแสต่ำสุดเมื่อ Q = 0 · กราฟเริ่มที่ขีดจำกัดการถ่ายโอน |δ| = 90° สำหรับ P ที่ไม่เป็นศูนย์ · PF ไม่กำหนดเมื่อกระแสเป็นศูนย์",
        values: [
          ["If", e * f, "A"],
          ["δ", z.delta, "°"],
          ["P ออก", z.p, "pu"],
          ["Q ออก", z.qr, "pu"],
          ["|Ia|", z.amps, "pu"],
          ["|PF|", z.pf],
          ["E ต่ำสุด", z.min, "pu"],
          ["E เมื่อ Q = 0", z.normal, "pu"],
          ["If เมื่อ Q = 0", z.normal * f, "A"],
        ],
      };
    }
    case "capability": {
      const l = { v: d, x: e, imax: f, emax: g, pm: h, angle: j };
      const z = capability(a, b, l);
      return {
        figure: (
          <CapabilityPlot
            l={l}
            p={a}
            q={b}
            choose={(p, q) => update([p, q, ...vals.slice(2)])}
          />
        ),
        caption:
          "พื้นที่สีเขียวคือจุดที่ผ่านเงื่อนไขทั้งสี่ · " +
          (z.band
            ? "เส้นหนาแนวตั้งแสดงช่วง Q ที่กำลังจริงนี้"
            : "ที่ P นี้ไม่มีช่วง Q ที่ผ่านครบทุกเงื่อนไข") +
          " · ขอบมุมเป็นสมมติฐานสำหรับฝึกอ่านกราฟ",
        values: [
          ["P ออก", a * k, "MW"],
          ["Q ออก", b * k, "Mvar"],
          ["|Ia|", mag(z.current), "pu"],
          ["|E|", mag(z.e), "pu"],
          ["δ", z.delta, "°"],
          ["Q ต่ำสุด", z.band?.low ?? null, "pu"],
          ["Q สูงสุด", z.band?.high ?? null, "pu"],
          ["เกินขอบ", z.violations.length, "ข้อ"],
        ],
      };
    }
    case "dq": {
      const z = dqVoltage(a, b, d, e, f, g, h, j, k);
      return {
        figure: (
          <>
            <div className="legend">θd = {fmt(k)}° · แรงดันขณะหนึ่ง (V)</div>
            <Diagram label="การรวมแรงดันแยกตามแกน d และ q" box="0 0 346 184">
              <g textAnchor="middle">
                <text x={193} y="22" fill={mint}>
                  d
                </text>
                <text x="294" y="22" fill={orange}>
                  q
                </text>
                {(
                  [
                    ["−Ri", -b * d, -b * e],
                    ["−dλ/dt", -h, -j],
                    ["ความเร็ว", z.speedD, z.speedQ],
                    ["แรงดันรวม", z.vd, z.vq],
                  ] as const
                ).map(([label, left, right], i) => (
                  <g
                    key={label}
                    transform={"translate(0 " + (i * 36 + 32) + ")"}
                  >
                    <rect
                      x="0"
                      width={346}
                      height={31}
                      fill={i === 3 ? "#175654" : "#15344e"}
                      rx="6"
                    />
                    <text x="12" y="21" textAnchor="start">
                      {label}
                    </text>
                    <text x="193" y="21">
                      {fmt(left)}
                    </text>
                    <text x="294" y="21">
                      {fmt(right)}
                    </text>
                  </g>
                ))}
              </g>
            </Diagram>
          </>
        ),
        caption:
          "แกน d ได้ −ωλq และแกน q ได้ +ωλd · แปลงกลับเป็นแรงดันสามเฟสด้วยเมทริกซ์ทรานสโพส โดยตั้ง v₀ = 0",
        values: [
          ["vd", z.vd, "V"],
          ["vq", z.vq, "V"],
          ["−ωλq", z.speedD, "V"],
          ["+ωλd", z.speedQ, "V"],
          ["va", z.abc[0], "V"],
          ["vb", z.abc[1], "V"],
          ["vc", z.abc[2], "V"],
          ["p ออกทันที", z.watts, "W"],
        ],
      };
    }
    case "reactance": {
      const z = reactances(a, b, d, e, f, g, h, j, k);
      return {
        figure: (
          <Diagram label="เปรียบเทียบรีแอกแตนซ์สามช่วงเวลา" box="0 0 342 188">
            {z.pu.map((v, i) => (
              <g key={i} transform={"translate(0 " + (i * 60 + 5) + ")"}>
                <text x={4} y="18">
                  {["Xd", "X′d", "X″d"][i]}
                </text>
                <rect
                  x={48}
                  width={284}
                  y="6"
                  height={12}
                  fill="#214361"
                  rx="5"
                />
                <rect
                  x={48}
                  width={(284 * v) / z.pu[0]}
                  y="6"
                  height={12}
                  rx="5"
                  fill={colors[i]}
                />
                <text x={48} y={39}>
                  {fmt(v, 5)} pu · {fmt(z.ohms[i], 5)} Ω
                </text>
              </g>
            ))}
          </Diagram>
        ),
        caption:
          "เรียงจากคงตัวไปช่วงแรกหลังฟอลต์ · การเพิ่มขดที่ยังรักษาฟลักซ์คล้องเดิมทำให้รีแอกแตนซ์สมมูลลดลงหรือคงเดิม",
        values: [
          ["Ld", a, "mH"],
          ["L′d", z.transient, "mH"],
          ["L″d", z.subtransient, "mH"],
          ["ฐาน Z", z.base, "Ω"],
          ["Xd", z.pu[0], "pu"],
          ["X′d", z.pu[1], "pu"],
          ["X″d", z.pu[2], "pu"],
          ["Xd จริง", z.ohms[0], "Ω"],
          ["X′d จริง", z.ohms[1], "Ω"],
          ["X″d จริง", z.ohms[2], "Ω"],
        ],
      };
    }
    case "parallel": {
      const z = parallelFault(a, b, d, e, f, g, h, j, k);
      return {
        figure: (
          <Diagram
            label="เครื่องกำเนิดขนานสองตัว จ่ายเข้าจุดลัดวงจรผ่านหม้อแปลง"
            box="0 0 356 206"
          >
            <g fill="none" stroke="#a3bed4" strokeWidth={2}>
              <path d="M48 48H165V158H48M165 103H215M267 103H325" />
              <path d="M165 32V174M325 78V128" strokeWidth="5" />
              <circle cx={232} cy={103} r="17" />
              <circle cx={250} cy={103} r="17" />
            </g>
            {[z.i1, z.i2].map((i, n) => (
              <g
                key={n}
                transform={"translate(0 " + (n * 110 + 48) + ")"}
                textAnchor="middle"
              >
                <circle
                  cx="29"
                  r="20"
                  fill="#183755"
                  stroke={colors[n]}
                  strokeWidth="2"
                />
                <text x="29" y="5">
                  G{n + 1}
                </text>
                <path d="M120 -5L130 0L120 5Z" fill={colors[n]} />
                <text x="91" y="-18">
                  {fmt(i, 4)} pu
                </text>
                <text x="91" y="28">
                  j{fmt(n ? z.b : z.a, 4)}
                </text>
              </g>
            ))}
            <g textAnchor="middle">
              <text x={239} y={75}>
                j{fmt(g, 4)}
              </text>
              <text x={235} y={142}>
                {fmt(z.total, 4)} pu
              </text>
              <text x={324} y={57} fill={pink}>
                3Φ
              </text>
            </g>
            <path d="M343 85l-15 20h10l-8 17 19 -22h-10Z" fill={pink} />
          </Diagram>
        ),
        caption:
          "ขนาดกระแสสมมาตรเริ่มต้นบนฐาน " +
          fmt(f) +
          " MVA · บวกกระแสใน pu ก่อนแปลงกลับเป็น A ที่แต่ละฝั่ง · ค่า jX ที่แสดงใช้ฐานร่วมแล้ว",
        values: [
          ["X″₁ ฐานร่วม", z.a, "pu"],
          ["X″₂ ฐานร่วม", z.b, "pu"],
          ["X ขนาน", z.eq, "pu"],
          ["E ก่อนฟอลต์", z.emf, "pu"],
          ["V บัส L", z.bus, "pu"],
          ["I″₁", z.i1, "pu"],
          ["I″₂", z.i2, "pu"],
          ["I″ รวม", z.total, "pu"],
          ["G₁ ฝั่ง L", z.amps1, "A"],
          ["G₂ ฝั่ง L", z.amps2, "A"],
          ["ฟอลต์ฝั่ง H", z.faultA, "A"],
        ],
      };
    }
  }
}
export default function Machines({ id }: { id: MachineLab; lesson?: number }) {
  return (
    <Experiment
      key={id}
      id={id}
      conf={machineConfigs[id]}
      solve={(values, options, update) => study(id, values, options, update)}
    />
  );
}
