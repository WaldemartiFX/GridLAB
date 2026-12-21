import { it, expect } from "vitest";
import { c, polar, mag, sub, rad, arg, add } from "../src/math/complex";
import { apply, distance } from "../src/math/matrix";
import {
  equations,
  benchmark,
  twoBus,
  voltageRoots,
  admittance,
  evaluate,
  jacobian,
  parallelTap,
  solveFlow,
  dcFlow,
  compare,
  type Grid,
  type Run,
} from "../src/simulations/powerFlow";

const close = (x: number, y = 0, t = 1e-10) =>
  expect(Math.abs(x - y)).toBeLessThanOrEqual(t);
const network = benchmark(),
  nr = solveFlow(network),
  gs = solveFlow(network, { method: "GS" }),
  fd = solveFlow(network, { method: "FD" });
function verify(r: Run) {
  expect(r.converged, r.reason).toBe(true);
  expect(r.final.err).toBeLessThanOrEqual(r.tol);
  const o = r.result!;
  close(o.balance);
  close(o.total.re - o.demand.re, o.heat / 100);
  for (const e of o.lines) {
    close(e.loss.re * 100, e.mw);
    close((e.loss.im + e.charging) * 100, e.mvar);
  }
  // Independently accumulate the π-model terminal powers rather than multiplying by Y.
  for (const [i, b] of r.g.buses.entries()) {
    const net = o.lines.reduce(
      (p, l) => (l.i === i ? add(p, l.from) : l.j === i ? add(p, l.to) : p),
      c(0, -b.b * mag(r.final.v[i]) ** 2),
    );
    close(mag(sub(net, r.final.S[i])));
    if (i) close(net.re, b.pg - b.pd, r.tol + 1e-11);
    if (b.kind === "PQ") close(net.im, b.qg - b.qd, r.tol + 1e-11);
    else close(mag(r.final.v[i]), b.v);
  }
}
it("9.1 schedules P at PV buses, Q only at load buses", () => {
  const s = equations([
    "Slack",
    "PV",
    "PQ",
    "PQ",
    "PV",
    "PQ",
    "PV",
    "PQ",
    "PQ",
  ]);
  expect(s.size).toBe(13);
  expect(s.rows.slice(8)).toEqual(["Q3", "Q4", "Q6", "Q8", "Q9"]);
  expect(s.cols.slice(0, 8)).toEqual([
    "δ2",
    "δ3",
    "δ4",
    "δ5",
    "δ6",
    "δ7",
    "δ8",
    "δ9",
  ]);
  expect(equations(["Slack", "PV"]).size).toBe(1);
});
it("individual MW and Mvar entries override uniform scaling, including capacitive loads", () => {
  const data = [50, 30.99, 170, 105.35, 200, 123.94, 80, 49.58];
  const same = solveFlow(benchmark({ load: 60, demands: data }));
  close(distance(same.final.v, nr.final.v));
  data[4] = 230;
  data[3] = -15;
  const r = solveFlow(benchmark({ demands: data }));
  verify(r);
  close(r.final.S[2].re, -2.3, 1e-8);
  close(r.final.S[1].im, 0.15, 1e-8);
  close(r.result!.demand.re, 5.3);
  expect(() => benchmark({ demands: data.slice(1) })).toThrow();
});
it("9.2 nominal pi shunts, Table 9.4 and the accelerated sweep", () => {
  const s = gs.steps[0].sweep!;
  close(nr.Y[1][1].re, 8.98519, 2e-6);
  close(nr.Y[1][1].im, -44.835953, 2e-6);
  close(nr.Y[2][2].im, -40.863838, 2e-6);
  close(s[0].raw.re, 0.983564, 5e-7);
  close(s[0].raw.im, -0.032316, 5e-7);
  close(s[0].next.re, 0.973703, 5e-7);
  close(s[0].next.im, -0.051706, 5e-7);
  close(s[1].next.re, 0.953949, 5e-7);
  close(s[1].next.im, -0.066708, 5e-7);
  expect(solveFlow(network, { method: "GS", alpha: 1 }).iterations).toBe(28);
});
it("9.3 PV injection uses the latest voltages, then restores its magnitude", () => {
  const t = gs.steps[0].sweep![2];
  close(t.q, 1.654151, 2e-6);
  close(t.raw.re, 1.017874, 5e-7);
  close(t.raw.im, -0.010604, 5e-7);
  close(t.next.re, 1.019945, 5e-7);
  close(t.next.im, -0.010625, 5e-7);
  for (const s of gs.steps) close(mag(s.v[3]), 1.02);
});
it("9.4 analytic high and low roots, first corrections in radians, and slack-only shunt", () => {
  const g = twoBus(),
    a = solveFlow(g),
    b = solveFlow(g, { start: 0.2, startAngle: -55 });
  const { roots } = voltageRoots(0.6, 0.3, 1);
  verify(a);
  verify(b);
  close(a.steps[0].dx![0], -0.15);
  close(a.steps[0].dx![1], -0.075);
  close(a.steps[1].dx![0], -0.016335, 5e-7);
  close(a.steps[1].dx![1], -0.021214, 5e-7);
  close(arg(a.final.v[1])! * rad, -0.166876, 5e-7);
  close(mag(a.final.v[1]), 0.903057, 5e-7);
  close(mag(sub(roots[0], a.final.v[1])));
  close(mag(sub(roots[1], b.final.v[1])));
  g.buses[0].b = 0;
  const other = solveFlow(g);
  close(distance(a.final.v, other.final.v));
  close(a.final.S[0].im - other.final.S[0].im, 1 / 6);
  expect(voltageRoots(2, 0.3, 1).roots).toEqual([]);
});
it("9.5 initial mismatch, selected Jacobian entries and first correction", () => {
  const s = nr.steps[0],
    J = s.J!;
  expect(s.spec.size).toBe(5);
  close(s.dp[1], -1.93953, 5e-6);
  close(J[1][2].re, -15.420898, 3e-6);
  close(J[1][1].re, 41.268707, 3e-6);
  close(J[4][4].re, 40.458969, 3e-6);
  const v = nr.steps[1].v;
  [0, -0.93094, -1.7879, 1.54383].forEach((x, i) => close(arg(v[i])!, x, 5e-6));
  close(mag(v[1]), 0.98335, 5e-6);
  close(mag(v[2]), 0.97095, 5e-6);
  for (const s of nr.steps.slice(0, -1))
    apply(
      s.J!,
      s.dx!.map((x) => c(x)),
    ).forEach((x, i) => close(x.re, s.mismatch[i]));
});
it("Fig. 9.4 independent check of every bus, terminal flow, and generation", () => {
  verify(nr);
  const o = nr.result!;
  [
    [1, 0],
    [0.982, -0.976],
    [0.969, -1.872],
    [1.02, 1.523],
  ].forEach(([m, t], i) => {
    close(mag(nr.final.v[i]), m, 5e-4);
    close(arg(nr.final.v[i])!, t, 5e-4);
  });
  close(o.total.re * 100, 504.81, 0.005);
  close(o.total.im * 100, 295.93, 0.005);
  close(o.generated[0].re * 100, 186.81, 0.005);
  close(o.generated[0].im * 100, 114.5, 0.005);
  close(o.generated[3].im * 100, 181.43, 0.005);
  [
    [38.69, 22.3, -38.46, -31.24],
    [98.12, 61.21, -97.09, -63.57],
    [-131.54, -74.11, 133.25, 74.92],
    [-102.91, -60.37, 104.75, 56.93],
  ].forEach((row, i) => {
    const l = o.lines[i];
    [l.from.re, l.from.im, l.to.re, l.to.im].forEach((x, k) =>
      close(x * 100, row[k], 0.005),
    );
  });
});
it("9.6 SI conversion, series current and charging at each end", () => {
  const e = nr.result!.lines[1];
  close(e.amps, 295.56, 0.005);
  close((3 * e.amps ** 2 * 0.00744 * 529) / 1e6, e.mw);
  close(e.mvar, 5.157, 0.0005);
  close(e.mw, 1.03, 0.005);
  close(e.charging * 100, 3.875 + 3.638, 0.001);
  const shunt = solveFlow(benchmark({ cap: 18 }));
  verify(shunt);
  close(shunt.result!.shunt, 0.18 * mag(shunt.final.v[2]) ** 2);
  const outage = solveFlow(benchmark({ open: 2 }));
  verify(outage);
  close(outage.result!.heat, 11.3364, 5e-5);
  close(outage.result!.lines[1].amps);
  close(outage.result!.lines[1].charging);
});
it("Fig. 9.10 the LTC moves the entire load to bus 5 and conserves real power", () => {
  const r = solveFlow(benchmark({ tap: 1.0375 }));
  verify(r);
  close(mag(r.final.v[2]), 0.966, 5e-4);
  close(mag(r.final.v[4]), 0.976, 5e-4);
  close(arg(r.final.v[4])!, -4.19, 0.005);
  close(r.result!.lines[4].from.im * 100, 135.56, 0.005);
  close(r.Y[2][4].im, 51.875);
  close(r.Y[2][2].im - nr.Y[2][2].im, -53.8203125);
  close(r.result!.demand.re, 5);
});
it("9.7 and 9.8 real and complex taps at fixed receiving voltage", () => {
  const a = parallelTap(1.05, 0),
    b = parallelTap(1, 3);
  close(a.Y[0][0].im, -21.025);
  close(a.v1.re, 1.0049, 0.00005);
  close(a.v1.im, 0.039, 0.00005);
  close(a.out[0].re, 0.39, 0.0005);
  close(a.out[1].im, 0.551, 0.0005);
  close(a.err);
  close(b.Y[0][1].re, 0.5234, 0.00005);
  close(b.Y[1][0].re, -0.5234, 0.00005);
  close(b.v1.re, 1.031, 0.0005);
  close(b.v1.im, 0.013, 0.0005);
  close(b.err);
  close(b.out[0].re, 0.13, 0.005);
  close(b.out[0].im, 0.31, 0.005);
  close(b.out[1].re, 0.67, 0.005);
  close(b.out[1].im, 0.29, 0.005);
});
it("9.9 use P mismatch divided by magnitude and recompute Q at the new angles", () => {
  const s = fd.steps[0];
  [-0.02057, -0.03781, 0.02609, -0.01793, -0.03125].forEach((x, i) =>
    close(s.dx![i], x, 5e-6),
  );
  close(s.halfQ![0], -0.8037, 5e-6);
  close(s.halfQ![1], -1.27684, 5e-6);
  const rhs = apply(
    fd.fd!.Bp,
    s.dx!.slice(0, 3).map((v) => c(v)),
  );
  close(rhs[2].re, s.dp[2] / 1.02);
  expect(Math.abs(rhs[2].re - s.dp[2])).toBeGreaterThan(0.04);
  verify(fd);
});

