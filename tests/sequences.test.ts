import { it, expect } from "vitest";
import * as S from "../src/simulations/sequences";
import {
  c,
  polar,
  mag,
  arg,
  mul,
  sub,
  add,
  type Complex as C,
} from "../src/math/complex";
import { distance, times, eye, conditioned, matrix } from "../src/math/matrix";

const zero = c(0);
it("RMS phasors generate the right instantaneous peaks, period and sampled RMS", () => {
  const q = [c(230), c(0, 30), c(-2)];
  for (const f of [40, 50, 60, 70]) {
    const period = 1000 / f;
    const at = (t: number) => S.waveAt(q, t, period);
    expect(at(0)[0]).toBeCloseTo(230 * Math.SQRT2, 10);
    expect(at(period / 4)[1]).toBeCloseTo(-30 * Math.SQRT2, 10);
    expect(at(period)[2]).toBeCloseTo(-2 * Math.SQRT2, 10);
    for (const n of [36, 180, 360]) {
      const squares = Array.from(
        { length: n },
        (_, i) => at((i * period) / n)[0] ** 2,
      );
      expect(Math.sqrt(squares.reduce((a, b) => a + b, 0) / n)).toBeCloseTo(
        230,
        10,
      );
    }
  }
  expect(() => S.waveAt(q, 0, 0)).toThrow();
});
const eq = (v: C[], w: C[], tol = 1e-10) =>
  expect(distance(v, w)).toBeLessThan(tol);
