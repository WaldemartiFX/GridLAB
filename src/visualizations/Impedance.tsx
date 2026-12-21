import { useState, type ReactNode } from "react";
import { Experiment, type Data } from "../components/Experiment";
import { type Study, zConfigs, removable } from "../content/chapter-08/labs";
import { type Complex as C, c, mag, arg, sub } from "../math/complex";
import { type Matrix, seq, column, difference } from "../math/matrix";
import { type Grid, fourBus } from "../simulations/admittance";
import {
  thevenin,
  modify,
  buildZ,
  selectedColumns,
  shiftReference,
  coupledZ,
  crossCheck,
} from "../simulations/impedance";
import { Diagram, colors, type Point } from "./Chart";
import {
  Graph,
  GridPlot,
  Table,
  Mat,
  Stepper,
  dec,
  rect,
  phase,
  names,
} from "./NetworkDiagrams";
import "./network.css";
import "./impedance.css";
const [mint, amber, blue, pink] = colors;
const sci = (x: number) => (x === 0 ? "0" : x.toExponential(2));
function exportZ(groups: Record<string, Matrix>) {
  const result: Record<string, number> = {};
  for (const [key, m] of Object.entries(groups))
    m.forEach((r, i) =>
      r.forEach((v, j) => {
        const s = key + "_" + (i + 1) + "_" + (j + 1);
        result[s + "_re"] = v.re;
        result[s + "_im"] = v.im;
      }),
    );
  return result;
}
function Panels({
  items,
  initial = 0,
}: {
  items: [string, ReactNode][];
  initial?: number;
}) {
  const [k, go] = useState(initial);
  return (
    <>
      <div className="ad-tabs">
        {items.map(([s], i) => (
          <button
            className="chip"
            key={s}
            aria-pressed={k === i}
            onClick={() => go(i)}
          >
            {s}
          </button>
        ))}
      </div>
      {items[k][1]}
    </>
  );
}
function Labels({ title, right }: { title: string; right: string }) {
  return (
    <div className="ad-heading">
      <b>{title}</b>
      <span>{right}</span>
    </div>
  );
}
const fig88: Point[] = [
  [168, 224],
  [24, 128],
  [168, 128],
  [316, 128],
  [168, 22],
  [30, 25],
];
const fig79: Point[] = [
  [170, 225],
  [170, 134],
  [170, 22],
  [27, 134],
  [313, 134],
];
function Topology({
  g,
  points = fig88,
  active = [],
  selected = "",
  done,
  children,
}: {
  g: Grid;
  points?: Point[];
  active?: number[];
  selected?: string;
  done?: string[];
  children: ReactNode;
}) {
  return (
    <div className="ad-network">
      <Graph
        points={points.slice(0, g.n + 1)}
        labels={seq(g.n + 1).map(String)}
        links={g.lines.map((e) => ({
          from: e.from,
          to: e.to,
          tag: e.id,
          active: e.id === selected,
          off: !e.on || (!!done && !done.includes(e.id)),
          dot:
            g.xm !== 0 && g.pair.includes(e.id)
              ? g.xm < 0 && e.id === g.pair[1]
                ? -1
                : 1
              : undefined,
        }))}
        active={active}
        description="บัสและสาขาในวงจรทดลอง"
      />
      <div className="ad-key">{children}</div>
    </div>
  );
}
function PortDiagram({
  k,
  j,
  zb,
  t,
}: {
  k: number;
  j: number;
  zb: C;
  t: ReturnType<typeof thevenin>;
}) {
  const points = [t.voc, t.out, t.ib],
    peak = Math.max(...points.map(mag), 1e-10);
  const xy = (v: C): Point => [
    104 + (v.re * 86) / peak,
    104 - (v.im * 86) / peak,
  ];
  function vector(v: C, color: string, dash = "") {
    const [x, y] = xy(v),
      angle = (Math.atan2(y - 104, x - 104) * 180) / Math.PI;
    return (
      <g stroke={color}>
        <line
          x1="104"
          y1="104"
          x2={x}
          y2={y}
          strokeWidth="2.5"
          strokeDasharray={dash}
        />
        {mag(v) / peak > 0.05 && (
          <path
            d="M-8 -3 L0 0 L-8 3"
            transform={"translate(" + x + " " + y + ") rotate(" + angle + ")"}
            fill="none"
            strokeWidth="2"
          />
        )}
      </g>
    );
  }
  return (
    <>
      <Labels title={"THÉVENIN · " + k + " → " + j} right="RMS / pu" />
      <div className="ad-network">
        <Diagram
          box="0 0 334 166"
          label={
            "วงจรเทวีนิน กระแสไหลจากบัส " + k + " ไป " + j + " ผ่าน " + rect(zb)
          }
        >
          <g fill="none" stroke={blue} strokeWidth="2">
            <path d="M42 62V36H100M173 36H275V63M275 111V138H42V104" />
            <circle cx="42" cy="83" r="21" />
            <rect x="100" y="24" width="73" height="24" rx="4" stroke={mint} />
            <rect x="262" y="63" width="26" height="48" rx="4" stroke={amber} />
          </g>
          <g textAnchor="middle">
            <text x="42" y="80">
              +
            </text>
            <text x="42" y="98">
              −
            </text>
            <text x="88" y="88">
              Eₜₕ
            </text>
            <text x="136" y="41" fill={mint}>
              Zₜₕ
            </text>
            <text x="308" y="92" fill={amber}>
              Zb
            </text>
            <text x="275" y="23">
              {k}
            </text>
            <text x="275" y="157">
              {j}
            </text>
            <text x="220" y="24" fill={amber}>
              Ib
            </text>
          </g>
          <circle cx="275" cy="36" r="4" fill={mint} />
          <circle cx="275" cy="138" r="4" fill={mint} />
          <path d="M211 30L225 36L211 42Z" fill={amber} />
        </Diagram>
        <div className="ad-key">
          <span>Eₜₕ = {phase(t.voc)}</span>
          <span style={{ color: mint }}>Zₜₕ = {rect(t.zth)}</span>
          <span style={{ color: amber }}>Zb = {rect(zb)}</span>
          <b>Ib = {phase(t.ib)}</b>
        </div>
      </div>
      <div className="ad-network">
        <Diagram
          box="0 0 220 208"
          label="เฟเซอร์แรงดันเปิดวงจร แรงดันคร่อมสาขาหลังต่อ และกระแสสาขา หน่วย pu"
        >
          <circle
            cx="104"
            cy="104"
            r="86"
            fill="none"
            stroke="#315068"
            strokeDasharray="3 4"
          />
          <path stroke="#476581" d="M6 104H202 M104 6V202" />
          <text x="197" y="98">
            Re
          </text>
          <text x="110" y="14">
            Im
          </text>
          {vector(t.out, mint)}
          {vector(t.voc, blue, "5 4")}
          {vector(t.ib, amber, "2 3")}
        </Diagram>
        <div className="ad-key">
          <span style={{ color: blue }}>┄ Eₜₕ · ก่อนต่อ</span>
          <span style={{ color: mint }}>━ Vk − Vj · หลังต่อ</span>
          <span style={{ color: amber }}>┈ Ib · กระแสสาขา</span>
          <small>รัศมีวงกลม {dec(peak)} pu · ใช้ฐาน V และ I ของแต่ละปริมาณ</small>
        </div>
      </div>
      <div className="ad-inspect">
        Vk − Vj = {phase(t.out)} pu · ตรวจเทียบสมการโหนดและกระแสสาขา
        คลาดเคลื่อนสูงสุด {sci(t.error)} pu
      </div>
      <Table
        title="การซ้อนทับ · เฟเซอร์แรงดัน pu"
        heads={["บัส", "ก่อนต่อ", "ΔV", "หลังต่อ"]}
        rows={t.v.map((v, i) => [
          i + 1,
          phase(t.s.v[i]),
          phase(t.delta[i]),
          phase(v),
        ])}
      />
    </>
  );
}
function sourceStudy([r, x]: number[], [a, j]: number[]): Data {
  const k = a + 1,
    zb = c(r, x),
    t = thevenin(fourBus(), k, j, zb);
  return {
    figure: <PortDiagram k={k} j={j} zb={zb} t={t} />,
    caption:
      "กระแสออกจาก k จึงลบ Ib ที่ k และบวกที่ j · ผลต่างกำลังรวม " +
      sci(t.balance) +
      " pu",
    values: [
      ["|Eₜₕ|", mag(t.voc), "pu"],
      ["|Zₜₕ|", mag(t.zth), "pu"],
      ["|Ib|", mag(t.ib), "pu"],
      ["∠Ib", arg(t.ib), "°"],
      ["|Vk − Vj|", mag(t.out), "pu"],
      ["Q สาขา", t.load.im, "pu"],
      ["P สาขา", t.load.re, "pu"],
      ["|V₄|", mag(t.v[3]), "pu"],
    ],
    extraColumns: exportZ({
      port: [[t.voc, t.zth, t.ib, t.out]],
      pre: column(t.s.v),
      delta: column(t.delta),
      post: column(t.v),
    }),
  };
}
function modification([r, x]: number[], [mode, k, j, line]: number[]): Data {
  const q = modify(mode + 1, k + 1, j + 1, c(r, x), removable[line][0]),
    labels = [...names(4), q.grow ? "5" : "q"];
  return {
    figure: (
      <>
        <Labels
          title={"CASE " + q.kind + (q.remove ? " · REMOVE" : " · ADD")}
          right={q.from + " ↔ " + q.to}
        />
        <GridPlot g={q.g} selected={q.selected} />
        <div className="ad-inspect">
          <b>
            {q.remove
              ? "หักผลสาขา " + q.selected + " ด้วย −Z" + q.selected
              : "ต่อสาขา h ด้วย Zb"}{" "}
            = {rect(q.used)} pu
          </b>
          <div>
            {q.grow
              ? "เก็บบัส 5 ไว้ในระบบ · Z₅₅"
              : "ตั้งแรงดันขั้วชั่วคราวเป็นศูนย์ · ตัวหาร d"}{" "}
            = {rect(q.d)} pu
          </div>
        </div>
        <Panels
          key={mode}
          initial={q.grow ? 1 : 2}
          items={[
            ["ก่อนแก้", <Mat title="Z เดิม · pu" a={q.old} />],
            [
              q.grow ? "เพิ่มบัส" : "ขยาย",
              <Mat
                title="Z ขยาย · pu"
                a={q.aug}
                rows={labels}
                cols={labels}
                focus={4}
              />,
            ],
            ["หลังแก้", <Mat title="Z ใหม่ · pu" a={q.next} />],
            [
              "ผลต่าง",
              <Mat
                title="ΔZ เฉพาะบัสเดิม · pu"
                a={difference(
                  q.next.slice(0, 4).map((r) => r.slice(0, 4)),
                  q.old,
                )}
              />,
            ],
          ]}
        />
        <Table
          title="แรงดันก่อนและหลัง · pu"
          heads={["บัส", "เดิม", "ใหม่"]}
          rows={q.v.map((v, i) => [
            i + 1,
            q.initial[i] ? phase(q.initial[i]) : "—",
            phase(v),
          ])}
        />
      </>
    ),
    caption:
      "เทียบผลกับ Ybus ที่ประกอบใหม่ · ‖ΔZ‖∞ = " +
      sci(q.err) +
      " pu · max |ΔV| = " +
      sci(q.dv) +
      " pu",
    values: [
      ["บัสหลังแก้", q.next.length],
      ["Im Z₁₁", q.next[0][0].im, "pu"],
      ["Im Z₄₄", q.next[3][3].im, "pu"],
      ["|V₄|", mag(q.v[3]), "pu"],
      ["∠V₄", arg(q.v[3]), "°"],
      ["|d|", mag(q.d), "pu"],
    ],
    extraColumns: exportZ({
      old: q.old,
      aug: q.aug,
      Z: q.next,
      V: column(q.v),
    }),
  };
}
type Build = ReturnType<typeof buildZ>;
function Construction({ b }: { b: Build }) {
  const [step, go] = useState(1),
    s = b.steps[step - 1],
    done = b.steps.slice(0, step).map((q) => q.edge.id);
  const e = s?.edge,
    ids = s?.ids.map(String);
  const mode = ["", "บัสใหม่ถึง 0", "บัสใหม่ถึงบัสเดิม", "บัสเดิมถึง 0", "เชื่อมสองบัสเดิม"];
  return (
    <>
      <Labels title="ZBUS · FIG 8.8" right={step + " / 6 BRANCH"} />
      <Topology
        g={b.g}
        selected={e?.id}
        done={done}
        active={e ? [e.from, e.to] : []}
      >
        {s ? (
          <>
            <b style={{ color: amber }}>
              สาขา {e.id} · {e.from} ↔ {e.to}
            </b>
            <span>Zb = j{dec(e.x)} pu</span>
            <span>
              กรณี {s.kind} · {mode[s.kind]}
            </span>
          </>
        ) : (
          <b>ยังไม่ต่อสาขา</b>
        )}
        <small>เส้นประรอต่อ · ตัวเลขในกรอบคือสาขา วงกลมคือบัส</small>
      </Topology>
      <Stepper
        step={step}
        max={6}
        go={go}
        description={
          s ? "ลำดับสาขาที่ต่อ " + done.join(" → ") : "เริ่มด้วยสาขาที่ต่อกับจุดอ้างอิง 0"
        }
      />
      {s && (
        <>
          <div className="ad-inspect">
            {s.grow
              ? "เพิ่มบัส " + ids.at(-1) + " · สมาชิกทแยงใหม่"
              : "ลดขั้วชั่วคราว q · พิวอต"}{" "}
            = <b>{rect(s.d)} pu</b>
            <div>ตรวจด้วย Y ของขั้นนี้ · ‖YZ − E‖∞ = {sci(s.residual)}</div>
          </div>
          <Mat
            title={"Zbus ขั้น " + step + " · pu"}
            a={s.next}
            rows={ids}
            cols={ids}
          />
          {!s.grow && (
            <details>
              <summary>ก่อนกำจัดขั้ว q</summary>
              <Mat
                title="เมทริกซ์ขยาย · pu"
                a={s.aug}
                rows={[...ids, "q"]}
                cols={[...ids, "q"]}
                focus={ids.length}
              />
            </details>
          )}
          <details>
            <summary>ตรวจ Ybus ของขั้นนี้</summary>
            <Mat title="Ybus · pu" a={s.Y} rows={ids} cols={ids} />
          </details>
        </>
      )}
      <details>
        <summary>คำตอบครบหกสาขา เรียงบัส 1–4</summary>
        <Mat title="Zbus เต็ม · pu" a={b.sorted} />
      </details>
    </>
  );
}
function builder(x: number[], [order]: number[]): Data {
  const b = buildZ(x, order ? [4, 5, 6, 3, 2, 1] : undefined),
    s = b.sorted;
  return {
    figure: <Construction key={order} b={b} />,
    caption:
      "ผลด้านล่างใช้ครบหกสาขา · ความต่างจากการกลับ Y สูงสุดทุกขั้น " + sci(b.err) + " pu",
    values: [
      ["Im Z₁₁", s[0][0].im, "pu"],
      ["Im Z₂₄", s[1][3].im, "pu"],
      ["Im Z₄₄", s[3][3].im, "pu"],
      ["ขั้นลดรูป", b.steps.filter((q) => !q.grow).length],
    ],
    extraColumns: {
      ...exportZ({ Z: s }),
      ...Object.assign(
        {},
        ...b.steps.map((a, i) => ({
          ["labels_" + (i + 1)]: a.ids.join(">"),
          ...exportZ({ ["step" + (i + 1)]: a.next }),
        })),
      ),
    },
  };
}
function ColumnWalk({
  t,
  m,
  n,
}: {
  t: ReturnType<typeof selectedColumns>;
  m: number;
  n: number;
}) {
  const [step, go] = useState(0);
  const rhs = step <= 5 ? step - 1 : 10 - step;
  return (
    <>
      <Labels
        title={"LU · " + (n ? "Δ COLUMNS" : "COLUMN")}
        right={n ? m + " → " + n : "m = " + m}
      />
      <Topology
        g={t.g}
        points={[
          [166, 212],
          [93, 110],
          [166, 110],
          [241, 110],
          [23, 110],
          [316, 110],
        ]}
        active={[m, n]}
      >
        <b style={{ color: mint }}>
          +1 ที่บัส {m} · −1 ที่บัส {n}
        </b>
        <small>
          {n ? "ผลต่างคอลัมน์ " + m + " และ " + n : "คอลัมน์ " + m + " ของ Zbus"} ·
          จุดอ้างอิง 0
        </small>
      </Topology>
      <Table
        title="รีแอกแตนซ์ · pu"
        heads={t.g.lines.map((e) => e.id + " · " + e.from + "–" + e.to)}
        rows={[t.g.lines.map((e) => dec(e.x))]}
      />
      <Stepper
        step={step}
        max={10}
        go={go}
        description={
          !step
            ? "กำหนดเวกเตอร์ทดสอบ b"
            : step <= 5
              ? "เดินหน้า Lx = b · x" + (rhs + 1) + " = " + rect(t.w[rhs], 7)
              : "แทนกลับ Uz = x · z" + (rhs + 1) + " = " + rect(t.v[rhs], 7)
        }
      />
      <Table
        title="ลำดับการแก้สมการ · pu"
        heads={["บัส", "b", "x", "z"]}
        rows={t.e.map((e, i) => [
          i + 1,
          rect(e),
          i < step ? rect(t.w[i], 6) : "…",
          i >= 10 - step ? rect(t.v[i], 6) : "…",
        ])}
      />
      <div className="ad-inspect">
        ผลสุดท้าย · z{m} − z{n} = {rect(t.v[m - 1])} − (
        {n ? rect(t.v[n - 1]) : "0"}) = <b>{rect(t.zth)} pu</b>
      </div>
      <Panels
        key={step <= 5 ? "L" : "U"}
        initial={step <= 5 ? 1 : 2}
        items={[
          ["Ybus", <Mat title="Ybus · pu" a={t.Y} />],
          ["L", <Mat title="L" a={t.L} focus={step <= 5 ? rhs : -1} />],
          ["U", <Mat title="U" a={t.U} focus={step > 5 ? rhs : -1} />],
        ]}
      />
    </>
  );
}
function columns([a, b, g]: number[], [i, j]: number[]): Data {
  const m = i + 1,
    t = selectedColumns(m, j, a, b, g);
  return {
    figure: <ColumnWalk t={t} m={m} n={j} />,
    values: [
      ["Im Zₜₕ", t.zth.im, "pu"],
      ["Im x₄", t.w[3].im, "pu"],
      ["Im x₅", t.w[4].im, "pu"],
      ["Im z₄", t.v[3].im, "pu"],
      ["Im z₅", t.v[4].im, "pu"],
    ],
    caption:
      "ตัวเลขสรุปใช้ผลหลังแทนกลับครบทุกแถว · max |Yz − b| = " +
      sci(t.residual) +
      " pu",
    extraColumns: exportZ({
      Y: t.Y,
      L: t.L,
      U: t.U,
      b: column(t.e),
      x: column(t.w),
      z: column(t.v),
    }),
  };
}
function reference([r, amp, angle]: number[], [h]: number[]): Data {
  const k = h + 1,
    g = fourBus();
  g.lines[3].r = r;
  g.sources[3] = { amp, angle };
  const t = shiftReference(g, k),
    ids = t.ids.map(String);
  const old = [c(0), ...t.oldV],
    v = old.map((e) => sub(e, old[k]));
  return {
    figure: (
      <>
        <Labels title="REFERENCE SHIFT" right={"0 → " + k} />
        <Topology g={g} points={fig79} active={[k]}>
          <b style={{ color: amber }}>อ้างอิงใหม่ · บัส {k}</b>
          <span>V′{k} = 0</span>
          <span>I₀ = {rect(t.I0)} pu</span>
          <small>จุดสีชมพูแสดงคู่ควบ b,c · สาขา d มี R = {dec(r)} pu</small>
        </Topology>
        <Table
          title="แรงดันที่วัดจากจุดอ้างอิงแต่ละชุด · pu"
          heads={["บัส", "เทียบ 0", "เทียบ " + k]}
          rows={old.map((x, i) => [i, phase(x), phase(v[i])])}
        />
        <Panels
          items={[
            ["C", <Mat title="I = C I′" a={t.C} cols={ids} />],
            ["Z เดิม", <Mat title="Z เดิม · pu" a={t.Z} />],
            ["CᵀZ", <Mat title="หักแถวอ้างอิง · pu" a={t.left} rows={ids} />],
            [
              "Z ใหม่",
              <Mat title="CᵀZC · pu" a={t.next} rows={ids} cols={ids} />,
            ],
          ]}
        />
        <div className="ad-inspect">
          <b>S เดิม = {rect(t.oldPower, 7)} pu</b>
          <div>S ใหม่ = {rect(t.newPower, 7)} pu</div>max |Δแรงดันตกคร่อม| ={" "}
          {sci(t.dropError)} pu
        </div>
      </>
    ),
    values: [
      ["|V′₀|", mag(v[0]), "pu"],
      ["|V′₁|", mag(v[1]), "pu"],
      ["|V′₁ − V′₄|", mag(sub(v[1], v[4])), "pu"],
      ["P รวม", t.newPower.re, "pu"],
      ["Q รวม", t.newPower.im, "pu"],
    ],
    caption:
      "ตรวจด้วยการย้ายจุดอ้างอิงแล้วประกอบ Y ใหม่ · ‖ΔZ‖∞ = " +
      sci(t.err) +
      " pu · |ΔS| = " +
      sci(t.dp) +
      " pu",
    extraColumns: {
      order: ids.join(">"),
      ...exportZ({
        C: t.C,
        Z: t.Z,
        Znew: t.next,
        V: column(old),
        Vnew: column(v),
        Inew: column(t.I),
      }),
    },
  };
}
function coupled([a, b, xm]: number[], [opt]: number[]): Data {
  const kind = opt + 5,
    t = coupledZ(kind, a, b, xm),
    remove = kind === 8,
    labels = ["1", "2", "3", "4", kind === 5 ? "5" : "q"];
  const g = remove
    ? {
        ...t.initial,
        lines: t.initial.lines.map((l) => ({ ...l, on: l.id !== "7" })),
      }
    : t.final;
  const items: [string, ReactNode][] = [
    ["ตั้งต้น", <Mat title="Z ก่อนเปลี่ยน · pu" a={t.Z} />],
    [
      "ขยาย",
      <Mat
        title="Z เพิ่มแถวและคอลัมน์ · pu"
        a={t.aug}
        rows={labels}
        cols={labels}
        focus={4}
      />,
    ],
  ];
  if (kind >= 7)
    items.push([
      "ผูกขั้ว",
      <Mat
        title="ตั้ง Vq − V₄ = 0 · pu"
        a={t.constrained}
        rows={labels}
        cols={labels}
        focus={4}
      />,
    ]);
  items.push(["ผลลัพธ์", <Mat title="Z หลังเปลี่ยน · pu" a={t.next} />]);
  return {
    figure: (
      <>
        <Labels title={"CASE " + kind} right={"Xm = " + dec(xm) + " pu"} />
        <Topology g={g} selected="7" active={[1, t.end]}>
          <b style={{ color: amber }}>
            {remove ? "ถอด" : "เพิ่ม"}สาขา 7 · 1–{t.end}
          </b>
          <div>
            Za = j{dec(a)} · Zb = j{dec(b)}
          </div>
          <small>
            {remove
              ? "เส้นประและจุดแสดงคู่ควบเดิมก่อนถอด"
              : "จุดแสดงขั้วของคู่ควบ 2 และ 7"}{" "}
            · {xm === 0 ? "ไม่ควบ" : xm > 0 ? "จุดอยู่ที่บัส 1 ทั้งคู่" : "สลับจุดสาขา 7"}
          </small>
        </Topology>
        <div className="ad-inspect">
          <b>{remove ? "ใช้แถวแรกของ Y คู่เดิม" : "ZM / Za = " + rect(t.u)}</b>
          <div>
            แถว q = แถว 1 − ({rect(t.u)})(แถว 1 − 2)
            {remove ? " − (" + rect(t.w) + ")(แถว 1 − 4)" : ""}
          </div>
          <div>
            Zqq = {rect(t.qq)} pu ·{" "}
            {kind === 5
              ? "เก็บ q เป็นบัส 5"
              : (kind === 6 ? "Vq = 0" : "Vq = V₄") + " · d = " + rect(t.d)}
          </div>
        </div>
        <Panels key={kind} initial={items.length - 1} items={items} />
        <Table
          title="ผลของการแก้ไขที่บัสเดิม · pu"
          heads={["บัส", "Zii เดิม", "Zii ใหม่"]}
          rows={t.Z.map((r, i) => [i + 1, rect(r[i]), rect(t.next[i][i])])}
        />
      </>
    ),
    values: [
      ["จำนวนบัส", t.next.length],
      ["Im Zqq", t.qq.im, "pu"],
      ["Im Z₁₁", t.next[0][0].im, "pu"],
      ["Im Z₁₄", t.next[0][3].im, "pu"],
      ["Im Z₄₄", t.next[3][3].im, "pu"],
    ],
    caption:
      "เทียบกับการกลับ Ybus ที่สร้างจากสาขาจริง · ‖ΔZ‖∞ = " +
      sci(t.err) +
      " pu · ‖YZ − E‖∞ = " +
      sci(t.residual),
    extraColumns: exportZ({
      original: t.Z,
      expanded: t.aug,
      constrained: t.constrained,
      Z: t.next,
    }),
  };
}
function check([a, b, d, kv, mva]: number[]): Data {
  const t = crossCheck([1.25, 0.25, a, 1.25, b, d], kv, mva);
  return {
    figure: (
      <>
        <Labels title="Z₁₁ · FIG 8.8" right="I₁ = 1 pu" />
        <Topology g={t.g} selected="1" active={[1, 0]}>
          <b style={{ color: mint }}>มองเข้าบัส 1 เทียบ 0</b>
          <div>ทางตรง · j1.25</div>
          <div>ทางอ้อม · j{dec(t.series)}</div>
          <small>วงกลมคือบัส · เลขในกรอบคือสาขา</small>
        </Topology>
        <Table
          title="ลดวงจรจากด้านใน · pu"
          heads={["ขั้น", "สาขา", "X รวม"]}
          rows={[
            [1, "6 + 5", dec(t.path, 6)],
            [2, "(6 + 5) ∥ 3", dec(t.parallel, 6)],
            [3, "2 + ขั้น 2 + 4", dec(t.series, 6)],
            [4, "1 ∥ ขั้น 3", dec(t.z, 6)],
          ]}
        />
        <Table
          title="ผลคำนวณอิสระ · pu"
          heads={["วิธี", "Z₁₁"]}
          rows={[
            ["อนุกรมและขนาน", rect(c(0, t.z), 8)],
            ["เพิ่มทีละสาขา", rect(t.sorted[0][0], 8)],
            ["ฉีดกระแสหนึ่งหน่วย", rect(t.unit[0], 8)],
          ]}
        />
        <div className="ad-inspect">
          Zฐาน = {kv}² / {mva} = {dec(t.base)} Ω
          <div>
            <b>Z₁₁ = j{dec(t.ohm)} Ω</b>
          </div>
        </div>
      </>
    ),
    values: [
      ["X ขนาน", t.parallel, "pu"],
      ["Im Z₁₁", t.z, "pu"],
      ["Z ฐาน", t.base, "Ω"],
      ["Im Z₁₁ จริง", t.ohm, "Ω"],
    ],
    caption:
      "ต่างจากการลดวงจรสูงสุด " +
      sci(t.err) +
      " pu · ตรึง X₁ = X₄ = 1.25 และ X₂ = 0.25 pu",
    extraColumns: exportZ({ Z: t.sorted, unit: column(t.unit) }),
  };
}
const solvers: Record<Study, (v: number[], o: number[]) => Data> = {
  thevenin: sourceStudy,
  zmod: modification,
  zbuild: builder,
  zcolumn: columns,
  zref: reference,
  zmutual: coupled,
  zcheck: check,
};
export default function Impedance({ id }: { id: Study }) {
  return (
    <div className="z-lab">
      <Experiment id={id} conf={zConfigs[id]} solve={solvers[id]} />
    </div>
  );
}
