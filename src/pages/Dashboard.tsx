import { chapters, units, indexesOf } from "../content/catalog";
import { useStudy } from "../state";
import { Progress } from "../components/parts";
export default function Dashboard() {
  const { state } = useStudy();
  return (
    <section className="page">
      <h1>ที่บันทึกไว้</h1>
      <p>ประวัติการเรียนบนเบราว์เซอร์นี้</p>
      <div className="dashboard">
        <section className="panel pad">
          <h2>ความคืบหน้า</h2>
          {chapters
            .filter((ch) => indexesOf(+ch.chapter).length > 0)
            .map((ch) => (
              <Progress key={ch.chapter} id={+ch.chapter} />
            ))}
          <h3>ผลแบบฝึกหัดล่าสุด</h3>
          <p>
            ถูก {Object.values(state.quiz).filter(Boolean).length} จาก{" "}
            {Object.keys(state.quiz).length} ข้อที่ตอบ
          </p>
          <div className="sections">
            {units.map(([n, t], i) => (
              <a href={"#lesson/" + i} key={n}>
                <span>
                  {n} · {t}
                  {state.done.includes(i) && " ✓ เรียนจบ"}
                </span>
                <b>
                  {state.quiz[i] === undefined
                    ? "—"
                    : state.quiz[i]
                      ? "ถูก"
                      : "ทบทวน"}
                </b>
              </a>
            ))}
          </div>
        </section>
        <section className="pad panel">
          <h2>บุ๊กมาร์ก</h2>
          <div className="sections">
            {state.saved.map((i) => (
              <a key={i} href={"#book/" + i}>
                บทที่ {i} · {chapters[i - 1].title}
              </a>
            ))}
            {state.marks.map((i) => (
              <a key={i} href={"#lesson/" + i}>
                {units[i][1]}
              </a>
            ))}
          </div>
          {!state.saved.length && !state.marks.length && (
            <p>กดไอคอนบุ๊กมาร์กบนการ์ดหรือในบทเรียนเพื่อเก็บไว้อ่านภายหลัง</p>
          )}
          <h3>เปิดล่าสุด</h3>
          <div className="sections">
            {state.recent.map((i) => (
              <a key={i} href={"#lesson/" + i}>
                {units[i][0]} · {units[i][1]}
              </a>
            ))}
          </div>
          {!state.recent.length && (
            <a className="btn primary" href="#lesson/0">
              เริ่มเรียน
            </a>
          )}
        </section>
      </div>
    </section>
  );
}
