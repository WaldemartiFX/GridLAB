import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { units } from "./content/catalog";
type Progress = {
  dark: boolean;
  list: boolean;
  saved: number[];
  marks: number[];
  done: number[];
  recent: number[];
  quiz: Record<number, boolean>;
};
const key = "gridlab.study.v1";
function read(): Progress {
  const blank: Progress = {
    dark: matchMedia("(prefers-color-scheme: dark)").matches,
    list: false,
    saved: [],
    marks: [],
    done: [],
    recent: [],
    quiz: {},
  };
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!v) return blank;
    for (const k of ["saved", "marks", "done", "recent"] as const) {
      if (!Array.isArray(v[k])) continue;
      blank[k] = Array.from(new Set<number>(v[k])).filter(
        (n) =>
          Number.isInteger(n) &&
          (k === "saved" ? n > 0 && n <= 16 : n >= 0 && n < units.length),
      );
    }
    for (const [k, b] of Object.entries(v.quiz ?? {}))
      if (typeof b === "boolean" && units[+k]) blank.quiz[+k] = b;
    for (const k of ["dark", "list"] as const)
      if (typeof v[k] === "boolean") blank[k] = v[k];
  } catch {}
  return blank;
}
type Store = {
  state: Progress;
  update: (p: Partial<Progress>) => void;
  toggle: (key: "saved" | "done" | "marks", n: number) => void;
};
const Context = createContext<Store>(null!);
export const useStudy = () => useContext(Context);
export function StudyProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState(read),
    [error, warn] = useState(false);
  const update = (p: Partial<Progress>) => set((v) => ({ ...v, ...p }));
  function toggle(key: "saved" | "done" | "marks", n: number) {
    const a = state[key];
    update({ [key]: a.includes(n) ? a.filter((i) => i !== n) : [...a, n] });
  }
  useEffect(() => {
    document.body.classList.toggle("dark", state.dark);
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      warn(true);
    }
  }, [state]);
  return (
    <Context.Provider value={{ state, update, toggle }}>
      {error && (
        <div role="alert">บันทึกลงเครื่องไม่ได้ ความคืบหน้าจะอยู่ถึงปิดหน้านี้เท่านั้น</div>
      )}
      {children}
    </Context.Provider>
  );
}
