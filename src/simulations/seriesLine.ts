import {
  add,
  c,
  finite,
  mag,
  mul,
  polar,
  positive,
  sub,
  type Complex,
} from "../math/complex";
import { bases } from "./circuits";

export const foot = 0.3048,
  mileKm = 1.609344,
  mu0 = 4e-7 * Math.PI;
export const solidFactor = Math.exp(-0.25);
const tau = 2 * Math.PI;
function atLeastZero(...xs: number[]) {
  finite(...xs);
  if (xs.some((x) => x < 0)) throw Error("ขนาดและระยะต้องไม่ติดลบ");
}
function count(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 4)
    throw Error("เลือกจำนวนตัวนำต่อกลุ่ม 1 ถึง 4 เส้น");
}
function spaced(distance: number, minimum: number) {
  positive(distance, minimum);
  if (distance <= minimum) throw Error("ตัวนำชิดหรือซ้อนกัน ให้เพิ่มระยะระหว่างศูนย์กลาง");
}
export const patterns = [
  { name: "AAC 7", al: 7, steel: 0, rings: [1, 6] },
  { name: "AAC 19", al: 19, steel: 0, rings: [1, 6, 12] },
  { name: "AAC 37", al: 37, steel: 0, rings: [1, 6, 12, 18] },
  { name: "ACSR 24/7", al: 24, steel: 7, rings: [9, 15] },
];
export function strands(index: number, mm: number) {
  positive(mm);
  const pattern = patterns[index];
  if (!pattern) throw Error("เลือกแบบเกลียวที่รองรับ");
  const area = (pattern.al * Math.PI * mm ** 2) / 4,
    solid = mm * Math.sqrt(pattern.al),
    kcmil = (pattern.al * (mm / 0.0254) ** 2) / 1000;
  positive(area, solid, kcmil);
  return { ...pattern, area, solid, kcmil };
}
export const metals = [
  { name: "Al", rho: 2.83e-8, T: 228 },
  { name: "Cu · hard-drawn", rho: 1.77e-8, T: 241 },
];
export function tempFactor(t: number, T: number) {
  positive(T);
  finite(t);
  if (t <= -T) throw Error("อุณหภูมิอยู่นอกแบบจำลองเชิงเส้น");
  return (T + t) / (T + 20);
}
export function wireResistance(
  index: number,
  mm2: number,
  km: number,
  t: number,
  lay: number,
  amps: number,
) {
  const m = metals[index];
  if (!m) throw Error("เลือกวัสดุ Al หรือ Cu");
  positive(mm2, km);
  atLeastZero(lay, amps);
  const straight = (m.rho * 1e9) / mm2,
    r20 = straight * (1 + lay / 100),
    rKm = r20 * tempFactor(t, m.T),
    total = rKm * km,
    loss = (amps ** 2 * total) / 1000;
  positive(straight, r20, rKm, total);
  finite(loss);
  return { straight, r20, rKm, total, loss };
}
export function tabulatedR(dcFt: number, acMile: number, t: number, T: number) {
  positive(dcFt, acMile);
  const dc20 = dcFt / foot,
    dc = dc20 * tempFactor(t, T),
    ac = acMile / mileKm,
    ratio = ac / dc;
  positive(dc, ac, ratio);
  return { dc20, dc, ac, ratio, extra: 100 * (ratio - 1), dcMile: dc * mileKm };
}
// Uniform current density. Use the analytical limit at the axis.
export function fieldAt(radiusMM: number, xMM: number, current: number) {
  positive(radiusMM);
  atLeastZero(xMM);
  finite(current);
  const u = xMM / radiusMM,
    part = Math.min(1, u) ** 2;
  const enclosed = current * part,
    H = xMM === 0 ? 0 : (enclosed * 1000) / (tau * xMM);
  const mT = mu0 * H * 1000,
    internal = (mu0 / (8 * Math.PI)) * 1e6;
  finite(H, mT);
  return {
    H,
    mT,
    enclosed,
    part,
    internal,
    linked: internal * current * part ** 2,
  };
}
export function fieldCycle(
  radiusMM: number,
  xMM: number,
  rms: number,
  hz: number,
  ms: number,
) {
  positive(hz);
  atLeastZero(rms);
  finite(ms);
  const current = Math.SQRT2 * rms * Math.cos((tau * hz * ms) / 1000);
  return { current, ...fieldAt(radiusMM, xMM, current) };
}
export function outsideFlux(
  radiusMM: number,
  d1: number,
  d2: number,
  rms: number,
) {
  positive(radiusMM, d1, d2);
  atLeastZero(rms);
  if (d1 < radiusMM / 1000 || d2 <= d1)
    throw Error("วัดจากแกนลวดและกำหนด r ≤ D₁ < D₂ โดยแปลง r เป็นเมตรก่อน");
  const L = 0.2 * Math.log(d2 / d1),
    lambda = L * rms;
  positive(L);
  finite(lambda);
  return { L, lambda, b1: (0.2 * rms) / d1, b2: (0.2 * rms) / d2 };
}

