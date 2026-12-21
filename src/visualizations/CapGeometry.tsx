import { useState } from "react";
import { fmt } from "../components/LabShell";
import { Chart, Diagram, colors, type Point } from "./Chart";
import { PhasePlot, rect } from "./LineGeometry";
import {
  type capLayout,
  type earthCap,
  type twinCircuit,
  type charging,
  chargingAt,
  type equilateral,
  phaseC,
} from "../simulations/capacitance";
import { type Position } from "../simulations/seriesLine";

const [mint, amber, blue, pink] = colors,
  steel = "#7996b1";
function Dot({
  x,
  y,
  i,
  label,
  image = false,
}: {
  x: number;
  y: number;
  i: number;
  label: string;
  image?: boolean;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <circle
        r={13}
        fill="#102b42"
        stroke={colors[i]}
        strokeWidth={1.8}
        strokeDasharray={image ? "4 3" : undefined}
      />
      <text textAnchor="middle" y={4} fill={colors[i]}>
        {label}
      </text>
    </g>
  );
}
export function ChargeField({
  r,
  x,
  q,
  rms,
}: {
  r: number;
  x: number;
  q: number;
  rms: number;
}) {
  const strength = rms ? Math.abs(q) / (Math.SQRT2 * rms) : 0;
  const R = 22 + (14 * r) / 35,
    probe = x <= r ? (R * x) / r : R + ((98 - R) * (x - r)) / (150 - r);
  const color = q < 0 ? amber : mint,
    out = q > 0;
  return (
    <Diagram
      box="-118 -115 236 230"
      label={
        "ทิศสนามไฟฟ้า " +
        (strength < 1e-9 ? "เป็นศูนย์" : out ? "ออกจากผิว" : "เข้าสู่ผิว") +
        " ระยะวัด " +
        fmt(x) +
        " mm"
      }
    >
      {[R + 18, R + 40, 101].map((d) => (
        <circle
          r={d}
          key={d}
          fill="none"
          stroke="#254963"
          strokeDasharray="3 4"
        />
      ))}
      <circle
        r={R}
        stroke={strength > 1e-9 ? color : steel}
        fill="#163750"
        strokeWidth={2}
      />
      {Array.from({ length: 12 }, (_, i) => (
        <g
          key={i}
          transform={"rotate(" + 30 * i + ")"}
          opacity={strength < 1e-9 ? 0 : 0.25 + 0.75 * strength}
        >
          <text x={R - 9} y={4} textAnchor="middle" fill={color}>
            {out ? "+" : "−"}
          </text>
          <path
            d={"M" + (R + 4) + " 0H103"}
            stroke={color}
            strokeWidth={0.8 + strength}
          />
          {[R + 13, 84].map((v, j) => (
            <path
              key={v}
              transform={
                "translate(" + v + " 0) scale(" + (out ? 1 : -1) + " 1)"
              }
              d="M-4 -4L3 0L-4 4"
              fill="none"
              stroke={color}
              strokeWidth={j ? 1.3 : 2.3}
            />
          ))}
        </g>
      ))}
      <path
        d={"M0 0H" + probe}
        transform="rotate(-15)"
        stroke="#fff"
        strokeDasharray="2 2"
      />
      <circle
        cx={probe}
        r={5}
        transform="rotate(-15)"
        fill={pink}
        stroke="#06192a"
      />
    </Diagram>
  );
}
export function PairPicture({
  a,
  b,
  d,
  ab,
  n,
}: {
  a: number;
  b: number;
  d: number;
  ab: number;
  n?: number;
}) {
  const spread = 78 + (52 * d) / (d + 2);
  return (
    <Diagram box="0 0 344 228" label="ตัวนำประจุตรงข้ามและวงจรตัวเก็บประจุสมมูล">
      <path
        d={"M" + (172 - spread) + " 54H" + (172 + spread)}
        stroke={steel}
        strokeDasharray="4 4"
      />
      <text x="172" y="23" textAnchor="middle">
        D = {fmt(d)} m
      </text>
      {[a, b].map((radius, i) => (
        <g
          key={i}
          transform={"translate(" + (172 + (2 * i - 1) * spread) + " 54)"}
        >
          <circle
            r={14 + radius * 0.45}
            stroke={colors[i]}
            fill="#17364f"
            strokeWidth={2}
          />
          <text y={5} textAnchor="middle" fill={colors[i]}>
            {i ? "−q" : "+q"}
          </text>
          <text y={46} textAnchor="middle">
            {fmt(radius, 4)} mm
          </text>
        </g>
      ))}
      <path
        d="M30 132H166m0 -14v28m12 -28v28m0 -14H314"
        fill="none"
        stroke={mint}
        strokeWidth={2}
      />
      <text x="172" y="164" textAnchor="middle">
        Cab = {fmt(ab, 4)} nF/km
      </text>
      {n ? (
        <>
          <path
            d="M30 190H93m0 -12v24m10 -24v24m0 -12H241m0 -12v24m10 -24v24m0 -12H314"
            stroke={amber}
            fill="none"
            strokeWidth={2}
          />
          <circle cx={172} cy={190} r={4} fill="#fff" />
          <text x="172" y="211" textAnchor="middle">
            n
          </text>
          {[98, 246].map((x) => (
            <text key={x} x={x} y="219" fill={amber} textAnchor="middle">
              {fmt(n, 4)}
            </text>
          ))}
        </>
      ) : (
        <text x="172" y="201" textAnchor="middle" fill={amber}>
          rₐ ≠ rᵦ
        </text>
      )}
    </Diagram>
  );
}
export function EqualView({
  z,
  d,
  r,
}: {
  z: ReturnType<typeof equilateral>;
  d: number;
  r: number;
}) {
  const side = 70 + (70 * d) / (d + 5);
  const curve = Array.from(
    { length: 121 },
    (_, i) => [1 + i / 5, phaseC(1 + i / 5, r / 1000)] as Point,
  );
  return (
    <>
      <Diagram box="0 0 356 166" label="สามเหลี่ยมด้านเท่าและเฟเซอร์แรงดันเทียบกับ Van">
        <path
          d={
            "M" +
            (83 - side / 2) +
            " 144h" +
            side +
            "l" +
            -side / 2 +
            " " +
            (-side * Math.sqrt(3)) / 2 +
            "Z"
          }
          fill="#163753"
          stroke={steel}
          strokeDasharray="4 4"
        />
        <Dot x={83 - side / 2} y={144} i={0} label="a" />
        <Dot x={83} y={144 - (side * Math.sqrt(3)) / 2} i={1} label="b" />
        <Dot x={83 + side / 2} y={144} i={2} label="c" />
        <text x="83" y="123" textAnchor="middle">
          {fmt(d)} m
        </text>
        {[z.ab, { re: z.V, im: 0 }, z.ac].map((v, i) => {
          const x = 195 + (v.re * 126) / z.kv,
            y = 84 - (v.im * 126) / z.kv;
          return (
            <g key={i}>
              <path
                d={"M195 84L" + x + " " + y}
                stroke={colors[i]}
                strokeWidth={2.2}
              />
              <circle cx={x} cy={y} r={3.5} fill={colors[i]} />
              <text x={x + 8} y={y + 4} fill={colors[i]}>
                {["Vab", "Van", "Vac"][i]}
              </text>
            </g>
          );
        })}
      </Diagram>
      <Chart
        domain={[1, 25]}
        range={[0, curve[0][1] * 1.05]}
        xUnit="D (m)"
        yUnit="C (nF/km)"
        cursor={d}
        dots={[[d, z.C]]}
        series={[{ name: "C ต่อนิวทรัล", points: curve }]}
      />
    </>
  );
}
export function CapPositions({
  z,
  move,
}: {
  z: ReturnType<typeof capLayout>;
  move: (x: number, y: number) => void;
}) {
  const [section, choose] = useState(0);
  const { x, y } = z.points[1];
  return (
    <>
      <PhasePlot
        x={x}
        h={y}
        width={z.points[2].x}
        move={move}
        section={section}
        choose={choose}
      />
      <div className="line-data">
        <span>D₁₂ · D₂₃ · D₃₁ (m)</span>
        <span>{z.ds.map((v) => fmt(v, 4)).join(" · ")}</span>
        <span style={{ color: mint }}>
          Vab ช่วง {section + 1} = {rect(z.sections[section])} kV
        </span>
        <span>Vab เฉลี่ย = {rect(z.avg)} kV</span>
      </div>
    </>
  );
}
export function Images({ z }: { z: ReturnType<typeof earthCap> }) {
  const [at, pick] = useState(3);
  const labels = ["H₁", "H₂", "H₃", "H₁₂", "H₂₃", "H₃₁"],
    distances = z.self.concat(z.mutual);
  // Keep every adjustment visible. Reserve a small gap for labels near the plane.
  const X = (p: Position) => 170 + Math.sign(p.x) * 63 + 3 * p.x;
  const Y = (p: Position) => 143 - Math.sign(p.y) * 25 - p.y * 1.8;
  return (
    <>
      <Diagram
        box="0 0 340 288"
        label={
          "ระนาบดินและตัวนำภาพ เลือก " +
          labels[at] +
          " เท่ากับ " +
          fmt(distances[at]) +
          " m"
        }
      >
        <path d="M0 143H340V287H0Z" fill="#123149" />
        {Array.from({ length: 17 }, (_, i) => (
          <path d={"M" + i * 20 + " 153l10 -10"} key={i} stroke="#4a697b" />
        ))}
        {labels.map((_, i) => {
          const a = z.points[i % 3],
            b = z.images[i < 3 ? i : (i + 1) % 3];
          return (
            <line
              x1={X(a)}
              y1={Y(a)}
              x2={X(b)}
              y2={Y(b)}
              key={i}
              stroke={i === at ? pink : steel}
              strokeDasharray={i === at ? "" : "4 4"}
              strokeWidth={i === at ? 2.6 : 1}
              opacity={i === at ? 1 : 0.62}
            />
          );
        })}
        <path d="M0 143H340" stroke={mint} strokeWidth={2} />
        <text x="2" y="136" fill={mint}>
          0 V
        </text>
        {z.points.map((p, i) => (
          <g key={i}>
            <text x={X(p)} y={Y(p) - 19} textAnchor="middle">
              {fmt(p.y, 1)} m
            </text>
            <Dot x={X(p)} y={Y(p)} i={i} label={"q" + "₁₂₃"[i]} />
            <Dot
              x={X(p)}
              y={Y(z.images[i])}
              i={i}
              label={"−q" + "₁₂₃"[i]}
              image
            />
          </g>
        ))}
        <text x="170" y="281" textAnchor="middle" fill={pink}>
          {labels[at]} = {fmt(distances[at], 4)} m
        </text>
      </Diagram>
      <div
        className="line-grid"
        style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}
      >
        {labels.map((s, i) => (
          <button
            type="button"
            className="chip"
            aria-pressed={at === i}
            key={s}
            onClick={() => pick(i)}
          >
            {s} {fmt(distances[i], 2)}
          </button>
        ))}
      </div>
      <div className="line-data">
        <span>C (nF/km) · ไม่คิดดิน → คิดดิน</span>
        <strong style={{ color: mint }}>
          {fmt(z.bare.C, 4)} → {fmt(z.ground.C, 4)}　+{fmt(z.increase, 3)}%
        </strong>
      </div>
    </>
  );
}

