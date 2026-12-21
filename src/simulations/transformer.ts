import {
  add,
  sub,
  mul,
  div,
  conj,
  mag,
  c,
  finite,
  positive,
  power,
  polar,
  rad,
  type Complex,
} from "../math/complex";
import { rebase } from "./circuits";

function nonnegative(...xs: number[]) {
  finite(...xs);
  if (xs.some((x) => x < 0)) throw Error("ขนาดต้องไม่ติดลบ");
}

// v = N dΦ/dt. ms is physical time, independent of the playback rate.
export function flux(v: number, hz: number, turns: number, cm2: number) {
  positive(v, hz, turns, cm2);
  if (!Number.isInteger(turns)) throw Error("จำนวนรอบต้องเป็นจำนวนเต็ม");
  const omega = 2 * Math.PI * hz,
    peakV = Math.SQRT2 * v,
    peakWb = peakV / (omega * turns),
    peakT = (peakWb * 1e4) / cm2,
    period = 1000 / hz;
  positive(omega, peakV, peakWb, peakT, period);
  function at(ms: number) {
    finite(ms);
    const angle = (omega * ms) / 1000,
      s = Math.sin(angle);
    finite(angle);
    return { volts: peakV * Math.cos(angle), wb: peakWb * s, tesla: peakT * s };
  }
  return { peakWb, peakT, period, peakV, at };
}

export function coupled(
  l1: number,
  l2: number,
  k: number,
  hz: number,
  i1: number,
  reverse = false,
) {
  positive(l1, l2, hz, i1);
  nonnegative(k);
  if (k > 1) throw Error("สัมประสิทธิ์การเชื่อมโยงต้องไม่เกิน 1");
  const m = (reverse ? -1 : 1) * k * Math.sqrt(l1 * l2),
    w = 2 * Math.PI * hz;
  // Xsc evaluated without subtracting two large reactances.
  const openX = w * l1,
    shortX = openX * (1 - k) * (1 + k),
    openV2 = c(0, w * m * i1),
    shortI2 = (-m * i1) / l2;
  finite(m, openX, shortX, shortI2);
  return { m, openX, shortX, openV2, shortI2 };
}

export type Circuit = {
  v: number;
  a: number;
  r1: number;
  x1: number;
  r2: number;
  x2: number;
  g: number;
  b: number;
  r: number;
  x: number;
};
export function equivalent({ v, a, r1, x1, r2, x2, g, b, r, x }: Circuit) {
  positive(v, a, r);
  nonnegative(r1, x1, r2, x2, g, b);
  const z1 = c(r1, x1),
    z2 = c(r2, x2),
    load = c(r, x),
    y = c(g * 1e-6, -b * 1e-6);
  const zRef = mul(c(a * a), add(z2, load));
  const internal = (admittance: Complex) =>
    div(c(v), add(c(1), mul(z1, admittance)));
  const e = internal(add(y, div(c(1), zRef))),
    noLoad = mag(internal(y)) / a;
  const excitation = mul(e, y),
    referred = div(e, zRef),
    i1 = add(excitation, referred);
  const i2 = mul(c(a), referred),
    v2 = mul(i2, load);
  const input = power(c(v), i1),
    output = power(v2, i2);
  const copper = mag(i1) ** 2 * r1 + mag(i2) ** 2 * r2,
    core = mag(e) ** 2 * y.re;
  const reactive = mag(i1) ** 2 * x1 + mag(i2) ** 2 * x2 - mag(e) ** 2 * y.im;
  positive(mag(v2), input.re);
  const efficiency = (100 * output.re) / input.re,
    regulation = (100 * (noLoad - mag(v2))) / mag(v2);
  finite(noLoad, copper, core, reactive, efficiency, regulation);
  return {
    e,
    excitation,
    i1,
    i2,
    v2,
    noLoad,
    input,
    output,
    copper,
    core,
    reactive,
    efficiency,
    regulation,
  };
}

export function ocsc(
  a: number,
  vo: number,
  io: number,
  po: number,
  vs: number,
  is: number,
  ps: number,
) {
  positive(a, vo, io, vs, is);
  nonnegative(po, ps);
  function pf(p: number, v: number, i: number) {
    if (p > v * i) throw Error("กำลังจริง P ต้องไม่เกิน V × I ของแต่ละการทดสอบ");
    return p / (v * i);
  }
  const fo = pf(po, vo, io),
    fs = pf(ps, vs, is),
    y = io / vo / a ** 2,
    z = vs / is;
  const g = y * fo,
    b = y * Math.sqrt(1 - fo ** 2),
    r = z * fs,
    x = z * Math.sqrt(1 - fs ** 2);
  finite(g, b, r, x);
  return { g, b, r, x };
}

