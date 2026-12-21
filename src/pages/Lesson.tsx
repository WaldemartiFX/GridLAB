import { lazy, useEffect } from "react";
import { Check } from "lucide-react";
import { useStudy } from "../state";
import {
  units,
  labs,
  chapterOf,
  indexesOf,
  chapters,
  num,
  type LessonContent,
} from "../content/catalog";

import { Save, Reference, Progress } from "../components/parts";
import { EquationBlock } from "../components/EquationBlock";
import Laboratory from "./Laboratory";
const toc = ["แนวคิด", "สมการ", "ตัวอย่าง", "ทดลอง", "แบบฝึกหัด", "สรุปและอ้างอิง"];
function reader(load: () => Promise<{ default: LessonContent[] }>) {
  return lazy(async () => {
    const lessons = (await load()).default;
    return {
      default: ({ index }: { index: number }) => (
        <LessonLayout
          index={index}
          content={lessons[indexesOf(chapterOf(index)).indexOf(index)]}
        />
      ),
    };
  });
}
const chaptersReady = [
  reader(() => import("../content/chapter-01/lessons")),
  reader(() => import("../content/chapter-02/lessons")),
  reader(() => import("../content/chapter-03/lessons")),
  reader(() => import("../content/chapter-04/lessons")),
  reader(() => import("../content/chapter-05/lessons")),
  reader(() => import("../content/chapter-06/lessons")),
  reader(() => import("../content/chapter-07/lessons")),
  reader(() => import("../content/chapter-08/lessons")),
  reader(() => import("../content/chapter-09/lessons")),
  reader(() => import("../content/chapter-10/lessons")),
  reader(() => import("../content/chapter-11/lessons")),
  reader(() => import("../content/chapter-12/lessons")),
  reader(() => import("../content/chapter-13/lessons")),
  reader(() => import("../content/chapter-14/lessons")),
  reader(() => import("../content/chapter-15/lessons")),
  reader(() => import("../content/chapter-16/lessons")),
];
export default function Reader({ index }: { index: number }) {
  const ChapterReader = chaptersReady[chapterOf(index) - 1];
  return <ChapterReader index={index} />;
}
function LessonLayout({
  index: i,
  content: l,
}: {
  index: number;
  content: LessonContent;
}) {
  const { state, update, toggle } = useStudy();
  const [n, title, en, lab, first, last] = units[i],
    chapter = chapterOf(i),
    pdfOffset =
      chapters[chapter - 1].pdfPage - chapters[chapter - 1].printedPage,
    done = state.done.includes(i);
  const [question, options, correct, feedback] = l.quiz;
  useEffect(() => {
    update({ recent: [i, ...state.recent.filter((k) => k !== i)].slice(0, 6) });
  }, [i]);
  return (
    <section className="reader">
      <aside>
        <details open={matchMedia("(min-width: 881px)").matches}>
          <summary>
            {num(chapter)} · {chapters[chapter - 1].title}
          </summary>
          <Progress id={chapter} />
          {units.map(
            ([s, t], j) =>
              chapterOf(j) === chapter && (
                <a
                  aria-current={i === j ? "page" : undefined}
                  key={s}
                  href={"#lesson/" + j}
                >
                  <b>{s}</b> {t} {state.done.includes(j) && "✓"}
                </a>
              ),
          )}
        </details>
        <a href={"#book/" + chapter}>ห้องทดลองและสารบัญบทที่ {chapter}</a>
        <a href="#book">← สารบัญทุกบท</a>
      </aside>
      <article>
        <div className="row">
          <span className="kicker">
            {n} · {en}
          </span>
          <Save unit id={i} />
        </div>
        <h1>{title}</h1>
        <div className="callout">
          <b>เป้าหมาย</b> · {l.aim}
          <br />
          <b>พื้นฐาน</b> · {l.need}
        </div>
        <h2 id="part0">แนวคิด</h2>
        <p>{l.idea}</p>
        <h2 id="part1">ที่มาของสมการ</h2>
        <ol>
          {l.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <EquationBlock tex={l.math} />
        <p>{l.terms}</p>
        <h2 id="part2">ตัวอย่างคำนวณ</h2>
        <ol>
          {l.example.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p>
          <b>การใช้งาน</b> · {l.use}
        </p>
        <div className="callout">
          <b>จุดที่มักพลาด</b> · {l.mistake}
        </div>
        <h2 id="part3">ลองปรับด้วยตัวเอง</h2>
        <p>{l.demo}</p>
        <details className="panel p-4 mt-4" open>
          <summary>{labs[lab][0]}</summary>
          <Laboratory id={lab} embedded lesson={i} />
        </details>
        <a className="textlink" href={"#lab/" + lab}>
          เปิดห้องทดลองเต็มหน้า ↗
        </a>
        {l.extra && (
          <>
            <p>{l.extra.task}</p>
            <details className="panel p-4 mt-4">
              <summary>{labs[l.extra.lab][0]}</summary>
              <Laboratory id={l.extra.lab} embedded lesson={i} />
            </details>
            <a className="textlink" href={"#lab/" + l.extra.lab}>
              เปิด {labs[l.extra.lab][0]} ↗
            </a>
          </>
        )}
        <h2 id="part4">แบบฝึกหัด</h2>
        <fieldset>
          <legend>{question}</legend>
          {options.map((s, k) => (
            <button
              key={k}
              className="answer"
              onClick={() =>
                update({ quiz: { ...state.quiz, [i]: k === correct } })
              }
            >
              {s}
            </button>
          ))}
        </fieldset>
        <div role="status">
          {state.quiz[i] !== undefined && (
            <div className="callout">
              <b>{state.quiz[i] ? "ถูกต้อง" : "ลองอีกครั้ง"}</b> · {feedback}
            </div>
          )}
        </div>
        {l.review?.map(({ question, solution }) => (
          <details className="panel p-4 mt-4" key={question}>
            <summary>{question}</summary>
            <p>{solution}</p>
          </details>
        ))}
        <h2 id="part5">สรุป</h2>
        <p>{l.summary}</p>
        <Reference>
          § {n} · หน้าพิมพ์ {first}
          {last !== first && "–" + last} · PDF {first + pdfOffset}
          {last !== first && "–" + (last + pdfOffset)}
          <br />
          {l.ref}
          <br />
          ตัวอย่าง แบบฝึกหัด และการจำลองเป็นสื่อเสริมที่จัดทำขึ้นใหม่
        </Reference>
        <button
          className="btn primary"
          aria-pressed={done}
          onClick={() => toggle("done", i)}
        >
          <Check size={18} />
          {done ? "เรียนจบแล้ว · ยกเลิก" : "ทำเครื่องหมายว่าเรียนจบ"}
        </button>
        <div className="row mt-8">
          <a href={i ? "#lesson/" + (i - 1) : "#book/1"}>
            ← {i ? "ก่อนหน้า" : "สารบัญ"}
          </a>
          <a href={i < units.length - 1 ? "#lesson/" + (i + 1) : "#save"}>
            {i < units.length - 1 ? "ถัดไป" : "ดูผลการเรียน"} →
          </a>
        </div>
      </article>
      <aside>
        <b>ในบทเรียนนี้</b>
        {toc.map((s, j) => (
          <button
            key={s}
            onClick={() =>
              document.getElementById("part" + j)?.scrollIntoView()
            }
          >
            {s}
          </button>
        ))}
      </aside>
    </section>
  );
}
