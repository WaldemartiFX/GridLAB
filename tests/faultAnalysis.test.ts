import { it, expect } from "vitest";
import {
  rl,
  loaded,
  busFault,
  lineEnd,
  rating,
  feeder,
  baseKA,
} from "../src/simulations/faultAnalysis";
import { mag, sub, add, c, div } from "../src/math/complex";
import { apply, distance, seq, factor } from "../src/math/matrix";

function close(x: number, y: number, tol = 1e-11) {
  expect(Math.abs(x - y)).toBeLessThan(tol);
}
it("10.1 equation (10.2) satisfies initial continuity and the RL differential equation in SI", () => {
  const s = rl(230, 50, 1, 20, 0);
  close(s.tau, 0.02);
  close(s.rms, 230 / Math.hypot(1, 2 * Math.PI));
  close(s.sample(10).total, 81.1125759563466);
  for (const t of [0, 3, 10, 35, 65]) {
    const q = seq(3).map((i) => s.sample(t, i));
    close(
      q.reduce((acc, p) => acc + p.total, 0),
      0,
    );
    for (const [i, p] of q.entries()) {
      if (!t) {
        close(p.total, 0);
        continue;
      }
      const slope =
        (s.sample(t + 0.0001, i).total - s.sample(t - 0.0001, i).total) / 2e-7;
      close(p.total + 0.02 * slope, p.v, 1e-6);
    }
  }
});
it("Fig 10.1 both closing conditions and exponential decay", () => {
  const a = rl(100, 60, 15, 120, 0, 1),
    b = rl(100, 60, 15, 120, 0, 2);
  close(a.sample(0).dc, 0);
  close(b.sample(0).dc, b.peak);
  close(b.sample(8).dc, b.peak / Math.E);
  close(a.sample(0, 1).dc, -a.sample(0, 2).dc);
  close(a.sample(0, 1).dc, (Math.sqrt(3) * a.peak) / 2);
});
it("sampled first-cycle crest converges to the stationary point", () => {
  const s = rl(230, 50, 1, 20, 0);
  let a = 5,
    b = 10;
  for (let i = 0; i < 50; i++) {
    const t = (a + b) / 2,
      { v, total } = s.sample(t);
    if (v > total) a = t;
    else b = t;
  }
  const crest = s.sample(a).total;
  const e = [60, 120, 240, 480].map(
    (n) =>
      crest -
      Math.max(
        ...seq(n + 1).map((i) => Math.abs(s.sample((i * 20) / n).total)),
      ),
  );
  expect(e[2]).toBeLessThan(0.005);
  expect(e[3]).toBeLessThanOrEqual(e[2]);
  expect(e[2]).toBeLessThanOrEqual(e[0]);
});
it("Examples 10.1 and 10.2 preserve motor and generator signs and RMS base", () => {
  const t = loaded(12.8 / 13.2, 2 / 3, 0.8, 0.2, 0.1, 0.2, true);
  close(t.load.re, 0.6875);
  close(t.load.im, 0.515625);
  close(t.eg.re, 0.814, 0.002);
  close(t.eg.im, 0.207, 0.001);
  close(t.em.re, 1.074, 0.002);
  close(t.em.im, -0.138, 0.001);
  close(t.ig.im, -2.71, 0.007);
  close(t.im.im, -5.37, 0.006);
  close(t.zth.im, 0.12);
  close(t.fault.im, -8.08, 0.001);
  close(mag(t.fault) * baseKA(30, 13.2), 10.6, 0.005);
  expect(mag(t.ig) + mag(t.im)).toBeGreaterThan(mag(t.fault));
  for (const p of [0, 0.4, 0.9])
    for (const lead of [true, false]) {
      const a = loaded(12.8 / 13.2, p, 0.8, 0.2, 0.1, 0.2, lead);
      close(a.error, 0);
      close(mag(sub(t.fault, a.fault)), 0);
      close(mag(sub(a.ig, add(a.dg, a.load))), 0);
      close(mag(sub(a.im, sub(a.dm, a.load))), 0);
    }
});
it("Example 10.3 four-bus matrix, voltages and branch split including printed rounding", () => {
  const s = busFault(4, 2, 1);
  close(s.fault.im, -4.3573, 0.0008);
  close(1 / 0.2295, 4.3573, 0.00005);
  [0.1938, 0.2295, 0.1494, 0.1506].forEach((x, i) =>
    close(s.col[i].im, x, 0.00005),
  );
  [0.1556, 0, 0.349, 0.3438].forEach((x, i) =>
    close(s.volts[i].re, x, 0.00023),
  );
  close(s.flows[1].i.im, -0.7736, 0.0004);
  [1.2448, 1.396, 1.719].forEach((x, i) =>
    close(s.flows[2 * i].i.im, -x, 0.0012),
  );
});
it("Example 10.4 five-bus equivalent arms and contributions", () => {
  const s = busFault(5, 4, 1);
  close(s.zth.im, 0.2321, 0.00005);
  close(s.fault.im, -4.308, 0.0007);
  close(s.volts[2].re, 0.6898, 0.0001);
  close(s.volts[4].re, 0.5683, 0.0001);
  close(s.flows[5].i.im, -2.053, 0.0002);
  close(s.flows[4].i.im, -2.255, 0.0006);
  close(s.Z[2][2].im - s.col[2].im, 0.0155, 0.0001);
});
it("Example 10.5 near end opening, independent rebuild, all four switch states", () => {
  const t = lineEnd(1, 0.168, true, false);
  close(t.i, 3.912, 0.0004);
  close(t.x!, 0.2556, 0.00001);
  close(t.near, 0);
  for (const x of [0.05, 0.168, 0.6]) {
    const a = lineEnd(1, x, true, false),
      b = lineEnd(1, x, false, true),
      c = lineEnd(1, x, false, false),
      isolated = lineEnd(1, x, true, true);
    close(a.kron, a.rebuild);
    close(a.i, 1 / a.kron);
    close(b.remote, 0);
    close(b.near, b.i);
    close(c.i, 1 / c.x22);
    close(c.near + c.remote, c.i);
    expect(c.i).toBeGreaterThan(a.i);
    expect(isolated.x).toBeNull();
    close(isolated.i, 0);
  }
});
it("Example 10.6 K curve is continuous and capped, MVA translates to kA and ohms", () => {
  const t = rating(66, 72.5, 1.21, 19, 2000);
  close(t.cap, 22.99);
  close(t.at(t.limit), 22.99);
  close(t.at(45), 22.99);
  close(t.at(72.5), 19);
  close(t.ka, 20.871, 0.0003);
  close(t.ohms, 2.178);
  close(t.duty, 17.49546, 0.00001);
  close(rating(6.9, 15.5, 2.67, 8.9, 166.67).ka, 20, 0.01);
});
it("Example 10.7 separate breaker A and total initial/interrupting duty", () => {
  const t = feeder(25, 6.9, 0.15, 0.1, 5, 0.2, 4, 1.5);
  close(t.X, 1);
  close(t.initial.total, 8);
  close(t.initial.through, 7);
  close(t.interrupt.total, 20 / 3);
  close(t.interrupt.through, 6);
  close(t.interrupt.total * t.base, 13.94, 0.006);
  close(t.interrupt.through * t.base, 12.56, 0.01);
  close(feeder(25, 6.9, 0.15, 0.1, 5, 0.2, 1, 1.5).initial.through, 4);
});
it("Example 10.8 Crout factors, column 3 and terminal values", () => {
  const s = busFault(3, 3, 1);
  close(s.lu.L[1][1].im, -7.9);
  close(s.lu.U[1][2].re, -0.44304, 0.00001);
  [0.13782, 0.11218, 0.2532].forEach((v, i) => close(s.col[i].im, v, 0.000006));
  close(s.fault.im, -3.94937, 0.00001);
  close(s.flows[1].i.im, -2.27844, 0.00005);
  close(s.volts[1].re, 0.55695, 0.00002);
});
it("independent Norton solve with fault shunt or grounded bus across 108 cases", () => {
  for (const n of [3, 4, 5] as const)
    for (let k = 1; k <= n; k++)
      for (const scale of [0.5, 1, 2])
        for (const z of [c(0), c(0.05), c(0.1, 0.2)]) {
          const s = busFault(n, k, 0.97, z.re, z.im, scale);
          close(s.error, 0);
          close(s.kcl, 0);
          close(s.boundary, 0);
          const keep = seq(n).filter((i) => i !== k - 1 || mag(z) > 0),
            J = apply(
              s.Y,
              seq(n).map(() => c(0.97)),
            ),
            y = keep.map((i) =>
              keep.map((j) =>
                i === k - 1 && j === i
                  ? add(s.Y[i][j], div(c(1), z))
                  : s.Y[i][j],
              ),
            );
          const solution = factor(y).solve(keep.map((i) => J[i])).v;
          close(
            distance(
              solution,
              keep.map((i) => s.volts[i]),
            ),
            0,
          );
        }
});
it("reject nonfinite values, nonphysical bases and undefined configurations", () => {
  for (const run of [
    () => rl(1, 50, 0, 5, 0),
    () => rl(1, 50, 1, 5, 0).sample(-1),
    () => baseKA(1, 0),
    () => loaded(1, 1, 1.1, 0.2, 0.1, 0.2, true),
    () => busFault(3, 4, 1),
    () => busFault(5, 3, 1, -0.1),
    () => lineEnd(1, 0, true, false),
    () => rating(73, 72.5, 1, 19, 2000),
    () => feeder(25, 6.9, 0.15, 0.1, 5, 0.2, 1.5, 1.5),
    () => busFault(4, 2, NaN),
  ])
    expect(run).toThrow();
});
