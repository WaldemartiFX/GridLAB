import { useMemo } from "react";
import { Playback, useTime, fmt } from "../components/LabShell";
import { Experiment, type Data } from "../components/Experiment";
import { Chart, colors, Diagram, type Point } from "./Chart";
import { transformer } from "../simulations/circuits";
import { arg, mag, rad, type Complex } from "../math/complex";
import {
  autoRating,
  bank,
  connections,
  coupled,
  equivalent,
  flux,
  ocsc,
  tap,
  txBases,
  windings,
} from "../simulations/transformer";
import { configs } from "../content/chapter-02/labs";
import { type TransformerLab, units } from "../content/catalog";

const [mint, orange, blue] = colors;
const polarText = (z: Complex) => fmt(mag(z)) + " ∠ " + fmt(arg(z), 2) + "°";
const samples = (
  n: number,
  fn: (x: number) => number,
  lo = 0,
  hi = 1,
): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = lo + ((hi - lo) * i) / n;
    return [x, fn(x)];
  });
function span(points: Point[]): Point {
  const vs = points.map((p) => p[1]),
    lo = Math.min(...vs),
    hi = Math.max(...vs),
    pad = Math.max(0.001, (hi - lo) * 0.15);
  return [lo - pad, hi + pad];
}
function Bars({ values, unit }: { values: [string, number][]; unit: string }) {
  const max = Math.max(...values.map(([, x]) => Math.abs(x)), 1e-12);
  return (
    <Diagram
      label={values
        .map(([name, x]) => name + " " + fmt(x) + " " + unit)
        .join(" · ")}
      box={"0 0 336 " + (values.length * 49 + 12)}
    >
      {values.map(([name, x], i) => (
        <g key={name} transform={"translate(10 " + (i * 49 + 6) + ")"}>
          <text y="15">{name}</text>
          <text x="315" textAnchor="end" y="15">
            {fmt(x, 5)} {unit}
          </text>
          <rect y="24" rx="5" width="316" height="10" fill="#2a425e" />
          <rect
            y="24"
            rx="5"
            width={(316 * Math.abs(x)) / max}
            height="10"
            fill={colors[i]}
          />
        </g>
      ))}
    </Diagram>
  );
}
function FluxTrace({ model }: { model: ReturnType<typeof flux> }) {
  const clock = useTime(model.period, 5, true);
  const now = model.at(clock.time),
    level = now.wb / model.peakWb;
  const series = useMemo(
    () => [
      {
        name: "v / Vpeak",
        points: samples(
          240,
          (t) => model.at(t).volts / model.peakV,
          0,
          model.period,
        ),
      },
      {
        name: "Φ / Φpeak",
        dash: "7 4",
        points: samples(
          240,
          (t) => model.at(t).wb / model.peakWb,
          0,
          model.period,
        ),
      },
    ],
    [model],
  );
  return (
    <div ref={clock.ref}>
      <div className="wavegrid">
        <Chart
          domain={[0, model.period]}
          range={[-1, 1]}
          yUnit="สัดส่วนต่อค่ายอด"
          xUnit="t (ms)"
          series={series}
          cursor={clock.time}
          dots={[
            [clock.time, now.volts / model.peakV],
            [clock.time, level],
          ]}
        />
        <Diagram
          label={"แกนแม่เหล็ก ฟลักซ์ " + fmt(now.wb * 1000) + " mWb"}
          box="0 0 218 195"
        >
          <rect
            x={44}
            y={26}
            width={130}
            height={104}
            rx={14}
            fill="none"
            stroke="#355168"
            strokeWidth={26}
          />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={"M23 " + (48 + i * 10) + "l41 5"}
              stroke={mint}
              strokeWidth="5"
              strokeLinecap="round"
            />
          ))}
          <rect
            x={44}
            y={26}
            width={130}
            height={104}
            rx={14}
            fill="none"
            stroke={orange}
            opacity={Math.abs(level)}
            strokeWidth={1 + 6 * Math.abs(level)}
          />
          <path
            transform={
              "translate(112 26) scale(" + (level < 0 ? -1 : 1) + " 1)"
            }
            d="M-10 -10L9 0L-10 10"
            fill={orange}
            opacity={Math.min(1, Math.abs(level) * 5)}
          />
          <text x="110" y="76" textAnchor="middle" fill={orange}>
            Φ (mWb)
          </text>
          <text x="110" y="96" textAnchor="middle">
            {fmt(now.wb * 1000)}
          </text>
          <text x="109" y="164" textAnchor="middle">
            B = {fmt(now.tesla)} T
          </text>
          <text x="109" y="185" textAnchor="middle" fill={mint}>
            v = {fmt(now.volts)} V
          </text>
        </Diagram>
      </div>
      <Playback clock={clock} unit="ms" step={model.period / 24} />
      <small>
        ภาพแกนเชิงแนวคิด · ลูกศรบอกทิศอ้างอิงของ Φ · 1× แสดง 5 ms ต่อวินาทีจริง
      </small>
    </div>
  );
}
function Connections({
  v,
  name,
  y,
  high,
}: {
  v: Complex[];
  name: string;
  y: boolean;
  high: boolean;
}) {
  return (
    <Diagram
      label={
        name +
        " " +
        (y ? "ดาว" : "เดลตา") +
        " มุมเฟส " +
        v.map((x) => fmt(arg(x), 1)).join(" / ")
      }
      box="0 0 242 247"
    >
      <text x="121" y="18" textAnchor="middle">
        {name} · {y ? "Y" : "Δ"}
      </text>
      <g transform="translate(121 120)">
        <circle r="75" stroke="#32516d" strokeDasharray="3 4" fill="none" />
        <path d="M-100 0H100M0 -87V87" stroke="#355168" />
        {v.map((z, i) => {
          const angle = arg(z)!,
            x = 93 * Math.cos(angle * rad),
            yy = -93 * Math.sin(angle * rad);
          return (
            <g key={i}>
              <g transform={"rotate(" + -angle + ")"} fill={colors[i]}>
                <path
                  d="M0 0H69"
                  stroke={colors[i]}
                  strokeWidth="2.4"
                  strokeDasharray={["", "7 3", "3 3"][i]}
                />
                <path d="M75 0L63 -5V5Z" />
              </g>
              <text x={x} y={yy + 5} fill={colors[i]} textAnchor="middle">
                {(high ? "ABC" : "abc")[i]}
              </text>
            </g>
          );
        })}
      </g>
      <text x="121" y="239" textAnchor="middle">
        {high ? "A" : "a"} = {fmt(arg(v[0]), 1)}°
      </text>
    </Diagram>
  );
}
function Winding({ y, x }: { y: boolean; x: number }) {
  const points = [
    [0, -29],
    [-29, 19],
    [29, 19],
  ];
  return (
    <g transform={"translate(" + x + " 42)"} strokeWidth={2.5} fill="none">
      {points.map(([a, b], i) => (
        <g key={i}>
          <path
            d={
              "M" +
              a +
              " " +
              b +
              "L" +
              (y ? "0 3" : points[(i + 1) % 3].join(" "))
            }
            stroke={colors[i]}
          />
          <circle cx={a} cy={b} r="3" fill="white" />
        </g>
      ))}
      {y && <circle cy="3" r="3" fill="white" />}
    </g>
  );
}
function Cases({ high, low }: { high: string; low: string }) {
  return (
    <Diagram label={high + " ไป " + low} box="0 0 360 78">
      <Winding x={75} y={high === "Y"} />
      <Winding x={285} y={low === "Y"} />
      <path
        d="M122 39H159M201 39H238L232 34M238 39L232 44"
        stroke={mint}
        strokeWidth="2"
        fill="none"
      />
      {[171, 189].map((x) => (
        <circle
          key={x}
          cx={x}
          cy="39"
          r="13"
          stroke={mint}
          fill="none"
          strokeWidth="2"
        />
      ))}
    </Diagram>
  );
}

