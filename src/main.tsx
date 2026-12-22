import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Bookmark,
  FlaskConical,
  House,
  Menu,
  Moon,
  Search,
  Sun,
  Calculator,
  Network,
  X,
} from "lucide-react";
import { StudyProvider, useStudy } from "./state";
import { Library, SearchBox } from "./pages/Library";
import { labIds, type LabId, units } from "./content/catalog";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/noto-sans-thai";
import "./styles/app.css";

const Reader = lazy(() => import("./pages/Lesson"));
const Laboratory = lazy(() => import("./pages/Laboratory"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Sandbox = lazy(() => import("./pages/sandbox/Sandbox"));
const nav = [
  ["home", "หน้าหลัก", House],
  ["book", "บทเรียน", BookOpen],
  ["lab", "ห้องทดลอง", FlaskConical],
  ["tools", "เครื่องมือ", Calculator],
  ["sandbox", "Sandbox", Network],
  ["save", "ที่บันทึกไว้", Bookmark],
] as const;
function route() {
  return location.hash.slice(1) || "home";
}
function App() {
  const [path, go] = useState(route),
    [menu, show] = useState(false),
    [search, find] = useState(false);
  const { state, update } = useStudy();
  const [page, id] = path.split("/");
  useEffect(() => {
    const change = () => {
      go(route());
      show(false);
      find(false);
      window.scrollTo({ top: 0, behavior: "instant" });
      document.querySelector("main")?.focus({ preventScroll: true });
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") show(false);
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  const active = page === "lesson" ? "book" : page;
  const validLab = labIds.includes(id as LabId);
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main")?.focus();
        }}
      >
        ข้ามไปยังเนื้อหา
      </a>
      <header>
        <div className="wrap row">
          <a className="brand" href="#home" onClick={() => show(false)}>
            <svg aria-hidden viewBox="0 0 40 42">
              <path fill="#00ad94" d="M20 0 38 10V31L20 42 2 31V10Z" />
              <path fill="#08283c" d="M20 5 34 13V29L20 37 6 29V13Z" />
              <path fill="#66ffda" d="M24 5 10 23H19L16 37 30 17H21Z" />
            </svg>
            GRIDLAB
          </a>
          <nav
            aria-label="หน้าหลักและเมนู"
            id="nav"
            className={menu ? "reveal" : ""}
          >
            {nav.map(([k, title, Icon]) => (
              <a
                href={"#" + k}
                key={k}
                onClick={() => show(false)}
                className={active === k ? "active" : ""}
                aria-current={active === k ? "page" : undefined}
              >
                <Icon size={18} />
                {title}
              </a>
            ))}
          </nav>
          <div className="tools">
            <button
              className="icon"
              aria-label="ค้นหาบทเรียน"
              onClick={() => {
                find(true);
                show(false);
              }}
            >
              <Search size={20} />
            </button>
            <span className="sep" />
            <button
              className="icon"
              aria-label="เปลี่ยนธีม"
              aria-pressed={state.dark}
              onClick={() => update({ dark: !state.dark })}
            >
              {state.dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              className="icon"
              aria-label="เมนู"
              aria-controls="nav"
              aria-expanded={menu}
              id="menu"
              onClick={() => show(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" id="main" tabIndex={-1}>
        <Suspense
          fallback={
            <p className="empty" role="status">
              กำลังเปิดเนื้อหา…
            </p>
          }
        >
          {page === "lesson" && units[+id] ? (
            <Reader key={id} index={+id} />
          ) : page === "save" ? (
            <Dashboard />
          ) : page === "sandbox" ? (
            <Sandbox />
          ) : page === "lab" && validLab ? (
            <Laboratory key={id} id={id as LabId} />
          ) : (
            <Library key={path} mode={page} chapter={+id} />
          )}
        </Suspense>
      </main>
      <footer className="wrap">
        <strong>GRIDLAB</strong>
        <span>Power System Analysis · Grainger &amp; Stevenson</span>
      </footer>
      {search && <SearchBox close={() => find(false)} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <StudyProvider>
    <App />
  </StudyProvider>,
);
