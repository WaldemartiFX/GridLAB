import {
  type Complex as C,
  c,
  add,
  sub,
  mul,
  mag,
  finite,
  positive,
} from "../math/complex";
import {
  type Matrix,
  matrix,
  seq,
  times,
  apply,
  transpose,
  conditioned,
  distance,
  reduceBuses,
  norm,
  difference,
} from "../math/matrix";
import { type Grid, admittance, solveFlow, dcFlow } from "./powerFlow";

import { type Branch, branches, branchNames } from "./contingencyData";
const east: Branch[] = [
  [6, 7, 0.1],
  [6, 8, 0.08],
  [7, 8, 0.05],
  [7, 9, 0.04],
  [8, 9, 0.05],
];
const ties: Branch[] = [
  [4, 6, 0.05],
  [4, 7, 0.1],
  [5, 7, 0.04],
];
const scale = (a: C, t: number) => mul(a, c(t));
const line = ([m, n, x]: Branch) => ({
  i: m - 1,
  j: n - 1,
  x,
  r: 0,
  half: 0,
  tap: c(1),
  on: true,
});
function network(size: number, edges: readonly Branch[]): Grid {
  return {
    buses: seq(size).map((i) => ({
      kind: i === 0 ? "Slack" : "PQ",
      pd: 0,
      qd: 0,
      pg: 0,
      qg: 0,
      b: i === 1 ? -0.2 : i === 7 ? -0.4 : 0,
      v: 1,
    })),
    lines: edges.map(line),
  };
}
function index(k: number, n: number) {
  if (!Number.isInteger(k) || k < 0 || k >= n) throw Error("ไม่มีสายหรือบัสที่เลือก");
}
function ac(g: Grid) {
  const run = solveFlow(g, { tol: 1e-11 });
  if (!run.result) throw Error("AC ไม่ลู่เข้า · " + run.reason);
  return {
    ...run.result,
    v: run.final.v,
    err: run.final.err,
    iterations: run.iterations,
  };
}
function incidence(edges: readonly Branch[], n: number) {
  return matrix(edges.length, n, (i, j) =>
    c(+(edges[i][0] === j + 1) - +(edges[i][1] === j + 1)),
  );
}
export function compensate(Z: Matrix, V: C[], changes: readonly Branch[]) {
  const n = V.length;
  for (const [m, q, x] of changes) {
    index(m - 1, n);
    index(q - 1, n);
    finite(x);
    if (!x || m === q) throw Error("ตรวจขั้วและรีแอกแตนซ์ของสาขาที่เปลี่ยน");
  }
  const A = incidence(changes, n),
    ZA = times(Z, transpose(A)),
    loop = times(A, ZA),
    drop = apply(A, V);
  const loopScale = Math.max(
    norm(loop),
    ...changes.map(([, , x]) => Math.abs(x)),
  );
  changes.forEach(([, , x], i) => {
    loop[i][i] = add(loop[i][i], c(0, x));
  });
  if (norm(loop) < 1e-12 * loopScale)
    throw Error("อิมพีแดนซ์วงรอบใกล้ศูนย์ ตรวจการแยกเกาะและจุดอ้างอิง");
  const solve = conditioned(loop);
  const currents = solve.solve(drop).v;
  const delta = apply(ZA, currents).map((a) => scale(a, -1));
  const v = V.map((z, i) => add(z, delta[i]));
  return { loop, drop, currents, delta, v, condition: solve.condition };
}
export function switching(
  xa = 0.04,
  xb = 0.08,
  v4 = 0.985,
  asPrinted = false,
  remove = false,
) {
  positive(xa, xb, v4);
  const original = network(
    5,
    branches.filter((_, i) => i !== 3 && i !== 5),
  );
  const changes: Branch[] = [
    [2, 5, xa],
    [4, 5, xb],
  ];
  const closed = {
    ...original,
    lines: [...original.lines, ...changes.map(line)],
  };
  const before = admittance(remove ? closed : original),
    after = admittance(remove ? original : closed);
  // Only differences involving buses 2,4,5 enter AV. V1,V3 are supplementary.
  const base = [1, asPrinted ? 0.98 : 1, 1, v4, asPrinted ? 1 : 0.98].map((x) =>
    c(x),
  );
  const out = compensate(
    conditioned(before).inverse,
    base,
    changes.map(([i, j, x]) => [i, j, remove ? -x : x]),
  );
  return {
    ...out,
    base,
    error: distance(out.v, conditioned(after).solve(apply(before, base)).v),
  };
}
const fullGrid = (links: Branch[] = ties) =>
  network(9, [...branches, ...east, ...links]);
