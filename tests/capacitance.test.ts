import { it, expect } from "vitest";
import {
  air,
  electric,
  electricAt,
  potential,
  pairCap,
  charging,
  chargingAt,
  equilateral,
  capLayout,
  earthCap,
  capBundle,
  twinCircuit,
  phaseC,
  shunt,
} from "../src/simulations/capacitance";
import { mag, arg } from "../src/math/complex";
function near(actual: number, expected: number, tolerance = 1e-10) {
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
}
it("5.1 Gauss flux, surface jump, dielectric and sign", () => {
  expect(electric(10, 0, 100)).toEqual({ E: 0, D: 0 });
  near(electric(10, 9.99, 100).E, 0);
  for (const x of [10, 20, 100]) {
    const a = electric(10, x, -120, 2);
    near((a.D * 2 * Math.PI * x) / 1000, -120);
    near(a.E * air * 2, a.D);
  }
  near(electricAt(10, 50, 100, 1, 50, 5).E, 0);
  near(electricAt(10, 50, 100, 1, 50, 10).E, -Math.SQRT2 * 35.96721877782946);
});
it("5.2 integrate E in space with midpoint refinement 100 → 200", () => {
  const v = potential(10, 0.02, 0.08, 100).v;
  const error = (n: number) => {
    const dx = 0.06 / n;
    let sum = 0;
    for (let i = 0; i < n; i++)
      sum += electric(10, 20 + (i + 0.5) * dx * 1000, 100).E * dx;
    return Math.abs(sum - v);
  };
  console.info("radial kV errors", error(100), error(200));
  near(error(100) / error(200), 4, 0.003);
  expect(error(200)).toBeLessThan(0.000017);
  near(potential(10, 0.08, 0.02, 100).v, -v);
  near(potential(10, 0.02, 0.02, -100).v, 0);
  near(potential(10, 0.02, 0.04, 100).v + potential(10, 0.04, 0.08, 100).v, v);
});
it("Example 5.1 Partridge 20 ft at 60 Hz", () => {
  const p = pairCap(0.642 * 12.7, 0.642 * 12.7, 20 * 0.3048, 60);
  near(p.n!.Xmi, 196.1, 0.05);
  near(p.n!.Bmi, 5.1, 0.005);
  near(p.ab.Bmi, 2.55, 0.005);
  near(p.ab.Xmi, 2 * p.n!.Xmi);
  near(p.ab.Xmi * p.ab.Bmi, 1000);
});
it("unequal pair reciprocity, same geometric mean radius and no equal split", () => {
  const a = pairCap(5, 20, 2, 50);
  expect(a.n).toBeNull();
  near(a.ab.C, pairCap(20, 5, 2, 50).ab.C);
  near(a.ab.C, pairCap(10, 10, 2, 50).ab.C);
});
it("5.4 equilateral charge relation and line voltage phasors", () => {
  const z = equilateral(12, 6, 50, 115, 80);
  near(z.ab.re + z.ac.re, 3 * z.V);
  near(z.ab.im + z.ac.im, 0);
  near(mag(z.ab), 115);
  near(arg(z.ab)!, 30);
  near(z.C, 8.947658337885702);
  near(z.I, 14.93091644427);
  const t = capLayout(12, 6, 3, 3 * Math.sqrt(3), 50, 115, 80);
  for (const u of t.sections) {
    near(u.re, z.ab.re);
    near(u.im, z.ab.im);
  }
});
it("Example 5.2 Drake full precision and independent Q from line current", () => {
  const z = capLayout(
    1.108 * 12.7,
    38 * 0.3048,
    19 * 0.3048,
    Math.sqrt(39) * 0.3048,
    60,
    220,
    175 * 1.609344,
  );
  near(z.C, 8.8466, 0.001);
  near(z.Xmi, 186.4, 0.11);
  near(z.ohm, 1066, 1.5);
  near(z.IperMile, 0.681, 0.001);
  near(z.I, 119, 0.5);
  near(z.Q, (Math.sqrt(3) * 220 * z.I) / 1000);
  near(z.Q, 45.46411875291);
  expect(Math.abs(z.Q - 43.5)).toBeGreaterThan(1);
  near(z.Qabs, -z.Q);
  near(mag(z.avg), 220);
  near(arg(z.avg)!, 30);
});
it("5.5 unequal sections average as phasors, translation of middle point changes section but preserves balanced mean", () => {
  for (const x of [1, 5, 7, 10]) {
    const t = capLayout(10, 16, x, 3, 50, 230, 100);
    near(mag(t.avg), 230);
    near(arg(t.avg)!, 30);
    expect(Math.abs(mag(t.sections[0]) - mag(t.sections[2]))).toBeGreaterThan(
      0.01,
    );
  }
});
it("5.6 horizontal line checks image factor against closed form and high tower limit", () => {
  const z = earthCap(10, 8, 12, 12, 12, 50);
  near(z.correction, (2 * Math.log1p(1 / 9) + Math.log1p(4 / 9)) / 6);
  near(z.ground.C, 8.154293252366);
  near(earthCap(10, 8, 1e7, 1e7, 1e7, 50).increase, 0);
});
it("image distances for asymmetric line agree with averaged potential coefficients", () => {
  const z = earthCap(12, 7, 10, 13, 15, 60);
  const self = [20, 26, 30],
    mutual = [Math.hypot(7, 23), Math.hypot(7, 28), Math.hypot(14, 25)];
  const factor =
    self.reduce(
      (s, x, i) => s + Math.log(x / 0.012) - Math.log(mutual[i] / z.ds[i]),
      0,
    ) / 3;
  near(z.ground.C, (2 * Math.PI * 8.85) / factor);
  near(earthCap(12, 7, 15, 13, 10, 60).ground.C, z.ground.C);
  expect(z.ground.C).toBeGreaterThan(z.bare.C);
});
it("Example 5.3 Pheasant twin bundle and reciprocal mile conversion", () => {
  const z = capBundle(2, 1.382 * 12.7, 0.45, 8, 60);
  near(z.rc, 0.0889, 0.00005);
  near(z.D, 10.08, 0.005);
  near(z.C, 11.754, 0.001);
  near(z.X, 225.7, 0.05);
  near(z.Xmi, 140.3, 0.07);
  near(z.Bmi, z.B * 1.609344);
  near(z.Xmi, z.X / 1.609344);
});
it("5.7 self radius products include both square diagonals, C rises with count", () => {
  const vals = [1, 2, 3, 4].map((n) => capBundle(n, 10, 0.4, 8, 50));
  const radii = [
    0.01,
    Math.sqrt(0.004),
    Math.cbrt(0.0016),
    (0.01 * 0.4 ** 3 * Math.SQRT2) ** 0.25,
  ];
  vals.forEach((v, i) => {
    near(v.rc, radii[i]);
    if (i) expect(v.C).toBeGreaterThan(vals[i - 1].C);
  });
  near(vals[0].C, capLayout(10, 16, 8, 0, 50, 230, 100).C);
});
it("Example 5.4 Ostrich equivalent of two parallel circuits", () => {
  const z = twinCircuit(18, 21, 10, 0.68, 0.0229, 60);
  near(z.D, 16.1, 0.05);
  near(z.ds, 0.753, 0.0005);
  near(z.rc, 0.837, 0.001);
  near(z.inductive.Xmile, 0.372, 0.0005);
  near(z.C, 18.807, 0.011);
  near(z.Bmi, 11.41, 0.006);
});
it("5.8 phase arrangement and physical radius differ from GMR", () => {
  const a = twinCircuit(20, 20, 10, 0.72, 0.024, 50, false),
    b = twinCircuit(20, 20, 10, 0.72, 0.02, 50, false);
  near(a.C, b.C);
  near(a.rc, Math.sqrt(0.03 * 20));
  expect(b.inductive.X).toBeGreaterThan(a.inductive.X);
  expect(twinCircuit(20, 20, 10, 0.72, 0.024, 50, true).C).not.toBeCloseTo(a.C);
});
it("5.9 charging leads by one quarter cycle and time grid refinement converges to derivative", () => {
  const z = charging(10, 100, 230, 50);
  near(chargingAt(z, 0).i, 0);
  near(chargingAt(z, 5).i, -Math.SQRT2 * z.I);
  const error = (dt: number) =>
    Math.abs(
      ((chargingAt(z, 5 + dt).v - chargingAt(z, 5 - dt).v) / (2 * dt)) *
        z.microF -
        chargingAt(z, 5).i,
    );
  console.info("current errors A", error(0.1), error(0.05));
  near(error(0.1) / error(0.05), 4, 0.001);
  expect(error(0.05)).toBeLessThan(0.0025);
  let sum = 0;
  for (let i = 0; i < 240; i++) sum += chargingAt(z, i / 12).p;
  near(sum / 240, 0);
});
it("B to pu and scaling rules, Q is proportional to squared voltage", () => {
  const a = charging(10, 100, 230, 50, 115, 100);
  near(a.microF, 1);
  near(a.Q / 100, 4 * a.Bpu);
  near(charging(10, 100, 115, 50).Q, a.Q / 4);
  near(charging(10, 200, 230, 50).ohm, a.ohm / 2);
  near(charging(10, 100, 230, 60).I, 1.2 * a.I);
});
it("guard input domains, overlapping wire pairs, below-ground and nonfinite cases", () => {
  for (const bad of [
    () => electric(10, -1, 0),
    () => electric(10, 1, NaN),
    () => electricAt(2, 5, -5, 1, 60, 0),
    () => potential(20, 0.01, 0.1, 1),
    () => pairCap(10, 20, 0.03, 60),
    () => capLayout(5, 10, 0, 0, 50, 110, 50),
    () => earthCap(10, 4, 10, 0.01, 10, 50),
    () => capBundle(2.5, 10, 0.4, 8, 50),
    () => capBundle(2, 10, 0.02, 8, 50),
    () => twinCircuit(1, 2, 5, 0.5, 1, 50),
    () => charging(1, 1, 1, 1, 1, 0),
    () => shunt(5, Infinity),
    () => phaseC(1, 1),
  ])
    expect(bad).toThrow();
});
