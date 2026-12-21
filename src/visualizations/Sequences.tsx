import { useState } from "react";
import { Experiment, type Data, type Metric } from "../components/Experiment";
import { Playback, useTime } from "../components/LabShell";
import { sequenceConfigs } from "../content/chapter-11/labs";
import type { SequenceLab } from "../content/catalog";
import * as S from "../simulations/sequences";
import {
  c,
  arg,
  add,
  sub,
  mag,
  mul,
  div,
  polar,
  type Complex as C,
} from "../math/complex";
import { seq, distance } from "../math/matrix";
import { Chart, Diagram, colors, type Point, type Series } from "./Chart";
import { Table, Mat, rect, phase, dec as d } from "./NetworkDiagrams";
import "./network.css";
import "./impedance.css";
import "./sequences.css";
const [mint, amber, blue, pink] = colors;
const idx = ["0", "1", "2"],
  abc = ["a", "b", "c"],
  ll = ["ab", "bc", "ca"];
const norm = (x: number) => (Math.abs(x) < 1e-11 ? 0 : x);
const vector = (xs: number[]) =>
  seq(3).map((i) => polar(xs[2 * i], xs[2 * i + 1]));
const sizes = (z: C[], labels: string[], unit: string): Metric[] =>
  z.map((v, i) => ["|" + labels[i] + "|", norm(mag(v)), unit]);
