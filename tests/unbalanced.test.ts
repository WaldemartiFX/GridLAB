import { it, expect } from "vitest";
import * as U from "../src/simulations/unbalanced";
import {
  type Complex as C,
  c,
  mag,
  add,
  sub,
  div,
  mul,
  polar,
} from "../src/math/complex";
import {
  apply,
  distance,
  conditioned,
  eye,
  matrix,
  seq,
} from "../src/math/matrix";
import {
  scale,
  sum,
  synth,
  split,
  lineCurrent,
} from "../src/simulations/sequences";

const j = (x: number) => c(0, x),
  z = c(0),
  eq = (a: C[], b: C[], t = 1e-10) => expect(distance(a, b)).toBeLessThan(t);
// Independent abc solve. A branch current from b to c stamps +Ib at b and -Ib at c.
// The LLG earth contact carries Ib + Ic, so its Zf appears in all four entries.
function direct(kind: U.FaultKind, e: C, Z: C[], zf: C) {
  const phases = [e, mul(e, polar(1, -120)), mul(e, polar(1, 120))];
  const M = matrix(3, 3, (a, b) =>
    scale(sum(Z.map((v, k) => mul(v, polar(1, 120 * (b - a) * k)))), 1 / 3),
  );
  if (kind === "SLG") return [div(e, add(M[0][0], zf)), z, z];
  if (kind === "LL") {
    const loop = add(sub(M[1][1], M[1][2]), sub(M[2][2], M[2][1]));
    const i = div(sub(phases[1], phases[2]), add(loop, zf));
    return [z, i, scale(i, -1)];
  }
  if (kind === "LLG") {
    const m = matrix(2, 2, (a, b) => add(M[a + 1][b + 1], zf));
    return [z, ...conditioned(m).solve(phases.slice(1)).v];
  }
  return conditioned(
    matrix(3, 3, (a, b) => (a === b ? add(M[a][b], zf) : M[a][b])),
  ).solve(phases).v;
}
it("independent phase-domain fault solutions agree across unequal complex sequence impedances", () => {
  for (let i = 0; i < 48; i++) {
    const E = polar(0.75 + i / 100, 7 * i - 90);
    const Z = [
      c(0.01 * i, 0.02 + i / 100),
      c(0.003, 0.21),
      c(0.033, 0.09 + i / 200),
    ];
    const fz = c((i % 3) * 0.1, (i % 4) * 0.02);
    for (const k of U.kinds) {
      const f = U.shunt(k, E, Z, fz);
      eq(f.currents, direct(k, E, Z, fz));
      expect(f.error).toBeLessThan(1e-11);
    }
  }
});
it("12.1 physical Z matrices and paths reproduce the printed four-bus network", () => {
  const { Z } = U.fourBuses(false);
  eq(
    Z[0].flat(),
    [0.19, 0, 0, 0, 0, 0.08, 0.08, 0, 0, 0.08, 0.58, 0, 0, 0, 0, 0.19].map(j),
  );
  eq(Z[1].flat(), Z[2].flat());
  eq(
    Z[1].flat(),
    [
      0.1437, 0.1211, 0.0789, 0.0563, 0.1211, 0.1696, 0.1104, 0.0789, 0.0789,
      0.1104, 0.1696, 0.1211, 0.0563, 0.0789, 0.1211, 0.1437,
    ].map(j),
    5e-5,
  );
  const y = U.fourBuses(true);
  eq(y.Z[0][2], [0.0493, 0.0701, 0.1999, 0.1407].map(j), 5e-5);
  eq(y.Z[1].flat(), Z[1].flat());
});
it("12.2 SLG high-side amps, phase voltage and machine current including neutral path", () => {
  const { f, base, buses } = U.study("SLG", 2, true, 1, z);
  eq(f.I, Array(3).fill(j(-1.855085)), 1e-6);
  expect(f.peak * base.amp).toBeCloseTo(0.9313339, 7);
  eq(f.currents, [scale(f.I[0], 3), z, z]);
  expect(mag(f.volts[0])).toBeLessThan(1e-10);
  const t = buses[3];
  eq(t.local, [c(-0.260961), c(0.7753), c(-0.2247)], 1e-6);
  // Independent path division, retaining both machine neutral impedances.
  const q = 1 / ((2 * 0.28 * 0.43) / 0.71 + (0.27 * 0.77) / 1.04);
  const va4 = 1 - q * ((2 * 0.2 * 0.43) / 0.71 + (0.19 * 0.77) / 1.04);
  expect(t.phase[0].re * t.base.phase).toBeCloseTo(
    (va4 * 20) / Math.sqrt(3),
    10,
  );
  const source = split(t.source!);
  eq(
    source,
    [0, 1, 2].map((i) => div(sub(t.V[i], buses[2].V[i]), j(0.08))),
  );
  eq([source[0]], [div(scale(t.V[0], -1), j(0.19))]);
  expect(t.source![2].im).toBeCloseTo(-0.249974, 6);
});
it("12.3 LL currents, line base conversion and −30/+30 degree shift", () => {
  const { f, buses, base } = U.study("LL", 2, false, 1, z);
  eq(f.currents, [z, c(-5.10696), c(5.10696)], 1e-6);
  eq(f.volts, [c(1), c(-0.5), c(-0.5)]);
  expect(f.peak * base.amp).toBeCloseTo(0.854639, 6);
  expect(mag(f.lines[0]) * base.phase).toBeCloseTo(298.77876, 4);
  eq(buses[3].local, [z, polar(9 / 14, -30), polar(5 / 14, 30)]);
  expect(mag(buses[3].lines[0]) * buses[3].base.phase).toBeCloseTo(20, 10);
  const other = U.study("LL", 2, true, 1, z, 0.25, 0.15, 1.7);
  eq(other.f.currents, f.currents);
  expect(other.buses[3].angle).toBe(0);
});
it("12.4 LLG separates earth and faulted phase currents", () => {
  const { f, base } = U.study("LLG", 3, false, 1, z);
  eq(f.I, [j(1.909629), j(-4.435207), j(2.525578)], 1e-6);
  expect(mag(f.earth) * base.amp).toBeCloseTo(16.53787, 5);
  expect(f.peak * base.amp).toBeCloseTo(19.266643, 6);
  eq(f.volts, [c(1.08848843), z, z], 1e-8);
});
it("12.5 remote bus uses one consistent sequence rotation and no zero current transfer", () => {
  const bus = U.study("LLG", 3, false, 1, z).buses[1];
  expect(bus.angle).toBe(30);
  eq(bus.local, [z, polar(0.65018, 30), polar(0.1992, -30)], 1e-5);
  eq(
    bus.phase,
    [c(0.735586, 0.22549), j(-0.45098), c(-0.735586, 0.22549)],
    1e-6,
  );
  eq([sum(bus.phase)], [z]);
  eq(split(bus.phase), bus.local);
});
it("nodal KCL for both topologies, four fault locations and four shunt types", () => {
  for (const yy of [false, true])
    for (const k of seq(4))
      for (const kind of U.kinds) {
        const t = U.study(kind, k, yy, 1.07, c(0.033, 0.021), 0.07, 0.21, 0.78);
        for (const q of seq(3)) {
          const delta = t.buses.map((b) => sub(b.V[q], q === 1 ? c(1.07) : z));
          eq(
            apply(t.net.Y[q], delta),
            eye(4)[k].map((v) => mul(scale(t.f.I[q], -1), v)),
          );
        }
        eq(t.buses[k].phase, t.f.volts);
        expect(t.f.error).toBeLessThan(1e-10);
      }
});
it("12.6 no-load motor and transformer contributions and high-side delta isolation", () => {
  const t = U.motors(false, 3.73, 0.85, 0.88, 0.03, 0);
  expect(t.f.peak * t.base.amp).toBeCloseTo(55.514449, 6);
  eq(t.low, [j(-40 / 13), j(20 / 13), j(20 / 13)]);
  eq(t.local, [j(-60 / 13), j(-20 / 13), j(-20 / 13)]);
  eq(t.high, [j((-20 * Math.sqrt(3)) / 13), z, j((20 * Math.sqrt(3)) / 13)]);
  expect(t.error).toBeLessThan(1e-11);
});
it("12.6 prefault superposition changes the two branch readings in opposite directions", () => {
  const a = U.motors(false, 3.73, 0.85, 0.88, 0.03, 0),
    b = U.motors(true, 3.73, 0.85, 0.88, 0.03, 0);
  eq([b.load], [c(0.56515, -0.35025)], 2e-6);
  eq(b.f.currents, a.f.currents);
  eq(
    b.low.map((x, i) => sub(x, a.low[i])),
    synth([z, b.load, z]),
  );
  eq(
    b.low.map((x, i) => add(x, b.local[i])),
    a.f.currents,
  );
  expect(b.error).toBeLessThan(1e-11);
});
it("12.7 different line fractions and delta winding currents", () => {
  const t = U.tapFault(2 / 3, 0.3, 0.8, 0, true, 5 / 8);
  eq(t.f.Z, [j(0.24), j(0.5), j(0.5)]);
  eq(t.f.I, Array(3).fill(j(-25 / 31)));
  eq([t.left0, t.right0], [j(-10 / 31), j(-15 / 31)]);
  eq(t.fromLeft, [j(-60 / 31), j(15 / 31), j(15 / 31)]);
  eq(t.fromRight, Array(3).fill(j(-15 / 31)));
  eq(lineCurrent(t.delta), t.generator);
  expect(t.error).toBeLessThan(1e-11);
});
it("opening remote neutral removes only the return contribution, also at line endpoints", () => {
  for (const d of [0, 0.2, 0.9, 1]) {
    const t = U.tapFault(d, 0.3, 0.8, 0.12, false);
    expect(t.right).toBeNull();
    eq(t.fromRight, [z, z, z]);
    eq(t.fromLeft, t.f.currents);
    expect(t.f.Z[0].im).toBeCloseTo(0.1 + d * 0.8, 12);
  }
});
it("12.8 one break and infinite zero-sequence gap impedance", () => {
  const a = U.broken(false, false, 50, 0.8);
  expect(a.zp[0]).toBeNull();
  eq(a.zp.slice(1) as C[], [j(0.71), j(0.71)]);
  eq(a.drop, Array(3).fill(c(0.1065, 0.142)));
  eq([a.gaps[1], a.gaps[2], a.currents[0]], [z, z, z]);
  eq([a.phase[0]], [c(0.8095, -0.254)]);
  expect(mag(a.phase[0])).toBeCloseTo(0.848414, 6);
  expect(a.error).toBeLessThan(1e-10);
});
it("12.8 two breaks with a floating return and the finite Yg/Yg extension", () => {
  const b = U.broken(true, false, 50, 0.8);
  eq(b.currents, [z, z, z]);
  eq(b.drop, [scale(b.E, -1), b.E, z]);
  const g = U.broken(true, true, 50, 0.8);
  expect(g.zp[0]?.im).toBeCloseTo(1.04, 10);
  eq(g.currents, [scale(c(0.4, -0.3), (3 * 0.71) / 2.46), z, z]);
  eq([g.gaps[0]], [z]);
});
it("gap voltages and currents obey line KVL and boundary constraints under varying load and reactance", () => {
  for (const two of [false, true])
    for (const yy of [false, true])
      for (const s of [0, 40, 100])
        for (const x of [0.01, 0.15, 1]) {
          const t = U.broken(two, yy, s, 0.75, x, 2 * x);
          expect(t.error).toBeLessThan(1e-10);
          if (!s) {
            eq(t.gaps, [z, z, z]);
            eq(t.currents, [z, z, z]);
          }
          if (two) eq([t.gaps[0], t.currents[1], t.currents[2]], [z, z, z]);
          else eq([t.currents[0], t.gaps[1], t.gaps[2]], [z, z, z]);
        }
});
it("LLG tends to bolted LL as the shared ground impedance increases", () => {
  const Z = [j(0.2), j(0.15), j(0.12)];
  const ll = U.shunt("LL", c(1), Z, z);
  const open = U.shunt("LLG", c(1), Z, c(1e8));
  eq(open.currents, ll.currents, 1e-8);
  expect(mag(open.earth)).toBeLessThan(1e-8);
});
it("comparison graph uses phase maxima, consistent sweep and bolted limiting values", () => {
  const t = U.compare(1, 0.2, 0.2, 0.1, 0, 0);
  expect(t.rows.length).toBe(101);
  expect(t.cases[2].peak).toBeCloseTo(5.72821962, 7);
  expect(mag(t.cases[2].earth)).toBeCloseTo(7.5, 10);
  for (const [r, slg, ll, llg, three] of t.rows) {
    expect(slg).toBeCloseTo(3 / Math.hypot(0.5, 3 * r), 10);
    expect(ll).toBeCloseTo(Math.sqrt(3) / Math.hypot(0.4, r), 10);
    const directLLG = direct("LLG", c(1), [j(0.1), j(0.2), j(0.2)], c(r));
    expect(llg).toBeCloseTo(Math.max(...directLLG.map(mag)), 10);
    expect(three).toBeCloseTo(1 / Math.hypot(0.2, r), 10);
  }
});
it("rejects invalid topologies, parameters or phase data explicitly", () => {
  for (const fn of [
    () => U.bases(100, 0),
    () => U.study("LL", -1, true, 1, z),
    () => U.shunt("SLG", c(1), [z, j(0.1), j(0.3)], z),
    () => U.shunt("LL", c(1), [j(0.1)], z),
    () => U.fourBuses(true, -0.1),
    () => U.broken(false, true, 50, 0),
    () => U.tapFault(1.01, 0.2, 0.3, 0, true),
    () => U.motors(true, 3, 1.2, 0.9, 0.1, 0),
    () => U.compare(1, 0.2, 0.1, NaN, 0, 0),
    () => U.study("LLG", 0, true, 1, c(-1)),
  ])
    expect(fn).toThrow();
});
