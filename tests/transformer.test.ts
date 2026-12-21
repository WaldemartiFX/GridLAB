import { it, expect } from "vitest";
import {
  flux,
  coupled,
  equivalent,
  ocsc,
  txBases,
  bank,
  connections,
  autoRating,
  windings,
  tap,
} from "../src/simulations/transformer";
import { arg, c, mag, add, sub, mul, polar } from "../src/math/complex";
const close = (a: number, b: number, eps = 1e-10) =>
  expect(Math.abs(a - b)).toBeLessThanOrEqual(eps);
import { transformer } from "../src/simulations/circuits";
it("Ex 2.1 reflected load, complex power and open-circuit current", () => {
  const z = transformer(2000, 500, 1200, 5, 30);
  close(z.zin!, 240);
  close(z.z2!, 15);
  close(z.p, 3000 * Math.sqrt(3));
  close(z.q, 3000);
  expect(transformer(1, 1, 230, 0).z2).toBeNull();
});
const circuit = {
  a: 4,
  v: 1200,
  r1: 2,
  x1: 8,
  r2: 0.125,
  x2: 0.5,
  r: 12,
  x: 0,
  g: 0,
  b: 0,
};
it("Faraday, SI area, RMS and quarter cycle, Problem 2.3 d", () => {
  const m = flux(Math.SQRT2 * Math.PI * 60 * 1000 * 1.5 * 0.01, 60, 1000, 100);
  close(m.peakT, 1.5);
  close(m.at(m.period / 4).wb, 0.015);
  close(m.at(0).volts, 1000 * 0.015 * 120 * Math.PI);
  const rms = Math.sqrt(
    Array.from(
      { length: 64 },
      (_, i) => m.at((i * m.period) / 64).volts ** 2 / 64,
    ).reduce((a, b) => a + b),
  );
  close(rms, m.peakV / Math.SQRT2);
});
it("coupling OC/SC, polarity, perfect coupling and uncoupled limits", () => {
  const f = coupled(2, 0.5, 0.5, 50, 2);
  close(f.m, 0.5);
  close(f.openV2.im, 100 * Math.PI);
  close(f.shortI2, -2);
  close(f.shortX, 150 * Math.PI);
  close(coupled(2, 0.5, 0.5, 50, 2, true).shortI2, 2);
  close(coupled(1, 1, 1, 60, 1).shortX, 0);
  close(coupled(1, 1, 0, 60, 1).shortX, 120 * Math.PI);
});
it("Ex 2.2 series model, pp. 53–54", () => {
  const q = equivalent(circuit);
  console.log("Ex2.2 V,angle,VR", mag(q.v2), arg(q.v2), q.regulation);
  close(mag(q.v2), 292.9, 0.05);
  close(arg(q.v2)!, -4.67, 0.005);
  close(q.regulation, 2.42, 0.01);
  close(q.noLoad, 300);
});
it("linear T checks source and load KVL, real/reactive balance across loads", () => {
  for (const x of [-10, 0, 10]) {
    const p = { ...circuit, x, g: 60, b: 450 };
    const q = equivalent(p);
    close(mag(sub(add(q.e, mul(q.i1, c(p.r1, p.x1))), c(p.v))), 0);
    close(mag(sub(add(q.v2, mul(q.i2, c(p.r2, p.x2))), mul(q.e, c(0.25)))), 0);
    close(q.input.re - q.output.re, q.copper + q.core);
    close(q.input.im - q.output.im, q.reactive);
    if (x < 0) expect(q.regulation).toBeLessThan(0);
  }
  const ideal = equivalent({ ...circuit, r1: 0, x1: 0, r2: 0, x2: 0 });
  close(ideal.efficiency, 100);
  close(ideal.regulation, 0);
});
it("Ex 2.3 and 2.4 HV parameters pp. 55–56", () => {
  const q = ocsc(6, 11500, 30.4, 66700, 5500, 15000 / 69, 105800);
  console.log("Ex2.3–4", q);
  close(q.r, 2.24, 0.005);
  close(q.x, 25.2, 0.005);
  close(q.g * 1e6, 14, 0.05);
  close(q.b * 1e6, 72.05, 0.05);
  close(ocsc(1, 10, 2, 20, 10, 2, 0).b, 0);
});
it("Ex 2.5 and 2.8 own base and voltage change", () => {
  const f = txBases(0.44, 0.11, 0.0025, (100 * 0.06) / 4.84, 0.44, 0.0025);
  close(f.ohmHV, 0.96);
  close(f.ohmLV, 0.06);
  close(f.puLV, 0.0124, 0.00005);
  const s = txBases(220, 22, 400, 10, 230, 100);
  close(s.ohmLV, 0.121);
  close(s.newPuHV, 0.121 / (23 ** 2 / 100));
  close(s.newPuHV, 0.0228, 0.0001);
  close(s.newPuLV, s.newPuHV);
  console.log("Ex2.5/8", f.puLV, s.newPuHV);
});
it("Table 2.1 and Ex 2.7 connection scaling, sequence and complex power", () => {
  for (const [i, type] of connections.entries())
    for (const negative of [true, false]) {
      const b = bank(type, negative, 66, 10, 75, 27);
      close(b.ratio, [10, 10 * Math.sqrt(3), 10 / Math.sqrt(3), 10][i]);
      close(b.highCoil / b.lowCoil, 10);
      close(b.lowWindingA / b.highWindingA, 10);
      close(arg(b.lv[0])!, i === 1 || i === 2 ? (negative ? 30 : -30) : 0);
      close(arg(b.hv[1])!, negative ? 120 : -120);
      close(mag(sub(b.input, b.output)), 0);
      if (i === 1) {
        close(0.6 * b.ratio ** 2, 180);
        close((0.6 * 75) / b.lowKV ** 2, 3.1, 0.005);
      }
    }
});
it("Ex 2.9 ideal shift stage, p. 70", () => {
  const b = bank(
    "Y–Δ",
    false,
    230,
    10 / Math.sqrt(3),
    240,
    (Math.acos(0.9) * 180) / Math.PI,
  );
  close(mag(b.highI), 602.45, 0.01);
  close(arg(b.lowI)!, -55.84, 0.005);
  close(b.input.re, 216);
});
it("Ex 2.10 auto currents and MVA p. 72", () => {
  const b = autoRating(80, 120, 90);
  close(b.capacity, 150);
  close(b.outputKV, 200);
  close(b.inputA, 1875);
  close(b.outputA, 750);
  close(b.capacity, (80 * b.inputA) / 1000);
  close(b.conducted, 60);
});
it("Ex 2.11 three-winding star p. 75 and negative branch roundtrip", () => {
  const q = windings(7, 9, 8, 15, 15, 10, 15);
  close(q.p, 0.02);
  close(q.s, 0.05);
  close(q.t, 0.07);
  const f = windings(3, 4, 8, 10, 10, 10, 10);
  close(f.p, -0.005);
  close(f.p + f.s, 0.03);
  close(f.p + f.t, 0.04);
  close(f.s + f.t, 0.08);
});
it("Ex 2.13 and 2.14 approximate, pp. 79–80", () => {
  const a = tap(1.05, 0, 0.1, 0.1, 0.8, 0.6),
    b = tap(1, 3, 0.1, 0.1, 0.8, 0.6);
  close(a.sa.re, 0.4);
  close(a.sa.im, 0.05);
  close(a.sb.im, 0.55);
  close(b.sa.re, 0.138, 0.0005);
  close(b.sa.im, 0.307, 0.0005);
  close(b.sb.re, 0.662, 0.0005);
  close(b.sb.im, 0.293, 0.0005);
  console.log("Ex2.13/14", a.sa, a.sb, b.sa, b.sb);
});
it("exact complex tap: both voltage drops, power, equal taps and unequal impedance", () => {
  for (const [ratio, angle] of [
    [1.05, 0],
    [1, 3],
    [1, 0],
    [0.93, -5],
  ]) {
    const f = tap(ratio, angle, 0.08, 0.11, 0.8, 0.6, true);
    close(
      mag(
        sub(mul(polar(ratio, angle), f.v1), add(c(1), mul(c(0, 0.11), f.ib))),
      ),
      0,
    );
    close(mag(sub(add(f.sa, f.sb), c(0.8, 0.6))), 0);
    if (ratio === 1 && angle === 0) close(mag(f.circulating), 0);
  }
});
it("invalid domains, non-finite, zero divisor and impossible wattmeter", () => {
  for (const fn of [
    () => flux(0, 50, 20, 1),
    () => flux(220, 50, 3.1, 1),
    () => coupled(1, 2, 1.2, 1, 1),
    () => equivalent({ ...circuit, g: -1 }),
    () => ocsc(2, 2, 1, 3, 4, 5, 0),
    () => txBases(1, 0, 1, 1, 1, 1),
    () => autoRating(10, Infinity, 80),
    () => windings(1, 1, 1, 1, 1, 0, 1),
    () => bank("Δ–Y", false, 1, 1, 1, 0),
    () => tap(1, 0, 0, 0.1, 1, 0),
  ])
    expect(fn).toThrow();
});
