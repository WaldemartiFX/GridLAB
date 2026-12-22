import { useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Download,
  Printer,
  FileText,
  Table2,
} from "lucide-react";
import {
  type Table,
  type Analysis,
  display,
  compare,
  eventComparison,
} from "../../simulations/scenarioResults";
import {
  type Book,
  type Scenario,
  liveName,
  sameGrid,
} from "../../simulations/workbook";
import { comparisonCsv, report, download, type Pair } from "./report";

export function ResultTable({ table }: { table: Table }) {
  return (
    <>
      <h3>{table.title}</h3>
      {table.rows.length ? (
        <div
          className="sg-wide"
          role="region"
          aria-label={table.title}
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {table.head.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, n) => (
                <tr key={n}>
                  <th scope="row">{display(row[0])}</th>
                  {row.slice(1).map((x, i) => (
                    <td key={i}>{display(x)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>ไม่มีข้อมูลที่ต่างกันในรายการนี้</p>
      )}
    </>
  );
}
function Voltages({ table }: { table: Table }) {
  const rows = table.rows;
  const [selected, point] = useState(0),
    i = Math.min(selected, rows.length - 1);
  const ys = rows
    .flatMap((r) => r.slice(1, 3))
    .filter((v): v is number => typeof v === "number");
  if (!ys.length) return null;
  const lo = Math.min(0.94, ...ys) - 0.01,
    hi = Math.max(1.06, ...ys) + 0.01;
  const x = (n: number) =>
    72 + 640 * (rows.length < 2 ? 0.5 : n / (rows.length - 1));
  const y = (v: number) => 18 + ((hi - v) / (hi - lo)) * 148;
  const path = (j: number) =>
    rows
      .map((r, n) =>
        r[j] == null
          ? ""
          : (typeof rows[n - 1]?.[j] === "number" ? "L" : "M") +
            x(n) +
            " " +
            y(r[j] as number),
      )
      .join(" ");
  return (
    <div className="wb-chart">
      <div className="sg-flex">
        <strong>แรงดันรายบัส (pu)</strong>
        <div className="sg-row">
          <span>━ A</span>
          <span>┄ B</span>
        </div>
      </div>
      <svg
        viewBox="0 0 740 203"
        role="img"
        aria-label="เปรียบเทียบแรงดันบัสของสองสถานการณ์ แถบสีคือช่วง 0.95 ถึง 1.05 pu"
        onPointerMove={(e) => {
          const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            e.currentTarget.getScreenCTM()!.inverse(),
          );
          point(
            Math.max(
              0,
              Math.min(
                rows.length - 1,
                Math.round(((pt.x - 72) / 640) * (rows.length - 1)),
              ),
            ),
          );
        }}
      >
        <rect
          x={72}
          y={y(1.05)}
          width={640}
          height={y(0.95) - y(1.05)}
          fill="#104050"
        />
        {[hi, 1, lo].map((v) => (
          <g key={v}>
            <line x1="72" x2="712" y1={y(v)} y2={y(v)} stroke="#40627b" />
            <text x="61" textAnchor="end" y={y(v) + 5}>
              {v.toFixed(2)}
            </text>
          </g>
        ))}
        {rows.map((r, k) =>
          k % Math.max(1, Math.ceil(rows.length / 8)) ? null : (
            <text key={k} x={x(k)} y={193} textAnchor="middle">
              {r[0]}
            </text>
          ),
        )}
        <line
          x1={x(i)}
          x2={x(i)}
          y1="13"
          y2="173"
          stroke="#cce1fd"
          strokeDasharray="3 5"
        />
        {[1, 2].map((j) => (
          <g key={j} stroke={j === 1 ? "#64f1cb" : "#ffca76"}>
            <path
              d={path(j)}
              fill="none"
              strokeWidth={3}
              strokeDasharray={j === 2 ? "8 6" : undefined}
            />
            {rows.map(
              (r, n) =>
                typeof r[j] === "number" && (
                  <circle
                    key={n}
                    cx={x(n)}
                    cy={y(r[j])}
                    r={i === n ? 5 : rows.length <= 20 ? 3 : 1.6}
                    fill={j === 1 ? "#64f1cb" : "#ffca76"}
                  />
                ),
            )}
          </g>
        ))}
      </svg>
      <div className="sg-flex">
        <label>
          เลือกบัส{" "}
          <select
            aria-label="เลือกบัสบนกราฟ"
            value={i}
            onChange={(e) => point(+e.target.value)}
          >
            {rows.map((r, k) => (
              <option key={k} value={k}>
                {r[0]}
              </option>
            ))}
          </select>
        </label>
        <div className="sg-row">
          <span>A {display(rows[i][1])}</span>
          <span>B {display(rows[i][2])}</span>
          <b>ΔV {display(rows[i][3])} pu</b>
        </div>
      </div>
    </div>
  );
}
function Result({ s }: { s: Analysis }) {
  if (s.problem)
    return (
      <div role="status" className="wb-error">
        {s.problem}
      </div>
    );
  return (
    <>
      <div>
        ลู่เข้า · {s.r!.iterations} รอบ · {s.r!.warnings.length} คำเตือน
      </div>
      <div>
        แรงดันต่ำสุด B{s.lowest?.id} · {display(s.lowest?.v)} pu
      </div>
      <div>
        ทราบพิกัด {s.rated}/{s.active} สาขาที่ต่ออยู่
      </div>
      {s.grid.protection && (
        <div>
          {s.faultStatus}{" "}
          {s.fault?.cleared != null && "· " + display(s.fault.cleared) + " s"}
        </div>
      )}
      {!!s.r!.warnings.length && (
        <details>
          <summary>ดูคำเตือน</summary>
          {s.r!.warnings.map((msg, k) => (
            <p key={k}>{msg}</p>
          ))}
        </details>
      )}
    </>
  );
}
function Exports({ book, pair }: { book: Book; pair: Pair }) {
  const [include, setInclude] = useState(true);
  const [page, preview] = useState<string>();
  const [ready, allow] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const build = () => report(book, pair, include);
  return (
    <div className="wb-export">
      <div className="sg-flex">
        <h3>รายงานผลการทดลอง</h3>
        <label className="sg-check">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => {
              setInclude(e.target.checked);
              preview(undefined);
            }}
          />{" "}
          รวมกรณีอื่นที่บันทึกไว้ด้วย
        </label>
      </div>
      <p>
        รายงานใช้คู่ A และ B ที่เลือกอยู่ พร้อมค่าตั้งและผลคำนวณ เปิดไฟล์ HTML
        ได้โดยไม่ต้องเชื่อมต่ออินเทอร์เน็ต
      </p>
      <div className="sg-row">
        <button
          className="chip on"
          onClick={() =>
            download(book.name + "-report.html", "text/html", page ?? build())
          }
        >
          <Download size={15} /> รายงาน HTML
        </button>
        <button
          className="chip"
          onClick={() =>
            download(
              book.name + "-compare.csv",
              "text/csv",
              comparisonCsv(book, pair),
            )
          }
        >
          <Table2 size={15} /> CSV เปรียบเทียบ
        </button>
        <button
          className="chip"
          aria-expanded={!!page}
          onClick={() => {
            allow(false);
            preview(page ? undefined : build());
          }}
        >
          <FileText size={15} />
          {page ? "ปิดตัวอย่าง" : "ตัวอย่างก่อนพิมพ์"}
        </button>
        {page && (
          <button
            className="chip"
            disabled={!ready}
            onClick={() => frame.current?.contentWindow?.print()}
          >
            <Printer size={15} /> พิมพ์ / บันทึก PDF
          </button>
        )}
      </div>
      {page && (
        <iframe
          title="ตัวอย่างรายงาน"
          ref={frame}
          srcDoc={page}
          sandbox="allow-same-origin allow-modals"
          onLoad={() => allow(true)}
        />
      )}
    </div>
  );
}
type Props = {
  book: Book;
  pair: Pair;
  update: (book: Book) => void;
  restore: (s: Scenario, solve?: boolean) => void;
};
export function ComparisonView({ book, pair, update, restore }: Props) {
  const { a, b, left, right } = pair;
  const out = useMemo(() => compare(left, right), [left, right]);
  const tabs = [out.summary, out.changes, out.buses, out.branches];
  if (left.grid.protection || right.grid.protection)
    tabs.push(eventComparison(left, right));
  const [active, tab] = useState(0);
  const k = Math.min(active, tabs.length - 1);
  const card = (key: "a" | "b", s: Scenario, r: Analysis) => (
    <div className="wb-side">
      <label>
        {key === "a" ? "A · กรณีอ้างอิง" : "B · กรณีเปรียบเทียบ"}
        <select
          aria-label={key === "a" ? "กรณี A" : "กรณี B"}
          value={s.id}
          onChange={(e) => {
            const id = +e.target.value;
            if (key === "a")
              update({ ...book, a: id, b: id === book.b ? book.a : book.b });
            else update({ ...book, b: id });
          }}
        >
          {key === "b" && <option value={0}>{liveName} · อัปเดตตามผัง</option>}
          {book.cases.map((c) => (
            <option
              key={c.id}
              value={c.id}
              disabled={key === "b" && c.id === book.a}
            >
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <Result s={r} />
      {s.note && <p className="wb-note">{s.note}</p>}
      <div className="sg-row">
        <button className="wb-link" onClick={() => restore(s)}>
          เปิด {key.toUpperCase()} บนผัง
        </button>
        {r.sweep.rows.length > 0 && (
          <button className="wb-link" onClick={() => restore(s, true)}>
            ดูวิธีคำนวณ {key.toUpperCase()}
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div className="panel sg-report wb-compare">
      <div className="sg-flex">
        <h2>เปรียบเทียบสถานการณ์</h2>
        <button
          className="chip"
          disabled={!book.b}
          onClick={() => update({ ...book, a: book.b, b: book.a })}
        >
          <ArrowLeftRight size={15} /> สลับ A กับ B
        </button>
      </div>
      <div className="wb-pair">
        {card("a", a, left)}
        {card("b", b, right)}
      </div>
      {sameGrid(a, b) && (
        <p>
          ทั้งสองกรณีใช้ผังและค่าตั้งเดียวกัน ลองปรับโหลดหรือปลดสายหนึ่งสาขา แล้วเปรียบเทียบอีกครั้ง
        </p>
      )}
      <div className="wb-metrics">
        {[
          2,
          3,
          ...(left.grid.protection || right.grid.protection ? [13] : [5]),
        ].map((row, i) => {
          const v = out.summary.rows[row]?.[3];
          return (
            <div key={i}>
              <small>
                {
                  [
                    "Δ กำลังสูญเสีย",
                    "Δ แรงดันต่ำสุด",
                    row === 13 ? "Δ เวลาแยกฟอลต์" : "Δ ภาระสูงสุด",
                  ][i]
                }
              </small>
              <div>
                <b>
                  {typeof v === "number" && v > 0 ? "+" : ""}
                  {display(v)}
                </b>{" "}
                {["MW", "pu", row === 13 ? "s" : "จุดร้อยละ"][i]}
              </div>
            </div>
          );
        })}
      </div>
      <p>
        ผลต่าง = B − A · เครื่องหมาย — แสดงเมื่อไม่ระบุหรือไม่มีผลที่เทียบได้ แถบสีในกราฟคือช่วง
        0.95–1.05 pu
      </p>
      {out.warnings.map((w) => (
        <p className="wb-error" key={w}>
          {w}
        </p>
      ))}
      <Voltages table={out.buses} />
      <div className="sg-row wb-tabs">
        {tabs.map((t, i) => (
          <button
            key={i}
            className={"chip" + (i === k ? " on" : "")}
            aria-pressed={i === k}
            onClick={() => tab(i)}
          >
            {
              [
                "ภาพรวม",
                "ค่าที่เปลี่ยน (" + out.changes.rows.length + ")",
                "แรงดันบัส",
                "สายและหม้อแปลง",
                "ระบบป้องกัน",
              ][i]
            }
          </button>
        ))}
      </div>
      <ResultTable table={tabs[k]} />
      <Exports
        key={JSON.stringify([
          book.name,
          book.objective,
          book.author,
          book.conclusion,
          book.a,
          book.b,
          book.cases.map((c) => [c.name, c.note, c.time]),
        ])}
        book={book}
        pair={pair}
      />
    </div>
  );
}
