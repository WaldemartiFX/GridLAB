import { useState, useRef, useEffect } from "react";
import {
  type Book,
  type Shelf,
  addBook,
  parseShelf,
  storageKey,
  encodeBook,
  withoutBook,
} from "../../simulations/workbook";
const empty: Shelf = { selected: -1, books: [] };
function read() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(storageKey);
    return { shelf: raw !== null ? parseShelf(raw) : empty, raw, warning: "" };
  } catch {
    return {
      shelf: empty,
      raw: undefined,
      warning:
        "อ่านคลังโครงงานไม่ได้ ข้อมูลใหม่จะอยู่ในหน่วยความจำจนปิดหน้า โปรดส่งออกโครงงานเป็นไฟล์",
    };
  }
}
export function useBooks() {
  const [start] = useState(read);
  const raw = useRef(start.raw),
    [shelf, show] = useState(start.shelf),
    [warning, warn] = useState(start.warning);
  const [message, tell] = useState("");
  const [revision, reset] = useState(0);
  const active = shelf.books[shelf.selected];
  const conflict =
    "มีการแก้คลังในหน้าต่างอื่น งานในหน้านี้ยังอยู่ในหน่วยความจำ โปรดส่งออกโครงงานก่อนโหลดหน้าใหม่";
  useEffect(() => {
    function changed(e: StorageEvent) {
      if ((e.key === storageKey || !e.key) && raw.current !== e.newValue)
        warn(conflict);
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  function write(next: Shelf, msg: string, restart = false) {
    const selected = next.books[next.selected];
    if (selected) encodeBook(selected);
    show(next);
    tell(msg);
    if (restart) reset((v) => v + 1);
    try {
      if (raw.current === undefined) return;
      if (localStorage.getItem(storageKey) !== raw.current) {
        warn(conflict);
        return;
      }
      const updated = JSON.stringify(next);
      localStorage.setItem(storageKey, updated);
      raw.current = updated;
      warn("");
    } catch {
      warn(
        "เบราว์เซอร์บันทึกคลังไม่ได้ การแก้ไขอยู่ในหน่วยความจำ โปรดส่งออกโครงงานก่อนออกจากหน้า",
      );
    }
  }
  return {
    shelf,
    active,
    message,
    warning,
    revision,
    tell,
    add: (b: Book, msg: string) => write(addBook(shelf, b), msg, true),
    select: (selected: number) =>
      write(
        { ...shelf, selected },
        "เปลี่ยนโครงงานแล้ว ผังใน Sandbox ยังเหมือนเดิม",
        true,
      ),
    remove: () =>
      write(withoutBook(shelf), "ลบโครงงานแล้ว ผังใน Sandbox ยังคงอยู่", true),
    update: (b: Book, msg = "") =>
      write(
        {
          ...shelf,
          books: shelf.books.map((v, i) => (i === shelf.selected ? b : v)),
        },
        msg,
      ),
  };
}
export type Library = ReturnType<typeof useBooks>;
