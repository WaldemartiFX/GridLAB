import { it, expect } from "vitest";
import { c, sub, mag, arg } from "../src/math/complex";
import {
  type Matrix,
  matrix,
  times,
  apply,
  conditioned,
  eye,
  difference,
  distance,
  norm,
} from "../src/math/matrix";
import {
  fourBus,
  assemble,
  branch,
  type Grid,
} from "../src/simulations/admittance";
import {
  thevenin,
  updateZ,
  modify,
  buildZ,
  selectedColumns,
  shiftReference,
  coupledZ,
  crossCheck,
  inverseError,
  x88,
} from "../src/simulations/impedance";
const g = fourBus(),
  a = assemble(g),
  z = conditioned(a.Y).inverse;
const close = (x: number, y = 0, t = 1e-11) =>
  expect(Math.abs(x - y)).toBeLessThanOrEqual(t);
function check(x: Matrix, y: number[][], t = 6e-6) {
  expect(x.length).toBe(y.length);
  y.forEach((r, i) =>
    r.forEach((v, j) => close(mag(sub(x[i][j], c(0, v))), 0, t)),
  );
}
const cap = thevenin(g, 4, 0, c(0, -5));
it("8.1 unit tests distinguish admittance under shorts from impedance under open current sources", () => {
  close(inverseError(a.Y, z));
  close(inverseError(z, a.Y));
  close(z[3][3].im, 0.6989, 5e-6);
  close(a.Y[3][3].im, -8.3);
  expect(Math.abs(z[3][3].im - 1 / 8.3)).toBeGreaterThan(0.5);
  for (const e of eye(4)) close(distance(apply(a.Y, apply(z, e)), e));
});
it("Ex 8.1 current drawn at bus 4, net negative capacitor Q", () => {
  close(mag(cap.ib), 0.22056, 5e-6);
  close(arg(cap.ib)!, 69.2534, 5e-5);
  close(cap.load.re);
  close(cap.load.im, -5 * mag(cap.ib) ** 2);
  close(cap.error);
  close(cap.balance);
});
it("Ex 8.2 superposition for all bus phasors", () => {
  const dv = [0.14045, 0.14155, 0.12155, 0.15415],
    v = [1.10938, 1.1088, 1.12071, 1.10281],
    deg = [-18.7135, -18.8764, -15.9539, -20.7466];
  cap.v.forEach((u, i) => {
    close(mag(cap.delta[i]), dv[i], 5e-6);
    close(arg(cap.delta[i])!, -20.7466, 5e-5);
    close(mag(u), v[i], 2e-5);
    close(arg(u)!, deg[i], 1e-4);
  });
});
it("Ex 8.3 negative reactance update agrees with new Y and the two-terminal solution", () => {
  const r = modify(3, 4, 0, c(0, -5));
  check(
    r.next,
    [
      [0.82555, 0.78641, 0.69482, 0.74024],
      [0.78641, 0.81542, 0.69045, 0.74606],
      [0.69482, 0.69045, 0.76951, 0.64065],
      [0.74024, 0.74606, 0.64065, 0.81247],
    ],
    1e-5,
  );
  close(r.d.im, -4.3011, 5e-6);
  close(distance(cap.v, r.v));
  close(r.err);
  close(r.dv);
});
it("cases 1–4 and removal remain correct for a complex branch", () => {
  for (let i = 1; i <= 5; i++) {
    const r = modify(i, 3, 1, c(0.15, 0.4));
    close(r.err);
    close(r.dv);
    close(r.residual);
    expect(r.next.length).toBe(i < 3 ? 5 : 4);
    if (i <= 2) close(distance(r.initial, r.v.slice(0, 4)));
  }
  const removed = modify(5, 1, 1, c(0));
  close(norm(difference(updateZ(removed.next, 2, 1, c(0, 0.125)).next, z)));
});
it("8.3 selectable terminals, independent removals and reinsertion agree with direct assembly", () => {
  for (let k = 1; k <= 4; k++) {
    for (let j = 0; j <= 5; j++) {
      if (k === j) continue;
      const b = c(0.12, -0.35);
      const r = modify(j === 5 ? 2 : j === 0 ? 3 : 4, k, j, b);
      close(r.err);
      close(r.dv);
      close(r.residual);
      if (j > 0 && j < 5)
        close(norm(difference(r.next, modify(4, j, k, b).next)));
    }
  }
  for (const e of g.lines) {
    if (g.pair.includes(e.id)) {
      expect(() => modify(5, 0, 0, c(0), e.id)).toThrow(/คู่ควบ/);
      continue;
    }
    const r = modify(5, 0, 0, c(0), e.id);
    expect(r.selected).toBe(e.id);
    expect(r.g.lines.filter((b) => !b.on).map((b) => b.id)).toEqual([e.id]);
    expect(r.g.sources).toEqual(g.sources);
    expect(r.kind).toBe(e.to === 0 ? 3 : 4);
    if (e.to === 0) {
      // One return to reference remains. KCL fixes its voltage for any internal coupling.
      const idx = e.id === "a" ? 3 : 2;
      const offset = 0.68 / Math.sqrt(2);
      close(r.v[idx].re, 1.25 * (1 + offset));
      close(r.v[idx].im, -1.25 * offset);
      for (const t of r.next[idx]) close(mag(sub(t, c(0, 1.25))));
    }
    close(r.err);
    close(r.dv);
    close(r.residual);
    close(norm(difference(updateZ(r.next, e.from, e.to, c(e.r, e.x)).next, z)));
  }
  expect(() => modify(5, 0, 0, c(0), "missing")).toThrow(/สาขาอิสระ/);
});
it("Ex 8.4 every intermediate Zbus and the fictitious pivot", () => {
  const { steps, sorted, err } = buildZ();
  close(err);
  expect(steps.map((s) => s.kind)).toEqual([1, 2, 2, 3, 2, 4]);
  check(steps[0].next, [[1.25]]);
  check(steps[1].next, [
    [1.25, 1.25],
    [1.25, 1.5],
  ]);
  check(steps[2].next, [
    [1.25, 1.25, 1.25],
    [1.25, 1.5, 1.5],
    [1.25, 1.5, 1.9],
  ]);
  close(steps[3].d.im, 3.15);
  check(steps[3].next, [
    [0.75397, 0.65476, 0.49603],
    [0.65476, 0.78571, 0.59524],
    [0.49603, 0.59524, 0.75397],
  ]);
  close(steps[4].next[3][3].im, 0.95397, 5e-6);
  close(steps[5].d.im, 0.67421, 5e-6);
  check(sorted, [
    [0.7166, 0.60992, 0.5334, 0.58049],
    [0.60992, 0.7319, 0.64008, 0.69659],
    [0.5334, 0.64008, 0.7166, 0.66951],
    [0.58049, 0.69659, 0.66951, 0.7631],
  ]);
  for (const s of steps) close(s.residual);
});
it("a different valid branch order gives the same matrix after relabelling", () => {
  const alt = buildZ(x88, [4, 5, 6, 3, 2, 1]);
  expect(alt.steps[5].ids).toEqual([3, 4, 2, 1]);
  close(norm(difference(buildZ().sorted, alt.sorted)));
});
it("Ex 8.5 series and parallel calculation on both presets including SI conversion", () => {
  for (const x of [x88, [0.5, 0.4, 0.3, 0.2, 0.1, 0.2]]) {
    const r = crossCheck(x, 230, 100);
    close(r.err);
    close(r.base, 529);
    close(r.ohm, r.z * 529);
    if (x === x88) {
      close(r.parallel, 0.17931, 5e-6);
      close(r.z, 0.7166, 5e-6);
      close(r.ohm, 379.08034138, 0.00000001);
    }
  }
});
it("Ex 8.6 unit difference by forward and backward solves", () => {
  const s = selectedColumns(4, 5);
  close(norm(difference(times(s.L, s.U), s.Y)));
  close(s.w[3].im, 0.260024, 5e-7);
  close(s.w[4].im, -0.1125);
  close(s.v[3].im, 0.15);
  close(s.v[4].im, -0.1125);
  close(s.zth.im, 0.2625);
  close(s.residual);
  // Z55 is the sole series path j(5 + .0625 + .05), so L55 = 1/Z55.
  close(s.L[4][4].im, -1 / 5.1125);
  close(s.L[4][4].im, -0.195604, 5e-6);
  close(s.U[3][4].re, -0.977995, 1e-6);
  const p = selectedColumns(4, 0),
    q = selectedColumns(5, 0);
  close(
    distance(
      p.v.map((v, i) => sub(v, q.v[i])),
      s.v,
    ),
  );
  close(selectedColumns(4, 5, 0.1, 0.0625, 1).zth.im, 0.2625);
});
it("§8.6 all reference shifts preserve complex power, branch drops and the physical terminal matrix", () => {
  const grid = fourBus();
  grid.lines[3].r = 0.02;
  for (let k = 1; k <= 4; k++) {
    const t = shiftReference(grid, k);
    close(t.dp);
    close(t.dv);
    close(t.err);
    close(t.dropError);
    close(t.oldPower.re, 0.000016003019902, 1e-14);
    close(distance(apply(t.C, t.I), a.I));
    if (k === 4) close(mag(sub(t.next[0][0], thevenin(grid, 1, 4, c(1)).zth)));
  }
});
it("Ex 8.7 temporary bus, constrained link and Fig. 7.10 permutation", () => {
  const t = coupledZ(7);
  close(t.u.re, 0.6);
  close(t.qq.im, 0.8309, 5e-6);
  close(t.d.im, 0.2937, 5e-6);
  check([t.row], [[0.65259, 0.68311, 0.59741, 0.65015]], 1e-5);
  check(t.next, [
    [0.6989, 0.61323, 0.5511, 0.60822],
    [0.61323, 0.73128, 0.63677, 0.6914],
    [0.5511, 0.63677, 0.6989, 0.64178],
    [0.60822, 0.6914, 0.64178, 0.71966],
  ]);
  const map = [2, 0, 3, 1];
  close(
    norm(
      difference(
        t.next,
        matrix(4, 4, (i, j) => z[map[i]][map[j]]),
      ),
    ),
  );
});
it("cases 5–8 handle negative, zero and positive coupling and unequal self reactances", () => {
  for (const m of [-0.15, 0, 0.15])
    for (const k of [5, 6, 7, 8]) {
      const t = coupledZ(k, 0.24, 0.32, m);
      close(t.err);
      close(t.residual);
      expect(t.next.length).toBe(k === 5 ? 5 : 4);
      if (k === 8)
        close(norm(difference(t.next, coupledZ(7, 0.24, 0.32, m).Z)));
    }
});
it("independent two-terminal 2 Ω and 3 Ω shunts with a 1 A input on unit bases", () => {
  const r: Grid = {
    n: 2,
    lines: [branch("a", 1, 0, 0, 2), branch("b", 2, 0, 0, 3)],
    sources: [
      { amp: 1, angle: 0 },
      { amp: 0, angle: 0 },
    ],
    pair: ["a", "b"],
    xm: 0,
  };
  for (const R of [0, 1, 5]) {
    const t = thevenin(r, 1, 2, c(R));
    close(t.zth.re, 5);
    close(t.ib.re, 2 / (5 + R));
    close(t.out.re, (R * 2) / (5 + R));
    close(t.balance);
    close(t.error);
    const reverse = thevenin(r, 2, 1, c(R));
    close(reverse.ib.re, -t.ib.re);
    close(distance(reverse.v, t.v));
  }
});
it("port solution agrees with direct nodal constraints for all ordered pairs", () => {
  const grid = fourBus();
  grid.lines[1].r = 0.08;
  for (const k of [1, 2, 3, 4])
    for (const j of [0, 1, 2, 3, 4])
      if (k !== j) {
        const t = thevenin(grid, k, j, c(0.015, -0.02));
        close(t.error);
        close(t.balance);
      }
});
it("rejects resonance, singular removals, illegal endpoints, impossible orders and bases", () => {
  for (const bad of [
    () => thevenin(g, 2, 2, c(1)),
    () => thevenin(g, 4, 0, c(0, -z[3][3].im)),
    () => modify(4, 1, 1, c(1)),
    () => updateZ([[c(2)]], 1, 0, c(-2)),
    () => updateZ(z, 1, 2, c(0)),
    () => buildZ(x88, [2, 1, 3, 4, 5, 6]),
    () => buildZ(x88, [1, 2, 3, 3, 5, 6]),
    () => buildZ([1, 1]),
    () => coupledZ(7, 0.25, 0.25, -0.25),
    () => coupledZ(8, 0.25, 0.25, NaN),
    () => shiftReference(g, 0),
    () => selectedColumns(5, 5),
    () => selectedColumns(6, 1),
    () => crossCheck(x88, 0, 1),
    () => crossCheck(x88, 11, NaN),
  ])
    expect(bad).toThrow();
});
it("parameter sweep checks 1,088 network scenarios including dissimilar coupled reactances and near resonance", () => {
  // Keep absolute deviations below 1e-9 on the wider sweep, including subtractive cancellation.
  const peaks = { coupling: 0, paths: 0, order: 0, port: 0, power: 0, LU: 0 };
  for (const xa of [0.02, 0.25, 0.8, 2.95])
    for (const xb of [0.03, 0.12, 0.25, 1.2])
      for (const rho of [-0.9, -0.3, 0, 0.4, 0.95])
        for (const k of [5, 6, 7, 8]) {
          const xm = Math.min(1, Math.sqrt(xa * xb)) * rho;
          const s = coupledZ(k, xa, xb, xm);
          peaks.coupling = Math.max(peaks.coupling, s.err);
        }
  for (const d of [0.0025, 0.125, 0.4, 3])
    for (const e of [0.0025, 0.2, 0.5, 3])
      for (const x of [0.0025, 0.4, 3]) {
        const input = [1.25, 0.25, x, 1.25, e, d],
          s = crossCheck(input, 230, 100);
        peaks.paths = Math.max(peaks.paths, s.err);
        peaks.order = Math.max(
          peaks.order,
          norm(difference(s.sorted, buildZ(input, [4, 5, 6, 3, 2, 1]).sorted)),
        );
      }
  for (const r of [0, 0.015, 0.1, 5])
    for (const x of [-10, -0.695, 0, 0.1, 10])
      for (let k = 1; k <= 4; k++)
        for (let j = 0; j <= 4; j++)
          if (k !== j) {
            const b = thevenin(g, k, j, c(r, x));
            peaks.port = Math.max(peaks.port, b.error);
            peaks.power = Math.max(peaks.power, b.balance);
          }
  for (let i = 1; i <= 5; i++)
    for (let j = 0; j <= 5; j++)
      if (i !== j)
        for (const x of [0.0025, 0.1, 1.8, 3])
          for (const y of [0.0025, 0.1, 3.4, 10]) {
            peaks.LU = Math.max(
              peaks.LU,
              selectedColumns(i, j, x, 0.0625, y).residual,
            );
          }
  for (const [name, n] of Object.entries(peaks))
    expect(n, name).toBeLessThan(1e-9);
});
