import { useState, type PointerEvent } from "react";
import { fmt } from "../components/LabShell";
import { Chart, Diagram, colors, type Point } from "./Chart";
import { type Complex, mag } from "../math/complex";
import {
  type Position,
  type composite,
  type strands,
  type layout,
  type bundle,
} from "../simulations/seriesLine";
const [mint, orange, blue, pink] = colors;

export function Bars({
  items,
  unit,
}: {
  items: [string, number][];
  unit: string;
}) {
  const max = Math.max(...items.map(([, v]) => Math.abs(v))) || 1;
  return (
    <Diagram
      label={items
        .map(([s, v]) => s + " " + fmt(v, 5) + " " + unit)
        .join(" · ")}
      box={"0 0 328 " + items.length * 49}
    >
      {items.map(([label, v], i) => (
        <g key={i} transform={"translate(0 " + (49 * i + 3) + ")"}>
          <text x={6} y={12}>
            {label}
          </text>
          <text x={322} y={12} textAnchor="end">
            {fmt(v, 6)} {unit}
          </text>
          <rect x={6} y={23} width={316} height={9} rx={4} fill="#284760" />
          <rect
            x={6}
            y={23}
            width={(316 * Math.abs(v)) / max}
            height={9}
            rx={4}
            fill={colors[i]}
          />
        </g>
      ))}
    </Diagram>
  );
}

function Node({
  x,
  y,
  label,
  index = 0,
}: {
  x: number;
  y: number;
  label: string;
  index?: number;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <circle r={11} fill="#0b2439" stroke={colors[index]} strokeWidth="2" />
      <text y={4.5} textAnchor="middle" fill={colors[index]}>
        {label}
      </text>
    </g>
  );
}

export function StrandView({
  s,
  mm,
}: {
  s: ReturnType<typeof strands>;
  mm: number;
}) {
  const rings = s.steel ? [1, 6, ...s.rings] : s.rings;
  const scale = 78 / (2 * rings.length - 1);
  return (
    <div className="pair tx-pair">
      <Diagram label={"หน้าตัด " + s.name} box="-100 -99 200 204">
        <circle r={86} fill="#12304b" stroke="#557894" strokeDasharray="3 5" />
        {rings.map((n, k) =>
          Array.from({ length: n }, (_, i) => {
            const steel = s.steel > 0 && k < 2,
              r = steel ? scale * 0.65 : scale,
              R = steel ? 2 * r * k : s.steel ? (2 * k - 1) * r : 2 * r * k;
            const a = ((i + 0.5 * (k % 2)) * 2 * Math.PI) / n;
            return (
              <g
                key={i + "-" + k}
                transform={
                  "translate(" + R * Math.cos(a) + " " + R * Math.sin(a) + ")"
                }
              >
                <circle
                  r={r * 0.94}
                  fill={steel ? "#8b5936" : "#1c6570"}
                  stroke={steel ? orange : mint}
                  strokeWidth={1.6}
                />
                <circle
                  r={r * 0.62}
                  stroke="#d1f9ff"
                  opacity=".28"
                  fill="none"
                />
              </g>
            );
          }),
        )}
      </Diagram>
      <div className="sm-data">
        <strong>{s.name}</strong>
        <span style={{ color: mint }}>Al × {s.al}</span>
        <span style={{ color: orange }}>Steel × {s.steel}</span>
        <span>d = {fmt(mm)} mm</span>
        <span>ΣA = {fmt(s.area)} mm²</span>
      </div>
    </div>
  );
}

export function WirePair({ r1, r2, D }: { r1: number; r2: number; D: number }) {
  const r = Math.max(r1, r2),
    w = 120 + (120 * D) / (D + 2);
  return (
    <Diagram label="สายไปและสายกลับ ทิศกระแสสวนกัน" box="0 0 332 192">
      <path
        d={"M" + (166 - w / 2) + " 68V25h" + w + "v43"}
        fill="none"
        stroke="#7997b2"
        strokeDasharray="5 4"
      />
      <text x="166" y="17" textAnchor="middle">
        D = {fmt(D)} m
      </text>
      {[r1, r2].map((v, i) => (
        <g key={i} transform={"translate(" + (166 + (i - 0.5) * w) + " 95)"}>
          <circle
            r={10 + (v / r) * 24}
            fill="#153c53"
            stroke={colors[i]}
            strokeWidth="2"
          />
          {i ? (
            <path d="M-5 -5L5 5M-5 5L5 -5" stroke={orange} strokeWidth={2} />
          ) : (
            <circle r={4} fill={mint} />
          )}
          <path
            d={
              i
                ? "M-40 0A40 40 0 1 1 36 17l-1 -9m1 9l8 -4"
                : "M40 0A40 40 0 1 0 -36 17l1 -9m-1 9l-8 -4"
            }
            fill="none"
            stroke={colors[i]}
          />
          <text y={64} textAnchor="middle">
            {i ? "−I" : "+I"}
          </text>
          <text y={84} textAnchor="middle">
            {fmt(v)} mm
          </text>
        </g>
      ))}
    </Diagram>
  );
}

