import { useEffect, useMemo, useRef, useState } from "react";
import {
  MousePointer2,
  CircleGauge,
  Unplug,
  Cable,
  Minus,
  Redo2,
  Undo2,
  FolderOpen,
  Download,
  ArrowDownToLine,
  AlertTriangle,
  CheckCircle2,
  X,
  Info,
  ListOrdered,
  Shield as ShieldZap,
  Activity,
  Folders,
} from "lucide-react";
import {
  emptyProject,
  example,
  fourBusProject,
  parseProject,
  studyProject,
  type Tool,
  type Point,
  type Project,
  type Choice,
} from "../../simulations/gridProject";
import {
  code,
  choices,
  connect,
  firstSpace,
  overlaps,
  place,
  relocate,
  type Relocate,
  replaceBus,
  revise,
  tools,
  type History,
} from "./editor";
import { Diagram } from "./Diagram";
import { Inspector } from "./Inspector";
import { FaultLab } from "./FaultLab";
import { feeder } from "../../simulations/faultNetwork";
import { attached, defaults } from "../../simulations/relay";
import {
  testSystem,
  systems,
  title,
  type Study,
} from "../../simulations/studyCases";
import { Solver, StudyIntro } from "./Solver";
import { Workbench } from "./Workbench";
import { useBooks } from "./useBooks";
import {
  currentCase,
  maxArchive,
  openDocument,
  type Scenario,
} from "../../simulations/workbook";
import { Notes, Output } from "./Output";
import "./sandbox.css";

