import { useEffect, useRef, type ReactNode } from "react";
import { Bookmark, X } from "lucide-react";
import { useStudy } from "../state";
import { chapters, progressFor } from "../content/catalog";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modalhead row">
        <span>{title}</span>
        <button className="icon" aria-label="ปิด" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <div className="pad">{children}</div>
    </dialog>
  );
}
export function Save({ id, unit = false }: { id: number; unit?: boolean }) {
  const { state, toggle } = useStudy(),
    key = unit ? "marks" : "saved",
    on = state[key].includes(id);
  return (
    <button
      className={(unit ? "chip" : "save") + (on ? " on" : "")}
      aria-label={unit ? undefined : "บันทึกบทที่ " + id}
      aria-pressed={on}
      onClick={() => toggle(key, id)}
    >
      <Bookmark size={18} fill={on ? "currentColor" : "none"} />
      {unit && (on ? "บันทึกแล้ว" : "บันทึกบทเรียน")}
    </button>
  );
}
export function Reference({ children }: { children: ReactNode }) {
  return (
    <div className="ref">
      <b>Grainger &amp; Stevenson</b> · <i>Power System Analysis</i> (1994)
      <br />
      {children}
    </div>
  );
}
export function Progress({ id = 1 }: { id?: number }) {
  const { state } = useStudy();
  const { completed, total } = progressFor(id, state.done);
  return (
    <div className="progress">
      <div className="row">
        <b>
          บทที่ {id} · {chapters[id - 1].title}
        </b>
        <span className="whitespace-nowrap">
          {completed} / {total}
        </span>
      </div>
      <progress
        aria-label={"ความคืบหน้าบทที่ " + id}
        value={completed}
        max={total}
      />
    </div>
  );
}
