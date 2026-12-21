import { expect, it } from "vitest";
import { c, mag, polar } from "../src/math/complex";
import {
  strands,
  wireResistance,
  tabulatedR,
  fieldAt,
  fieldCycle,
  outsideFlux,
  lineLX,
  twoWire,
  groupFlux,
  threeWires,
  geometricMean,
  selfGmr,
  composite,
  lookup60,
  transposed,
  layout,
  bundle,
  series,
} from "../src/simulations/seriesLine";
const near = (v: number, target: number, tol = 1e-10) =>
  expect(Math.abs(v - target)).toBeLessThanOrEqual(tol);
it("4.1 aluminum area and circular mil conversion exclude steel", () => {
  const s = strands(3, 2.54);
  near(s.area, 24 * Math.PI * 1.27 ** 2);
  near(s.kcmil, 240);
  near(strands(2, 0.1672 * 25.4).kcmil, (37 * 167.2 ** 2) / 1000);
});
it("4.2 DC geometry, lay, temperature and I²R", () => {
  const r = wireResistance(0, 200, 10, 50, 2, 300);
  near(r.r20, 0.1415 * 1.02);
  near(r.total, (1.415 * 1.02 * 278) / 248);
  near(r.loss, 90 * r.total);
  near(wireResistance(1, 100, 1, 20, 0, 0).total, 0.177);
});
it("Example 4.1 · Marigold, p.146. Match the temperature before dividing", () => {
  const dc = ((17 * 1000) / 1113000) * 1.02;
  near(dc, 0.01558, 0.000005);
  const r = tabulatedR(0.01558, 0.0956, 50, 228);
  near(r.dcMile / 5.28, 0.01746, 0.000005);
  near(r.ratio, 1.037, 0.0005);
  near(r.ac * 1.609344, 0.0956);
  console.log("4.1", dc, r);
});
it("4.4 axis limit, Ampere loop, surface continuity, partial linkages", () => {
  const e = fieldAt(10, 0, 100),
    a = fieldAt(10, 5, 100),
    b = fieldAt(10, 10, 100),
    d = fieldAt(10, 20, 100);
  near(e.H, 0);
  near(e.linked, 0);
  near(a.enclosed, 25);
  near(a.mT, 1);
  near(a.linked, 5 / 16);
  near(b.mT, 2);
  near(d.mT, 1);
  near(d.enclosed, 100);
  near(b.linked, 5);
  near(fieldAt(10, 10 + 1e-7, 100).H, b.H, 0.00002);
  near(fieldCycle(10, 5, 100, 50, 5).mT, 0);
  near(fieldCycle(10, 5, 100, 50, 10).mT, -Math.SQRT2);
});
it("4.4/5 independent midpoint quadrature converges on internal and external L", () => {
  const ref = outsideFlux(10, 0.02, 0.08, 1);
  near(ref.lambda, 0.2 * Math.log(4));
  near(ref.b1, 10);
  function errors(n: number) {
    let inner = 0,
      outer = 0;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      inner += (fieldAt(10, 10 * u, 1).mT * u * u * 10) / n;
      outer += (fieldAt(10, 20 + 60 * u, 1).mT * 60) / n;
    }
    return [Math.abs(inner - 0.05), Math.abs(outer - ref.L)];
  }
  const a = errors(100),
    b = errors(200);
  console.log("radial midpoint errors in mH/km", a, b);
  a.forEach((x, i) => {
    near(x / b[i], 4, 0.003);
    expect(b[i]).toBeLessThan(0.000002);
  });
});
it("4.5 additive external intervals and field falloff", () => {
  const f = (a: number, b: number) => outsideFlux(5, a, b, 150);
  near(f(0.02, 0.1).lambda + f(0.1, 0.5).lambda, f(0.02, 0.5).lambda);
  near(f(0.02, 0.1).L, f(0.1, 0.5).L);
});
it("4.6 internal and external terms for both sides of loop", () => {
  const a = twoWire(10, 8, 2, 50);
  near(a.a.L, 0.05 + 0.2 * Math.log(200));
  near(a.L, 0.1 + 0.4 * Math.log(2 / Math.sqrt(0.01 * 0.008)));
  near(a.X, 0.1 * Math.PI * a.L);
  near(twoWire(10, 10, 2, 50).L, 2 * a.a.L);
});
it("4.7 reference invariant linkages and complex closure", () => {
  const run = (r: number) => threeWires(10, 4, 4, 100, 100, -120, r);
  const z = run(1);
  near(mag(z.net), 0);
  near(mag(z.cc), 100);
  near(z.lambda.re, 20 * Math.log(Math.sqrt(32) / 0.01));
  near(z.lambda.im, -10 * Math.sqrt(3) * Math.log(2));
  near(run(1000).lambda.im, z.lambda.im);
  near(run(1000).lambda.re, z.lambda.re);
  near(
    mag(groupFlux([polar(1, 0), polar(1, 180)], [0.01, 1]).lambda),
    0.2 * Math.log(100),
  );
  expect(() => groupFlux([c(1), c(1)], [0.01, 1])).toThrow();
});
it("Example 4.2 · 3 × 2 unequal stacks, pp.158–159", () => {
  const z = composite(3, 2, 6, 6, 9, 0, 2.5, 5);
  expect(z.distances).toHaveLength(6);
  near(z.Dm, 10.743, 0.0005);
  near(z.sx, 0.481, 0.0005);
  near(z.sy, 0.153, 0.0005);
  near(z.Lx, 0.6212, 0.00005);
  near(z.Ly, 0.8503, 0.00025);
  near(z.L, 1.4715, 0.0003);
  near(z.Lmile, 2.37, 0.005);
  near(z.Dm, (81 * 15 * 117 ** 1.5) ** (1 / 6));
  console.log("4.2", z);
});
it("4.8 loop invariant to swapping sides. A single wire per group yields Eq. 4.27", () => {
  near(
    composite(2, 3, 0.4, 0.5, 2, 0.2, 4, 2).L,
    composite(3, 2, 0.5, 0.4, 2, -0.2, 2, 4).L,
  );
  near(composite(1, 1, 4, 4, 2, 0, 4, 5).L, twoWire(4, 5, 2, 50).L);
  near(geometricMean([1e200, 1e200, 1e-200, 1e-200]), 1);
});
it("Example 4.3 · Partridge 60 Hz p.160. Table and SI routes", () => {
  const z = lookup60(0, 20);
  near(z.direct, 0.828, 0.0005);
  near(z.total, 0.8285);
  near(2 * z.total, 1.657);
  near(lookup60(0, 26).xd, 0.3953);
  console.log("4.3", z);
});
it("4.10 balanced phase identity and scale invariance", () => {
  const z = transposed(5, 5, 5, 10, 200, 50);
  near(z.L, 0.2 * Math.log(500));
  z.sections.forEach((s) => {
    near(s.lambda.im, 0);
    near(s.lambda.re, 200 * z.L);
  });
  near(z.X, lineLX(5000, 10, 50).X);
});
it("Example 4.4 · transposition and 60 Hz Drake pp.163–164", () => {
  const z = transposed(20, 20, 38, 37.3, 100, 60);
  near(z.D, 24.8, 0.05);
  near(z.L, 1.3, 0.0005);
  near(z.Xmile, 0.7886, 0.0001);
  near(lookup60(1, 24.8).total, 0.7886);
  near(z.avg.im, 0);
  near(z.avg.re, z.L * 100);
  const metric = layout(
    38 * 0.3048,
    19 * 0.3048,
    Math.sqrt(39) * 0.3048,
    37.3 * 0.3048,
    100,
    60,
  );
  near(metric.Xmile, z.Xmile);
  console.log("4.4", metric.D, metric.L, metric.Xmile);
});
it("4.11 closed form equals three separate position calculations", () => {
  for (const [w, x, h] of [
    [16, 8, 0],
    [9, 2, 4],
    [6, 4, 10],
    [20, 1, 2],
  ]) {
    const z = layout(w, x, h, 12, 350, 50);
    near(z.avg.im, 0);
    near(z.avg.re / 350, z.L);
    near(z.D, (z.ab * z.bc * z.ca) ** (1 / 3));
  }
});
it("4.12 all self-GMR formulas including the square diagonal", () => {
  const s = 0.01,
    d = 0.4;
  const target = [
    s,
    Math.sqrt(s * d),
    Math.cbrt(s * d * d),
    (s * Math.SQRT2 * d ** 3) ** 0.25,
  ];
  target.forEach((expected, i) =>
    near(bundle(i + 1, s * 1000, d, 8, 50).sb, expected),
  );
  const z = bundle(2, 10, d, 8, 50);
  const pair = (gap: number) => (gap ** 2 * (gap - d) * (gap + d)) ** 0.25;
  near(z.actual, Math.cbrt(pair(8) ** 2 * pair(16)));
  expect(z.actual).toBeLessThan(z.D);
});
it("Example 4.5 · Pheasant twin bundle p.165 and three-phase I²Z", () => {
  const z = series(
    2,
    0.0466 * 304.8,
    0.45,
    8,
    60,
    0.0821 / 1.609344,
    160,
    600,
    345,
    100,
  );
  near(z.z.sb, 0.08, 0.0005);
  near(z.z.D, 10.08, 0.005);
  near(z.z.X, 0.365, 0.0005);
  near(z.z.Xmile, 0.587, 0.0005);
  near(z.pu.im, 0.049, 0.0005);
  near(z.ohms.re, (160 * 0.0821) / 1.609344 / 2);
  near(z.base, 1190.25);
  near(z.mw, (3 * 600 ** 2 * z.ohms.re) / 1e6);
  near(z.mvar / 100, ((600 * 345 * Math.sqrt(3)) / 100000) ** 2 * z.pu.im);
  console.log("4.5", z);
});
it("reject invalid physical and numerical domains", () => {
  for (const run of [
    () => strands(3, NaN),
    () => fieldAt(0, 1, 1),
    () => wireResistance(0, 1, 1, -228, 0, 1),
    () => outsideFlux(10, 0.001, 1, 100),
    () => outsideFlux(10, 0.04, 0.02, 100),
    () => twoWire(10, 10, 0.02, 60),
    () =>
      selfGmr(
        [
          { x: 1, y: 2 },
          { x: 1, y: 2 },
        ],
        0.01,
      ),
    () => composite(2, 1, 0.01, 1, 2, 0, 5, 4),
    () => transposed(1, 2, 4, 1, 1, 1),
    () => layout(2, 2, 0, 10, 10, 50),
    () => lookup60(0, 27),
    () => bundle(5, 10, 1, 7, 60),
    () => bundle(2, 15, 0.03, 7, 60),
    () => series(2, 20, 0.4, 8, 60, 0.03, 1, 1, 0, 100),
  ])
    expect(run).toThrow();
});
