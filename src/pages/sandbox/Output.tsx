import { useState } from "react";
import { AlertTriangle, Download, ArrowRight, Activity } from "lucide-react";
import { csv } from "../../components/LabShell";
import type { Choice, Project, Solution } from "../../simulations/gridProject";
import { code, fmt } from "./editor";

export function Output({
  p,
  result,
  onPick,
}: {
  p: Project;
  result: Solution;
  onPick: (c: Choice) => void;
}) {
  const [lines, view] = useState(false);
  const busHead = [
    "บัส",
    "ชนิด",
    "V (pu)",
    "มุม (°)",
    "V (kV)",
    "ผลิต (MW)",
    "ผลิต (Mvar)",
    "โหลด (MW)",
    "โหลด (Mvar)",
    "ชันต์จ่าย (Mvar)",
  ];
  const lineHead = [
    "สาขา",
    "จาก",
    "ถึง",
    "P จาก (MW)",
    "Q จาก (Mvar)",
    "P ถึง (MW)",
    "Q ถึง (Mvar)",
    "สูญเสีย (MW)",
    "ภาระ (%)",
  ];
  const busRows = p.buses.map((b) => {
    const s = result.buses.find((n) => n.id === b.id)!;
    return {
      c: { kind: "bus", id: b.id } as Choice,
      alert: s.alert,
      values: [
        "B" + b.id,
        s.kind,
        s.v,
        s.angle,
        s.kv ?? "—",
        s.mw,
        s.mvar,
        b.load?.mw ?? 0,
        b.load?.mvar ?? 0,
        (b.shunt ?? 0) * s.v ** 2,
      ],
    };
  });
  const lineRows = p.branches.map((e, i) => {
    const f = result.lines[i],
      c = { kind: e.type, id: e.id };
    return {
      c,
      alert: f.over,
      values: [
        code(c) + (e.on ? "" : " OPEN"),
        "B" + e.from,
        "B" + e.to,
        f.from,
        f.qFrom,
        f.to,
        f.qTo,
        f.loss,
        f.loading ?? "—",
      ],
    };
  });
  const heads = lines ? lineHead : busHead;
  const rows = lines ? lineRows : busRows;
  return (
    <>
      {!!result.warnings.length && (
        <div role="status" className="sg-alert">
          <AlertTriangle size={18} />
          <div role="region" tabIndex={0} aria-label="รายการคำเตือนของระบบ">
            {result.warnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        </div>
      )}
      <div className="sg-stats panel">
        {[
          ["กำลังผลิตรวม", fmt(result.generation), "MW"],
          ["โหลดรวม", fmt(result.demand), "MW"],
          ["กำลังสูญเสีย", fmt(result.loss, 3), "MW"],
          [
            "แรงดันต่ำสุด",
            Math.min(...result.buses.map((b) => b.v)).toFixed(4),
            "pu",
          ],
        ].map(([t, n, u]) => (
          <div key={t}>
            <small>{t}</small>
            <div>
              <b>{n}</b> {u}
            </div>
          </div>
        ))}
      </div>
      <div className="sg-report panel">
        <div className="sg-flex">
          <h2>
            <Activity size={19} /> ผลการคำนวณ
          </h2>
          <div className="sg-row">
            <button
              className={"chip" + (!lines ? " on" : "")}
              aria-pressed={!lines}
              onClick={() => view(false)}
            >
              บัส
            </button>
            <button
              className={"chip" + (lines ? " on" : "")}
              aria-pressed={lines}
              onClick={() => view(true)}
            >
              สาขา
            </button>
            <button
              className="chip"
              onClick={() =>
                csv(lines ? "branches" : "buses", [
                  heads,
                  ...rows.map((r) => r.values),
                ])
              }
            >
              <Download size={15} />
              CSV
            </button>
          </div>
        </div>
        <div
          className="sg-wide"
          tabIndex={0}
          role="region"
          aria-label="ผลการคำนวณที่เลื่อนดูได้"
        >
          <table
            aria-label={lines ? "กำลังไฟฟ้าของสาขา" : "แรงดันและกำลังไฟฟ้าของบัส"}
          >
            <thead>
              <tr>
                {heads.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={code(r.c)} className={r.alert ? "sg-limit" : ""}>
                  <th scope="row">
                    <button onClick={() => onPick(r.c)}>
                      {r.alert && <AlertTriangle size={14} />}
                      {r.values[0]}
                      <ArrowRight size={14} />
                    </button>
                  </th>
                  {r.values.slice(1).map((v, i) => (
                    <td key={i}>{typeof v === "number" ? fmt(v, 4) : v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {lines
            ? "ค่าบวกหมายถึงกำลังที่ไหลจากบัสเข้าสู่สาขาที่ปลายนั้น ภาระคิดจากค่า MVA ที่มากกว่าของสองปลายเทียบกับพิกัด"
            : "เลือกหมายเลขบัสในตารางเพื่อแก้ไข แรงดันแสดงเป็นค่า RMS ระหว่างสาย มุมอ้างอิงกับบัส Slack"}
        </p>
        <p className="sg-diagnostics">
          Newton–Raphson · {result.iterations} รอบในการแก้ครั้งสุดท้าย ·
          ค่าคลาดเคลื่อนสูงสุด {result.err.toExponential(2)} pu · ผลต่างสมดุลกำลัง{" "}
          {result.residual.toExponential(2)} MVA
        </p>
      </div>
    </>
  );
}
export function Notes() {
  return (
    <details className="sg-notes panel">
      <summary>วิธีทดลอง สมการ และขอบเขตของแบบจำลอง</summary>
      <ol>
        <li>
          เริ่มจากระบบ 6 บัส เลือกโหลด D5 แล้วปรับกำลังไฟฟ้าจริงจาก 80 เป็น 120 MW
          สังเกตแรงดันที่ B5 และกำลังสูญเสียรวม ลองปลดสายส่ง L4 แล้วเทียบภาระของสายที่เหลือ
        </li>
        <li>
          ในโหมดเลือก ลากบัสพร้อมอุปกรณ์ที่ต่ออยู่ หรือใช้แป้นลูกศรเมื่อโฟกัสที่บัส
          ลากเครื่องกำเนิดไฟฟ้าหรือโหลดไปยังบัสใหม่เพื่อย้ายจุดเชื่อมต่อ ใช้ Esc เพื่อยกเลิกเครื่องมือ
          หรือ Ctrl / ⌘ + Z เพื่อย้อนกลับ
        </li>
        <li>
          เพิ่มบัสได้สูงสุด 120 บัส 240 สาขา แต่ละบัสมีเครื่องกำเนิดไฟฟ้าและโหลดได้อย่างละหนึ่งชุด
          ถ้าลบเครื่องอ้างอิง ระบบจะเลือกเครื่องแรกที่เหลือเป็น Slack
        </li>
        <li>
          แบบจำลองสามเฟสสมดุลในสภาวะคงตัว ฐาน 100 MVA ทุกค่า R, X, B เป็น pu
          บนฐานของระบบ ระดับแรงดันฐานต้องเท่ากันเมื่อเชื่อมด้วยสายส่ง การเปลี่ยน kV
          ไม่แปลงอิมพีแดนซ์ที่ป้อนในหน่วย pu
        </li>
        <li>
          สายส่งใช้แบบจำลอง π มี jB/2 ที่แต่ละปลาย หม้อแปลงใช้แรงดันด้านต้นทางหลังคูณแท็ป t
          โดยกระแสในกิ่งอนุกรม I = (tVᵢ − Vⱼ)/(R + jX) และกระแสเข้าด้านต้นทางเท่ากับ tI
          แท็ป 1 หมายถึงอัตราส่วนตามแรงดันฐานทั้งสองด้าน
        </li>
        <li>
          แก้สมการ Sᵢ = Vᵢ (Σ YᵢⱼVⱼ)* โดยให้ผลต่างกำลังสูงสุดไม่เกิน 10⁻⁹ pu บัส PV
          ที่ถึงขีดจำกัด Q จะเปลี่ยนเป็น PQ แล้วแก้ใหม่ สำหรับบัส Slack จะแจ้งเตือนเมื่อเกินขีดจำกัด
        </li>
        <li>
          ลูกศรแสดงทิศทาง P และตัวเลขแสดง MW ด้านที่จ่ายเข้าสู่สาขา สัญลักษณ์ ↔
          ใช้เมื่อทั้งสองด้านจ่ายกำลังให้ความสูญเสียในสาขา ความเร็วภาพเพิ่มตามขนาดกำลังจนถึง 400
          MW เป็นภาพประกอบการอ่านค่า ผลการคำนวณไม่ขึ้นกับความเร็วภาพ
        </li>
        <li>
          เกณฑ์เตือนแรงดัน 0.95–1.05 pu และพิกัดอุปกรณ์เป็นค่าประกอบการเรียน ระบบ 6
          บัสเป็นตัวอย่างที่สร้างขึ้น ระบบ 4 บัสใช้ข้อมูลเดียวกับ{" "}
          <a href="#lab/nrflow">บท 9 การคำนวณการไหลของกำลังไฟฟ้า</a>{" "}
          โหมดนี้ไม่คำนวณเวลาทำงานของรีเลย์ ให้ใช้โหมดฟอลต์และรีเลย์แทน
          ส่วนเสถียรภาพชั่วครู่ศึกษาได้ในบทที่ 16
        </li>
      </ol>
    </details>
  );
}
