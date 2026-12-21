import {
  type Complex as C,
  c,
  mag,
  add,
  sub,
  mul,
  div,
  finite,
} from "./complex";
export type Matrix = C[][];
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const matrix = (
  rows: number,
  cols: number,
  fn: (i: number, j: number) => C = () => c(0),
): Matrix => seq(rows).map((i) => seq(cols).map((j) => fn(i, j)));
export const column = (a: C[]) => a.map((x) => [x]);
export const eye = (n: number) => matrix(n, n, (i, j) => c(+(i === j)));
function shape(a: Matrix) {
  const w = a[0]?.length;
  if (!w || a.some((row) => row.length !== w)) throw Error("มิติเมทริกซ์ไม่ถูกต้อง");
  for (const row of a) for (const v of row) finite(v.re, v.im);
  return w;
}
export function transpose(a: Matrix) {
  return matrix(shape(a), a.length, (i, j) => a[j][i]);
}
export function times(a: Matrix, b: Matrix) {
  const n = shape(a),
    m = shape(b);
  if (n !== b.length) throw Error("มิติเมทริกซ์คูณกันไม่ได้");
  return matrix(a.length, m, (i, j) =>
    a[i].reduce((s, v, k) => add(s, mul(v, b[k][j])), c(0)),
  );
}
export const apply = (a: Matrix, v: C[]) =>
  times(a, column(v)).map((r) => r[0]);
export const norm = (a: Matrix) =>
  Math.max(...a.map((row) => row.reduce((s, v) => s + mag(v), 0)));
export function difference(a: Matrix, b: Matrix) {
  if (a.length !== b.length || shape(a) !== shape(b))
    throw Error("มิติเมทริกซ์ไม่ตรงกัน");
  return matrix(a.length, a[0].length, (i, j) => sub(a[i][j], b[i][j]));
}
export const distance = (a: C[], b: C[]) =>
  norm(difference(column(a), column(b)));
