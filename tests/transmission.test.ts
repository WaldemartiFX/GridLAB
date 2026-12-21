import { expect, it } from "vitest";
import {
  base,
  line,
  operate,
  mapEnds,
  pi,
  equivalent,
  series,
  reactor,
  circle,
  cascade,
  regulation,
  shortLoad,
  load,
  natural,
  impulse,
  pulse,
  reflections,
  dcLink,
  type Matrix,
} from "../src/simulations/transmission";
import {
  arg,
  c,
  mag,
  sub,
  add,
  mul,
  div,
  conj,
  polar,
  type Complex,
} from "../src/math/complex";
import { routeConfigs } from "../src/content/chapter-06/labs";
const mile = 1.609344,
  km = 230 * mile,
  r = 0.1603 / mile,
  x = 0.8277 / mile,
  b = 5.105 / mile;
const rook = line(km, r, x, b),
  m = rook.long,
  s = operate(m, 215, 125, 0);
function close(value: number, target: number, tol: number) {
  expect(Math.abs(value - target)).toBeLessThanOrEqual(tol);
}
const same = (v: Complex, w: Complex, tol = 1e-10) =>
  close(mag(sub(v, w)), 0, tol);
function matrix(a: Matrix, b: Matrix) {
  for (const k of ["A", "B", "C", "D"] as const) same(a[k], b[k]);
}
it("6.1–2 · Examples 6.1–2 on the common 300 MVA base (reactance network)", () => {
  const zb = base(230, 300).ohm,
    vb = (230 * 13.2) / 220;
  close(zb, 176.33, 0.005);
  close(vb, 13.8, 1e-12);
  const t1 = (0.1 * 300) / 350,
    t2 = 0.1 * (220 / 230) ** 2,
    l = line(64, 0, 0.5, 3).short.B.im / zb;
  [
    t1,
    t2,
    l,
    ((0.2 * 300) / 200) * (13.2 / vb) ** 2,
    ((0.2 * 300) / 100) * (13.2 / vb) ** 2,
  ].forEach((v, i) =>
    close(v, [0.0857, 0.0915, 0.1815, 0.2745, 0.549][i], 0.0001),
  );
  const v = 13.2 / vb,
    i = 0.6 / v;
  const volt = (xx: number) => mag(mapEnds(pi(c(0, xx), c(0)), c(v), c(i)).V);
  const vm = volt(t2),
    vl = volt(t2 + l),
    vk = volt(t2 + l + t1);
  close(vm, 0.9582, 0.0001);
  close(vl, 0.9717, 0.0001);
  close(vk, 0.9826, 0.0001);
  close(20 * vk, 19.652, 0.001);
  close(regulation(vk, vm, c(1)).reg, 2.55, 0.01);
});
it("6.2 · sign of regulation and three-phase copper loss", () => {
  const short = line(60, 0.1, 0.4, 3).short;
  for (const leading of [true, false]) {
    const p = shortLoad(100, 0.8, leading),
      a = operate(short, 115, p.mw, p.q);
    same(a.R.I, a.S.I);
    close(a.loss, 6 * (100 / 115) ** 2, 1e-10);
    close(a.reg, leading ? -5.670168 : 15.123867, 1e-6);
  }
});
it("6.3 · KCL and KVL independently recover nominal π phasors", () => {
  const y = c(0, 0.000225),
    z = c(15, 60),
    u = operate(line(150, 0.1, 0.4, 3).nominal, 230, 100, 50);
  const iz = add(u.R.I, mul(y, u.R.V)),
    vs = add(u.R.V, mul(z, iz));
  same(vs, u.S.V);
  same(u.S.I, add(iz, mul(y, vs)));
  close(u.loss, 45 * mag(iz) ** 2, 1e-10);
  close(u.vs, 247.587781, 1e-6);
});
it("6.4 · wave components and cascaded segments give the same terminal map", () => {
  for (const p of [0, 0.01, 0.3, 0.7, 1]) {
    const d = km * p,
      a = rook.waves(d, s.R.V, s.R.I),
      t = mapEnds(rook.segment(d), s.R.V, s.R.I);
    same(a.V, t.V);
    same(a.I, t.I);
    matrix(cascade(rook.segment(km - d), rook.segment(d)), m);
  }
  const a = operate(line(200, 0, 0.4, 4).long, 230, 0, 0);
  close(a.vs, 230 * Math.cos(200 * Math.sqrt(0.4 * 4e-6)), 1e-10);
  close(a.loss, 0, 1e-12);
  close(mag(a.S.I), 0.105102924, 1e-9);
});
it("6.5 · natural load gives a flat magnitude, real power and no reverse wave", () => {
  const a = natural(400, 1.2, 12, 50, 230, 1);
  close(a.sil, 167.284488, 1e-6);
  close(a.lambda, 5270.462767, 1e-6);
  for (const d of [0, 50, 300, 400]) {
    const w = a.at(d);
    close(mag(w.reverse), 0, 1e-12);
    close(mag(w.V) * Math.sqrt(3), 230, 1e-10);
    same(mul(c(3), mul(w.V, conj(w.I))), c(a.sil));
  }
  expect(natural(400, 1.2, 12, 50, 230, 0).reflection).toBe(1);
});
it("6.6 · Examples 6.3–4 with printed intermediate rounding allowances", () => {
  expect(routeConfigs.longline.initial).toEqual([
    km,
    r,
    x,
    b,
    215,
    125,
    0,
    125,
  ]);
  close(rook.gamma.re * km, 0.0456, 0.00005);
  close(rook.gamma.im * km, 0.475, 0.00005);
  close(mag(rook.zc), 406.4, 0.05);
  close(arg(rook.zc)!, -5.48, 0.005);
  close((2 * Math.PI) / rook.gamma.im / mile, 3043, 0.5);
  close(s.vs, 238.8, 0.05);
  close(arg(s.S.V)!, 27.77, 0.005);
  close(mag(s.S.I) * 1000, 332.3, 0.05);
  close(arg(s.S.I)!, 26.33, 0.005);
  close(s.power.re, 137.443, 0.1);
  close(s.reg, 24.7, 0.05);
  close(s.vs / 215, 1.1102, 0.0004);
  close(mag(s.S.I) / base(215, 125).kA, 0.99, 0.0005);
  const back = mapEnds(
    { A: m.D, D: m.A, B: mul(c(-1), m.B), C: mul(c(-1), m.C) },
    s.S.V,
    s.S.I,
  );
  same(back.V, s.R.V);
  same(back.I, s.R.I);
});
it("6.6 · independent π subdivision and midpoint integration of loss converge quadratically", () => {
  let dv = Infinity,
    dp = Infinity;
  for (const n of [10, 20, 40, 80]) {
    const piece = line(km / n, r, x, b).nominal;
    let model = piece,
      power = 0;
    for (let j = 0; j < n; j++) {
      if (j) model = cascade(model, piece);
      power +=
        ((3 * r * km) / n) *
        mag(rook.waves(((j + 0.5) * km) / n, s.R.V, s.R.I).I) ** 2;
    }
    const a = Math.abs(operate(model, 215, 125, 0).vs - s.vs),
      bLoss = Math.abs(power - s.loss);
    expect(a).toBeLessThan(dv / 3.99);
    expect(bLoss).toBeLessThan(dp / 3.99);
    dv = a;
    dp = bLoss;
  }
  expect(dv).toBeLessThan(0.00044);
  expect(dp).toBeLessThan(0.000002);
});
it("6.7 · Example 6.5 and symmetric π reconstruction down to very small lengths", () => {
  const { branch, arm } = equivalent(m);
  close(mag(branch), 186.82, 0.06);
  close(arg(branch)!, 79.45, 0.01);
  close(mag(arm) * 1e6, 599, 1);
  close(arg(arm)!, 89.82, 0.04);
  for (const d of [1e-6, 1, 80, km, 600]) {
    const a = rook.segment(d),
      z = equivalent(a);
    matrix(pi(z.branch, z.arm), a);
  }
});
it("6.8 · power circle matches direct phasor inversion at every tested δ", () => {
  for (const angle of [-150, -60, 0, 27.77, 90, 123]) {
    const a = circle(m, 215, 238.8, angle),
      v = c(215 / Math.sqrt(3));
    const ir = div(sub(polar(238.8 / Math.sqrt(3), angle), mul(m.A, v)), m.B);
    same(a.point, mul(c(3), mul(v, conj(ir))));
    close(circle(m, 215, 238.8, a.peak).point.re, a.max, 1e-10);
    expect(a.max).toBeGreaterThanOrEqual(a.point.re);
  }
});
it("6.9 · Example 6.6, midpoint symmetry and compensation placement", () => {
  const a = series(rook, 0.7);
  close(mag(a.B), 60.88, 0.03);
  close(arg(a.B)!, 55.85, 0.01);
  close(mag(a.A), 0.97, 0.0005);
  close(arg(a.A)!, 1.24, 0.03);
  close(mag(a.C) * 1e6, 1180, 1.5);
  close(arg(a.C)!, 90.41, 0.03);
  close(circle(a, 215, 238.8, 0).max, 417.100533, 1e-6);
  matrix(series(rook, 0), m);
  matrix(series(rook, 0, 0.75), m);
  const mid = series(rook, 0.7, 0.5);
  same(mid.A, mid.D);
  const end = series(rook, 0.7, 0);
  same(end.A, m.A);
  expect(mag(sub(end.A, end.D))).toBeGreaterThan(0.01);
  for (const h of [
    m,
    mid,
    end,
    rook.nominal,
    rook.short,
    a,
    reactor(rook, 0.7),
  ])
    same(sub(mul(h.A, h.D), mul(h.B, h.C)), c(1), 1e-12);
});
it("6.9 · Example 6.7 reactor on only after removing load", () => {
  const a = reactor(rook, 0.7),
    z = regulation(s.vs, 215, a.A);
  close(mag(a.A), 1.0411, 0.0001);
  close(arg(a.A)!, -0.4, 0.005);
  close(z.reg, 6.67, 0.011);
  close(z.open, 229.317996, 0.000001);
  const v = div(s.S.V, a.A);
  same(mapEnds(m, v, mul(c(0, -0.7 * rook.Y.im), v)).V, s.S.V);
});

