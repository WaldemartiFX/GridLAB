export type Complex = { re: number; im: number };
export const rad = Math.PI / 180;
export function finite(...xs: number[]) {
  if (!xs.every(Number.isFinite)) throw Error("ต้องเป็นจำนวนจริงที่มีค่าจำกัด");
}
export function positive(...xs: number[]) {
  finite(...xs);
  if (xs.some((x) => x <= 0)) throw Error("ค่าฐาน ขนาด และความถี่ต้องมากกว่าศูนย์");
}
export function c(re: number, im = 0): Complex {
  finite(re, im);
  return { re, im };
}
export function polar(m: number, degrees: number) {
  if (m < 0) throw Error("ขนาดติดลบไม่ได้");
  return c(m * Math.cos(degrees * rad), m * Math.sin(degrees * rad));
}
export const mag = (a: Complex) => Math.hypot(a.re, a.im);
export const arg = (a: Complex) =>
  mag(a) ? Math.atan2(a.im, a.re) / rad : null;
export const conj = (a: Complex) => c(a.re, -a.im);
export const add = (a: Complex, b: Complex) => c(a.re + b.re, a.im + b.im);
export const sub = (a: Complex, b: Complex) => c(a.re - b.re, a.im - b.im);
export const mul = (a: Complex, b: Complex) =>
  c(a.re * b.re - a.im * b.im, a.im * b.re + a.re * b.im);
export function div(a: Complex, b: Complex) {
  const d = mag(b) ** 2;
  if (!d) throw Error("หารด้วยศูนย์ไม่ได้");
  finite(d);
  return mul(a, c(b.re / d, -b.im / d));
}
export const power = (v: Complex, i: Complex) => mul(v, conj(i));
