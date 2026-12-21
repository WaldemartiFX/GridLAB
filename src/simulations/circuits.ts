import {
  add,
  c,
  div,
  finite,
  polar,
  positive,
  power,
  rad,
  sub,
  type Complex,
} from "../math/complex";
export function branch(va: Complex, vb: Complex, z: Complex) {
  const drop = sub(va, vb),
    current = div(drop, z);
  return { drop, current, absorbed: power(drop, current) };
}
// Positive current enters the load. theta = phase voltage angle minus phase current angle.
export function load(
  volts: number,
  amps: number,
  theta: number,
  three: boolean,
) {
  positive(volts);
  finite(amps, theta);
  if (amps < 0 || Math.abs(theta) > 180) throw Error("ตรวจขนาดกระแสและมุม");
  const { re: p, im: q } = power(
    c(volts * (three ? Math.sqrt(3) : 1)),
    polar(amps, -theta),
  );
  const s = Math.hypot(p, q);
  finite(s);
  return { p, q, s, pf: s ? Math.abs(p) / s : null };
}
export function compensation(p: number, q: number, target: number) {
  positive(p, target);
  finite(q);
  if (target > 1 || q < 0) throw Error("ใช้กับโหลดเหนี่ยวนำและ 0 < PF ≤ 1");
  const kvar = (q - p * Math.tan(Math.acos(target))) / 1000;
  finite(kvar);
  return kvar;
}
// kV line-line and MVA three-phase give ohms and kA.
export function bases(kV: number, mva: number) {
  positive(kV, mva);
  const ohm = kV ** 2 / mva,
    amps = (mva * 1000) / (Math.sqrt(3) * kV);
  positive(ohm, amps);
  return { ohm, amps };
}
export function rebase(
  pu: number,
  oldKV: number,
  oldMVA: number,
  kV: number,
  mva: number,
) {
  finite(pu);
  const actual = pu * bases(oldKV, oldMVA).ohm;
  const next = actual / bases(kV, mva).ohm;
  finite(actual, next);
  return { actual, next };
}
// Two independent node voltages, passive conductances and real current injections.
export function nodes(a: number, b: number, g: number, i: number, j: number) {
  finite(a, b, g, i, j);
  if (Math.min(a, b, g) < 0) throw Error("ค่าความนำต้องไม่ติดลบ");
  const det = a * b + (a + b) * g;
  if (det === 0) throw Error("Ybus เป็นเอกฐาน ตรวจทางเชื่อมของทุกโหนดไปยังจุดอ้างอิง");
  const v1 = ((b + g) * i + g * j) / det,
    v2 = ((a + g) * j + g * i) / det;
  const flow = g * (v1 - v2);
  finite(det, v1, v2, flow);
  return { v1, v2, flow, det };
}
export function transformer(
  n1: number,
  n2: number,
  v1: number,
  i1: number,
  theta = 0,
) {
  positive(n1, n2, v1);
  finite(i1);
  if (![n1, n2].every(Number.isInteger) || i1 < 0)
    throw Error("จำนวนรอบต้องเป็นจำนวนเต็มและกระแส RMS ไม่ติดลบ");
  const ratio = n2 / n1,
    v2 = v1 * ratio,
    i2 = i1 / ratio;
  finite(ratio, v2, i2);
  const { p, q, s } = load(v1, i1, theta, false);
  const z2 = i2 ? v2 / i2 : null,
    zin = i1 ? v1 / i1 : null;
  finite(z2 ?? 0, zin ?? 0);
  return { ratio, v2, i2, p, q, s, z2, zin };
}
export function generator(e: number, v: number, x: number, delta: number) {
  positive(e, v, x);
  finite(delta);
  const max = (e * v) / x,
    p = max * Math.sin(delta * rad),
    cross = max * Math.cos(delta * rad);
  const qr = cross - (v * v) / x,
    qs = (e * e) / x - cross;
  const current = div(sub(polar(e, delta), c(v)), c(0, x));
  finite(p, qr, qs, max);
  return { max, p, qr, qs, current };
}

// Instantaneous power by direct summation over the equivalent Y phases.
// alpha is the electrical angle of phase A, in radians.
export function instantaneous(
  volts: number,
  amps: number,
  theta: number,
  three: boolean,
  alpha: number,
) {
  const { s } = load(volts, amps, theta, three);
  finite(alpha);
  const n = three ? 3 : 1;
  const phase = Array.from({ length: n }, (_, k) => {
    const x = alpha - (k * 2 * Math.PI) / 3;
    return ((2 * s) / n) * Math.cos(x) * Math.cos(x - theta * rad);
  });
  return { phase, total: phase.reduce((sum, p) => sum + p, 0) };
}
