import { useState, useMemo, useRef, useEffect, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ListOrdered,
  X,
  CheckCircle2,
  GitCompareArrows,
} from "lucide-react";
import { csv } from "../../components/LabShell";
import { type Complex, add, c, mul, mag, arg } from "../../math/complex";
import { jacobian } from "../../simulations/powerFlow";
import { zbus } from "../../simulations/gridStudy";
import {
  type Project,
  type Choice,
  type Solution,
  type Frame,
  type Trace,
} from "../../simulations/gridProject";
import { source, title, type Study } from "../../simulations/studyCases";
import {
  original,
  comparison,
  contributions,
  busState,
  derivative,
  mapping,
} from "../../simulations/solverGuide";
import "./solver.css";

function num(x: number, n = 6) {
  if (!x) return "0";
  return Math.abs(x) < 1e-4 ? x.toExponential(3) : String(+x.toFixed(n));
}
const z = (a: Complex) =>
  num(a.re) + (a.im < 0 ? " − j" : " + j") + num(Math.abs(a.im));
const polar = (v: Complex) => num(mag(v)) + " ∠ " + num(arg(v)!) + "°";
function sheet(label: string, cols: string[], rows: ReactNode[][]) {
  return (
    <div className="sg-wide" tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label}>
        <thead>
          <tr>
            {cols.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, k) => (
            <tr key={k}>
              <th scope="row">{row[0]}</th>
              {row.slice(1).map((x, i) => (
                <td key={i}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Comparison({
  study,
  result,
  unchanged,
}: {
  study: Study;
  result: Solution;
  unchanged: boolean;
}) {
  const ref = comparison(study, result),
    slack = ref.rows.find((b) => b.id === ref.slack)!;
  const same =
    unchanged &&
    ref.vmax < 1e-7 &&
    ref.amax !== null &&
    ref.amax < 1e-5 &&
    Math.abs(result.loss - ref.loss) < 1e-5;
  return (
    <details className="sg-compare">
      <summary>
        <GitCompareArrows size={17} /> เทียบคำตอบ ·{" "}
        {same ? "ตรงกับค่าอ้างอิง" : unchanged ? "ตรวจผลต่าง" : "ปรับระบบแล้ว"}
      </summary>
      <p>
        ค่าอ้างอิงคำนวณแยกจากข้อมูลตั้งต้นด้วยสมการกระแสที่บัสในพิกัดฉาก
        ผลต่างคิดจากค่าปัจจุบันลบค่าอ้างอิง เทียบได้ {ref.compared} บัสตามหมายเลข มุมอ้างอิงที่ B
        {result.buses[0].id}
      </p>
      <div className="sg-deltas">
        <span>
          ผลต่างสูงสุด |ΔV| <b>{num(ref.vmax)} pu</b>
        </span>
        <span>
          ผลต่างสูงสุด |Δδ| <b>{ref.amax === null ? "—" : num(ref.amax) + "°"}</b>
        </span>
        <span>
          กำลังสูญเสียตั้งต้น <b>{num(ref.loss)} MW</b>
        </span>
        <span>
          ผลต่างกำลังสูญเสีย <b>{num(result.loss - ref.loss)} MW</b>
        </span>
      </div>
      <p>
        บัสอ้างอิงเดิม B{ref.slack} ผลิต {num(slack.mw)} MW และ {num(slack.mvar)}{" "}
        Mvar
      </p>
      {sheet(
        "ผลต่างจากกรณีตั้งต้น",
        [
          "บัส",
          "V อ้างอิง (pu)",
          "V ปัจจุบัน",
          "ΔV (pu)",
          "δ อ้างอิง (°)",
          "δ ปัจจุบัน",
          "Δδ (°)",
        ],
        ref.rows.map((b) => [
          "B" + b.id,
          num(b.v),
          b.actual ? num(b.actual.v) : "—",
          b.dv === null ? "—" : num(b.dv),
          b.a === null ? "—" : num(b.a),
          b.actual ? num(b.actual.angle) : "—",
          b.da === null ? "—" : num(b.da),
        ]),
      )}
    </details>
  );
}
export function StudyIntro({
  p,
  study,
  result,
}: {
  p: Project;
  study: Study;
  result?: Solution;
}) {
  const file = source(study),
    unchanged = original(p);
  return (
    <div className="sg-study panel">
      <div className="sg-flex">
        <div className="sg-row">
          <strong>{title(study)}</strong>
          <span>
            {p.buses.length} บัส · {p.branches.length} สาขา ·{" "}
            {p.buses.filter((b) => b.gen).length} เครื่องกำเนิด
          </span>
        </div>
        {file ? (
          <span>
            MATPOWER ·{" "}
            <a
              href={
                "https://github.com/MATPOWER/matpower/blob/master/data/" + file
              }
              target="_blank"
              rel="noreferrer"
            >
              {file}
            </a>
          </span>
        ) : (
          <span>ตัวอย่างสำหรับฝึกคำนวณ</span>
        )}
      </div>
      <p>
        {file
          ? "กรณีตั้งต้นไม่บังคับขีดจำกัด Q · เครื่องหมาย — แทนข้อมูลที่ไม่ระบุ เช่น พิกัดสายหรือแรงดันฐาน"
          : "ลองปรับโหลดที่ " +
            (study === "three"
              ? "B3 แล้วสังเกตมุมแรงดันของบัส PV ที่ B2"
              : "B5 แล้วสังเกตแรงดันทั้งสองด้านของหม้อแปลง T5")}
      </p>
      {result && (
        <Comparison study={study} result={result} unchanged={unchanged} />
      )}
    </div>
  );
}

function ImpedanceView({ Y, ids }: { Y: Trace["Y"]; ids: number[] }) {
  const [visible, show] = useState(false),
    [fixed, fix] = useState(true),
    [at, choose] = useState(0);
  const values = useMemo(() => {
    if (!visible) return null;
    try {
      return { data: zbus(Y, ids, fixed) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [visible, fixed, Y, ids]);
  const out = values?.data;
  const col = out && at < out.ids.length ? at : 0;
  return (
    <details className="sg-full-j" onToggle={(e) => show(e.currentTarget.open)}>
      <summary>คำนวณ Zbus จาก Ybus ของผังนี้</summary>
      <p>
        เลือกบัสที่จะฉีดกระแส 1 pu แล้วแก้ Y ΔV = eⱼ ค่า ΔV ที่แต่ละบัสคือสมาชิกในคอลัมน์ j ของ
        Zbus
      </p>
      <label className="sg-check">
        <input
          type="checkbox"
          checked={fixed}
          onChange={(e) => {
            fix(e.target.checked);
            choose(0);
          }}
        />{" "}
        ตรึงแรงดัน B{ids[0]} (Slack) และตัดแถวกับคอลัมน์นี้ออก
      </label>
      <p>
        เมื่อไม่ตรึง Slack ระบบจะกลับเมทริกซ์เต็มได้เฉพาะเมื่อ Ybus ไม่เอกฐาน
        แบบจำลองนี้ใช้แอดมิตแตนซ์ของผัง AC
        ส่วนการวิเคราะห์ฟอลต์จะรวมอิมพีแดนซ์เครื่องกำเนิดและโหลดที่จุดเดินเครื่องด้วย
      </p>
      {values?.error && (
        <p className="sg-limit" role="alert">
          {values.error}
        </p>
      )}
      {out && (
        <>
          <div className="sg-flex">
            <label>
              ฉีดกระแสที่{" "}
              <select
                aria-label="บัสฉีดกระแส Zbus"
                value={col}
                onChange={(e) => choose(+e.target.value)}
              >
                {out.ids.map((id, i) => (
                  <option key={id} value={i}>
                    B{id}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="chip"
              onClick={() =>
                csv(fixed ? "zbus-reduced" : "zbus", [
                  ["bus_i", "bus_j", "R_pu", "X_pu"],
                  ...out.z.flatMap((row, i) =>
                    row.map((v, j) => [out.ids[i], out.ids[j], v.re, v.im]),
                  ),
                ])
              }
            >
              <Download size={15} /> บันทึก Zbus ทั้งเมทริกซ์
            </button>
          </div>
          <div className="sg-math">
            Z[{out.ids[col]}, {out.ids[col]}] = {z(out.z[col][col])} pu · ‖YZ −
            I‖∞ = {num(out.residual)} · κ∞ = {num(out.condition)}
          </div>
          {sheet(
            "คอลัมน์ของ Zbus",
            ["บัส i", "Z[i, " + out.ids[col] + "] (pu)", "ขนาด ∠ มุม"],
            out.z.map((row, i) => [
              "B" + out.ids[i],
              z(row[col]),
              polar(row[col]),
            ]),
          )}
        </>
      )}
    </details>
  );
}
function Admittance({
  p,
  ids,
  i,
  Y,
}: {
  p: Project;
  ids: number[];
  i: number;
  Y: Trace["Y"];
}) {
  const [col, select] = useState(i);
  const { list, shunt, total } = contributions(p, ids[i], ids[col]);
  return (
    <>
      <div className="sg-flex">
        <h3>รวมแอดมิตแตนซ์ของสาขาที่ต่ออยู่</h3>
        <label>
          คอลัมน์{" "}
          <select
            aria-label="คอลัมน์ Ybus"
            value={col}
            onChange={(e) => select(+e.target.value)}
          >
            {ids.map((id, j) => (
              <option key={j} value={j}>
                B{id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        ให้ y = 1/(R + jX) และ t เป็นแท็ปด้านต้นทาง สำหรับสายส่ง t = 1
        เลือกคอลัมน์เดียวกับแถวเพื่อดูสมาชิกแนวทแยง หรือเลือกบัสข้างเคียงเพื่อดูค่าที่เชื่อมระหว่างบัส
      </p>
      {list.length ? (
        sheet(
          "ส่วนประกอบของแอดมิตแตนซ์",
          ["สาขา", "R + jX", "y (pu)", "t", "B/2", "พจน์", "ค่าที่นำมารวม (pu)"],
          list.map((l) => [
            l.name,
            z(l.z),
            z(l.y),
            num(l.t),
            num(l.half),
            l.expression,
            z(l.value),
          ]),
        )
      ) : (
        <p>ไม่มีสาขาที่ต่อใช้งานระหว่างบัสคู่นี้</p>
      )}
      <div className="sg-math">
        {i === col && (
          <>
            ชันต์ที่บัส = j({num(shunt)}) pu
            <br />
          </>
        )}
        Y[{ids[i]}, {ids[col]}] = {z(total)} pu
      </div>
      <p>สมาชิกที่ไม่เป็นศูนย์ในแถว B{ids[i]} ของ Ybus</p>
      <div className="sg-row">
        {Y[i].map(
          (y, j) =>
            mag(y) > 0 && (
              <button
                key={j}
                className={"chip" + (col === j ? " on" : "")}
                onClick={() => select(j)}
              >
                B{ids[j]} · {z(y)}
              </button>
            ),
        )}
      </div>
      <button
        className="chip sg-matrix-export"
        onClick={() =>
          csv("ybus", [
            ["bus_i", "bus_j", "G_pu", "B_pu"],
            ...Y.flatMap((row, r) =>
              row.map((a, j) => [ids[r], ids[j], a.re, a.im]),
            ),
          ])
        }
      >
        <Download size={15} /> บันทึก Ybus ทั้งเมทริกซ์
      </button>
      <ImpedanceView Y={Y} ids={ids} />
    </>
  );
}
function Injection({
  trace,
  frame,
  i,
}: {
  trace: Trace;
  frame: Frame;
  i: number;
}) {
  const { Y, ids } = trace,
    s = frame.state;
  const currents = Y[i].map((y, j) => mul(y, s.v[j])),
    current = currents.reduce(add, c(0));
  const { dp, dq } = busState(frame, i);
  return (
    <>
      <h3>แทนค่าแรงดันเพื่อหากำลังสุทธิที่ B{ids[i]}</h3>
      <p>
        รอบที่ 0 กำหนดมุมแรงดันทุกบัสเป็นศูนย์ ใช้ขนาดแรงดันที่กำหนดสำหรับ Slack และ PV ส่วนบัส
        PQ เริ่มที่ 1 pu
      </p>
      {sheet(
        "กระแสแต่ละพจน์",
        ["บัส j", "Yᵢⱼ (pu)", "Vⱼ (pu)", "YᵢⱼVⱼ (pu)"],
        Y[i].flatMap((y, j) =>
          mag(y) ? [["B" + ids[j], z(y), polar(s.v[j]), z(currents[j])]] : [],
        ),
      )}
      <div className="sg-math">
        Iᵢ = Σ YᵢⱼVⱼ = {z(current)} pu
        <br />
        Sᵢ = Vᵢ Iᵢ* = ({z(s.v[i])}) × ({z(current)})* = {z(s.S[i])} pu
      </div>
      <p>ผลต่าง = กำลังสุทธิที่กำหนด (ผลิต − โหลด) ลบกำลังสุทธิที่คำนวณได้ บนฐาน 100 MVA</p>
      {sheet(
        "ผลต่างกำลัง",
        ["สมการ", "กำหนด (pu)", "คำนวณ (pu)", "ผลต่าง (pu)"],
        [dp, dq].map((d, k) => {
          const x = k ? s.S[i].im : s.S[i].re;
          return [
            (k ? "Q" : "P") + ids[i],
            d === null ? "—" : num(x + d),
            num(x),
            d === null ? "ไม่ใช้ในเวกเตอร์" : num(d),
          ];
        }),
      )}
      <p>
        {s.kinds[i] === "Slack"
          ? "บัส Slack กำหนดขนาดและมุมแรงดันไว้แล้ว จึงหาทั้ง P และ Q จากคำตอบ"
          : s.kinds[i] === "PV"
            ? "บัส PV กำหนด P และขนาดแรงดันไว้ ใช้ ΔP เพื่อหามุม ส่วน Q คำนวณจากแรงดัน"
            : "บัส PQ กำหนดทั้ง P และ Q จึงใช้ผลต่างทั้งสองค่าเพื่อหามุมและขนาดแรงดัน"}
      </p>
    </>
  );
}
function Jacobian({
  trace,
  frame,
  i,
}: {
  trace: Trace;
  frame: Frame;
  i: number;
}) {
  const { ids, Y } = trace,
    s = frame.state;
  const { rows, cols, indices } = mapping(frame, ids);
  const [pick, set] = useState([
    Math.max(0, indices.indexOf(i)),
    Math.max(0, indices.indexOf(i)),
  ]);
  const row = Math.min(pick[0], rows.length - 1),
    col = Math.min(pick[1], cols.length - 1);
  const J = useMemo(
    () => jacobian(Y, s, frame.relative),
    [Y, s, frame.relative],
  );
  const d = derivative(trace, frame, row, col),
    dx = s.dx;
  const terms = J[row].flatMap(({ re }, j) =>
    re
      ? [
          [
            "Δ" + cols[j],
            num(re),
            dx ? num(dx[j]) : "—",
            dx ? num(re * dx[j]) : "—",
          ],
        ]
      : [],
  );
  const total = dx && J[row].reduce((a, x, j) => a + x.re * dx[j], 0);
  return (
    <>
      <h3>
        จาโคเบียน {rows.length} × {cols.length} และระบบสมการ J Δx = ΔS
      </h3>
      <p>
        เรียงแถวตาม P ของบัสที่ไม่ใช่ Slack แล้วตามด้วย Q ของบัส PQ คอลัมน์แรกเป็นกลุ่มมุม δ
        ในหน่วยเรเดียน ตามด้วย{" "}
        {frame.relative ? "การเปลี่ยนแปลงสัมพัทธ์ ΔV/V" : "การเปลี่ยนขนาดแรงดัน ΔV"}{" "}
        ของบัส PQ
      </p>
      {i === 0 && <p>บัสอ้างอิงไม่มีแถวหรือคอลัมน์ใน J จึงเริ่มแสดงสมการที่ {rows[0]}</p>}
      <div className="sg-row">
        <label>
          แถว J{" "}
          <select
            aria-label="แถว J"
            value={row}
            onChange={(e) => set([+e.target.value, col])}
          >
            {rows.map((x, k) => (
              <option value={k} key={k}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          คอลัมน์ J{" "}
          <select
            aria-label="คอลัมน์ J"
            value={col}
            onChange={(e) => set([row, +e.target.value])}
          >
            {cols.map((x, k) => (
              <option value={k} key={k}>
                Δ{x}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="sg-math">
        i = B{ids[d.i]} · j = B{ids[d.j]}
        <br />
        {d.i === d.j ? (
          <>
            Pᵢ + jQᵢ = {z(d.a)} · Gᵢᵢ + jBᵢᵢ = {z(d.y)} · |Vᵢ| = {num(d.v)}
          </>
        ) : (
          <>W = Vᵢ(YᵢⱼVⱼ)* = {z(d.term)}</>
        )}
        <br />
        J[{rows[row]}, Δ{cols[col]}] = ({d.formula})
        {d.divisor && " / " + num(d.divisor)} = {num(J[row][col].re)}
      </div>
      <p>แสดงพจน์ที่ไม่เป็นศูนย์ในแถว {rows[row]} เลือกคอลัมน์ใดก็ได้เพื่อตรวจสมาชิกแต่ละตัว</p>
      {sheet("สมการจาโคเบียน", ["ตัวแปร", "J", "Δx", "J × Δx"], terms)}
      {rows.length <= 24 && (
        <details className="sg-full-j">
          <summary>ดูจาโคเบียนทั้งเมทริกซ์</summary>
          {sheet(
            "จาโคเบียนทั้งเมทริกซ์",
            ["J", ...cols.map((x) => "Δ" + x)],
            J.map((r, k) => [rows[k], ...r.map((x) => num(x.re))]),
          )}
        </details>
      )}
      {total !== undefined ? (
        <div className="sg-math">
          Σ Jᵣₖ Δxₖ = {num(total)} · Δ{rows[row]} = {num(s.mismatch[row])} pu
        </div>
      ) : (
        <p>รอบนี้ไม่มีการแก้สมการต่อ จึงแสดงเฉพาะจาโคเบียน ณ จุดนี้</p>
      )}
      <button
        className="chip"
        onClick={() =>
          csv("jacobian-" + frame.stage + "-" + frame.iteration, [
            ["J", ...cols.map((c) => "Δ" + c), "mismatch_pu"],
            ...J.map((r, k) => [rows[k], ...r.map((x) => x.re), s.mismatch[k]]),
          ])
        }
      >
        <Download size={15} /> บันทึก J ทั้งเมทริกซ์
      </button>
    </>
  );
}

function Updates({
  trace,
  index,
  i,
}: {
  trace: Trace;
  index: number;
  i: number;
}) {
  const frame = trace.frames[index],
    s = frame.state,
    next = trace.frames[index + 1],
    ids = trace.ids;
  if (frame.switchBus)
    return (
      <div className="sg-math">
        B{frame.switchBus} ถึงขีดจำกัด Q จึงเปลี่ยนจาก PV เป็น PQ
        และเริ่มคำนวณชุดถัดไปจากรอบ 0
      </div>
    );
  if (!next || !s.dx)
    return (
      <>
        <h3>{s.err <= 1e-9 ? "ผลต่างอยู่ในเกณฑ์แล้ว" : "หยุดก่อนลู่เข้า"}</h3>
        <p>ไม่มีการปรับแรงดันต่อ เลือกรอบก่อนหน้าเพื่อดูการแก้ค่า</p>
        {sheet(
          "แรงดันรอบสุดท้าย",
          ["บัส", "ชนิด", "V (pu)", "δ (°)", "P สุทธิ (pu)", "Q สุทธิ (pu)"],
          ids.map((id, j) => [
            "B" + id,
            s.kinds[j],
            num(mag(s.v[j])),
            num(arg(s.v[j])!),
            num(s.S[j].re),
            num(s.S[j].im),
          ]),
        )}
      </>
    );
  const change = busState(frame, i);
  return (
    <>
      <h3>ปรับแรงดันก่อนเริ่มรอบที่ {next.iteration}</h3>
      <p>
        บวกค่ามุมที่แก้ไขหลังแปลงจากเรเดียนเป็นองศา{" "}
        {frame.relative
          ? "สำหรับบัส PQ ให้คูณ ΔV/V ด้วยขนาดแรงดันเดิมก่อนนำไปบวก"
          : "สำหรับบัส PQ ให้บวก ΔV ได้โดยตรง"}{" "}
        ขนาดแรงดันที่บัส PV และแรงดันของ Slack คงเดิม
      </p>
      <div className="sg-math">
        B{ids[i]} · {s.kinds[i]}
        <br />δ ใหม่ = {num(arg(s.v[i])!)} + ({num(change.angleStep)}) ={" "}
        {num(arg(next.state.v[i])!)}°<br />
        |V| ใหม่ = {num(mag(s.v[i]))} + ({num(change.voltageStep)}) ={" "}
        {num(mag(next.state.v[i]))} pu
      </div>
      {sheet(
        "การปรับค่าแรงดัน",
        ["บัส", "ชนิด", "Δδ (°)", "ΔV (pu)", "V เดิม ∠ δ", "V ใหม่ ∠ δ"],
        ids.map((id, j) => {
          const u = busState(frame, j);
          return [
            "B" + id,
            s.kinds[j],
            num(u.angleStep),
            num(u.voltageStep),
            polar(s.v[j]),
            polar(next.state.v[j]),
          ];
        }),
      )}
    </>
  );
}
function Convergence({ frames, index }: { frames: Frame[]; index: number }) {
  const logs = frames.map((f) => Math.log10(Math.max(1e-16, f.state.err)));
  const max = Math.max(0, ...logs),
    min = Math.min(-10, ...logs);
  const x = (k: number) => 12 + (274 * k) / Math.max(1, logs.length - 1),
    y = (v: number) => 10 + (70 * (max - v)) / (max - min);
  return (
    <svg
      viewBox="0 0 380 96"
      role="img"
      aria-label="กราฟลอการิทึมของผลต่างกำลังสูงสุดตามรอบคำนวณ"
    >
      {[max, -9, min].map((v, i) => (
        <g key={i}>
          <line
            x1="8"
            y1={y(v)}
            x2="294"
            y2={y(v)}
            stroke={i === 1 ? "#ffcd7e" : "#395670"}
            strokeDasharray={i === 1 ? "4 4" : ""}
          />
          <text
            x="302"
            y={y(v) + 4}
            fill={i === 1 ? "#ffcd7e" : "#e0ecff"}
            fontSize="12"
          >
            {i === 1 ? "10⁻⁹ pu" : (10 ** v).toExponential(0)}
          </text>
        </g>
      ))}
      <polyline
        fill="none"
        stroke="#60e8cf"
        strokeWidth="2"
        points={logs.map((v, k) => x(k) + "," + y(v)).join(" ")}
      />
      {logs.map((v, k) => (
        <circle
          key={k}
          cx={x(k)}
          cy={y(v)}
          r={k === index ? 5 : 2.7}
          fill={k === index ? "#ffcd7e" : "#60e8cf"}
        />
      ))}
    </svg>
  );
}
function download(trace: Trace) {
  const rows = trace.frames.flatMap((f) =>
    trace.ids.map((id, i) => {
      const s = f.state,
        b = busState(f, i);
      return [
        f.stage,
        f.iteration,
        id,
        s.kinds[i],
        mag(s.v[i]),
        arg(s.v[i])!,
        s.S[i].re,
        s.S[i].im,
        b.dp ?? "",
        b.dq ?? "",
        s.dx ? b.angleStep : "",
        s.dx ? b.voltageStep : "",
        s.err,
        f.switchBus ?? "",
      ];
    }),
  );
  csv("iterations", [
    [
      "stage",
      "iteration",
      "bus",
      "type",
      "V_pu",
      "angle_deg",
      "P_pu",
      "Q_pu",
      "dP_pu",
      "dQ_pu",
      "step_deg",
      "step_V_pu",
      "max_error_pu",
      "switch_bus",
    ],
    ...rows,
  ]);
}
const steps = ["1 · Ybus", "2 · ผลต่างกำลัง", "3 · จาโคเบียน", "4 · ปรับแรงดัน"];
export function Solver({
  p,
  result,
  trace,
  problem,
  sel,
  close,
}: {
  p: Project;
  result?: Solution;
  trace: Trace;
  problem: string;
  sel: Choice | null;
  close: () => void;
}) {
  const { frames, ids, Y } = trace;
  const [index, jump] = useState(0),
    [step, setStep] = useState(0);
  const chosen =
    sel &&
    (sel.kind === "line" || sel.kind === "transformer"
      ? p.branches.find((e) => e.id === sel.id)?.from
      : sel.id);
  const initialBus = chosen ? Math.max(0, ids.indexOf(chosen)) : 1;
  const [i, setBus] = useState(initialBus);
  useEffect(() => setBus(initialBus), [initialBus]);
  const navigation = useRef<HTMLDivElement>(null);
  const scrollToSteps = () =>
    requestAnimationFrame(() =>
      navigation.current?.scrollIntoView({ block: "start" }),
    );
  const frame = frames[index],
    s = frame.state,
    end = frames.length - 1;
  const hot = s.mismatch.findIndex((x) => Math.abs(x) === s.err);
  const update = (k: number) => jump(Math.max(0, Math.min(end, k)));
  const next = () => {
    scrollToSteps();
    if (step < 3) setStep(step + 1);
    else {
      update(index + 1);
      setStep(1);
    }
  };
  return (
    <section className="sg-solver sg-report panel" aria-label="คำนวณทีละขั้น">
      <div className="sg-flex">
        <div>
          <div className="kicker">Step-by-Step Solver</div>
          <h2>
            <ListOrdered size={20} /> Newton–Raphson
          </h2>
        </div>
        <div className="sg-row">
          <button className="chip" onClick={() => download(trace)}>
            <Download size={15} /> CSV ทุกรอบ
          </button>
          <button className="chip" aria-label="ปิดวิธีคำนวณ" onClick={close}>
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="sg-convergence">
        <div aria-live="polite">
          <div className="sg-row">
            <strong>
              {frames[end].stage > 1 ? "ชุด " + frame.stage + " · " : ""}รอบที่{" "}
              {frame.iteration}
            </strong>
            {s.err <= 1e-9 && (
              <span className="sg-row">
                <CheckCircle2 size={15} /> ผ่านเกณฑ์
              </span>
            )}
          </div>
          <span>ผลต่างสูงสุด · Δ{mapping(frame, ids).rows[hot]}</span>
          <b>{s.err.toExponential(4)} pu</b>
          <span>เกณฑ์หยุด ≤ 10⁻⁹ pu · สเกลลอการิทึม</span>
        </div>
        <Convergence frames={frames} index={index} />
      </div>
      <div className="sg-timeline">
        <button
          className="chip"
          disabled={!index}
          onClick={() => update(index - 1)}
        >
          <ChevronLeft size={15} /> รอบก่อน
        </button>
        <input
          type="range"
          aria-label="เลือกรอบคำนวณ"
          min={0}
          max={end}
          value={index}
          disabled={!end}
          onChange={(e) => update(+e.target.value)}
        />
        <button
          className="chip"
          disabled={index === end}
          onClick={() => update(index + 1)}
        >
          รอบถัดไป <ChevronRight size={15} />
        </button>
      </div>
      {problem && (
        <div role="alert" className="sg-alert">
          {problem} · แสดงเฉพาะลำดับการคำนวณที่ทำได้
        </div>
      )}
      {frame.switchBus && (
        <p className="sg-limit">
          B{frame.switchBus} ถึงขีดจำกัด Q ในชุดนี้ ระบบจะเริ่มแก้ใหม่โดยใช้บัส PQ
        </p>
      )}
      <div ref={navigation} className="sg-flex sg-steps">
        <div className="sg-row">
          {steps.map((name, k) => (
            <button
              className={"chip" + (k === step ? " on" : "")}
              aria-pressed={step === k}
              key={k}
              onClick={() => setStep(k)}
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          บัสที่ศึกษา{" "}
          <select
            aria-label="บัสที่ศึกษา"
            value={i}
            onChange={(e) => setBus(+e.target.value)}
          >
            {ids.map((id, k) => (
              <option value={k} key={id}>
                B{id} · {s.kinds[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="sg-walk">
        {step === 0 ? (
          <Admittance p={p} ids={ids} i={i} Y={Y} key={i} />
        ) : step === 1 ? (
          <Injection trace={trace} frame={frame} i={i} />
        ) : step === 2 ? (
          <Jacobian
            key={i + "-" + frame.stage}
            trace={trace}
            frame={frame}
            i={i}
          />
        ) : (
          <Updates trace={trace} index={index} i={i} />
        )}
      </div>
      <div className="sg-flex">
        <button
          className="sg-link"
          onClick={() => {
            jump(0);
            setStep(0);
            scrollToSteps();
          }}
        >
          เริ่มจากรอบแรก
        </button>
        <button
          className="sg-link"
          onClick={() => {
            jump(end);
            setStep(3);
            scrollToSteps();
          }}
        >
          ดูรอบสุดท้าย
        </button>
        <button
          className="chip on"
          disabled={step === 3 && index === end}
          onClick={next}
        >
          {step === 3 ? "ไปรอบถัดไป" : "ขั้นถัดไป"}
          <ChevronRight size={15} />
        </button>
      </div>
      {result && (
        <p>
          ผังด้านบนแสดงคำตอบที่ลู่เข้าแล้ว เมื่อแก้ข้อมูลโครงข่าย ระบบจะคำนวณใหม่และกลับไปที่รอบ 0
        </p>
      )}
    </section>
  );
}
