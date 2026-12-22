import { describe, it, expect } from "vitest";
import { c, mag, polar, sub, div, mul, power, add } from "../src/math/complex";
import {
  example,
  fourBusProject,
  newGen,
  compile,
  connection,
  direction,
  solveProject,
  emptyProject,
  parseProject,
  removePart,
  type Project,
} from "../src/simulations/gridProject";
import {
  place,
  connect,
  relocate,
  replaceBus,
  revise,
  firstSpace,
  type History,
} from "../src/pages/sandbox/editor";

function near(a: number, b: number, tol = 1e-7) {
  expect(Math.abs(a - b)).toBeLessThan(tol);
}
function pair(): Project {
  return {
    ...emptyProject(),
    slack: 7,
    buses: [
      { id: 9, x: 680, y: 320, kv: 230, load: { mw: 60, mvar: 30 } },
      { id: 7, x: 140, y: 120, kv: 230, gen: newGen(0, 1) },
    ],
    branches: [{ ...connection(1, 7, 9, "line"), r: 0, x: 0.25, b: 0 }],
  };
}
describe("Grid Sandbox · independent electrical checks", () => {
  it("two buses, high voltage solution without relying on solver ordering", () => {
    const model = pair();
    const a = solveProject(model);
    const v = a.buses.find((x) => x.id === 9)!;
    // Vr = a + jb. P = -b/X, Q = (a-a²-b²)/X, Vs=1
    const im = -0.6 * 0.25,
      re = (1 + Math.sqrt(1 - 4 * (0.3 * 0.25 + im ** 2))) / 2;
    near(v.v, Math.hypot(re, im), 1e-9);
    near(v.angle, (Math.atan2(im, re) * 180) / Math.PI);
    near(a.generation, 60);
    near(a.loss, 0);
    near(a.lines[0].to, -60);
    near(a.lines[0].qTo, -30);
    expect(a.lines[0].mva).toBeGreaterThan(Math.hypot(60, 30));
    expect(a.buses[0].id).toBe(7);
  });
  it("reproduces Chapter 9 Fig. 9.4 using the editor format", () => {
    const a = solveProject(fourBusProject());
    near(a.generation, 504.81, 0.005);
    near(a.demand, 500);
    near(a.loss, 4.81, 0.005);
    near(a.buses[0].mw, 186.81, 0.005);
    near(a.buses[0].mvar, 114.5, 0.005);
    near(a.buses[3].mvar, 181.43, 0.005);
    [
      [1, 0],
      [0.982, -0.976],
      [0.969, -1.872],
      [1.02, 1.523],
    ].forEach(([v, d], i) => {
      near(a.buses[i].v, v, 0.0005);
      near(a.buses[i].angle, d, 0.0005);
    });
  });
  it("checks each π and transformer terminal, all bus balances, and ratings in 36 varied cases", () => {
    for (const scale of [0.5, 0.8, 1, 1.2])
      for (const first of [0.99, 1, 1.03])
        for (const second of [0.98, 1, 1.02]) {
          const p = example();
          for (const n of p.buses) if (n.load) n.load.mw *= scale;
          p.branches[0].tap = first;
          p.branches[6].tap = second;
          const solved = solveProject(p);
          expect(solved.residual).toBeLessThan(2e-6);
          expect(solved.err).toBeLessThanOrEqual(1e-9);
          const voltage = (id: number) => {
            const b = solved.buses.find((b) => b.id === id)!;
            return polar(b.v, b.angle);
          };
          let heat = 0;
          const injections = p.buses.map(() => c(0));
          p.branches.forEach((e, i) => {
            const a = voltage(e.from),
              b = voltage(e.to);
            const current = div(sub(mul(c(e.tap), a), b), c(e.r, e.x));
            const sh = c(0, e.b / 2);
            const left = power(a, add(mul(c(e.tap), current), mul(sh, a)));
            const right = power(b, sub(mul(sh, b), current));
            injections[e.from - 1] = add(injections[e.from - 1], left);
            injections[e.to - 1] = add(injections[e.to - 1], right);
            const flow = solved.lines[i];
            near(flow.from, 100 * left.re);
            near(flow.to, 100 * right.re);
            near(flow.qFrom, 100 * left.im);
            near(flow.qTo, 100 * right.im);
            near(
              flow.loading!,
              (10000 * Math.max(mag(left), mag(right))) / e.rating,
            );
            heat += 100 * e.r * mag(current) ** 2;
          });
          near(heat, solved.loss);
          p.buses.forEach((b, i) => {
            near(
              injections[i].re * 100,
              solved.buses[i].mw - (b.load?.mw ?? 0),
              1.1e-7,
            );
            near(
              injections[i].im * 100,
              solved.buses[i].mvar - (b.load?.mvar ?? 0),
              1.1e-7,
            );
          });
        }
  });
  it("enforces the off-nominal tap on the sending side only", () => {
    const p = pair();
    delete p.buses[0].load;
    p.buses[1].kv = 13.8;
    p.branches[0] = { ...connection(4, 7, 9, "transformer"), tap: 1.04 };
    const r = solveProject(p);
    near(r.buses[1].kv!, 230 * 1.04);
    near(r.lines[0].mva, 0);
    expect(direction(r.lines[0])).toBe("idle");
  });
  it("splits identical parallel line flows and removes charging from open lines", () => {
    const p = pair();
    p.branches[0].b = 0.04;
    p.branches.push({ ...p.branches[0], id: 2 });
    const both = solveProject(p);
    near(both.lines[0].from, 30);
    near(both.lines[0].qTo, -15);
    p.branches[0].on = false;
    const a = solveProject(p);
    expect(a.lines[0]).toMatchObject({
      mva: 0,
      loading: 0,
      from: 0,
      to: 0,
      qFrom: 0,
      qTo: 0,
    });
    near(a.lines[1].from, 60);
    expect(direction(a.lines[0])).toBe("idle");
  });
  it("uses solved end powers for direction, even after branch reversal or charge losses", () => {
    const p = pair();
    expect(direction(solveProject(p).lines[0])).toBe("forward");
    Object.assign(p.branches[0], { from: 9, to: 7 });
    const r = solveProject(p);
    expect(direction(r.lines[0])).toBe("reverse");
    expect(direction({ ...r.lines[0], from: 0.05, to: 0.02 })).toBe("both");
    near(r.lines[0].from, -60);
    near(r.buses[0].mw, 60);
  });
  it("applies two different generator limits and preserves requested controls", () => {
    const p = example();
    p.buses[3].gen = newGen(45, 1.04);
    for (const k of [2, 3])
      Object.assign(p.buses[k].gen!, { limited: true, max: 10 });
    const copy = JSON.stringify(p);
    const r = solveProject(p);
    expect(r.rounds).toBe(3);
    for (const k of [2, 3]) {
      expect(r.buses[k].kind).toBe("PQ");
      expect(r.buses[k].limit).toBe("max");
      near(r.buses[k].mvar, 10);
      expect(r.buses[k].v).toBeLessThan(p.buses[k].gen!.v);
    }
    expect(JSON.stringify(p)).toBe(copy);
  });
  it("retains the slack and reports a reactive violation, voltage excursions and overload", () => {
    const p = example();
    Object.assign(p.buses[0].gen!, { limited: true, max: 5, v: 1.06 });
    p.branches[1].rating = 1;
    const r = solveProject(p);
    expect(r.buses[0].kind).toBe("Slack");
    expect(r.buses[0].alert).toBe(true);
    expect(r.lines[1].over).toBe(true);
    expect(r.warnings.join(" ")).toMatch(/อ้างอิง/);
  });
  it("rejects islands, mixed kV for a line, invalid Q limits and a nonconvergent case", () => {
    const p = example();
    p.branches[6].on = false;
    expect(() => solveProject(p)).toThrow(/B6/);
    p.branches[6].on = true;
    p.buses[1].kv = 115;
    expect(() => compile(p)).toThrow(/ต่างระดับ/);
    p.buses[1].kv = 230;
    p.buses[4].load!.mw = 3000;
    expect(() => solveProject(p)).toThrow(/หาคำตอบไม่ได้/);
    Object.assign(p.buses[2].gen!, { limited: true, min: 100 });
    expect(() => solveProject(p)).toThrow(/ต่ำสุด/);
    expect(() => compile(emptyProject())).toThrow(/บัส/);
  });
});

