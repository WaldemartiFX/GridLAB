import { add, c, finite, mul, polar, positive, sub } from "../math/complex";
import {
  cluster,
  gap,
  geometricMean as gm,
  lineLX,
  mileKm,
  selfGmr,
  type Position,
} from "./seriesLine";

const tau = 2 * Math.PI;
// ε in pF/m, C in pF/m = nF/km, line charge in nC/m and V in kV.
export const air = 8.85,
  K = tau * air;
function separated(d: number, min: number) {
  positive(d, min);
  if (d <= min) throw Error("ตัวนำต้องไม่แตะหรือซ้อนกัน ตรวจระยะศูนย์กลางและรัศมี");
}
export function electric(radius: number, x: number, q: number, er = 1) {
  positive(radius, er);
  finite(q, x);
  if (x < 0) throw Error("ระยะจากแกนต้องไม่ติดลบ");
  const D = x < radius ? 0 : (q * 1000) / (tau * x),
    E = D / (air * er);
  finite(E, D);
  return { D, E };
}
export function electricAt(
  radius: number,
  x: number,
  rms: number,
  er: number,
  hz: number,
  tMs: number,
) {
  positive(hz);
  finite(rms, tMs);
  if (rms < 0) throw Error("ประจุ RMS ต้องไม่ติดลบ");
  const q = Math.SQRT2 * rms * Math.cos((tau * hz * tMs) / 1000);
  return { q, ...electric(radius, x, q, er) };
}
export function potential(
  radius: number,
  d1: number,
  d2: number,
  q: number,
  er = 1,
) {
  positive(radius, d1, d2, er);
  finite(q);
  if (Math.min(d1, d2) < radius / 1000)
    throw Error("ทั้งสองจุดต้องอยู่บนผิวหรือภายนอกตัวนำ");
  const ratio = d2 / d1,
    v = (q * Math.log(ratio)) / (K * er);
  finite(v, ratio);
  return {
    v,
    ratio,
    e1: electric(radius, Math.max(radius, d1 * 1000), q, er).E,
    e2: electric(radius, Math.max(radius, d2 * 1000), q, er).E,
  };
}
export function shunt(C: number, hz: number) {
  positive(C, hz);
  const B = (tau * hz * C) / 1000,
    X = 1000 / B; // µS/km, kΩ·km
  positive(B, X);
  return { C, B, X, Bmi: B * mileKm, Xmi: X / mileKm };
}
export function phaseC(D: number, r: number, correction = 0) {
  positive(D, r);
  finite(correction);
  const denominator = Math.log(D / r) - correction;
  if (!(denominator > 0)) throw Error("ตรวจระยะสมมูล รัศมี และความสูงเหนือพื้นดิน");
  const C = K / denominator;
  positive(C);
  return C;
}
export function pairCap(a: number, b: number, d: number, hz: number) {
  positive(a, b);
  separated(d, (a + b) / 1000);
  const ab = shunt(
    K / (Math.log((d * 1000) / a) + Math.log((d * 1000) / b)),
    hz,
  );
  return { ab, n: a === b ? shunt(2 * ab.C, hz) : null };
}
export function charging(
  C: number,
  km: number,
  kv: number,
  hz: number,
  baseKV = kv,
  baseMVA = 100,
) {
  positive(km, kv, baseKV, baseMVA);
  const s = shunt(C, hz),
    V = kv / Math.sqrt(3),
    microF = (C * km) / 1000,
    mS = (s.B * km) / 1000,
    I = V * mS,
    Q = (kv ** 2 * mS) / 1000,
    ohm = 1000 / mS,
    Bpu = ((mS / 1000) * baseKV ** 2) / baseMVA;
  positive(V, microF, mS, I, Q, ohm, Bpu);
  return {
    ...s,
    V,
    km,
    kv,
    hz,
    microF,
    mS,
    ohm,
    I,
    Q,
    Qabs: -Q,
    Bpu,
    IperMile: (s.Bmi * V) / 1000,
  };
}
export function chargingAt(z: ReturnType<typeof charging>, tMs: number) {
  finite(tMs);
  const angle = (tau * z.hz * tMs) / 1000;
  const v = Math.SQRT2 * z.V * Math.cos(angle),
    i = -Math.SQRT2 * z.I * Math.sin(angle);
  finite(v, i);
  return { v, i, p: (v * i) / 1000 };
}
export function equilateral(
  r: number,
  d: number,
  hz: number,
  kv: number,
  km: number,
) {
  positive(r);
  separated(d, (2 * r) / 1000);
  const z = charging(phaseC(d, r / 1000), km, kv, hz);
  const a = c(z.V);
  return {
    ...z,
    q: z.C * z.V,
    ab: sub(a, polar(z.V, -120)),
    ac: sub(a, polar(z.V, 120)),
  };
}
type Triple = [Position, Position, Position];
function distances(p: Triple, r: number) {
  positive(r);
  const ds = p.map((a, i) => gap(a, p[(i + 1) % 3]));
  ds.forEach((d) => separated(d, 2 * r));
  return { ds, D: gm(ds) };
}
export function capLayout(
  rMM: number,
  width: number,
  x: number,
  h: number,
  hz: number,
  kv: number,
  km: number,
) {
  positive(width);
  finite(x, h);
  const r = rMM / 1000,
    points: Triple = [
      { x: 0, y: 0 },
      { x, y: h },
      { x: width, y: 0 },
    ];
  const { ds, D } = distances(points, r);
  const z = charging(phaseC(D, r), km, kv, hz);
  const q = z.C * z.V,
    qa = c(q),
    qb = polar(q, -120),
    qc = polar(q, 120);
  // Eq. 5.26–28. Vab is the sum of the three charge contributions.
  const sections = ds.map((ab, i) => {
    const bc = ds[(i + 1) % 3],
      ca = ds[(i + 2) % 3];
    return add(
      mul(sub(qa, qb), c(Math.log(ab / r) / K)),
      mul(qc, c(Math.log(bc / ca) / K)),
    );
  });
  const avg = mul(sections.reduce(add, c(0)), c(1 / 3));
  return { ...z, points, D, ds, q, sections, avg };
}
export function earthCap(
  rMM: number,
  d: number,
  h1: number,
  h2: number,
  h3: number,
  hz: number,
) {
  positive(rMM, d, h1, h2, h3);
  const r = rMM / 1000;
  if (Math.min(h1, h2, h3) <= r) throw Error("ผิวตัวนำทุกเส้นต้องอยู่เหนือระนาบดิน");
  const points: Triple = [
    { x: -d, y: h1 },
    { x: 0, y: h2 },
    { x: d, y: h3 },
  ];
  const { D, ds } = distances(points, r);
  const images = points.map((p) => ({ x: p.x, y: -p.y }));
  const self = points.map((p, i) => gap(p, images[i])),
    mutual = points.map((p, i) => gap(p, images[(i + 1) % 3]));
  const Hs = gm(self),
    Hm = gm(mutual),
    correction = Math.log(Hm / Hs);
  const bare = shunt(phaseC(D, r), hz),
    ground = shunt(phaseC(D, r, correction), hz);
  return {
    points,
    images,
    D,
    ds,
    self,
    mutual,
    Hs,
    Hm,
    correction,
    bare,
    ground,
    increase: 100 * (ground.C / bare.C - 1),
  };
}
export function capBundle(
  n: number,
  rMM: number,
  pitch: number,
  d: number,
  hz: number,
) {
  if (!Number.isInteger(n) || n < 1 || n > 4)
    throw Error("รองรับมัดละ 1 ถึง 4 เส้น");
  positive(rMM, pitch, d);
  const r = rMM / 1000;
  if (n > 1) separated(pitch, 2 * r);
  separated(d, (n === 1 ? 0 : pitch) + 2 * r);
  const points = cluster(n, pitch, 0),
    rc = selfGmr(points, r),
    D = gm([d, d, 2 * d]);
  return {
    ...shunt(phaseC(D, rc), hz),
    points,
    rc,
    D,
    close: n > 1 && d / pitch < 15,
  };
}
// Figure 5.11. Dimensions for geometry in ft, outside diameter in inches.
export function twinCircuit(
  w: number,
  mid: number,
  dy: number,
  diameter: number,
  gmr: number,
  hz: number,
  reverse = true,
) {
  positive(w, mid, dy, diameter, gmr, hz);
  const r = diameter / 24;
  if (gmr > r) throw Error("กรุณาตรวจ GMR หน่วย ft กับรัศมีภายนอกของตัวนำ");
  const left = [w, mid, w].map((b, i) => ({ x: -b / 2, y: (1 - i) * dy }));
  const pairs = left.map((p, i) => {
    const q = left[reverse ? 2 - i : i];
    return [p, { x: -q.x, y: q.y }];
  });
  const own = pairs.map(([a, b]) => gap(a, b));
  const mutual = pairs.map((a, i) =>
    a.flatMap((p) => pairs[(i + 1) % 3].map((q) => gap(p, q))),
  );
  [...own, ...mutual.flat()].forEach((d) => separated(d, 2 * r));
  const groups = mutual.map(gm),
    D = gm(groups);
  const rc = gm(pairs.map((p) => selfGmr(p, r))),
    ds = gm(pairs.map((p) => selfGmr(p, gmr)));
  return {
    ...shunt(phaseC(D, rc), hz),
    inductive: lineLX(D, ds, hz),
    pairs,
    own,
    mutual,
    groups,
    r,
    rc,
    ds,
    D,
  };
}
