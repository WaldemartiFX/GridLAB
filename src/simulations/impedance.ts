import {
  type Complex as C,
  c,
  mag,
  add,
  sub,
  mul,
  div,
  power,
  positive,
  finite,
} from "../math/complex";
import {
  type Matrix,
  seq,
  eye,
  apply,
  difference,
  transpose,
  times,
  matrix,
  distance,
  norm,
  conditioned,
  factor,
} from "../math/matrix";
import {
  type Grid,
  type Branch,
  branch,
  fourBus,
  assemble,
  solveGrid,
} from "./admittance";

const neg = (v: C) => c(-v.re, -v.im);
const zero = c(0);
function node(n: number, b: number, min = 0) {
  if (!Number.isInteger(b) || b < min || b > n)
    throw Error("หมายเลขบัสอยู่นอกโครงข่าย");
}
function port(n: number, k: number, j: number) {
  node(n, k, 1);
  node(n, j);
  if (k === j) throw Error("เลือกบัสคนละหมายเลขสำหรับสองขั้ว");
  return seq(n).map((i) => c(+(i + 1 === k) - +(i + 1 === j)));
}
function safe(d: C, scale: number) {
  if (mag(d) <= 1e-11 * Math.max(1, scale))
    throw Error("ตัวหารใกล้ศูนย์ ตรวจเรโซแนนซ์หรือสาขาที่ตัดบัสออกจากจุดอ้างอิง");
}
const value = (u: C[], b: number) => (b ? u[b - 1] : zero);
const at = (Z: Matrix, i: number, j: number) =>
  i && j ? Z[i - 1][j - 1] : zero;
const drop = (v: C[], k: number, j: number) => sub(value(v, k), value(v, j));
const sumPower = (v: C[], i: C[]) =>
  v.reduce((s, x, k) => add(s, power(x, i[k])), zero);
