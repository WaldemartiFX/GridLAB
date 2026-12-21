import { type ReactNode, useState } from "react";
import { type Complex, c, arg, mag, polar } from "../math/complex";
import { type Matrix, seq } from "../math/matrix";
import {
  type Edge,
  type Grid,
  coupling,
  equivalentLinks,
  lattice,
  orderGraph,
} from "../simulations/admittance";
import { fmt } from "../components/LabShell";
import { type Data } from "../components/Experiment";
import { colors, Diagram, type Point } from "./Chart";
const [mint, amber, blue, pink] = colors;
export const dec = (x: number, k = 5) =>
  Math.abs(x) < 1e-12 ? "0" : fmt(x, k);
export const rect = (v: Complex, k = 5) => {
  const a = dec(v.re, k),
    b = dec(Math.abs(v.im), k);
  return b === "0"
    ? a
    : (a === "0" ? "" : a) + (v.im < 0 ? "−" : a === "0" ? "" : "+") + "j" + b;
};
export const phase = (v: Complex) =>
  mag(v) < 1e-12 ? "0" : dec(mag(v)) + " ∠" + dec(arg(v)!, 4) + "°";
export const names = (n: number) => seq(n).map((i) => String(i + 1));
export function Table({
  title,
  heads,
  rows,
}: {
  title: string;
  heads: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="ad-scroll" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            {heads.map((h, i) => (
              <th key={i} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) =>
                j ? (
                  <td key={j}>{v}</td>
                ) : (
                  <th scope="row" key={j}>
                    {v}
                  </th>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Mat({
  title,
  a,
  symbol = "Y",
  rows = names(a.length),
  cols = names(a[0].length),
  pick,
  marked,
  focus,
}: {
  title: string;
  a: Matrix;
  symbol?: string;
  rows?: string[];
  cols?: string[];
  pick?: (i: number, j: number) => void;
  marked?: Point;
  focus?: number;
}) {
  return (
    <Table
      title={title}
      heads={["↓ / →", ...cols]}
      rows={a.map((row, i) => [
        rows[i],
        ...row.map((z, j) => {
          const active = i === marked?.[0] && j === marked[1];
          const text = rect(z);
          const cls = active
            ? "ad-hot"
            : mag(z) < 1e-12
              ? "ad-zero"
              : i === focus || j === focus
                ? "ad-pivot"
                : i === j
                  ? "ad-diag"
                  : "";
          return pick ? (
            <button
              key={j}
              type="button"
              className={cls}
              aria-label={symbol + " " + rows[i] + " " + cols[j] + " = " + text}
              aria-pressed={active}
              onClick={() => pick(i, j)}
            >
              {text}
            </button>
          ) : (
            <span className={cls} key={j}>
              {text}
            </span>
          );
        }),
      ])}
    />
  );
}
export function Stepper({
  step,
  max,
  go,
  description,
}: {
  step: number;
  max: number;
  go: (k: number) => void;
  description: string;
}) {
  return (
    <div className="ad-step">
      <div className="row">
        <button className="chip" disabled={!step} onClick={() => go(step - 1)}>
          ขั้นก่อนหน้า
        </button>
        <b>
          {step} / {max}
        </b>
        <button
          className="chip"
          disabled={step >= max}
          onClick={() => go(step + 1)}
        >
          ขั้นถัดไป
        </button>
      </div>
      <input
        type="range"
        aria-label="ขั้นคำนวณ"
        min={0}
        max={max}
        value={step}
        step={1}
        onChange={(e) => go(+e.target.value)}
      />
      <div aria-live="polite">{description}</div>
    </div>
  );
}
type Link = {
  from: number;
  to: number;
  tag: string;
  off?: boolean;
  active?: boolean;
  newLine?: boolean;
  dot?: number;
};
export function Graph({
  points,
  links,
  labels,
  active = [],
  arrows = false,
  removed = [],
  description,
}: {
  points: Point[];
  links: Link[];
  labels: string[];
  active?: number[];
  arrows?: boolean;
  removed?: number[];
  description: string;
}) {
  return (
    <Diagram
      box="0 0 340 250"
      label={
        description +
        " · " +
        links
          .map(
            (l) =>
              l.tag +
              " " +
              labels[l.from] +
              (arrows ? " → " : " ↔ ") +
              labels[l.to] +
              (l.off ? " ปลด" : ""),
          )
          .join(" · ")
      }
    >
      {links.map((l, i) => {
        const [x, y] = points[l.from],
          [u, v] = points[l.to];
        const dx = u - x,
          dy = v - y,
          len = Math.hypot(dx, dy) || 1;
        const group = links.filter(
          (e) =>
            Math.min(e.from, e.to) === Math.min(l.from, l.to) &&
            Math.max(e.from, e.to) === Math.max(l.from, l.to),
        );
        // Route links around any bus at the centre of the four-bus drawing.
        const obstructed = points.some(
          ([a, b], k) =>
            k !== l.from &&
            k !== l.to &&
            Math.hypot(a - (x + u) / 2, b - (y + v) / 2) < 20,
        );
        const slot = group.indexOf(l);
        const offset = obstructed
          ? (slot % 2 ? -1 : 1) *
            (38 + Math.floor(slot / 2) * Math.min(23, 76 / group.length))
          : (slot - (group.length - 1) / 2) * Math.min(28, 130 / group.length);
        const off = offset * (l.from < l.to ? 1 : -1);
        const t0 = Math.min(0.38, 23 / Math.hypot(len, 4 * off));
        const t = l.dot === 1 ? t0 : 1 - t0;
        const bend = 4 * t * (1 - t) * off;
        const midX = (x + u) / 2 - (dy * off) / len,
          midY = (y + v) / 2 + (dx * off) / len;
        const stroke = l.off
          ? "#8096ac"
          : l.newLine
            ? pink
            : l.active
              ? amber
              : blue;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <g key={i}>
            <path
              d={
                "M" +
                x +
                " " +
                y +
                " Q" +
                (2 * midX - (x + u) / 2) +
                " " +
                (2 * midY - (y + v) / 2) +
                " " +
                u +
                " " +
                v
              }
              fill="none"
              strokeWidth={l.active ? 3 : 1.8}
              stroke={stroke}
              strokeDasharray={l.off ? "3 6" : l.newLine ? "6 4" : ""}
            />
            {l.dot !== undefined && (
              <circle
                cx={x + dx * t - (dy * bend) / len}
                cy={y + dy * t + (dx * bend) / len}
                r="4"
                stroke="#081d32"
                fill={pink}
              />
            )}
            {arrows && !l.off && (
              <path
                d="M16 -4L24 0L16 4Z"
                transform={
                  "translate(" + midX + " " + midY + ") rotate(" + angle + ")"
                }
                fill={stroke}
              />
            )}
            {l.tag && (
              <g transform={"translate(" + midX + " " + midY + ")"}>
                <rect
                  x="-11"
                  y="-10"
                  width="22"
                  height="20"
                  rx="5"
                  fill="#081d32"
                  stroke={stroke}
                />
                <text textAnchor="middle" y="4.5" fill={stroke}>
                  {l.tag}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {points.map(([x, y], i) =>
        removed.includes(i) ? null : (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r="14"
              stroke={active.includes(i) ? amber : mint}
              strokeWidth="2"
              fill="#12304b"
            />
            <text x={x} y={y + 5} textAnchor="middle">
              {labels[i]}
            </text>
          </g>
        ),
      )}
    </Diagram>
  );
}
function polygon(n: number): Point[] {
  return seq(n).map((i) => [
    170 + 133 * Math.sin((2 * Math.PI * i) / n),
    125 - 98 * Math.cos((2 * Math.PI * i) / n),
  ]);
}
export function GridPlot({ g, selected }: { g: Grid; selected: string }) {
  const e = g.lines.find((s) => s.id === selected)!;
  const pair =
    g.xm !== 0 &&
    g.pair.every((id) => g.lines.some((e) => e.id === id && e.on));
  const points: Point[] =
    g.n === 4
      ? [
          [170, 225],
          [170, 134],
          [170, 22],
          [27, 134],
          [313, 134],
        ]
      : polygon(g.n + 1);
  return (
    <div className="ad-network">
      <Graph
        points={points}
        labels={seq(g.n + 1).map(String)}
        arrows
        description="ทิศกระแสสาขา บัส 0 เป็นจุดอ้างอิง"
        active={[e.from, e.to]}
        links={g.lines.map((l) => ({
          ...l,
          tag: l.id,
          off: !l.on,
          active: l.id === selected,
          dot:
            pair && g.pair.includes(l.id)
              ? l.id === g.pair[1] && g.xm < 0
                ? -1
                : 1
              : undefined,
        }))}
      />
      <div className="ad-key">
        <b style={{ color: amber }}>
          สาขา {e.id} · {e.from} → {e.to}
        </b>
        <div>Z = {rect(c(e.r, e.x))} pu</div>
        <div>{e.on ? "ต่ออยู่" : "ปลดออก"} · 0 อ้างอิง</div>
        {pair && (
          <div style={{ color: pink }}>
            ● {g.pair.join(" ↔ ")} · Xm {dec(g.xm)} pu
          </div>
        )}
        <small>ลูกศรเป็นทิศอ้างอิงของกระแส เส้นประคือสาขาที่ปลด</small>
      </div>
    </div>
  );
}
export function ReducedPlot({
  full,
  Y,
  ids,
}: {
  full: Matrix;
  Y: Matrix;
  ids: number[];
}) {
  const labels = ["0", ...ids.map(String)];
  const links = equivalentLinks(Y).map((e) => ({
    ...e,
    tag: "",
    newLine:
      e.to !== 0 && mag(full[ids[e.from - 1] - 1][ids[e.to - 1] - 1]) <= 1e-12,
  }));
  return (
    <>
      <div className="ad-network">
        <Graph
          points={polygon(labels.length)}
          labels={labels}
          links={links}
          description="วงจรสมมูลหลังลดบัส"
        />
        <div className="ad-key">
          <b style={{ color: mint }}>วงจรสมมูลหลังลดบัส</b>
          <small>ระหว่างบัสใช้ −Y′ᵢⱼ ส่วนสาขาไปบัส 0 ใช้ผลรวมของแถวนั้น</small>
          {links.some((l) => l.newLine) && (
            <small style={{ color: pink }}>เส้นประคือคู่บัสที่เดิมมี Yᵢⱼ = 0</small>
          )}
        </div>
      </div>
      <details>
        <summary>ค่าแอดมิตแตนซ์สมมูล {links.length} สาขา</summary>
        <Table
          title="สาขาสมมูล · pu"
          heads={["บัส", "y", "ประเภท"]}
          rows={links.map((l) => [
            labels[l.from] + " ↔ " + labels[l.to],
            rect(l.y),
            l.to === 0 ? "ชันต์" : l.newLine ? "เกิดใหม่" : "ระหว่างบัส",
          ])}
        />
        <small>ซ่อนค่าขนาดไม่เกิน 10⁻¹² pu เฉพาะในแผนภาพและตารางสาขา</small>
      </details>
    </>
  );
}
function FillGraph({ result }: { result: ReturnType<typeof orderGraph> }) {
  const [step, go] = useState(1),
    s = result.steps[step - 1];
  const edges: Edge[] = s ? s.prior : pattern;
  const links: Link[] = edges.map(([a, b]) => ({
    from: a - 1,
    to: b - 1,
    tag: "",
  }));
  if (s)
    for (const [a, b] of s.extra)
      links.push({ from: a - 1, to: b - 1, tag: "+", newLine: true });
  const pts: Point[] = [
    [166, 36],
    [300, 36],
    [38, 36],
    [58, 140],
    [166, 215],
  ];
  return (
    <>
      <Graph
        points={pts}
        labels={names(5)}
        links={links}
        description="กราฟสาขาที่ยังอยู่"
        removed={result.order.slice(0, step).map((i) => i - 1)}
      />
      <Stepper
        step={step}
        go={go}
        max={result.steps.length - 1}
        description={
          s
            ? "กำจัดบัส " +
              s.i +
              " · ดีกรี " +
              s.degree +
              " · เพิ่ม " +
              s.extra.length +
              " สาขา · สะสม " +
              s.count * 2 +
              " ช่อง"
            : "กราฟเริ่มต้น · ไม่แสดงบัสอ้างอิง"
        }
      />
      <Table
        title="ลำดับกำจัดทั้งระบบ"
        heads={["ขั้น", "บัส", "ดีกรี", "คู่ที่เพิ่ม"]}
        rows={result.steps.map((s, i) => [
          i + 1,
          s.i,
          s.degree,
          s.extra.map((p) => p.join("–")).join("  ") || "—",
        ])}
      />
    </>
  );
}
export const pattern: Edge[] = [
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 5],
  [4, 5],
];
export function ordering(first: number, greedy: boolean): Data {
  const a = orderGraph(5, pattern, greedy, first);
  return {
    figure: <FillGraph key={a.order.join()} result={a} />,
    values: [
      ["ช่องเดิมที่ไม่เป็นศูนย์", a.nnz],
      ["ความหนาแน่น", (100 * a.nnz) / 25, "%"],
      ["สาขาที่เพิ่ม", a.count],
      ["ช่องที่เพิ่ม", 2 * a.count],
      ...a.order.map((p, i): [string, number] => [
        "ขั้น " + (i + 1) + " · บัส",
        p,
      ]),
    ],
    caption: "เส้นประ + คือสาขาสมมูลที่เพิ่มในขั้นปัจจุบัน · ขั้นสุดท้ายเหลือบัสเดียวจึงไม่มีช่องใหม่",
  };
}
export function pairLab([xa, xb, xm]: number[]): Data {
  const z = coupling(xa, xb, xm),
    labels = ["a", "b"];
  return {
    figure: (
      <>
        <Graph
          points={[
            [302, 205],
            [302, 39],
            [38, 122],
          ]}
          labels={names(3)}
          arrows
          description="สองสาขาควบกัน"
          links={[
            { from: 2, to: 0, tag: "a", dot: 1 },
            { from: 2, to: 1, tag: "b", dot: xm < 0 ? -1 : 1 },
          ]}
        />
        <div className="pair tx-pair">
          <Mat title="Zpr · pu" a={z.z} rows={labels} cols={labels} />
          <Mat title="Ypr · pu" a={z.y} rows={labels} cols={labels} />
        </div>
        <Mat title="Y ของกลุ่มที่บัส 1–3 · pu" a={z.Y} />
      </>
    ),
    values: [
      ["k มีเครื่องหมาย", z.k],
      ["Im Ya", z.y[0][0].im, "pu"],
      ["Im Yb", z.y[1][1].im, "pu"],
      ["Im YM", z.y[0][1].im, "pu"],
      ["Im Y₃₃", z.Y[2][2].im, "pu"],
      ["Im Y₁₂", z.Y[0][1].im, "pu"],
    ],
    caption:
      "จุดสีชมพูแสดงขั้วอ้างอิง · สาขา a จาก 3 ไป 1 และ b จาก 3 ไป 2 · ผลรวมแต่ละแถวของ Y กลุ่มนี้เป็นศูนย์",
  };
}
export function latticeLab(
  [xa, xb, xm, v, angle]: number[],
  shared: boolean,
): Data {
  const test = polar(v, angle),
    V = shared
      ? [test, polar(0.9, -20), c(1)]
      : [c(1), test, polar(0.9, -20), c(0)];
  const z = lattice(xa, xb, xm, shared, V);
  const labels = shared ? ["1", "2", "3"] : ["m", "n", "p", "q"];
  const points: Point[] = shared
    ? [
        [41, 204],
        [298, 204],
        [170, 38],
      ]
    : [
        [42, 35],
        [42, 211],
        [298, 35],
        [298, 211],
      ];
  return {
    figure: (
      <>
        <Graph
          points={points}
          labels={labels}
          description="สาขาสมมูล"
          links={z.edges.map(([from, to]) => ({ from, to, tag: "" }))}
        />
        <Table
          title="แอดมิตแตนซ์สมมูล · pu"
          heads={["คู่บัส", "y"]}
          rows={z.edges.map(([i, j, y]) => [
            labels[i] + "–" + labels[j],
            rect(y),
          ])}
        />
        <Table
          title="ผลที่ขั้ว · pu"
          heads={["ขั้ว", "V", "I คู่ควบ", "I สมมูล"]}
          rows={V.map((v, i) => [
            labels[i],
            phase(v),
            rect(z.direct[i]),
            rect(z.eq[i]),
          ])}
        />
      </>
    ),
    values: [
      ["จำนวนขั้ว", V.length],
      ["สาขาสมมูล", z.edges.length],
      ["Im YM", z.y[0][1].im, "pu"],
      ["กระแสต่างสูงสุด", z.error, "pu"],
      ["|I ที่ n|", mag(z.direct[shared ? 0 : 1]), "pu"],
      ["|I สูงสุด|", Math.max(...z.direct.map(mag)), "pu"],
    ],
    caption:
      "ตารางใช้แรงดันทดสอบที่กำหนด · เส้นตัดกันโดยไม่มีวงกลมไม่มีจุดต่อ · ค่าสาขาศูนย์ให้ถือว่าเปิด",
  };
}