it("6.10 · current and power balance at the surge junction, exact peak", () => {
  const w = impulse(10, 5, 40, 400, 200);
  close(w.at(5).v, 4000 / 3, 1e-10);
  for (const t of [-1, 0, 2.5, 5, 20, 40, 41]) {
    const { v, i, i1, i2 } = w.at(t);
    close(i1 + i2, i, 1e-12);
    close(v * i, i1 ** 2 * 400 + i2 ** 2 * 200, 1e-10);
  }
});
it("6.11 · propagation delay and step-size convergence of sampled pulse energy", () => {
  const a = pulse(300, 1.2, 12, 100, 0.5);
  close(a.T, 1.13842, 1e-6);
  expect(a.at(150, 0.49 * a.T).v).toBe(0);
  close(a.at(150, 0.75 * a.T).v, 100, 1e-10);
  close(a.at(300, 1.25 * a.T).i, 100 / a.z0, 1e-10);
  const energy = ((3 / 8) * 100 ** 2 * a.duration) / a.z0;
  for (const d of [0, 109, 300]) {
    let err = Infinity;
    for (const n of [20, 40, 80, 160]) {
      const dt = (a.T + a.duration) / n;
      let e = 0;
      for (let i = 0; i < n; i++) {
        const w = a.at(d, i * dt);
        e += w.v * w.i * dt;
      }
      const error = Math.abs(e - energy);
      expect(error).toBeLessThan(err);
      err = error;
    }
    expect(err / energy).toBeLessThan(1e-7);
  }
});
it("6.12 · Example 6.8 including simultaneous arrivals, both resistance cases", () => {
  for (const [rr, targets] of [
    [90, [180, 90, 135]],
    [10, [60, 90, 105]],
  ] as const) {
    const h = reflections(120, 30, 0, rr, 100);
    expect(h.at(1, 99.99999).v).toBe(0);
    expect([100, 300, 500].map((t) => h.at(1, t).v)).toEqual(targets);
    expect(h.at(0.75, 425).v).toBe(90);
    for (const t of [0, 99, 100, 200, 300, 400, 500, 600]) {
      const a = h.at(1, t);
      close(a.v, rr * a.i, 1e-10);
      close(h.at(0, t).v, 120, 1e-10);
    }
  }
});
it("6.12 · open, short and matched boundaries and source absorption", () => {
  const a = reflections(100, 400, 400, null, 2);
  expect(a.at(1, 2)).toEqual({ v: 100, i: 0 });
  expect(a.at(1, 12)).toEqual({ v: 100, i: 0 });
  expect(reflections(100, 400, 0, 0, 2).at(1, 2)).toEqual({ v: 0, i: 0.5 });
  expect(reflections(100, 400, 0, 400, 2).at(1, 12)).toEqual({
    v: 100,
    i: 0.25,
  });
  expect(a.at(0.5, 1).v).toBe(50);
});
it("6.13 · HVDC balance and two conductors", () => {
  const h = dcLink(800, 0.02, 800, 2, 0.99);
  expect(h.vr).toBe(736);
  expect(h.loss).toBe(128);
  close(h.output, 1457.28, 1e-10);
  close(h.input - h.output, h.loss + h.conversion, 1e-10);
  expect(dcLink(800, 0.02, 1600, 1, 0.99).loss).toBe(32);
  expect(dcLink(800, 0.02, 800, 0, 0.99).efficiency).toBeNull();
});
it("6.14 · same loading across models", () => {
  close(operate(rook.short, 215, 125, 0).vs, 261.059326, 1e-6);
  close(operate(rook.nominal, 215, 125, 0).vs, 241.699424, 1e-6);
  close(s.vs, 238.758356, 1e-6);
});
it("domain checks reject ill-defined operating conditions", () => {
  for (const fn of [
    () => line(0, r, x, b),
    () => line(1, -1, x, b),
    () => line(5, r, NaN, b),
    () => base(1, 0),
    () => load(0, 1, 1),
    () => shortLoad(1, 1.2, false),
    () => series(rook, 0.5, 1.1),
    () => equivalent({ ...m, A: c(-1) }),
    () => circle({ ...m, B: c(0) }, 1, 1, 0),
    () => regulation(215, 215, c(1e-12)),
    () => impulse(2, 5, 4, 100, 200),
    () => pulse(1, 1, 1, 1, 1),
    () => reflections(1, 1, 1, -1, 1),
    () => reflections(1, 1, 1, null, 1).at(0.5, 7),
    () => dcLink(1000, 0.1, 100, 1, 0.99),
  ]) {
    expect(fn).toThrow();
  }
});