const symbols = {
  select: MousePointer2,
  bus: Minus,
  gen: CircleGauge,
  load: ArrowDownToLine,
  line: Cable,
  transformer: Unplug,
};
const storage = "gridlab.sandbox.v1";
function initial() {
  try {
    const saved = localStorage.getItem(storage);
    if (saved) return { p: parseProject(saved), warning: "" };
  } catch {
    return {
      p: example(),
      warning: "เปิดงานล่าสุดไม่ได้ ระบบจะแสดงตัวอย่างแทน โปรดบันทึกไฟล์ก่อนออกจากหน้า",
    };
  }
  return { p: example(), warning: "" };
}
function save(p: Project) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "GRIDLAB-" + p.buses.length + "bus.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Sandbox() {
  const books = useBooks();
  const [workspace, work] = useState(false);
  const [fileError, fileWarn] = useState("");
  const [loaded] = useState(initial);
  const [h, setHistory] = useState<History>({
    past: [],
    now: loaded.p,
    future: [],
  });
  const p = h.now;
  const [protect, mode] = useState(!!loaded.p.protection);
  const [opened, open] = useState(false);
  const guide = useRef<HTMLDivElement>(null);
  function showSolver() {
    work(false);
    mode(false);
    open(true);
    requestAnimationFrame(() => {
      guide.current?.focus({ preventScroll: true });
      guide.current?.scrollIntoView({ block: "start" });
    });
  }
  const [sel, select] = useState<Choice | null>(() =>
    p.buses.some((b) => b.id === 5 && b.load)
      ? { kind: "load", id: 5 }
      : (choices(p)[0] ?? null),
  );
  const [tool, setTool] = useState<Tool>("select"),
    [start, setStart] = useState<number>();
  const [warning, warn] = useState(loaded.warning),
    [message, tell] = useState("");
  const file = useRef<HTMLInputElement>(null),
    area = useRef<HTMLDivElement>(null);
  const { result, problem, trace } = useMemo(
    () => studyProject(p),
    [p.buses, p.branches, p.slack],
  );
  const live = useMemo(
    () => currentCase(p, protect && !!result),
    [p, protect, result],
  );
  function restore(s: Scenario, solve = false) {
    const grid = structuredClone(s.grid);
    commit(grid, choices(grid)[0] ?? null);
    open(false);
    mode(s.fault);
    work(false);
    if (solve) showSolver();
  }
  useEffect(() => {
    if (p === loaded.p && loaded.warning) return;
    try {
      localStorage.setItem(storage, JSON.stringify(p));
      warn("");
    } catch {
      warn("บันทึกอัตโนมัติไม่ได้ กรุณาบันทึกไฟล์ JSON ก่อนปิดหน้า");
    }
  }, [p, loaded]);
  function choose(choice: Choice | null) {
    select(choice);
    setTool("select");
    setStart(undefined);
    tell("");
  }
  function commit(change: Project | "undo" | "redo", choice?: Choice | null) {
    if (
      typeof change === "object" &&
      change.protection &&
      !attached(change, change.protection)
    ) {
      change = { ...change, protection: undefined };
    }
    const next = revise(h, change);
    const valid = sel && choices(next.now).find((v) => code(v) === code(sel));
    setHistory(next);
    choose(choice === undefined ? (valid ?? null) : choice);
  }
  function begin(type: Tool, id?: number) {
    setTool(type);
    setStart(id);
    tell("");
  }
  useEffect(() => {
    function hotkey(e: KeyboardEvent) {
      if (workspace) return;
      if (e.key === "Escape") {
        begin("select");
        return;
      }
      if ((e.target as Element)?.closest("input,select,textarea")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        commit(e.shiftKey ? "redo" : "undo");
      }
    }
    window.addEventListener("keydown", hotkey);
    return () => window.removeEventListener("keydown", hotkey);
  });
  function action(t: Tool, point: Point, target?: Choice) {
    if (t === "select") {
      choose(target ?? null);
      return;
    }
    const id =
      target && target.kind !== "line" && target.kind !== "transformer"
        ? target.id
        : undefined;
    try {
      if (t === "line" || t === "transformer") {
        if (!id) {
          begin(t, t === tool ? start : undefined);
          tell("แตะบัสที่ต้องการเชื่อมต่อ");
          return;
        }
        if (t !== tool || start === undefined) {
          begin(t, id);
          return;
        }
        const next = connect(p, t, start, id);
        commit(next.project, next.choice);
      } else {
        const next = place(p, t, point, id);
        commit(next.project, next.choice);
      }
    } catch (e) {
      tell((e as Error).message);
    }
  }
  const transfer: Relocate = (kind, from, to) => {
    if (from === to) {
      choose({ kind, id: from });
      return;
    }
    try {
      commit(relocate(p, kind, from, to), { kind, id: to });
    } catch (e) {
      tell((e as Error).message);
    }
  };
  function move(id: number, pos: Point) {
    const node = p.buses.find((b) => b.id === id)!;
    if (overlaps(p, pos, id)) {
      tell("ตำแหน่งบัสซ้อนกัน กรุณาลากไปที่ว่าง");
      return;
    }
    commit(replaceBus(p, { ...node, ...pos }), { kind: "bus", id });
  }
  const linking = tool === "line" || tool === "transformer";
  const hint =
    tool === "select"
      ? "เลือกอุปกรณ์เพื่อแก้ไข หรือลากบัสเพื่อจัดผัง"
      : linking
        ? start
          ? "เลือกบัสปลายทางที่ต้องการต่อกับ B" + start
          : "เลือกบัสต้นทาง แล้วเลือกบัสปลายทาง"
        : tool === "bus"
          ? "แตะพื้นที่ว่างเพื่อเพิ่มบัส"
          : "แตะบัสเพื่อติดตั้ง" + tools[tool] + " หรือแตะพื้นที่ว่างเพื่อสร้างพร้อมบัสใหม่";
  function loadTemplate(id: string) {
    work(false);
    fileWarn("");
    if (id === "feeder") {
      commit(feeder(), { kind: "bus", id: 3 });
      mode(true);
      return;
    }
    if (id === "blank") mode(false);
    const preset =
      id === "blank"
        ? emptyProject()
        : id === "four"
          ? fourBusProject()
          : id === "six"
            ? example()
            : testSystem(id as Study);
    commit(
      preset,
      id === "six"
        ? { kind: "load", id: 5 }
        : preset.study
          ? { kind: "bus", id: preset.buses.find((b) => b.load && !b.gen)!.id }
          : null,
    );
    if (id === "blank") begin("bus");
  }
  async function load(f: File) {
    try {
      if (f.size > maxArchive) throw Error("เลือกไฟล์ JSON ขนาดไม่เกิน 16 MB");
      const doc = openDocument(await f.text());
      fileWarn("");
      if ("book" in doc) {
        const b = doc.book;
        books.add(b, "นำเข้าเป็นโครงงานแยกแล้ว");
        const s = b.cases.find((row) => row.id === (b.b || b.a))!;
        setHistory((current) => revise(current, structuredClone(s.grid)));
        choose(choices(s.grid)[0] ?? null);
        mode(s.fault);
        open(false);
        work(true);
        return;
      }
      const next = doc.grid;
      work(false);
      mode(!!next.protection);
      setHistory((current) => revise(current, next));
      choose(choices(next)[0] ?? null);
    } catch (e) {
      fileWarn((e as Error).message);
      if (!workspace) tell((e as Error).message);
    }
  }
  return (
    <section className="sandbox">
      <div className="sg-head sg-flex">
        <div>
          <div className="kicker">
            {workspace
              ? "Engineering Sandbox"
              : protect
                ? "Fault & Protection Simulator"
                : "Power flow · AC"}
          </div>
          <h1>Grid Sandbox</h1>
          <p>
            {workspace
              ? "บันทึกโครงงาน เปรียบเทียบสถานการณ์ และจัดทำรายงาน"
              : protect
                ? "วิเคราะห์กระแสฟอลต์และลำดับการทำงานของระบบป้องกัน"
                : "สร้างแผนภาพเส้นเดี่ยวและวิเคราะห์การไหลของกำลังไฟฟ้า"}
          </p>
        </div>
        <div className="sg-actions">
          <select
            aria-label="เริ่มโครงข่าย"
            value=""
            onChange={(e) => loadTemplate(e.target.value)}
          >
            <option value="" disabled>
              เริ่มโครงข่าย · IEEE
            </option>
            <optgroup label="ตัวอย่างสำหรับฝึกคำนวณ">
              <option value="three">{title("three")}</option>
              <option value="four">ระบบ 4 บัส · บทที่ 9</option>
              <option value="five">{title("five")}</option>
              <option value="six">ระบบตัวอย่าง 6 บัส</option>
              <option value="feeder">ระบบฝึกรีเลย์ 3 บัส</option>
            </optgroup>
            <optgroup label="IEEE Test Systems">
              {systems.map((id) => (
                <option key={id} value={id}>
                  {title(id)}
                </option>
              ))}
            </optgroup>
            <option value="blank">ผังเปล่า</option>
          </select>
          <button
            className="chip"
            disabled={!trace.frames.length}
            aria-expanded={
              !workspace && !protect && opened && !!trace.frames.length
            }
            onClick={showSolver}
          >
            <ListOrdered size={16} /> คำนวณทีละขั้น
          </button>
          <input
            type="file"
            hidden
            ref={file}
            accept="application/json,.json"
            aria-label="ไฟล์โครงข่าย"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void load(f);
              e.target.value = "";
            }}
          />
          <button className="chip" onClick={() => file.current?.click()}>
            <FolderOpen size={16} /> เปิดไฟล์
          </button>
          <button
            className="chip primary"
            onClick={() =>
              save(
                protect && result && !p.protection
                  ? { ...p, protection: defaults(p) }
                  : p,
              )
            }
          >
            <Download size={16} /> {workspace ? "บันทึกผัง JSON" : "บันทึก JSON"}
          </button>
        </div>
      </div>
      <div className="sg-row fp-modes" role="group" aria-label="โหมด Sandbox">
        <button
          className={"chip" + (!workspace && !protect ? " on" : "")}
          aria-pressed={!workspace && !protect}
          onClick={() => {
            work(false);
            mode(false);
          }}
        >
          <Activity size={16} /> ผังและกำลังไฟฟ้า
        </button>
        <button
          className={"chip" + (!workspace && protect ? " on" : "")}
          aria-pressed={!workspace && protect}
          onClick={() => {
            work(false);
            begin("select");
            mode(true);
          }}
        >
          <ShieldZap size={16} /> ฟอลต์และรีเลย์
        </button>
        <button
          className={"chip" + (workspace ? " on" : "")}
          aria-pressed={workspace}
          onClick={() => {
            work(true);
            begin("select");
          }}
        >
          <Folders size={16} /> โครงงานและรายงาน
        </button>
        {!workspace && books.active && (
          <button
            className="wb-link"
            title={books.active.name}
            onClick={() => {
              books.update({ ...books.active, b: 0 }, "เปรียบเทียบ A กับผังที่เปิดอยู่");
              work(true);
            }}
          >
            เทียบผังปัจจุบันกับ A
          </button>
        )}
        {!workspace && protect && (
          <div className="sg-history">
            <button
              aria-label="ย้อนกลับ"
              disabled={!h.past.length}
              onClick={() => commit("undo")}
            >
              <Undo2 size={17} />
            </button>
            <button
              aria-label="ทำซ้ำ"
              disabled={!h.future.length}
              onClick={() => commit("redo")}
            >
              <Redo2 size={17} />
            </button>
          </div>
        )}
      </div>
      {fileError && (workspace || protect) && (
        <div className="sg-alert" role="alert">
          {fileError}
          <button onClick={() => fileWarn("")} aria-label="ปิดคำเตือนไฟล์">
            <X size={15} />
          </button>
        </div>
      )}
      {!workspace && !protect && p.study && (
        <StudyIntro p={p} study={p.study} result={result} />
      )}
      {warning && (
        <div role="alert" className="sg-alert">
          {warning}
        </div>
      )}
      {workspace ? (
        <Workbench
          key={books.revision}
          library={books}
          live={live}
          restore={restore}
          load={() => file.current?.click()}
          edit={() => work(false)}
        />
      ) : protect ? (
        <FaultLab
          p={p}
          result={result}
          problem={problem}
          settings={(a) => commit({ ...p, protection: a })}
          demo={() => loadTemplate("feeder")}
          edit={() => mode(false)}
        />
      ) : (
        <>
          <div className="sg-work" ref={area}>
            <div className="sg-desk panel">
              <div
                className="sg-palette"
                role="group"
                aria-label="เครื่องมือวาดโครงข่าย"
              >
                {(Object.keys(tools) as Tool[]).map((t) => {
                  const Icon = symbols[t];
                  return (
                    <button
                      key={t}
                      title={tools[t]}
                      aria-label={tools[t]}
                      aria-pressed={tool === t}
                      draggable={t !== "select"}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "copy";
                        e.dataTransfer.setData("application/x-gridlab", t);
                      }}
                      onClick={() => begin(t === tool ? "select" : t)}
                    >
                      <Icon size={18} />
                      {tools[t]}
                    </button>
                  );
                })}
                <div className="sg-history">
                  <button
                    title="ย้อนกลับ"
                    aria-label="ย้อนกลับ"
                    disabled={!h.past.length}
                    onClick={() => commit("undo")}
                  >
                    <Undo2 size={17} />
                  </button>
                  <button
                    title="ทำซ้ำ"
                    aria-label="ทำซ้ำ"
                    disabled={!h.future.length}
                    onClick={() => commit("redo")}
                  >
                    <Redo2 size={17} />
                  </button>
                </div>
              </div>
              <div className="sg-help" role="status">
                <Info size={15} />
                <span>{message || hint}</span>
                {tool !== "select" &&
                  (linking ? (
                    <select
                      aria-label={start ? "บัสปลายทาง" : "บัสต้นทาง"}
                      value=""
                      onChange={(e) =>
                        action(
                          tool,
                          { x: 0, y: 0 },
                          { kind: "bus", id: +e.target.value },
                        )
                      }
                    >
                      <option value="" disabled>
                        {start ? "ปลายทาง" : "ต้นทาง"}
                      </option>
                      {p.buses.map((b) => (
                        <option
                          key={b.id}
                          value={b.id}
                          disabled={b.id === start}
                        >
                          B{b.id}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <button
                      className="sg-link"
                      onClick={() => action(tool, firstSpace(p))}
                    >
                      วางอัตโนมัติ
                    </button>
                  ))}
                {(message || tool !== "select") && (
                  <button aria-label="ยกเลิก" onClick={() => begin("select")}>
                    <X size={16} />
                  </button>
                )}
              </div>
              <Diagram
                project={p}
                result={result}
                active={sel}
                tool={tool}
                start={start}
                action={action}
                move={move}
                transfer={transfer}
              />
              <div
                className={"sg-state " + (result ? "" : "sg-wait")}
                role="status"
              >
                {result ? (
                  <>
                    <CheckCircle2 size={17} />
                    <span>
                      ลู่เข้าแล้ว · Newton–Raphson · {result.iterations} รอบ
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={18} />
                    <span>{problem}</span>
                  </>
                )}
                {!warning && <small>บันทึกอัตโนมัติในเครื่อง</small>}
              </div>
            </div>
            <Inspector
              p={p}
              sel={sel}
              result={result}
              choose={choose}
              commit={commit}
              begin={begin}
              transfer={transfer}
              attach={(t, id) => action(t, { x: 0, y: 0 }, { kind: "bus", id })}
            />
          </div>
          <div ref={guide} tabIndex={-1} className="sg-anchor">
            {opened && trace.frames.length > 0 && (
              <Solver
                key={JSON.stringify(p)}
                p={p}
                result={result}
                trace={trace}
                problem={problem}
                sel={sel}
                close={() => open(false)}
              />
            )}
          </div>
          {result && (
            <Output
              p={p}
              result={result}
              onPick={(c) => {
                choose(c);
                area.current
                  ?.querySelector("aside")
                  ?.scrollIntoView({ block: "nearest" });
              }}
            />
          )}
          <Notes />
        </>
      )}
    </section>
  );
}