export function geometricMean(ds: number[]) {
  if (!ds.length) throw Error("ต้องมีระยะอย่างน้อยหนึ่งค่า");
  const mean = Math.exp(
    ds.reduce((s, v) => {
      positive(v);
      return s + Math.log(v);
    }, 0) / ds.length,
  );
  positive(mean);
  return mean;
}
// Distances in matching units. L in mH/km, X in Ω/km.
export function lineLX(distance: number, ds: number, hz: number) {
  positive(distance, ds, hz);
  if (distance <= ds)
    throw Error("ระยะสมมูลต้องมากกว่า GMR ตรวจหน่วยและตำแหน่งตัวนำ");
  const L = 0.2 * Math.log(distance / ds),
    X = (tau * hz * L) / 1000;
  positive(L, X);
  return { L, X, Xmile: X * mileKm };
}
export function twoWire(r1: number, r2: number, D: number, hz: number) {
  positive(r1, r2);
  spaced(D, (r1 + r2) / 1000);
  const ds1 = (solidFactor * r1) / 1000,
    ds2 = (solidFactor * r2) / 1000;
  const a = lineLX(D, ds1, hz),
    b = lineLX(D, ds2, hz);
  return { a, b, ds1, ds2, L: a.L + b.L, X: a.X + b.X };
}

// λ in μWb·turn/m. A common reference length avoids logs of dimensional quantities.
export function groupFlux(currents: Complex[], distances: number[], ref = 1) {
  if (!currents.length || currents.length !== distances.length)
    throw Error("จำนวนกระแสกับระยะต้องเท่ากัน");
  positive(ref, ...distances);
  const net = currents.reduce(add, c(0)),
    norm = currents.reduce((s, i) => s + mag(i), 0);
  if (mag(net) > 1e-11 * Math.max(1, norm))
    throw Error("ผลรวมเฟเซอร์กระแสต้องเป็นศูนย์ ให้รวมทางกลับด้วย");
  const terms = currents.map((v, i) =>
    mul(v, c(0.2 * Math.log(ref / distances[i]))),
  );
  return { terms, net, lambda: terms.reduce(add, c(0)) };
}
export function threeWires(
  gmrMM: number,
  ab: number,
  bc: number,
  ia: number,
  ib: number,
  angle: number,
  ref: number,
) {
  positive(gmrMM, ab, bc);
  atLeastZero(ia, ib);
  const ds = gmrMM / 1000;
  spaced(Math.min(ab, bc), 2 * ds);
  const a = c(ia),
    b = polar(ib, angle),
    cc = sub(c(0), add(a, b));
  return { a, b, cc, ...groupFlux([a, b, cc], [ds, ab, ab + bc], ref) };
}
export type Position = { x: number; y: number };
export function gap(a: Position, b: Position) {
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  finite(d);
  return d;
}
function mutual(a: Position[], b: Position[]) {
  return a.flatMap((p) => b.map((q) => gap(p, q)));
}
export function selfGmr(points: Position[], gmr: number) {
  positive(gmr);
  return geometricMean(
    points.flatMap((p, i) => points.map((q, j) => (i === j ? gmr : gap(p, q)))),
  );
}
export function composite(
  nx: number,
  ny: number,
  dx: number,
  dy: number,
  width: number,
  offset: number,
  rX: number,
  rY: number,
) {
  count(nx);
  count(ny);
  positive(dx, dy, width, rX, rY);
  finite(offset);
  if (nx > 1) spaced(dx, (2 * rX) / 1000);
  if (ny > 1) spaced(dy, (2 * rY) / 1000);
  const left = Array.from({ length: nx }, (_, i) => ({ x: 0, y: i * dx }));
  const right = Array.from({ length: ny }, (_, i) => ({
    x: width,
    y: offset + i * dy,
  }));
  const distances = mutual(left, right);
  spaced(Math.min(...distances), (rX + rY) / 1000);
  const Dm = geometricMean(distances),
    sx = selfGmr(left, (solidFactor * rX) / 1000),
    sy = selfGmr(right, (solidFactor * rY) / 1000);
  const Lx = 0.2 * Math.log(Dm / sx),
    Ly = 0.2 * Math.log(Dm / sy),
    L = Lx + Ly;
  positive(L);
  finite(Lx, Ly);
  return { left, right, distances, Dm, sx, sy, Lx, Ly, L, Lmile: L * mileKm };
}