export function inverseError(Y: Matrix, Z: Matrix) {
  return norm(difference(times(Y, Z), eye(Y.length)));
}
// General terminal k → j. The reference can be the second terminal.
export function thevenin(g: Grid, k: number, j: number, zb: C) {
  const a = assemble(g),
    s = solveGrid(a),
    Z = s.inverse,
    b = port(g.n, k, j);
  if (zb.re < 0) throw Error("ความต้านทานภายนอกต้องไม่ติดลบ");
  const h = apply(Z, b),
    zth = drop(h, k, j),
    voc = drop(s.v, k, j);
  const d = add(zth, zb);
  safe(d, mag(zth) + mag(zb));
  const ib = div(voc, d),
    delta = h.map((t) => neg(mul(t, ib))),
    v = s.v.map((u, i) => add(u, delta[i]));
  // Independent modified nodal solution including the port current as an unknown.
  const M = a.Y.map((r, i) => [...r, b[i]]);
  M.push([...b, neg(zb)]);
  const check = conditioned(M).solve([...a.I, zero]).v;
  const error = distance([...v, ib], check);
  const iNet = a.I.map((x, i) => sub(x, mul(b[i], ib)));
  const out = drop(v, k, j),
    load = power(out, ib);
  const balance = mag(sub(sub(sumPower(v, a.I), sumPower(v, iNet)), load));
  return {
    a,
    s,
    Z,
    b,
    h,
    zth,
    voc,
    d,
    ib,
    delta,
    v,
    out,
    load,
    error,
    balance,
  };
}
function extend(Z: Matrix, row: C[], d: C) {
  return [...Z.map((r, i) => [...r, row[i]]), [...row, d]];
}
// The last voltage is constrained to zero. No conjugation in the Schur complement.
function closePort(aug: Matrix) {
  const n = aug.length - 1,
    d = aug[n][n];
  safe(d, norm(aug));
  return matrix(n, n, (i, j) =>
    sub(aug[i][j], div(mul(aug[i][n], aug[n][j]), d)),
  );
}
export function updateZ(Z: Matrix, k: number, j: number, zb: C) {
  const n = Z.length;
  node(n, k);
  node(n + 1, j);
  if (j === k) throw Error("เลือกบัสคนละหมายเลขสำหรับสองขั้ว");
  if (mag(zb) < 1e-9) throw Error("กำหนดอิมพีแดนซ์สาขาที่ไม่เป็นศูนย์");
  const grow = j === n + 1;
  const kind = grow ? (k ? 2 : 1) : k && j ? 4 : 3;
  // Difference of columns. The fictitious port can be reversed without changing the update.
  const row = seq(n).map((i) =>
    grow ? at(Z, i + 1, k) : sub(at(Z, i + 1, k), at(Z, i + 1, j)),
  );
  const d = add(zb, grow ? value(row, k) : drop(row, k, j));
  const aug = extend(Z, row, d);
  const next = grow ? aug : closePort(aug);
  conditioned(next);
  return { kind, row, d, aug, next, grow };
}
export function modify(
  kind: number,
  k: number,
  j: number,
  zb: C,
  removeId = "d",
) {
  if (![1, 2, 3, 4, 5].includes(kind)) throw Error("เลือกกรณีเพิ่มหรือปลดสาขา");
  const g = fourBus(),
    a = assemble(g),
    s = solveGrid(a);
  const remove = kind === 5,
    grow = kind <= 2;
  const line = remove ? g.lines.find((e) => e.id === removeId) : undefined;
  if (remove && (!line || g.pair.includes(removeId)))
    throw Error("เลือกสาขาอิสระ a, d, e, f หรือ g สำหรับสาขาคู่ควบให้ใช้วิธีในหัวข้อ 8.7");
  const from = line ? line.from : kind === 1 ? 0 : k,
    to = line ? line.to : grow ? 5 : kind === 3 ? 0 : j;
  node(4, from, kind === 1 ? 0 : 1);
  if (kind === 4) node(4, j, 1);
  if (!remove && zb.re < 0) throw Error("กำหนด R ไม่ติดลบ");
  const used = line ? c(-line.r, -line.x) : zb;
  const result = updateZ(s.inverse, from, to, used);
  if (grow) {
    g.n++;
    g.sources.push({ amp: 0, angle: 0 });
  }
  if (line) line.on = false;
  else g.lines.push(branch("h", from, to, zb.im, zb.re));
  const b = assemble(g),
    direct = solveGrid(b),
    v = apply(result.next, b.I);
  return {
    ...result,
    g,
    from,
    to,
    used,
    selected: line?.id ?? "h",
    old: s.inverse,
    v,
    initial: s.v,
    remove,
    err: norm(difference(result.next, direct.inverse)),
    dv: distance(v, direct.v),
    residual: inverseError(b.Y, result.next),
  };
}

