import { useMemo, useState, useEffect } from "react";
import {
  Shield as ShieldZap,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  type Project,
  type Solution,
  type Choice,
} from "../../simulations/gridProject";
import {
  attached,
  branchId,
  curves,
  defaults,
  locations,
  meters,
  operate,
  type Protection,
  type Relay,
} from "../../simulations/relay";
import { kiloamp, type Snapshot } from "../../simulations/faultNetwork";
import {
  simulate,
  type Run,
  type Status,
  type Event,
} from "../../simulations/protection";
import { mag, arg, type Complex } from "../../math/complex";
import { csv } from "../../components/LabShell";
import { Diagram } from "./Diagram";
import { Field } from "./Inspector";
import { RelayChart, seconds } from "./RelayChart";
import { code, fmt } from "./editor";
import { title } from "../../simulations/studyCases";
import "./faultLab.css";

const kinds = {
  "3Φ": "3Φ · สามเฟส",
  SLG: "SLG · เฟส a ลงดิน",
  LL: "LL · เฟส b–c",
  LLG: "DLG / LLG · เฟส b–c ลงดิน",
};
const statusName: Record<Status, string> = {
  idle: "รอรับกระแส",
  timing: "กำลังจับเวลา",
  trip: "สั่งตัดแล้ว",
  failed: "เปิดไม่สำเร็จ",
  open: "เปิดแล้ว",
};
const eventName = (e: Event) =>
  ({
    before: "ก่อนเกิดฟอลต์",
    fault: "เกิดฟอลต์",
    trip: "สั่งตัด",
    fail: "เบรกเกอร์ขัดข้อง",
    open: "เบรกเกอร์เปิด",
  })[e.action] +
  " " +
  e.devices.map((k) => "R" + (k + 1)).join(" + ");
const num = (v: number, n = 4) =>
  v !== 0 && Math.abs(v) < 1e-4 ? v.toExponential(2) : fmt(v, n);
const phasor = (v: Complex) =>
  mag(v) < 1e-9 ? "0" : num(mag(v)) + " ∠ " + fmt(arg(v)!, 2) + "°";