export function CurrentView({
  values,
  labels,
}: {
  values: Complex[];
  labels: string[];
}) {
  const s = 70 / (Math.max(...values.map(mag)) || 1);
  return (
    <div className="pair tx-pair">
      <Diagram label="เฟเซอร์กระแส RMS" box="-103 -104 206 208">
        <circle r={70} fill="none" stroke="#416480" />
        <path d="M-90 0H90M0 -90V90" stroke="#436582" />
        {values.map((v, i) => (
          <g key={i}>
            <line
              x2={v.re * s}
              y2={-v.im * s}
              strokeWidth={2.5}
              stroke={colors[i]}
              strokeDasharray={["", "7 3", "3 3"][i]}
            />
            <circle cx={v.re * s} cy={-v.im * s} r={3} fill={colors[i]} />
            <text
              x={v.re * s * 1.22}
              y={5 - v.im * s * 1.22}
              textAnchor="middle"
              fill={colors[i]}
            >
              {labels[i]}
            </text>
          </g>
        ))}
      </Diagram>
      <div className="line-data">
        {values.map((v, i) => (
          <span key={i} style={{ color: colors[i] }}>
            {labels[i]} = {rect(v)} A
          </span>
        ))}
      </div>
    </div>
  );
}
export const rect = (z: Complex) =>
  fmt(z.re, 4) + (z.im < -1e-10 ? " − j" : " + j") + fmt(Math.abs(z.im), 4);

export function CompositeView({ z }: { z: ReturnType<typeof composite> }) {
  const [pick, set] = useState(0);
  const { left, right, distances } = z,
    m = right.length,
    n = left.length;
  const index = Math.min(pick, distances.length - 1);
  const iy = Math.floor(index / m),
    jy = index % m;
  const all = left.concat(right),
    lo = Math.min(...all.map((p) => p.y)),
    hi = Math.max(...all.map((p) => p.y));
  const scale = Math.min(234 / right[0].x, 192 / (hi - lo || 1));
  const X = (x: number) =>
    165 +
    Math.sign(x - right[0].x / 2) * Math.max(40, (right[0].x * scale) / 2);
  const Y = (y: number) => 130 + (y - (lo + hi) / 2) * scale;
  const crowded = all.some((p, i) =>
    all.some(
      (q, j) => j !== i && p.x === q.x && Math.abs(Y(p.y) - Y(q.y)) < 24,
    ),
  );
  const pos = (p: Position, i: number) =>
    crowded ? (p.x ? 155 : 105) + (i - ((p.x ? m : n) - 1) / 2) * 40 : Y(p.y);
  return (
    <>
      <Diagram label="กลุ่มสายไป X และสายกลับ Y เส้นทึบระบุคู่ที่เลือก" box="0 0 330 260">
        {left.map((p, i) =>
          right.map((q, j) => {
            const active = i * m + j === index;
            return (
              <line
                key={i + "-" + j}
                x1={X(p.x)}
                x2={X(q.x)}
                y1={pos(p, i)}
                y2={pos(q, j)}
                stroke={active ? mint : "#4a6880"}
                strokeWidth={active ? 2.4 : 1}
                strokeDasharray={active ? "" : "4 5"}
              />
            );
          }),
        )}
        {left.map((p, i) => (
          <Node
            key={i}
            x={X(p.x)}
            y={pos(p, i)}
            index={i === iy ? 0 : 4}
            label={"abcd"[i]}
          />
        ))}
        {right.map((p, j) => (
          <Node
            key={j}
            x={X(p.x)}
            y={pos(p, j)}
            index={j === jy ? 0 : 1}
            label={"efgh"[j]}
          />
        ))}
        <text x={X(0)} y={16} textAnchor="middle">
          X
        </text>
        <text x={X(right[0].x)} y={16} textAnchor="middle">
          Y
        </text>
        <text x="165" y="253" textAnchor="middle" fill={mint}>
          D{"abcd"[iy]}
          {"efgh"[jy]} = {fmt(distances[index], 5)} m
        </text>
      </Diagram>
      <div
        className="line-grid"
        style={{
          gridTemplateColumns: "repeat(" + Math.min(3, m) + ", minmax(0,1fr))",
        }}
      >
        {distances.map((v, k) => (
          <button
            type="button"
            key={k}
            aria-pressed={k === index}
            onClick={() => set(k)}
            className="chip"
          >
            <b>
              {"abcd"[Math.floor(k / m)]}
              {"efgh"[k % m]}
            </b>{" "}
            {fmt(v, 3)}
          </button>
        ))}
      </div>
      <small>
        ระยะข้ามกลุ่ม {n} × {m} คู่ (m) · ภาพจัดระยะเพื่อให้อ่านชื่อได้
      </small>
    </>
  );
}