// Selected 60 Hz data from A.3 and A.4, pp. 750–751. GMR in ft, Xa and Xd in Ω/mi.
export const acsr = [
  { name: "Partridge", ds: 0.0217, xa: 0.465 },
  { name: "Drake", ds: 0.0373, xa: 0.399 },
  { name: "Pheasant", ds: 0.0466, xa: 0.372 },
];
const xd60 = [
  0.3507, 0.3573, 0.3635, 0.3694, 0.3751, 0.3805, 0.3856, 0.3906, 0.3953,
];
export function lookup60(index: number, feet: number) {
  finite(feet);
  if (!acsr[index] || feet < 18 || feet > 26)
    throw Error("เลือกตัวนำจากรายการและระยะในช่วง 18 ถึง 26 ft");
  const { ds, xa } = acsr[index],
    i = Math.min(Math.floor(feet) - 18, 7),
    alpha = feet - (i + 18);
  const xd = xd60[i] + (xd60[i + 1] - xd60[i]) * alpha,
    total = xa + xd,
    direct = lineLX(feet, ds, 60).Xmile;
  return {
    ds,
    xa,
    xd,
    total,
    direct,
    diff: total - direct,
    lo: i + 18,
    hi: i + 19,
    xlo: xd60[i],
    xhi: xd60[i + 1],
    alpha,
  };
}
export function transposed(
  ab: number,
  bc: number,
  ca: number,
  gmrMM: number,
  amps: number,
  hz: number,
) {
  positive(gmrMM, amps, ab, bc, ca);
  const ds = gmrMM / 1000;
  spaced(Math.min(ab, bc, ca), 2 * ds);
  const sorted = [ab, bc, ca].sort((a, b) => a - b);
  if (sorted[2] > (sorted[0] + sorted[1]) * (1 + 1e-12))
    throw Error("ระยะทั้งสามสร้างรูปเรขาคณิตจริงไม่ได้");
  const D = geometricMean([ab, bc, ca]);
  const currents = [c(amps), polar(amps, -120), polar(amps, 120)];
  const sections = [
    [ds, ab, ca],
    [ds, bc, ab],
    [ds, ca, bc],
  ].map((dsList) => groupFlux(currents, dsList));
  const avg = mul(
    c(1 / 3),
    sections.reduce((sum, v) => add(sum, v.lambda), c(0)),
  );
  return { D, sections, avg, currents, ...lineLX(D, ds, hz) };
}
export function layout(
  width: number,
  x: number,
  h: number,
  gmrMM: number,
  amps: number,
  hz: number,
) {
  positive(width);
  atLeastZero(x, h);
  const ab = Math.hypot(x, h),
    bc = Math.hypot(width - x, h);
  return { ab, bc, ca: width, ...transposed(ab, bc, width, gmrMM, amps, hz) };
}
export function cluster(n: number, d: number, x: number): Position[] {
  const pts =
    n === 1
      ? [[0, 0]]
      : n === 2
        ? [
            [-0.5, 0],
            [0.5, 0],
          ]
        : n === 3
          ? [
              [-0.5, -1 / Math.sqrt(12)],
              [0.5, -1 / Math.sqrt(12)],
              [0, 1 / Math.sqrt(3)],
            ]
          : [
              [-0.5, -0.5],
              [0.5, -0.5],
              [0.5, 0.5],
              [-0.5, 0.5],
            ];
  return pts.map(([a, b]) => ({ x: x + a * d, y: b * d }));
}
export function bundle(
  n: number,
  gmrMM: number,
  d: number,
  spacing: number,
  hz: number,
) {
  count(n);
  positive(gmrMM, spacing, d);
  const ds = gmrMM / 1000;
  if (n > 1) spaced(d, 2 * ds);
  spaced(spacing, (n > 1 ? d : 0) + 2 * ds);
  const a = cluster(n, d, 0),
    b = cluster(n, d, spacing),
    cc = cluster(n, d, 2 * spacing);
  const sb = selfGmr(a, ds),
    D = geometricMean([spacing, spacing, 2 * spacing]);
  const actual = geometricMean([
    geometricMean(mutual(a, b)),
    geometricMean(mutual(b, cc)),
    geometricMean(mutual(cc, a)),
  ]);
  const exactPairs = lineLX(actual, sb, hz);
  return { a, sb, D, actual, exactPairs, ...lineLX(D, sb, hz) };
}
export function series(
  n: number,
  gmrMM: number,
  d: number,
  spacing: number,
  hz: number,
  rKm: number,
  km: number,
  amps: number,
  kv: number,
  mva: number,
) {
  positive(km);
  atLeastZero(amps, rKm);
  const z = bundle(n, gmrMM, d, spacing, hz),
    base = bases(kv, mva).ohm;
  const R = (km * rKm) / n,
    X = z.X * km,
    ohms = c(R, X),
    pu = c(R / base, X / base);
  const mw = (3 * amps ** 2 * R) / 1e6,
    mvar = (3 * amps ** 2 * X) / 1e6;
  finite(mw, mvar);
  return { z, ohms, pu, base, mw, mvar };
}
