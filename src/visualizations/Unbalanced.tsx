import { Experiment, type Data } from "../components/Experiment";
import { unbalancedConfigs } from "../content/chapter-12/labs";
import type { UnbalancedLab } from "../content/catalog";
import { c, mag, type Complex as C } from "../math/complex";
import { scale } from "../simulations/sequences";
import * as U from "../simulations/unbalanced";
import { Diagram, Chart, colors, type Point } from "./Chart";
import { Mat, Table, dec as d, rect, phase } from "./NetworkDiagrams";
import "./network.css";
import "./unbalanced.css";
const abc = ["a", "b", "c"],
  ll = ["ab", "bc", "ca"],
  subs = ["₀", "₁", "₂"];
const [green, amber, blue, pink] = colors;
const clean = (n: number) => (Math.abs(n) < 1e-11 ? 0 : n);
const columns = (groups: Record<string, C[]>) =>
  Object.fromEntries(
    Object.entries(groups).flatMap(([key, arr]) =>
      arr.flatMap((z, i) => [
        [key + "_" + i + "_re", z.re],
        [key + "_" + i + "_im", z.im],
      ]),
    ),
  );
function Title({ text, note }: { text: string; note: string }) {
  return (
    <div className="ad-heading">
      <b>{text}</b>
      <span>{note}</span>
    </div>
  );
}
function Block({
  x,
  y,
  text,
  color = green,
}: {
  x: number;
  y: number;
  text: string;
  color?: string;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <rect
        x={-22}
        y={-12}
        width="44"
        height="24"
        rx="5"
        stroke={color}
        fill="#102f46"
      />
      <text y={4.5} fill={color}>
        {text}
      </text>
    </g>
  );
}
function Circuit({ f }: { f: U.Fault }) {
  const { kind, I, V, Z, zf } = f;
  const slg = kind === "SLG",
    llg = kind === "LLG",
    three = kind === "3Φ";
  const path = slg
    ? "M20 80V28H306V103H20V80"
    : llg
      ? "M20 80V28H280V104H20V80 M163 28V104"
      : "M20 80V28H280V104H20V80";
  const label = slg
    ? "ต่ออนุกรมทั้งสามลำดับ"
    : llg
      ? "Z₂ ขนานกับ Z₀ + 3Zf"
      : three
        ? "ใช้เฉพาะลำดับบวก"
        : "ลำดับบวกและลบ · I₀ = 0";
  return (
    <>
      <Title
        text={
          kind + " / " + (slg ? "a–G" : llg ? "b–c–G" : three ? "a–b–c" : "b–c")
        }
        note={"Zf = " + rect(zf) + " pu"}
      />
      <div className="uf-pair">
        <div>
          <div className="uf-caption">การต่อที่จุดฟอลต์ · |I| pu</div>
          <Diagram
            box="0 0 326 125"
            label={
              slg
                ? "เฟส a ผ่าน Zf ลงดิน"
                : llg
                  ? "เฟส b และ c ร่วมผ่าน Zf ลงดิน"
                  : three
                    ? "สามเฟสผ่าน Zf เฟสละตัวไปจุดร่วม"
                    : "เฟส b ผ่าน Zf ไปเฟส c"
            }
          >
            <g textAnchor="middle">
              {abc.map((s, i) => {
                const y = 24 + i * 38,
                  connected = three || (slg ? i === 0 : i !== 0);
                return (
                  <g key={s}>
                    <text x={13} y={y + 5} fill={colors[i]}>
                      {s}
                    </text>
                    <text x={69} y={y + 5}>
                      {d(mag(f.currents[i]), 4)}
                    </text>
                    <path
                      d={"M117 " + y + "H" + (connected ? 214 : 151)}
                      stroke={colors[i]}
                      strokeWidth={2}
                    />
                    <circle
                      cx={connected ? 214 : 151}
                      cy={y}
                      r="4"
                      fill={connected ? colors[i] : "#081d32"}
                      stroke={colors[i]}
                    />
                    {three && <Block x={166} y={y} text="Zf" color={pink} />}
                  </g>
                );
              })}
              {!slg && (
                <path
                  d={three ? "M214 24V100" : "M214 62V100"}
                  stroke={blue}
                  strokeWidth="2"
                />
              )}
              {kind === "LL" && <Block x={214} y={81} text="Zf" color={pink} />}
              {(slg || llg) && (
                <>
                  <path
                    d={slg ? "M214 24H280V101" : "M214 81H280V101"}
                    stroke={blue}
                    strokeWidth={2}
                    fill="none"
                  />
                  {llg && <circle cx={214} cy={81} r={3} fill={pink} />}
                  <Block
                    x={llg ? 248 : 280}
                    y={llg ? 81 : 60}
                    text="Zf"
                    color={pink}
                  />
                  <path
                    d="M267 101H293M271 106H289M276 111H284"
                    stroke={green}
                    strokeWidth="2"
                  />
                </>
              )}
            </g>
          </Diagram>
        </div>
        <div>
          <div className="uf-caption">วงจรสมมูลลำดับ</div>
          <Diagram box="0 0 326 125" label={kind + " · " + label}>
            <g textAnchor="middle">
              <path d={path} stroke={blue} fill="none" strokeWidth="2" />
              <circle cx="20" cy="66" r="14" fill="#0b233a" stroke={green} />
              <text x="20" y="71">
                ∿
              </text>
              <text x="48" y="72" fill={green}>
                Vf
              </text>
              <Block x={78} y={28} text="Z₁" />
              <path d="M125 23L135 28L125 33Z" fill={green} />
              {slg ? (
                <>
                  <Block x={175} y={28} text="Z₂" color={amber} />
                  <Block x={255} y={28} text="Z₀" color={blue} />
                  <Block x={175} y={103} text="3Zf" color={pink} />
                </>
              ) : llg ? (
                <>
                  <Block x={163} y={66} text="Z₂" color={amber} />
                  <Block x={224} y={28} text="3Zf" color={pink} />
                  <Block x={280} y={66} text="Z₀" color={blue} />
                  {[28, 104].map((y) => (
                    <circle key={y} cx="163" cy={y} r="3.5" fill={green} />
                  ))}
                </>
              ) : (
                <>
                  <Block x={three ? 235 : 180} y={28} text="Zf" color={pink} />
                  {!three && <Block x={280} y={66} text="Z₂" color={amber} />}
                </>
              )}
            </g>
          </Diagram>
        </div>
      </div>
      <div className="ad-inspect">
        {label} · Ig = {phase(f.earth)} pu
        <br />
        กระแสอ้างอิงไหลออกจากระบบเข้าสู่ฟอลต์
      </div>
      <Table
        title="ที่จุดฟอลต์ · pu"
        heads={["ลำดับ", "Z", "I", "V"]}
        rows={[1, 2, 0].map((q) => [q, rect(Z[q]), phase(I[q]), phase(V[q])])}
      />
    </>
  );
}
function Bars({
  labels,
  values,
  unit,
}: {
  labels: string[];
  values: C[];
  unit: string;
}) {
  const max = Math.max(1e-10, ...values.map(mag));
  return (
    <div className="uf-bars">
      {values.map((v, i) => (
        <div key={labels[i]}>
          <span>{labels[i]}</span>
          <div className="uf-track">
            <div
              style={{
                background: colors[i],
                width: (100 * mag(v)) / max + "%",
              }}
            />
          </div>
          <span>
            {d(mag(v), 4)} {unit}
          </span>
        </div>
      ))}
    </div>
  );
}
function Grid({
  k,
  b,
  yy,
  q,
}: {
  k: number;
  b: number;
  yy: boolean;
  q: number;
}) {
  const blocked = !yy && !q;
  return (
    <Diagram
      box="0 0 328 112"
      label={
        "บัสฟอลต์ " +
        (k + 1) +
        " บัสสังเกต " +
        (b + 1) +
        (blocked ? " ทางศูนย์แยกทั้งสองเครื่อง" : " เชื่อมทั้งสี่บัส")
      }
    >
      <g textAnchor="middle">
        <path
          d={
            blocked ? "M25 89V46 M114 89V46H214 M303 46V89" : "M25 89V46H303V89"
          }
          stroke={green}
          strokeWidth="2"
          fill="none"
        />
        {[25, 303, ...(blocked ? [114] : [])].map((x, i) => (
          <g key={x}>
            <rect
              x={x - 15}
              y="57"
              width="30"
              height="21"
              rx="5"
              fill="#12304b"
              stroke={blue}
            />
            <text x={x} y="72">
              {["G1", "G2", "T1"][i]}
            </text>
            <path d={"M" + (x - 10) + " 90h20m-16 5h12m-9 5h6"} stroke={blue} />
          </g>
        ))}
        {blocked ? (
          <>
            <text x="69" y="51" fill={pink}>
              ×
            </text>
            <text x="259" y="51" fill={pink}>
              ×
            </text>
          </>
        ) : (
          <>
            <Block x={69} y={46} text="T1" />
            <Block x={259} y={46} text="T2" />
          </>
        )}
        <Block x={164} y={46} text="L" color={blue} />
        {[25, 114, 214, 303].map((x, i) => (
          <g key={x}>
            <text x={x} y={20} fill={k === i ? pink : "white"}>
              {i + 1}
              {k === i ? " · k" : ""}
            </text>
            <circle
              cx={x}
              cy={46}
              r="6"
              fill={k === i ? pink : "#081d32"}
              stroke={k === i ? pink : green}
              strokeWidth={2}
            />
            {b === i && (
              <circle
                cx={x}
                cy={46}
                r={10}
                stroke={amber}
                fill="none"
                strokeWidth={2}
              />
            )}
          </g>
        ))}
      </g>
    </Diagram>
  );
}
function bus([xn, x, x0]: number[], [k, b, mode, q]: number[]): Data {
  const { Z } = U.fourBuses(!!mode, xn, x, x0),
    z = Z[q];
  return {
    figure: (
      <>
        <Title text={"Zbus / " + q} note={"คอลัมน์ " + (k + 1) + " · pu"} />
        <Grid k={k} b={b} yy={!!mode} q={q} />
        <div className="ad-inspect">
          จุดชมพูคือบัสฟอลต์ k · วงสีส้มคือบัสสังเกต j<br />
          {!mode && !q
            ? "Δ ต่างฝั่งกั้นลำดับศูนย์ มีทางลงดินที่ T1 ทางเดียวในเขตสาย"
            : "ปิดแหล่งแรงดันแล้วฉีดกระแสทดสอบ 1 pu ที่ k"}
        </div>
        <Mat
          title={"Z" + subs[q] + " · แถว j / คอลัมน์ k"}
          symbol="Z"
          a={z}
          marked={[b, k]}
          focus={k}
        />
        <Table
          title="อิมพีแดนซ์ที่เลือก · pu"
          heads={["ลำดับ", "Zkk", "Zjk"]}
          rows={Z.map((z, i) => [i, rect(z[k][k]), rect(z[b][k])])}
        />
      </>
    ),
    values: [
      ["X₀ ขับเข้า", Z[0][k][k].im, "pu"],
      ["X₁ = X₂", Z[1][k][k].im, "pu"],
      ["X₀ ถ่ายโอน", Z[0][b][k].im, "pu"],
      ["X₁ ถ่ายโอน", Z[1][b][k].im, "pu"],
    ],
    caption: "ค่า Zjk เป็นศูนย์หมายถึงการฉีดที่ k ไม่มีผลต่อแรงดันที่ j ในลำดับนั้น",
    extraColumns: columns({
      Z0: Z[0].flat(),
      Z1: Z[1].flat(),
      Z2: Z[2].flat(),
    }),
  };
}
function study(
  kind: U.FaultKind,
  [e, r, x, n, l, l0]: number[],
  [k, b, yy]: number[],
): Data {
  const { f, buses, base } = U.study(kind, k, !!yy, e, c(r, x), n, l, l0),
    obs = buses[b],
    amp = base.amp;
  const ka = f.currents.map((i) => scale(i, amp));
  return {
    figure: (
      <>
        <Circuit f={f} />
        <Title
          text={"บัส " + (k + 1) + " / กระแส RMS"}
          note={"IB = " + d(amp, 5) + " kA"}
        />
        <Bars
          labels={["Ia", "Ib", "Ic", "Ig"]}
          values={[...ka, scale(f.earth, amp)]}
          unit="kA"
        />
        <Table
          title="เฟเซอร์ที่จุดฟอลต์"
          heads={["เฟส", "I · pu", "V · pu", "สาย", "V · kV"]}
          rows={abc.map((s, i) => [
            s,
            phase(f.currents[i]),
            phase(f.volts[i]),
            ll[i],
            phase(scale(f.lines[i], base.phase)),
          ])}
        />
        <div className="ad-inspect">
          ตรวจเงื่อนไขที่ขั้ว · ค่าคงเหลือ (pu)
          <br />
          {f.checks.map(([s, v]) => s + " = " + d(clean(mag(v)))).join(" · ")}
        </div>
        <Table
          title="ขนาดแรงดันเฟสระหว่างฟอลต์ · pu"
          heads={["บัส", "a", "b", "c"]}
          rows={buses.map((v, i) => [
            i + 1 + (i === k ? " · k" : ""),
            ...v.phase.map((z) => d(mag(z))),
          ])}
        />
        <Title
          text={"บัสสังเกต " + (b + 1)}
          note={
            obs.angle
              ? "มุมลำดับ 1 / 2 = " + obs.angle + "° / " + -obs.angle + "°"
              : "อ้างแกนเดิม"
          }
        />
        <Table
          title="แรงดันลำดับ · pu"
          heads={["ลำดับ", "ก่อนปรับมุม", "ที่ขั้ว"]}
          rows={obs.V.map((v, i) => [i, phase(v), phase(obs.local[i])])}
        />
        <Table
          title={"แรงดันจริง · ฐานเฟส " + d(obs.base.phase, 3) + " kV"}
          heads={["เฟส", "V ดิน · kV", "สาย", "V สาย · kV"]}
          rows={abc.map((s, i) => [
            s,
            phase(scale(obs.phase[i], obs.base.phase)),
            ll[i],
            phase(scale(obs.lines[i], obs.base.phase)),
          ])}
        />
        {obs.source && (
          <Table
            title="กระแสออกจากเครื่องที่บัสสังเกต"
            heads={["เฟส", "I · pu", "I · kA"]}
            rows={obs.source.map((z, i) => [
              abc[i],
              phase(z),
              phase(scale(z, obs.base.amp)),
            ])}
          />
        )}
      </>
    ),
    values: [
      ["|Ia|", clean(mag(ka[0])), "kA"],
      ["|Ib|", clean(mag(ka[1])), "kA"],
      ["|Ic|", clean(mag(ka[2])), "kA"],
      ["|Ig|", clean(mag(f.earth) * amp), "kA"],
      ["|Va| ที่ j", mag(obs.phase[0]), "pu"],
      ["|Vbc| ที่ k", clean(mag(f.lines[1]) * base.phase), "kV"],
    ],
    caption:
      "Ig คือผลบวกเชิงซ้อนของกระแสสามเฟส · Zf จริง = " +
      rect(scale(f.zf, base.ohm)) +
      " Ω · ค่าคงเหลือสูงสุด " +
      f.error.toExponential(2) +
      " pu",
    extraColumns: columns({
      I012: f.I,
      Iabc: f.currents,
      Ig: [f.earth],
      V012: f.V,
      Vabc: f.volts,
      Vbus: buses.flatMap((t) => t.phase),
      I_machine: obs.source ?? [],
    }),
  };
}
function motors([mw, pf, eta, xn, rf]: number[], [loaded]: number[]): Data {
  const t = U.motors(!!loaded, mw, pf, eta / 100, xn, rf);
  return {
    figure: (
      <>
        <Title
          text="SLG / 600 V"
          note={loaded ? "รวมกระแสโหลด" : "ไม่มีโหลดเดิม"}
        />
        <Diagram box="0 0 322 120" label="หม้อแปลงและมอเตอร์จ่ายกระแสเข้าหาจุด P">
          <g textAnchor="middle">
            <path
              d="M18 49H304 M161 49V99 M149 99H173 M153 104H169 M157 109H165"
              stroke={green}
              strokeWidth="2"
              fill="none"
            />
            <Block x={34} y={49} text="G" />
            <Block x={87} y={49} text="Yg Δ" color={blue} />
            <Block x={288} y={49} text="M" color={amber} />
            <circle cx={161} cy={49} r="5" fill={pink} />
            <path d="M128 44L138 49L128 54Z" fill={blue} />
            <path d="M197 44L187 49L197 54Z" fill={amber} />
            <text x="161" y="25" fill={pink}>
              P
            </text>
            <text x="71" y="83" fill={blue}>
              |Ita| {d(mag(t.low[0]), 3)} pu
            </text>
            <text x="252" y="83" fill={amber}>
              |Ima| {d(mag(t.local[0]), 3)} pu
            </text>
            <Block x={161} y={77} text="Rf" color={pink} />
          </g>
        </Diagram>
        <div className="ad-inspect">
          IL = {rect(t.load)} pu · บวกที่ T และลบที่ M เฉพาะลำดับบวก
        </div>
        <Table
          title="ส่วนจ่ายกระแสเข้าหา P · pu"
          heads={["ลำดับ", "จาก T", "จาก M", "รวม"]}
          rows={t.tx.map((z, q) => [
            q,
            rect(z),
            rect(t.motor[q]),
            rect(t.f.I[q]),
          ])}
        />
        <Table
          title="ด้าน 600 V · kA"
          heads={["เฟส", "T → P", "M → P", "ฟอลต์"]}
          rows={abc.map((s, i) => [
            s,
            ...[t.low, t.local, t.f.currents].map((v) =>
              rect(scale(v[i], t.base.amp)),
            ),
          ])}
        />
        <Table
          title="ด้านแรงสูง 4.16 kV · กระแสหลังหมุนมุม"
          heads={["เฟส", "I · pu", "I · kA"]}
          rows={t.high.map((v, i) => [
            abc[i].toUpperCase(),
            phase(v),
            phase(scale(v, t.upper.amp)),
          ])}
        />
      </>
    ),
    values: [
      ["|Ia| ฟอลต์", t.f.peak * t.base.amp, "kA"],
      ["|Ia| จาก T", mag(t.low[0]) * t.base.amp, "kA"],
      ["|Ia| จาก M", mag(t.local[0]) * t.base.amp, "kA"],
      ["|IA| แรงสูง", mag(t.high[0]) * t.upper.amp, "kA"],
    ],
    caption:
      "ผลต่างสูงสุดเมื่อรวมกระแส T กับ M เทียบที่ P = " +
      t.error.toExponential(2) +
      " pu",
    extraColumns: columns({
      T_low: t.low,
      M: t.local,
      T_high: t.high,
      Iabc: t.f.currents,
    }),
  };
}
function tap([p, l, l0, r]: number[], [custom, floating]: number[]): Data {
  const d1 = custom ? p / 100 : 2 / 3,
    d0 = custom ? p / 100 : 5 / 8;
  const t = U.tapFault(
    d1,
    custom ? l : 0.3,
    custom ? l0 : 0.8,
    r,
    !floating,
    d0,
  );
  const x = 59 + d1 * 176;
  return {
    figure: (
      <>
        <Title text="SLG / 345 kV" note="S เปิด · ด้านโหลด" />
        <Diagram
          box="0 0 322 130"
          label="จุด P ระหว่างหม้อแปลงทั้งสอง สวิตช์ฝั่งโหลดเปิด"
        >
          <g textAnchor="middle">
            <path
              d={
                "M10 43H286L303 31 M307 43H318 M" +
                x +
                " 43V86 M" +
                (x - 10) +
                " 86h20m-16 4h12m-8 4h4"
              }
              stroke={blue}
              strokeWidth="2"
              fill="none"
            />
            <Block x={31} y={43} text="T1" />
            <Block x={264} y={43} text="T2" color={floating ? amber : green} />
            <circle cx={x} cy={43} r={5} fill={pink} />
            {r > 0 && <Block x={x} y={66} text="Rf" color={pink} />}
            <text x={x} y="18" fill={pink}>
              P
            </text>
            <text x="74" y="117" fill={green}>
              X₀A {d(t.left, 4)}
            </text>
            <text x="244" y="117" fill={amber}>
              X₀B {t.right === null ? "เปิด" : d(t.right, 4)}
            </text>
          </g>
        </Diagram>
        <div className="ad-inspect">
          {floating
            ? "T2 นิวทรัลลอย ทางกลับเหลือที่ T1"
            : "สวิตช์ S เปิด แต่ขด Yg ของ T2 ยังเป็นทางกลับลำดับศูนย์"}
          <br />
          อ้างกระแสทั้งสองด้านไหลเข้าหา P · ค่าบนภาพเป็น pu
        </div>
        <Table
          title="กระแสในสาย 345 kV · pu"
          heads={["เฟส", "T1 → P", "T2 → P", "ฟอลต์"]}
          rows={abc.map((s, i) => [
            s,
            ...[t.fromLeft, t.fromRight, t.f.currents].map((v) => rect(v[i])),
          ])}
        />
        <Table
          title="ฝั่งเครื่องและกระแสแขน Δ ของ T1"
          heads={["เฟส", "สาย · pu", "แขน", "IΔ / IB สาย"]}
          rows={abc.map((s, i) => [
            s,
            phase(t.generator[i]),
            ll[i],
            phase(t.delta[i]),
          ])}
        />
      </>
    ),
    values: [
      ["X₀ รวม", t.f.Z[0].im, "pu"],
      ["|I₀| จาก T1", mag(t.left0), "pu"],
      ["|I₀| จาก T2", mag(t.right0), "pu"],
      ["|Ia| ฟอลต์", t.f.peak * t.base.amp, "kA"],
    ],
    caption:
      "ผลต่างกระแสที่ P = " +
      t.error.toExponential(2) +
      " pu · ทิศของกระแสแขน Δ อ้างตามรูป 12.24",
    extraColumns: columns({
      I_T1: t.fromLeft,
      I_T2: t.fromRight,
      I_G: t.generator,
      I_delta: t.delta,
      Iabc: t.f.currents,
    }),
  };
}
function gap([mva, pf, line, line0]: number[], [two, yy]: number[]): Data {
  const t = U.broken(!!two, !!yy, mva, pf, line, line0);
  return {
    figure: (
      <>
        <Title
          text="2 → 3 / สายขาด"
          note={two ? "อนุกรม 1 · 2 · 0" : "ขนาน 1 · 2 · 0"}
        />
        <Diagram
          box="0 0 330 167"
          label={two ? "สาย b และ c เปิด" : "สาย a เปิด"}
        >
          <g textAnchor="middle">
            <text x="85" y="17">
              p
            </text>
            <text x="160" y="17">
              p′
            </text>
            <text x="262" y="17">
              |I| · pu
            </text>
            {abc.map((s, i) => {
              const cut = two ? i !== 0 : i === 0;
              return (
                <g key={s} transform={"translate(0 " + (46 + i * 48) + ")"}>
                  <text x="15" y="4" fill={colors[i]}>
                    {s}
                  </text>
                  <path
                    d={cut ? "M32 0H85L137 -17M160 0H200" : "M32 0H200"}
                    stroke={colors[i]}
                    strokeWidth={2}
                    fill="none"
                  />
                  {[85, 160].map((x) => (
                    <circle
                      key={x}
                      cx={x}
                      r="4"
                      stroke={colors[i]}
                      fill="#102c43"
                    />
                  ))}
                  {cut && (
                    <text x="123" y="12" fill={pink}>
                      เปิด
                    </text>
                  )}
                  <text x="262" y="4">
                    {d(mag(t.currents[i]))}
                  </text>
                </g>
              );
            })}
          </g>
        </Diagram>
        <div className="ad-inspect">
          I₂₃ เดิม = {rect(t.iPre)} pu · Ep = {rect(t.E)} pu
          <br />
          {t.zp[0]
            ? "มีทางกลับลำดับศูนย์ผ่านนิวทรัลทั้งสองฝั่ง"
            : two
              ? "ลำดับศูนย์เปิด สาย a ที่เหลือจึงไม่มีกระแส"
              : "ลำดับศูนย์เปิด แรงดันช่องเปิดยังมี U₀ ได้"}
        </div>
        <Table
          title="วงจรที่รอยขาด · pu"
          heads={["ลำดับ", "Zp", "I", "U"]}
          rows={t.I.map((i, q) => [
            q,
            t.zp[q] ? rect(t.zp[q]!) : "เปิด",
            rect(i),
            rect(t.drop[q]),
          ])}
        />
        <Table
          title="ค่ารายเฟส · pu"
          heads={["เฟส", "I", "U ช่องเปิด", "V บัส 3"]}
          rows={abc.map((s, i) => [
            s,
            phase(t.currents[i]),
            phase(t.gaps[i]),
            phase(t.phase[i]),
          ])}
        />
      </>
    ),
    values: [
      ["|Ia|", clean(mag(t.currents[0])), "pu"],
      ["|Ib|", clean(mag(t.currents[1])), "pu"],
      ["|Ic|", clean(mag(t.currents[2])), "pu"],
      ["|Va| บัส 3", mag(t.phase[0]), "pu"],
      ["แรงดันช่องเปิดสูงสุด", Math.max(...t.gaps.map(mag)) * t.base.phase, "kV"],
    ],
    caption:
      "ตรวจ I ของเฟสเปิด U ของเฟสปิด และ KVL ตลอดช่วงสาย · ค่าคงเหลือสูงสุด " +
      t.error.toExponential(2) +
      " pu",
    extraColumns: columns({
      Iabc: t.currents,
      Uabc: t.gaps,
      V3abc: t.phase,
      U012: t.drop,
      V2_012: t.v2,
      V3_012: t.v3,
    }),
  };
}
function compare([e, a, b, n, r, x]: number[], [index]: number[]): Data {
  const { cases, rows } = U.compare(e, a, b, n, r, x);
  const max = Math.max(...rows.map((row) => Math.max(...row.slice(1)))) * 1.09;
  return {
    figure: (
      <>
        <Title text="RMS / กระแสเฟสสูงสุด" note={"Rf = " + d(r, 3) + " pu"} />
        <Chart
          series={cases.map((f, i) => ({
            name: f.kind,
            dash: ["", "5 3", "2 3", "8 3 2 3"][i],
            points: rows.map((row) => [row[0], row[i + 1]] as Point),
          }))}
          range={[0, max]}
          domain={[0, 1]}
          xUnit="Rf (pu)"
          yUnit="I (pu)"
          cursor={r}
          dots={cases.map((f) => [r, f.peak])}
        />
        <Table
          title="เปรียบเทียบ ณ Rf ที่เลือก · pu"
          heads={["ชนิด", "|I₁|", "สูงสุดในเฟส", "|Ig|"]}
          rows={cases.map((f) => [
            f.kind,
            d(mag(f.I[1])),
            d(f.peak),
            d(mag(f.earth)),
          ])}
        />
        <Circuit f={cases[index]} />
      </>
    ),
    values: cases.map((f) => [f.kind + " สูงสุด", f.peak, "pu"]),
    caption:
      "จุดบนกราฟคือคำตอบที่ค่าตั้ง · เส้นกราฟใช้ Rf ทีละ 0.01 pu · CSV เก็บค่ากวาดใน 5 คอลัมน์สุดท้าย",
    trace: {
      columns: ["sweep_Rf_pu", "SLG_pu", "LL_pu", "LLG_pu", "3ph_pu"],
      rows: () => rows,
    },
  };
}
function solve(id: UnbalancedLab, v: number[], o: number[]) {
  switch (id) {
    case "ufbus":
      return bus(v, o);
    case "ufslg":
      return study("SLG", v, o);
    case "ufll":
      return study("LL", v, o);
    case "ufllg":
      return study("LLG", v, o);
    case "ufmotor":
      return motors(v, o);
    case "ufline":
      return tap(v, o);
    case "ufopen":
      return gap(v, o);
    case "ufcompare":
      return compare(v, o);
  }
}
export default function Unbalanced({ id }: { id: UnbalancedLab }) {
  return (
    <div className="uf-lab">
      <Experiment
        id={id}
        conf={unbalancedConfigs[id]}
        solve={(v, o) => solve(id, v, o)}
      />
    </div>
  );
}
