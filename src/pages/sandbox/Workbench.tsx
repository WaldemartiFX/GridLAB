import { useMemo, useState, type FormEvent } from "react";
import {
  Copy,
  Download,
  FolderOpen,
  Plus,
  Save,
  Trash2,
  FlaskConical,
  BookOpen,
} from "lucide-react";
import { type Library } from "./useBooks";
import {
  type Scenario,
  type Book,
  appendCase,
  createBook,
  nameFor,
  uniqueName,
  withoutCase,
  trial,
  portable,
  encodeBook,
  liveName,
  sameGrid,
} from "../../simulations/workbook";
import { analyze, caption } from "../../simulations/scenarioResults";
import { branchId } from "../../simulations/relay";
import { ComparisonView } from "./ComparisonView";
import { OutageScan } from "./OutageScan";
import { download } from "./report";
import "./workbench.css";

type Props = {
  library: Library;
  live: Scenario;
  restore: (s: Scenario, solve?: boolean) => void;
  load: () => void;
  edit: () => void;
};
function Confirm({
  label,
  subject,
  remove,
}: {
  label: string;
  subject: string;
  remove: () => void;
}) {
  const [show, ask] = useState(false);
  return show ? (
    <div
      className="sg-row wb-error"
      role="group"
      aria-label={"ยืนยันการลบ " + subject}
    >
      ลบ “{subject}” ออกจากเครื่องนี้หรือไม่
      <button className="chip" onClick={() => ask(false)}>
        ยกเลิกการลบ
      </button>
      <button
        className="chip wb-error"
        onClick={() => {
          remove();
          ask(false);
        }}
      >
        ยืนยันลบ
      </button>
    </div>
  ) : (
    <button className="chip" onClick={() => ask(true)} aria-label={label}>
      <Trash2 size={15} /> ลบ
    </button>
  );
}
function attempt(
  e: FormEvent,
  act: () => void,
  fail: (message: string) => void,
) {
  e.preventDefault();
  try {
    fail("");
    act();
  } catch (err) {
    fail((err as Error).message);
  }
}
function Start({
  library,
  live,
  cancel,
}: {
  library: Library;
  live: Scenario;
  cancel: () => void;
}) {
  const names = library.shelf.books.map((b) => b.name);
  const [name, set] = useState(uniqueName("โครงงานของฉัน", names)),
    [base, rename] = useState("กรณีฐาน"),
    [note, write] = useState(""),
    [error, fail] = useState("");
  return (
    <form
      className="panel wb-box wb-create"
      onSubmit={(e) =>
        attempt(
          e,
          () => {
            library.add(
              createBook(nameFor(name, names), live, base, note),
              "สร้างโครงงานและบันทึกกรณีฐานแล้ว",
            );
          },
          fail,
        )
      }
    >
      <div className="kicker">Engineering Sandbox</div>
      <h2>สร้างโครงงานจากผังปัจจุบัน</h2>
      <p>
        บันทึกสภาพเริ่มต้นไว้เป็นกรณี A แล้วทดลองเปลี่ยนโหลด สายส่ง
        หรือค่าตั้งรีเลย์เพื่อเปรียบเทียบกับกรณี B
      </p>
      <div className="wb-pair">
        <label>
          ชื่อโครงงาน
          <input
            required
            maxLength={100}
            value={name}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          ชื่อกรณีตั้งต้น
          <input
            required
            maxLength={100}
            value={base}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
      </div>
      <label>
        บันทึกกรณีตั้งต้น
        <textarea
          rows={2}
          maxLength={4000}
          value={note}
          onChange={(e) => write(e.target.value)}
          placeholder="เช่น โหลดเริ่มต้น 190 MW ต่อสาขาครบทุกวงจร"
        />
      </label>
      {error && (
        <p role="alert" className="wb-error">
          {error}
        </p>
      )}
      <div className="sg-row">
        <button type="submit" className="chip wb-primary">
          <Save size={16} /> สร้างและบันทึกกรณีฐาน
        </button>
        <button type="button" className="chip" onClick={cancel}>
          {library.active ? "ยกเลิก" : "กลับไปแก้ผัง"}
        </button>
      </div>
    </form>
  );
}
function Metadata({ library, book }: { library: Library; book: Book }) {
  const [name, set] = useState(book.name),
    [error, fail] = useState("");
  return (
    <details className="wb-fold">
      <summary>ชื่อโครงงาน ผู้ทดลอง และสรุปผล</summary>
      <div className="wb-pair">
        <form
          onSubmit={(e) =>
            attempt(
              e,
              () => {
                const title = nameFor(
                  name,
                  library.shelf.books
                    .filter((b) => b !== book)
                    .map((b) => b.name),
                );
                library.update({ ...book, name: title }, "เปลี่ยนชื่อโครงงานแล้ว");
              },
              fail,
            )
          }
        >
          <label>
            ชื่อโครงงาน
            <div className="sg-row">
              <input
                required
                value={name}
                maxLength={100}
                onChange={(e) => set(e.target.value)}
              />
              <button className="chip" type="submit">
                เปลี่ยนชื่อ
              </button>
            </div>
          </label>
          {error && (
            <p className="wb-error" role="alert">
              {error}
            </p>
          )}
        </form>
        <label>
          ผู้ทดลอง
          <input
            maxLength={150}
            value={book.author}
            onChange={(e) =>
              library.update({ ...book, author: e.target.value })
            }
          />
        </label>
        <label>
          วัตถุประสงค์
          <textarea
            rows={3}
            maxLength={4000}
            value={book.objective}
            onChange={(e) =>
              library.update({ ...book, objective: e.target.value })
            }
          />
        </label>
        <label>
          อภิปรายและสรุปผล
          <textarea
            rows={3}
            maxLength={4000}
            value={book.conclusion}
            onChange={(e) =>
              library.update({ ...book, conclusion: e.target.value })
            }
          />
        </label>
      </div>
      <p>ชื่อผู้ทดลอง วัตถุประสงค์ และสรุปผลจะบันทึกขณะพิมพ์และรวมอยู่ในรายงาน</p>
      <div className="sg-row">
        <button
          className="chip"
          onClick={() => library.add(book, "ทำสำเนาโครงงานแล้ว")}
        >
          <Copy size={15} /> ทำสำเนาโครงงาน
        </button>
        <Confirm
          label="ลบโครงงาน"
          subject={book.name}
          remove={library.remove}
        />
      </div>
    </details>
  );
}
function StoredRow({
  book,
  s,
  library,
  restore,
}: {
  book: Book;
  s: Scenario;
  library: Library;
  restore: Props["restore"];
}) {
  const [editing, edit] = useState(false),
    [name, rename] = useState(s.name),
    [note, write] = useState(s.note),
    [error, fail] = useState("");
  return (
    <div className="wb-row">
      <div className="sg-flex">
        <div>
          <strong>{caption(s)}</strong>{" "}
          <small>
            {s.fault ? "ฟอลต์และรีเลย์" : "กำลังไฟฟ้า"} ·{" "}
            {new Date(s.time).toLocaleString("th-TH")}
          </small>
        </div>
        <div className="sg-row">
          <button className="chip" onClick={() => restore(s)}>
            เปิดบนผัง
          </button>
          <button
            className="chip"
            onClick={() => {
              rename(s.name);
              write(s.note);
              edit(!editing);
            }}
          >
            {editing ? "ยกเลิก" : "แก้ชื่อและบันทึก"}
          </button>
          {book.cases.length > 1 && (
            <Confirm
              label={"ลบ " + s.name}
              subject={s.name}
              remove={() =>
                library.update(withoutCase(book, s.id), "ลบสถานการณ์แล้ว")
              }
            />
          )}
        </div>
      </div>
      {editing ? (
        <form
          onSubmit={(e) =>
            attempt(
              e,
              () => {
                const next = {
                  ...s,
                  name: nameFor(
                    name,
                    book.cases.filter((c) => c !== s).map((c) => c.name),
                  ),
                  note,
                };
                library.update(
                  {
                    ...book,
                    cases: book.cases.map((c) => (c === s ? next : c)),
                  },
                  "บันทึกการแก้ไขแล้ว",
                );
                edit(false);
              },
              fail,
            )
          }
        >
          <div className="wb-pair">
            <label>
              ชื่อสถานการณ์เดิม
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <label>
              บันทึกการทดลอง
              <textarea
                rows={2}
                value={note}
                maxLength={4000}
                onChange={(e) => write(e.target.value)}
              />
            </label>
          </div>
          {error && (
            <p className="wb-error" role="alert">
              {error}
            </p>
          )}
          <button className="chip on">บันทึกการแก้ไข</button>
        </form>
      ) : (
        s.note && <p className="wb-note">{s.note}</p>
      )}
    </div>
  );
}
function Trial({
  book,
  library,
  a,
}: {
  book: Book;
  library: Library;
  a: Scenario;
}) {
  const [percent, set] = useState("120"),
    [outage, drop] = useState(""),
    [error, fail] = useState("");
  return (
    <details className="wb-fold">
      <summary>ทดลองจาก A · ปรับโหลดหรือปลดสาขา N−1</summary>
      <p>
        ปรับ P และ Q พร้อมกันทุกบัสเพื่อคงตัวประกอบกำลัง คำนวณ AC ใหม่และเก็บผลเป็นกรณี B
        แม้ผังจะแยกเป็นเกาะ
      </p>
      <form
        onSubmit={(e) =>
          attempt(
            e,
            () => {
              const s = trial(a, Number(percent), outage);
              library.update(
                appendCase(
                  book,
                  s,
                  uniqueName(
                    s.name,
                    book.cases.map((c) => c.name),
                  ),
                  s.note,
                ),
                "เพิ่มกรณี B แล้ว ผังใน Sandbox ยังเหมือนเดิม",
              );
            },
            fail,
          )
        }
      >
        <div className="wb-pair">
          <label>
            โหลดเทียบกับ A (%)
            <input
              required
              type="number"
              min="0"
              max="500"
              step="any"
              value={percent}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <label>
            สาขาที่ปลด
            <select
              value={outage}
              onChange={(e) => drop(e.target.value)}
              aria-label="สาขาที่ปลด"
            >
              <option value="">คงสถานะเดิมทุกสาขา</option>
              {a.grid.branches
                .filter((e) => e.on)
                .map((e) => (
                  <option key={e.id} value={branchId(e)}>
                    {branchId(e)} · B{e.from} → B{e.to}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {error && (
          <p className="wb-error" role="alert">
            {error}
          </p>
        )}
        <button className="chip on">
          <FlaskConical size={16} /> ทดลองและบันทึกเป็น B
        </button>
      </form>
      <OutageScan
        a={a}
        save={(s) =>
          library.update(
            appendCase(
              book,
              s,
              uniqueName(
                s.name,
                book.cases.map((c) => c.name),
              ),
              s.note,
            ),
            "บันทึกกรณี " + s.name + " เป็น B แล้ว",
          )
        }
      />
    </details>
  );
}
function Active({ library, live, restore, edit }: Props) {
  const book = library.active;
  const a = book.cases.find((c) => c.id === book.a)!,
    b = book.cases.find((c) => c.id === book.b) ?? live;
  const [name, rename] = useState(""),
    [note, write] = useState(""),
    [error, fail] = useState("");
  const left = useMemo(() => analyze(a.grid), [a.grid]);
  const right = useMemo(() => analyze(b.grid), [b.grid]);
  const saved = book.cases.find((c) => sameGrid(c, live));
  const plan = uniqueName(
    "กรณี " + (book.cases.length + 1),
    book.cases.map((c) => c.name),
  );
  function exportBook() {
    try {
      const data = portable(book, live);
      download(
        book.name + ".gridlab.json",
        "application/json",
        encodeBook(data),
      );
      library.tell(
        "ส่งออก " +
          data.cases.length +
          " สถานการณ์แล้ว" +
          (data.cases.length > book.cases.length ? " รวมผังปัจจุบันที่ใช้เป็น B" : ""),
      );
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <>
      <div className="panel wb-box">
        <div className="sg-flex">
          <div>
            <div className="kicker">Engineering Sandbox</div>
            <h2>{book.name}</h2>
          </div>
          <button className="chip on" onClick={exportBook}>
            <Download size={16} /> ส่งออกโครงงาน JSON
          </button>
        </div>
        <div className="wb-current">
          {!book.b && !saved && (
            <p>กำลังใช้ผังปัจจุบันเป็น B เมื่อส่งออกโครงงาน ระบบจะแนบสำเนาผังนี้ด้วย</p>
          )}
          <div className="sg-flex">
            <strong>
              {liveName} · {live.grid.buses.length} บัส ·{" "}
              {live.grid.branches.length} สาขา
            </strong>
            <span>
              {saved ? "ตรงกับ “" + saved.name + "”" : "ยังไม่ได้เก็บในโครงงานนี้"}
            </span>
          </div>
          <form
            onSubmit={(e) =>
              attempt(
                e,
                () => {
                  library.update(
                    appendCase(book, live, name || plan, note),
                    "เก็บผังปัจจุบันเป็นกรณี B แล้ว",
                  );
                  rename("");
                  write("");
                },
                fail,
              )
            }
          >
            <div className="wb-capture">
              <label>
                ชื่อสถานการณ์ใหม่
                <input
                  maxLength={100}
                  placeholder={plan}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <label>
                บันทึกสถานการณ์
                <input
                  maxLength={4000}
                  placeholder="สิ่งที่เปลี่ยนหรือสิ่งที่ต้องการตรวจ"
                  value={note}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <button className="chip wb-primary">
                <Save size={16} /> เก็บผังปัจจุบันเป็น B
              </button>
            </div>
          </form>
          <div className="sg-row">
            <button className="wb-link" onClick={edit}>
              กลับไปทดลองบนผัง
            </button>
            {book.b !== 0 && (
              <button
                className="wb-link"
                onClick={() =>
                  library.update({ ...book, b: 0 }, "เปลี่ยน B เป็นผังปัจจุบันแล้ว")
                }
              >
                เทียบกับผังปัจจุบัน
              </button>
            )}
          </div>
        </div>
        {error && (
          <p role="alert" className="wb-error">
            {error}
          </p>
        )}
        <Trial key={a.id} library={library} book={book} a={a} />
        <Metadata library={library} book={book} />
        <details className="wb-fold">
          <summary>สถานการณ์ที่บันทึกไว้ ({book.cases.length})</summary>
          {book.cases.map((s) => (
            <StoredRow
              book={book}
              key={s.id}
              s={s}
              library={library}
              restore={restore}
            />
          ))}
        </details>
      </div>
      <ComparisonView
        book={book}
        pair={{ a, b, left, right }}
        update={(next) => library.update(next)}
        restore={restore}
      />
    </>
  );
}
export function Workbench(props: Props) {
  const { library, live, load, edit } = props;
  const { shelf, active, message, warning } = library;
  const [creating, start] = useState(false);
  return (
    <section className="wb" aria-label="คลังโครงงาน">
      <div className="sg-flex wb-actions">
        <div className="sg-row">
          <BookOpen size={18} />
          <strong>โครงงานของฉัน</strong>
          {!!active && (
            <select
              aria-label="เลือกโครงงาน"
              value={shelf.selected}
              onChange={(e) => library.select(+e.target.value)}
            >
              {shelf.books.map((b, k) => (
                <option value={k} key={k}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="sg-row">
          {active && (
            <button className="chip" onClick={() => start(true)}>
              <Plus size={16} /> โครงงานใหม่
            </button>
          )}
          <button className="chip" onClick={load}>
            <FolderOpen size={16} /> นำเข้าโครงงาน
          </button>
        </div>
      </div>
      {warning && (
        <div className="sg-alert" role="alert">
          {warning}
        </div>
      )}
      <div role="status" className="wb-status">
        {message ||
          (!warning
            ? "เก็บในเบราว์เซอร์นี้ · ส่งออกโครงงาน JSON เพื่อสำรองข้อมูลหรือย้ายเครื่อง"
            : "")}
      </div>
      {!active || creating ? (
        <Start
          library={library}
          live={live}
          cancel={active ? () => start(false) : edit}
        />
      ) : (
        <Active {...props} />
      )}
    </section>
  );
}