export function piecewise(xa = 0.05, xb = 0.1, xc = 0.04) {
  positive(xa, xb, xc);
  const links: Branch[] = [
    [4, 6, xa],
    [4, 7, xb],
    [5, 7, xc],
  ];
  const base = [
    [1, 0],
    [0.986301, -0.083834],
    [0.984789, -0.095108],
    [0.993653, -0.045583],
    [0.998498, -0.054795],
    [0.991467, -0.039757],
    [0.999943, 0.01064],
    [1, 0],
    [0.99382, -0.020792],
  ].map(([r, i]) => c(r, i));
  const Y = admittance(fullGrid(links));
  const westY = admittance(network(5, branches));
  const rhs = network(
    4,
    east.map(([a, b, x]) => [a - 5, b - 5, x]),
  );
  rhs.buses[1].b = 0;
  rhs.buses[2].b = -0.4;
  const eastY = admittance(rhs);
  const join = (l: Matrix, r: Matrix) =>
    matrix(9, 9, (i, j) =>
      i < 5 && j < 5 ? l[i][j] : i >= 5 && j >= 5 ? r[i - 5][j - 5] : c(0),
    );
  const isolated = join(westY, eastY);
  const Z = join(conditioned(westY).inverse, conditioned(eastY).inverse);
  const out = compensate(Z, base, links);
  return {
    ...out,
    base,
    error: distance(out.v, conditioned(Y).solve(apply(isolated, base)).v),
  };
}

// Table 14.4, using the *injection* column (rounded) of Table 14.5.
export function ward(count = 4, external = 100, tieX = 0.1) {
  if (!Number.isInteger(count) || count < 1 || count > 4)
    throw Error("ลดได้ทีละ 1 ถึง 4 บัสภายนอก");
  finite(external);
  positive(tieX);
  const Y = admittance(fullGrid([ties[0], [4, 7, tieX], ties[2]]));
  const I = [
    [1.74995, -0.25111],
    [-1.402114, 0.210339],
    [-0.989048, 0.290096],
    [-0.79543, 0.190238],
    [1.423215, -0.620698],
    [-0.99363, 0.218623],
    [1.488995, -0.330145],
    [0.674313, -0.63425],
    [-1.188155, 0.329855],
  ].map(([r, i], k) => scale(c(r, i), k >= 5 ? external / 100 : 1));
  const r = reduceBuses(
    Y,
    I,
    seq(count).map((i) => 9 - i),
  );
  const full = conditioned(Y);
  const block = r.ids.map((i) => r.ids.map((j) => full.inverse[i - 1][j - 1]));
  return {
    ...r,
    original: I,
    fullY: Y,
    error: distance(full.solve(I).v, r.all),
    zError: norm(difference(conditioned(r.Y).inverse, block)),
  };
}

export function fiveBus(load = 100, shift = 0, out: number[] = []) {
  positive(load);
  finite(shift);
  if (shift > 145) throw Error("กำลังที่ย้ายเกินการผลิตเดิมที่บัส 5");
  out.forEach((i) => index(i, 6));
  if (new Set(out).size !== out.length) throw Error("เลือกสายที่ปลดซ้ำกัน");
  const grid = network(5, branches);
  grid.buses.forEach((b, i) => {
    b.pd = ([0, 1.4, 1, 0.8, 0][i] * load) / 100;
    b.qd = ([0, 0.1, 0.2, 0.15, 0][i] * load) / 100;
  });
  Object.assign(grid.buses[4], { kind: "PV", pg: (145 - shift) / 100 });
  out.forEach((i) => (grid.lines[i].on = false));
  return grid;
}
export function islands(grid: Grid) {
  const seen = new Set([0]);
  for (let k = 1; k < grid.buses.length; k++)
    for (const { i, j, on } of grid.lines)
      if (on && (seen.has(i) || seen.has(j))) {
        seen.add(i);
        seen.add(j);
      }
  return seq(grid.buses.length)
    .filter((i) => !seen.has(i))
    .map((i) => i + 1);
}

