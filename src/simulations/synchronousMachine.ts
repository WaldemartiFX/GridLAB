import {
  add,
  sub,
  mul,
  c,
  polar,
  power,
  mag,
  arg,
  rad,
  finite,
  positive,
} from "../math/complex";
import { bases, generator } from "./circuits";
export type Three = [number, number, number];
const axes: Three = [0, 120, 240];
const onAxes = (fn: (angle: number, i: number) => number) =>
  axes.map(fn) as Three;
function nonnegative(...xs: number[]) {
  finite(...xs);
  if (xs.some((x) => x < 0)) throw Error("ขนาดต้องไม่ติดลบ");
}
const root3 = Math.sqrt(3),
  k = Math.sqrt(1.5);
function phase(hz: number, ms: number) {
  const degrees = 0.36 * hz * ms;
  finite(degrees);
  return degrees;
}
export function rotatingField(
  hz: number,
  poles: number,
  peak: number,
  reverse: boolean,
  ms: number,
) {
  positive(hz, poles, peak);
  if (!Number.isInteger(poles) || poles % 2)
    throw Error("จำนวนขั้วต้องเป็นจำนวนเต็มคู่");
  const sense = reverse ? -1 : 1,
    electrical = sense * phase(hz, ms);
  const components = onAxes((a) => peak * Math.cos((electrical - a) * rad));
  const vector = axes.reduce(
    (sum, a, i) => add(sum, mul(c(components[i]), polar(1, a))),
    c(0),
  );
  const mechanical = (electrical * 2) / poles,
    rpm = (sense * 120 * hz) / poles;
  finite(mechanical, rpm);
  return { components, vector, mechanical, electrical, rpm };
}

export function generated(
  hz: number,
  milliH: number,
  fieldA: number,
  delta: number,
  ms: number,
) {
  positive(hz, milliH);
  nonnegative(fieldA);
  finite(delta);
  const theta = phase(hz, ms) + delta + 90,
    link = (milliH * fieldA) / 1000,
    peak = 2 * Math.PI * hz * link;
  const flux = onAxes((a) => link * Math.cos((theta - a) * rad)),
    emf = onAxes((a) => peak * Math.sin((theta - a) * rad));
  const rms = peak / Math.SQRT2,
    line = root3 * rms;
  finite(...flux, ...emf, line);
  return { theta, flux, emf, rms, line, peak };
}

// Reference current is outgoing for a generator, incoming for a motor.
export function machineCircuit(
  v: number,
  amps: number,
  lag: number,
  r: number,
  x: number,
  motor = false,
) {
  positive(v, x);
  nonnegative(amps, r);
  finite(lag);
  if (Math.abs(lag) > 90) throw Error("เลือกมุมกระแสระหว่าง −90° ถึง 90°");
  const current = polar(amps, -lag),
    out = motor ? mul(c(-1), current) : current;
  const e = add(c(v), mul(out, c(r, x))),
    terminal = power(c(v), out),
    internal = power(e, out);
  const copper = r * amps ** 2;
  finite(copper);
  return { current, out, e, delta: arg(e), terminal, internal, copper };
}
export function fieldFromLoad(
  hz: number,
  mf: number,
  lff: number,
  volts: number,
  amps: number,
  lag: number,
  xdOhms: number,
) {
  positive(hz, mf, lff);
  const z = machineCircuit(volts, amps, lag, 0, xdOhms);
  const fieldA = (Math.SQRT2 * mag(z.e)) / (2 * Math.PI * hz * mf * 0.001);
  const id = -root3 * amps * Math.sin(((z.delta ?? 0) + lag) * rad);
  const linkage = (lff * fieldA + k * mf * id) * 0.001;
  finite(fieldA, id, linkage);
  return { fieldA, id, linkage, peak: Math.SQRT2 * mag(z.e), delta: z.delta };
}

