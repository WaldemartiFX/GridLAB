import { Experiment, type Data, type Metric } from "../components/Experiment";
import { Playback, useTime } from "../components/LabShell";
import { faultConfigs } from "../content/chapter-10/labs";
import type { FaultLab } from "../content/catalog";
import {
  rl,
  loaded,
  busFault,
  lineEnd,
  rating,
  feeder,
  baseKA,
} from "../simulations/faultAnalysis";
import { mag, sub, type Complex } from "../math/complex";
import { seq } from "../math/matrix";
import { Chart, Diagram, colors, type Series, type Point } from "./Chart";
import { Table, Mat, dec as d, rect, phase } from "./NetworkDiagrams";
import "./network.css";
import "./impedance.css";
import "./faults.css";

const [mint, amber, blue, pink] = colors;
const error = (a: number) => a.toExponential(2);
function Head({ name, read }: { name: string; read: string }) {
  return (
    <div className="ad-heading">
      <b>{name}</b>
      <span>{read}</span>
    </div>
  );
}
function columns(rows: [string, Complex][]) {
  return Object.fromEntries(
    rows.flatMap(([name, z]) => [
      [name + "_re_pu", z.re],
      [name + "_im_pu", z.im],
    ]),
  );
}
type Circuit = ReturnType<typeof rl>;
function Scope({
  model,
  end,
  series,
  j,
  three,
  cycles,
}: {
  model: Circuit;
  end: number;
  series: Series[];
  j: number;
  three: boolean;
  cycles: number;
}) {
  const clock = useTime(end, end / 9),
    now = clock.time,
    s = model.sample(now, j),
    current = three
      ? seq(3).map((i) => model.sample(now, i).total)
      : [s.total, s.ac, s.dc],
    max =
      1.08 *
      Math.max(
        model.peak,
        ...series.flatMap((row) => row.points.map((p) => Math.abs(p[1]))),
      );
  return (
    <div ref={clock.ref}>
      <Head
        name={"RL  /  " + cycles + " cycles"}
        read={"α = " + d(model.alpha, 2) + "° · θ = " + d(model.theta, 2) + "°"}
      />
      <Chart
        series={series}
        domain={[0, end]}
        range={[-max, max]}
        xUnit="t (ms)"
        yUnit="i (A)"
        cursor={now}
        dots={current.map((y) => [now, y])}
      />
      <Playback clock={clock} step={end / (cycles * 40)} unit="ms" />
      <div className="sc-values">
        {series.map(({ name }, i) => (
          <div key={name} style={{ borderColor: colors[i] }}>
            {name}
            <b>{d(current[i], 2)} A</b>
          </div>
        ))}
      </div>
      <div className="ad-inspect">
        เฟส {"abc"[j]} · v = {d(s.v, 2)} V · i = {d(s.total, 3)} A<br />i
        <sub>AC</sub> = {d(s.ac, 3)} A · i<sub>DC</sub> = {d(s.dc, 3)} A
      </div>
    </div>
  );
}
function waveform(
  [v, f, r, l, a]: number[],
  [mode, j, view, span]: number[],
): Data {
  const model = rl(v, f, r, l, a, mode),
    cycles = [3, 6, 1][span],
    end = (1000 * cycles) / f,
    rows = seq(240 * cycles + 1).map((i) => {
      const t = (end * i) / (240 * cycles),
        s = model.sample(t, j);
      return [
        t,
        s.v,
        s.ac,
        s.dc,
        ...seq(3).map((p) => model.sample(t, p).total),
      ];
    }),
    series = (view ? ["ia", "ib", "ic"] : ["i" + "abc"[j], "AC", "DC"]).map(
      (name, i) => ({
        name,
        dash: ["", "7 4", "2 4"][i],
        points: rows.map(
          (row) => [row[0], row[view ? 4 + i : [4 + j, 2, 3][i]]] as Point,
        ),
      }),
    ),
    crest = Math.max(...rows.slice(0, 241).map((row) => Math.abs(row[4 + j])));
  return {
    values: [
      ["มุมปิด a", model.alpha, "°"],
      ["ค่าคงตัว τ", model.tau * 1000, "ms"],
      ["AC สมมาตร", model.rms, "A RMS"],
      ["ยอด AC", model.peak, "A"],
      ["DC เริ่มต้น", model.sample(0, j).dc, "A"],
      ["สูงสุด |i| คาบแรก ≈", crest, "A"],
    ],
    figure: (
      <Scope
        key={[v, f, r, l, a, mode, span].join("/")}
        model={model}
        end={end}
        series={series}
        j={j}
        three={!!view}
        cycles={cycles}
      />
    ),
    caption:
      "ภาพช้า · ที่ 1× เล่นครบช่วงใน 9 วินาที ใช้คำตอบเชิงวิเคราะห์ 240 ช่วงต่อคาบสำหรับกราฟและประมาณค่ายอด เฟส b และ c เหลื่อม −120° และ +120° จาก a",
    trace: {
      columns: [
        "ms",
        "v_selected_V",
        "AC_selected_A",
        "DC_selected_A",
        "ia_A",
        "ib_A",
        "ic_A",
      ],
      rows: () => rows,
    },
  };
}
function machines([kv, mw, pf, g, l, m]: number[], [lag]: number[]): Data {
  const t = loaded(kv / 13.2, mw / 30, pf, g, l, m, !lag),
    base = baseKA(30, 13.2),
    high = Math.max(0, t.ig.im, t.im.im),
    low = Math.min(t.fault.im, t.ig.im, t.im.im),
    scale = Math.min(
      152 / (high - low),
      110 / Math.max(1e-9, Math.abs(t.ig.re)),
    ),
    origin = 32 + scale * high;
  const tip = (z: Complex): Point => [
      160 + scale * z.re,
      origin - scale * z.im,
    ],
    [gx, gy] = tip(t.ig),
    [mx, my] = tip(t.im),
    [fx, fy] = tip(t.fault);
  const values: [string, Complex][] = [
    ["IL", t.load],
    ["Eg″", t.eg],
    ["Em″", t.em],
    ["Ig″", t.ig],
    ["Im″", t.im],
    ["If″", t.fault],
  ];
  return {
    figure: (
      <>
        <Head name="G → F ← M" read={"Zth = " + rect(t.zth) + " pu"} />
        <div className="ad-network">
          <Diagram
            box="0 0 320 218"
            label="ผลบวกเฟเซอร์กระแสเครื่องกำเนิดและมอเตอร์ในระนาบเชิงซ้อน"
          >
            <path d={"M16 " + origin + "H300 M160 12V201"} stroke="#52708e" />
            <text x="285" y={origin - 11}>
              Re
            </text>
            <text x="170" y="17">
              Im
            </text>
            <path
              d={"M160 " + origin + "L" + fx + " " + fy}
              stroke={mint}
              strokeWidth="3"
            />
            <path
              d={"M160 " + origin + "L" + mx + " " + my + "L" + fx + " " + fy}
              stroke={amber}
              strokeDasharray="5 4"
              fill="none"
            />
            <path
              d={"M160 " + origin + "L" + gx + " " + gy + "L" + fx + " " + fy}
              stroke={blue}
              strokeDasharray="5 4"
              fill="none"
            />
            {[
              [gx, gy],
              [mx, my],
              [fx, fy],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="4" fill={[blue, amber, mint][i]} />
                <text
                  x={x + (i === 1 ? -13 : 13)}
                  y={i === 2 ? y + 20 : y + 4}
                  textAnchor={i === 1 ? "end" : "start"}
                  fill={[blue, amber, mint][i]}
                >
                  {["Ig″", "Im″", "If″"][i]}
                </text>
              </g>
            ))}
          </Diagram>
          <div className="ad-key">
            กระแสเข้าฟอลต์ · pu<span style={{ color: blue }}>Ig″ = ΔIg + IL</span>
            <span>{rect(t.dg)} + IL</span>
            <span style={{ color: amber }}>Im″ = ΔIm − IL</span>
            <span>{rect(t.dm)} − IL</span>
            <b style={{ color: mint }}>If″ = {rect(t.fault)}</b>
          </div>
        </div>
        <Table
          title="เฟเซอร์ RMS บนฐานเดียวกัน"
          heads={["ค่า", "เชิงซ้อน pu", "ขนาด ∠ มุม"]}
          rows={values.map(([k, z]) => [k, rect(z), phase(z)])}
        />
      </>
    ),
    values: [
      ["ฐานกระแส", base, "kA"],
      ["|Ig″|", base * mag(t.ig), "kA"],
      ["|Im″|", base * mag(t.im), "kA"],
      ["|If″|", base * mag(t.fault), "kA"],
      ["|Ig″| + |Im″|", base * (mag(t.ig) + mag(t.im)), "kA"],
      ["|Zth|", mag(t.zth), "pu"],
    ],
    caption:
      "จุดสีน้ำเงินกับส้มคือปลายเฟเซอร์จากแต่ละเครื่อง ลากต่อจนถึง If″ สีเขียว ผลรวมเวกเตอร์ต่างจากวิธีเทวีนิน " +
      error(t.error) +
      " pu",
    extraColumns: columns(values),
  };
}

