import {
  type Complex as C,
  c,
  polar,
  add,
  sub,
  mag,
  mul,
  conj,
  div,
  power,
  finite,
  positive,
} from "../math/complex";
import {
  type Matrix,
  apply,
  times,
  matrix,
  distance,
  conditioned,
} from "../math/matrix";

export const a = c(-0.5, Math.sqrt(3) / 2),
  a2 = conj(a);
const one = c(1);
export const A = [
  [one, one, one],
  [one, a2, a],
  [one, a, a2],
];
export const scale = (z: C, n: number) => mul(z, c(n));
export const inverseA = A.map((row) => row.map((z) => scale(conj(z), 1 / 3)));
function triple(x: C[]) {
  if (x.length !== 3) throw Error("ระบุเฟเซอร์ให้ครบสามค่า");
  x.forEach((z) => finite(z.re, z.im));
  return x;
}
function nonnegative(...xs: number[]) {
  finite(...xs);
  if (xs.some((x) => x < 0)) throw Error("ค่าที่กำหนดต้องไม่ติดลบ");
}
export const sum = (v: C[]) => v.reduce(add, c(0));
export const synth = (z: C[]) => apply(A, triple(z));
export const split = (v: C[]) => apply(inverseA, triple(v));
// Instantaneous phase samples from cosine-reference RMS phasors. Times in ms.
export function waveAt(z: C[], ms: number, period: number) {
  positive(period);
  finite(ms);
  const rotation = polar(Math.SQRT2, (360 * ms) / period);
  return triple(z).map((v) => mul(v, rotation).re);
}
export function componentSets(z: C[]) {
  triple(z);
  return z.map((x, k) => A.map((row) => mul(row[k], x)));
}
export const lineVoltage = (v: C[]) =>
  triple(v).map((z, i) => sub(z, v[(i + 1) % 3]));
export const lineCurrent = (w: C[]) =>
  triple(w).map((z, i) => sub(z, w[(i + 2) % 3]));