describe("editor and persistence", () => {
  it("moves loads and generators without duplicating power or losing the reference", () => {
    const p = example();
    const moved = relocate(p, "load", 5, 2);
    expect(moved.buses[1].load).toEqual({ mw: 80, mvar: 26 });
    expect(moved.buses[4].load).toBeUndefined();
    expect(solveProject(moved).demand).toBe(190);
    expect(() => relocate(p, "load", 5, 6)).toThrow();
    const next = relocate(p, "gen", 1, 2);
    expect(next.slack).toBe(2);
    expect(p.slack).toBe(1);
    expect(solveProject(next).buses[0].id).toBe(2);
    expect(() => relocate(p, "gen", 3, 1)).toThrow();
  });
  it("creates a complete project from a blank drawing and retains attachments", () => {
    let p = emptyProject();
    p = place(p, "gen", firstSpace(p)).project;
    p = place(p, "load", firstSpace(p)).project;
    p = connect(p, "line", 1, 2).project;
    const r = solveProject(p);
    expect(r.demand).toBe(50);
    expect(p.slack).toBe(1);
    const moved = replaceBus(p, { ...p.buses[1], x: 700, y: 230 });
    expect(solveProject(moved)).toEqual(r);
    expect(parseProject(JSON.stringify(moved))).toEqual(moved);
    expect(() => place(p, "gen", firstSpace(p), 1)).toThrow(/แล้ว/);
    expect(() => connect(p, "line", 1, 1)).toThrow();
    expect(() => place(p, "bus", p.buses[0])).toThrow();
  });
  it("removes incident branches only, reassigns Slack and supports redo", () => {
    const p = example();
    const q = removePart(p, { kind: "bus", id: 1 });
    expect(q.slack).toBe(3);
    expect(q.branches).toHaveLength(p.branches.length - 1);
    expect(solveProject(q).buses[0].id).toBe(3);
    const z = removePart(q, { kind: "gen", id: 3 });
    expect(z.slack).toBeNull();
    expect(() => solveProject(z)).toThrow(/อ้างอิง/);
    let h: History = { past: [], now: p, future: [] };
    h = revise(revise(h, q), "undo");
    expect(h.now).toEqual(p);
    expect(revise(h, "redo").now).toEqual(q);
    expect(revise(h, z).future).toEqual([]);
  });
  it("preserves valid unfinished work but rejects malformed imports", () => {
    expect(parseProject(JSON.stringify(emptyProject()))).toEqual(
      emptyProject(),
    );
    const p = pair(),
      e = p.branches[0];
    for (const input of [
      "{",
      "[]",
      "null",
      '{"version":1}',
      " ".repeat(100001),
    ])
      expect(() => parseProject(input)).toThrow();
    for (const bad of [
      { ...p, version: 2 },
      { ...p, slack: 9 },
      { ...p, buses: [...p.buses, p.buses[0]] },
      { ...p, branches: [e, e] },
      { ...p, buses: Array(13).fill(p.buses[0]) },
      { ...p, buses: [null] },
      ...[
        { x: 0 },
        { rating: -1 },
        { from: 19 },
        { b: 3 },
        { r: "0.2" },
        { on: 1 },
        { type: "foo" },
        { tap: 1.1 },
        { id: -1 },
        { extra: true },
      ].map((change) => ({ ...p, branches: [{ ...e, ...change }] })),
    ])
      expect(() => parseProject(JSON.stringify(bad))).toThrow();
  });
});