function staticResult(
  id: Exclude<TransformerLab, "flux">,
  values: number[],
  options: number[],
): Data {
  const [a, b, d, e, f, g, h, j, k, l] = values;
  switch (id) {
    case "transformer": {
      const z = transformer(a, b, d, e, f);
      return {
        figure: (
          <>
            <Diagram label="กระแสเข้าจุดขดปฐมภูมิและออกจุดขดทุติยภูมิ" box="0 0 360 167">
              <path
                d="M175 24V134M185 24V134"
                stroke="#6b849d"
                strokeWidth={3}
              />
              {[a, b].map((n, i) => {
                const x = i ? 207 : 153;
                return (
                  <g key={i}>
                    <path
                      d={
                        "M" +
                        (i ? 332 : 28) +
                        " 34H" +
                        x +
                        " " +
                        ("q" + (i ? -23 : 23) + " 11 0 22 ").repeat(4) +
                        "H" +
                        (i ? 332 : 28)
                      }
                      stroke={colors[i]}
                      strokeWidth="2.5"
                      fill="none"
                    />
                    <circle
                      cx={x + (i ? 13 : -13)}
                      cy={44}
                      r="4"
                      fill={orange}
                    />
                    <path
                      d={"M" + (i ? 280 : 94) + " 28l10 6 -10 6Z"}
                      fill={colors[i]}
                    />
                    <text
                      x={i ? 275 : 85}
                      y="21"
                      textAnchor="middle"
                      fill={colors[i]}
                    >
                      {i ? "I₂" : "I₁"}
                    </text>
                    <text x={i ? 275 : 85} y="84" textAnchor="middle">
                      {fmt(i ? z.v2 : d, 2)} V
                    </text>
                    <text
                      x={i ? 275 : 85}
                      y="149"
                      textAnchor="middle"
                      fill={colors[i]}
                    >
                      {i ? "N₂" : "N₁"} = {n}
                    </text>
                  </g>
                );
              })}
            </Diagram>
            <div className="pair tx-pair">
              <Bars
                values={[
                  ["V₁", d],
                  ["V₂", z.v2],
                ]}
                unit="V"
              />
              <Bars
                values={[
                  ["I₁", e],
                  ["I₂", z.i2],
                ]}
                unit="A"
              />
            </div>
          </>
        ),
        values: [
          ["a = N₁/N₂", 1 / z.ratio],
          ["N₂/N₁", z.ratio],
          ["V₂", z.v2, "V"],
          ["I₂", z.i2, "A"],
          ["|Z₂|", z.z2, "Ω"],
          ["|Z₂′|", z.zin, "Ω"],
          ["|S₁| = |S₂|", z.s, "VA"],
          ["P", z.p, "W"],
          ["Q", z.q, "var"],
        ],
        caption:
          "ภาพแสดงขั้วอ้างอิง จำนวนเส้นขดเป็นสัญลักษณ์ · " +
          (e
            ? "มุมอิมพีแดนซ์ทั้งสองฝั่ง = " + fmt(f) + "°"
            : "เปิดวงจร · ขนาดอิมพีแดนซ์เป็นอนันต์ แสดงเป็นขีด"),
      };
    }
    case "coupled": {
      const m = coupled(a, b, d, e, f, !!options[0]),
        points = samples(100, (k) => coupled(a, b, k, e, f).shortX);
      return {
        figure: (
          <>
            <div className="legend">
              M = {fmt(m.m)} H · I₁ → ● {options[0] ? "○" : "●"} ← I₂
            </div>
            <Chart
              domain={[0, 1]}
              range={[0, m.openX * 1.05]}
              series={[
                { name: "Xsc", points },
                {
                  name: "Xoc",
                  points: [
                    [0, m.openX],
                    [1, m.openX],
                  ],
                  dash: "5 4",
                },
              ]}
              xUnit="k"
              yUnit="X (Ω)"
              cursor={d}
              dots={[[d, m.shortX]]}
            />
          </>
        ),
        values: [
          ["M", m.m, "H"],
          ["X เปิด", m.openX, "Ω"],
          ["X ลัด", m.shortX, "Ω"],
          ["Im V₂ เปิด", m.openV2.im, "V"],
          ["Re I₂ ลัด", m.shortI2, "A"],
        ],
        caption:
          "● ขั้วจุด · ○ ขั้วไม่มีจุด · V₂ เมื่อเปิดเป็นจินตภาพล้วน ส่วน I₂ เมื่อลัดเป็นจำนวนจริง เครื่องหมายอ้างอิงกับ I₁",
      };
    }
    case "equivalent": {
      const parameters = {
        v: a,
        a: b,
        r1: d,
        x1: e,
        r2: f,
        x2: g,
        g: h,
        b: j,
        r: k,
        x: l,
      };
      const z = equivalent(parameters);
      const points = samples(
        120,
        (m) =>
          m === 0
            ? z.noLoad
            : mag(equivalent({ ...parameters, r: k / m, x: l / m }).v2),
        0,
        2,
      );
      const range = span([...points, [0, z.noLoad]]);
      return {
        figure: (
          <>
            <Diagram label="วงจร T อ้างอิงด้านปฐมภูมิ" box="0 0 364 152">
              <g fill="none" stroke="#82a8c8" strokeWidth="2">
                <path d="M12 43H65m50 0h106m56 0h63v21m0 39v22H12M169 43V66m0 34v25" />
                <rect
                  x="65"
                  y="28"
                  width="50"
                  height="30"
                  rx="5"
                  stroke={mint}
                />
                <rect
                  x="221"
                  y="28"
                  width="56"
                  height="30"
                  rx="5"
                  stroke={mint}
                />
                <rect
                  x="140"
                  y="66"
                  width="58"
                  height="34"
                  rx="5"
                  stroke={orange}
                  strokeDasharray={h + j ? "" : "4 4"}
                />
                <rect
                  x="323"
                  y="64"
                  width="34"
                  height="39"
                  rx="4"
                  stroke={blue}
                />
              </g>
              <g textAnchor="middle">
                <text x="90" y="48">
                  Z₁
                </text>
                <text x="249" y="48">
                  a²Z₂
                </text>
                <text x="169" y="88">
                  {h + j ? "Y₀" : "OPEN"}
                </text>
                <text x="340" y="88">
                  Z′L
                </text>
                <text x="169" y="17" fill={orange}>
                  E
                </text>
                <circle cx="169" cy="43" r="4" fill={orange} />
                <text x="30" y="87">
                  V₁
                </text>
                <text x="276" y="86" fill={blue}>
                  aV₂
                </text>
                <text x="182" y="147">
                  V₂ = {polarText(z.v2)} V
                </text>
              </g>
            </Diagram>
            <Chart
              series={[
                { name: "|V₂|", points },
                {
                  name: "ไร้โหลด",
                  dash: "6 4",
                  points: [
                    [0, z.noLoad],
                    [2, z.noLoad],
                  ],
                },
              ]}
              domain={[0, 2]}
              range={range}
              xUnit="Y โหลด (×)"
              yUnit="V RMS"
              cursor={1}
              dots={[[1, mag(z.v2)]]}
            />
          </>
        ),
        values: [
          ["|V₂|", mag(z.v2), "V"],
          ["∠V₂", arg(z.v2)!, "°"],
          ["ไร้โหลด", z.noLoad, "V"],
          ["|I₁|", mag(z.i1), "A"],
          ["|I₂|", mag(z.i2), "A"],
          ["|I กระตุ้น|", mag(z.excitation), "A"],
          ["P เข้า", z.input.re, "W"],
          ["P โหลด", z.output.re, "W"],
          ["Q โหลด", z.output.im, "var"],
          ["สูญเสียขด", z.copper, "W"],
          ["สูญเสียแกน", z.core, "W"],
          ["η", z.efficiency, "%"],
          ["VR", z.regulation, "%"],
          ["|E|", mag(z.e), "V"],
          ["|I₂′|", mag(z.i2) / b, "A"],
        ],
        caption:
          "วงจรอ้างฝั่ง 1 · กราฟคูณแอดมิตแตนซ์โหลดด้วยค่าบนแกน x โดยคงมุมโหลดเดิม 0 คือปลายเปิด 1 คือค่าที่ตั้งไว้" +
          (z.regulation < 0 ? " · แรงดันเมื่อมีโหลดสูงกว่าไร้โหลด" : ""),
      };
    }
    case "ocsc": {
      const z = ocsc(a, b, d, e, f, g, h);
      return {
        figure: (
          <div className="pair tx-pair">
            <Bars
              values={[
                ["R eq", z.r],
                ["X eq", z.x],
              ]}
              unit="Ω"
            />
            <Bars
              values={[
                ["Gc", z.g * 1e6],
                ["Bm", z.b * 1e6],
              ]}
              unit="µS"
            />
          </div>
        ),
        values: [
          ["R eq", z.r, "Ω"],
          ["X eq", z.x, "Ω"],
          ["Gc", z.g * 1e6, "µS"],
          ["Bm", z.b * 1e6, "µS"],
          ["PF · OC", e / (b * d)],
          ["PF · SC", h / (f * g)],
        ],
        caption: "พารามิเตอร์ทั้งหมดอ้างอิงด้านแรงสูง · ใช้ Gc − jBm สำหรับกิ่งขนาน",
      };
    }
    case "txbase": {
      if (a < b) throw Error("ตรวจพิกัด H ต้องไม่ต่ำกว่า L");
      const z = txBases(a, b, d, e, f, g);
      return {
        figure: (
          <div className="pair tx-pair">
            <Bars
              values={[
                ["H", z.ohmHV],
                ["L", z.ohmLV],
              ]}
              unit="Ω"
            />
            <Bars
              values={[
                ["H · new", z.newPuHV],
                ["L · new", z.newPuLV],
              ]}
              unit="pu"
            />
          </div>
        ),
        values: [
          ["K", z.k],
          ["ฐานใหม่ L", z.newLow, "kV"],
          ["X ตามพิกัด", z.puLV, "pu"],
          ["X ด้าน H", z.ohmHV, "Ω"],
          ["X ด้าน L", z.ohmLV, "Ω"],
          ["X ใหม่ H", z.newPuHV, "pu"],
          ["X ใหม่ L", z.newPuLV, "pu"],
        ],
        caption:
          "ความยาวแท่งเปรียบเทียบภายในหน่วยเดียวกัน ค่าโอห์มเปลี่ยนฝั่งด้วย K² ส่วนค่า pu ใหม่เท่ากันทั้งสองด้าน",
      };
    }
    case "vector": {
      const name = connections[options[0]],
        z = bank(name, !!options[1], a, b, d, e);
      return {
        figure: (
          <>
            <Cases high={name[0]} low={name[2]} />
            <div className="pair tx-pair">
              <Connections v={z.hv} y={name[0] === "Y"} name="H" high />
              <Connections v={z.lv} y={name[2] === "Y"} name="L" high={false} />
            </div>
            <div className="legend">
              Iᴀ = {polarText(z.highI)} A · Iₐ = {polarText(z.lowI)} A
            </div>
          </>
        ),
        values: [
          ["อัตราส่วนสาย K", z.ratio],
          ["มุม H − L", z.shift, "°"],
          ["V สาย L", z.lowKV, "kV"],
          ["V ขด H", z.highCoil, "kV"],
          ["V ขด L", z.lowCoil, "kV"],
          ["มุม a เทียบ A", arg(z.lv[0])!, "°"],
          ["I สาย H", mag(z.highI), "A"],
          ["I สาย L", mag(z.lowI), "A"],
          ["I ขด H", z.highWindingA, "A"],
          ["I ขด L", z.lowWindingA, "A"],
          ["P รวม", z.output.re, "MW"],
          ["Q รวม", z.output.im, "Mvar"],
          ["∠IA", arg(z.highI)!, "°"],
          ["∠Ia", arg(z.lowI)!, "°"],
        ],
        caption:
          "ภาพบนแสดงรูปการต่อ เฟเซอร์ด้านล่างเป็นแรงดันเฟสอ้างนิวทรัลสมมูล ปรับความยาวให้เท่ากันเพื่อเทียบมุม · ABC เรียง −120° ส่วน ACB เรียง +120°",
      };
    }
    case "auto": {
      const z = autoRating(a, b, d);
      return {
        figure: (
          <>
            <Diagram label="ขดอนุกรมต่อเสริมด้านบนของขดร่วม" box="0 0 340 165">
              <path
                d="M30 84H170V75q-23 -9 0 -18q-23 -9 0 -18q-23 -9 0 -18H309 M170 84V91q-23 9 0 18q-23 9 0 18q-23 9 0 18M30 145H309"
                stroke={mint}
                strokeWidth="2.5"
                fill="none"
              />
              <circle cx="170" cy="84" fill={orange} r="4" />
              <text x="183" y="55">
                Vs = {fmt(b)} kV
              </text>
              <text x="183" y="120">
                Vc = {fmt(a)} kV
              </text>
              <text x="30" y="72" fill={orange}>
                Iin →
              </text>
              <text x="239" y="14" fill={orange}>
                Is →
              </text>
              <text x="36" y="119">
                Vin
              </text>
            </Diagram>
            <Bars
              values={[
                ["Induction", d],
                ["Conduction", z.conducted],
                ["Total", z.capacity],
              ]}
              unit="MVA"
            />
          </>
        ),
        values: [
          ["V ออก", z.outputKV, "kV"],
          ["I ขดร่วม", z.ic, "A"],
          ["I ออก", z.outputA, "A"],
          ["I เข้า", z.inputA, "A"],
          ["ทางตัวนำ", z.conducted, "MVA"],
          ["พิกัดรวม", z.capacity, "MVA"],
        ],
        caption: "Induction คือส่วนที่ผ่านสนามแม่เหล็ก Conduction คือส่วนที่ผ่านตัวนำโดยตรง",
      };
    }
    case "windings": {
      const z = windings(a, b, d, e, f, g, h);
      return {
        figure: (
          <Diagram label="วงจรดาวสมมูลหน่วย pu" box="0 0 360 200">
            <path
              d="M180 22V96L61 166M180 96L299 166"
              stroke="#81a3c0"
              strokeWidth="2"
            />
            <circle cx="180" cy="96" r="4" fill="#fff" />
            {[
              [180, 56],
              [121, 131],
              [239, 131],
            ].map(([x, y], i) => (
              <g key={i}>
                <rect
                  x={x - 46}
                  y={y - 16}
                  width="92"
                  height="32"
                  rx="6"
                  stroke={colors[i]}
                  fill="#0e2940"
                />
                <text x={x} y={y + 5} textAnchor="middle" fill={colors[i]}>
                  j({fmt([z.p, z.s, z.t][i], 4)})
                </text>
              </g>
            ))}
            <text x="176" y="14">
              p
            </text>
            <text x="46" y="181">
              s
            </text>
            <text x="305" y="181">
              t
            </text>
            <text x="180" y="192" textAnchor="middle">
              {fmt(h)} MVA · pu
            </text>
          </Diagram>
        ),
        values: [
          ["Xps ใหม่", z.xps, "pu"],
          ["Xpt ใหม่", z.xpt, "pu"],
          ["Xst ใหม่", z.xst, "pu"],
          ["Xp", z.p, "pu"],
          ["Xs", z.s, "pu"],
          ["Xt", z.t, "pu"],
        ],
        caption:
          Math.min(z.p, z.s, z.t) < -1e-12
            ? "พบแขนสมมูลติดลบ ให้ตรวจฐานและผลทดสอบ จุดกลางเป็นจุดสมมติ"
            : "ตรวจโดยบวกสองแขนที่สัมพันธ์กัน ผลรวมต้องเท่ากับค่าคู่นั้นบนฐานใหม่",
      };
    }
    case "tap": {
      const calc = (angle: number) => tap(a, angle, d, e, f, g, !!options[0]);
      const z = calc(b),
        p = samples(80, (x) => calc(x).sb.re, -10, 10),
        q = samples(80, (x) => calc(x).sb.im, -10, 10);
      return {
        figure: (
          <>
            <Diagram
              label="หม้อแปลงสองแขนขนานระหว่าง V₁ และ V₂ มีแท็ปที่แขน b"
              box="0 0 360 160"
            >
              <path
                d="M45 26V137M312 26V137M45 43H145M215 43H312M45 118H77M121 118H145M215 118H312"
                stroke="#90b2cd"
                strokeWidth="2"
                fill="none"
              />
              {[43, 118].map((y, i) => (
                <g key={i}>
                  <rect
                    x="145"
                    y={y - 16}
                    width="70"
                    height="32"
                    rx="6"
                    stroke={colors[i]}
                    fill="none"
                  />
                  <text x="180" y={y + 5} textAnchor="middle">
                    j{fmt(i ? e : d)}
                  </text>
                  <text x="247" y={y - 9} fill={colors[i]}>
                    {i ? "Ib" : "Ia"} →
                  </text>
                </g>
              ))}
              <circle cx="91" cy="118" r="14" fill="none" stroke={orange} />
              <circle cx="107" cy="118" r="14" fill="none" stroke={orange} />
              <text x="100" y="152" textAnchor="middle">
                1 : {fmt(a)}∠{fmt(b)}°
              </text>
              <text x="8" y="86">
                V₁
              </text>
              <text x="326" y="86">
                V₂
              </text>
              <text x="180" y="14" textAnchor="middle">
                V₁ = {polarText(z.v1)} pu
              </text>
            </Diagram>
            <Chart
              series={[
                { name: "Pb", points: p },
                { name: "Qb", points: q, dash: "7 4" },
              ]}
              domain={[-10, 10]}
              range={span([...p, ...q])}
              xUnit="φ (°)"
              yUnit="pu"
              cursor={b}
              dots={[
                [b, z.sb.re],
                [b, z.sb.im],
              ]}
            />
          </>
        ),
        values: [
          ["Pa", z.sa.re, "pu"],
          ["Pb", z.sb.re, "pu"],
          ["P โหลด", z.load.re, "pu"],
          ["Qa", z.sa.im, "pu"],
          ["Qb", z.sb.im, "pu"],
          ["Q โหลด", z.load.im, "pu"],
          ["|Ia|", mag(z.ia), "pu"],
          ["|Ib|", mag(z.ib), "pu"],
          ["|I ไหลวน|", mag(z.circulating), "pu"],
          ["Re I ไหลวน", z.circulating.re, "pu"],
          ["Im I ไหลวน", z.circulating.im, "pu"],
          ["|ΔV|", mag(z.delta), "pu"],
        ],
        caption:
          "กำลังส่งถึงบัสรับของแขน b ตามมุมแท็ปที่ |t| คงที่ · ค่าติดลบคือไหลจากบัสรับย้อนเข้าแขน",
      };
    }
  }
}