function exportVectors(groups: Record<string, C[]>) {
  return Object.fromEntries(
    Object.entries(groups).flatMap(([name, vs]) =>
      vs.flatMap((z, i) => [
        [name + "_" + i + "_re", z.re],
        [name + "_" + i + "_im", z.im],
      ]),
    ),
  );
}
function Header({ title, note }: { title: string; note: string }) {
  return (
    <div className="ad-heading">
      <b>{title}</b>
      <span>{note}</span>
    </div>
  );
}
function Plot({
  z,
  labels,
  title,
  unit,
  chain = false,
}: {
  z: C[];
  labels: string[];
  title: string;
  unit: string;
  chain?: boolean;
}) {
  let tip = c(0);
  const arrows = z.map((value, i) => {
    const start = chain ? tip : c(0);
    tip = add(start, value);
    return { start, end: tip, value, i };
  });
  const max = Math.max(...arrows.map(({ end }) => mag(end))) || 1,
    k = 79 / max;
  return (
    <div className="sq-plot">
      <Header title={title} note={unit} />
      <Diagram
        box="0 0 212 208"
        label={
          title +
          " · " +
          z.map((x, i) => labels[i] + " " + phase(x)).join(" · ") +
          " " +
          unit
        }
      >
        <g transform="translate(106 104)">
          {[39.5, 79].map((r) => (
            <circle key={r} r={r} fill="none" stroke="#29465e" />
          ))}
          <path d="M-97 0H97 M0 -94V94" stroke="#42617e" />
          <text x="83" y="-6" fill="#a1bfdc">
            Re
          </text>
          <text x="6" y="-86" fill="#a1bfdc">
            Im
          </text>
          {chain && (
            <line
              x2={tip.re * k}
              y2={-tip.im * k}
              stroke="white"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />
          )}
          {arrows.map(({ start, end, value, i }) => {
            const theta = (-Math.atan2(value.im, value.re) * 180) / Math.PI,
              len = mag(value) * k;
            if (len < 0.5) return null;
            return (
              <g
                key={i}
                transform={
                  "translate(" +
                  start.re * k +
                  " " +
                  -start.im * k +
                  ") rotate(" +
                  theta +
                  ")"
                }
              >
                <path
                  d={"M0 0H" + len}
                  stroke={colors[i]}
                  strokeWidth="2"
                  strokeDasharray={["", "6 3", "2 3"][i]}
                />
                <path
                  transform={
                    "translate(" +
                    len +
                    " 0) scale(" +
                    Math.min(1, len / 10) +
                    ")"
                  }
                  d="M0 0L-9 -4L-7 0L-9 4Z"
                  fill={colors[i]}
                />
              </g>
            );
          })}
          <circle r="2.7" fill="white" />
        </g>
      </Diagram>
      {z.map((v, i) => (
        <div className="sq-key" key={i} style={{ color: colors[i] }}>
          <span>
            {["━", "┅", "···"][i]} {labels[i]}
          </span>
          <b>{phase(v)}</b>
        </div>
      ))}
    </div>
  );
}
function Pair({
  left,
  right,
  labels = abc,
  other = idx,
  title = "เฟส abc",
  next = "ลำดับ 012",
  unit,
  unit2,
}: {
  left: C[];
  right: C[];
  labels?: string[];
  other?: string[];
  title?: string;
  next?: string;
  unit: string;
  unit2?: string;
}) {
  return (
    <div className="sq-pair">
      <Plot z={left} title={title} labels={labels} unit={unit} />
      <Plot z={right} title={next} labels={other} unit={unit2 ?? unit} />
    </div>
  );
}
function Breakdown({ q, unit }: { q: C[]; unit: string }) {
  const sets = S.componentSets(q);
  return (
    <Table
      title={"องค์ประกอบรายเฟส · " + unit}
      heads={["ลำดับ", "a", "b", "c"]}
      rows={[
        ...sets.map((z, i) => [["0 ศูนย์", "1 บวก", "2 ลบ"][i], ...z.map(phase)]),
        ["รวม", ...S.synth(q).map(phase)],
      ]}
    />
  );
}
function Parts({ z, q, build }: { z: C[]; q: C[]; build: boolean }) {
  const [pick, set] = useState(0),
    sets = S.componentSets(q),
    unit = build ? "V" : "A",
    labels = build ? abc : idx;
  const terms = build
    ? sets.map((s) => s[pick])
    : z.map((v, i) => mul(S.inverseA[pick][i], v));
  return (
    <>
      <div className="ad-tabs">
        {labels.map((s, i) => (
          <button
            type="button"
            className="chip"
            key={s}
            onClick={() => set(i)}
            aria-pressed={pick === i}
          >
            {build ? "เฟส " + s : ["0 ศูนย์", "1 บวก", "2 ลบ"][i]}
          </button>
        ))}
      </div>
      <div className="sq-pair">
        <Plot
          title={build ? "บวกทีละลำดับ" : "หมุนและหารสาม"}
          z={terms}
          labels={build ? idx : abc}
          unit={unit}
          chain
        />
        <Plot
          title={build ? "ผลรวม abc" : "ผลแยก 012"}
          z={build ? z : q}
          labels={labels}
          unit={unit}
        />
      </div>
      <div className="ad-inspect">
        เส้นประขาวคือผลรวม ·{" "}
        <b>
          {(build ? "V" : "I") + labels[pick]} = {rect(S.sum(terms))} {unit}
        </b>
        <br />
        {build
          ? "นำปลายลูกศรก่อนหน้ามาเป็นจุดเริ่มของพจน์ถัดไป"
          : "แต่ละลูกศรคือพจน์หลังคูณสมาชิกแถว " + pick + " ของ A⁻¹"}
      </div>
      <Breakdown q={q} unit={unit} />
    </>
  );
}
function Wave({ series, end, z }: { series: Series[]; end: number; z: C[] }) {
  const clock = useTime(end, end / 6),
    limit = Math.max(1, ...z.map(mag)) * 1.55,
    now = S.waveAt(z, clock.time, end);
  return (
    <div ref={clock.ref}>
      <Chart
        series={series}
        domain={[0, end]}
        range={[-limit, limit]}
        xUnit="t (ms)"
        yUnit="v (V)"
        cursor={clock.time}
        dots={now.map((y) => [clock.time, y])}
      />
      <Playback clock={clock} step={end / 36} unit="ms" />
      <div className="ad-inspect">
        {now.map((y, i) => "v" + abc[i] + " = " + d(y, 2) + " V").join(" · ")}
      </div>
    </div>
  );
}
function components(v: number[], build: boolean): Data {
  const input = vector(v),
    q = build ? input : S.split(input),
    z = build ? S.synth(input) : input,
    error = build ? distance(q, S.split(z)) : distance(z, S.synth(q)),
    unit = build ? "V" : "A",
    end = build ? 1000 / v[6] : 1,
    rows = build
      ? seq(361).map((i) => [
          (end * i) / 360,
          ...S.waveAt(z, (end * i) / 360, end),
        ])
      : [],
    series = abc.map((p, i) => ({
      name: "v" + p,
      dash: ["", "6 4", "2 3"][i],
      points: rows.map((r) => [r[0], r[i + 1]] as Point),
    }));
  return {
    figure: (
      <>
        <Header
          title={build ? "012 → abc" : "abc → 012"}
          note={"RMS · " + unit}
        />
        <Parts z={z} q={q} build={build} />
        {build && <Wave key={end} series={series} end={end} z={z} />}
        <details>
          <summary>ดูเมทริกซ์แปลง</summary>
          <Mat title="A" rows={abc} cols={idx} a={S.A} />
          <Mat title="A⁻¹" rows={idx} cols={abc} a={S.inverseA} />
        </details>
      </>
    ),
    caption:
      (build
        ? "ภาพช้า 1× เท่ากับหนึ่งคาบใน 6 วินาที · "
        : "กระแสกลับนิวทรัล = " + rect(S.sum(z)) + " A · ") +
      "ความคลาดเคลื่อนเมื่อแปลงกลับ " +
      error.toExponential(2) +
      " " +
      unit +
      " · เฟเซอร์ศูนย์ไม่มีมุมกำหนด",
    values: [
      ...sizes(
        build ? z : q,
        build ? ["Va", "Vb", "Vc"] : ["I₀", "I₁", "I₂"],
        unit,
      ),
      [build ? "ผลรวม |ΣV|" : "|In|", norm(mag(S.sum(z))), unit],
      ["ลบ / บวก", S.ratio(q), "%"],
      ["ผลต่างสูงสุด", norm(error), unit],
    ],
    extraColumns: {
      ...exportVectors({ abc: z, seq: q }),
      roundtrip_error: error,
    },
    trace: build
      ? { columns: ["ms", "va_V", "vb_V", "vc_V"], rows: () => rows }
      : undefined,
  };
}
function delta([zero, pos, neg, theta]: number[], current: boolean): Data {
  const q = [c(zero), c(pos), polar(neg, theta)],
    input = S.synth(q),
    out = current ? S.lineCurrent(input) : S.lineVoltage(input),
    y = S.split(out),
    unit = current ? "A" : "V";
  return {
    figure: (
      <>
        <Pair
          left={input}
          right={out}
          labels={current ? ll : abc}
          other={current ? abc : ll}
          title={current ? "กระแสแขน Δ" : "แรงดันเฟส Y"}
          next={current ? "กระแสสาย" : "แรงดันสาย"}
          unit={unit}
        />
        <Table
          title={"เปรียบเทียบลำดับ · " + unit}
          heads={["ลำดับ", "ก่อน", "หลัง", "หลัง / ก่อน"]}
          rows={idx.map((label, i) => [
            label,
            phase(q[i]),
            phase(y[i]),
            mag(q[i]) ? phase(div(y[i], q[i])) : "—",
          ])}
        />
      </>
    ),
    values: [
      ...sizes(out, current ? ["Ia", "Ib", "Ic"] : ["Vab", "Vbc", "Vca"], unit),
      ...sizes(y, ["ลำดับ 0", "ลำดับ 1", "ลำดับ 2"], unit),
    ],
    caption:
      (current
        ? "Ia = Iab − Ica · I₁ ล้าหลัง 30° และ I₂ นำ 30°"
        : "Vab = Van − Vbn · V₁ นำ 30° และ V₂ ล้าหลัง 30°") +
      " · เปรียบเทียบด้วยหน่วยจริง วงกลมปรับสเกลแยกแต่ละภาพ",
    extraColumns: exportVectors({ input, out, seq: y }),
  };
}
function bank([ab, bc, ca, r, x]: number[]): Data {
  const t = S.floatingY(ab, bc, ca, r, x),
    base = 2300 / Math.sqrt(3),
    p = t.s.total,
    m = (z: C) => d(z.re / 1000, 4) + " / " + d(z.im / 1000, 4);
  return {
    figure: (
      <>
        <Pair
          title="แรงดันสาย"
          next="แรงดันขั้วโหลด"
          left={t.ll}
          right={t.phase}
          labels={ll}
          other={abc}
          unit="V"
        />
        <Table
          title="ผลรวม P / Q · kW / kvar"
          heads={["วิธี", "องค์ประกอบ", "P / Q"]}
          rows={[
            ...abc.map((s, i) => ["เฟส", s, m(t.s.byPhase[i])]),
            ...idx.map((s, i) => ["ลำดับ", s, m(t.s.bySeq[i])]),
            ["รวม Y", "abc", m(p)],
            ["รวม Δ", "เทียบ", m(t.delta)],
          ]}
        />
        <Table
          title="องค์ประกอบของเฟส a"
          heads={["ลำดับ", "V · pu", "I · A"]}
          rows={idx.map((s, i) => [
            s,
            phase(S.scale(t.V[i], 1 / base)),
            phase(t.I[i]),
          ])}
        />
      </>
    ),
    caption:
      "ตรวจด้วย Δ ที่มี Z ต่อแขนเป็น 3Zy · ผลต่าง Y กับ Δ " +
      mag(sub(p, t.delta)).toExponential(2) +
      " VA · ผลต่างเฟสกับลำดับ " +
      t.s.error.toExponential(2) +
      " VA",
    values: [
      ["P รวม", p.re / 1000, "kW"],
      ["Q รวม", norm(p.im / 1000), "kvar"],
      ["|S|", mag(p) / 500000, "pu"],
      ...sizes(
        t.V.map((z) => S.scale(z, 1 / base)),
        ["V₀", "V₁", "V₂"],
        "pu",
      ),
    ],
    extraColumns: exportVectors({
      V_phase: t.phase,
      I_line: t.current,
      S_seq: t.s.bySeq,
      S_delta: [t.delta],
    }),
  };
}
function Paths({
  xs,
  unit = "Ω",
  tags = ["0", "1", "2"],
}: {
  xs: (number | null)[];
  unit?: string;
  tags?: string[];
}) {
  return (
    <Diagram
      label={tags
        .map(
          (t, i) => t + " " + (xs[i] === null ? "เปิดวงจร" : d(xs[i]!) + unit),
        )
        .join(" · ")}
      box="0 0 322 145"
    >
      {xs.map((x, i) => (
        <g
          transform={"translate(0 " + (25 + 47 * i) + ")"}
          key={i}
          fill={colors[i]}
          textAnchor="middle"
        >
          <text x="22" y="5">
            {tags[i]}
          </text>
          <path
            d={
              "M52 0H105 " +
              (x === null ? "M105 0H141L177 -15M181 0H217" : "") +
              " M217 0H269"
            }
            stroke={colors[i]}
            strokeWidth="2"
            fill="none"
          />
          {[51, 270].map((cx) => (
            <circle key={cx} cx={cx} r="4" stroke={colors[i]} fill="#081d32" />
          ))}
          {x === null ? (
            <>
              <circle cx={181} r={3} />
              <text x="162" y="16">
                OPEN
              </text>
            </>
          ) : (
            <>
              <rect
                x="105"
                y="-15"
                width="112"
                height="30"
                rx="7"
                stroke={colors[i]}
                fill="#123049"
              />
              <text x="161" y="5">
                j{d(x, 4)}
              </text>
            </>
          )}
          <text x="302" y="5">
            {x === null ? "—" : unit}
          </text>
        </g>
      ))}
    </Diagram>
  );
}
function loads([x, n, m, ...v]: number[], mode: number): Data {
  const t = S.loadPaths(
    mode,
    x,
    n,
    m,
    v.map((y) => c(y)),
  );
  return {
    figure: (
      <>
        <Header
          title={["Yg", "Y", "Δ"][mode] + " / X₀ · X₁ · X₂"}
          note="มองจากสาย"
        />
        <Paths xs={[t.x0, t.x1, t.x1]} />
        <div className="ad-inspect">
          {mode === 2
            ? "ภายใน Δ มี X วงรอบต่อลำดับศูนย์ต่อแขน = " +
              d(t.loop!) +
              " Ω แต่ไม่มีแหล่งขับ"
            : "กระแสกลับผ่านนิวทรัล = " + rect(t.neutral) + " A"}
        </div>
        <Breakdown q={t.currents} unit="A" />
      </>
    ),
    values: [
      ["X₀ ภายนอก", t.x0, "Ω"],
      ["X₁ = X₂", t.x1, "Ω"],
      ["|In|", mag(t.neutral), "A"],
      ...sizes(t.currents, ["I₀", "I₁", "I₂"], "A"),
    ],
    caption:
      "ขีดว่างคือวงจรเปิด · กระแสบวกไหลเข้าสู่โหลด ขนาดและมุมของแต่ละเฟสได้จากการรวมสามลำดับ",
    extraColumns: exportVectors({ Iabc: t.phase, I012: t.currents }),
  };
}
function line([aa, ab, nn, an, re, im, offset]: number[]): Data {
  const drop = abc.map((_, i) => c(1000 * (re + (i ? 0 : offset)), 1000 * im)),
    t = S.fourWire(aa, ab, nn, an, drop);
  return {
    figure: (
      <>
        <Header title="4-WIRE / ΔV → I" note="X · Ω" />
        <Paths xs={[t.x0, t.x1, t.x1]} />
        <Table
          title="แรงดันตกและกระแส · เชิงซ้อน"
          heads={["ลำดับ", "ΔV · kV", "I · A"]}
          rows={idx.map((s, i) => [
            s,
            rect(S.scale(t.voltage[i], 0.001)),
            rect(t.currents[i]),
          ])}
        />
        <Breakdown q={t.currents} unit="A" />
        <Mat title="Zabc หลังรวมสายนิวทรัล · Ω" rows={abc} cols={abc} a={t.Z} />
        <div className="ad-inspect">
          In = {rect(t.neutral)} A · ส่วนต่างจากการแก้ใน abc โดยตรง{" "}
          {t.error.toExponential(2)} A
        </div>
      </>
    ),
    values: [
      ["X₀", t.x0, "Ω"],
      ["X₁ = X₂", t.x1, "Ω"],
      ["|In|", mag(t.neutral), "A"],
      ...sizes(t.phase, ["Ia", "Ib", "Ic"], "A"),
    ],
    caption: "ลูกศรอ้างอิงทุกเส้นชี้จากต้นทางไปปลายทาง จึงใช้ In = −(Ia + Ib + Ic)",
    extraColumns: exportVectors({
      Iabc: t.phase,
      I012: t.currents,
      In: [t.neutral],
    }),
  };
}
function gen([e, x1, x2, x0, n]: number[]): Data {
  const t = S.groundedMachine(e, x1, x2, x0, n),
    base = 13.8 / Math.sqrt(3),
    kv = t.line.map((v) => S.scale(v, base));
  return {
    figure: (
      <>
        <Pair
          left={t.V}
          right={t.phase}
          labels={idx}
          other={abc}
          title="แรงดันลำดับ"
          next="แรงดันเฟส"
          unit="pu"
        />
        <Table
          title="เฟเซอร์ที่ขั้วเครื่อง"
          heads={["เฟส", "I · pu", "สาย", "V · kV"]}
          rows={abc.map((s, i) => [s, rect(t.amps[i]), ll[i], phase(kv[i])])}
        />
        <div className="ad-inspect">
          I₀ = I₁ = I₂ = {rect(t.currents[0])} pu · Ia = 3I₀
          <br />
          E₁ = {d(e)} pu · E₀ = E₂ = 0
        </div>
      </>
    ),
    values: [
      ["X₀ รวม", t.x0, "pu"],
      ["|Ia|", mag(t.amps[0]), "pu"],
      ["กระแสลงดิน", (mag(t.amps[0]) * 20) / (3 * base), "kA"],
      ...sizes(kv, ["Vab", "Vbc", "Vca"], "kV"),
    ],
    caption: "แรงดันเฟสใช้ฐาน 13.8/√3 kV คำนวณแรงดันสายจากผลต่างเฟสก่อนแปลงเป็น kV",
    extraColumns: exportVectors({
      V012: t.V,
      Vabc: t.phase,
      VLL_kV: kv,
      Iabc: t.amps,
    }),
  };
}

