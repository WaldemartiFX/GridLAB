import { lazy, memo, Suspense, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  FlaskConical,
  LayoutGrid,
  List,
  SlidersHorizontal,
} from "lucide-react";
import {
  categories,
  chapters,
  appendices,
  description,
  labIds,
  labs,
  num,
  units,
  unitFor,
  chapterOf,
  indexesOf,
  progressFor,
  type Chapter,
  type LabId,
} from "../content/catalog";
import { art } from "../visualizations/template";
import { Hero } from "../components/Hero";
import { Modal, Progress, Save } from "../components/parts";
import { useStudy } from "../state";
const Wave = lazy(() => import("../visualizations/Wave"));
const Art = memo(({ id }: { id: number }) => (
  <div className="cover" dangerouslySetInnerHTML={{ __html: art(id) }} />
));
const labsAt = (id: number) => labIds.filter((k) => labs[k][2] === id);
function matches(ch: Chapter, q: string) {
  const id = +ch.chapter;
  return [
    num(id),
    ch.title,
    ...description[id - 1],
    ...ch.sections.flatMap((s) => [s.title, s.section]),
    ...labsAt(id).flatMap((k) => labs[k]),
    ...indexesOf(id).flatMap((i) => [...units[i]]),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q);
}
function Sections({ ch }: { ch: Chapter }) {
  const { state } = useStudy();
  return (
    <div className="sections">
      {ch.sections.map((s) => {
        const i = unitFor(s.section),
          isProblem = s.title === "Problems";
        const body = (
          <>
            <span>
              <b>{isProblem ? "" : s.section + " "}</b>
              {s.title}
              {i >= 0 && (
                <small>
                  {units[i][1]} {state.done.includes(i) ? "✓" : ""}
                </small>
              )}
            </span>
            <span className="pages">
              น. {s.printedPage} · PDF {s.pdfPage}
            </span>
          </>
        );
        return i >= 0 ? (
          <a key={s.section} href={"#lesson/" + i}>
            {body}
          </a>
        ) : (
          <div key={s.section}>{body}</div>
        );
      })}
    </div>
  );
}
export function ChapterView({ id }: { id: number }) {
  const ch = chapters[id - 1],
    entries = labsAt(id),
    d = description[id - 1],
    first = indexesOf(id)[0];
  const experiments = (
    <div className="chapter-labs">
      {entries.map((k) => (
        <a className="btn second" key={k} href={"#lab/" + k}>
          <FlaskConical size={17} />
          {labs[k][0]}
        </a>
      ))}
    </div>
  );
  return (
    <>
      <h2>{ch.title}</h2>
      <p>{d[0]}</p>
      <div className="callout">
        <b>พื้นฐานที่ควรมี</b> · {d[2]}
        <br />
        <b>เป้าหมาย</b> · {d[3]}
      </div>
      {first !== undefined ? (
        <>
          <Progress id={id} />
          <a className="btn primary" href={"#lesson/" + first}>
            <BookOpen size={18} />
            เริ่มหัวข้อ {units[first][0]}
          </a>
        </>
      ) : (
        <p>เปิดดูสารบัญได้ บทเรียนฉบับเต็มอยู่ระหว่างจัดทำ</p>
      )}
      {entries.length > 5 ? (
        <details
          className="chapter-index"
          open={matchMedia("(min-width: 761px)").matches}
        >
          <summary>ห้องทดลองในบทนี้ · {entries.length}</summary>
          {experiments}
        </details>
      ) : (
        experiments
      )}
      <h3>หัวข้อในตำรา</h3>
      <small>เลขหน้าเริ่มต้นตามสารบัญ · หัวข้อที่รวมในบทเรียนเดียวกันจะเปิดหน้าเดียวกัน</small>
      <Sections ch={ch} />
    </>
  );
}
export function SearchBox({ close }: { close: () => void }) {
  const [value, set] = useState(""),
    q = value.toLowerCase().trim();
  const results = [
    ...units.map(([n, t, e], i) => ["lesson/" + i, n + " · " + t + " · " + e]),
    ...labIds.map((k) => ["lab/" + k, labs[k][0] + " · " + labs[k][1]]),
  ].filter(([, t]) => t.toLowerCase().includes(q));
  const found = chapters.filter((c) => matches(c, q));
  return (
    <Modal title="ค้นหาบทเรียนและห้องทดลอง" close={close}>
      <input
        type="search"
        autoFocus
        id="q"
        aria-label="คำค้น"
        placeholder="ชื่อบท หัวข้อ หรือเลขบท"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <div className="sections">
        {!found.length && !results.length && <p>ไม่พบผลการค้นหา</p>}
        {results.map(([url, t]) => (
          <a key={url} href={"#" + url} onClick={close}>
            {t}
            <ArrowUpRight size={16} />
          </a>
        ))}
        {found.map((c) => (
          <a key={c.chapter} href={"#book/" + c.chapter} onClick={close}>
            {num(c.chapter)} · {c.title}
          </a>
        ))}
      </div>
    </Modal>
  );
}
export function Library({ mode, chapter }: { mode: string; chapter: number }) {
  const { state, update } = useStudy();
  const [filter, set] = useState(0),
    [value, query] = useState(""),
    [opened, open] = useState(0),
    [stacks, setStacks] = useState<Record<number, boolean>>({});
  const home = mode === "home",
    isLab = mode === "lab" || mode === "tools";
  const q = value.toLowerCase().trim();
  const ids = chapters
    .filter((c) => {
      const i = +c.chapter;
      return (
        matches(c, q) &&
        (!filter ||
          description[i - 1][1] === filter ||
          (filter === 8 && progressFor(i, state.done).finished) ||
          (filter === 9 && indexesOf(i).length > 0))
      );
    })
    .map((c) => +c.chapter);
  const title =
    mode === "lab"
      ? "ห้องทดลอง"
      : mode === "tools"
        ? "เครื่องมือวิศวกรรม"
        : "บทเรียนทั้งหมด";
  const items =
    mode === "tools"
      ? ([
          "phasor",
          "power",
          "base",
          "node",
          ...labsAt(2),
          ...labsAt(3),
          ...labsAt(4),
          ...labsAt(5),
          ...labsAt(6),
          ...labsAt(7),
          ...labsAt(8),
          ...labsAt(9),
          ...labsAt(10),
          ...labsAt(11),
          ...labsAt(12),
          ...labsAt(13),
          ...labsAt(14),
          ...labsAt(15),
          "wave",
          ...labsAt(16),
        ] as LabId[])
      : labIds;
  const labGroups = chapters
    .map((ch) => {
      const id = +ch.chapter;
      const entries = items.filter((k) => {
        if (labs[k][2] !== id) return false;
        if (!q) return true;
        return [
          num(id),
          "บทที่ " + id,
          "บทที่ " + num(id),
          ch.title,
          description[id - 1][0],
          k,
          labs[k][0],
          labs[k][1],
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
      return { id, ch, entries };
    })
    .filter((g) => g.entries.length > 0);
  const filteredLabCount = labGroups.reduce((n, g) => n + g.entries.length, 0);
  const allOpen =
    labGroups.length > 0 && labGroups.every((g) => Boolean(q || stacks[g.id]));
  const toggleAllStacks = () => {
    const next: Record<number, boolean> = {};
    if (!allOpen) for (const g of labGroups) next[g.id] = true;
    setStacks(next);
  };
  const renderCard = (k: LabId | number) => {
    const lab = typeof k === "string" ? labs[k] : null;
    const i = lab ? lab[2] : Number(k),
      has = labsAt(i).length > 0,
      { completed, total, finished } = progressFor(i, state.done);
    return (
      <article className="card" key={k}>
        <Art
          id={
            k === "node"
              ? 7
              : k === "phasor"
                ? 11
                : k === "base"
                  ? 8
                  : i
          }
        />
        <span className="tag">CHAPTER {num(i)}</span>
        {!lab && <Save id={i} />}
        <div className="details">
          <h3>
            {lab ? (
              <a className="open" href={"#lab/" + k}>
                {lab[0]}
              </a>
            ) : (
              <button className="open" onClick={() => open(i)}>
                {chapters[i - 1].title}
              </button>
            )}
          </h3>
          <p>{lab ? lab[1] : description[i - 1][0]}</p>
          <div className="meta">
            {lab ? (
              <>
                <SlidersHorizontal size={17} />
                ปรับค่าจำลอง<b>เปิดเครื่องมือ ↗</b>
              </>
            ) : (
              <>
                <BookOpen size={17} />
                {total
                  ? finished
                    ? "เรียนจบแล้ว"
                    : completed + " / " + total + " บทเรียน"
                  : "สารบัญเท่านั้น"}
                {has && <b>มีห้องทดลอง</b>}
              </>
            )}
          </div>
        </div>
      </article>
    );
  };
  return (
    <>
      {home && <Hero />}
      <section id="library">
        {mode === "book" && (
          <>
            <input
              className="wideSearch"
              aria-label="ค้นหาหัวข้อ"
              type="search"
              placeholder="ค้นหาบทและหัวข้อในสารบัญ"
              value={value}
              onChange={(e) => query(e.target.value)}
            />
            {chapters[chapter - 1] && (
              <div className="panel pad mb-8">
                <ChapterView id={chapter} />
              </div>
            )}
          </>
        )}
        {isLab && (
          <input
            className="wideSearch"
            aria-label="ค้นหาห้องทดลอง"
            type="search"
            placeholder="ค้นหาชื่อห้องทดลอง เลขบท หรือหัวข้อ"
            value={value}
            onChange={(e) => query(e.target.value)}
          />
        )}
        {mode === "tools" && (
          <div className="callout">
            คำนวณจากข้อมูลของคุณ และส่งออกผลเป็น CSV ได้ทุกเครื่องมือ ·
            แยกองค์ประกอบสมมาตรในบทที่ 11 วิเคราะห์ฟอลต์ไม่สมมาตรในบทที่ 12
            จัดสรรกำลังผลิตในบทที่ 13 ตรวจการปลดสายแบบ N−1 ในบทที่ 14
            ประมาณสถานะจากข้อมูลมิเตอร์ในบทที่ 15 และจำลองเสถียรภาพในบทที่ 16
          </div>
        )}
        <div className="row heading">
          <h2>
            {title}
            <span className="count">
              {isLab ? filteredLabCount : ids.length}
            </span>
          </h2>
          <div className="controls">
            {isLab && !q && (
              <button
                type="button"
                className="chip"
                onClick={toggleAllStacks}
              >
                {allOpen ? "พับทั้งหมด" : "กางทั้งหมด"}
              </button>
            )}
            {!isLab && (
              <div className="filter">
                <i>
                  <SlidersHorizontal size={17} />
                </i>
                <select
                  aria-label="กรองบทเรียน"
                  value={filter}
                  onChange={(e) => set(+e.target.value)}
                >
                  {categories.map((s, i) => (
                    <option key={s} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
                <i>
                  <ChevronDown size={16} />
                </i>
              </div>
            )}
            <div className="switch">
              {[LayoutGrid, List].map((Icon, i) => (
                <button
                  key={i}
                  className={state.list === !!i ? "active" : ""}
                  aria-pressed={state.list === !!i}
                  aria-label={i ? "แบบรายการ" : "แบบการ์ด"}
                  onClick={() => update({ list: !!i })}
                >
                  <Icon size={19} />
                </button>
              ))}
            </div>
          </div>
        </div>
        {isLab ? (
          <div className="lab-stacks">
            {labGroups.map(({ id, ch, entries }) => {
              const isOpen = Boolean(q || stacks[id]);
              return (
                <details className="panel lab-stack" open={isOpen} key={id}>
                  <summary
                    className="lab-stack-head"
                    onClick={(e) => {
                      e.preventDefault();
                      if (q) return;
                      setStacks((prev) => ({ ...prev, [id]: !prev[id] }));
                    }}
                  >
                    <span className="lab-stack-left">
                      <span className="lab-stack-num">บทที่ {num(id)}</span>
                      <span className="lab-stack-titles">
                        <strong>{description[id - 1][0]}</strong>
                        <small>{ch.title}</small>
                      </span>
                    </span>
                    <span className="lab-stack-right">
                      <span className="lab-stack-count">
                        {entries.length}{" "}
                        {mode === "tools" ? "เครื่องมือ" : "ห้องทดลอง"}
                      </span>
                      <ChevronDown
                        className="lab-stack-chev"
                        size={18}
                        aria-hidden="true"
                      />
                    </span>
                  </summary>
                  {isOpen && (
                    <div className="lab-stack-body">
                      <div className={"cards" + (state.list ? " list" : "")}>
                        {entries.map((k) => renderCard(k))}
                      </div>
                    </div>
                  )}
                </details>
              );
            })}
            {!labGroups.length && (
              <p className="empty">ไม่พบห้องทดลองที่ตรงกับคำค้นหา</p>
            )}
          </div>
        ) : (
          <div className={"cards" + (state.list ? " list" : "")}>
            {ids.map((k) => renderCard(k))}
            {!ids.length && <p className="empty">ไม่พบบทที่ตรงกับตัวกรอง</p>}
          </div>
        )}
        {!isLab && (
          <>
            {mode === "book" && (
              <div className="mt-6">
                <h3>ภาคผนวก · สารบัญอ้างอิง</h3>
                {appendices.map((ch) => (
                  <details className="panel p-4 mt-3" key={ch.chapter}>
                    <summary>
                      {ch.title} · น. {ch.printedPage} · PDF {ch.pdfPage}
                    </summary>
                    <Sections ch={ch} />
                  </details>
                ))}
              </div>
            )}
            <div className="bento mt-8">
              <div className="panel pad">
                <div className="kicker">CONTINUE LEARNING</div>
                <h2 className="mt-3">{units[state.recent[0] ?? 0][1]}</h2>
                <Progress id={chapterOf(state.recent[0] ?? 0)} />
                <a
                  className="btn primary"
                  href={"#lesson/" + (state.recent[0] ?? 0)}
                >
                  เปิดบทเรียน
                </a>
                <a className="btn second" href="#tools">
                  เครื่องมือวิศวกรรม
                </a>
              </div>
              <Suspense>
                <div className="panel preview">
                  <a href="#lab/wave" className="row">
                    <b>Three-Phase Waveform</b>
                    <ArrowUpRight size={20} />
                  </a>
                  <Wave compact />
                </div>
              </Suspense>
            </div>
          </>
        )}
      </section>
      {opened > 0 && (
        <Modal title={"Chapter " + num(opened)} close={() => open(0)}>
          <ChapterView id={opened} />
        </Modal>
      )}
    </>
  );
}
