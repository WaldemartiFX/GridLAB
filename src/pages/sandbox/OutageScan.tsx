import { useEffect, useState } from "react";
import { branchId } from "../../simulations/relay";
import { trial, type Scenario } from "../../simulations/workbook";
import { type Outage, outage } from "../../simulations/gridStudy";
import { display } from "../../simulations/scenarioResults";
import { csv } from "../../components/LabShell";

const header = [
  "ปลด",
  "บัส",
  "V ต่ำสุด (pu)",
  "สูญเสีย (MW)",
  "ภาระสูงสุด (%)",
  "เกินพิกัด",
  "ไม่ทราบพิกัด",
  "แรงดันนอกเกณฑ์",
  "สถานะ",
];
const row = (r: Outage) => [
  r.id,
  r.lowBus ? "B" + r.lowBus : "",
  r.minimum,
  r.loss,
  r.loading,
  r.over,
  r.unknown,
  r.badVoltage,
  r.problem || "ลู่เข้า",
];
export function OutageScan({
  a,
  save,
}: {
  a: Scenario;
  save: (s: Scenario) => void;
}) {
  const targets = a.grid.branches.filter((e) => e.on);
  const [rows, results] = useState<Outage[]>([]),
    [running, run] = useState(false);
  const [error, warn] = useState("");
  useEffect(() => {
    if (!running) return;
    if (rows.length === targets.length) {
      run(false);
      return;
    }
    // Yield between independent AC solves, including when the app runs from file://.
    const timer = setTimeout(() => {
      const r = outage(a, branchId(targets[rows.length]));
      results((list) => [...list, r]);
    }, 0);
    return () => clearTimeout(timer);
  }, [running, rows, a]);
  const failures = rows.filter((r) => r.problem).length;
  return (
    <div className="wb-scan">
      <h3>ตรวจ N−1 ครบทุกสาขาที่ต่ออยู่</h3>
      <p>
        ปลดสายหรือหม้อแปลงครั้งละหนึ่งสาขาจากกรณี A ที่โหลดเดิม 100% คืนสาขาก่อนทดลองตัวถัดไป
        แล้วเลือกผลที่ต้องการเก็บเป็น B
      </p>
      <div className="sg-row">
        <button
          className="chip"
          disabled={!targets.length}
          onClick={() => {
            if (!running) {
              results([]);
              warn("");
            }
            run(!running);
          }}
        >
          {running ? "หยุดตรวจ" : "ตรวจ N−1 ทุกสาขา"}
        </button>
        <span role="status">
          {rows.length} / {targets.length} สาขา · หาคำตอบไม่ได้ {failures} กรณี
        </span>
        {!!rows.length && (
          <button
            className="chip"
            onClick={() =>
              csv("n-1", [
                header,
                ...rows.map((r) => row(r).map((v) => v ?? "")),
              ])
            }
          >
            CSV ผล N−1
          </button>
        )}
      </div>
      {error && (
        <p className="wb-error" role="alert">
          {error}
        </p>
      )}
      {!!rows.length && (
        <div
          className="sg-wide"
          tabIndex={0}
          role="region"
          aria-label="ผลการตรวจ N−1"
        >
          <table>
            <thead>
              <tr>
                {header.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className={
                    r.problem || r.over || r.badVoltage ? "wb-error" : ""
                  }
                >
                  <th>
                    <button
                      className="wb-link"
                      title={r.endpoints}
                      onClick={() => {
                        try {
                          warn("");
                          save(trial(a, 100, r.id));
                        } catch (e) {
                          warn((e as Error).message);
                        }
                      }}
                    >
                      {r.id} → B
                    </button>
                  </th>
                  {row(r)
                    .slice(1)
                    .map((v, k) => (
                      <td key={k}>{display(v)}</td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
