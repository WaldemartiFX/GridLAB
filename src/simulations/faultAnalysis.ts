import {
  c,
  mag,
  sub,
  add,
  mul,
  div,
  finite,
  positive,
  rad,
  type Complex,
} from "../math/complex";
import {
  seq,
  matrix,
  conditioned,
  apply,
  distance,
  eye,
  factor,
} from "../math/matrix";

function nonnegative(...x: number[]) {
  finite(...x);
  if (x.some((a) => a < 0)) throw Error("พารามิเตอร์นี้ต้องไม่ติดลบ");
}
export function baseKA(mva: number, kv: number) {
  positive(mva, kv);
  const ka = mva / Math.sqrt(3) / kv;
  positive(ka);
  return ka;
}
// Phase-neutral RMS volts and mH. A common closing instant for all three poles.
export function rl(
  volts: number,
  hz: number,
  R: number,
  mH: number,
  angle: number,
  mode = 0,
) {
  positive(volts, hz, R, mH);
  finite(angle);
  if (![0, 1, 2].includes(mode)) throw Error("เลือกมุมปิดสวิตช์");
  const w = 2 * Math.PI * hz,
    L = mH / 1000,
    X = w * L,
    theta = Math.atan2(X, R),
    tau = L / R,
    alpha = mode === 1 ? theta : mode === 2 ? theta - Math.PI / 2 : angle * rad,
    rms = volts / Math.hypot(R, X),
    peak = Math.SQRT2 * rms;
  positive(tau, rms, peak, X);
  function sample(ms: number, phase = 0) {
    nonnegative(ms);
    if (![0, 1, 2].includes(phase)) throw Error("เลือกเฟส a b หรือ c");
    const phi = alpha - (phase * 2 * Math.PI) / 3,
      t = ms / 1000,
      v = volts * Math.SQRT2 * Math.sin(w * t + phi),
      ac = peak * Math.sin(w * t + phi - theta),
      dc = -peak * Math.sin(phi - theta) * Math.exp(-t / tau);
    finite(ac, dc, v);
    return { v, ac, dc, total: ac + dc };
  }
  return { theta: theta / rad, alpha: alpha / rad, tau, rms, peak, sample };
}
export function loaded(
  v: number,
  p: number,
  pf: number,
  xg: number,
  xl: number,
  xm: number,
  leading: boolean,
) {
  positive(v, pf, xg, xm);
  nonnegative(p, xl);
  if (pf > 1) throw Error("PF เกินหนึ่ง");
  // p and v are in pu. The motor draws IL. Positive branch currents enter the fault.
  const load = c(
      p / v,
      (((leading ? 1 : -1) * p) / v) * Math.tan(Math.acos(pf)),
    ),
    V = c(v),
    zg = c(0, xg + xl),
    zm = c(0, xm),
    eg = add(V, mul(zg, load)),
    em = sub(V, mul(zm, load)),
    ig = div(eg, zg),
    im = div(em, zm),
    zth = div(mul(zg, zm), add(zg, zm)),
    fault = div(V, zth);
  return {
    load,
    eg,
    em,
    ig,
    im,
    zth,
    fault,
    dg: div(V, zg),
    dm: div(V, zm),
    error: mag(sub(add(ig, im), fault)),
  };
}
// 1-based endpoints. 0 denotes a suppressed emf behind the source reactance.
// Fig. 10.16 uses the 1/3 reactance corresponding to the printed +j3 admittance.
type Branch = [number, number, number];
const systems: Record<3 | 4 | 5, Branch[]> = {
  3: [
    [1, 2, 1],
    [1, 3, 0.2],
    [2, 3, 1 / 3],
    [0, 1, 0.25],
    [0, 2, 0.25],
  ],
  4: [
    [1, 2, 0.125],
    [3, 1, 0.25],
    [3, 2, 0.25],
    [4, 1, 0.4],
    [4, 2, 0.2],
    [0, 3, 0.3],
    [0, 4, 0.3],
  ],
  5: [
    [1, 2, 0.168],
    [2, 3, 0.126],
    [1, 5, 0.126],
    [5, 3, 0.21],
    [5, 4, 0.252],
    [3, 4, 0.336],
    [0, 1, 30 / 270],
    [0, 3, 30 / 225],
  ],
};
function network(n: number, branches: Branch[]) {
  const Y = matrix(n, n);
  for (const [u, v, x] of branches) {
    positive(x);
    const y = c(0, -1 / x),
      a = u - 1,
      b = v - 1;
    Y[b][b] = add(Y[b][b], y);
    if (u) {
      Y[a][a] = add(Y[a][a], y);
      Y[a][b] = Y[b][a] = sub(Y[a][b], y);
    }
  }
  return Y;
}
export function busFault(
  n: 3 | 4 | 5,
  k: number,
  v: number,
  r = 0,
  x = 0,
  sourceScale = 1,
) {
  positive(v, sourceScale);
  nonnegative(r, x);
  if (!systems[n] || !Number.isInteger(k) || k < 1 || k > n)
    throw Error("ไม่พบบัสที่ระบุ");
  const branches = systems[n].map(([a, b, z]): Branch => [
      a,
      b,
      a ? z : z * sourceScale,
    ]),
    Y = network(n, branches),
    Z = conditioned(Y).inverse,
    e = eye(n)[k - 1],
    lu = factor(Y, false),
    { v: col, w } = lu.solve(e),
    zth = col[k - 1],
    zf = c(r, x),
    fault = div(c(v), add(zth, zf)),
    volts = col.map((z) => sub(c(v), mul(z, fault))),
    residual = seq(n).map((i) => (i === k - 1 ? fault : c(0))),
    flows = branches.map(([a, b, z]) => {
      const i = div(sub(a ? volts[a - 1] : c(v), volts[b - 1]), c(0, z));
      residual[b - 1] = sub(residual[b - 1], i);
      if (a) residual[a - 1] = add(residual[a - 1], i);
      return { a, b, z, i };
    });
  return {
    n,
    k,
    Y,
    Z,
    lu,
    w,
    col,
    zth,
    zf,
    fault,
    volts,
    flows,
    kcl: Math.max(...residual.map(mag)),
    boundary: mag(sub(volts[k - 1], mul(zf, fault))),
    error: distance(apply(Y, col), e),
  };
}
// Fault immediately on the line side of breaker 2, negligible near-end segment.
export function lineEnd(
  v: number,
  xb: number,
  nearOpen: boolean,
  remoteOpen: boolean,
) {
  positive(v, xb);
  const rest = systems[5].slice(1),
    orig = conditioned(network(5, [[1, 2, xb], ...rest])).inverse,
    x11 = orig[0][0].im,
    x12 = orig[0][1].im,
    x22 = orig[1][1].im,
    between = x11 + x22 - 2 * x12,
    kron = x11 + xb - (x11 - x12) ** 2 / (between - xb);
  // Independent rebuild with 1–2 removed. With only breaker 1 open the fault is fed by bus 2.
  const removed = conditioned(network(5, rest)).inverse;
  const x = nearOpen
    ? remoteOpen
      ? null
      : removed[0][0].im + xb
    : remoteOpen
      ? removed[1][1].im
      : x22;
  const i = x === null ? 0 : v / x;
  const remote = remoteOpen ? 0 : nearOpen ? i : (v - x12 * i) / xb;
  const near = i - remote;
  finite(i, remote, near, kron);
  return {
    x,
    i,
    near,
    remote,
    between,
    kron,
    x11,
    x12,
    x22,
    rebuild: removed[0][0].im + xb,
  };
}
// Historical teaching curve, not a breaker specification or equipment approval.
export function rating(
  v: number,
  max: number,
  K: number,
  rated: number,
  mva: number,
) {
  positive(v, max, K, rated, mva);
  if (K < 1 || v > max) throw Error("กำหนด K ≥ 1 และแรงดันใช้งานไม่เกิน Vmax");
  const limit = max / K,
    cap = K * rated,
    at = (kv: number) => Math.min(cap, (rated * max) / kv),
    duty = baseKA(mva, v),
    ka = at(v),
    ohms = (v * v) / mva;
  finite(cap, ka, limit, ohms);
  return { limit, cap, ka, duty, ohms, margin: ka - duty, at };
}
export function feeder(
  mva: number,
  kv: number,
  xg: number,
  xt: number,
  motorMVA: number,
  xm: number,
  count: number,
  ratio: number,
) {
  positive(xg, xt, motorMVA, xm, ratio);
  if (!Number.isInteger(count) || count < 1 || count > 12)
    throw Error("จำนวนมอเตอร์ต้องเป็นจำนวนเต็ม 1–12");
  const base = baseKA(mva, kv),
    X = (xm * mva) / motorMVA,
    gen = 1 / (xg + xt);
  function state(factor: number) {
    const motor = 1 / (factor * X),
      total = gen + motor * count,
      through = gen + motor * (count - 1);
    finite(total * base, through * base);
    return { gen, motor, total, through };
  }
  return { base, X, initial: state(1), interrupt: state(ratio) };
}
