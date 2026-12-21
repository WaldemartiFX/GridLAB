import { memo, useEffect, useRef, useState } from "react";
import { BookOpen, FlaskConical, Pause, Play } from "lucide-react";
import { drawScene } from "../visualizations/template";
import { useStudy } from "../state";
let markup: string;
const Scene = memo(function Scene({ paused }: { paused: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current!,
      mobile = matchMedia("(max-width:760px)");
    function size() {
      el.setAttribute(
        "viewBox",
        mobile.matches ? "500 0 740 440" : "0 0 1240 440",
      );
      el.setAttribute(
        "preserveAspectRatio",
        mobile.matches ? "xMidYMax meet" : "none",
      );
    }
    size();
    mobile.addEventListener("change", size);
    return () => mobile.removeEventListener("change", size);
  }, []);
  useEffect(() => {
    const el = ref.current!;
    let visible = true;
    function sync() {
      if (paused || !visible || document.hidden) el.pauseAnimations();
      else el.unpauseAnimations();
    }
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);
  return (
    <svg
      ref={ref}
      className="heroart"
      role="img"
      aria-label="ภาพประกอบเสาสายส่งไฟฟ้า จุดแสงเป็นภาพตกแต่ง"
      dangerouslySetInnerHTML={{ __html: (markup ??= drawScene()) }}
    />
  );
});
export function Hero() {
  const { state } = useStudy(),
    [paused, pause] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  return (
    <section className="hero">
      <Scene paused={paused} />
      <div className="intro">
        <div className="micro">ELECTRICAL ENGINEERING</div>
        <h1>
          Power System
          <br />
          <span>Analysis</span>
        </h1>
        <p>
          เรียนรู้การวิเคราะห์ระบบไฟฟ้ากำลัง
          <br />
          ผ่านบทเรียนและการจำลองแบบโต้ตอบ
        </p>
        <div className="actions">
          <a className="btn primary" href={"#lesson/" + (state.recent[0] ?? 0)}>
            <BookOpen size={20} />
            {state.recent.length ? "เรียนต่อ" : "เริ่มเรียน"}
          </a>
          <a className="btn outline" href="#lab">
            <FlaskConical size={20} />
            ห้องทดลอง
          </a>
        </div>
      </div>
      <button
        className="pause"
        aria-label={paused ? "เล่นภาพเคลื่อนไหว" : "หยุดภาพเคลื่อนไหว"}
        onClick={() => pause(!paused)}
      >
        {paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
    </section>
  );
}