// Fig. 8.8 numbering differs from the four-bus network in Chapter 7.
export const x88 = [1.25, 0.25, 0.4, 1.25, 0.2, 0.125];
export function figure88(x = x88): Grid {
  if (x.length !== 6) throw Error("ต้องมีรีแอกแตนซ์ครบหกสาขา");
  positive(...x);
  return {
    n: 4,
    lines: [
      [1, 0],
      [1, 2],
      [2, 3],
      [3, 0],
      [3, 4],
      [2, 4],
    ].map(([p, q], i) => branch(String(i + 1), p, q, x[i])),
    sources: seq(4).map(() => ({ amp: 0, angle: 0 })),
    pair: ["2", "7"],
    xm: 0,
  };
}
// Re-stamp passive branches independently and compare at every insertion, even at one bus.
function directY(lines: Branch[], ids: number[]) {
  const y = matrix(ids.length, ids.length);
  for (const e of lines) {
    const i = ids.indexOf(e.from),
      j = ids.indexOf(e.to),
      z = div(c(1), c(e.r, e.x));
    if (i >= 0) y[i][i] = add(y[i][i], z);
    if (j >= 0) y[j][j] = add(y[j][j], z);
    if (i >= 0 && j >= 0) y[i][j] = y[j][i] = sub(y[i][j], z);
  }
  return y;
}
export function buildZ(x = x88, order = [1, 2, 3, 4, 5, 6]) {
  const g = figure88(x),
    ids: number[] = [],
    done: Branch[] = [];
  if (order.length !== 6 || new Set(order).size !== 6)
    throw Error("ลำดับต้องใช้ทั้งหกสาขาเพียงครั้งเดียว");
  let Z: Matrix = [];
  const steps = order.map((id) => {
    const e = g.lines[id - 1];
    if (!e) throw Error("ไม่พบสาขาที่เลือก");
    const index = (b: number) =>
      b === 0 ? 0 : ids.includes(b) ? ids.indexOf(b) + 1 : ids.length + 1;
    let k = index(e.from),
      j = index(e.to);
    if (k === ids.length + 1 && j === k)
      throw Error("สาขา " + id + " เชื่อมบัสใหม่สองบัส ต้องเริ่มจากจุดอ้างอิงหรือบัสที่มีแล้ว");
    if (k === ids.length + 1 || (!k && j <= ids.length)) [k, j] = [j, k];
    const result = updateZ(Z, k, j, c(e.r, e.x));
    if (result.grow) ids.push(index(e.from) === ids.length + 1 ? e.from : e.to);
    done.push(e);
    Z = result.next;
    const Y = directY(done, ids);
    return {
      ...result,
      edge: e,
      ids: ids.slice(),
      Y,
      err: norm(difference(conditioned(Y).inverse, Z)),
      residual: inverseError(Y, Z),
    };
  });
  const sorted = matrix(
    4,
    4,
    (i, j) => Z[ids.indexOf(i + 1)][ids.indexOf(j + 1)],
  );
  return { g, steps, sorted, err: Math.max(...steps.map((t) => t.err)) };
}
export function selectedColumns(
  k: number,
  j: number,
  x12 = 0.1,
  x23 = 0.0625,
  x20 = 5,
) {
  positive(x12, x23, x20);
  const g: Grid = {
    n: 5,
    lines: [
      branch("a", 4, 1, 0.05),
      branch("b", 1, 2, x12),
      branch("c", 2, 3, x23),
      branch("d", 3, 5, 0.05),
      branch("e", 2, 0, x20),
    ],
    sources: seq(5).map(() => ({ amp: 0, angle: 0 })),
    pair: ["a", "b"],
    xm: 0,
  };
  const e = port(5, k, j),
    { Y } = assemble(g),
    lu = factor(Y, false),
    { w, v } = lu.solve(e);
  const residual = distance(apply(Y, v), e);
  if (residual > 1e-9) throw Error("ผลคูณ Yz คลาดเคลื่อนสูงเกินเกณฑ์");
  return { g, Y, L: lu.L, U: lu.U, w, v, e, zth: drop(v, k, j), residual };
}
export function shiftReference(g: Grid, k: number) {
  node(g.n, k, 1);
  const a = assemble(g),
    s = solveGrid(a),
    Z = s.inverse;
  const C = matrix(g.n, g.n, (i, j) => c(i === k - 1 ? -1 : +(i === j)));
  const t = transpose(C),
    left = times(t, Z),
    next = times(left, C);
  const swap = (i: number) => (i === 0 ? k : i === k ? 0 : i);
  const ids = seq(g.n).map((i) => swap(i + 1));
  const I0 = neg(a.I.reduce(add, zero)),
    I = ids.map((i) => (i ? a.I[i - 1] : I0));
  const v = apply(t, s.v),
    oldPower = sumPower(s.v, a.I),
    newPower = sumPower(v, I);
  const mapped: Grid = {
    ...g,
    lines: g.lines.map((l) => ({ ...l, from: swap(l.from), to: swap(l.to) })),
  };
  const check = conditioned(assemble(mapped).Y);
  const dropError = Math.max(
    ...a.active.map((e) =>
      mag(sub(drop(s.v, e.from, e.to), drop(v, swap(e.from), swap(e.to)))),
    ),
  );
  return {
    Z,
    C,
    left,
    next,
    ids,
    I0,
    I,
    v,
    oldV: s.v,
    oldPower,
    newPower,
    dropError,
    dp: mag(sub(oldPower, newPower)),
    dv: distance(apply(next, I), v),
    err: norm(difference(next, check.inverse)),
  };
}
// Cases 5–8. For removal, both existing coupled voltage drops enter the current of a.
export function coupledZ(kind: number, xa = 0.25, xb = 0.25, xm = 0.15) {
  if (![5, 6, 7, 8].includes(kind)) throw Error("เลือกกรณี 5 ถึง 8");
  positive(xa, xb);
  finite(xm);
  if (Math.abs(xm) >= Math.sqrt(xa * xb))
    throw Error("ต้องมี Xm² < XaXb เพื่อให้บล็อกคู่ควบกลับได้");
  const g = figure88(x88.map((v, i) => (i === 1 ? xa : v))),
    a = c(0, xa),
    b = c(0, xb),
    m = c(0, xm);
  const end = kind === 5 ? 5 : kind === 6 ? 0 : 4;
  const altered: Grid = {
    ...g,
    n: end === 5 ? 5 : 4,
    lines: [...g.lines, branch("7", 1, end, xb)],
    xm,
    sources: end === 5 ? [...g.sources, { amp: 0, angle: 0 }] : g.sources,
  };
  const remove = kind === 8,
    initial = remove ? altered : g,
    final = remove ? g : altered;
  const Z = conditioned(assemble(initial).Y).inverse;
  const [ya, ym] = conditioned([
    [a, m],
    [m, b],
  ]).inverse[0];
  const u = remove ? mul(m, ya) : div(m, a),
    w = remove ? mul(m, ym) : zero;
  // m,n = 1,2 and p,k = 1,4 in the original numbering of Fig. 8.8.
  const linear = (v: C[]) =>
    sub(sub(v[0], mul(u, drop(v, 1, 2))), mul(w, drop(v, 1, 4)));
  const row = transpose(Z).map(linear);
  const extra = remove ? neg(add(b, mul(ya, mul(m, m)))) : sub(b, mul(u, m));
  const qq = add(linear(row), extra),
    aug = extend(Z, row, qq);
  const col = end === 4 ? row.map((v, i) => sub(v, Z[i][3])) : row;
  const d = end === 4 ? sub(add(qq, Z[3][3]), add(row[3], row[3])) : qq;
  const constrained = extend(Z, col, d);
  const next = end === 5 ? aug : closePort(constrained);
  const { Y } = assemble(final),
    check = conditioned(Y);
  return {
    initial,
    final,
    Z,
    row,
    qq,
    u,
    w,
    extra,
    aug,
    col,
    d,
    constrained,
    next,
    end,
    err: norm(difference(next, check.inverse)),
    residual: inverseError(Y, next),
  };
}
export function crossCheck(x: number[], kv: number, mva: number) {
  positive(kv, mva);
  const { g, sorted } = buildZ(x),
    { Y } = assemble(g);
  const path = x[4] + x[5],
    parallel = (path * x[2]) / (path + x[2]);
  const series = x[1] + parallel + x[3],
    z = (x[0] * series) / (x[0] + series);
  const base = kv ** 2 / mva;
  finite(base, z * base);
  const unit = conditioned(Y).solve(eye(4)[0]).v;
  const err = Math.max(
    mag(sub(unit[0], c(0, z))),
    mag(sub(sorted[0][0], c(0, z))),
  );
  return {
    g,
    sorted,
    path,
    parallel,
    series,
    z,
    base,
    ohm: z * base,
    unit,
    err,
  };
}
