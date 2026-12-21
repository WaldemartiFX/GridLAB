import {
  c,
  add,
  sub,
  div,
  mul,
  conj,
  mag,
  finite,
  positive,
  power,
  type Complex,
} from "../math/complex";
import {
  apply,
  conditioned,
  matrix,
  times,
  transpose,
  type Matrix,
} from "../math/matrix";
import { solveFlow, type Grid } from "./powerFlow";
import { pair, sum, dispatch, cost } from "./economics";
const base = 100;
const star = (a: Matrix) => a.map((row) => row.map(conj));
const inner = (v: Complex[], i: Complex[]) =>
  v.map((z, j) => power(z, i[j])).reduce(add, c(0));
// Tables 13.2–13.3. The tabulated charging susceptance is total, not per end.
export function lossNetwork(scale = 100, gen = 318, share = 44) {
  positive(scale, gen);
  if (!(share > 0 && share < 100))
    throw Error("สัดส่วนโหลดต้องอยู่ระหว่าง 0 ถึง 100%");
  const p3 = (((5 * scale) / 100) * share) / 100,
    p4 = (5 * scale) / 100 - p3;
  const grid: Grid = {
    buses: (["Slack", "PV", "PQ", "PQ"] as const).map((kind, i) => {
      const pd = [0, 0, p3, p4][i];
      return {
        kind,
        pd,
        qd: pd * (i === 2 ? 1.3634 / 2.2 : 1.7352 / 2.8),
        pg: i === 1 ? gen / base : 0,
        qg: 0,
        v: 1,
        b: 0,
      };
    }),
    lines: [
      [0, 3, 0.00744, 0.0372, 0.0775],
      [0, 2, 0.01008, 0.0504, 0.1025],
      [1, 2, 0.00744, 0.0372, 0.0775],
      [1, 3, 0.01272, 0.0636, 0.1275],
    ].map(([i, j, r, x, b]) => ({
      i,
      j,
      r,
      x,
      half: b / 2,
      tap: c(1),
      on: true,
    })),
  };
  const run = solveFlow(grid, { tol: 1e-11 });
  if (!run.result) throw Error("Power flow ไม่ลู่เข้า จึงยังคำนวณ B ไม่ได้");
  const { v, S } = run.final,
    Z = conditioned(run.Y).inverse;
  if (S[0].re <= 1e-8)
    throw Error("Slack ต้องจ่ายกำลังบวก ลดกำลังของ G2 หรือเพิ่มโหลด");
  const currents = S.map((s, i) => conj(div(s, v[i]))),
    id = add(currents[2], currents[3]);
  const d = currents.slice(2).map((z) => div(z, id)),
    z = Z[0];
  const den = add(mul(z[2], d[0]), mul(z[3], d[1]));
  if (mag(den) < 1e-10) throw Error("ตัวหารของ t ใกล้ศูนย์");
  const t = z.slice(0, 2).map((x) => div(x, den));
  const noLoad = div(mul(c(-1), v[0]), z[0]);
  const C1 = matrix(4, 3, (i, j) =>
    i < 2 ? c(+(i === j)) : j === 2 ? d[i - 2] : c(0),
  );
  const C2 = matrix(3, 3, (i, j) =>
    i < 2 ? c(+(i === j)) : mul(c(-1), t[j % 2]),
  );
  const C = times(C1, C2);
  const iNew = [currents[0], currents[1], noLoad],
    vNew = apply(transpose(star(C)), v);
  const iBack = apply(C, iNew),
    errI = Math.max(...iBack.map((x, i) => mag(sub(x, currents[i]))));
  const errS = mag(sub(inner(v, currents), inner(vNew, iNew)));
  const weights = [
    div(currents[0], c(S[0].re)),
    div(currents[1], c(S[1].re)),
    noLoad,
  ];
  const A = matrix(4, 3, (i, j) => mul(C[i][j], weights[j]));
  const R = Z.map((row) => row.map((x) => c(x.re)));
  const T = times(times(transpose(A), R), star(A));
  const B = T.map((row) => row.map((x) => x.re));
  const p = S.slice(0, 2).map((x) => base * x.re);
  return {
    Z,
    C1,
    C2,
    C,
    d,
    t,
    noLoad,
    currents,
    id,
    iNew,
    iBack,
    vNew,
    errI,
    errS,
    B,
    p,
    heat: run.result.heat,
    v,
    weights,
  };
}
// Augmented matrix in pu, last row/column contains half the linear terms (13.38).
export const bookB = [
  [8.383183, -0.049448, 0.375082],
  [-0.049448, 5.963568, 0.194971],
  [0.375082, 0.194971, 0.090121],
].map((row) => row.map((x) => x / 1000));
export function losses(x: number, y: number, B = bookB) {
  finite(x, y);
  if (x < 0 || y < 0 || B.length !== 3 || B.some((row) => row.length !== 3))
    throw Error("ตรวจขนาด B และกำลังผลิต");
  const p = [x / base, y / base, 1],
    bp = B.map((row) => sum(row.map((b, j) => b * p[j])));
  const mw = base * sum(bp.map((b, j) => b * p[j])),
    gradient = bp.slice(0, 2).map((z) => 2 * z);
  finite(mw, ...gradient);
  if (gradient.some((v) => 1 - v < 1e-9))
    throw Error("กำลังที่ส่งถึงโหลดส่วนเพิ่มต้องเป็นบวก");
  const factors = gradient.map((z) => 1 / (1 - z));
  return { mw, gradient, factors, delivered: x + y - mw };
}
export function localFactors(p1: number, p2: number, k1: number, k2: number) {
  finite(p1, p2, k1, k2);
  if (k1 < 0 || k2 < 0) throw Error("ค่าสูญเสียต้องไม่ติดลบ");
  const loss = losses(p1, p2, [
    [k1 * base, 0, 0],
    [0, k2 * base, 0],
    [0, 0, 0],
  ]);
  const marginal = pair.map((u, i) => cost(u, i ? p2 : p1).marginal);
  return {
    ...loss,
    marginal,
    price: marginal.map((v, i) => v * loss.factors[i]),
  };
}
export function economicLoss(demand: number, multiplier = 1, initial?: number) {
  positive(demand);
  finite(multiplier);
  if (multiplier < 0 || multiplier > 2) throw Error("ตัวคูณ B ต้องอยู่ในช่วง 0 ถึง 2");
  const B = bookB.map((row) => row.map((z) => z * multiplier));
  const lower = losses(100, 100, B).delivered,
    upper = losses(625, 625, B).delivered;
  if (demand < lower || demand > upper)
    throw Error(
      "ส่งถึงโหลดได้ " +
        lower.toFixed(3) +
        "–" +
        upper.toFixed(3) +
        " MW เมื่อรวมการสูญเสีย",
    );
  const evaluate = (x: number, y: number) => {
    const loss = losses(x, y, B),
      costs = [cost(pair[0], x), cost(pair[1], y)];
    const price = costs.map((u, i) => loss.factors[i] * u.marginal);
    const hourly = costs[0].hourly + costs[1].hourly;
    return {
      x,
      y,
      ...loss,
      costs,
      price,
      hourly,
      residual: demand - loss.delivered,
    };
  };
  // At fixed lambda the Lagrangian is strictly convex on the box.
  // Test its unconstrained minimizer and the minimum on each of four edges.
  function at(lambda: number) {
    const [a, b] = pair.map((u, i) => u.a + (2 * lambda * B[i][i]) / base);
    const h = (2 * lambda * B[0][1]) / base;
    const [u, v] = pair.map((g, i) => lambda * (1 - 2 * B[i][2]) - g.b);
    const det = a * b - h * h;
    if (!(det > 0)) throw Error("ระบบสมการจัดสรรกำลังเป็นเอกฐาน");
    const clamp = (x: number) => Math.max(100, Math.min(x, 625));
    const candidates = [
      [clamp((u * b - v * h) / det), clamp((a * v - h * u) / det)],
    ];
    for (const n of [100, 625])
      candidates.push([n, clamp((v - h * n) / b)], [clamp((u - h * n) / a), n]);
    // Check the signs of the gradient at active bounds to avoid cancellation in cost comparisons.
    const ok = (p: number, g: number) =>
      p === 100 ? g >= -1e-11 : p === 625 ? g <= 1e-11 : Math.abs(g) < 1e-10;
    const best = candidates.find(
      ([x, y]) => ok(x, a * x + h * y - u) && ok(y, b * y + h * x - v),
    );
    if (!best) throw Error("ไม่พบจุดที่ผ่านเงื่อนไขขอบ");
    return { lambda, ...evaluate(best[0], best[1]) };
  }
  let lo = Math.min(...evaluate(100, 100).price),
    hi = Math.max(...evaluate(625, 625).price);
  const seed = initial ?? dispatch(pair, Math.max(200, demand)).lambda;
  positive(seed);
  const history: ReturnType<typeof at>[] = [];
  for (let i = 0; i < 70; i++) {
    const r = at(i === 0 ? seed : (lo + hi) / 2);
    history.push(r);
    if (Math.abs(r.residual) < 1e-8) break;
    if (r.residual > 0) lo = Math.max(lo, r.lambda);
    else hi = Math.min(hi, r.lambda);
  }
  const result = history[history.length - 1];
  if (Math.abs(result.residual) >= 1e-8)
    throw Error("การหา λ ไม่ลู่เข้าภายใน 70 รอบ");
  let l = 100,
    h = 625;
  for (let i = 0; i < 50; i++) {
    const mid = (l + h) / 2;
    if (losses(mid, mid, B).delivered < demand) l = mid;
    else h = mid;
  }
  const equal = evaluate((l + h) / 2, (l + h) / 2);
  return { result, history, equal, saving: equal.hourly - result.hourly };
}