it("central differences validate every analytic derivative at non-flat states including a phase shifter", () => {
  for (const g of [twoBus(), benchmark(), benchmark({ tap: 1.0375 })]) {
    if (g.buses.length === 5) g.lines[4].tap = polar(1.0375, 4);
    const Y = admittance(g),
      v = g.buses.map((b, i) =>
        polar(b.kind === "PQ" ? 0.97 + 0.01 * i : b.v, 2 * i),
      );
    const s = evaluate(g, Y, v);
    for (const relative of [true, false]) {
      const J = jacobian(Y, s, relative);
      [...s.spec.p, ...s.spec.q].forEach((i, col) => {
        const h = 1e-6;
        function sample(sign: number) {
          const w = v.slice(),
            a = col < s.spec.p.length;
          w[i] = polar(
            mag(v[i]) + (a ? 0 : (relative ? mag(v[i]) : 1) * sign * h),
            arg(v[i])! + (a ? (sign * h) / rad : 0),
          );
          return evaluate(g, Y, w).mismatch;
        }
        const plus = sample(1),
          minus = sample(-1);
        plus.forEach((x, k) =>
          close((minus[k] - x) / (2 * h), J[k][col].re, 3e-8),
        );
      });
    }
  }
});
it("binding upper and lower generator limits change dimension and include local Q demand", () => {
  const hi = solveFlow(network, { limits: [-1, 1.25] }),
    lo = solveFlow(network, { limits: [2, 3] });
  verify(hi);
  verify(lo);
  expect(hi.steps[0].spec.size).toBe(5);
  expect(hi.final.spec.size).toBe(6);
  expect(hi.final.kinds[3]).toBe("PQ");
  close(hi.result!.generated[3].im, 1.25, 1e-8);
  close(hi.final.S[3].im, 0.7542, 1e-8);
  close(mag(hi.final.v[3]), 0.99383585, 1e-8);
  close(lo.result!.generated[3].im, 2, 1e-8);
  expect(mag(lo.final.v[3])).toBeGreaterThan(1.02);
  expect(solveFlow(network, { limits: [-1, 2] }).bound).toBeUndefined();
  expect(network.buses[3].kind).toBe("PV");
});
it("DC power matches scheduled injections, is independent of R and has no losses", () => {
  const x = dcFlow(network);
  expect(x.angles).toEqual(dcFlow(benchmark({ resistance: 3 })).angles);
  close(x.mw[0], 36.67515924, 5e-9);
  close(x.mw[0] + x.mw[1], 132);
  close(x.mw[2] - x.mw[0], -170);
  close(x.mw[3] - x.mw[1], -200);
  close(-x.mw[2] - x.mw[3], 238);
});
it("matched accuracy, early exit and nonconverged runs never expose an operating report", () => {
  const { runs, errors } = compare({}, {});
  expect(runs.map((r) => r.iterations)).toEqual([47, 3, 6]);
  runs.forEach(verify);
  expect(Math.max(...errors.map((x) => x!))).toBeLessThan(3e-10);
  const short = compare({}, { max: 4 });
  expect(short.errors).toEqual([null, 0, null]);
  expect(short.runs[0].result).toBeUndefined();
  expect(solveFlow(twoBus(2, 0.3, 1)).converged).toBe(false);
  const flat = solveFlow(twoBus(0, 0, 1));
  expect(flat.iterations).toBe(0);
  verify(flat);
  const singular = solveFlow(twoBus(), { start: 0.5 });
  expect(singular.converged).toBe(false);
  expect(singular.reason).toMatch(/พิวอต/);
});
it("reject invalid topology, controls, taps and nonfinite data", () => {
  const bad: Grid = benchmark({ open: 1 });
  bad.lines[1].on = false;
  const broken = benchmark();
  broken.lines[0].j = 4;
  for (const fn of [
    () => admittance(broken),
    () => admittance(bad),
    () => equations(["Slack", "Slack"]),
    () => benchmark({ tap: 0 }),
    () => benchmark({ load: NaN }),
    () => benchmark({ open: 5 }),
    () => parallelTap(1, 180),
    () => solveFlow(network, { alpha: 2 }),
    () => solveFlow(network, { limits: [2, 1] }),
    () => solveFlow(network, { max: 1.5 }),
    () => solveFlow(network, { tol: 0 }),
    () => dcFlow(benchmark({ tap: 1.05 })),
  ])
    expect(fn).toThrow();
});
it("48 scenarios on a common tolerance and 4 single-line outages", () => {
  for (const load of [55, 90, 110, 130])
    for (const gen of [150, 318])
      for (const set of [0.99, 1.03])
        for (const resistance of [0, 1, 1.6]) {
          const t = compare(
            { load, gen, set, resistance },
            { max: 180, alpha: 1, tol: 1e-9 },
          );
          t.runs.forEach(verify);
          expect(Math.max(...t.errors.map((x) => x!))).toBeLessThan(1e-8);
        }
  for (const open of [1, 2, 3, 4]) verify(solveFlow(benchmark({ open })));
});