function tx([x, p, q, v]: number[], mode: number): Data {
  const t = S.transformerZero(mode, x, p, q, v),
    label = ["Yg–Yg", "Yg–Y", "Δ–Δ", "Yg–Δ", "Y–Δ"][mode],
    path = t.through ? "P → Q" : t.local ? "P → ดิน" : "เปิดวงจร";
  return {
    figure: (
      <>
        <Header title={"ZERO / " + label} note={path} />
        <Diagram label={"ทางกระแสลำดับศูนย์ " + path} box="0 0 320 152">
          <g strokeWidth={2} fill="none" stroke={mint}>
            <path
              d={
                t.through
                  ? "M32 58H288"
                  : t.local
                    ? "M32 58H195V121M272 58H288"
                    : "M32 58H138L170 36M180 58H288"
              }
            />
            <path
              d="M20 121H300M159 121V131M148 131H170M152 136H166M155 141H163"
              stroke={blue}
            />
          </g>
          <g textAnchor="middle">
            <text x={32} y={33}>
              P
            </text>
            <text x={288} y={33}>
              Q
            </text>
            {[32, 288].map((x) => (
              <circle
                key={x}
                cx={x}
                cy={58}
                r={5}
                fill="#081d32"
                stroke={mint}
                strokeWidth={2}
              />
            ))}
            {t.x === null ? (
              <text x={160} y={86} fill={amber}>
                OPEN
              </text>
            ) : (
              <g transform={"translate(" + (t.local ? 113 : 160) + " 58)"}>
                <rect
                  x={-46}
                  y={-16}
                  width="92"
                  height="32"
                  rx="6"
                  fill="#12304b"
                  stroke={mint}
                />
                <text y="5">j{d(t.x, 4)}</text>
              </g>
            )}
            {t.local && (
              <text x="253" y="91" fill={amber}>
                Δ ↻
              </text>
            )}
            <text x="78" y="109">
              Ref · 0
            </text>
          </g>
        </Diagram>
        <div className="ad-inspect">
          {t.through
            ? "ทั้งสองด้านมีทางกลับผ่านนิวทรัล รวม 3XN และ 3Xn ในทางอนุกรม"
            : t.local
              ? "กระแสเข้าด้าน Yg ได้ มีการไหลวนชดเชยในขด Δ แต่ไม่ออกสาย Q"
              : mode === 2
                ? "ทั้งสองฝั่งเป็น Δ กระแสลำดับศูนย์ในสายเป็นศูนย์ทั้งคู่"
                : "นิวทรัล Y ลอยจึงไม่มีทางให้กระแสลำดับศูนย์ครบวงจร"}
        </div>
        <Table
          title="กระแสทดสอบที่ขั้ว · pu"
          heads={["ขั้ว", "I₀", "3I₀"]}
          rows={[
            ["P", rect(t.ip), rect(S.scale(t.ip, 3))],
            ["Q", rect(t.iq), rect(S.scale(t.iq, 3))],
          ]}
        />
      </>
    ),
    values: [
      ["X₀ จาก P", t.x, "pu"],
      ["|I₀P|", mag(t.ip), "pu"],
      ["|I₀Q|", mag(t.iq), "pu"],
      ["|3I₀P|", 3 * mag(t.ip), "pu"],
    ],
    caption:
      "Yg คือ Y ที่ต่อนิวทรัลลงดิน วงจรเปิดแสดงด้วยขีดว่าง ค่าต่าง ๆ อยู่บนฐาน pu ของแต่ละด้าน",
  };
}
function shift([v1, p1, v2, p2]: number[], back: boolean): Data {
  const z = [c(0), polar(v1, p1), polar(v2, p2)],
    angle = back ? -30 : 30,
    y = S.shift(z, angle),
    u = S.synth(z),
    w = S.synth(y),
    wrong = u.map((x) => mul(x, polar(1, angle))),
    lines = S.lineVoltage(w).map((x) => S.scale(x, 1 / Math.sqrt(3)));
  return {
    figure: (
      <>
        <Pair
          left={u}
          right={w}
          other={abc}
          title={back ? "ต้นทาง H" : "ต้นทาง L"}
          next={back ? "ปลายทาง L" : "ปลายทาง H"}
          unit="pu"
        />
        <Table
          title="แยกก่อนหมุน · pu"
          heads={["ลำดับ", "เข้า", "เลื่อน", "ออก"]}
          rows={[1, 2].map((i) => [
            i,
            phase(z[i]),
            (i === 1 ? angle : -angle) + "°",
            phase(y[i]),
          ])}
        />
        <Table
          title="เปรียบเทียบแรงดันเฟส · pu"
          heads={["เฟส", "วิธีแยกลำดับ", "หมุนรวม (ผิดเมื่อมี V₂)"]}
          rows={abc.map((s, i) => [s, phase(w[i]), phase(wrong[i])])}
        />
        <Table
          title="แรงดันสายปลายทาง · ฐานสาย"
          heads={["คู่สาย", "ขนาด · pu", "มุม · °"]}
          rows={ll.map((s, i) => [
            s,
            d(mag(lines[i])),
            mag(lines[i]) < 1e-12 ? "—" : d(arg(lines[i])!, 4),
          ])}
        />
      </>
    ),
    values: [
      ...sizes(w, ["Va", "Vb", "Vc"], "pu"),
      ...sizes(lines, ["Vab", "Vbc", "Vca"], "pu"),
      ["ผลต่างเมื่อหมุนรวม", norm(distance(w, wrong)), "pu"],
    ],
    caption: "แรงดันเฟสและสายแสดงบนฐานของตนเอง การหมุนรวมใช้เพื่อสาธิตข้อผิดพลาด",
    extraColumns: exportVectors({ out012: y, outabc: w, outLL: lines }),
  };
}
function coupling([ra, xa, rb, xb, rc, xc, i]: number[], k: number): Data {
  const t = S.unequal(
    [c(ra, xa), c(rb, xb), c(rc, xc)],
    idx.map((_, j) => c(j === k ? i : 0)),
  );
  return {
    figure: (
      <>
        <Header
          title={"I" + k + " → ΔV"}
          note={t.off < 1e-10 ? "แยกลำดับได้" : "มีการคู่ควบ"}
        />
        <Mat a={t.z} title="Z₀₁₂ · Ω" rows={idx} cols={idx} marked={[k, k]} />
        <div className="ad-inspect">
          ใช้คอลัมน์ {k} คูณ {d(i)} A · ผลต่างจากการคำนวณด้วย Zabc ={" "}
          {t.error.toExponential(2)} V
        </div>
        <Pair
          left={t.phase}
          right={t.drops}
          title="ΔV เฟส"
          next="ΔV ลำดับ"
          unit="V"
        />
      </>
    ),
    values: [
      ["นอกแนวทแยงสูงสุด", norm(t.off), "Ω"],
      ...sizes(t.drops, ["ΔV₀", "ΔV₁", "ΔV₂"], "V"),
    ],
    caption:
      "แถวคือแรงดันตก คอลัมน์คือกระแสที่ป้อน ค่าคู่ควบเกิดจากการแปลงพิกัดของอิมพีแดนซ์ไม่เท่ากัน",
    extraColumns: exportVectors({
      V012: t.drops,
      Vabc: t.phase,
      Z012: t.z.flat(),
    }),
  };
}
function grid([length, x0, xg, xm]: number[], [q, k, g, m]: number[]): Data {
  const t = S.networks(length, x0, xg, xm, !g, !m),
    labels = ["k", "l", "m", "n"],
    vals = q ? t.common : t.isolated,
    keys = [23, 112, 208, 297],
    col = colors[q];
  return {
    figure: (
      <>
        <Header
          title={["0 / ZERO", "1 / POSITIVE", "2 / NEGATIVE"][q]}
          note={"มองจากบัส " + labels[k]}
        />
        <Diagram
          label={
            "ทดสอบที่บัส " +
            labels[k] +
            (q ? " ทุกบัสต่อผ่านสาย" : " Δ กั้นด้าน k และ n ออกจากสาย")
          }
          box="0 0 320 182"
        >
          <path
            d="M14 151H306M160 151V161 M149 161H171M153 166H167M156 171H164"
            stroke={blue}
            fill="none"
          />
          <path
            d={q ? "M23 151V46H297V151" : "M75 151V46H245V151"}
            stroke={col}
            strokeWidth={2}
            fill="none"
          />
          {!q &&
            [0, 3].map((j) => (
              <g key={j}>
                <path
                  d={"M" + keys[j] + " 46V" + (vals[j] === null ? 108 : 151)}
                  stroke={col}
                  strokeWidth={2}
                />
                <text textAnchor="middle" x={keys[j]} y={130} fill={pink}>
                  {vals[j] === null ? "×" : ""}
                </text>
                <text x={j ? 270 : 50} y={51} fill={amber} textAnchor="middle">
                  Δ
                </text>
              </g>
            ))}
          {keys.map((u, j) => (
            <g key={j} textAnchor="middle">
              <text x={u} y={20} fill={j === k ? amber : "white"}>
                {labels[j]}
              </text>
              <circle
                cx={u}
                cy={46}
                r={j === k ? 8 : 5}
                fill="#081d32"
                stroke={j === k ? amber : col}
                strokeWidth={2}
              />
            </g>
          ))}
          {[
            [q ? 68 : 90, 46, "T1"],
            [160, 46, "L"],
            [q ? 252 : 230, 46, "T2"],
            [23, 85, "G"],
            [297, 85, "M"],
          ].map(([x, y, tag]) => (
            <g key={tag} transform={"translate(" + x + " " + y + ")"}>
              <rect
                x={-14}
                y={-11}
                width="28"
                height="22"
                rx="4"
                fill="#14334c"
                stroke={col}
              />
              <text textAnchor="middle" y="4">
                {tag}
              </text>
            </g>
          ))}
        </Diagram>
        <div className="ad-inspect">
          {q
            ? q === 1
              ? "วงจรบวกมีแหล่งแรงดันภายใน ปิดแหล่งเพื่อวัด X ขับเข้า"
              : "วงจรลบไม่มีแรงดันขับในเครื่อง เลือก X₂ เท่ากับ X₁ สำหรับตัวอย่างนี้"
            : "Δ กั้นทางสู่บัสเครื่อง ส่วน T1 และ T2 มีทางกลับลงดินที่ฝั่งสาย สัญลักษณ์ × คือทางเปิด"}
          <br />
          <b>
            X ที่ {labels[k]} ={" "}
            {vals[k] === null ? "เปิดวงจร" : d(vals[k]!) + " pu"}
          </b>
        </div>
        <Table
          title="รีแอกแตนซ์ของสาขา · pu"
          heads={["G", "T1", "สาย", "T2", q ? "M รวม" : "M1"]}
          rows={[
            [
              !q && t.isolated[0] === null ? "เปิด" : d(q ? t.left : t.gen),
              d(t.t1),
              d(q ? t.line : t.zero),
              d(t.t2),
              !q && t.isolated[3] === null ? "เปิด" : d(q ? t.right : t.motor),
            ],
          ]}
        />
        <Table
          title="X ขับเข้า · pu"
          heads={["บัส", "0", "1", "2"]}
          rows={labels.map((b, i) => [
            b,
            t.isolated[i] === null ? "เปิด" : d(t.isolated[i]!),
            d(t.common[i]),
            d(t.common[i]),
          ])}
        />
      </>
    ),
    values: [
      ["X ที่บัสทดสอบ", vals[k], "pu"],
      ["X สาย", q ? t.line : t.zero, "pu"],
      ["X ฝั่ง G", q ? t.left : vals[0], "pu"],
      ["X ฝั่ง M", q ? t.right : vals[3], "pu"],
    ],
    caption: q
      ? "M แทนมอเตอร์สองตัวขนานกัน การปรับนิวทรัลและ X₀ สายเปลี่ยนเฉพาะคอลัมน์ 0 ในตารางบัส"
      : "M1 เป็นมอเตอร์ที่สลับนิวทรัลได้ · M2 มี X₀ = " +
        d(t.small) +
        " pu แต่ปลายเปิดเสมอ",
    extraColumns: Object.fromEntries(
      labels.map((s, i) => ["X_" + s + "_pu", vals[i] ?? "open"]),
    ),
  };
}
function check([p, n, z, angle, assume, alpha]: number[]): Data {
  const q = [polar(z, angle), c(p), polar(n, 40)],
    phaseV = S.synth(q),
    llV = S.lineVoltage(phaseV),
    est = S.recover(llV, polar(assume, alpha)),
    recheck = S.lineVoltage(est);
  return {
    figure: (
      <>
        <Pair
          left={phaseV}
          right={est}
          other={abc}
          title="แรงดันเฟสจริง"
          next="สร้างจากค่าที่วัด"
          unit="V"
        />
        <Table
          title="แรงดันสาย · V"
          heads={["คู่", "วัดได้", "จากค่าประมาณ"]}
          rows={ll.map((s, i) => [s, phase(llV[i]), phase(recheck[i])])}
        />
        <div className="ad-inspect">
          V₀ จริงลบ V₀ สมมติ = <b>{rect(sub(q[0], polar(assume, alpha)))} V</b>
          <br />
          เพิ่มแรงดันเดียวกันทั้งสามเฟส ผลต่างระหว่างเฟสจึงไม่เปลี่ยน
        </div>
      </>
    ),
    values: [
      ["ผลต่างเฟสสูงสุด", norm(distance(phaseV, est)), "V"],
      ["ผลต่างสายสูงสุด", norm(distance(llV, recheck)), "V"],
      ["ลบ / บวก", S.ratio(q), "%"],
      ["|ΣV สาย|", norm(mag(S.sum(llV))), "V"],
    ],
    caption:
      "ตัวเลขที่เล็กกว่า 10⁻¹¹ V แสดงเป็นศูนย์ · วงกลมสองภาพใช้สเกลตามค่าสูงสุดในแต่ละชุด",
    extraColumns: exportVectors({
      measured: llV,
      actual: phaseV,
      estimated: est,
    }),
  };
}
function solve(id: SequenceLab, v: number[], o: number[]): Data {
  switch (id) {
    case "seqbuild":
      return components(v, true);
    case "seqsplit":
      return components(v, false);
    case "seqdelta":
      return delta(v, !!o[0]);
    case "seqpower":
      return bank(v);
    case "seqload":
      return loads(v, o[0]);
    case "seqline":
      return line(v);
    case "seqgen":
      return gen(v);
    case "seqtx":
      return tx(v, o[0]);
    case "seqseries":
      return coupling(v, o[0]);
    case "seqgrid":
      return grid(v, o);
    case "seqcheck":
      return check(v);
    case "seqshift":
      return shift(v, !!o[0]);
  }
}
export default function Sequences({ id }: { id: SequenceLab }) {
  return (
    <div className="z-lab sq-lab">
      <Experiment
        id={id}
        conf={sequenceConfigs[id]}
        solve={(v, o) => solve(id, v, o)}
      />
    </div>
  );
}
