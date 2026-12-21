import { describe, expect, it } from "vitest";
import {
  badMeter,
  chiLimit,
  chiTail,
  circuit,
  circuitH,
  circuitZ,
  dcEstimate,
  fit,
  gaussian,
  noise,
  peak,
  project,
  uncertainty,
  weights,
} from "../src/simulations/estimation";
import {
  acModel,
  estimateAC,
  finiteDifference,
  jacobianCase,
  polarity,
  scada,
  sTwo,
  three,
  two,
  twoEstimate,
  zTwo,
} from "../src/simulations/estimateAC";

function close(xs: number[], ys: number[], tol = 1e-10) {
  expect(xs.length).toBe(ys.length);
  expect(peak(xs.map((x, i) => x - ys[i]))).toBeLessThan(tol);
}
describe("15.1–15.3 · linear WLS and residual statistics", () => {
  it("recovers an independent two-meter scalar example and its variance", () => {
    const a = fit([[1], [1]], [1, 1.05], [0.01, 0.02]);
    close([a.x[0], a.covariance[0][0], a.J], [1.01, 1 / 12500, 5]);
    close(a.r, [-0.01, 0.04]);
    expect(a.largest).toEqual([0, 1]);
  });
  it("satisfies the two internal KCL balances and the voltage drops for exact measurements", () => {
    for (const [V1, V2] of [
      [16, 8],
      [10, 3],
      [3, 19],
      [-4, 7],
    ]) {
      const u = (3 * V1 + V2) / 8,
        v = (V1 + 3 * V2) / 8;
      const a = circuit([u + (u - v), v + (v - u), u, v], 500, 5);
      close([...a.x, a.J], [V1, V2, 0]);
      close([V1 - u, V2 - v], a.predicted.slice(0, 2));
    }
  });
  it("reproduces Example 15.1 and the stationarity condition", () => {
    const a = circuit();
    close(a.G.flat(), [48.4375, -10.9375, -10.9375, 48.4375]);
    close(project(a.HTW, circuitZ), [687.5625, 213.6875]);
    close(a.x, [16.0072, 8.0261], 5e-5);
    close(a.r, [0.00877, 0.00456, -0.02596, -0.0007], 5e-6);
    close(project(a.HTW, a.r), [0, 0]);
  });
  it("preserves the answer under V to mV conversion and common weight changes", () => {
    const a = circuit(),
      b = circuit(circuitZ, 400, 200);
    const scale = (x: number, i: number) => (i > 1 ? 1000 * x : x);
    const m = fit(
      circuitH.map((r, i) => r.map((x) => scale(x, i))),
      circuitZ.map(scale),
      a.sigma.map(scale),
    );
    close([...m.x, m.J], [...a.x, a.J]);
    close([...b.x, b.J], [...a.x, 4 * a.J]);
  });
  it("matches the diagonal influence and objective of Examples 15.2 and 15.3", () => {
    const a = circuit();
    close(a.lever, [0.807, 0.807, 0.193, 0.193], 5e-5);
    close(
      a.covariance.flat(),
      [0.021754386, 0.004912281, 0.004912281, 0.021754386],
      1e-9,
    );
    expect(a.J).toBeCloseTo(0.043507, 5);
    expect(a.reject).toBe(false);
    close(
      a.Rprime.map((r, i) => r[i]),
      a.sd.map((v) => v ** 2),
    );
    const E = a.sd.reduce((s, v, i) => s + (v / a.sigma[i]) ** 2, 0);
    expect(E).toBeCloseTo(2, 12);
    // Covariance of the residual computed independently as (I-HA) R (I-HA)ᵀ
    const residual = circuitH.map((r, i) =>
      a.z.map((_, j) => +(i === j) - r[0] * a.A[0][j] - r[1] * a.A[1][j]),
    );
    residual.forEach((r, i) =>
      close(
        a.Rprime[i],
        residual.map((s) =>
          r.reduce((sum, x, k) => sum + x * s[k] * a.sigma[k] ** 2, 0),
        ),
      ),
    );
  });
  it("matches Example 15.4, identifies z4, and tests the reduced fit with one degree of freedom", () => {
    const { all, next, k } = badMeter();
    expect(all.reject).toBe(true);
    expect(k).toBe(3);
    close([...all.x, all.J], [15.8681, 7.7586, 15.1009], 5e-5);
    close(all.normalized as number[], [1.4178, 3.5144, 0.4695, -3.8804], 1e-4);
    close([...next.x, next.J], [16.0074, 8.0265, 0.0435], 5e-5);
    expect(next.df).toBe(1);
    expect(next.reject).toBe(false);
    expect(next.largest).toEqual([0, 1, 2]);
    expect(badMeter(5.01).k).toBe(-1);
  });
  it("checks analytic χ² tails, Table 15.3 and inverse quantiles", () => {
    for (const J of [0, 0.01, 1, 2, 7.5, 20, 50]) {
      expect(chiTail(J, 2)).toBeCloseTo(Math.exp(-J / 2), 13);
      expect(chiTail(J, 4)).toBeCloseTo(Math.exp(-J / 2) * (1 + J / 2), 13);
    }
    close(
      [chiLimit(1), chiLimit(2), chiLimit(4), chiLimit(5)],
      [6.6348966, 9.2103404, 13.2767041, 15.0862725],
      1e-7,
    );
    for (const n of [1, 2, 3, 4, 7, 20, 55, 100, 199, 200])
      for (const alpha of [0.001, 0.01, 0.05, 0.1, 0.8])
        expect(chiTail(chiLimit(n, alpha), n)).toBeCloseTo(alpha, 11);
    expect(() => chiLimit(0)).toThrow();
    expect(() => chiTail(-1, 2)).toThrow();
    expect(() => chiLimit(4, 1)).toThrow();
  });
  it("reproduces Gaussian coverage and gives symmetric tail probabilities even at 8σ bias", () => {
    close(
      [1, 2, 3].map((k) => noise(1, 0.01, 0, 1000, 42, k).probability),
      [0.6826894921, 0.9544997361, 0.9973002039],
      1e-9,
    );
    expect(noise(1, 0.01, 0.02).probability).toBeCloseTo(0.4999683288, 9);
    const x = noise(1, 0.005, 0.04, 100, 10, 0.5);
    expect(x.probability).toBeGreaterThan(0);
    expect(x.probability).toBe(
      noise(1, 0.005, -0.04, 100, 10, 0.5).probability,
    );
  });
  it("conserves histogram counts and repeats the chosen noise sequence", () => {
    const a = noise(1, 0.01, 0, 5000);
    expect(a.bins.reduce((t, b) => t + b.count, 0)).toBe(5000);
    expect(a.data.slice(0, 100)).toEqual(noise(1, 0.01, 0, 100).data);
    expect(a.data[0]).not.toBe(noise(1, 0.01, 0, 100, 43).data[0]);
    expect(Math.abs(a.observed - a.probability)).toBeLessThan(0.015);
  });
  it("matches empirical means and standard deviations with the covariance prediction at seed 42", () => {
    const a = uncertainty(0.1, 0.14, 5000, 42);
    for (const s of a.states) {
      expect(Math.abs(s.mean - s.value)).toBeLessThan(0.01);
      expect(Math.abs(s.sd / s.theory - 1)).toBeLessThan(0.03);
    }
    expect(Math.abs(a.meanJ - 2)).toBeLessThan(0.08);
  });
  it("resolves DC signs, equal residuals for a critical pair and the loss of observability", () => {
    const a = dcEstimate();
    close(
      a.all.H.flat(),
      [-20, 0, 0, 0, -10, 0, 25, -25, 0, 16, 0, -16, 0, 12.5, -12.5],
    );
    expect(a.all.largest).toEqual([3, 4]);
    expect(a.all.reject).toBe(true);
    for (const omit of [[3], [4]]) {
      const b = dcEstimate(-0.24, -0.22, 0.01, omit);
      expect(b.next.normalized.at(-1)).toBeNull();
      expect(b.next.df).toBe(1);
    }
    expect(() => dcEstimate(-0.24, -0.22, 0.01, [3, 4])).toThrow(/อันดับ/);
    const b = dcEstimate(-0.24, -0.22, 0.01, [0, 2]).next;
    close(b.x, [-0.0234, -0.026, -0.0084]);
    expect([b.df, b.p, b.reject, b.threshold]).toEqual([0, null, null, null]);
    expect(b.normalized).toEqual([null, null, null]);
  });
  it("rejects missing, nonfinite, singular and invalid simulated data", () => {
    expect(() =>
      weights(
        [
          [1, 1],
          [1, 1],
        ],
        [1, 1],
      ),
    ).toThrow(/อันดับ/);
    expect(() =>
      weights(
        [
          [1, 1],
          [1, 1.0000001],
        ],
        [1, 1],
      ),
    ).toThrow(/อันดับ/);
    expect(() => fit([[1, 1]], [1], [1])).toThrow();
    expect(() => fit([[1]], [NaN], [1])).toThrow();
    expect(() => circuit(circuitZ, 0)).toThrow();
    expect(() => noise(1, 0.01, 0, 2.5)).toThrow();
    expect(() => gaussian(0)).toThrow();
    expect(() => badMeter(4.4, 0.01, 5)).toThrow();
  });
});
describe("15.4–15.6 · nonlinear state estimation", () => {
  it("agrees with explicit polar two-bus equations and power balance", () => {
    for (const [d, u, v] of [
      [0, 1, 1],
      [-0.15, 0.92, 1.01],
      [0.3, 1.05, 0.91],
    ]) {
      const { h } = two.at([d, u, v]),
        coupling = 4 * u * v * Math.cos(d);
      close(h, [
        u,
        v,
        (25 / 6) * v * v - coupling,
        -4 * u * v * Math.sin(d),
        4 * u * u - coupling,
      ]);
      const reverse = 4 * u * v * Math.sin(d);
      close(
        [h[3] + reverse, h[2] + h[4] - (v * v) / 6],
        [0, 4 * (u * u + v * v - 2 * u * v * Math.cos(d))],
      );
    }
  });
  it("matches flat-start H, gain scale and first correction for the published instrument set", () => {
    const a = twoEstimate();
    close(a.steps[0].H.flat(), [
      0,
      1,
      0,
      0,
      0,
      1,
      0,
      -4,
      13 / 3,
      -4,
      0,
      0,
      0,
      4,
      -4,
    ]);
    close([a.steps[0].G[0][0], a.steps[0].G[1][1]], [16 / 0.015 ** 2, 90000]);
    close(a.steps[1].x, [-0.1495, 0.9727, 0.9961], 5e-5);
    expect(a.iterations).toBe(11);
    expect(a.err).toBeLessThan(1e-10);
    expect(peak(project(a.HTW, a.r))).toBeLessThan(5e-6);
  });
  it("recomputes Examples 15.6–15.7 without rounding intermediate measurements", () => {
    const [a, b, f] = polarity();
    close(a.x, [-0.1762, 0.9578, 0.9843], 5e-5);
    expect(Math.abs(a.J - 545)).toBeLessThan(0.3);
    expect(a.largest).toEqual([4]);
    expect(a.max).toBeCloseTo(23.34, 2);
    close(
      a.Rprime.map((r, i) => 1e4 * r[i]),
      [0.4382, 0.5024, 1.8772, 0.0773, 2.2229],
      5e-5,
    );
    close(
      b.G.flat().map((v) => v * 1e-4),
      [
        6.1913, -0.467, -1.6904, -0.467, 5.2217, -4.6877, -1.6904, -4.6877,
        6.9998,
      ],
      5e-5,
    );
    close(b.x, [-0.16, 0.9223, 1.0174], 5e-5);
    expect(b.J).toBeCloseTo(0.1355, 4);
    expect(two.at(b.x).h[4]).toBeCloseTo(-0.30276238, 7);
    close(f.x, [-0.1599, 0.9222, 1.0175], 5e-5);
    expect(f.J).toBeCloseTo(0.1433018454, 9);
    expect(Math.abs(f.J - 0.1421)).toBeLessThan(0.002);
    expect([a.reject, b.reject, f.reject]).toEqual([true, false, false]);
    for (const s of [a, b, f])
      expect(s.J).toBeCloseTo(
        s.r.reduce((t, r, i) => t + (r / s.sigma[i]) ** 2, 0),
        10,
      );
  });
  it("recovers exact nonlinear states with either angle sign and non-unit reference voltage", () => {
    for (const x of [
      [-0.18, 0.93, 1.03],
      [0.16, 1.04, 0.97],
      [0, 1, 1],
    ]) {
      const result = twoEstimate(two.at(x).h);
      close(result.x, x, 3e-10);
      expect(result.J).toBeLessThan(1e-14);
    }
  });
  it("checks all partial derivatives by independent central differences at four operating points", () => {
    for (const full of [false, true])
      for (const [angle, v, r, b] of [
        [-5, 1.02, 0.02, 0.015],
        [-8, 0.98, 0, 0],
        [-20, 0.9, 0.05, 0.04],
        [10, 1.1, 0, 0.04],
      ]) {
        const a = jacobianCase(angle, v, r, b, full);
        expect(a.H.length).toBe(full ? 28 : 17);
        expect(a.fields.length).toBe(7);
        expect(a.links).toBe(full ? 102 : 57);
        expect(a.error).toBeLessThan(1e-8);
        expect(
          a.H.every((row, i) =>
            row.every((t, j) => a.pattern[i][j] || Math.abs(t) < 1e-12),
          ),
        ).toBe(true);
      }
    expect(finiteDifference(two, [-0.15, 0.92, 1.02]).error).toBeLessThan(1e-8);
    expect(finiteDifference(three, scada().truth).error).toBeLessThan(1e-8);
  });
  it("distinguishes structural zeros and operating point zeros at the two ends of a line", () => {
    const a = jacobianCase(-8, 0.98, 0, 0, true),
      i = a.names.indexOf("P2→3");
    close(a.H[i], [9.604, -9.604, 0, 0, 0, 0, 0]);
    expect(a.pattern[i][4]).toBe(true);
    expect(a.pattern[i][6]).toBe(false);
    close(a.H[a.names.indexOf("Q2→3")], [0, 0, 0, 0, 9.8, -9.8, 0]);
    close(a.H[a.names.indexOf("Q3→2")], [0, 0, 0, 0, -9.8, 9.8, 0]);
  });
  it("checks line losses, charging and both injection directions independently of the derivative formula", () => {
    const a = jacobianCase(-5, 1.02, 0.02, 0.015, true);
    const get = (name: string) => a.h[a.names.indexOf(name)];
    const delta = (3 * Math.PI) / 180;
    const i2 =
      (1.02 ** 2 + 0.98 ** 2 - 2 * 1.02 * 0.98 * Math.cos(delta)) /
      (0.02 ** 2 + 0.1 ** 2);
    close(
      [get("P2→3") + get("P3→2"), get("Q2→3") + get("Q3→2")],
      [i2 * 0.02, i2 * 0.1 - 0.015 * (1.02 ** 2 + 0.98 ** 2)],
    );
    for (const k of ["P", "Q"]) {
      close(
        [get(k + "2"), get(k + "3")],
        [get(k + "2→3") + get(k + "2→4"), get(k + "3→2") + get(k + "3→1")],
      );
    }
  });
  it("identifies and removes one synthetic outlier with the published teaching seed", () => {
    const { truth, actual, base, next, suspect, sigma } = scada(
      0.2,
      0.02,
      90,
      5,
      true,
    );
    expect(suspect).toBe(5);
    expect(next.ids).not.toContain(5);
    expect(base.reject).toBe(true);
    expect(next.reject).toBe(false);
    close([base.J, next.J], [46.83818, 10.43845], 1e-5);
    expect(Math.abs(next.x[1] - truth[1])).toBeLessThan(
      Math.abs(base.x[1] - truth[1]),
    );
    close(estimateAC(three, actual, sigma).x, truth, 2e-10);
    const clean = scada(0, 0.02, 42, 5, true);
    expect(clean.next).toBe(clean.base);
  });
  it("keeps statistical rejection separate from proof of a faulty channel", () => {
    const a = scada(0, 0.02, 90);
    expect(a.base.reject).toBe(true);
    expect(a.next).toBe(a.base);
  });
  it("rechecks the polarity objective with an independent scalar expression", () => {
    const a = polarity()[2];
    const objective = ([d, u, v]: number[]) => {
      const t = 4 * u * v * Math.cos(d);
      return (
        ((0.92 - u) / 0.01) ** 2 +
        ((1.02 - v) / 0.01) ** 2 +
        ((0.605 - (25 * v * v) / 6 + t) / 0.02) ** 2 +
        ((0.598 + 4 * u * v * Math.sin(d)) / 0.015) ** 2 +
        ((-0.305 - 4 * u * u + t) / 0.02) ** 2
      );
    };
    expect(objective(a.x)).toBeCloseTo(a.J, 11);
    for (const perturbation of [-1e-5, 1e-5])
      for (const j of [0, 1, 2]) {
        expect(
          objective(a.x.map((v, i) => (i === j ? v + perturbation : v))),
        ).toBeGreaterThan(a.J);
      }
  });
  it("converges at all 32 two-bus corners and 112 three-bus combinations", () => {
    const bounds = [
      [0.88, 1],
      [0.98, 1.08],
      [0.45, 0.75],
      [0.45, 0.75],
      [-0.45, 0.45],
    ];
    for (let mask = 0; mask < 32; mask++) {
      const s = twoEstimate(bounds.map((r, i) => r[(mask >> i) & 1]));
      expect(s.err).toBeLessThanOrEqual(1e-10);
      expect(Number.isFinite(s.J)).toBe(true);
    }
    for (const s of [0.01, 0.04])
      for (const bias of [-0.25, 0.25])
        for (const seed of [1, 42, 90, 999])
          for (let meter = 3; meter < 10; meter++) {
            const a = scada(bias, s, seed, meter, true);
            expect(Math.max(a.base.err, a.next.err)).toBeLessThanOrEqual(1e-10);
            expect(a.next.ids.length).toBe(a.suspect === null ? 10 : 9);
          }
  });
  it("guards invalid topology, rank, signs of σ, step limit, and nonphysical voltage", () => {
    expect(() =>
      acModel(
        2,
        [
          [1, 2, 0.1],
          [2, 1, 0.2],
        ],
        [["V", 1]],
      ),
    ).toThrow();
    expect(() => acModel(2, [], [["P", 1, 2]])).toThrow();
    expect(() => acModel(2, [[1, 2, 0]], [["P", 1]])).toThrow();
    expect(() => twoEstimate(zTwo, [3])).toThrow(/อันดับ/);
    expect(() => twoEstimate(zTwo, [4, 4])).toThrow();
    expect(() => twoEstimate(zTwo, [], [0, ...sTwo.slice(1)])).toThrow();
    expect(() => estimateAC(two, zTwo, sTwo, [], 1)).toThrow(/ไม่ลู่เข้า/);
    expect(() => twoEstimate([50, 50, ...zTwo.slice(2)])).toThrow(/แรงดัน/);
    expect(() => two.at([0, -1, 1])).toThrow();
  });
});