it("abc and 012 transformations are two-sided inverses, using abc as positive", () => {
  for (const m of [times(S.A, S.inverseA), times(S.inverseA, S.A)])
    eq(m.flat(), eye(3).flat());
  const forward = [c(1), polar(1, -120), polar(1, 120)];
  eq(S.split(forward), [zero, c(1), zero]);
  eq(S.split([forward[0], forward[2], forward[1]]), [zero, zero, c(1)]);
  eq(S.synth([c(10), c(100), c(20)]), [
    c(130),
    c(-50, -40 * Math.sqrt(3)),
    c(-50, 40 * Math.sqrt(3)),
  ]);
});
it("round trip and power invariance across 120 reproducible complex systems", () => {
  const phases = (k: number) =>
    [0, 1, 2].map((i) =>
      c(300 * Math.sin(k + 3 * i), 100 * Math.cos(2 * k + i)),
    );
  for (let k = 0; k < 120; k++) {
    const v = phases(k),
      i = phases(2 * k + 1),
      q = S.split(v);
    eq(S.synth(q), v);
    const sets = S.componentSets(q);
    eq(
      [0, 1, 2].map((n) => S.sum(sets.map((s) => s[n]))),
      v,
    );
    eq([S.sum(v)], [S.scale(q[0], 3)]);
    expect(S.complexPower(v, i).error).toBeLessThan(2e-9);
  }
});
it("11.1 open phase c, equal opposite phase currents", () => {
  const q = S.split([c(10), c(-10), zero]);
  eq(q, [zero, polar(10 / Math.sqrt(3), -30), polar(10 / Math.sqrt(3), 30)]);
  expect(S.ratio(q)).toBeCloseTo(100, 10);
  expect(S.ratio([zero, zero, c(10)])).toBeNull();
});
it("line voltage and delta current reject common mode and rotate in opposite directions", () => {
  const z = [polar(99, 80), c(10), polar(2, 30)],
    v = S.synth(z),
    r = Math.sqrt(3);
  eq(S.split(S.lineVoltage(v)), [zero, polar(10 * r, 30), polar(2 * r, 0)]);
  eq(S.split(S.lineCurrent(v)), [zero, polar(10 * r, -30), polar(2 * r, 60)]);
  eq(S.lineCurrent([c(3), c(3), c(3)]), [zero, zero, zero]);
});
it("11.2–3 unbalanced floating Y, independently equivalent delta power", () => {
  const t = S.floatingY(1840, 2760, 2300, 10.58, 0);
  expect(t.ll[0].re).toBeCloseTo(230, 10);
  expect(arg(t.ll[0])).toBeCloseTo(82.8192, 4);
  eq([S.sum(t.ll), S.sum(t.current), t.V[0]], [zero, zero, zero]);
  expect((mag(t.V[1]) * Math.sqrt(3)) / 2300).toBeCloseTo(0.9856931, 7);
  expect((mag(t.V[2]) * Math.sqrt(3)) / 2300).toBeCloseTo(0.2346823, 7);
  expect(t.s.bySeq[1].re / 1000).toBeCloseTo(485.79545, 5);
  expect(t.s.bySeq[2].re / 1000).toBeCloseTo(27.53788, 5);
  eq([t.s.total, t.delta], [c(1540000 / 3), c(1540000 / 3)], 1e-8);
});
it("three-phase complex power includes zero sequence, conjugates current and accounts for X sign", () => {
  const mixed = S.complexPower(
    [c(100), c(100), c(100)],
    [c(1, -2), c(1, -2), c(1, -2)],
  );
  eq(mixed.bySeq, [c(300, 600), zero, zero]);
  for (const x of [-5, 5]) {
    const t = S.floatingY(2300, 2300, 2300, 10, x);
    eq([t.V[2]], [zero]);
    eq(
      [t.s.total, t.delta],
      [c(423200, 42320 * x), c(423200, 42320 * x)],
      1e-8,
    );
  }
});
it("11.4 delta internal versus terminal path, grounded and floating neutrals", () => {
  const v = [c(30), c(230), c(20)];
  const y = S.loadPaths(0, 21, 2, 0, v),
    f = S.loadPaths(1, 21, 2, 0, v);
  expect(y.x0).toBe(27);
  eq([y.neutral, S.sum(y.phase)], [c(0, -10 / 3), c(0, -10 / 3)]);
  expect(f.x0).toBeNull();
  eq(f.currents, [zero, ...y.currents.slice(1)]);
  for (const m of [0, 6]) {
    const t = S.loadPaths(2, 21, 0, m, v);
    expect(t.x1).toBe(m ? 5 : 7);
    expect(t.loop).toBe(m ? 33 : 21);
    expect(t.x0).toBeNull();
    eq([S.sum(t.phase)], [zero]);
  }
});
it("11.5 four conductors with a positive reference direction shared by all currents", () => {
  const t = S.fourWire(60, 20, 80, 30, Array(3).fill(c(28000, 42000)));
  expect([t.self, t.mutual, t.x0, t.x1]).toEqual([80, 40, 160, 40]);
  eq(t.phase, Array(3).fill(c(262.5, -175)));
  eq([t.neutral], [c(-787.5, 525)]);
  expect(t.error).toBeLessThan(1e-10);
});
it("four-wire response agrees with unreduced primitive voltage equations including neutral", () => {
  const v = [c(28e3, 42e3), c(-8900, 1000), c(0, 1e4)];
  for (const nn of [60, 80, 100]) {
    const t = S.fourWire(60, 20, nn, 30, v);
    const currents = [...t.phase, t.neutral];
    const drops = [0, 1, 2, 3].map((i) =>
      S.sum(
        currents.map((z, j) =>
          mul(
            z,
            c(0, i === j ? (i === 3 ? nn : 60) : i === 3 || j === 3 ? 30 : 20),
          ),
        ),
      ),
    );
    eq(
      drops.slice(0, 3).map((z) => sub(z, drops[3])),
      v,
      1e-8,
    );
    eq([S.sum(currents)], [zero]);
    expect(t.error).toBeLessThan(1e-9);
  }
});
it("11.6 unloaded machine boundary conditions, kV conversion, changed neutral", () => {
  const t = S.groundedMachine(1, 0.25, 0.35, 0.1, 0);
  eq(t.amps, [c(0, -30 / 7), zero, zero]);
  eq(t.V, [c(-1 / 7), c(9 / 14), c(-0.5)]);
  eq([t.phase[0], S.sum(t.line)], [zero, zero]);
  const kv = t.line.map((z) => (mag(z) * 13.8) / Math.sqrt(3));
  [8.06841916, 15.77142857, 8.06841916].forEach((x, j) =>
    expect(kv[j]).toBeCloseTo(x, 7),
  );
  expect(arg(t.line[2])).toBeCloseTo(102.216, 3);
  eq(S.groundedMachine(1, 0.25, 0.35, 0.1, 0.1).amps, [c(0, -3), zero, zero]);
});
it("Fig 11.17 all five zero sequence transformer paths", () => {
  for (const [m, x] of [0.19, null, null, 0.16, null].entries()) {
    const t = S.transformerZero(m, 0.1, 0.02, 0.01, 0.1);
    if (x === null) expect(t.x).toBeNull();
    else expect(t.x).toBeCloseTo(x, 12);
    eq(
      [t.ip, t.iq],
      [x ? c(0, -0.1 / x) : zero, m === 0 ? c(0, -0.1 / 0.19) : zero],
    );
    expect(t.through).toBe(m === 0);
    expect(t.local).toBe(m === 3);
  }
});
it("11.7 transformer shifts reverse on return, compare line magnitudes on LL base", () => {
  const v = [zero, polar(0.9857, 43.6), polar(0.2346, -109.7)],
    h = S.shift(v, 30);
  eq(h, [zero, polar(0.9857, 73.6), polar(0.2346, -139.7)]);
  eq(S.shift(h, -30), v);
  const w = S.synth(h);
  [0.80006, 1.19992, 1.000009].forEach((x, i) =>
    expect(mag(w[i])).toBeCloseTo(x, 4),
  );
  [1.026287, 1.18878, 0.78324].forEach((x, i) =>
    expect(mag(S.lineVoltage(w)[i]) / Math.sqrt(3)).toBeCloseTo(x, 4),
  );
  expect(
    distance(
      w,
      S.synth(v).map((z) => mul(z, polar(1, 30))),
    ),
  ).toBeCloseTo(0.2346, 10);
});
it("unequal series branches induce off-diagonal drops, equal branches decouple", () => {
  const base = c(4, 3),
    v = [zero, c(10), zero];
  const t = S.unequal([base, base, c(10, 3)], v);
  expect(t.off).toBeCloseTo(2, 10);
  eq(t.drops, [polar(20, 120), c(60, 30), polar(20, -120)]);
  expect(t.error).toBeLessThan(1e-10);
  expect(S.unequal([base, base, base], v).off).toBeLessThan(1e-12);
});
it("11.8–9 bases and driving reactances match independent nodal unit injections", () => {
  for (const km of [1, 64, 300]) {
    const t = S.networks(km, 1.5, 0.4, 0.4, true, true);
    expect(t.gen).toBeCloseTo(0.95, 10);
    expect(t.motor).toBeCloseTo(1.9589792, 7);
    expect(t.small).toBeCloseTo(0.13724008, 7);
    if (km === 64) {
      expect(t.zero).toBeCloseTo(0.54442344, 8);
      expect(t.isolated[1]).toBeCloseTo(0.075522268, 8);
      expect(t.isolated[2]).toBeCloseTo(0.079898035, 8);
    }
    for (const q of [0, 1]) {
      const y = matrix(4, 4, () => zero);
      function stamp(i: number, j: number, x: number) {
        const b = c(0, -1 / x);
        y[i][i] = add(y[i][i], b);
        if (j >= 0) {
          y[j][j] = add(y[j][j], b);
          y[i][j] = y[j][i] = sub(y[i][j], b);
        }
      }
      stamp(0, -1, q ? 0.2 : 0.95);
      stamp(1, q ? 0 : -1, 0.0857);
      stamp(1, 2, (km * (q ? 0.5 : 1.5) * 300) / 230 ** 2);
      stamp(2, q ? 3 : -1, 0.0915);
      if (q) {
        stamp(3, -1, 0.2745);
        stamp(3, -1, 0.549);
      } else stamp(3, -1, 1.958979206049149);
      for (let j = 0; j < 4; j++) {
        const out = conditioned(y).solve(eye(4)[j]).v[j];
        eq([out], [c(0, (q ? t.common : t.isolated)[j]!)]);
      }
    }
  }
});
it("floating machine neutrals isolate only their own zero-sequence buses", () => {
  const a = S.networks(64, 1.5, 0.4, 0.4, true, true),
    b = S.networks(64, 1.5, 0, 0, false, false);
  expect(b.isolated).toEqual([null, a.isolated[1], a.isolated[2], null]);
  expect(b.common).toEqual(a.common);
});
it("line readings alone cannot recover the common voltage", () => {
  const phase = S.synth([c(0, 40), c(230), polar(23, 40)]),
    ll = S.lineVoltage(phase);
  eq(S.recover(ll, c(0, 40)), phase);
  const without = S.recover(ll, zero);
  eq(S.lineVoltage(without), ll);
  expect(distance(phase, without)).toBeCloseTo(40, 10);
});
it("rejects unrealizable, singular, nonfinite and inconsistent data", () => {
  const v = [zero, zero, zero];
  for (const f of [
    () => S.split([zero]),
    () => S.synth([{ re: NaN, im: 1 }, zero, zero]),
    () => S.convertImpedance(eye(2)),
    () => S.floatingY(1, 2, 3, 10, 0),
    () => S.floatingY(1, 1, 4, 10, 0),
    () => S.floatingY(1, 1, 1, 0, 0),
    () => S.loadPaths(2, 5, 0, 5, v),
    () => S.fourWire(20, 20, 80, 30, v),
    () => S.fourWire(60, 20, 80, 100, v),
    () => S.groundedMachine(1, 0.1, 0.2, 0.3, -1),
    () => S.transformerZero(5, 0.1, 0, 0, 1),
    () => S.shift([c(1), zero, zero], 30),
    () => S.networks(0, 1, 0, 0, true, true),
    () => S.recover([c(10), c(1), c(1)], zero),
  ])
    expect(f).toThrow();
});
