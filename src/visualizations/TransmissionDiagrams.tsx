import { fmt } from "../components/LabShell";
import { type Complex, mag } from "../math/complex";
import type { circle } from "../simulations/transmission";
import { colors, Diagram } from "./Chart";
const [mint, amber, blue, pink] = colors;

export function PiView({
  top,
  left,
  right,
  flow,
  split,
}: {
  top: string;
  left?: string;
  right?: string;
  flow: string;
  split?: number;
}) {
  const cap = split === undefined ? null : 85 + 160 * (1 - split);
  return (
    <Diagram
      box="0 0 330 171"
      label={["S → R", top, left, right, flow].filter(Boolean).join(" · ")}
    >
      <text x="165" y="17" textAnchor="middle" fill={mint}>
        {top}
      </text>
      <path d="M15 47H315 M15 121H315" stroke={blue} strokeWidth="2" />
      {cap === null ? (
        <rect
          x="112"
          y="34"
          width="106"
          height="26"
          rx="4"
          fill="#15334a"
          stroke={mint}
          strokeWidth="2"
        />
      ) : (
        <path
          d={"M" + (cap - 4) + " 30v34m8 0V30"}
          stroke={amber}
          strokeWidth="3"
        />
      )}
      {cap === null ? (
        <text x="165" y="52" textAnchor="middle">
          Z
        </text>
      ) : (
        <rect x={cap - 2} y="42" width="4" height="10" fill="#081d32" />
      )}
      <path
        d="M89 42l9 5-9 5M262 42l9 5-9 5"
        stroke={mint}
        fill="none"
        strokeWidth="2"
      />
      {[42, 288].map((cx, i) => (
        <g key={cx}>
          <text x={cx} y="33" textAnchor="middle">
            {i ? "R" : "S"}
          </text>
          {(i ? right : left) && (
            <>
              <path
                d={"M" + cx + " 47v31 m0 9v34 m-13 -43h26 m-26 9h26"}
                stroke={amber}
                strokeWidth="2"
                fill="none"
              />
              <text
                x={i ? 321 : 9}
                y="144"
                textAnchor={i ? "end" : "start"}
                fill={amber}
              >
                {i ? right : left}
              </text>
            </>
          )}
          <circle cx={cx} cy="47" r="4" fill={mint} />
          <circle cx={cx} cy="121" r="3" fill={blue} />
        </g>
      ))}
      <text x="165" y="98" textAnchor="middle">
        {flow}
      </text>
    </Diagram>
  );
}

export function Drop({ vr, vs }: { vr: Complex; vs: Complex }) {
  const lo = Math.min(0, vs.re),
    hi = Math.max(vr.re, vs.re),
    top = Math.max(0, vs.im),
    bottom = Math.min(0, vs.im);
  const scale = Math.min(253 / (hi - lo), 118 / (top - bottom || 1));
  const x = (v: number) => 35 + scale * (v - lo),
    y = (v: number) => 103 + scale * ((top + bottom) / 2 - v);
  const edges: [string, Complex, Complex][] = [
    ["Vᵣ", { re: 0, im: 0 }, vr],
    ["ZI", vr, vs],
    ["Vₛ", { re: 0, im: 0 }, vs],
  ];
  return (
    <Diagram
      label={"เฟเซอร์ต่อเฟส Vᵣ + ZI = Vₛ ขนาด " + fmt(mag(vs)) + " kV"}
      box="0 0 328 194"
    >
      <path
        d={"M9 " + y(0) + "H320 M" + x(0) + " 30V179"}
        stroke="#547092"
        strokeDasharray="3 3"
      />
      {edges.map(([title, a, b], i) => {
        const angle = (Math.atan2(a.im - b.im, b.re - a.re) * 180) / Math.PI;
        return (
          <g key={title}>
            <text x={20 + i * 109} y="18" fill={colors[i]}>
              {title} {fmt(mag({ re: b.re - a.re, im: b.im - a.im }), 2)}
            </text>
            <line
              x1={x(a.re)}
              y1={y(a.im)}
              x2={x(b.re)}
              y2={y(b.im)}
              stroke={colors[i]}
              strokeDasharray={i === 2 ? "6 4" : ""}
              strokeWidth="2.5"
            />
            <path
              d="M0 0L-10 -4V4Z"
              transform={
                "translate(" +
                x(b.re) +
                " " +
                y(b.im) +
                ") rotate(" +
                angle +
                ")"
              }
              fill={colors[i]}
            />
          </g>
        );
      })}
      <text x="319" y="191" textAnchor="end">
        kV / phase
      </text>
    </Diagram>
  );
}