export function Tower({ z }: { z: ReturnType<typeof twinCircuit> }) {
  const [i, pick] = useState(0),
    j = (i + 1) % 3;
  const X = (p: Position) => 170 + Math.sign(p.x) * 32 + 5 * p.x;
  const Y = (p: Position) => 127 - Math.sign(p.y) * 25 - p.y * 2.6;
  return (
    <>
      <div className="legend">
        {["a–b", "b–c", "c–a"].map((s, k) => (
          <button
            key={k}
            className="chip"
            aria-pressed={i === k}
            onClick={() => pick(k)}
          >
            {s}
          </button>
        ))}
      </div>
      <Diagram
        label={"แผนผังสายขนาน ระยะสี่คู่ระหว่างเฟส " + "abc"[i] + " กับ " + "abc"[j]}
        box="0 0 340 258"
      >
        <path
          d="M139 249L162 14H178L201 249M145 202L188 154L155 101L180 52M195 202L152 154L185 101L160 52"
          stroke="#34516c"
          fill="none"
        />
        {z.pairs.map(([p], k) => (
          <line
            key={k}
            x1={X(p)}
            x2={340 - X(p)}
            y1={Y(p)}
            y2={Y(p)}
            stroke="#385670"
            strokeWidth={4}
          />
        ))}
        {z.pairs[i].map((a, l) =>
          z.pairs[j].map((b, m) => (
            <line
              key={l + ":" + m}
              x1={X(a)}
              y1={Y(a)}
              x2={X(b)}
              y2={Y(b)}
              stroke={l === m ? mint : amber}
              strokeDasharray={l === m ? "" : "5 4"}
              strokeWidth={2}
            />
          )),
        )}
        {z.pairs.map((pair, k) =>
          pair.map((p, l) => (
            <Dot
              key={k + ":" + l}
              x={X(p)}
              y={Y(p)}
              label={"abc"[k] + (l ? "′" : "")}
              i={k}
            />
          )),
        )}
      </Diagram>
      <div className="line-data">
        <span style={{ color: mint }}>
          D{"abc"[i]}
          {"abc"[j]} = {fmt(z.groups[i], 4)} ft
        </span>
        <span>
          ระยะทั้งสี่ (ft) · {z.mutual[i].map((v) => fmt(v, 2)).join(" × ")}
        </span>
        <span>คู่เฟสเดียวกัน (ft) · {z.own.map((v) => fmt(v, 2)).join(" · ")}</span>
      </div>
    </>
  );
}
export function ChargingPhasors({
  z,
  t,
}: {
  z: ReturnType<typeof charging>;
  t: number;
}) {
  const { v, i, p } = chargingAt(z, t),
    angle = (2 * Math.PI * z.hz * t) / 1000;
  return (
    <div className="pair tx-pair">
      <Diagram
        box="-103 -103 206 206"
        label="เวกเตอร์หมุน กระแสนำแรงดันเก้าสิบองศา อ่านค่าขณะหนึ่งจากเงาบนแกนนอน"
      >
        <circle r="74" fill="none" stroke="#365674" />
        <path d="M-91 0H91M0 -91V91" stroke={steel} />
        {[angle, angle + Math.PI / 2].map((a, k) => {
          const x = 74 * Math.cos(a),
            y = -74 * Math.sin(a);
          return (
            <g key={k}>
              <path
                d={"M" + x + " 0V" + y}
                stroke={colors[k]}
                strokeDasharray="3 3"
              />
              <path
                d={"M0 0L" + x + " " + y}
                stroke={colors[k]}
                strokeWidth={2.5}
              />
              <circle cx={x} cy={y} r={3} fill={colors[k]} />
              <circle cx={x} r={4} fill={colors[k]} />
              <text
                x={1.2 * x}
                y={1.2 * y + 5}
                textAnchor="middle"
                fill={colors[k]}
              >
                {k ? "i" : "v"}
              </text>
            </g>
          );
        })}
      </Diagram>
      <div className="line-data">
        <span style={{ color: mint }}>vₐ = {fmt(v)} kV</span>
        <span style={{ color: amber }}>iₐ = {fmt(i)} A</span>
        <span>pₐ = {fmt(p, 4)} MW</span>
        <strong>Iₐ นำ Vₐ 90°</strong>
      </div>
    </div>
  );
}