type Bus = ReturnType<typeof busFault>;
const coords: Record<number, Point[]> = {
  3: [
    [67, 65],
    [253, 65],
    [160, 158],
  ],
  4: [
    [160, 148],
    [160, 36],
    [67, 148],
    [253, 148],
  ],
  5: [
    [62, 91],
    [160, 29],
    [258, 91],
    [207, 176],
    [112, 176],
  ],
};
function SingleLine({ s }: { s: Bus }) {
  const points = coords[s.n];
  return (
    <Diagram
      box="0 0 320 213"
      label={"จุดฟอลต์ที่บัส " + s.k + " พร้อมขนาดแรงดันขณะฟอลต์ หน่วย pu"}
    >
      {s.flows.map(({ a, b }, i) => {
        const [x, y] = points[b - 1],
          [u, v] = a ? points[a - 1] : [x < 160 ? 17 : 303, y],
          hot = b === s.k || a === s.k;
        return (
          <g key={i}>
            <line
              x1={x}
              y1={y}
              x2={u}
              y2={v}
              stroke={hot ? amber : blue}
              strokeWidth={hot ? 2.8 : 1.7}
            />
            {!a && (
              <>
                <circle cx={u} cy={v} r={14} stroke={mint} fill="#12304b" />
                <text x={u} y={v + 5} textAnchor="middle">
                  G
                </text>
              </>
            )}
          </g>
        );
      })}
      {points.map(([x, y], i) => {
        const fault = i + 1 === s.k;
        return (
          <g key={i} textAnchor="middle">
            <circle
              cx={x}
              cy={y}
              r="16"
              stroke={fault ? amber : mint}
              strokeWidth={2}
              fill={fault ? "#693610" : "#113756"}
            />
            <text x={x} y={y + 5}>
              {i + 1}
            </text>
            <text
              x={x}
              y={y + 32}
              stroke="#081d32"
              strokeWidth="5"
              paintOrder="stroke"
              fill={fault ? amber : mint}
            >
              {d(mag(s.volts[i]), 3)}
            </text>
            {fault && (
              <path
                transform={"translate(" + (x + 16) + " " + (y - 19) + ")"}
                d="M7 0L0 11H6L2 21L15 7H9L13 0Z"
                fill={amber}
              />
            )}
          </g>
        );
      })}
    </Diagram>
  );
}
function Equivalent({ s, j }: { s: Bus; j: number }) {
  const z = s.Z[j][s.k - 1],
    a = sub(s.Z[j][j], z),
    b = sub(s.zth, z);
  return (
    <>
      <Diagram
        box="0 0 320 155"
        label={"วงจร T สมมูล บัส " + (j + 1) + " เปิดปลาย บัส 4 ลัดวงจร"}
      >
        <path
          d="M48 128V26H271 M48 86H271V128H48"
          stroke={mint}
          fill="none"
          strokeWidth="2"
        />
        <circle cx="48" cy="55" r="14" fill="#113756" stroke={mint} />
        <text x="42" y="60">
          ∿
        </text>
        <text x="9" y="59">
          V⁰
        </text>
        {[
          [160, 26, a],
          [160, 86, b],
          [48, 107, z],
        ].map(([x, y, label], i) => (
          <g key={i} transform={"translate(" + x + " " + y + ")"}>
            <rect
              x={-40}
              y={-11}
              width={80}
              height={22}
              rx="5"
              fill="#16394e"
              stroke={i ? mint : blue}
            />
            <text y={5} textAnchor="middle">
              {rect(label as Complex, 4)}
            </text>
          </g>
        ))}
        <circle cx="271" cy="26" r="5" stroke={blue} fill="#081d32" />
        <text x="284" y="31">
          {j + 1}
        </text>
        <circle cx="271" cy="86" r="5" fill={amber} />
        <text x="284" y="90">
          4
        </text>
        <path d="M265 105H277L271 115Z" fill={amber} />
        <text x="282" y="112">
          If″
        </text>
        <path
          d="M160 128V137 M148 137H172 M152 142H168 M156 147H164"
          stroke={mint}
        />
      </Diagram>
      <div className="ad-inspect">
        แขนเปิด Zjj − Zj4 = {rect(a)} · แขนฟอลต์ Z44 − Zj4 = {rect(b)}
        <br />
        ส่วนร่วม Zj4 = {rect(z)} pu ·{" "}
        <b>
          V{j + 1} = {rect(s.volts[j])} pu
        </b>
      </div>
    </>
  );
}
function buses(n: 3 | 4 | 5, [v, a, b, source]: number[], [k]: number[]): Data {
  const s = busFault(
      n,
      n === 5 ? 4 : k + 1,
      v,
      n === 4 ? a : 0,
      n === 4 ? b : 0,
      n === 4 ? source : a,
    ),
    j = [2, 4, 0, 1][k],
    cols: [string, Complex][] = [
      ["If", s.fault],
      ...s.volts.map((z, i): [string, Complex] => ["V" + (i + 1), z]),
      ...s.col.map((z, i): [string, Complex] => ["Z" + (i + 1) + "k", z]),
      ...s.flows.map(({ a, b, i }): [string, Complex] => [
        "I" + a + "_" + b,
        i,
      ]),
    ],
    common: Metric[] = [
      ["|If″|", mag(s.fault), "pu"],
      ["Xth", s.zth.im, "pu"],
      ["|Vk|", mag(s.volts[s.k - 1]), "pu"],
    ];
  return {
    figure: (
      <>
        <Head
          name={"FAULT  /  BUS " + s.k}
          read={"If″ = " + rect(s.fault) + " pu"}
        />
        <div className="ad-network">
          <SingleLine s={s} />
          <div className="ad-key">
            <b style={{ color: mint }}>แรงดันบัส |V| · pu</b>
            {s.volts.map((z, i) => (
              <span
                key={i}
                style={{ color: s.k === i + 1 ? amber : undefined }}
              >
                {i + 1} · {d(mag(z), 5)} {s.k === i + 1 ? "← F" : ""}
              </span>
            ))}
            <span>G · แหล่งจ่ายหลัง X</span>
          </div>
        </div>
        {n === 5 && <Equivalent s={s} j={j} />}
        {n === 3 && (
          <>
            <Table
              title="แทนค่าไปข้างหน้าและย้อนกลับ"
              heads={["บัส", "eₖ", "w", "Zⱼₖ pu"]}
              rows={s.col.map((z, i) => [
                i + 1,
                +(i + 1 === s.k),
                rect(s.w[i]),
                rect(z),
              ])}
            />
            <details>
              <summary>ดูตัวประกอบ Y = LU</summary>
              <Mat title="L" a={s.lu.L} />
              <Mat title="U" a={s.lu.U} />
            </details>
          </>
        )}
        <Table
          title="แรงดันหลังฟอลต์ · pu"
          heads={["บัส j", "Zⱼₖ", "Vⱼ", "|Vⱼ|"]}
          rows={s.volts.map((z, i) => [
            i + 1,
            rect(s.col[i]),
            rect(z),
            d(mag(z)),
          ])}
        />
        <details>
          <summary>ดู Ybus และ Zbus · บัส {s.k}</summary>
          <Mat title="Ybus · pu" a={s.Y} />
          <Mat title="Zbus · pu" a={s.Z} focus={s.k - 1} />
        </details>
        <Table
          title="กระแสตามทิศอ้างอิง · pu"
          heads={["จาก → ไป", "X", "I″", "|I″|"]}
          rows={s.flows.map(({ a, b, z, i }) => [
            (a || "G") + " → " + b,
            d(z),
            rect(i),
            d(mag(i)),
          ])}
        />
        <div className="ad-inspect">
          ค่าสูงสุดของ |ΣI ออก| = {error(s.kcl)} pu
          <br />
          |Vk − Zf If″| = {error(s.boundary)} pu · ‖Yz − eₖ‖∞ = {error(s.error)}
        </div>
      </>
    ),
    values: [
      ...common,
      ...((n === 4
        ? [
            ["กระแสฟอลต์", baseKA(100, 115) * mag(s.fault), "kA"],
            ["|V₃|", mag(s.volts[2]), "pu"],
            ["|I₃₁|", mag(s.flows[1].i), "pu"],
          ]
        : n === 5
          ? [
              ["|Vj|", mag(s.volts[j]), "pu"],
              ["|I₃₄|", mag(s.flows[5].i), "pu"],
              ["|I₅₄|", mag(s.flows[4].i), "pu"],
            ]
          : [
              ["|I₁₃|", mag(s.flows[1].i), "pu"],
              ["|V₂|", mag(s.volts[1]), "pu"],
              ["|V₁|", mag(s.volts[0]), "pu"],
            ]) as Metric[]),
    ],
    caption:
      "เส้นสีส้มต่อกับบัสฟอลต์โดยตรง ถ้าลูกศรอ้างอิงชี้ออกจากบัสนี้ให้กลับเครื่องหมายก่อนรวมกระแสเข้า · กระแสเฟส RMS ช่วง Subtransient",
    extraColumns: {
      ...columns(cols),
      KCL_pu: s.kcl,
      boundary_pu: s.boundary,
      LU_residual: s.error,
    },
  };
}

