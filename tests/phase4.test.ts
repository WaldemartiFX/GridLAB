import { describe, it, expect } from "vitest";
import {
  example,
  studyProject,
  solveProject,
} from "../src/simulations/gridProject";
import { feeder } from "../src/simulations/faultNetwork";
import {
  createBook,
  withoutBook,
  appendCase,
  addBook,
  parseShelf,
  encodeBook,
  portable,
  openDocument,
  withoutCase,
  currentCase,
  trial,
} from "../src/simulations/workbook";
import {
  analyze,
  compare,
  eventComparison,
} from "../src/simulations/scenarioResults";
import { zbus, outage } from "../src/simulations/gridStudy";
import { report, comparisonCsv } from "../src/pages/sandbox/report";
import { testSystem } from "../src/simulations/studyCases";

function sample() {
  const base = currentCase(example(), false);
  const a = createBook("โครงงาน", base);
  const grid = example();
  grid.buses[4].load!.mw = 120;
  const plus = currentCase(grid, false);
  const book = appendCase(a, plus, "โหลดสูง", "เพิ่มโหลด");
  const left = analyze(base.grid),
    right = analyze(grid);
  return {
    base,
    plus,
    book,
    left,
    right,
    pair: { a: book.cases[0], b: book.cases[1], left, right },
  };
}
describe("Engineering Sandbox · local and portable projects", () => {
  it("keeps frozen inputs, rejects duplicate names and safely imports copies", () => {
    const { book, plus } = sample();
    plus.grid.buses[4].load!.mw = 22;
    expect(book.cases[1].grid.buses[4].load!.mw).toBe(120);
    expect(() => appendCase(book, plus, "โหลดสูง", "")).toThrow();
    const saved = addBook({ selected: -1, books: [] }, book);
    const copy = addBook(saved, book);
    expect(copy.books[1].name).toBe("โครงงาน (2)");
    expect(parseShelf(JSON.stringify(copy))).toEqual(copy);
    expect(withoutBook(copy)).toEqual(saved);
    expect(withoutCase(book, book.a).b).toBe(0);
    expect(openDocument(JSON.stringify(book))).toEqual({ book });
    expect(openDocument(JSON.stringify(plus.grid))).toEqual({
      grid: plus.grid,
    });
  });
  it("materializes an unsaved B exactly once when exporting, including fault settings", () => {
    const { book, base, plus } = sample();
    const live = { ...book, b: 0 };
    expect(portable(live, base).cases).toHaveLength(2);
    expect(portable(live, plus).b).toBe(2);
    const ready = portable(live, currentCase(example(), true));
    expect(ready.cases).toHaveLength(3);
    expect(ready.cases[2].grid.protection?.target).toBe("B6");
    expect(openDocument(encodeBook(ready))).toEqual({ book: ready });
    expect(live.cases).toHaveLength(2);
  });
  it("validates every nested record before import, including inactive cases", () => {
    const { book } = sample();
    const encode = (override: object) =>
      JSON.stringify({ ...book, ...override });
    for (const bad of [
      { version: 2 },
      { format: "other" },
      { a: 99 },
      { a: 2, b: 2 },
      { cases: [] },
      { cases: [...book.cases, book.cases[0]] },
      { author: {} },
      { name: "" },
      { unexpected: 2 },
    ]) {
      expect(() => openDocument(encode(bad))).toThrow();
    }
    for (const bad of [
      { name: "" },
      { time: "today" },
      { fault: true },
      { note: "x".repeat(4001) },
      { grid: { ...example(), slack: 9 } },
      { result: { loss: 0 } },
    ]) {
      expect(() =>
        openDocument(
          encode({
            cases: [
              ...book.cases,
              { ...book.cases[0], id: 3, name: "test", ...bad },
            ],
          }),
        ),
      ).toThrow();
    }
    expect(() =>
      parseShelf(JSON.stringify({ selected: 1, books: [book] })),
    ).toThrow();
  });
  it("exports literal notes, proper CSV quoting, and a standalone report with correct scope", () => {
    const { book, pair, base } = sample();
    book.conclusion = "</p><script>never()</script>";
    book.name = "=SUM(A1,A2)";
    pair.b.note = 'x,"a"';
    const csv = comparisonCsv(book, pair);
    expect(csv).toContain("'=SUM(A1,A2)");
    expect(csv).toContain('"x,""a"""');
    const more = appendCase(book, base, "กรณีที่สาม", "");
    const html = report(more, pair, true);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("กรณีที่สาม");
    expect(report(more, pair, false)).not.toContain("กรณีที่สาม");
    expect(
      report(book, { ...pair, b: base, right: pair.left }, false).match(
        /class="case"/g,
      ),
    ).toHaveLength(1);
  });
});
describe("Engineering comparisons · consistent electrical basis", () => {
  it("matches the six-bus benchmark and inverts the sign after swapping the cases", () => {
    const { left, right } = sample();
    const a = compare(left, right),
      b = compare(right, left);
    expect(a.changes.rows).toEqual([["B5 · โหลด (MW)", 80, 120]]);
    expect(a.summary.rows[0][3]).toBe(40);
    expect(a.summary.rows[2][3]).toBeCloseTo(0.998173, 5);
    expect(a.summary.rows[5][3]).toBeCloseTo(26.943829, 5);
    expect(b.summary.rows[2][3]).toBeCloseTo(-0.998173, 5);
    expect(a.buses.rows[4][3]).toBeCloseTo(-0.00380683, 7);
    const opened = analyze(
      trial(currentCase(right.grid, false), 100, "L4").grid,
    );
    const both = compare(left, opened);
    expect(both.buses.rows[4][3]).toBeCloseTo(-0.018227916, 7);
    expect(both.summary.rows[2][3]).toBeCloseTo(2.25153655, 7);
  });
  it("matches IDs across ordering changes, adjusts angle origins and skips rewired branches", () => {
    const { left } = sample(),
      p = example();
    p.buses.reverse();
    p.branches.reverse();
    const other = analyze(p);
    for (const row of compare(left, other).buses.rows)
      expect(row[3]).toBeCloseTo(0, 8);
    const shifted = {
      ...other,
      r: {
        ...other.r!,
        buses: other.r!.buses.map((v) => ({ ...v, angle: v.angle + 357 })),
      },
    };
    for (const row of compare(left, shifted).buses.rows)
      expect(row[6]).toBeCloseTo(0, 7);
    const q = example();
    q.branches[3].to = 3;
    const delta = compare(left, analyze(q));
    const lines = delta.branches.rows.filter((row) =>
      String(row[0]).startsWith("L4 "),
    );
    expect(lines).toHaveLength(2);
    expect(lines.every((r) => r[3] === null)).toBe(true);
  });
  it("does not use missing ratings, failed solves or isolated buses as zeros", () => {
    const s = analyze(testSystem("14"));
    expect(s.loading).toBeNull();
    const a = sample().base;
    const b = trial(a, 100, "T7");
    const diff = compare(analyze(a.grid), analyze(b.grid));
    expect(diff.summary.rows[2][3]).toBeNull();
    expect(diff.buses.rows.every((r) => r[3] == null)).toBe(true);
    expect(diff.branches.rows.every((r) => r[3] == null)).toBe(true);
  });
  it("keeps protection, failures and uncleared faults distinct", () => {
    const p = feeder(),
      a = analyze(p);
    const q = feeder();
    q.protection!.primary.fail = true;
    const b = analyze(q);
    expect(compare(a, b).summary.rows[13][3]).toBeCloseTo(0.981894322, 7);
    expect(eventComparison(a, b).rows.at(-1)![2]).toBe("B2, B3");
    const t = feeder();
    t.protection!.primary.fail = t.protection!.backup.fail = true;
    const f = analyze(t);
    expect(f.faultStatus).toContain("ยังไม่แยก");
    expect(compare(a, f).summary.rows[13][3]).toBeNull();
    const drop = trial(currentCase(feeder(), true), 100, "L1");
    expect(drop.fault).toBe(false);
    expect(drop.grid.protection).toBeUndefined();
    expect(drop.note).toContain("งดจำลอง");
  });
  it("applies load scaling to P and Q, rejects invalid settings and restores A before each outage", () => {
    const s = sample().base;
    const other = trial(s, 120, "L4");
    expect(other.grid.buses[4].load!.mw).toBe(96);
    expect(other.grid.buses[4].load!.mvar).toBeCloseTo(31.2);
    expect(other.grid.branches[3].on).toBe(false);
    expect(() => trial(s, NaN, "")).toThrow();
    expect(() => trial(s, 100, "T2")).toThrow();
    expect(() => trial(other, 100, "L4")).toThrow();
    expect(outage(s, "T7").problem).toMatch(/แยก/);
    const l4 = outage(s, "L4");
    const p = example();
    p.branches[3].on = false;
    expect(l4.loss).toBeCloseTo(solveProject(p).loss, 9);
    expect(s.grid).toEqual(example());
  });
  it("checks the reduced inverse for a radial series network and rejects a singular full matrix", () => {
    const { Y, ids } = studyProject(feeder()).trace;
    expect(() => zbus(Y, ids, false)).toThrow();
    const short = zbus(Y, ids, true);
    expect(short.ids).toEqual([2, 3]);
    expect(short.z[1][1].im).toBeCloseTo(0.2, 10);
    expect(short.z[0][1].re).toBeCloseTo(0.01, 10);
    expect(short.residual).toBeLessThan(1e-10);
    const big = studyProject(testSystem("118")).trace;
    const full = zbus(big.Y, big.ids, false);
    expect(full.ids[0]).toBe(69);
    expect(full.residual).toBeLessThan(1e-7);
  });
});