export function txBases(
  high: number,
  low: number,
  mva: number,
  percent: number,
  newHigh: number,
  newMVA: number,
) {
  positive(high, low, mva, newHigh, newMVA);
  nonnegative(percent);
  const k = high / low,
    newLow = newHigh / k;
  const hv = rebase(percent / 100, high, mva, newHigh, newMVA);
  const ohmLV = hv.actual / k ** 2,
    puLV = ohmLV / (low ** 2 / mva),
    newPuLV = ohmLV / (newLow ** 2 / newMVA);
  finite(k, newLow, ohmLV, puLV, newPuLV);
  return {
    k,
    newLow,
    ohmHV: hv.actual,
    ohmLV,
    puLV,
    newPuHV: hv.next,
    newPuLV,
  };
}

export const connections = ["Y–Y", "Y–Δ", "Δ–Y", "Δ–Δ"] as const;
export type Connection = (typeof connections)[number];
export function bank(
  connection: Connection,
  negative: boolean,
  kv: number,
  a: number,
  mva: number,
  theta: number,
) {
  positive(kv, a, mva);
  finite(theta);
  if (!connections.includes(connection) || Math.abs(theta) > 90)
    throw Error("ตรวจการต่อขดลวดและมุมโหลด");
  const root = Math.sqrt(3),
    highY = connection[0] === "Y",
    lowY = connection[2] === "Y";
  const ratio = (a * (highY ? root : 1)) / (lowY ? root : 1);
  if (ratio < 1)
    throw Error("ด้าน H ต้องมีแรงดันสายไม่น้อยกว่าด้าน L ลองเพิ่มอัตราส่วนรอบ");
  const shift = highY === lowY ? 0 : negative ? -30 : 30;
  // Reference V_AN. Both line currents in the direction of transmission H → L.
  const t = polar(ratio, shift),
    highV = c(kv / root),
    lowV = div(highV, t);
  const highI = polar((mva * 1000) / (root * kv), -theta),
    lowI = mul(highI, conj(t));
  const phase = (v: Complex) => [
    v,
    mul(v, polar(1, negative ? 120 : -120)),
    mul(v, polar(1, negative ? -120 : 120)),
  ];
  const hv = phase(highV),
    lv = phase(lowV);
  const lowKV = mag(sub(lv[0], lv[1]));
  const total = (v: Complex, i: Complex) => mul(c(3 / 1000), power(v, i));
  return {
    ratio,
    shift,
    hv,
    lv,
    lowKV,
    highI,
    lowI,
    highCoil: kv / (highY ? root : 1),
    lowCoil: lowKV / (lowY ? root : 1),
    highWindingA: mag(highI) / (highY ? 1 : root),
    lowWindingA: mag(lowI) / (lowY ? 1 : root),
    input: total(highV, highI),
    output: total(lowV, lowI),
  };
}

export function autoRating(common: number, series: number, mva: number) {
  positive(common, series, mva);
  const ic = (mva * 1000) / common,
    outputA = (mva * 1000) / series,
    inputA = ic + outputA;
  const outputKV = common + series,
    capacity = (outputKV * outputA) / 1000,
    conducted = (common * outputA) / 1000;
  positive(ic, outputA, inputA, outputKV, capacity, conducted);
  return { ic, outputA, inputA, outputKV, capacity, conducted };
}

export function windings(
  ps: number,
  pt: number,
  st: number,
  sps: number,
  spt: number,
  sst: number,
  base: number,
) {
  positive(sps, spt, sst, base);
  nonnegative(ps, pt, st);
  const xps = (ps * base) / (100 * sps),
    xpt = (pt * base) / (100 * spt),
    xst = (st * base) / (100 * sst);
  const p = (xps + xpt - xst) / 2,
    s = (xps + xst - xpt) / 2,
    t = (xpt + xst - xps) / 2;
  finite(p, s, t);
  return { xps, xpt, xst, p, s, t };
}

// Load-end powers. V2 = 1 pu. Ia + Ib = IL. Za Ia − Zb Ib = −ΔV.
// Exact: ΔV = (t−1)(V2 + Za Ia). Approximation in Ex. 2.13–14: ΔV = t−1.
export function tap(
  ratio: number,
  angle: number,
  xa: number,
  xb: number,
  r: number,
  x: number,
  exact = false,
) {
  positive(ratio, xa, xb, r);
  finite(angle);
  if (Math.abs(angle) > 90) throw Error("มุมแท็ปต้องอยู่ระหว่าง −90° ถึง 90°");
  const v2 = c(1),
    load = div(v2, c(r, x)),
    t = polar(ratio, angle),
    za = c(0, xa),
    zb = c(0, xb);
  const injection = sub(t, c(1));
  const ia = div(
    sub(mul(zb, load), injection),
    add(mul(exact ? t : c(1), za), zb),
  );
  const ib = sub(load, ia),
    v1 = add(v2, mul(za, ia));
  const delta = exact ? mul(injection, v1) : injection,
    circulating = div(delta, add(za, zb));
  return {
    ia,
    ib,
    v1,
    delta,
    circulating,
    sa: power(v2, ia),
    sb: power(v2, ib),
    load: power(v2, load),
  };
}
