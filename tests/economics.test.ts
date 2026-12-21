import { it, expect } from "vitest";
import {
  cost,
  fleet,
  pair,
  dispatch,
  droop,
  areaControl,
  candidates,
  commitment,
  daily,
  sum,
  switching,
} from "../src/simulations/economics";
import {
  losses,
  bookB,
  lossNetwork,
  economicLoss,
  localFactors,
} from "../src/simulations/economicLoss";
import { add, mag, sub, c } from "../src/math/complex";

it("distinguishes slope, average and a finite increment", () => {
  const r = cost(pair[0], 300);
  expect(r.hourly).toBe(3260);
  expect(r.average).toBeCloseTo(10.86666667, 7);
  expect(r.marginal).toBeCloseTo(10.4, 10);
  expect(cost(pair[0], 301).hourly - r.hourly).toBeCloseTo(10.404, 10);
  expect(cost(pair[0], 0).average).toBeNull();
  for (const u of fleet)
    for (const p of [100, 200, 450]) {
      expect(
        (cost(u, p + 0.01).hourly - cost(u, p - 0.01).hourly) / 0.02,
      ).toBeCloseTo(cost(u, p).marginal, 7);
    }
});
it("reproduces all eight rows of Table 13.1 at published resolution and Example 13.2", () => {
  for (const [load, lambda, x, y] of [
    [250, 7.84, 100, 150],
    [350, 8.8, 100, 250],
    [500, 9.45, 182, 318],
    [700, 10.33, 291, 409],
    [900, 11.2, 400, 500],
    [1100, 12.07, 509, 591],
    [1175, 12.4, 550, 625],
    [1250, 13, 625, 625],
  ]) {
    const r = dispatch(pair, load);
    expect(Math.abs(r.lambda - lambda)).toBeLessThan(0.005);
    expect(r.p.map(Math.round)).toEqual([x, y]);
  }
  const r = dispatch(pair, 900);
  expect(sum(pair.map((u) => cost(u, 450).hourly)) - r.hourly).toBeCloseTo(
    22,
    8,
  );
});
it("checks all integer loads against a direct two-unit elimination", () => {
  for (let load = 200; load <= 1250; load++) {
    const x = Math.max(
      100,
      load - 625,
      Math.min(625, load - 100, (0.0096 * load - 1.6) / 0.0176),
    );
    const r = dispatch(pair, load);
    expect(Math.abs(r.p[0] - x)).toBeLessThan(1e-8);
    expect(Math.abs(r.residual)).toBeLessThan(1e-8);
  }
  const capped = dispatch([pair[0], { ...pair[1], b: 12, max: 300 }], 800).p;
  expect(capped[0]).toBeCloseTo(625, 10);
  expect(capped[1]).toBeCloseTo(175, 10);
});
it("checks min and max combinations, a flat supply interval and infeasible loads", () => {
  const units = [
    { ...pair[0], max: 150 },
    { ...pair[1], b: 16 },
  ];
  for (const demand of [250, 200]) {
    const s = dispatch(units, demand);
    expect(s.p[0]).toBeCloseTo(demand - 100, 10);
    expect(s.p[1]).toBeCloseTo(100, 10);
  }
  for (const bad of [199, 1251, NaN, Infinity])
    expect(() => dispatch(pair, bad)).toThrow();
  expect(() => dispatch([], 0)).toThrow();
  expect(() => cost({ ...fleet[0], a: 0 }, 200)).toThrow();
  expect(() => cost(fleet[0], -10)).toThrow();
});
it("computes delivered increments and rejects a vanishing denominator", () => {
  const r = localFactors(200, 300, 8e-5, 6e-5);
  expect(r.delivered).toBeCloseTo(491.4, 8);
  expect(r.price[0]).toBeCloseTo(9.6 / 0.968, 9);
  expect(r.price[1]).toBeCloseTo(9.28 / 0.964, 9);
  expect(() => localFactors(500, 500, 0.001, 0)).toThrow();
});
it("builds C, alpha and B using the AC solution for Example 13.3", () => {
  const s = lossNetwork();
  expect(s.p[0]).toBeCloseTo(191.3152, 3);
  expect(s.heat).toBeCloseTo(9.3153, 3);
  expect(s.d[0].re).toBeCloseTo(0.435473, 6);
  expect(s.d[0].im).toBeCloseTo(0.006637, 6);
  expect(s.C[2][0].im).toBeCloseTo(-0.007143, 6);
  expect(s.t[0].re).toBeCloseTo(0.993664, 6);
  expect(s.noLoad.im).toBeCloseTo(-0.387164, 5);
  expect(s.weights[0].im).toBeCloseTo(-0.978615, 5);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      expect(Math.abs(s.B[i][j] - bookB[i][j])).toBeLessThan(1e-8);
      expect(s.B[i][j]).toBeCloseTo(s.B[j][i], 12);
    }
});
it("checks losses at 90% and 80% against both columns of Table 13.4", () => {
  for (const [scale, p, heat, estimate] of [
    [90, 294.765, 7.5801, 7.6024],
    [80, 270.5671, 6.0422, 6.0842],
  ]) {
    const s = lossNetwork(scale, p);
    expect(Math.abs(s.heat - heat)).toBeLessThan(0.0002);
    expect(Math.abs(losses(s.p[0], p).mw - estimate)).toBeLessThan(0.0001);
  }
});
it("checks complex power and reconstructed current across 60 different AC cases", () => {
  for (const k of [65, 80, 100, 120])
    for (const p of [120, 240, 320])
      for (const share of [15, 30, 44, 65, 85]) {
        const s = lossNetwork(k, p, share);
        expect(s.errI).toBeLessThan(1e-10);
        expect(s.errS).toBeLessThan(1e-10);
        expect(mag(sub(add(s.d[0], s.d[1]), c(1)))).toBeLessThan(1e-12);
        expect(Math.abs(losses(s.p[0], p, s.B).mw - s.heat)).toBeLessThan(1e-7);
        expect(Math.abs(sum(s.p) - 5 * k - s.heat)).toBeLessThan(1e-7);
      }
});
it("checks a full MW expansion and both loss derivatives without matrix operations", () => {
  const pl = (x: number, y: number) =>
    8.383183e-5 * x * x -
    2 * 0.049448e-5 * x * y +
    5.963568e-5 * y * y +
    0.000750164 * x +
    0.000389942 * y +
    0.0090121;
  for (const [x, y] of [
    [100, 625],
    [190, 319],
    [500, 400],
  ]) {
    const r = losses(x, y);
    expect(r.mw).toBeCloseTo(pl(x, y), 10);
    expect(r.gradient[0]).toBeCloseTo(
      (pl(x + 0.1, y) - pl(x - 0.1, y)) / 0.2,
      10,
    );
    expect(r.gradient[1]).toBeCloseTo(
      (pl(x, y + 0.1) - pl(x, y - 0.1)) / 0.2,
      10,
    );
  }
});
it("verifies first iterate and converged values from Example 13.4 and a full re-solve for 13.5", () => {
  const s = economicLoss(500),
    r = s.result;
  expect(s.history[0].x).toBeCloseTo(151.287, 3);
  expect(s.history[0].y).toBeCloseTo(284.5238, 3);
  expect(s.history[0].delivered).toBeCloseTo(428.8735, 3);
  expect(r.x).toBeCloseTo(190.2204, 4);
  expect(r.y).toBeCloseTo(319.1015, 4);
  expect(r.lambda).toBeCloseTo(9.839863, 6);
  expect(r.mw).toBeCloseTo(9.321914, 6);
  expect(r.factors[0]).toBeCloseTo(1.03341, 5);
  expect(r.factors[1]).toBeCloseTo(1.03978, 5);
  expect(r.hourly - economicLoss(429).result.hourly).toBeCloseTo(684.94, 2);
  expect(s.saving).toBeCloseTo(42.43734, 5);
});
it("balances 204 dispatches including both limits, checks KKT and an independent equal-share alternative", () => {
  for (const m of [0, 0.5, 1, 2])
    for (let i = 0; i <= 50; i++) {
      const load = 200 + i * 18;
      const {
        result: r,
        equal,
        saving,
      } = economicLoss(load, m, i % 2 ? 4 : 18);
      expect(Math.abs(r.residual)).toBeLessThan(1e-8);
      expect(Math.abs(equal.delivered - load)).toBeLessThan(1e-8);
      expect(saving).toBeGreaterThanOrEqual(-1e-6);
      for (const [j, p] of [r.x, r.y].entries()) {
        expect(p).toBeGreaterThanOrEqual(100);
        expect(p).toBeLessThanOrEqual(625);
        if (p > 100) expect(r.price[j]).toBeLessThanOrEqual(r.lambda + 1e-8);
        if (p < 625) expect(r.price[j]).toBeGreaterThanOrEqual(r.lambda - 1e-8);
      }
      if (!m) expect(r.x).toBeCloseTo(dispatch(pair, load).p[0], 6);
    }
});
it("independently minimizes along the exact net-load constraint with a 0.25 MW grid on P1", () => {
  for (const load of [250, 429, 500, 900, 1100]) {
    const r = economicLoss(load).result;
    let best = Infinity;
    for (let x = 100; x <= 625; x += 0.25) {
      const a = 5.963568e-5,
        b = -1 + 0.000389942 - 0.098896e-5 * x,
        d = load - x + 8.383183e-5 * x * x + 0.000750164 * x + 0.0090121;
      const y = (2 * d) / (-b + Math.sqrt(b * b - 4 * a * d));
      if (y < 100 || y > 625) continue;
      best = Math.min(
        best,
        0.004 * x * x + 8 * x + 500 + 0.0048 * y * y + 6.4 * y + 400,
      );
    }
    expect(r.hourly).toBeLessThanOrEqual(best + 1e-6);
    expect(best - r.hourly).toBeLessThan(0.0003);
  }
});
it("rejects impossible or nonfinite loss model inputs", () => {
  expect(() => lossNetwork(100, 318, 0)).toThrow();
  expect(() => lossNetwork(60, 500, 44)).toThrow();
  expect(() => economicLoss(1250, 1)).toThrow();
  expect(() => economicLoss(500, 3)).toThrow();
  expect(() => economicLoss(500, 1, NaN)).toThrow();
  expect(() => losses(-1, 300)).toThrow();
});
it("matches the two governors in Example 13.6 for both frequency bases", () => {
  const a = droop(100, 60, [600, 500], [4, 5]);
  expect(a.hz).toBeCloseTo(59.76, 10);
  expect(a.p[0]).toBeCloseTo(60, 10);
  expect(a.p[1]).toBeCloseTo(40, 10);
  expect(droop(100, 50, [600, 500], [4, 5]).hz).toBeCloseTo(49.8, 9);
  expect(droop(-100, 60, [600, 500], [4, 5]).df).toBeCloseTo(0.24, 9);
  expect(() => droop(100, 60, [600], [0])).toThrow();
});
it("checks ACE, signed tie exports and initial setpoint commands, Example 13.7", () => {
  const [s, t] = areaControl();
  expect(s.df).toBeCloseTo(-0.01, 12);
  expect(s.p.map(Math.round)).toEqual([133, 160, 107]);
  expect(s.interchange.map(Math.round)).toEqual([133, 260, -393]);
  expect(s.ace.map(Math.round)).toEqual([13, -390, 12]);
  expect(t.reference[1]).toBeCloseTo(195, 10);
});
it("preserves all area power balances and tests no feedback, no outage and convergence", () => {
  for (const i of [0, 1, 2])
    for (const g of [0, 0.5, 1]) {
      const run = areaControl(400, g, -1500, i);
      for (const r of run) {
        expect(sum(r.interchange)).toBeCloseTo(0, 9);
        expect(sum(r.raised)).toBeCloseTo(400, 9);
      }
      if (g === 0) expect(run[20].ace).toEqual(run[0].ace);
      else expect(Math.max(...run[20].ace.map(Math.abs))).toBeLessThan(0.002);
    }
  expect(sum(areaControl(0)[20].ace)).toBe(0);
  expect(() => areaControl(100, 0.5, 500)).toThrow();
});
it("checks must-run states and minimum output, headroom and maintenance exclusions", () => {
  expect(candidates(1100).filter((x) => x.ed)).toHaveLength(4);
  expect(candidates(200).filter((x) => x.ed)).toHaveLength(1);
  expect(candidates(1100, 200)[3].reason).toBeTruthy();
  expect(candidates(1800, 100, true).every((x) => x.reason)).toBe(true);
  expect(switching(1, 2, 3000, 1500)).toBe(4500);
  expect(switching(3, 0, 3000, 1500)).toBe(6000);
  expect(() => commitment(daily, 3000, 1500, 151)).toThrow();
  expect(() => commitment([500])).toThrow();
  expect(() => commitment(daily, -1, 0)).toThrow();
});
it("distinguishes published production inputs from recomputed Example 13.8 and 13.9 costs", () => {
  const a = candidates(1100),
    b = candidates(1600);
  expect(a[3].p[0]).toBeCloseTo(509.0909, 4);
  expect(a[2].ed!.lambda).toBeCloseTo(10.774, 3);
  expect(b[0].ed!.costs[1].hourly).toBeCloseTo(4893.75, 2);
  expect(b[0].production).toBeCloseTo(67258.3, 2);
  const r = commitment(),
    ref = commitment(daily, 3000, 1500, 0, false, true);
  expect(ref.total).toBe(361536);
  expect(ref.path.map((x) => x.name)).toEqual([
    "x9",
    "x3",
    "x3",
    "x1",
    "x3",
    "x9",
  ]);
  expect(r.path.map((x) => x.name)).toEqual([
    "x9",
    "x3",
    "x1",
    "x1",
    "x3",
    "x9",
  ]);
  expect(r.total).toBeCloseTo(360945.72, 2);
  expect(r.changes).toBe(9000);
  expect(r.arcs).toBe(27);
});
it("agrees with exhaustive enumeration of schedules for 16 combinations of switching costs, reserve and maintenance", () => {
  for (const start of [0, 3000, 6000, 9000])
    for (const reserve of [0, 100])
      for (const out of [false, true]) {
        const r = commitment(daily, start, start / 2, reserve, out);
        let best = Infinity,
          count = 0;
        function walk(k: number, previous: number[], total: number) {
          if (k === 6) {
            best = Math.min(best, total);
            count++;
            return;
          }
          for (const x of candidates(daily[k], reserve, out && k >= 4)) {
            if (!x.ed || ((k === 0 || k === 5) && x.name !== "x9")) continue;
            const starts = x.on.filter((i) => !previous.includes(i)).length,
              stops = previous.filter((i) => !x.on.includes(i)).length;
            walk(
              k + 1,
              x.on,
              total + x.production! + start * (starts + stops / 2),
            );
          }
        }
        walk(0, [0, 1], 0);
        if (!out && !reserve) expect(count).toBe(54);
        expect(r.total).toBeCloseTo(best, 7);
        expect(r.production + r.changes).toBeCloseTo(best, 7);
        expect(r.greedyTotal).toBeGreaterThanOrEqual(best - 1e-7);
        r.path.forEach((s, k) => expect(sum(s.p)).toBeCloseTo(daily[k], 8));
      }
});
