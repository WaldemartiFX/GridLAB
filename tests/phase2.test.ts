import { describe, it, expect } from "vitest";
import { mag, sub, polar, arg, rad } from "../src/math/complex";
import {
  studyProject,
  parseProject,
  example,
  newGen,
  compile,
  validate,
} from "../src/simulations/gridProject";
import { injection, jacobian } from "../src/simulations/powerFlow";
import { testSystem, type Study } from "../src/simulations/studyCases";
import {
  comparison,
  busState,
  mapping,
  contributions,
  original,
} from "../src/simulations/solverGuide";

const benchmarks: [Study, number, number, number, number, number][] = [
  ["three", 3, 3, 2, 100, 4.635071],
  ["five", 5, 5, 2, 500, 4.98015576],
  ["14", 14, 20, 5, 259, 13.39327236],
  ["30", 30, 41, 6, 283.4, 17.55694791],
  ["57", 57, 80, 7, 1250.8, 27.86375151],
  ["118", 118, 186, 54, 4242, 132.86287189],
];
describe("Sandbox · independent rectangular references and walkthrough", () => {
  for (const [key, n, m, g, demand, loss] of benchmarks)
    it(
      key + " solves all buses, reconciles branch power and reconstructs J Δx",
      () => {
        const p = parseProject(JSON.stringify(testSystem(key), null, 2));
        expect(original(p)).toBe(true);
        expect(p.buses).toHaveLength(n);
        expect(p.branches).toHaveLength(m);
        expect(p.buses.filter((b) => b.gen)).toHaveLength(g);
        const { result: r, trace, problem } = studyProject(p);
        expect(problem).toBe("");
        expect(r!.demand).toBeCloseTo(demand, 7);
        expect(r!.loss).toBeCloseTo(loss, 6);
        expect(r!.residual).toBeLessThan(1e-6);
        expect(r!.err).toBeLessThanOrEqual(1e-9);
        expect(trace.ids[0]).toBe(key === "118" ? 69 : 1);
        expect(trace.frames).toHaveLength(5);
        const ref = comparison(key, r!);
        expect(ref.compared).toBe(n);
        expect(ref.vmax).toBeLessThan(1e-8);
        expect(ref.amax).toBeLessThan(1e-7);
        for (const b of ref.rows) {
          const bus = b.actual!;
          expect(bus.mw).toBeCloseTo(b.mw, 6);
          expect(bus.mvar).toBeCloseTo(b.mvar, 6);
          const node = p.buses[b.id - 1];
          let mw = 0,
            mvar = 0;
          p.branches.forEach((e, k) => {
            const f = r!.lines[k];
            if (e.from === b.id) {
              mw += f.from;
              mvar += f.qFrom;
            }
            if (e.to === b.id) {
              mw += f.to;
              mvar += f.qTo;
            }
          });
          expect(mw + (node.load?.mw ?? 0)).toBeCloseTo(bus.mw, 6);
          expect(
            mvar + (node.load?.mvar ?? 0) - (node.shunt ?? 0) * bus.v ** 2,
          ).toBeCloseTo(bus.mvar, 6);
        }
        if (n >= 14)
          expect(r!.lines.every((l) => l.loading === null && !l.over)).toBe(
            true,
          );
        if (n === 14 || n === 57)
          expect(r!.buses.every((b) => b.kv === null)).toBe(true);
        const { ids, Y, frames } = trace;
        ids.forEach((id, i) =>
          ids.forEach((col, j) => {
            if (mag(Y[i][j]))
              expect(
                mag(sub(contributions(p, id, col).total, Y[i][j])),
              ).toBeLessThan(1e-10);
          }),
        );
        frames.slice(0, -1).forEach((frame, k) => {
          const s = frame.state,
            labels = mapping(frame, ids),
            J = jacobian(Y, s, frame.relative);
          expect(labels.rows).not.toContain("P" + ids[0]);
          expect(labels.rows.length).toBe(2 * n - g - 1);
          const error = J.map((row, j) =>
            Math.abs(
              row.reduce((sum, z, l) => sum + z.re * s.dx![l], 0) -
                s.mismatch[j],
            ),
          );
          expect(Math.max(...error)).toBeLessThan(1e-9);
          let peak = 0;
          ids.forEach((id, i) => {
            const b = busState(frame, i);
            const updated = polar(
              mag(s.v[i]) + b.voltageStep,
              arg(s.v[i])! + b.angleStep,
            );
            peak = Math.max(peak, mag(sub(updated, frames[k + 1].state.v[i])));
            if (s.kinds[i] !== "PQ") expect(b.dq).toBeNull();
          });
          expect(peak).toBeLessThan(1e-10);
        });
      },
    );
  it("matches central perturbations of the calculated injection for every IEEE 14 Jacobian entry", () => {
    const { trace } = studyProject(testSystem("14")),
      frame = trace.frames[2],
      s = frame.state;
    const { indices } = mapping(frame, trace.ids),
      J = jacobian(trace.Y, s),
      n = s.spec.p.length,
      h = 1e-6;
    indices.forEach((j, k) => {
      const trial = (t: number) =>
        injection(
          trace.Y,
          s.v.map((v, l) =>
            l === j
              ? polar(
                  mag(v) * (1 + (k < n ? 0 : t)),
                  arg(v)! + (k < n ? t / rad : 0),
                )
              : v,
          ),
        );
      const a = trial(h),
        b = trial(-h);
      indices.forEach((i, r) => {
        const field = r < n ? "re" : "im";
        expect(J[r][k].re).toBeCloseTo(
          (a[i][field] - b[i][field]) / (2 * h),
          6,
        );
      });
    });
  });
  it("tracks PV limits across restarts and never publishes a failed iterate", () => {
    const p = example();
    p.buses[3].gen = newGen(45, 1.04);
    for (const k of [2, 3])
      Object.assign(p.buses[k].gen!, { limited: true, max: 10 });
    const { trace } = studyProject(p);
    expect(
      trace.frames.filter((f) => f.switchBus).map((f) => f.switchBus),
    ).toEqual([4, 3]);
    const [first, second] = trace.frames.filter((f) => f.switchBus);
    expect(first.state.S[3].im * 100 + 12).toBeCloseTo(78.296249, 5);
    expect(first.state.S[2].im * 100).toBeCloseTo(-19.739113, 5);
    expect(second.state.S[3].im * 100 + 12).toBeCloseTo(10, 6);
    expect(second.state.S[2].im * 100).toBeCloseTo(22.614361, 5);
    const last = trace.frames.at(-1)!;
    expect(last.stage).toBe(3);
    expect(last.state.kinds[3]).toBe("PQ");
    const q = example();
    q.buses[4].load!.mw = 3000;
    const fail = studyProject(q);
    expect(fail.result).toBeUndefined();
    expect(fail.trace.frames.length).toBeGreaterThan(0);
    q.branches[6].on = false;
    expect(studyProject(q).trace.frames).toHaveLength(0);
  });
  it("compares changes to the original and checks unknown quantities and input limits", () => {
    const p = testSystem("14");
    p.buses[0].x = 100;
    expect(original(p)).toBe(true);
    p.buses[8].shunt = 0;
    expect(original(p)).toBe(false);
    const after = studyProject(p).result!;
    expect(comparison("14", after).vmax).toBeGreaterThan(0.001);
    expect(testSystem("14").buses[8].shunt).toBe(19);
    p.slack = 2;
    expect(comparison("14", studyProject(p).result!).rows[1].a).toBe(0);
    p.buses[8].shunt = NaN;
    expect(() => compile(p)).toThrow();
    expect(() => validate({ ...example(), study: "9" as Study })).toThrow();
    expect(() => validate({ ...example(), branches: Array(241) })).toThrow(
      /240/,
    );
    expect(() => validate({ ...example(), buses: Array(121) })).toThrow(/120/);
  });
});