export function excitation(p: number, v: number, x: number, e: number) {
  positive(v, x, e);
  finite(p);
  const min = Math.abs((p * x) / v),
    normal = Math.hypot(v, min);
  if (min > e * (1 + 1e-13))
    throw Error(
      "ไม่มีจุดสมดุลสำหรับ P นี้ ต้องมี E อย่างน้อย " +
        Number(min.toPrecision(6)) +
        " pu หรือลด |P|",
    );
  const delta = Math.asin(Math.max(-1, Math.min(1, (p * x) / (v * e)))) / rad;
  const z = generator(e, v, x, delta);
  const amps = mag(z.current);
  return {
    ...z,
    amps,
    delta,
    min,
    normal,
    pf: amps ? Math.abs(p) / (v * amps) : null,
  };
}

export type Limits = {
  v: number;
  x: number;
  imax: number;
  emax: number;
  pm: number;
  angle: number;
};
function limits({ v, x, imax, emax, pm, angle }: Limits) {
  positive(v, x, imax, emax, pm, angle);
  if (angle > 90) throw Error("มุมจำกัดต้องไม่เกิน 90°");
  const stator = v * imax,
    rotor = (v * emax) / x,
    offset = (v * v) / x,
    slope = 1 / Math.tan(angle * rad);
  positive(stator, rotor, offset);
  finite(slope);
  return { stator, rotor, offset, slope };
}
export function capabilityBand(p: number, l: Limits) {
  nonnegative(p);
  const { stator, rotor, offset, slope } = limits(l);
  if (p > Math.min(stator, rotor, l.pm) + 1e-12) return null;
  const bound = Math.sqrt(Math.max(0, stator ** 2 - p ** 2));
  const high = Math.min(
    bound,
    Math.sqrt(Math.max(0, rotor ** 2 - p ** 2)) - offset,
  );
  const low = Math.max(-bound, p * slope - offset);
  return high + 1e-12 >= low ? { low, high } : null;
}
export function capability(p: number, q: number, l: Limits) {
  nonnegative(p);
  finite(q);
  const { stator, rotor, offset, slope } = limits(l);
  const current = c(p / l.v, -q / l.v),
    e = add(c(l.v), mul(c(0, l.x), current));
  const excess = [
    Math.hypot(p, q) - stator,
    Math.hypot(p, q + offset) - rotor,
    p - l.pm,
    p * slope - offset - q,
  ];
  const violations = excess.flatMap((x, i) => (x > 1e-10 ? [i] : []));
  return {
    current,
    e,
    delta: arg(e),
    stator,
    rotor,
    offset,
    slope,
    violations,
    band: capabilityBand(p, l),
  };
}

// Grainger (3.42). q uses +sin, and P inverse equals its transpose.
export function parkMatrix(theta: number): [Three, Three, Three] {
  finite(theta);
  return [
    onAxes((a) => Math.cos((theta - a) * rad) / k),
    onAxes((a) => Math.sin((theta - a) * rad) / k),
    onAxes(() => 1 / root3),
  ];
}
export function park(abc: Three, theta: number, inverse = false): Three {
  finite(...abc);
  const matrix = parkMatrix(theta);
  const out = onAxes((_, i) =>
    abc.reduce(
      (sum, val, j) => sum + val * (inverse ? matrix[j][i] : matrix[i][j]),
      0,
    ),
  );
  finite(...out);
  return out;
}
export function parkStudy(
  hz: number,
  amps: number,
  lag: number,
  delta: number,
  offset: number,
  ms: number,
) {
  positive(hz);
  nonnegative(amps);
  finite(lag, delta, offset);
  const theta = phase(hz, ms) + delta + 90;
  const abc = onAxes(
    (a) => Math.SQRT2 * amps * Math.sin((theta - a - lag) * rad) + offset,
  );
  const dq = park(abc, theta),
    back = park(dq, theta, true);
  return {
    theta,
    abc,
    dq,
    error: Math.max(...abc.map((v, i) => Math.abs(v - back[i]))),
  };
}

