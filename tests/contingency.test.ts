import { it, expect } from "vitest";
import {
  c,
  div,
  sub,
  mag,
  mul,
  add,
  conj,
  type Complex,
} from "../src/math/complex";
import { apply, conditioned, distance } from "../src/math/matrix";
import { admittance, lineFlows } from "../src/simulations/powerFlow";
import {
  switching,
  piecewise,
  ward,
  fiveBus,
  factors,
  effective,
  compensate,
  evaluateCase,
  dcShift,
  limits,
  screen,
  relief,
  islands,
} from "../src/simulations/contingency";

function near(value: number, target: number, tol = 1e-9) {
  expect(Math.abs(value - target)).toBeLessThan(tol);
}
function phasor(z: Complex, r: number, i: number, tol: number) {
  near(z.re, r, tol);
  near(z.im, i, tol);
}

it("two independent Thevenin ports share only their loop path", () => {
  const Z = [
    [c(0, 0.1), c(0, 0.05), c(0)],
    [c(0, 0.05), c(0, 0.1), c(0)],
    [c(0), c(0), c(0)],
  ];
  const run = compensate(
    Z,
    [c(1.03), c(1.01), c(1)],
    [
      [1, 3, 0.1],
      [2, 3, 0.1],
    ],
  );
  phasor(run.currents[0], 0, -11 / 75, 1e-12);
  phasor(run.currents[1], 0, -1 / 75, 1e-12);
  near(run.v[0].re - 1, (0.1 * 11) / 75);
});
it("14.1. Reproduce the printed substitution and expose the alternate input ordering", () => {
  const s = switching();
  near(s.loop[0][0].im, 0.1525);
  near(s.loop[1][0].im, 0.1125);
  near(s.loop[1][1].im, 0.3425);
  near(s.currents[0].im, -0.158876, 5e-7);
  near(s.currents[1].im, 0.037587, 5e-7);
  [0.003759, 0, 0.007581, 0.005638, 0.013645].forEach((x, i) =>
    near(s.delta[i].re, x, 5e-7),
  );
  near(switching(0.04, 0.08, 0.985, true).delta[4].re, -0.014782, 5e-7);
});
it("adding and removing branches match explicit restamping, including control endpoints", () => {
  for (const x of [0.01, 0.04, 0.25])
    for (const add of [false, true])
      for (const printed of [false, true]) {
        const r = switching(x, 0.26 - x, 1.05, printed, !add);
        expect(r.error).toBeLessThan(1e-10);
        near(r.delta[1].re, 0);
        const sign = add ? 1 : -1;
        phasor(
          div(sub(r.v[1], r.v[4]), c(0, sign * x)),
          r.currents[0].re,
          r.currents[0].im,
          1e-10,
        );
      }
});
it("14.2. Two independent area solves with three shared-terminal ties match nine-bus Y", () => {
  const s = piecewise();
  phasor(s.currents[0], 0.361673, -0.039494, 4e-6);
  phasor(s.currents[1], -0.130972, 0.044114, 4e-6);
  phasor(s.currents[2], -0.237105, -0.004479, 4e-6);
  near(s.loop[0][1].im, 7.575419, 1e-6);
  // Eq. 14.22 and a separate full solve agree on positive real changes.
  phasor(s.delta[3], 0.000922899, 0.021461165, 1e-9);
  phasor(s.delta[4], 0.000668499, 0.034286099, 1e-9);
  for (const x of [0.01, 0.05, 0.25])
    expect(piecewise(x, 0.1, 0.04).error).toBeLessThan(1e-10);
});
it("14.3. Ward at 6 and 7 agrees with the inverse boundary impedance up to input rounding", () => {
  const r = ward(2);
  const Y = conditioned([
    [c(0, 2.549832), c(0, 2.512121)],
    [c(0, 2.512121), c(0, 2.527273)],
  ]).inverse;
  near(Y[0][1].im, 18.835777, 2e-6);
  near(r.Y[5][6].im, Y[0][1].im, 4e-4);
  // Remove the diagonal tie admittances to isolate System II.
  near(r.Y[5][5].im + 20, Y[0][0].im, 4e-4);
  near(r.Y[6][6].im + 35, Y[1][1].im, 4e-4);
});
it("14.4. Figure 14.12 base case and line-opening case b, including angles through rectangular currents", () => {
  const r = evaluateCase();
  phasor(r.before.v[1], 0.986301, -0.083834, 6e-7);
  phasor(r.before.v[4], 0.998498, -0.054795, 6e-7);
  phasor(r.after.v[2], 0.977822, -0.088536, 6e-7);
  phasor(r.after.v[4], 0.999734, -0.023079, 6e-7);
  near(r.factors[4][0], 0.671533, 5e-7);
  // Table 14.3 (printed p. 618). Skip the unreported self-outage entries.
  const { L, K } = factors();
  const printed = [
    [null, 1, -0.148148, -0.328467, -0.148148, 1],
    [1, null, 0.148148, 0.328467, 0.148148, -1],
    [-0.262295, 0.262295, null, 0.671533, -1, 0.262295],
    [-0.737705, 0.737705, 0.851852, null, 0.851852, 0.737705],
    [-0.262295, 0.262295, -1, 0.671533, null, 0.262295],
    [1, -1, 0.148148, 0.328467, 0.148148, null],
  ];
  printed.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v !== null) near(L[i][j], v, 5e-7);
      else expect(L[i][j]).toBe(-1);
    }),
  );
  [-0.614656, -0.385344, 0.101074, 0.28427, 0.101074, -0.385344].forEach(
    (v, i) => near(K[i][0], v, 5e-7),
  );
  [-0.113708, 0.113708, 0.23247, 0.653822, 0.23247, 0.113708].forEach((v, i) =>
    near(K[i][4], v, 5e-7),
  );
  const l = r.branch[4];
  phasor(l.predicted, 1.293776, -0.478947, 2e-5);
  near(mag(l.predicted), 1.38, 5e-4);
  near(mag(l.actual), 1.381, 5e-4);
  expect(mag(r.branch[3].actual)).toBe(0);
});
it("14.5. Base generation shift on line 5 to 4 uses unrounded factors and a 100 MVA base", () => {
  const r = evaluateCase([], 100, 45);
  near(r.K[5][0], -0.385344, 5e-7);
  near(r.K[5][4], 0.113708, 5e-7);
  near(r.branch[5].gain * 0.45, -0.22457359444);
  near(mag(r.branch[5].predicted), 0.345, 5e-4);
  near(mag(r.branch[5].actual), 0.346, 5e-4);
  near(100 * r.after.generated[0].re, 220);
  near(100 * r.after.generated[4].re, 100);
});
it("14.6. Only one outlet at bus 5, both effective factors are unity", () => {
  const r = evaluateCase([3, 5]);
  r.factors[4].forEach((f) => near(f, 1));
  near(mag(r.branch[4].predicted), 1.555, 5e-4);
  near(mag(r.branch[4].actual), 1.51, 5e-4);
  near(r.branch[4].mw, 145);
  near(r.branch[4].mw, evaluateCase([5, 3]).branch[4].mw);
  const L = factors().L;
  const naive = [3, 5].reduce(
    (z, k) => add(z, mul(c(L[4][k]), r.branch[k].base)),
    r.branch[4].base,
  );
  expect(mag(sub(naive, r.branch[4].predicted))).toBeGreaterThan(0.1);
});
it("14.7. Separates the AC starting point plus DC shift from an all-DC solution and AC case d", () => {
  const l = dcShift().lines[4];
  near(l.start, 131.89, 0.005);
  near(l.delta, -17.0803, 0.0001);
  near(l.estimate, 114.8, 0.05);
  near(l.dc, 114.59854, 0.00001);
  near(l.mw, 115.12, 0.005);
  near(dcShift(3, 100, 0).lines[4].estimate, l.start);
});
it("14.8. Elimination with nonzero RHS reproduces both Ward boundaries and Table 14.5 voltages", () => {
  const a = ward(1),
    b = ward(2),
    r = ward(4);
  phasor(a.I[7], 0.146244, -0.487647, 1e-6);
  phasor(b.I[5], -0.952094, 0.080121, 1e-6);
  phasor(b.I[6], 0.932288, -0.491606, 1e-6);
  near(b.Y[5][6].im, 18.836152, 1e-6);
  near(r.Y[3][4].im, 23.426542, 1e-6);
  phasor(r.I[3], -1.078084, 0.033451, 1e-6);
  phasor(r.I[4], 1.6853, -0.872232, 1e-6);
  phasor(r.all[7], 0.999143, -0.041392, 1.5e-6);
  near(mul(r.all[7], conj(r.original[7])).im, 0.60579, 0.00001);
});
it("Kron reconstruction preserves retained Z and all bus current injections under edits", () => {
  for (const count of [1, 2, 3, 4])
    for (const gain of [98, 100, 102]) {
      const r = ward(count, gain, gain === 98 ? 0.01 : 0.25);
      expect(r.error).toBeLessThan(1e-10);
      expect(r.zError).toBeLessThan(1e-10);
      expect(distance(apply(r.fullY, r.all), r.original)).toBeLessThan(1e-10);
    }
  expect(ward(4, 98).Y).toEqual(ward(4, 102).Y);
});

