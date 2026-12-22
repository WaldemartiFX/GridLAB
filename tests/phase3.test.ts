import { describe, it, expect } from "vitest";
import { feeder, kiloamp, snapshot } from "../src/simulations/faultNetwork";
import {
  defaults,
  operate,
  grading,
  checkProtection,
  attached,
} from "../src/simulations/relay";
import { simulate } from "../src/simulations/protection";
import {
  fourBusProject,
  solveProject,
  parseProject,
  example,
} from "../src/simulations/gridProject";
import { systems, testSystem } from "../src/simulations/studyCases";
import {
  c,
  add,
  sub,
  mul,
  mag,
  div,
  polar,
  type Complex,
} from "../src/math/complex";
import { sum } from "../src/simulations/sequences";

const near = (x: Complex, y: Complex = c(0)) =>
  expect(mag(sub(x, y))).toBeLessThan(2e-8);
const cases = ["3Φ", "SLG", "LL", "LLG"] as const;
function unloaded() {
  const p = feeder();
  delete p.buses[2].load;
  return p;
}
describe("Fault networks · independent checks", () => {
  for (const kind of cases)
    it(
      kind +
        " satisfies closed-form radial values and abc fault boundary conditions",
      () => {
        const p = unloaded(),
          a = p.protection!;
        Object.assign(a, { kind, x2: 0.17, xn: 0.04, r: 0.04, x: 0.03 });
        const s = simulate(p, solveProject(p), a).first;
        const [ia, ib, ic] = s.phaseI,
          [va, vb, vc] = s.phaseV,
          zf = c(0.04, 0.03);
        near(s.E, c(1));
        near(s.z[1], c(0.02, 0.4));
        near(s.z[2], c(0.02, 0.37));
        near(s.z[0], c(0.06, 0.8));
        switch (kind) {
          case "3Φ":
            near(ia, div(c(1), c(0.06, 0.43)));
            s.phaseI.forEach((i, k) => near(s.phaseV[k], mul(i, zf)));
            near(sum(s.phaseI));
            break;
          case "SLG":
            near(ia, div(c(3), c(0.22, 1.66)));
            near(ib);
            near(ic);
            near(va, mul(zf, ia));
            break;
          case "LL":
            near(ib, div(c(0, -Math.sqrt(3)), c(0.08, 0.8)));
            near(ia);
            near(add(ib, ic));
            near(sub(vb, vc), mul(zf, ib));
            break;
          case "LLG":
            near(ia);
            near(sub(vb, vc));
            near(vb, mul(zf, add(ib, ic)));
            expect(mag(s.earth)).toBeGreaterThan(0.1);
            break;
        }
        for (const id of ["L2", "L1", "G1"]) {
          const measured = s.meters.get(id)!;
          s.phaseI.forEach((v, k) => near(measured.phase[k], v));
          expect(measured.ground).toBeCloseTo(mag(s.earth), 8);
        }
      },
    );
  it("splits a line at the requested fraction, retains end shunts and clears with both ends open", () => {
    const p = unloaded(),
      a = p.protection!;
    a.target = "L2";
    for (const percent of [1, 30, 50, 99]) {
      a.percent = percent;
      const r = simulate(p, solveProject(p), a);
      const k = 1 + percent / 100;
      near(r.first.z[1], c(0.01 * k, 0.2 + 0.1 * k));
      expect(r.cleared).toBeGreaterThan(0);
      expect(r.final.live.has(0)).toBe(false);
      expect(r.final.peak).toBe(0);
      expect(r.final.opened).toEqual(["L2"]);
    }
    p.branches[1].b = 0.15;
    const ac = solveProject(p);
    const before = snapshot(p, ac, a, new Set(), false);
    const v = ac.buses.map((b) => polar(b.v, b.angle));
    near(before.E, add(mul(c(0.01), v[1]), mul(c(0.99), v[2])));
    expect(before.residual).toBeLessThan(1e-8);
  });
  it("uses AC generator current behind X, local bases, and terminal power before fault", () => {
    const p = example();
    p.branches[0].tap = 1.04;
    const ac = solveProject(p),
      a = defaults(p);
    const r = simulate(p, ac, a);
    const before = r.events[0].state;
    for (const [i, b] of p.branches.entries()) {
      const m = before.meters.get((b.type === "line" ? "L" : "T") + b.id)!;
      const u = ac.buses.find((v) => v.id === b.from)!.v;
      expect(m.max * u * 100).toBeCloseTo(
        Math.hypot(ac.lines[i].from, ac.lines[i].qFrom),
        6,
      );
    }
    const b = ac.buses.find((b) => b.id === 6)!;
    near(r.first.E, polar(b.v, b.angle));
    expect(r.first.kv).toBe(115);
    expect(kiloamp(1, 115)).toBeCloseTo(0.502043712, 7);
    expect(kiloamp(1, 0)).toBeNull();
  });
  for (const id of systems)
    it(
      "solves all four faults on IEEE " +
        id +
        " including non-first slack, shunts and off-nominal taps",
      () => {
        const p = testSystem(id),
          ac = solveProject(p),
          a = defaults(p);
        const copy = JSON.stringify(p);
        for (const kind of cases) {
          const run = simulate(p, ac, { ...a, kind });
          expect(run.first.peak).toBeGreaterThan(0.1);
          for (const e of run.events) {
            expect(e.state.residual).toBeLessThan(1e-7);
            expect(e.current.every(Number.isFinite)).toBe(true);
          }
          if (kind === "3Φ" || kind === "LL") near(run.first.earth);
        }
        expect(JSON.stringify(p)).toBe(copy);
      },
    );
});
describe("Relay characteristic and breaker event order", () => {
  it("uses the three inverse laws, strict pickup and independent instantaneous stage", () => {
    const d = defaults(feeder()).primary;
    d.pickup = 1;
    d.tms = 0.1;
    expect(operate(d, 1)).toBe(Infinity);
    expect(operate(d, 0)).toBe(Infinity);
    expect(operate(d, 2)).toBeCloseTo(1.002902702, 7);
    expect(operate({ ...d, curve: "VI" }, 10)).toBeCloseTo(0.15, 10);
    expect(operate({ ...d, curve: "EI" }, 3)).toBeCloseTo(1, 10);
    expect(operate({ ...d, high: 2 }, 2)).toBe(0);
    expect(() => operate(d, NaN)).toThrow();
  });
  it("integrates the backup until opening, resets below pickup and clears later on primary failure", () => {
    const p = feeder(),
      a = p.protection!,
      ac = solveProject(p);
    const r = simulate(p, ac, a);
    expect(r.first.peak).toBeCloseTo(2.59952709, 7);
    expect(r.cleared).toBeCloseTo(0.529613162, 7);
    expect(r.margin.pass).toBe(true);
    expect(r.margin.gap).toBeCloseTo(0.92189432, 7);
    expect(r.events[2].progress[1]).toBeCloseTo(r.margin.t1 / r.margin.t2, 8);
    expect(r.events.at(-1)!.progress[1]).toBe(0);
    expect([...r.final.live]).toEqual([1, 2]);
    a.primary.fail = true;
    const f = simulate(p, ac, a);
    expect(f.events.map((e) => e.action)).toEqual([
      "before",
      "fault",
      "trip",
      "fail",
      "trip",
      "open",
    ]);
    expect(f.cleared).toBeCloseTo(1.511507484, 8);
    expect([...f.final.live]).toEqual([1]);
    a.backup.fail = true;
    expect(simulate(p, ac, a).cleared).toBeNull();
  });
  it("issues simultaneous trips, keeps latched commands and allows a source breaker to de-energize the entire feeder", () => {
    const p = feeder(),
      a = p.protection!,
      ac = solveProject(p);
    a.primary.high = a.backup.high = 1.5;
    const both = simulate(p, ac, a);
    expect(both.events[2].devices).toEqual([0, 1]);
    expect(both.events[2].time).toBe(0);
    expect(both.events[3].devices).toEqual([0, 1]);
    expect(both.margin.pass).toBe(false);
    expect(both.cleared).toBe(0.06);
    a.backup.at = "G1";
    a.backup.breaker = 200;
    const delayed = simulate(p, ac, a);
    expect(delayed.cleared).toBe(0.06);
    expect(delayed.events.at(-1)?.time).toBe(0.2);
    expect(delayed.final.live.size).toBe(0);
    expect(delayed.final.peak).toBe(0);
  });
  it("does not assume a meshed fault cleared after two opens, recomputes residual relay travel", () => {
    const p = fourBusProject(),
      a = defaults(p),
      ac = solveProject(p);
    const r = simulate(p, ac, a),
      firstOpen = r.events[3];
    expect(r.final.opened).toHaveLength(2);
    expect(r.cleared).toBeNull();
    expect(r.final.peak).toBeGreaterThan(0.1);
    expect(firstOpen.current[1]).not.toBeCloseTo(r.events[1].current[1], 5);
    const predicted =
      firstOpen.time +
      (1 - firstOpen.time / r.margin.t2) *
        operate(a.backup, firstOpen.current[1]);
    expect(r.events[4].time).toBeCloseTo(predicted, 8);
  });
  it("residual relays reject phase faults and high resistance can prevent pickup", () => {
    const p = feeder(),
      a = p.protection!,
      ac = solveProject(p);
    a.primary.element = a.backup.element = "ground";
    expect(simulate(p, ac, a).cleared).toBeNull();
    a.kind = "SLG";
    expect(simulate(p, ac, a).cleared).not.toBeNull();
    a.r = 5;
    expect(simulate(p, ac, a).events).toHaveLength(2);
    expect(grading(a, [0.2, 0.2]).pass).toBeNull();
  });
  it("round-trips settings, keeps old projects readable and rejects bad IDs, selections, ranges and extra keys", () => {
    const p = feeder(),
      a = p.protection!;
    expect(parseProject(JSON.stringify(p))).toEqual(p);
    expect(parseProject(JSON.stringify(example())).protection).toBeUndefined();
    for (const fields of [
      { percent: 100 },
      { r: -1 },
      { kind: "SLG2" },
      { x0: 0 },
      { target: "T1" },
      { extra: 1 },
      { primary: null },
      { primary: { ...a.primary, at: "L1" } },
      { primary: { ...a.primary, curve: "xyz" } },
      { primary: { ...a.primary, pickup: 0 } },
    ]) {
      expect(() =>
        parseProject(JSON.stringify({ ...p, protection: { ...a, ...fields } })),
      ).toThrow();
    }
    expect(() => checkProtection({ ...a, xn: Infinity })).toThrow();
    p.branches[1].on = false;
    expect(attached(p, a)).toBe(false);
    expect(() => parseProject(JSON.stringify(p))).toThrow(/จุดฟอลต์/);
  });
});