const current = (v: number, kv: number) => {
  const ka = kiloamp(v, kv);
  return num(v) + " pu" + (ka !== null ? " · " + num(ka) + " kA" : "");
};
function pointName(p: Project, id: string) {
  const branch = p.branches.find((e) => branchId(e) === id);
  return branch ? id + " · B" + branch.from + " → B" + branch.to : id;
}
function exportLog(run: Run, a: Protection) {
  csv("fault-" + a.target, [
    [
      "event",
      "t_s",
      "relay",
      "type",
      "point",
      "fraction",
      "Ia_pu",
      "Ib_pu",
      "Ic_pu",
      "Ig_pu",
      "Imax_kA",
      "R1_at",
      "R1_pu",
      "R1_state",
      "R2_at",
      "R2_pu",
      "R2_state",
      "supplied",
      "residual_pu",
    ],
    ...run.events.map((e) => [
      e.action,
      e.time,
      e.devices.map((k) => "R" + (k + 1)).join("+"),
      a.kind,
      a.target,
      a.target.startsWith("L") ? a.percent / 100 : "",
      ...e.state.phaseI.map(mag),
      mag(e.state.earth),
      kiloamp(e.state.peak, e.state.kv) ?? "",
      a.primary.at,
      e.current[0],
      e.status[0],
      a.backup.at,
      e.current[1],
      e.status[1],
      +e.state.feeding,
      e.state.residual,
    ]),
  ]);
}
function PhaseData({
  p,
  state,
  first,
}: {
  p: Project;
  state: Snapshot;
  first: Snapshot;
}) {
  const [id, select] = useState(p.buses[0].id);
  const at = state.busVolts.has(id) ? id : p.buses[0].id;
  const bus = state.busVolts.get(at)!;
  return (
    <details className="panel sg-notes fp-phase">
      <summary>กระแสและแรงดันรายเฟส · อิมพีแดนซ์เทวีนิน</summary>
      <div className="sg-flex">
        <p>เฟสเซอร์ RMS ในเหตุการณ์ที่เลือก · มุมอ้างอิงเฟส a</p>
        <label>
          ดูแรงดันที่บัส{" "}
          <select
            aria-label="ดูแรงดันที่บัส"
            value={at}
            onChange={(e) => select(+e.target.value)}
          >
            {p.buses.map((b) => (
              <option key={b.id} value={b.id}>
                B{b.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        className="sg-wide"
        role="region"
        tabIndex={0}
        aria-label="เฟสเซอร์รายเฟส"
      >
        <table>
          <thead>
            <tr>
              <th>เฟส</th>
              <th>I ฟอลต์ (pu)</th>
              <th>|I| (kA)</th>
              <th>V จุดฟอลต์ (pu)</th>
              <th>V ที่ B{at} (pu)</th>
            </tr>
          </thead>
          <tbody>
            {state.phaseI.map((v, i) => (
              <tr key={i}>
                <th>{"abc"[i]}</th>
                <td>{phasor(v)}</td>
                <td>{state.kv ? num(kiloamp(mag(v), state.kv)!) : "—"}</td>
                <td>{phasor(state.phaseV[i])}</td>
                <td>{phasor(bus[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        ตอนเริ่มฟอลต์ E = {phasor(first.E)} pu · ฐาน{" "}
        {first.kv ? first.kv + " kV" : "ไม่ระบุ kV จึงแสดงเฉพาะ pu"}
      </p>
      <div className="sg-row">
        {first.z.map((z, k) => (
          <span className="sg-reading" key={k}>
            Z{k} = {num(z.re)} + j{num(z.im)} pu
          </span>
        ))}
      </div>
      <p>
        ผลต่างสูงสุดจากการตรวจสมการที่บัสและเงื่อนไขฟอลต์ในเหตุการณ์นี้{" "}
        {state.residual.toExponential(2)} pu
      </p>
    </details>
  );
}
function RelayCard({
  p,
  d,
  other,
  k,
  run,
  change,
}: {
  p: Project;
  d: Relay;
  other: Relay;
  k: number;
  run?: Run;
  change: (values: Partial<Relay>) => void;
}) {
  const m = run?.first.meters.get(d.at);
  return (
    <div className="panel fp-config">
      <div className="sg-flex">
        <h3>
          R{k + 1} · รีเลย์{!k ? "หลัก" : "สำรอง"}
        </h3>
        <span className="kicker">
          {d.element === "phase" ? "50 / 51" : "50N / 51N"}
        </span>
      </div>
      <label>
        จุดวัดและเบรกเกอร์
        <select
          aria-label={"จุดวัด R" + (k + 1)}
          value={d.at}
          onChange={(e) => change({ at: e.target.value })}
        >
          {meters(p).map((id) => (
            <option disabled={other.at === id} key={id} value={id}>
              {pointName(p, id)}
            </option>
          ))}
        </select>
      </label>
      <label>
        กระแสที่วัด
        <select
          aria-label={"กระแสที่วัด R" + (k + 1)}
          value={d.element}
          onChange={(e) =>
            change({ element: e.target.value as Relay["element"] })
          }
        >
          <option value="phase">เฟสที่มีค่าสูงสุด</option>
          <option value="ground">กระแสตกค้าง |3I₀|</option>
        </select>
      </label>
      <label>
        ลักษณะกราฟ
        <select
          aria-label={"กราฟ R" + (k + 1)}
          value={d.curve}
          onChange={(e) => change({ curve: e.target.value as Relay["curve"] })}
        >
          {Object.entries(curves).map(([key, v]) => (
            <option key={key} value={key}>
              {key} · {v.name}
            </option>
          ))}
        </select>
      </label>
      <Field
        name="กระแสเริ่มทำงาน"
        unit="pu"
        min={0.01}
        max={100}
        value={d.pickup}
        set={(pickup) => change({ pickup })}
      />
      <Field
        name="ตัวคูณเวลา"
        unit="TMS"
        min={0.01}
        max={3}
        slider={0.5}
        step={0.01}
        value={d.tms}
        set={(tms) => change({ tms })}
      />
      <Field
        name="ตัดทันที"
        unit="pu"
        min={0}
        max={200}
        value={d.high}
        set={(high) => change({ high })}
      />
      <Field
        name="เวลาเปิดเบรกเกอร์"
        unit="ms"
        min={1}
        max={2000}
        value={d.breaker}
        set={(breaker) => change({ breaker })}
      />
      <label className="sg-check">
        <input
          aria-label={"จำลองเบรกเกอร์ R" + (k + 1) + " ขัดข้อง"}
          type="checkbox"
          checked={d.fail}
          onChange={(e) => change({ fail: e.target.checked })}
        />{" "}
        จำลองเบรกเกอร์เปิดไม่สำเร็จ
      </label>
      {run && m && (
        <>
          <div className="sg-reading">
            B{m.bus} · {current(run.events[1].current[k], m.kv)}
            <br />
            เวลาสั่งตัดตามกราฟ · {seconds(operate(d, run.events[1].current[k]))}
          </div>
          {run.pretrip[k] && (
            <strong className="sg-limit">
              กระแสก่อนฟอลต์ถึงเกณฑ์ทำงานแล้ว โปรดตรวจค่าตั้ง
            </strong>
          )}
        </>
      )}
    </div>
  );
}
type Props = {
  p: Project;
  result?: Solution;
  problem: string;
  settings: (a: Protection) => void;
  demo: () => void;
  edit: () => void;
};
export function FaultLab({ p, result, problem, settings, demo, edit }: Props) {
  const a = useMemo(
    () =>
      p.protection && attached(p, p.protection) ? p.protection : defaults(p),
    [p],
  );
  const [playing, play] = useState(false),
    [index, jump] = useState(1),
    [message, tell] = useState("");
  const [intent, aim] = useState<"target" | "primary" | "backup">("target");
  const { run, error } = useMemo(() => {
    if (!result) return { error: problem };
    try {
      return { run: simulate(p, result, a), error: "" };
    } catch (err) {
      return { error: (err as Error).message };
    }
  }, [p, result, a, problem]);
  useEffect(() => {
    jump(1);
    play(false);
    tell("");
  }, [p]);
  const end = (run?.events.length ?? 2) - 1;
  const ix = Math.min(end, index),
    event = run?.events[ix],
    state = event?.state;
  useEffect(() => {
    if (!playing) return;
    if (index >= end) {
      play(false);
      return;
    }
    const timer = setTimeout(() => jump(index + 1), 1250);
    return () => clearTimeout(timer);
  }, [index, end, playing]);
  const go = (k: number) => {
    play(false);
    jump(k);
  };
  const change = (v: Partial<Protection>) => settings({ ...a, ...v });
  const device = (k: number, v: Partial<Relay>) =>
    k
      ? change({ backup: { ...a.backup, ...v } })
      : change({ primary: { ...a.primary, ...v } });
  function pick(c?: Choice) {
    if (!c) return;
    const id = code(c);
    if (intent === "target") {
      if (c.kind === "transformer") {
        tell("เลือกบัสด้านใดด้านหนึ่งของหม้อแปลงเพื่อจำลองฟอลต์");
        return;
      }
      const target = c.kind === "line" ? id : "B" + c.id;
      if (!locations(p).includes(target)) {
        tell("สายส่งนี้ปลดอยู่ ให้เลือกสายที่ต่อใช้งาน");
        return;
      }
      change({ target });
    } else {
      if (!meters(p).includes(id)) {
        tell("เลือกสายส่ง หม้อแปลง หรือเครื่องกำเนิดที่ต่อใช้งาน");
        return;
      }
      if (a[intent === "primary" ? "backup" : "primary"].at === id) {
        tell("เลือกจุดวัดต่างจากรีเลย์อีกตัว");
        return;
      }
      device(intent === "primary" ? 0 : 1, { at: id });
      aim("target");
    }
  }
  const relays = [a.primary, a.backup];
  const target: Choice = {
    kind: a.target.startsWith("L") ? "line" : "bus",
    id: Number(a.target.slice(1)),
  };
  return (
    <div className="fp-lab">
      <div className="sg-flex fp-intro">
        <span>
          <strong>
            {p.study ? title(p.study) : "ระบบ " + p.buses.length + " บัส"}
          </strong>{" "}
          · ฐาน 100 MVA · ค่าลำดับและรีเลย์เป็นสมมติฐานสำหรับการเรียน
        </span>
        <div className="sg-row">
          <button className="chip" onClick={demo}>
            ระบบฝึกรีเลย์ 3 บัส
          </button>
          {result && (
            <button className="chip" onClick={() => settings(defaults(p))}>
              <RotateCcw size={15} /> คืนค่าฟอลต์และรีเลย์
            </button>
          )}
        </div>
      </div>
      {error && (
        <div className="sg-alert" role="alert">
          <AlertTriangle size={16} />
          {error}
          <button className="chip" onClick={edit}>
            กลับไปแก้ผัง
          </button>
        </div>
      )}
      {result && (
        <>
          <div className="sg-work">
            <div className="panel sg-desk">
              <div className="sg-row fp-tools">
                <span>เลือกบนผัง</span>
                {(["target", "primary", "backup"] as const).map((v, i) => (
                  <button
                    key={v}
                    className={"chip" + (intent === v ? " on" : "")}
                    aria-pressed={intent === v}
                    onClick={() => {
                      aim(v);
                      tell("");
                    }}
                  >
                    {["จุดฟอลต์", "จุดวัด R1", "จุดวัด R2"][i]}
                  </button>
                ))}
              </div>
              <div className="sg-help" role="status">
                {message ||
                  (intent === "target"
                    ? "แตะบัสหรือสายส่งเพื่อย้ายจุดฟอลต์"
                    : "แตะสาขาหรือเครื่องกำเนิดเพื่อติดตั้งรีเลย์")}
              </div>
              {state && event && run && (
                <>
                  <Diagram
                    project={p}
                    tool="select"
                    start={undefined}
                    active={target}
                    move={() => {}}
                    transfer={() => {}}
                    action={(_, __, c) => pick(c)}
                    fault={{
                      state,
                      target: a.target,
                      percent: a.percent,
                      relays: relays.map((d, k) => ({
                        at: d.at,
                        status: event.status[k],
                      })),
                    }}
                  />
                  <div className="fp-event" aria-live="polite">
                    <strong>
                      {event.action === "before"
                        ? "ก่อนเริ่ม"
                        : "t = " + num(event.time) + " s"}{" "}
                      · {eventName(event)}
                    </strong>
                    <span>
                      {!state.faulted
                        ? "เดินระบบปกติ"
                        : state.feeding
                          ? "ยังมีทางจ่ายเข้าสู่จุดฟอลต์"
                          : "แยกจุดฟอลต์แล้ว"}
                    </span>
                  </div>
                  <div className="sg-row fp-controls">
                    <button
                      aria-label="เหตุการณ์ก่อนหน้า"
                      className="chip"
                      disabled={ix === 0}
                      onClick={() => go(ix - 1)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      className="chip on"
                      onClick={() => {
                        if (!playing) jump(0);
                        play(!playing);
                      }}
                    >
                      {playing ? <Pause size={15} /> : <Play size={15} />}
                      {playing ? "หยุดลำดับ" : "เล่นลำดับ"}
                    </button>
                    <button
                      aria-label="เหตุการณ์ถัดไป"
                      className="chip"
                      disabled={ix === end}
                      onClick={() => go(ix + 1)}
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button className="chip" onClick={() => go(end)}>
                      ดูผลสุดท้าย
                    </button>
                  </div>
                  <div className="fp-status">
                    {relays.map((d, k) => (
                      <div key={k}>
                        <b>
                          R{k + 1} · {d.at}
                        </b>{" "}
                        {statusName[event.status[k]]}
                        <br />
                        {num(event.current[k])} pu
                        <progress
                          aria-label={"ความคืบหน้า R" + (k + 1)}
                          value={event.progress[k]}
                          max={1}
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            <aside className="panel fp-config">
              <h3>
                <ShieldZap size={19} /> กำหนดฟอลต์
              </h3>
              <label>
                ชนิดฟอลต์
                <select
                  aria-label="ชนิดฟอลต์"
                  value={a.kind}
                  onChange={(e) =>
                    change({ kind: e.target.value as Protection["kind"] })
                  }
                >
                  {Object.entries(kinds).map(([id, name]) => (
                    <option value={id} key={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                ตำแหน่งฟอลต์
                <select
                  aria-label="ตำแหน่งฟอลต์"
                  value={a.target}
                  onChange={(e) => change({ target: e.target.value })}
                >
                  {locations(p).map((id) => (
                    <option key={id} value={id}>
                      {pointName(p, id)}
                    </option>
                  ))}
                </select>
              </label>
              {target.kind === "line" && (
                <Field
                  name="ระยะจากต้นสาย"
                  unit="%"
                  min={1}
                  max={99}
                  slider={99}
                  step={1}
                  value={a.percent}
                  set={(percent) => change({ percent })}
                />
              )}
              <Field
                name="ความต้านทาน Rf"
                unit="pu"
                min={0}
                max={5}
                value={a.r}
                set={(r) => change({ r })}
              />
              <Field
                name="รีแอกแตนซ์ Xf"
                unit="pu"
                min={0}
                max={5}
                value={a.x}
                set={(x) => change({ x })}
              />
              <details>
                <summary>พารามิเตอร์ลำดับ</summary>
                <p>ใช้ค่าร่วมกันทุกเครื่องและทุกสายบนฐานระบบ</p>
                {(
                  [
                    ["xg", "เครื่องกำเนิด X₁″"],
                    ["x2", "เครื่องกำเนิด X₂"],
                    ["x0", "เครื่องกำเนิด X₀"],
                    ["xn", "นิวทรัล Xn"],
                    ["ratio", "สายส่ง Z₀/Z₁"],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    name={label}
                    key={key}
                    unit={key === "ratio" ? "เท่า" : "pu"}
                    min={key === "ratio" ? 0.1 : key === "xn" ? 0 : 0.001}
                    max={key === "ratio" ? 15 : 5}
                    value={a[key]}
                    set={(v) => change({ [key]: v })}
                  />
                ))}
              </details>
              {state && (
                <div className="fp-live">
                  <span>กระแสฟอลต์สูงสุดในเหตุการณ์นี้</span>
                  <strong>{current(state.peak, state.kv)}</strong>
                  {state.phaseI.map((v, k) => (
                    <div key={k}>
                      I{"abc"[k]} <span>{phasor(v)} pu</span>
                    </div>
                  ))}
                  <div>
                    |3I₀| <span>{num(mag(state.earth))} pu</span>
                  </div>
                </div>
              )}
              <p>
                {a.kind === "LLG"
                  ? "เฟส b กับ c ต่อถึงกันและใช้ Zf ลงดินร่วมกัน"
                  : a.kind === "LL"
                    ? "Zf ต่อระหว่างเฟส b และ c"
                    : a.kind === "SLG"
                      ? "Zf ต่อระหว่างเฟส a กับดิน"
                      : "Zf เป็นอิมพีแดนซ์ต่อเฟส"}{" "}
                · ค่าแรงดันและกระแสเป็น RMS
              </p>
            </aside>
          </div>

          {run && (
            <>
              <div className="sg-stats panel fp-totals">
                <div>
                  <small>|I| สูงสุดตอนเกิดฟอลต์</small>
                  <div>
                    <b>{num(run.first.peak, 3)}</b> pu
                  </div>
                </div>
                <div>
                  <small>กระแสลงดินตอนเกิดฟอลต์</small>
                  <div>
                    <b>{num(mag(run.first.earth), 3)}</b> pu
                  </div>
                </div>
                <div>
                  <small>เวลาแยกฟอลต์</small>
                  <div>
                    <b>
                      {run.cleared === null ? "ยังไม่แยก" : seconds(run.cleared)}
                    </b>
                  </div>
                </div>
                <div>
                  <small>บัสที่ขาดไฟหลังเหตุการณ์</small>
                  <div>
                    <b>
                      {p.buses.filter((b) => !run.final.live.has(b.id)).length}
                    </b>{" "}
                    / {p.buses.length}
                  </div>
                </div>
              </div>
              <div className="sg-report panel fp-log">
                <div className="sg-flex">
                  <h2>ลำดับการตัดวงจร</h2>
                  <button className="chip" onClick={() => exportLog(run, a)}>
                    <Download size={15} /> CSV เหตุการณ์
                  </button>
                </div>
                <p>
                  เลือกเหตุการณ์เพื่อดูค่าบนผัง การเล่นจะเว้นจังหวะเท่ากันเพื่อให้อ่านทัน
                  เวลาจริงในแบบจำลองแสดงเป็นวินาที
                </p>
                <div className="fp-events">
                  {run.events.map((s, k) => (
                    <button
                      key={k}
                      aria-pressed={ix === k}
                      onClick={() => go(k)}
                    >
                      <b>
                        {s.action === "before"
                          ? "ก่อนเกิดเหตุ"
                          : num(s.time) + " s"}
                      </b>
                      <span>{eventName(s)}</span>
                      <small>|I| = {num(s.state.peak, 3)} pu</small>
                    </button>
                  ))}
                </div>
                <div
                  className={run.cleared === null ? "sg-alert" : "sg-state"}
                  role="status"
                >
                  {run.cleared === null ? (
                    <>
                      <AlertTriangle size={17} />
                      {run.final.opened.length
                        ? "ยังมีแหล่งจ่ายเชื่อมถึงจุดฟอลต์หลังตัดวงจร ตรวจทางจ่ายอื่นในผัง"
                        : "ยังแยกจุดฟอลต์ไม่ได้ ตรวจค่ากระแสเริ่มทำงาน จุดวัด และสถานะเบรกเกอร์"}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={17} />
                      แยกฟอลต์ที่ {a.target} แล้วเมื่อ t = {seconds(run.cleared)} ·
                      เปิดวงจร {run.final.opened.join(", ")}
                    </>
                  )}
                </div>
              </div>
              <PhaseData p={p} first={run.first} state={event!.state} />
            </>
          )}
          <div className="fp-head">
            <div className="kicker">Relay coordination</div>
            <h2>การประสานรีเลย์กระแสเกิน</h2>
            <p>
              รีเลย์วัดที่ต้นสาขาหรือขั้วเครื่องกำเนิด ค่าตัดทันที 0 หมายถึงปิดฟังก์ชันนี้
              เบรกเกอร์สาขาเปิดพร้อมกันทั้งสองปลาย
            </p>
          </div>
          <div className="fp-pair">
            {relays.map((d, k) => (
              <RelayCard
                key={k}
                p={p}
                d={d}
                k={k}
                other={relays[1 - k]}
                run={run}
                change={(v) => device(k, v)}
              />
            ))}
          </div>
          {run && (
            <div className="fp-pair fp-curves">
              <RelayChart a={a} run={run} />
              <div className="panel fp-config fp-grade">
                <h3>ตรวจช่วงเวลาเผื่อ</h3>
                <Field
                  name="เวลาเผื่อที่ต้องการ"
                  unit="s"
                  min={0}
                  max={5}
                  value={a.margin}
                  set={(margin) => change({ margin })}
                />
                <p>
                  เปรียบเทียบเวลาที่ R2 จะสั่งตัดกับเวลาที่เบรกเกอร์หลักควรเปิดเสร็จ
                  หากกระแสเริ่มต้นคงเดิม
                </p>
                <div className="sg-reading">
                  Δt = t₂ − (t₁ + tCB₁)
                  <br />
                  {run.margin.gap === null
                    ? "—"
                    : num(run.margin.t2) +
                      " − (" +
                      num(run.margin.t1) +
                      " + " +
                      num(a.primary.breaker / 1000) +
                      ") = " +
                      num(run.margin.gap) +
                      " s"}
                </div>
                <strong className={run.margin.pass ? "sg-state" : "sg-limit"}>
                  {run.margin.pass === null
                    ? "ประเมินไม่ได้ เพราะมีรีเลย์ที่ไม่ถึงเกณฑ์"
                    : run.margin.pass
                      ? "เวลาเผื่อถึงเกณฑ์ที่ตั้งไว้"
                      : "เวลาเผื่อน้อยกว่าเกณฑ์ที่ตั้งไว้"}
                </strong>
                <p>
                  ผลนี้ใช้กับจุดฟอลต์และค่าตั้งที่เลือกเท่านั้น หลังเปิดวงจรแต่ละครั้ง
                  โปรแกรมจะคำนวณกระแสใหม่ ตรวจลำดับที่เกิดขึ้นจริงด้านบนประกอบด้วย
                </p>
                <h3>ลองให้เบรกเกอร์หลักขัดข้อง</h3>
                <p>
                  เลือกระบบฝึกรีเลย์ 3 บัส ฟอลต์ที่ B3 แล้วเปิดตัวเลือกจำลองเบรกเกอร์ R1
                  ขัดข้อง ลองทำนายว่า R2 จะเปิดเมื่อใด และมีบัสใดบ้างที่ขาดไฟเพิ่ม จากนั้นลองลด
                  TMS ของ R2 จนสั่งตัดก่อน R1
                </p>
                <button className="chip" onClick={demo}>
                  เริ่มแบบฝึกเบรกเกอร์
                </button>
              </div>
            </div>
          )}
        </>
      )}
      <details className="sg-notes panel">
        <summary>แบบจำลองฟอลต์และข้อจำกัดของระบบป้องกัน</summary>
        <ol>
          <li>
            ใช้แรงดันและกำลังจาก AC power flow ก่อนฟอลต์
            แทนเครื่องกำเนิดด้วยแรงดันภายในหลัง X₁″ และตรึงโหลดเป็นอิมพีแดนซ์ที่จุดเดินเครื่องเดิม
            แก้โครงข่ายลำดับ 0, 1, 2 เพื่อหากระแสฟอลต์และแปลงกลับเป็นเฟส a, b, c
          </li>
          <li>
            ใช้หม้อแปลง Yg–Yg ไม่มีการเลื่อนเฟสและ Z₀ = Z₁ เครื่องกำเนิดทุกตัวมีทางลงดินผ่าน
            j(X₀ + 3Xn) สายส่งใช้ Z₂ = Z₁ และตัวคูณ Z₀ ที่ปรับได้ ชันต์ โหลด
            และการประจุสายรวมในลำดับบวกและลบเท่านั้น
          </li>
          <li>
            กระแสเป็น pu บนฐาน 100 MVA แสดง kA เมื่อทราบ kV ตาม Iฐาน = 100/(√3 ×
            kV) ผลของระบบ IEEE ขึ้นกับพารามิเตอร์ลำดับและการต่อลงดินที่สมมติขึ้น
          </li>
          <li>
            ใช้รีเลย์กระแสเกินแบบไม่กำหนดทิศทาง สะสมสัดส่วนเวลา Δt/t(I) จนถึง 1
            และรีเซ็ตทันทีเมื่อกระแสต่ำกว่าหรือเท่ากับเกณฑ์เริ่มทำงาน คำสั่งที่ส่งแล้วจะคงอยู่
            เบรกเกอร์ขัดข้องหมายถึงยังต่อวงจรอยู่เมื่อครบเวลาเปิด
          </li>
          <li>
            การจำลองใช้กระแสลัดวงจร RMS คงที่ในแต่ละช่วง เริ่มนับเวลาตอนฟอลต์
            ละเลยการลดทอนกระแส องค์ประกอบ DC การอิ่มตัวของ CT และพลวัตโรเตอร์
            ผังเดิมคงอยู่หลังจบเหตุการณ์ ใช้สำหรับการศึกษาเท่านั้น
          </li>
        </ol>
      </details>
    </div>
  );
}
