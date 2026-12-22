import { parseProject, validate, type Project } from "./gridProject";
import { attached, branchId, defaults } from "./relay";

export type Scenario = {
  id: number;
  name: string;
  note: string;
  time: string;
  fault: boolean;
  grid: Project;
};
export type Book = {
  format: "GRIDLAB-workbook";
  version: 1;
  name: string;
  author: string;
  objective: string;
  conclusion: string;
  cases: Scenario[];
  a: number;
  b: number;
};
export type Shelf = { selected: number; books: Book[] };
export const liveName = "ผังปัจจุบัน";
export const storageKey = "gridlab.workbooks.v1";
export const maxArchive = 16 * 1024 * 1024;
const requireValue = (ok: unknown) => {
  if (!ok) throw Error("ข้อมูลโครงงานไม่ถูกต้อง โปรดตรวจรูปแบบไฟล์และรายการสถานการณ์");
};
const isId = (n: number) => Number.isSafeInteger(n) && n > 0;
const validText = (x: string, max: number) =>
  typeof x === "string" && x.length <= max && !x.includes("\u0000");
function fields(x: object, expected: string) {
  requireValue(
    x &&
      typeof x === "object" &&
      !Array.isArray(x) &&
      Object.keys(x).sort().join(" ") === expected,
  );
}
export function nameFor(name: string, other: string[]) {
  const value = name.trim();
  if (!value || !validText(value, 100))
    throw Error("ระบุชื่อความยาว 1–100 ตัวอักษร");
  if (other.includes(value))
    throw Error("มีชื่อนี้อยู่แล้ว โปรดใช้ชื่ออื่นเพื่อแยกผลการทดลอง");
  return value;
}
export function uniqueName(base: string, names: string[]) {
  let name = base;
  for (let i = 2; names.includes(name); i++)
    name = base.slice(0, 89) + " (" + i + ")";
  return name;
}
export function currentCase(p: Project, fault: boolean): Scenario {
  return {
    id: 0,
    name: liveName,
    note: "",
    time: "",
    fault,
    grid: fault && !p.protection ? { ...p, protection: defaults(p) } : p,
  };
}
export function capture(
  s: Scenario,
  others: Scenario[],
  name: string,
  note: string,
): Scenario {
  const id = others.reduce((v, x) => Math.max(v, x.id), 0) + 1;
  return {
    id,
    name: nameFor(
      name,
      others.map((c) => c.name),
    ),
    note: note.trim(),
    time: new Date().toISOString(),
    fault: s.fault,
    grid: parseProject(JSON.stringify(s.grid)),
  };
}
export function createBook(
  name: string,
  s: Scenario,
  baseName = "กรณีฐาน",
  note = "",
): Book {
  const first = capture(s, [], baseName, note);
  return {
    format: "GRIDLAB-workbook",
    version: 1,
    name: nameFor(name, []),
    author: "",
    objective: "",
    conclusion: "",
    cases: [first],
    a: first.id,
    b: 0,
  };
}
export function appendCase(
  book: Book,
  s: Scenario,
  name: string,
  note: string,
): Book {
  const row = capture(s, book.cases, name, note);
  return { ...book, cases: [...book.cases, row], b: row.id };
}
export function withoutCase(book: Book, id: number): Book {
  const cases = book.cases.filter((s) => s.id !== id);
  if (!cases.length) throw Error("โครงงานต้องมีอย่างน้อยหนึ่งสถานการณ์");
  const a = book.a === id ? cases[0].id : book.a;
  return { ...book, cases, a, b: book.b === id || book.b === a ? 0 : book.b };
}
export function checkBook(b: Book) {
  fields(b, "a author b cases conclusion format name objective version");
  requireValue(
    b.format === "GRIDLAB-workbook" &&
      b.version === 1 &&
      validText(b.name, 100) &&
      b.name.trim() === b.name &&
      b.name.length > 0,
  );
  requireValue(
    validText(b.author, 150) &&
      validText(b.objective, 4000) &&
      validText(b.conclusion, 4000),
  );
  requireValue(Array.isArray(b.cases) && b.cases.length);
  const ids = new Set<number>(),
    names = new Set<string>();
  for (const s of b.cases) {
    fields(s, "fault grid id name note time");
    requireValue(
      isId(s.id) &&
        s.id <= 1e9 &&
        !ids.has(s.id) &&
        validText(s.name, 100) &&
        s.name.trim() === s.name &&
        s.name.length &&
        !names.has(s.name),
    );
    requireValue(
      validText(s.note, 4000) &&
        validText(s.time, 32) &&
        Number.isFinite(Date.parse(s.time)) &&
        new Date(s.time).toISOString() === s.time,
    );
    requireValue(typeof s.fault === "boolean");
    validate(s.grid);
    requireValue(!s.fault || !!s.grid.protection);
    requireValue(!s.grid.protection || attached(s.grid, s.grid.protection));
    ids.add(s.id);
    names.add(s.name);
  }
  requireValue(ids.has(b.a) && b.a !== b.b && (b.b === 0 || ids.has(b.b)));
  return b;
}
export function encodeBook(book: Book) {
  const data = JSON.stringify(checkBook(book));
  if (new TextEncoder().encode(data).byteLength > maxArchive)
    throw Error("โครงงานใหญ่กว่า 16 MB กรุณาแยกเป็นโครงงานใหม่");
  return data;
}
export function parseShelf(raw: string): Shelf {
  const shelf: Shelf = JSON.parse(raw);
  fields(shelf, "books selected");
  requireValue(
    Array.isArray(shelf.books) &&
      Number.isInteger(shelf.selected) &&
      (shelf.books.length
        ? shelf.selected >= 0 && shelf.selected < shelf.books.length
        : shelf.selected === -1),
  );
  shelf.books.forEach(checkBook);
  requireValue(
    new Set(shelf.books.map((b) => b.name)).size === shelf.books.length,
  );
  return shelf;
}
export function openDocument(raw: string): { book: Book } | { grid: Project } {
  if (new TextEncoder().encode(raw).length > maxArchive)
    throw Error("ไฟล์โครงงานเกิน 16 MB");
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    throw Error("อ่านไฟล์ไม่ได้ กรุณาเลือกไฟล์ JSON ของ GRIDLAB");
  }
  if (doc?.format !== undefined) return { book: checkBook(doc) };
  return { grid: parseProject(raw) };
}
export function addBook(shelf: Shelf, book: Book): Shelf {
  const name = uniqueName(
    book.name,
    shelf.books.map((b) => b.name),
  );
  return {
    selected: shelf.books.length,
    books: [...shelf.books, { ...book, name }],
  };
}
export function withoutBook(shelf: Shelf): Shelf {
  const books = shelf.books.filter((_, i) => i !== shelf.selected);
  return { books, selected: Math.min(shelf.selected, books.length - 1) };
}
export function sameGrid(a: Scenario, b: Scenario) {
  return (
    a.fault === b.fault && JSON.stringify(a.grid) === JSON.stringify(b.grid)
  );
}
// A portable project must never depend on a different browser's current drawing.
export function portable(book: Book, live: Scenario): Book {
  if (book.b) return book;
  const row = book.cases.find((s) => sameGrid(s, live));
  if (row) return { ...book, b: row.id === book.a ? 0 : row.id };
  return appendCase(
    book,
    live,
    uniqueName(
      liveName,
      book.cases.map((c) => c.name),
    ),
    "แนบผังที่ใช้เปรียบเทียบขณะส่งออก",
  );
}
export function trial(base: Scenario, percent: number, outage: string) {
  if (!Number.isFinite(percent) || percent < 0 || percent > 500)
    throw Error("ระบุโหลดระหว่าง 0 ถึง 500% ของกรณี A");
  if (outage && !base.grid.branches.some((e) => e.on && branchId(e) === outage))
    throw Error("เลือกสาขาที่ต่อใช้งานอยู่ในกรณี A");
  const grid: Project = {
    ...base.grid,
    buses: base.grid.buses.map((b) =>
      b.load && percent !== 100
        ? {
            ...b,
            load: {
              mw: (b.load.mw * percent) / 100,
              mvar: (b.load.mvar * percent) / 100,
            },
          }
        : b,
    ),
    branches: base.grid.branches.map((e) =>
      branchId(e) === outage ? { ...e, on: false } : e,
    ),
  };
  const detached = !!grid.protection && !attached(grid, grid.protection);
  if (detached) delete grid.protection;
  validate(grid);
  const name = "โหลด " + percent + "%" + (outage ? " · ปลด " + outage : "");
  const note =
    "ทดลองจาก " +
    base.name +
    " ปรับ P และ Q ของโหลดทุกบัสเป็น " +
    percent +
    "%" +
    (outage ? " และปลด " + outage : "") +
    (detached ? " · งดจำลองฟอลต์เพราะสาขาที่ปลดเป็นจุดวัดหรือจุดฟอลต์" : "");
  return { ...base, grid, name, note, fault: !detached && base.fault };
}