export function dqVoltage(
  omega: number,
  r: number,
  id: number,
  iq: number,
  ld: number,
  lq: number,
  dd: number,
  dq: number,
  theta: number,
) {
  nonnegative(r);
  finite(omega, id, iq, ld, lq, dd, dq, theta);
  const speedD = -omega * lq,
    speedQ = omega * ld,
    vd = -r * id - dd + speedD,
    vq = -r * iq - dq + speedQ;
  const abc = park([vd, vq, 0], theta, true);
  return { vd, vq, speedD, speedQ, abc, watts: vd * id + vq * iq };
}

// Mutual coefficients mf, md are raw mutual inductances in mH before Park scaling.
export function reactances(
  ld: number,
  lff: number,
  mf: number,
  damper: number,
  md: number,
  mr: number,
  hz: number,
  kv: number,
  mva: number,
) {
  positive(ld, lff, damper, hz);
  nonnegative(mf, md, mr);
  const a = k * mf,
    b = k * md;
  const transient = ld - (a * a) / lff,
    schur = damper - (mr * mr) / lff;
  if (schur <= 1e-12 * damper || transient <= 1e-12 * ld)
    throw Error(
      "ค่า L หรือ M ทำให้เมทริกซ์ไม่เป็นบวกแน่นอนหรือใกล้เอกฐาน ตรวจการเชื่อมโยงของขดสนามและแดมเปอร์",
    );
  const subtransient = transient - (b - (a * mr) / lff) ** 2 / schur;
  if (subtransient <= 1e-12 * ld)
    throw Error("ต้องได้ L″d > 0 ลองลดการเชื่อมโยงกับขดแดมเปอร์");
  const base = bases(kv, mva).ohm,
    s = 2 * Math.PI * hz * 0.001;
  const ohms = [ld * s, transient * s, subtransient * s],
    pu = ohms.map((val) => val / base);
  positive(...ohms, ...pu);
  return { transient, subtransient, base, ohms, pu };
}

export function faultEnvelope(
  e: number,
  xd: number,
  x1: number,
  x2: number,
  t1: number,
  t2: number,
  hz: number,
) {
  positive(e, xd, x1, x2, t1, t2, hz);
  if (xd < x1 || x1 < x2 || t2 >= t1)
    throw Error("ตรวจลำดับ X″d ≤ X′d ≤ Xd และ T″d < T′d");
  const steady = e / xd,
    prime = e / x1,
    initial = e / x2;
  positive(steady, prime, initial);
  function at(seconds: number) {
    nonnegative(seconds);
    const transient = (prime - steady) * Math.exp(-seconds / t1);
    const subtransient = (initial - prime) * Math.exp(-seconds / t2);
    const rms = steady + transient + subtransient,
      instant = Math.SQRT2 * rms * Math.sin(2 * Math.PI * hz * seconds);
    finite(rms, instant);
    return { rms, instant, transient, subtransient };
  }
  return { steady, prime, initial, at };
}

export function parallelFault(
  mva1: number,
  x1: number,
  mva2: number,
  x2: number,
  base: number,
  xt: number,
  kvLow: number,
  kvHigh: number,
  preKV: number,
) {
  positive(mva1, x1, mva2, x2, base, kvLow, kvHigh, preKV);
  nonnegative(xt);
  if (kvHigh < kvLow) throw Error("ฐานแรงดัน H ต้องไม่น้อยกว่าฐาน L");
  const a = (x1 * base) / mva1,
    b = (x2 * base) / mva2,
    eq = 1 / (1 / a + 1 / b),
    emf = preKV / kvHigh;
  const total = emf / (eq + xt),
    bus = total * xt,
    i1 = (total * b) / (a + b),
    i2 = (total * a) / (a + b);
  const low = bases(kvLow, base).amps,
    high = bases(kvHigh, base).amps;
  const amps1 = i1 * low,
    amps2 = i2 * low,
    faultA = total * high;
  positive(a, b, eq, total, amps1, amps2, faultA);
  return { a, b, eq, emf, total, bus, i1, i2, amps1, amps2, faultA };
}
