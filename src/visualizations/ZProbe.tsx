import { useState } from "react";
import { type Complex, mul, add, c } from "../math/complex";
import { type Matrix } from "../math/matrix";
import { Mat, Table, rect, phase } from "./NetworkDiagrams";

export function ZProbe({ Z, Y, I }: { Z: Matrix; Y: Matrix; I: Complex[] }) {
  const [z, mode] = useState(true);
  const [[i, k], pick] = useState<[number, number]>([
    Z.length - 1,
    Z.length - 1,
  ]);
  const name = z ? "Z" : "Y",
    A = z ? Z : Y;
  const parts = Z[i].map((u, j) => mul(u, I[j]));
  return (
    <>
      <div className="ad-tabs">
        <button className="chip" aria-pressed={z} onClick={() => mode(true)}>
          Zbus · ฉีดกระแส
        </button>
        <button className="chip" aria-pressed={!z} onClick={() => mode(false)}>
          Ybus · ป้อนแรงดัน
        </button>
      </div>
      <Mat
        title={name + "bus · เลือกช่องเพื่อวัด · pu"}
        symbol={name}
        a={A}
        marked={[i, k]}
        pick={(i, j) => pick([i, j])}
      />
      <div className="ad-inspect" aria-live="polite">
        <b>
          {name}
          {i + 1}
          {k + 1} = {rect(A[i][k])} pu
        </b>{" "}
        · {i === k ? (z ? "Driving point" : "Self") : z ? "Transfer" : "Mutual"}
        <div>
          {z ? "ฉีด I" : "กำหนด V"}
          {k + 1} = 1∠0° pu · {z ? "บัสอื่นไม่มีการฉีดกระแส" : "ตรึงแรงดันบัสอื่นเป็นศูนย์"}
        </div>
        <div>
          {z ? "V" : "I"}
          {i + 1} = {phase(A[i][k])} pu
        </div>
      </div>
      <Table
        title={"ทดสอบคอลัมน์ " + (k + 1) + " แยกจากแหล่งจ่ายจริง · pu"}
        heads={["บัส", "ฉีด I = 1 → V", "ให้ V = 1 → I"]}
        rows={Z.map((r, h) => [h + 1, rect(r[k]), rect(Y[h][k])])}
      />
      <details>
        <summary>แยกพจน์แรงดันจริงที่บัส {i + 1}</summary>
        <Table
          title={"แถว " + (i + 1) + " ของ Zbus × กระแสที่ตั้งไว้ · pu"}
          heads={["บัส j", "Zij", "Ij", "Zij Ij"]}
          rows={parts.map((p, j) => [
            j + 1,
            rect(Z[i][j]),
            rect(I[j]),
            rect(p),
          ])}
        />
        <div>
          V{i + 1} = {phase(parts.reduce(add, c(0)))} pu
        </div>
      </details>
      <small>
        การสลับโหมดเปลี่ยนเงื่อนไขทดสอบเฉพาะตารางนี้
        คำตอบระบบเต็มด้านล่างใช้กระแสจากแผงตั้งค่า
      </small>
    </>
  );
}