export default function Transformers({
  id,
  lesson,
}: {
  id: TransformerLab;
  lesson?: number;
}) {
  const config = configs[id],
    section = lesson === undefined ? "" : units[lesson][0];
  const conf =
    section === "2.11"
      ? { ...config, initial: [100, 1, 0, 1, 0, 0, 0, 0, 10, 0] }
      : section === "2.10"
        ? { ...config, initial: config.other, other: config.initial }
        : config;
  return (
    <Experiment
      id={id}
      conf={conf}
      solve={(values, options) => {
        if (id !== "flux") return staticResult(id, values, options);
        const m = flux(values[0], values[1], values[2], values[3]);
        return {
          figure: <FluxTrace model={m} key={m.period} />,
          caption:
            "ทั้งสองเส้นหารด้วยค่ายอดของตัวเอง จึงเปรียบเทียบจังหวะได้แม้หน่วยต่างกัน ดูค่าจริงที่ภาพแกน",
          values: [
            ["Φ สูงสุด", m.peakWb * 1000, "mWb"],
            ["B สูงสุด", m.peakT, "T"],
            ["V สูงสุด", m.peakV, "V"],
            ["คาบ", m.period, "ms"],
            ["V/f", values[0] / values[1], "V/Hz"],
          ],
          trace: {
            columns: ["t_ms", "v_V", "flux_Wb", "B_T"],
            rows: () =>
              Array.from({ length: 241 }, (_, i) => {
                const t = (i * m.period) / 240,
                  p = m.at(t);
                return [t, p.volts, p.wb, p.tesla];
              }),
          },
        };
      }}
    />
  );
}
