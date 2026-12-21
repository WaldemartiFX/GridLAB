import {
  type Complex as Ph,
  c,
  polar,
  mag,
  arg,
  mul,
  add,
  sub,
  div,
  conj,
  finite,
  positive,
  rad,
} from "../math/complex";
export type Matrix = { A: Ph; B: Ph; C: Ph; D: Ph };
const root3 = Math.sqrt(3),
  one = c(1),
  zero = c(0);
const scale = (p: Ph, x: number) => mul(p, c(x));
function nonnegative(...args: number[]) {
  finite(...args);
  if (args.some((v) => v < 0)) throw Error("พารามิเตอร์นี้ต้องไม่ติดลบ");
}
function fraction(x: number) {
  nonnegative(x);
  if (x > 1) throw Error("ตำแหน่งต้องอยู่ระหว่างปลายสายทั้งสอง");
}
export function cascade(a: Matrix, b: Matrix): Matrix {
  const dot = (x: Ph, y: Ph, w: Ph, z: Ph) => add(mul(x, w), mul(y, z));
  return {
    A: dot(a.A, a.B, b.A, b.C),
    B: dot(a.A, a.B, b.B, b.D),
    C: dot(a.C, a.D, b.A, b.C),
    D: dot(a.C, a.D, b.B, b.D),
  };
}
export function pi(B: Ph, arm: Ph): Matrix {
  const A = add(one, mul(B, arm));
  return { A, B, C: mul(arm, add(one, A)), D: A };
}
export function mapEnds(m: Matrix, V: Ph, I: Ph) {
  return { V: add(mul(m.A, V), mul(m.B, I)), I: add(mul(m.C, V), mul(m.D, I)) };
}
// km, Ω/km, Ω/km, µS/km. β positive and α evaluated without subtractive cancellation.
export function line(km: number, r: number, x: number, b: number) {
  positive(km, x, b);
  nonnegative(r);
  const z = c(r, x),
    y = c(0, b * 1e-6),
    Z = scale(z, km),
    Y = scale(y, km);
  const zy = mul(z, y),
    beta = Math.sqrt((mag(zy) - zy.re) / 2),
    alpha = zy.im / (2 * beta);
  const gamma = c(alpha, beta),
    zc = div(z, gamma);
  function segment(d: number): Matrix {
    nonnegative(d);
    const a = alpha * d,
      h = beta * d;
    if (a > 12) throw Error("การลดทอนสูงเกินช่วงคำนวณ");
    const A = c(Math.cosh(a) * Math.cos(h), Math.sinh(a) * Math.sin(h));
    const sh = c(Math.sinh(a) * Math.cos(h), Math.cosh(a) * Math.sin(h));
    return { A, B: mul(zc, sh), C: div(sh, zc), D: A };
  }
  function waves(d: number, V: Ph, I: Ph) {
    nonnegative(d);
    const drop = mul(zc, I);
    const forward = mul(
      add(V, drop),
      polar(Math.exp(alpha * d) / 2, (beta * d) / rad),
    );
    const reverse = mul(
      sub(V, drop),
      polar(Math.exp(-alpha * d) / 2, (-beta * d) / rad),
    );
    return {
      forward,
      reverse,
      V: add(forward, reverse),
      I: div(sub(forward, reverse), zc),
    };
  }
  return {
    km,
    z,
    y,
    Z,
    Y,
    gamma,
    zc,
    segment,
    waves,
    short: pi(Z, zero),
    nominal: pi(Z, scale(Y, 0.5)),
    long: segment(km),
  };
}
type Line = ReturnType<typeof line>;
export function base(kv: number, mva: number) {
  positive(kv, mva);
  return { ohm: (kv * kv) / mva, kA: mva / (root3 * kv) };
}
export function load(kv: number, mw: number, q: number) {
  positive(kv);
  finite(mw, q);
  return { V: c(kv / root3), I: div(c(mw, -q), c(root3 * kv)) };
}
export function regulation(Vs: number, Vr: number, A: Ph) {
  positive(Vr);
  nonnegative(Vs);
  if (mag(A) < 1e-9)
    throw Error("A ใกล้ศูนย์ แรงดันเมื่อปลดโหลดไม่กำหนด ลองเปลี่ยนความยาวสาย");
  const open = Vs / mag(A);
  return { open, reg: 100 * (open / Vr - 1) };
}
export function operate(m: Matrix, kv: number, mw: number, q: number) {
  const R = load(kv, mw, q),
    S = mapEnds(m, R.V, R.I),
    vs = mag(S.V) * root3;
  const power = scale(mul(S.V, conj(S.I)), 3);
  return { R, S, vs, power, loss: power.re - mw, ...regulation(vs, kv, m.A) };
}
export function shortLoad(mva: number, pf: number, leading: boolean) {
  nonnegative(mva, pf);
  if (pf > 1) throw Error("ตัวประกอบกำลังต้องไม่เกิน 1");
  return { mw: mva * pf, q: (leading ? -1 : 1) * mva * Math.sqrt(1 - pf ** 2) };
}
export function equivalent(m: Matrix) {
  const den = add(one, m.A);
  if (mag(den) < 1e-9) throw Error("วงจร π มีจุดเอกฐานใกล้ครึ่งความยาวคลื่น");
  return { branch: m.B, arm: div(m.C, den) };
}
export function circle(m: Matrix, vr: number, vs: number, delta: number) {
  positive(vr, vs);
  finite(delta);
  if (mag(m.B) < 1e-9) throw Error("B ใกล้ศูนย์ จึงหาวงกลมกำลังไม่ได้");
  const center = scale(conj(div(m.A, m.B)), -vr * vr),
    radius = (vr * vs) / mag(m.B),
    peak = arg(m.B)!;
  const point = add(center, polar(radius, peak - delta));
  return { center, radius, peak, point, max: center.re + radius };
}
export function series(l: Line, k: number, position?: number) {
  fraction(k);
  const xc = l.Z.im * k,
    cap = c(0, -xc);
  if (position === undefined)
    return pi(add(l.long.B, cap), equivalent(l.long).arm);
  fraction(position);
  return cascade(
    cascade(l.segment((1 - position) * l.km), pi(cap, zero)),
    l.segment(position * l.km),
  );
}
export function reactor(l: Line, k: number) {
  fraction(k);
  return cascade(l.long, { A: one, B: zero, C: scale(l.Y, -k), D: one });
}
// L in mH/km, C in nF/km, speed in km/ms.
export function lossless(L: number, C: number) {
  positive(L, C);
  const speed = 1000 / Math.sqrt(L * C);
  if (speed > 299.792458) throw Error("ค่าของ L และ C ให้ความเร็วเกินความเร็วแสง");
  return { speed, z0: 1000 * Math.sqrt(L / C) };
}
export function natural(
  km: number,
  L: number,
  C: number,
  hz: number,
  kv: number,
  k: number,
) {
  positive(km, hz, kv);
  nonnegative(k);
  const { z0, speed } = lossless(L, C),
    sil = kv ** 2 / z0;
  const l = line(
    km,
    0,
    (2 * Math.PI * hz * L) / 1000,
    (2 * Math.PI * hz * C) / 1000,
  );
  const R = load(kv, k * sil, 0);
  return {
    z0,
    speed,
    sil,
    reflection: (1 - k) / (1 + k),
    lambda: (1000 * speed) / hz,
    at: (d: number) => l.waves(d, R.V, R.I),
  };
}
export function impulse(
  peak: number,
  rise: number,
  end: number,
  left: number,
  right: number,
) {
  positive(peak, rise, end, left, right);
  if (end <= rise) throw Error("ช่วงเวลารวมต้องยาวกว่าช่วงขึ้นของพัลส์");
  const z = 1 / (1 / left + 1 / right);
  return {
    z,
    at(t: number) {
      finite(t);
      const i =
          peak * Math.max(0, Math.min(t / rise, (end - t) / (end - rise))),
        v = i * z;
      return { i, v, i1: v / left, i2: v / right };
    },
  };
}
export function pulse(
  km: number,
  L: number,
  C: number,
  peak: number,
  width: number,
) {
  positive(km, peak, width);
  const { z0, speed } = lossless(L, C),
    T = km / speed,
    duration = width * T;
  return {
    z0,
    speed,
    T,
    duration,
    at(d: number, t: number) {
      finite(t);
      fraction(d / km);
      const u = (t - d / speed) / duration;
      const v = u > 0 && u < 1 ? peak * Math.sin(Math.PI * u) ** 2 : 0;
      return { v, i: v / z0 };
    },
  };
}
// Right-continuous steps. Include the new front at the boundary even at exactly 6T.
export function reflections(
  E: number,
  z0: number,
  rs: number,
  rr: number | null,
  T: number,
) {
  positive(E, z0, T);
  nonnegative(rs);
  if (rr !== null) nonnegative(rr);
  const gs = (rs - z0) / (rs + z0),
    gr = rr === null ? 1 : (rr - z0) / (rr + z0);
  const initial = (E * z0) / (rs + z0);
  const fronts = [initial];
  for (let n = 1; n <= 6; n++) fronts.push(fronts[n - 1] * (n % 2 ? gr : gs));
  function at(x: number, t: number) {
    fraction(x);
    nonnegative(t);
    const time = t / T;
    if (time > 6 + 1e-12) throw Error("แสดงผลถึง 6T");
    let v = 0,
      i = 0;
    fronts.forEach((dv, n) => {
      if (time + 1e-12 >= n + (n % 2 ? 1 - x : x)) {
        v += dv;
        i += ((n % 2 ? -1 : 1) * dv) / z0;
      }
    });
    return { v, i };
  }
  return { gs, gr, initial, fronts, at };
}
export function dcLink(
  km: number,
  r: number,
  kv: number,
  i: number,
  eff: number,
) {
  positive(km, kv, eff);
  nonnegative(r, i);
  fraction(eff);
  const ohm = 2 * km * r,
    vr = kv - i * ohm;
  if (vr <= 0) throw Error("แรงดันปลายรับต้องเป็นบวก ลองลดกระแสหรือระยะทาง");
  const input = (kv * i) / eff,
    output = vr * i * eff,
    loss = i * i * ohm;
  return {
    ohm,
    vr,
    input,
    output,
    loss,
    conversion: input - kv * i + vr * i * (1 - eff),
    efficiency: i ? output / input : null,
  };
}