function square(a: Matrix) {
  if (shape(a) !== a.length) throw Error("ต้องเป็นเมทริกซ์จัตุรัส");
  return a.length;
}
export function checkPivot(p: C, scale: number) {
  if (mag(p) <= 1e-12 * scale)
    throw Error("พิวอตเป็นศูนย์หรือเล็กเกินไป ตรวจภาวะเอกฐานหรือเปลี่ยนลำดับบัส");
}
export function triangular(a: Matrix, rhs: C[], lower: boolean) {
  const n = square(a),
    v: C[] = [],
    scale = norm(a);
  if (rhs.length !== n) throw Error("จำนวนสมการไม่ตรงกับเวกเตอร์");
  for (let h = 0; h < n; h++) {
    const i = lower ? h : n - 1 - h;
    let r = rhs[i];
    for (let k = 0; k < h; k++) {
      const j = lower ? k : n - 1 - k;
      r = sub(r, mul(a[i][j], v[j]));
    }
    checkPivot(a[i][i], scale);
    v[i] = div(r, a[i][i]);
  }
  return v;
}
// Crout convention: P Y = L U. Teaching mode preserves the source bus order.
export function factor(a: Matrix, pivot = true) {
  const n = square(a),
    scale = norm(a),
    perm = seq(n),
    L = matrix(n, n),
    U = a.map((r) => r.slice());
  const steps: { Y: Matrix; pivot: C }[] = [];
  for (let k = 0; k < n; k++) {
    let t = k;
    if (pivot)
      for (let j = k + 1; j < n; j++) if (mag(U[j][k]) > mag(U[t][k])) t = j;
    if (t !== k) {
      for (const grid of [U, L]) [grid[k], grid[t]] = [grid[t], grid[k]];
      [perm[k], perm[t]] = [perm[t], perm[k]];
    }
    const p = U[k][k];
    checkPivot(p, scale);
    for (let i = k; i < n; i++) L[i][k] = U[i][k];
    for (let j = k + 1; j < n; j++) U[k][j] = div(U[k][j], p);
    U[k][k] = c(1);
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++)
        U[i][j] = sub(U[i][j], mul(L[i][k], U[k][j]));
      U[i][k] = c(0);
    }
    if (!pivot) steps.push({ Y: U.map((row) => row.slice()), pivot: p });
  }
  function solve(rhs: C[]) {
    if (rhs.length !== n) throw Error("จำนวนบัสกับกระแสไม่ตรงกัน");
    const w = triangular(
        L,
        perm.map((i) => rhs[i]),
        true,
      ),
      v = triangular(U, w, false);
    return { w, v };
  }
  return { L, U, perm, steps, solve };
}
export function conditioned(a: Matrix) {
  const f = factor(a);
  // For small teaching networks evaluate κ∞ from unit-current solves.
  const inverse = transpose(eye(a.length).map((e) => f.solve(e).v));
  const condition = norm(a) * norm(inverse);
  if (!Number.isFinite(condition) || condition > 1e10)
    throw Error("เมทริกซ์เกือบเอกฐาน ค่า κ∞ สูงเกิน 10¹⁰ โปรดตรวจอิมพีแดนซ์และจุดอ้างอิง");
  return { ...f, inverse, condition };
}
export function elimination(a: Matrix, current: C[]) {
  const f = factor(a, false),
    { w, v } = f.solve(current),
    rhs = current.slice();
  const steps = [{ Y: a, rhs: rhs.slice(), pivot: null as C | null }];
  f.steps.forEach(({ Y, pivot }, k) => {
    rhs[k] = w[k];
    for (let i = k + 1; i < a.length; i++)
      rhs[i] = sub(rhs[i], mul(f.L[i][k], w[k]));
    steps.push({ Y, rhs: rhs.slice(), pivot });
  });
  return { steps, w, v };
}
export function symmetricSolve(f: ReturnType<typeof factor>, current: C[]) {
  if (
    f.perm.some((p, i) => p !== i) ||
    norm(
      difference(
        f.L,
        times(
          transpose(f.U),
          matrix(f.L.length, f.L.length, (i, j) =>
            i === j ? f.L[i][i] : c(0),
          ),
        ),
      ),
    ) >
      1e-10 * norm(f.L)
  )
    throw Error("การแยก UᵀDU ต้องใช้เมทริกซ์สมมาตรโดยไม่สลับแถว");
  const u = triangular(transpose(f.U), current, true);
  const w = u.map((val, i) => div(val, f.L[i][i]));
  return { u, w, v: triangular(f.U, w, false) };
}
// Eliminate one bus at a time, preserving the affine source term even for I_p ≠ 0.
export function reduceBuses(Y: Matrix, I: C[], remove: number[]) {
  const n = square(Y),
    scale = norm(Y);
  if (I.length !== n || !remove.length || remove.length >= n)
    throw Error("เลือกบัสที่จะลดรูปและเหลือบัสอย่างน้อยหนึ่งบัส");
  let ids = seq(n).map((i) => i + 1);
  const history: { Y: Matrix; I: C[]; ids: number[]; p: number }[] = [];
  for (const id of remove) {
    const p = ids.indexOf(id);
    if (p < 0) throw Error("บัสซ้ำหรือไม่มีบัสนี้");
    const pivot = Y[p][p];
    checkPivot(pivot, scale);
    history.push({ Y, I, ids, p });
    const keep = seq(ids.length).filter((i) => i !== p);
    const ratio = keep.map((i) => div(Y[i][p], pivot));
    I = keep.map((i, k) => sub(I[i], mul(ratio[k], I[p])));
    Y = matrix(keep.length, keep.length, (i, j) =>
      sub(Y[keep[i]][keep[j]], mul(ratio[i], Y[p][keep[j]])),
    );
    ids = keep.map((i) => ids[i]);
  }
  const v = conditioned(Y).solve(I).v;
  const all: C[] = [];
  ids.forEach((id, k) => (all[id - 1] = v[k]));
  for (const a of history.slice().reverse()) {
    const { p } = a;
    const r = a.Y[p].reduce(
      (sum, y, i) => (i === p ? sum : sub(sum, mul(y, all[a.ids[i] - 1]))),
      a.I[p],
    );
    all[a.ids[p] - 1] = div(r, a.Y[p][p]);
  }
  return { Y, I, v, ids, all, history };
}