function endFault([v, x]: number[], [a, b]: number[]): Data {
  const near = !a,
    remote = !!b,
    t = lineEnd(v, x, near, remote);
  return {
    figure: (
      <>
        <Head
          name="1 — P — 2"
          read={t.x === null ? "แยกจุด P แล้ว" : "|If″| = " + d(t.i) + " pu"}
        />
        <Diagram
          box="0 0 320 147"
          label={
            "CB1 " +
            (remote ? "เปิด" : "ปิด") +
            " CB2 " +
            (near ? "เปิด" : "ปิด") +
            " ฟอลต์ที่ P"
          }
        >
          <path
            d="M19 61H55 M88 61H232 M265 61H301 M19 37V85 M301 37V85"
            fill="none"
            stroke={blue}
            strokeWidth="3"
          />
          {[remote, near].map((open, i) => (
            <g
              key={i}
              transform={"translate(" + (i ? 232 : 55) + " 61)"}
              textAnchor="middle"
            >
              <text x="16" y="-38">
                CB{i + 1}
              </text>
              <path
                d={open ? "M0 0L29 -22" : "M0 0H33"}
                stroke={open ? pink : mint}
                strokeWidth={3}
              />
              {[0, 33].map((x) => (
                <circle key={x} cx={x} r={4} stroke={blue} fill="#081d32" />
              ))}
              <text x="16" y="25" fill={open ? pink : mint}>
                {open ? "เปิด" : "ปิด"}
              </text>
              <text x="16" y="50">
                {d(i ? t.near : t.remote, 3)} pu
              </text>
            </g>
          ))}
          <text x="14" y="26">
            1
          </text>
          <text x="296" y="26">
            2
          </text>
          <text x="145" y="46" textAnchor="middle">
            j{d(x, 4)}
          </text>
          <path
            d="M201 61V118 M190 118H212 M193 123H209 M196 128H206"
            stroke={amber}
            strokeWidth={2}
          />
          <circle cx={201} cy={61} r="5" fill={amber} />
          <text x="196" y="47" fill={amber}>
            P
          </text>
          <path d="M192 87H210L201 99Z" fill={amber} />
        </Diagram>
        <div className="ad-inspect">
          {!t.x
            ? "ไม่มีทางป้อนกระแสเข้าจุด P จากทั้งสองบัส"
            : near
              ? "บัส 1 ยังจ่ายผ่านสายเต็มเส้น แม้ CB2 เปิดแล้ว"
              : remote
                ? "บัส 2 ยังจ่ายจุด P โดยตรง"
                : "ทั้งสองด้านยังป้อนกระแสเข้าจุด P"}
          <br />
          <b>
            กระแสรวม = {d(t.remote)} + {d(t.near)} pu
          </b>
        </div>
        <Table
          title="เปรียบเทียบเฉพาะกรณีเปิด CB2 ด้านเดียว"
          heads={["วิธี", "X มองจาก P · pu"]}
          rows={[
            ["Kron", d(t.kron, 7)],
            ["สร้าง Y ใหม่", d(t.rebuild, 7)],
          ]}
        />
        <div className="ad-inspect">
          ก่อนตัดสาย · X₁₁ = {d(t.x11)} · X₁₂ = {d(t.x12)} · X₂₂ = {d(t.x22)} pu
        </div>
      </>
    ),
    values: [
      ["|If″|", t.i, "pu"],
      ["X ที่จุด P", t.x, "pu"],
      ["ผ่าน CB1", t.remote, "pu"],
      ["ผ่าน CB2", t.near, "pu"],
    ],
    caption:
      "กระแสเป็นขนาด RMS อ้างทิศเข้าจุด P ทุกแหล่งมีมุมเดียวกันและวงจรเป็นรีแอกแตนซ์ล้วน ขีดว่างหมายถึงแยกวงจรแล้ว",
    extraColumns: { kron_pu: t.kron, rebuilt_pu: t.rebuild },
  };
}
function curve([v, max, K, rated, mva]: number[]): Data {
  const t = rating(v, max, K, rated, mva),
    top = 1.15 * Math.max(t.cap, t.duty),
    lo = Math.min(v, t.limit) * 0.65;
  const points = seq(161).map((i): Point => {
    const x = lo + ((max - lo) * i) / 160;
    return [x, t.at(x)];
  });
  points.push([t.limit, t.cap], [v, t.ka]);
  points.sort((a, b) => a[0] - b[0]);
  return {
    figure: (
      <>
        <Head
          name="K FACTOR  /  1994"
          read={"Vmax / K = " + d(t.limit, 2) + " kV"}
        />
        <Chart
          series={[
            { name: "กราฟพิกัด", points },
            {
              name: "Isc ณ V ที่เลือก",
              points: [
                [v, 0],
                [v, t.duty],
              ],
              dash: "5 4",
            },
          ]}
          domain={[lo, max]}
          range={[0, top]}
          dots={[
            [v, t.ka],
            [v, t.duty],
          ]}
          xUnit="V (kV)"
          yUnit="I (kA)"
        />
        <div className="ad-inspect">
          ที่ {d(v)} kV · min({d(t.cap, 3)}, {d((rated * max) / v, 3)}) ={" "}
          <b>{d(t.ka, 3)} kA</b>
          <br />
          Isc จากระดับลัดวงจร = {d(t.duty, 3)} kA
        </div>
      </>
    ),
    values: [
      ["จุดเปลี่ยน", t.limit, "kV"],
      ["เพดาน KIr", t.cap, "kA"],
      ["ค่าตามกราฟ", t.ka, "kA"],
      ["|Isc|", t.duty, "kA"],
      ["|Zth|", t.ohms, "Ω"],
      ["กราฟลบ |Isc|", t.margin, "kA"],
    ],
    caption:
      "กรณีศึกษาตามตำราปี 1994 · ส่วนต่างเป็นเพียงผลลบทางคณิตศาสตร์ ไม่ยืนยันความเหมาะสมหรือความปลอดภัยของเบรกเกอร์",
  };
}
function duty(
  [mva, kv, g, x, motor, xm, ratio]: number[],
  [option]: number[],
): Data {
  const n = option + 1,
    t = feeder(mva, kv, g, x, motor, xm, n, ratio),
    i = t.initial,
    r = t.interrupt;
  return {
    figure: (
      <>
        <Head
          name={"G + " + n + " MOTOR" + (n === 1 ? "" : "S")}
          read={"Xm″ = " + d(t.X) + " pu"}
        />
        <Diagram
          label="เบรกเกอร์ A อยู่ระหว่างบัสรวมกับจุดฟอลต์ มอเตอร์ที่ขั้วฟอลต์ป้อนจากอีกด้าน"
          box="0 0 320 145"
        >
          <path
            d="M33 41H290 M103 25V124 M103 113H155"
            fill="none"
            stroke={blue}
            strokeWidth={2.5}
          />
          {[
            [31, 41, "G"],
            [287, 41, "M"],
            [158, 113, "M"],
          ].map(
            ([a, b, label], j) =>
              (j < 2 || n > 1) && (
                <g key={j}>
                  <circle cx={a} cy={b} r="16" fill="#12304b" stroke={mint} />
                  <text x={a} y={+b + 5} textAnchor="middle">
                    {label}
                  </text>
                </g>
              ),
          )}
          {n === 1 && (
            <path d="M105 113H155" stroke="#081d32" strokeWidth="5" />
          )}
          <rect
            x="142"
            y="30"
            width="22"
            height="22"
            fill="#16394e"
            stroke={mint}
          />
          <text x="149" y="46">
            A
          </text>
          <path
            d="M217 41V94 M206 94H228 M209 99H225 M212 104H222"
            stroke={amber}
            strokeWidth={2}
          />
          <path
            d="M182 35L194 41L182 47Z M250 35L238 41L250 47Z"
            fill={amber}
          />
          <text x="213" y="27">
            P
          </text>
          <text x="153" y="73" textAnchor="middle" fill={mint}>
            {d(i.through, 2)} pu
          </text>
          <text x="271" y="73" textAnchor="middle" fill={amber}>
            {d(i.motor, 2)} pu
          </text>
          {n > 1 && (
            <text x="181" y="118">
              × {n - 1}
            </text>
          )}
        </Diagram>
        <Table
          title="ขนาดกระแสสมมาตร · pu"
          heads={["ทางป้อน", "เริ่มต้น", "E/X"]}
          rows={(
            [
              ["G", "gen"],
              ["M ต่อเครื่อง", "motor"],
              ["ผ่าน A", "through"],
              ["รวมที่ P", "total"],
            ] as const
          ).map(([name, key]) => [name, d(i[key]), d(r[key])])}
        />
        <div className="ad-inspect">
          ช่วงตัด · |IA| = {d(r.gen)} + {n - 1} × {d(r.motor)} ={" "}
          <b>{d(r.through)} pu</b>
        </div>
      </>
    ),
    values: [
      ["ฐานกระแส", t.base, "kA"],
      ["Xm″ ฐานระบบ", t.X, "pu"],
      ["รวมเริ่มต้น", i.total * t.base, "kA"],
      ["ผ่าน A เริ่มต้น", i.through * t.base, "kA"],
      ["รวมช่วงตัด", r.total * t.base, "kA"],
      ["ผ่าน A ช่วงตัด", r.through * t.base, "kA"],
    ],
    caption:
      "รูปแสดงค่าเริ่มต้น มอเตอร์ด้านขวาป้อน P โดยตรง คอลัมน์ E/X ใช้ตัวคูณช่วงตัดตามที่เลือก เทียบสองแบบจำลองโดยไม่จำลองเวลาทางกลของหน้าสัมผัส",
  };
}
function solve(id: FaultLab, v: number[], o: number[]): Data {
  switch (id) {
    case "rlfault":
      return waveform(v, o);
    case "faultemf":
      return machines(v, o);
    case "zfault":
      return buses(4, v, o);
    case "zequiv":
      return buses(5, v, o);
    case "lineend":
      return endFault(v, o);
    case "scrating":
      return curve(v);
    case "scduty":
      return duty(v, o);
    case "faultcheck":
      return buses(3, v, o);
  }
}
export default function Faults({ id }: { id: FaultLab }) {
  return (
    <div className="z-lab sc-lab">
      <Experiment
        id={id}
        conf={faultConfigs[id]}
        solve={(v, o) => solve(id, v, o)}
      />
    </div>
  );
}