export function TriangleView({
  D,
  ds,
  hz,
}: {
  D: number;
  ds: number;
  hz: number;
}) {
  const side = 112 + (140 * D) / (D + 6);
  const min = 0.5,
    max = 25,
    L = (d: number) => 0.2 * Math.log((d * 1000) / ds);
  const points = Array.from({ length: 120 }, (_, i) => {
    const d = min + ((max - min) * i) / 119;
    return [d, L(d)] as Point;
  });
  return (
    <>
      <Diagram label="ตัวนำสามเฟสบนมุมสามเหลี่ยมด้านเท่า" box="0 0 330 244">
        <path
          d={
            "M" +
            (165 - side / 2) +
            " 215h" +
            side +
            "l" +
            -side / 2 +
            " " +
            (-side * Math.sqrt(3)) / 2 +
            "Z"
          }
          stroke="#7197b6"
          strokeDasharray="5 4"
          fill="#123650"
        />
        <Node x={165 - side / 2} y={215} label="a" />
        <Node x={165} y={215 - (side * Math.sqrt(3)) / 2} label="b" index={1} />
        <Node x={165 + side / 2} y={215} label="c" index={2} />
        <text x={165} y={190} textAnchor="middle">
          {fmt(D)} m
        </text>
        <text x={165} y="237" textAnchor="middle">
          AB = BC = CA
        </text>
      </Diagram>
      <Chart
        domain={[min, max]}
        range={[0, L(max) * 1.04]}
        series={[{ name: "L ต่อเฟส · " + fmt(hz) + " Hz", points }]}
        dots={[[D, L(D)]]}
        cursor={D}
        xUnit="D (m)"
        yUnit="L (mH/km)"
      />
    </>
  );
}

type Layout = ReturnType<typeof layout>;
export function TranspositionView({
  z,
  x,
  h,
  move,
}: {
  z: Layout;
  x: number;
  h: number;
  move: (x: number, h: number) => void;
}) {
  const [section, choose] = useState(0);
  const selected = z.sections[section].lambda;
  return (
    <>
      <PhasePlot
        x={x}
        h={h}
        width={z.ca}
        section={section}
        choose={choose}
        move={move}
      />{" "}
      <div className="line-data">
        <span>
          D₁₂ = {fmt(z.ab)} · D₂₃ = {fmt(z.bc)} · D₃₁ = {fmt(z.ca)} m
        </span>
        <span style={{ color: mint }}>
          λa{section + 1} = {rect(selected)} μWb·รอบ/m
        </span>
        <span>λa เฉลี่ย = {rect(z.avg)} μWb·รอบ/m</span>
      </div>
    </>
  );
}