it("all 6 singles and 15 pairs are either resolved or explicitly islanded", () => {
  let valid = 0;
  const invalid: number[][] = [];
  for (let i = 0; i < 6; i++)
    for (let j = -1; j < i; j++) {
      const out = j < 0 ? [i] : [j, i];
      const g = fiveBus(100, 0, out);
      const detached = islands(g);
      if (detached.length) {
        invalid.push(out);
        expect(() => effective(out)).toThrow(/islanding/);
        expect(() => admittance(g)).toThrow(/Slack/);
        continue;
      }
      // Fixed injections from pre-outage AC, post-outage Y assembled without the opened branches.
      const r = evaluateCase(out);
      const currents = apply(admittance(fiveBus()), r.before.v);
      const fresh = lineFlows(g, conditioned(admittance(g)).solve(currents).v);
      expect(
        distance(
          fresh.map((l) => l.series),
          r.branch.map((l) => l.predicted),
        ),
      ).toBeLessThan(1e-9);
      for (const [load, shift] of [
        [70, -30],
        [100, 0],
        [130, 90],
      ]) {
        const run = evaluateCase(out, load, shift);
        expect(run.dcError).toBeLessThan(1e-8);
        expect(run.after.err).toBeLessThan(1e-11);
        expect(run.after.balance).toBeLessThan(1e-10);
        for (const l of run.branch) {
          near(l.mw, -100 * run.after.lines[l.k].to.re);
          if (!l.on) {
            near(l.dc, 0);
            near(mag(l.predicted), 0);
            near(l.mva, 0);
          }
        }
        near(run.after.total.re, (3.2 * load) / 100);
        valid++;
      }
    }
  expect(valid).toBe(51);
  expect(invalid).toEqual([
    [0, 1],
    [2, 4],
    [0, 5],
    [1, 5],
  ]);
});
it("N−1 screening ranks by worse end MVA and counts the union of voltage and loading violations", () => {
  const r = screen();
  expect(r.cases.map((a) => a.k)).toEqual([1, 0, 4, 3, 2, 5]);
  near(r.cases[0].worst.loading, 141.8282784, 1e-6);
  expect(r.base.over).toBe(0);
  expect(r.violations).toBe(4);
  expect(screen(100, 125, 0, 0.99).violations).toBe(6);
  expect(screen(100, 220, 0, 0.95).violations).toBe(0);
  for (const s of r.cases) {
    const l = evaluateCase([s.k]).after.lines[s.worst.k];
    near(s.worst.mva, 100 * Math.max(mag(l.from), mag(l.to)));
  }
});
it("exact rating and voltage limits do not trip, but strict exceedance does", () => {
  const r = evaluateCase([3]);
  const threshold = limits(r, 100).worst.mva;
  const at = limits(r, threshold, r.after.vmin);
  expect(at.over).toBe(0);
  expect(at.low).toEqual([]);
  expect(limits(r, threshold - 0.01, r.after.vmin + 0.0001).low).toHaveLength(
    1,
  );
  expect(limits(r, threshold - 0.01).over).toBe(1);
});
it("moving generation too far shifts the limiting circuit", () => {
  const s = relief(3, 100, 130, 45);
  expect(s.samples).toHaveLength(25);
  expect(s.best.mw).toBe(35);
  near(s.best.peak, 125.6095468, 1e-6);
  expect(s.samples[0].index).not.toEqual(s.samples[24].index);
  near(s.samples[15].loading, s.summary.worst.loading);
  expect(s.summary.over).toBe(0);
  expect(relief(3, 100, 125).best.loading).toBeGreaterThan(100);
});
it("rejects invalid topology, domain errors and a cancelled loop", () => {
  expect(() => evaluateCase([2, 2])).toThrow(/ซ้ำ/);
  expect(() => evaluateCase([6])).toThrow();
  expect(() => effective([0, 1, 2])).toThrow();
  expect(() => dcShift(3, 100, 146)).toThrow();
  expect(() => screen(100, 0)).toThrow();
  expect(() => ward(1.5)).toThrow();
  expect(() => switching(0)).toThrow();
  expect(() => piecewise(NaN)).toThrow();
  expect(() => fiveBus(100, Infinity)).toThrow();
  expect(() =>
    compensate(
      [
        [c(0, 0.1), c(0)],
        [c(0), c(0, 0.1)],
      ],
      [c(1), c(1)],
      [[1, 2, -0.2]],
    ),
  ).toThrow(/วงรอบ/);
});