export function factors() {
  const Z = conditioned(admittance(fiveBus())).inverse;
  const A = incidence(branches, 5);
  const K = times(A, Z).map((row, i) => row.map((z) => z.im / branches[i][2]));
  // H maps balanced terminal transfers to line currents. Open branch current is zero.
  const H = K.map((row) => branches.map(([m, n]) => row[m - 1] - row[n - 1]));
  const L = H.map((row, i) =>
    row.map((h, j) => {
      const den = 1 - H[j][j];
      if (Math.abs(den) < 1e-10)
        throw Error("LODF ไม่กำหนดเมื่อสายเป็นทางเชื่อมเพียงทางเดียว");
      return i === j ? -1 : h / den;
    }),
  );
  return { Z, K, L, H };
}
const distribution = factors();
export function effective(out: number[]) {
  if (out.length > 2) throw Error("รองรับการปลดพร้อมกันไม่เกินสองสาย");
  const lost = islands(fiveBus(100, 0, out));
  if (lost.length)
    throw Error(
      "เกิดเกาะไฟฟ้า (islanding) · บัส " +
        lost.join(" / ") +
        " แยกจาก Slack จึงใช้ LODF และ DC แบบอ้างอิงเดียวไม่ได้",
    );
  const { L } = distribution;
  const [a, b] = out;
  const denominator = out.length === 2 ? 1 - L[a][b] * L[b][a] : 1;
  if (Math.abs(denominator) < 1e-10) throw Error("ตัวหารของปัจจัยร่วมใกล้ศูนย์");
  const factors = L.map((row, i) =>
    out.map((k, j) => {
      if (out.includes(i)) return i === k ? -1 : 0;
      if (out.length === 1) return row[k];
      const h = out[1 - j];
      return (row[k] + row[h] * L[h][k]) / denominator;
    }),
  );
  return { denominator, factors };
}
export function evaluateCase(out: number[] = [3], load = 100, shift = 0) {
  const { denominator, factors } = effective(out);
  const { K } = distribution;
  const normal = fiveBus(load),
    modified = fiveBus(load, shift, out);
  const before = ac(normal),
    after = ac(modified);
  const dc0 = dcFlow(normal),
    dc = dcFlow(modified);
  const branch = branches.map(([m, n, x], k) => {
    const base = before.lines[k].series,
      actual = after.lines[k].series;
    const plus = (i: number) => K[i][0] - K[i][4];
    const gain = out.reduce((s, j, h) => s + factors[k][h] * plus(j), plus(k));
    const change = out.reduce(
      (s, j, h) => add(s, scale(before.lines[j].series, factors[k][h])),
      c(0),
    );
    const predicted = add(add(base, change), c((gain * shift) / 100));
    const dcPrediction =
      out.reduce((s, j, h) => s + factors[k][h] * dc0.mw[j], dc0.mw[k]) +
      gain * shift;
    return {
      m,
      n,
      x,
      k,
      on: !out.includes(k),
      base,
      actual,
      change,
      gain,
      predicted,
      dcPrediction,
      dc: dc.mw[k],
      mw: 100 * after.lines[k].from.re,
      mva: after.lines[k].mva,
    };
  });
  return {
    before,
    after,
    dc0,
    dc,
    branch,
    denominator,
    factors,
    K,
    dcError: Math.max(...branch.map((l) => Math.abs(l.dcPrediction - l.dc))),
  };
}
export function dcShift(k = 3, load = 100, shift = 45) {
  const run = evaluateCase([k], load, shift);
  const post = ac(fiveBus(load, 0, [k]));
  const lines = run.branch.map((l) => {
    const start = post.lines[l.k].from.re * 100,
      delta = l.gain * shift;
    return { ...l, start, delta, estimate: start + delta };
  });
  return { ...run, lines };
}
export function limits(
  run: ReturnType<typeof evaluateCase>,
  rating: number,
  minV = 0.95,
) {
  positive(rating, minV);
  const rows = run.branch
    .filter((l) => l.on)
    .map((l) => ({ ...l, loading: (100 * l.mva) / rating }))
    .sort((a, b) => b.loading - a.loading);
  const low = run.after.v.flatMap((v, i) =>
    mag(v) < minV - 1e-10 ? [i + 1] : [],
  );
  return {
    rows,
    worst: rows[0],
    over: rows.filter((l) => l.loading > 100 + 1e-8).length,
    low,
  };
}
export function screen(load = 100, rating = 125, shift = 0, minV = 0.95) {
  const base = limits(evaluateCase([], load, shift), rating, minV);
  const cases = branches
    .map((_, k) => {
      try {
        const run = evaluateCase([k], load, shift);
        const { worst, over, low } = limits(run, rating, minV);
        return {
          k,
          worst,
          over,
          low,
          vmin: run.after.vmin,
          dcMax: Math.max(...run.dc.mw.map(Math.abs)),
          err: run.after.err,
        };
      } catch (e) {
        throw Error(
          "ตรวจ N−1 ไม่ครบ · ปลด " +
            branchNames[k] +
            " · " +
            (e as Error).message,
        );
      }
    })
    .sort((a, b) => b.worst.loading - a.worst.loading);
  return {
    base,
    cases,
    violations: cases.filter((a) => a.over || a.low.length).length,
  };
}
export function relief(k = 3, load = 100, rating = 125, shift = 45) {
  const run = evaluateCase([k], load, shift);
  const summary = limits(run, rating);
  const samples = seq(25).map((i) => {
    const mw = 5 * i - 30;
    const report = ac(fiveBus(load, mw, [k]));
    const peak = Math.max(...report.lines.map((l) => l.mva));
    return {
      mw,
      peak,
      loading: (100 * peak) / rating,
      vmin: report.vmin,
      index: report.lines.findIndex((l) => l.mva === peak),
    };
  });
  return {
    run,
    summary,
    samples,
    best: samples.reduce((a, b) => (a.peak <= b.peak ? a : b)),
  };
}