export function PhasePlot({
  x,
  h,
  width,
  move,
  section,
  choose,
}: {
  x: number;
  h: number;
  width: number;
  move: (x: number, h: number) => void;
  section: number;
  choose: (s: number) => void;
}) {
  const order = ["abc", "cab", "bca"][section];
  function select(ev: PointerEvent<SVGRectElement>) {
    const m = ev.currentTarget.getScreenCTM();
    if (!m) return;
    const point = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
      m.inverse(),
    );
    const round = (v: number, limit: number) =>
      Math.min(limit, Math.max(0, Math.round(v * 10) / 10));
    const px = round((point.x - 24) / 14, 20),
      py = round((192 - point.y) / 14, 12);
    if (py === 0 && (px === 0 || px === width)) return;
    move(px, py);
  }
  return (
    <>
      <div className="legend">
        {[0, 1, 2].map((i) => (
          <button
            key={i}
            className="chip"
            type="button"
            aria-pressed={section === i}
            onClick={() => choose(i)}
          >
            ช่วง {i + 1}
          </button>
        ))}
      </div>
      <Diagram
        label="พิกัดสามตำแหน่งและลำดับเฟส ปรับตำแหน่ง 2 ด้วยช่อง x₂ และ y₂"
        box="-17 -18 358 255"
      >
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} d={"M" + (24 + 28 * i) + " 24V192"} stroke="#25455e" />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i}>
            <path d={"M24 " + (192 - 28 * i) + "h280"} stroke="#25455e" />
            {i % 2 === 0 && (
              <text x="3" y={196 - 28 * i} textAnchor="end">
                {2 * i}
              </text>
            )}
          </g>
        ))}
        <path
          d={
            "M24 192L" +
            (24 + x * 14) +
            " " +
            (192 - h * 14) +
            "L" +
            (24 + width * 14) +
            " 192Z"
          }
          fill="#1e767844"
          stroke="#98bed9"
          strokeDasharray="5 5"
        />
        {[
          [0, 0],
          [width, 0],
          [x, h],
        ].map(([a, b], i) => {
          const letter = order[[0, 2, 1][i]];
          return (
            <Node
              key={i}
              label={letter}
              index={"abc".indexOf(letter)}
              x={24 + 14 * a}
              y={192 - b * 14}
            />
          );
        })}
        <circle
          cx={24 + x * 14}
          cy={192 - h * 14}
          r={15}
          fill="none"
          stroke={pink}
        />
        {[0, 5, 10, 15, 20].map((i) => (
          <text key={i} x={24 + 14 * i} y="223" textAnchor="middle">
            {i}
          </text>
        ))}
        <text x="8" y="2">
          y (m)
        </text>
        <text x="287" y="2">
          x (m)
        </text>
        <rect
          x="14"
          y="14"
          width="300"
          height="190"
          style={{ touchAction: "none", cursor: "crosshair" }}
          fill="transparent"
          onPointerDown={(ev) => {
            ev.currentTarget.setPointerCapture(ev.pointerId);
            select(ev);
          }}
          onPointerMove={(ev) => {
            if (ev.currentTarget.hasPointerCapture(ev.pointerId)) select(ev);
          }}
        />
      </Diagram>
      <div className="legend">
        1 · {order[0]}　2 · {order[1]}　3 · {order[2]}
      </div>
    </>
  );
}

export function BundleView({
  z,
  capacitive = false,
  d,
  spacing,
}: {
  z: Pick<ReturnType<typeof bundle>, "a" | "sb">;
  capacitive?: boolean;
  d: number;
  spacing: number;
}) {
  const n = z.a.length;
  return (
    <Diagram label={"ผังสามเฟสและภาพขยายมัดละ " + n + " เส้น"} box="0 0 340 224">
      <path d="M40 38H300" stroke="#85a7bf" strokeDasharray="4 4" />
      {["a", "b", "c"].map((v, i) => (
        <g key={v} transform={"translate(" + (40 + 130 * i) + " 38)"}>
          <text textAnchor="middle" y={-24} fill={colors[i]}>
            {v}
          </text>
          {z.a.map(({ x, y }, j) => (
            <circle
              key={j}
              cx={(x / d) * 20}
              cy={(-y / d) * 20}
              r={5}
              fill={colors[i]}
            />
          ))}
          {i < 2 && (
            <text x="65" y="-6" textAnchor="middle">
              {fmt(spacing)} m
            </text>
          )}
        </g>
      ))}
      <path d="M30 66H310" stroke="#35516b" />
      <g transform="translate(87 144)">
        {z.a.map((p, i) =>
          z.a
            .slice(i + 1)
            .map((q, j) => (
              <line
                key={i + "-" + j}
                x1={p.x * 105}
                y1={-p.y * 105}
                x2={q.x * 105}
                y2={-q.y * 105}
                stroke={orange}
                strokeDasharray="4 3"
              />
            )),
        )}
        {z.a.map((p, i) => (
          <circle key={i} cx={p.x * 105} cy={-p.y * 105} r={5} fill={mint} />
        ))}
      </g>
      <text x="172" y="114">
        n = {n}
      </text>
      <text x="172" y="144">
        {n > 1 ? "d = " + fmt(d) + " m" : "สายเดี่ยว"}
      </text>
      <text x="172" y="174" fill={mint}>
        {capacitive ? "rC" : "GMR"} = {fmt(z.sb * 1000, 2)} mm
      </text>
      {n === 4 && (
        <text x="172" y="202" fill={orange}>
          √2 d = {fmt(Math.SQRT2 * d)} m
        </text>
      )}
    </Diagram>
  );
}