export function CircleView({ data }: { data: ReturnType<typeof circle> }) {
  const { center, point, radius } = data;
  const x0 = Math.min(0, center.re - radius),
    x1 = Math.max(0, center.re + radius),
    y0 = Math.min(0, center.im - radius),
    y1 = Math.max(0, center.im + radius);
  const s = Math.min(240 / (x1 - x0), 205 / (y1 - y0)),
    x = (v: number) => 158 + (v - (x1 + x0) / 2) * s,
    y = (v: number) => 131 - (v - (y1 + y0) / 2) * s;
  return (
    <Diagram
      box="0 0 328 268"
      label={
        "วงกลมกำลังปลายรับ P " +
        fmt(point.re) +
        " MW และ Q " +
        fmt(point.im) +
        " Mvar"
      }
    >
      <path
        d={"M8 " + y(0) + "H310 M" + x(0) + " 19V248"}
        stroke="#7793b0"
        strokeWidth="1.5"
      />
      <text x="6" y="14">
        Q (Mvar)
      </text>
      <text x="320" y="264" textAnchor="end">
        P (MW)
      </text>
      <circle
        cx={x(center.re)}
        cy={y(center.im)}
        r={radius * s}
        stroke={mint}
        fill={mint}
        fillOpacity=".05"
        strokeWidth="2"
      />
      <line
        x1={x(center.re)}
        y1={y(center.im)}
        x2={x(data.max)}
        y2={y(center.im)}
        stroke={amber}
        strokeDasharray="4 4"
      />
      <line
        x1={x(center.re)}
        y1={y(center.im)}
        x2={x(point.re)}
        y2={y(point.im)}
        stroke={mint}
        strokeWidth="2"
      />
      <path
        d={"M" + x(point.re) + " " + y(0) + "V" + y(point.im) + "H" + x(0)}
        fill="none"
        stroke={blue}
        strokeDasharray="3 4"
      />
      <circle cx={x(center.re)} cy={y(center.im)} r="3" fill="white" />
      <text x={x(center.re) - 6} y={y(center.im) + 14} textAnchor="end">
        K
      </text>
      <rect
        x={x(data.max) - 4}
        y={y(center.im) - 4}
        width="8"
        height="8"
        fill={amber}
      />
      <circle
        cx={x(point.re)}
        cy={y(point.im)}
        r="5"
        stroke="#061628"
        fill={mint}
      />
    </Diagram>
  );
}

export function Lattice({
  fronts,
  t,
  probe,
}: {
  fronts: number[];
  t: number;
  probe: number;
}) {
  const x = (f: number) => 67 + 194 * f,
    y = (t: number) => 27 + t * 34,
    n = Math.min(5, Math.floor(t)),
    d = n % 2 ? 1 - (t - n) : t - n;
  return (
    <Diagram
      box="0 0 328 259"
      label={"แผนภาพแลตทิซ เวลา " + fmt(t) + " T หน้าคลื่นหน่วย V"}
    >
      <text x="67" y="15" textAnchor="middle">
        S
      </text>
      <text x="261" y="15" textAnchor="middle">
        R
      </text>
      <text x="164" y="15" textAnchor="middle">
        Δv (V)
      </text>
      <path d="M67 26V241 M261 26V241" stroke="#93aec1" strokeWidth="2" />
      <path
        d={"M" + x(probe) + " 26V241"}
        stroke={pink}
        strokeDasharray="3 4"
      />
      {fronts.map((v, j) => (
        <g key={j}>
          <text x="49" y={y(j) + 4} textAnchor="end">
            {j}T
          </text>
          {j < 6 && (
            <>
              <line
                x1={x(j % 2)}
                x2={x(1 - (j % 2))}
                y1={y(j)}
                y2={y(j + 1)}
                stroke={colors[j % 2]}
                opacity={j > t ? 0.35 : 1}
                strokeWidth="2"
                strokeDasharray={j % 2 ? "5 3" : ""}
              />
              <text
                x={j % 2 ? 100 : 228}
                y={y(j) + 10}
                textAnchor="middle"
                fill={colors[j % 2]}
              >
                {fmt(v, 2)}
              </text>
            </>
          )}
        </g>
      ))}
      <path d={"M56 " + y(t) + "H280"} stroke="white" strokeDasharray="2 2" />
      {fronts[n] !== 0 && (
        <circle
          cx={x(d)}
          cy={y(t)}
          r="5"
          fill={colors[n % 2]}
          stroke="#07192c"
        />
      )}
      <text x="164" y="253" textAnchor="middle" fill={pink}>
        x = {fmt(probe * 100)}% ℓ
      </text>
    </Diagram>
  );
}
