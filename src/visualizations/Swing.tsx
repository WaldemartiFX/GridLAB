import { memo, useEffect, useMemo, useState } from "react";
import {
  smib,
  type Scenario,
  type Report,
  type Sample,
} from "../simulations/transientStability";
import { rad } from "../math/complex";
import {
  LabShell,
  Metrics,
  ParameterControl,
  Playback,
  Export,
  csv,
  fmt,
  useTime,
  type Field,
} from "../components/LabShell";
import { EquationBlock } from "../components/EquationBlock";
import { Chart, colors, Diagram, type Point, type Series } from "./Chart";
import { Rotor } from "./Calculators";
const fields: Record<keyof Scenario, Field> = {
  duration: ["ระยะฟอลต์", "s", 0, 1, 0.005],
  H: ["ความเฉื่อย H", "s", 1, 15, 0.1],
  pm: ["กำลังกล Pm", "pu", 0.05, 2, 0.01],
  xPost: ["X post", "pu", 0.2, 5, 0.01],
  xPre: ["X pre", "pu", 0.2, 5, 0.01],
  xFault: ["X fault", "pu", 0.2, 20, 0.05],
  e: ["แรงดัน E′", "pu", 0.5, 2, 0.01],
  v: ["แรงดัน V", "pu", 0.5, 1.5, 0.01],
  D: ["D", "pu/pu", 0, 15, 0.1],
  hz: ["ความถี่", "Hz", 50, 60, 10],
  on: ["เริ่มฟอลต์", "s", 0, 3, 0.01],
  end: ["เวลาสิ้นสุด", "s", 0.25, 10, 0.25],
  dt: ["ขั้น RK4", "s", 0.00025, 0.01, 0.00025],
};
const presets: Record<string, Partial<Scenario>> = {
  "150 ms": {},
  "300 ms": { duration: 0.3 },
  "H = 8 s": { H: 8 },
  "Xpost = 1.2": { xPost: 1.2 },
  "D = 3": { D: 3 },
};
const verdicts = {
  stable: "เสถียรในการแกว่งครั้งแรก",
  lost: "หลุดซิงโครไนซ์",
  steady: "อยู่ที่สมดุล",
  marginal: "ใกล้ขอบเขตวิกฤต",
  short: "ยังไม่เห็นจุดวกกลับหรือการข้ามขอบเขต เพิ่มเวลาสิ้นสุด",
  outside: "นอกเกณฑ์การแกว่งออกครั้งแรก",
  "no-equilibrium": "ไม่มีจุดสมดุลเสถียรหลังตัดฟอลต์",
};
type Run = { p: Scenario; r: Report };
function Network({ s }: { s: Sample }) {
  const open = s.stage === "post",
    fault = s.stage === "fault";
  return (
    <div className="pair network">
      <Diagram
        label="เครื่องกำเนิด หม้อแปลง สายขนานสองสายและบัสอนันต์"
        box="0 0 360 165"
      >
        <g stroke={colors[0]} fill="none" strokeWidth="2.5">
          <circle cx="30" cy="80" r="20" />
          <path d="M50 80H70M108 80H130V35H301V125M130 80V125H150M281 125H301M301 80H334M334 43V117" />
          <circle cx="82" cy="80" r="13" />
          <circle cx="96" cy="80" r="13" />
          <path
            d="M172 125H259"
            stroke={open ? "#758396" : fault ? colors[1] : colors[0]}
          />
          {[150, 259].map((x) => (
            <g key={x}>
              <circle cx={x} cy="125" r="3" />
              <circle cx={x + 22} cy="125" r="3" />
              <path d={"M" + x + " 125l22 " + (open ? -16 : 0)} />
            </g>
          ))}
        </g>
        <text x="24" y="85">
          G
        </text>
        <text x="74" y="55">
          TX
        </text>
        <text x="325" y="33">
          ∞
        </text>
        <text x="190" y="24">
          Line 1
        </text>
        <text x="215" y="151" textAnchor="middle">
          {open ? "CB OPEN" : "CB CLOSED"}
        </text>
        {fault && (
          <>
            <path
              d="M222 85L200 113H214L202 137L233 104H217Z"
              fill={colors[1]}
            />
            <text x="200" y="75">
              3 Φ
            </text>
          </>
        )}
      </Diagram>
      <Rotor degrees={s.d / rad} />
    </div>
  );
}
function cursorSample({ r }: Run, t: number) {
  let a = 0,
    b = r.samples.length - 1;
  while (a < b) {
    const mid = Math.ceil((a + b) / 2);
    if (r.samples[mid].t <= t) a = mid;
    else b = mid - 1;
  }
  const s = r.samples[a],
    next = r.samples[a + 1];
  if (!next) return s;
  const f = (t - s.t) / (next.t - s.t),
    d = s.d + (next.d - s.d) * f;
  return {
    ...s,
    t,
    d,
    w: s.w + (next.w - s.w) * f,
    pe: r.parameters[s.stage] * Math.sin(d),
  };
}
const Curves = memo(function Curves({ run }: { run: Run }) {
  const { p, r } = run,
    { pre, fault, post, d0, du } = r.parameters;
  const curve = (max: number, a = 0, b = Math.PI): Point[] =>
    Array.from({ length: 181 }, (_, i) => {
      const d = a + ((b - a) * i) / 180;
      return [d / rad, max * Math.sin(d)];
    });
  const area = (max: number, a: number, b: number): Point[] => [
    [a / rad, p.pm],
    ...curve(max, a, b),
    [b / rad, p.pm],
  ];
  const areas =
    r.area && du !== null
      ? [
          { points: area(fault, d0, r.dc), color: colors[1] },
          { points: area(post, r.dc, du), color: colors[0] },
        ]
      : [];
  return (
    <div className="terminal">
      <Chart
        series={[
          { name: "Pre", points: curve(pre) },
          { name: "Fault", points: curve(fault), dash: "5 4" },
          { name: "Post", points: curve(post) },
          {
            name: "Pm",
            points: [
              [0, p.pm],
              [180, p.pm],
            ],
            dash: "10 3",
          },
        ]}
        areas={areas}
        domain={[0, 180]}
        range={[0, Math.max(pre, post, fault)]}
        xUnit="δ (°)"
        yUnit="P (pu)"
        cursor={r.dc / rad}
      />
      {r.area ? (
        <small>
          เส้นตั้ง δc · สีส้ม Aacc {fmt(r.area.acc, 5)} · สีเขียว Adec สุทธิ{" "}
          {fmt(r.area.dec, 5)} pu·rad · ส่วนเผื่อ {fmt(r.area.margin, 5)}
        </small>
      ) : (
        <small>ไม่แรเงาเมื่อเงื่อนไข EAC ไม่ครบ หรือ δc ผ่าน δu แล้ว</small>
      )}
    </div>
  );
});
// Display reduction preserves extrema in each bucket and samples at both switch events.
function trace(run: Run, field: "d" | "w" | "pe", lo: number, hi: number) {
  const { r } = run,
    points: Point[] = [];
  const data = r.samples.filter((s) => s.t >= lo && s.t <= hi);
  const n = Math.max(1, Math.ceil(data.length / 450));
  function push(s: Sample) {
    points.push([s.t, field === "d" ? s.d / rad : s[field]]);
  }
  for (let j = 0; j < data.length; j += n) {
    const set = new Set([j, Math.min(j + n - 1, data.length - 1)]);
    let min = j,
      max = j;
    for (let k = j; k < Math.min(j + n, data.length); k++) {
      if (data[k][field] < data[min][field]) min = k;
      if (data[k][field] > data[max][field]) max = k;
      if (k && data[k].stage !== data[k - 1].stage) set.add(k);
    }
    set.add(min);
    set.add(max);
    for (const k of [...set].sort((a, b) => a - b)) {
      if (field === "pe" && k && data[k].stage !== data[k - 1].stage)
        points.push([
          data[k].t,
          r.parameters[data[k - 1].stage] * Math.sin(data[k].d),
        ]);
      push(data[k]);
    }
  }
  return points;
}
function TimePlots({
  run,
  saved,
  zoom,
  t,
}: {
  run: Run;
  saved: Run | null;
  zoom: number;
  t: number;
}) {
  const graphs = useMemo(() => {
    const { p, r } = run;
    const width = p.end / zoom,
      lo = Math.max(0, Math.min(p.end - width, p.on - 0.15 * width)),
      hi = lo + width;
    const events = [p.on, r.parameters.clear];
    return (["d", "w", "pe"] as const).map((field, i) => {
      const series: Series[] = [
        { name: ["δ", "Δω", "Pe"][i], points: trace(run, field, lo, hi) },
      ];
      if (field === "pe")
        series.push({
          name: "Pm",
          points: [
            [lo, p.pm],
            [hi, p.pm],
          ],
          dash: "6 4",
        });
      if (saved) {
        series.push({
          name: "รอบที่ปัก",
          points: trace(saved, field, lo, hi),
          color: colors[3],
          dash: "3 4",
        });
      }
      const ys = series.flatMap((s) => s.points.map((v) => v[1]));
      const min = Math.min(...ys),
        max = Math.max(...ys),
        gap = Math.max((max - min) * 0.08, i === 1 ? 0.0001 : 0.02);
      return {
        series,
        domain: [lo, hi] as Point,
        range: [min - gap, max + gap] as Point,
        events,
        yUnit: ["δ (°)", "Δω (pu)", "P (pu)"][i],
        xUnit: "t (s)",
      };
    });
  }, [run, saved, zoom]);
  return (
    <div className="terminal">
      <small>F เริ่มฟอลต์ · C ตัดฟอลต์ · เส้นตั้งสีขาวคือเวลาอ่านค่า</small>
      {graphs.map((g) => (
        <Chart key={g.yUnit} {...g} cursor={t} />
      ))}
    </div>
  );
}
export default function Swing() {
  const [p, input] = useState(smib),
    [run, set] = useState<Run | null>(null),
    [error, warn] = useState(""),
    [saved, pin] = useState<Run | null>(null),
    [zoom, magnify] = useState(1);
  const clock = useTime(p.end, 1);
  function change(next: Scenario) {
    set(null);
    warn("");
    input({ ...next });
    clock.reset();
  }
  useEffect(() => {
    const worker = new Worker(
      new URL("../workers/stability.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = ({ data }) =>
      data.error ? warn(data.error) : set({ p, r: data.result });
    worker.onerror = () => warn("โหลดตัวคำนวณไม่ได้ ลองเปิดหน้าใหม่");
    worker.postMessage(p);
    return () => worker.terminate();
  }, [p]);
  const r = run?.r,
    s = run ? cursorSample(run, clock.time) : null;
  const knobs = (Object.keys(fields) as (keyof Scenario)[]).map((k) => (
    <ParameterControl
      key={k}
      field={fields[k]}
      value={p[k]}
      set={(v) => change({ ...p, [k]: v })}
    />
  ));
  const controls = (
    <>
      <div className="flex gap-2 flex-wrap mb-4">
        {Object.entries(presets).map(([title, data]) => (
          <button
            className="chip"
            key={title}
            onClick={() => change({ ...smib, ...data })}
          >
            {title}
          </button>
        ))}
      </div>
      {knobs.slice(0, 3)}
      <details open={matchMedia("(min-width: 881px)").matches}>
        <summary className="mb-3">โครงข่ายและขั้นเวลา</summary>
        {knobs.slice(3)}
      </details>
      <small>ตั้ง X สมมูลแต่ละช่วงแยกจากภาพวงจร · ตัวเลขเริ่มต้นเป็นกรณีสาธิต</small>
    </>
  );
  return (
    <>
      <LabShell
        controls={controls}
        reset={() => {
          change(smib);
          pin(null);
          magnify(1);
        }}
      >
        {error ? (
          <p role="alert">{error}</p>
        ) : !run || !r || !s ? (
          <p role="status">กำลังคำนวณ RK4…</p>
        ) : (
          <>
            <div className="row flex-wrap">
              <b className="verdict" role="status">
                {verdicts[r.verdict]}
              </b>
              <Export
                save={() =>
                  csv("smib", [
                    ["t_s", "stage", "delta_deg", "dw_pu", "Pm_pu", "Pe_pu"],
                    ...r.samples.map((v) => [
                      v.t,
                      v.stage,
                      v.d / rad,
                      v.w,
                      p.pm,
                      v.pe,
                    ]),
                  ])
                }
              />
            </div>
            <Metrics
              values={[
                ["δ เริ่มต้น", r.parameters.d0 / rad, "°"],
                ["δ ตอนตัด", r.dc / rad, "°"],
                ["δ สูงสุดในช่วง", r.max / rad, "°"],
                ["CCA", r.cca === null ? null : r.cca / rad, "°"],
                ["CCT", r.cct === null ? null : r.cct * 1000, "ms"],
                [
                  "δu",
                  r.parameters.du === null ? null : r.parameters.du / rad,
                  "°",
                ],
              ]}
            />
            {r.reason && <div className="callout">{r.reason}</div>}
            <div className="results" ref={clock.ref}>
              <div className="terminal">
                <div className="row">
                  <strong>
                    {
                      {
                        pre: "ก่อนฟอลต์",
                        fault: "ฟอลต์สามเฟส",
                        post: "หลังตัดฟอลต์",
                      }[s.stage]
                    }
                  </strong>
                  <span>Pe {fmt(s.pe)} pu</span>
                </div>
                <Network s={s} />
                <div className="legend">
                  Δω {fmt(s.w, 6)} pu · Pm {p.pm} pu
                </div>
                <Playback clock={clock} step={p.dt} unit="s" />
                <div className="flex flex-wrap gap-2 mt-3">
                  {[p.on, r.parameters.clear].map((t, i) => (
                    <button
                      className="chip"
                      key={i}
                      onClick={() => {
                        clock.play(false);
                        clock.seek(t);
                      }}
                    >
                      {i ? "ตัดฟอลต์" : "เริ่มฟอลต์"} {fmt(t, 5)} s
                    </button>
                  ))}
                </div>
              </div>
              <small>
                ภาพแสดงสถานะสมมุติของเบรกเกอร์และมุมไฟฟ้า · X สมมูลเป็นอินพุตอิสระ
                ไม่ได้คำนวณจากสายที่วาด
              </small>
              <div className="row flex-wrap">
                <button
                  className="chip"
                  onClick={() => pin(saved ? null : run)}
                >
                  {saved ? "ล้างรอบเปรียบเทียบ" : "ปักรอบนี้เพื่อเปรียบเทียบ"}
                </button>
                <label>
                  ซูมรอบฟอลต์{" "}
                  <select
                    value={zoom}
                    onChange={(e) => magnify(+e.target.value)}
                  >
                    {[1, 2, 4, 8].map((z) => (
                      <option value={z} key={z}>
                        {z}×
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {saved && (
                <small>
                  เส้นประสีชมพู · {saved.p.duration * 1000} ms · H {saved.p.H} s ·
                  Pm {saved.p.pm} · Xpost {fmt(saved.p.xPost)} ·{" "}
                  {verdicts[saved.r.verdict]}
                </small>
              )}
              <TimePlots run={run} saved={saved} zoom={zoom} t={clock.time} />
            </div>
            <Curves run={run} />
            <div className="callout">
              {r.verdict === "lost"
                ? "มุมผ่านจุดสมดุลไม่เสถียรขณะความเร็วเป็นบวก ลองลดระยะฟอลต์แล้วเทียบเส้น δ"
                : r.verdict === "stable"
                  ? "กำลังชะลอทำให้ Δω กลับถึงศูนย์ก่อน δ จะข้ามจุดสมดุลไม่เสถียร"
                  : verdicts[r.verdict]}
            </div>
            <small>
              Pmax ก่อน / ขณะ / หลัง ={" "}
              {[r.parameters.pre, r.parameters.fault, r.parameters.post]
                .map((v) => fmt(v))
                .join(" / ")}{" "}
              pu
            </small>
          </>
        )}
      </LabShell>
      <div className="panel pad mt-6">
        <h2>กิจกรรม · ตัดฟอลต์ทันหรือไม่</h2>
        <p>
          ปักกรณี 150 ms แล้วเลือก 300 ms เทียบจุดวกกลับของ δ กับการข้าม δu
          ขณะความเร็วเป็นบวก ยิ่งเร่งนาน พลังงานจลน์ที่ต้องชดเชยยิ่งสูง
          ตรวจผลจากกราฟของค่าที่ตั้งจริง
        </p>
        <p>
          เพิ่ม H จาก 4 เป็น 8 s ที่กำลังเดิม ความเร่งเริ่มต้นลดครึ่งหนึ่ง ลองเพิ่ม Pm หรือ Xpost
          แยกกัน ค่าแรกเพิ่มกำลังเร่งและเปลี่ยนมุมเริ่มต้น
          ค่าหลังลดเพดานกำลังส่งหลังฟอลต์จนสมดุลอาจหายไป
        </p>
        <EquationBlock
          tex={
            "A_{acc}=\\int_{\\delta_0}^{\\delta_c}(P_m-P_{e,f})\\,d\\delta \\\\ A_{dec}=\\int_{\\delta_c}^{\\delta_u}(P_{e,p}-P_m)\\,d\\delta"
          }
        />
        <p>
          δ₀ = asin(Pm/Pmax,pre) และ δu = π − asin(Pm/Pmax,post) เมื่อมีสมดุลหลังตัด
          พื้นที่มีเครื่องหมาย CCA คือมุมที่พื้นที่เท่ากัน CCT วัดตั้งแต่เริ่มฟอลต์ ใช้ RK4
          หาเวลาที่พลังงานจลน์เท่ากับพื้นที่ชะลอที่เหลือ แล้วแบ่งครึ่งช่วงที่คร่อมราก เฉพาะ D = 0
          และการแกว่งออกครั้งแรก
        </p>
        <p>
          ผลเสถียรหมายถึงความเร็วเบี่ยงเบนกลับจากบวกเป็นไม่บวกก่อนข้าม δu เท่านั้น
          ไม่รับรองการเข้าสู่สมดุลระยะยาว กราฟหลังหลุดซิงโครไนซ์แสดงสมการต่อเนื่องเพื่อการศึกษา
        </p>
      </div>
    </>
  );
}