export function ratio(z: C[]) {
  triple(z);
  return mag(z[1]) <= 1e-12 * Math.max(1, ...z.map(mag))
    ? null
    : (100 * mag(z[2])) / mag(z[1]);
}
export function convertImpedance(Z: Matrix) {
  if (Z.length !== 3 || Z.some((r) => r.length !== 3))
    throw Error("ต้องใช้เมทริกซ์ 3 × 3");
  return times(inverseA, times(Z, A));
}
export function complexPower(volts: C[], amps: C[]) {
  const V = split(volts),
    I = split(amps);
  const byPhase = volts.map((v, i) => power(v, amps[i])),
    bySeq = V.map((v, i) => scale(power(v, I[i]), 3));
  return {
    byPhase,
    bySeq,
    total: sum(byPhase),
    error: mag(sub(sum(bySeq), sum(byPhase))),
  };
}
// Vca is the negative real axis, Vab lies above it. Inputs in volts.
export function floatingY(
  ab: number,
  bc: number,
  ca: number,
  R: number,
  X: number,
) {
  positive(ab, bc, ca, R);
  finite(X);
  if (Math.max(ab, bc, ca) * 2 >= ab + bc + ca)
    throw Error("ขนาดแรงดันสายต้องสร้างสามเหลี่ยมได้ ผลบวกสองด้านต้องมากกว่าด้านที่เหลือ");
  const re = (ab ** 2 + ca ** 2 - bc ** 2) / (2 * ca),
    im = Math.sqrt(ab ** 2 - re ** 2);
  const ll = [c(re, im), c(ca - re, -im), c(-ca)];
  const phase = ll.map((z, i) => scale(sub(z, ll[(i + 2) % 3]), 1 / 3)),
    Z = c(R, X),
    current = phase.map((v) => div(v, Z)),
    s = complexPower(phase, current),
    delta = sum(ll.map((v) => power(v, div(v, scale(Z, 3)))));
  return { ll, phase, current, s, delta, V: split(phase), I: split(current) };
}
export function loadPaths(
  mode: number,
  x: number,
  neutral: number,
  mutual: number,
  v: C[],
) {
  positive(x);
  nonnegative(neutral, mutual);
  triple(v);
  if (![0, 1, 2].includes(mode)) throw Error("เลือกการต่อ Y หรือ Δ");
  const delta = mode === 2;
  if (delta && mutual >= x)
    throw Error("วงจร Δ ในแล็บกำหนดให้ 0 ≤ Xm < X เพื่อให้รีแอกแตนซ์ลำดับบวกมากกว่าศูนย์");
  const x1 = delta ? (x - mutual) / 3 : x,
    x0 = mode === 0 ? x + 3 * neutral : null,
    loop = delta ? x + 2 * mutual : null;
  const currents = [x0, x1, x1].map((val, k) =>
    val === null ? c(0) : div(v[k], c(0, val)),
  );
  return {
    x0,
    x1,
    loop,
    currents,
    phase: synth(currents),
    neutral: scale(currents[0], 3),
  };
}
// All four reactances are in ohms per section. Current in A and voltage in V.
export function fourWire(
  aa: number,
  ab: number,
  nn: number,
  an: number,
  drop: C[],
) {
  positive(aa, nn);
  nonnegative(ab, an);
  triple(drop);
  if (aa <= ab || (aa + 2 * ab) * nn <= 3 * an ** 2)
    throw Error("ตรวจค่าเหนี่ยวนำร่วม ต้องมี Xaa > Xab และ (Xaa + 2Xab)Xnn > 3Xan²");
  const self = aa + nn - 2 * an,
    mutual = ab + nn - 2 * an,
    x0 = self + 2 * mutual,
    x1 = aa - ab,
    Z = matrix(3, 3, (i, j) => c(0, i === j ? self : mutual)),
    actual = conditioned(Z).solve(drop).v,
    voltage = split(drop),
    currents = voltage.map((z, i) => div(z, c(0, i ? x1 : x0))),
    phase = synth(currents);
  return {
    self,
    mutual,
    x0,
    x1,
    Z,
    voltage,
    currents,
    phase,
    neutral: scale(currents[0], -3),
    error: distance(phase, actual),
  };
}
// Section 11.7, unloaded machine, fault at phase a terminal. Positive I leaves the machine.
export function groundedMachine(
  E: number,
  x1: number,
  x2: number,
  xg0: number,
  xn: number,
) {
  positive(E, x1, x2, xg0);
  nonnegative(xn);
  const x0 = xg0 + 3 * xn,
    i = div(c(E), c(0, x0 + x1 + x2)),
    currents = [i, i, i],
    V = [x0, x1, x2].map((x, k) => sub(c(k === 1 ? E : 0), mul(c(0, x), i))),
    phase = synth(V),
    line = lineVoltage(phase);
  return { x0, currents, V, phase, line, amps: synth(currents) };
}
// Modes follow Fig. 11.17. Q is held at zero in the through-path test.
export function transformerZero(
  mode: number,
  leak: number,
  xp: number,
  xq: number,
  probe: number,
) {
  positive(leak);
  nonnegative(xp, xq, probe);
  if (![0, 1, 2, 3, 4].includes(mode)) throw Error("ไม่พบการต่อขดลวดนี้");
  const through = mode === 0,
    local = mode === 3,
    x = through ? leak + 3 * (xp + xq) : local ? leak + 3 * xp : null;
  const ip = x === null ? c(0) : div(c(probe), c(0, x));
  return { x, through, local, ip, iq: through ? ip : c(0) };
}
export function shift(z: C[], angle: number) {
  triple(z);
  finite(angle);
  if (mag(z[0]) > 1e-10) throw Error("แยกวงจรลำดับศูนย์ก่อนเลื่อนมุมข้าม Y–Δ");
  return [c(0), mul(z[1], polar(1, angle)), mul(z[2], polar(1, -angle))];
}
export function unequal(Z: C[], I: C[]) {
  triple(Z);
  triple(I);
  const phaseI = synth(I),
    phase = phaseI.map((v, k) => mul(v, Z[k])),
    z = convertImpedance(matrix(3, 3, (i, j) => (i === j ? Z[i] : c(0)))),
    drops = apply(z, I),
    off = Math.max(
      ...z.flatMap((row, i) => row.map((x, j) => (i === j ? 0 : mag(x)))),
    );
  return { z, off, phaseI, phase, drops, error: distance(phase, synth(drops)) };
}
// Figs 11.25 and 11.28, all EMFs suppressed for driving point tests.
// Each source zone is independent in the zero network. Both HV windings are Yg.
export function networks(
  length: number,
  xLine0: number,
  xng: number,
  xnm: number,
  groundG: boolean,
  groundM: boolean,
) {
  positive(length, xLine0);
  nonnegative(xng, xnm);
  const gen = 0.05 + (3 * xng) / (20 ** 2 / 300),
    motor = 0.05 * 1.5 * (13.2 / 13.8) ** 2 + (3 * xnm) / (13.8 ** 2 / 300),
    small = 0.05 * 3 * (13.2 / 13.8) ** 2,
    line = (length * 0.5) / (230 ** 2 / 300),
    zero = (length * xLine0) / (230 ** 2 / 300),
    t1 = 0.0857,
    t2 = 0.0915;
  const par = (x: number, y: number) => (x * y) / (x + y);
  const left = 0.2,
    right = par(0.2745, 0.549),
    span = t1 + line + t2,
    common = [0, t1, t1 + line, span].map((d) =>
      par(left + d, right + span - d),
    ),
    isolated = [
      groundG ? gen : null,
      par(t1, zero + t2),
      par(t1 + zero, t2),
      groundM ? motor : null,
    ];
  return {
    gen,
    motor,
    small,
    line,
    zero,
    t1,
    t2,
    left,
    right,
    common,
    isolated,
  };
}
export function recover(lines: C[], common: C) {
  triple(lines);
  if (mag(sum(lines)) > 1e-10 * Math.max(1, ...lines.map(mag)))
    throw Error("แรงดันสายรวมกันต้องเป็นศูนย์");
  return lines.map((z, i) =>
    add(common, scale(sub(z, lines[(i + 2) % 3]), 1 / 3)),
  );
}
