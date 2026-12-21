import {
  type Complex,
  c,
  add,
  sub,
  mul,
  div,
  mag,
  finite,
  polar,
  power,
} from "../math/complex";
import {
  type Matrix,
  seq,
  matrix,
  transpose,
  times,
  apply,
  conditioned,
  distance,
  norm,
  difference,
} from "../math/matrix";

export type Branch = {
  id: string;
  from: number;
  to: number;
  r: number;
  x: number;
  on: boolean;
};
export type Source = { amp: number; angle: number };
export type Grid = {
  n: number;
  lines: Branch[];
  sources: Source[];
  pair: [string, string];
  xm: number;
};
export const branch = (
  id: string,
  from: number,
  to: number,
  x: number,
  r = 0,
): Branch => ({ id, from, to, r, x, on: true });
export function fourBus(coupled = true, changed = false): Grid {
  return {
    n: 4,
    lines: [
      branch("a", 3, 0, 1.25),
      branch("b", 3, 2, 0.25),
      branch("c", 3, 1, 0.25),
      branch("d", 2, 1, 0.125),
      branch("e", 4, 2, 0.2),
      branch("f", 4, 1, 0.4),
      branch("g", 4, 0, 1.25),
    ],
    sources: [
      { amp: 0, angle: 0 },
      { amp: 0, angle: 0 },
      { amp: 1, angle: -90 },
      changed ? { amp: 0.6, angle: -120 } : { amp: 0.68, angle: -135 },
    ],
    pair: ["b", "c"],
    xm: coupled ? 0.15 : 0,
  };
}
// Synthesize an uncoupled equivalent of a reciprocal terminal matrix.
// Port shunts are row sums. Negative equivalent elements are allowed.
export function equivalentLinks(Y: Matrix) {
  const result: { from: number; to: number; y: Complex }[] = [];
  Y.forEach((row, i) => {
    const link = (to: number, y: Complex) => {
      if (mag(y) > 1e-12) result.push({ from: i + 1, to, y });
    };
    link(0, row.reduce(add, c(0)));
    for (let j = i + 1; j < row.length; j++) link(j + 1, sub(c(0), row[j]));
  });
  return result;
}
export function norton(emf: Complex, z: Complex) {
  return { current: div(emf, z), shunt: div(c(1), z) };
}
export function reverseBranch(g: Grid, id: string): Grid {
  return {
    ...g,
    lines: g.lines.map((e) =>
      e.id === id ? { ...e, from: e.to, to: e.from } : e,
    ),
    xm: g.pair.includes(id) ? -g.xm : g.xm,
  };
}
function checkPair(a: Branch, b: Branch, xm: number) {
  if (a.id === b.id) throw Error("เลือกสาขาคู่ควบคนละสาขา");
  if (
    xm !== 0 &&
    (a.x <= 0 || b.x <= 0 || Math.abs(xm) >= Math.sqrt(a.x * b.x))
  )
    throw Error("คู่ควบต้องมี Xa และ Xb เป็นบวก และ |Xm| < √(XaXb)");
}
export function coupling(xa: number, xb: number, xm: number, shared = true) {
  finite(xa, xb, xm);
  if (xa <= 0 || xb <= 0) throw Error("รีแอกแตนซ์ตัวเองต้องเป็นบวก");
  checkPair(branch("a", 1, 2, xa), branch("b", 3, 4, xb), xm);
  const z = [
      [c(0, xa), c(0, xm)],
      [c(0, xm), c(0, xb)],
    ],
    y = conditioned(z).inverse;
  // Shared dotted terminal 3, or four distinct terminals m,n,p,q.
  const a = (
    shared
      ? [
          [-1, 0, 1],
          [0, -1, 1],
        ]
      : [
          [1, -1, 0, 0],
          [0, 0, 1, -1],
        ]
  ).map((row) => row.map((v) => c(v)));
  const Y = times(transpose(a), times(y, a));
  return { z, y, a, Y, k: xm / Math.sqrt(xa * xb) };
}
export function lattice(
  xa: number,
  xb: number,
  xm: number,
  shared: boolean,
  v: Complex[],
) {
  const pair = coupling(xa, xb, xm, shared),
    [[ya, ym], [, yb]] = pair.y;
  const minus = mul(c(-1), ym);
  const edges: [number, number, Complex][] = shared
    ? [
        [0, 1, minus],
        [0, 2, add(ya, ym)],
        [1, 2, add(yb, ym)],
      ]
    : [
        [0, 1, ya],
        [2, 3, yb],
        [0, 2, minus],
        [1, 3, minus],
        [0, 3, ym],
        [1, 2, ym],
      ];
  const direct = apply(transpose(pair.a), apply(pair.y, apply(pair.a, v)));
  const eq = v.map(() => c(0));
  for (const [i, j, y] of edges) {
    const flow = mul(y, sub(v[i], v[j]));
    eq[i] = add(eq[i], flow);
    eq[j] = sub(eq[j], flow);
  }
  return { ...pair, edges, direct, eq, error: distance(direct, eq) };
}
export function assemble(g: Grid) {
  const { n, lines, sources, pair, xm } = g;
  finite(xm);
  if (
    !Number.isInteger(n) ||
    n < 2 ||
    n > 6 ||
    sources.length !== n ||
    lines.length > 12 ||
    new Set(lines.map((e) => e.id)).size !== lines.length
  )
    throw Error("ตรวจจำนวนบัส กระแสฉีด และชื่อสาขา");
  for (const e of lines) {
    finite(e.r, e.x);
    if (
      e.r < 0 ||
      [e.from, e.to].some((i) => !Number.isInteger(i) || i < 0 || i > n) ||
      e.from === e.to
    )
      throw Error("ตรวจปลายสาขา " + e.id + " ให้เป็นคนละบัสและ R ≥ 0");
    if (e.on && mag(c(e.r, e.x)) < 1e-9)
      throw Error("สาขา " + e.id + " มี Z ใกล้ศูนย์ ปรับ R หรือ X หรือปลดสาขา");
  }
  const active = lines.filter((e) => e.on),
    m = active.length;
  if (!m) throw Error("ไม่มีสาขาที่ต่ออยู่ ลองต่อสาขากลับ");
  const A = matrix(m, n, (i, j) =>
    c(+(active[i].from === j + 1) - +(active[i].to === j + 1)),
  );
  const Z = matrix(m, m, (i, j) =>
    i === j ? c(active[i].r, active[i].x) : c(0),
  );
  const [a, b] = pair.map((key) => active.findIndex((e) => e.id === key));
  if (xm !== 0) {
    if (
      pair[0] === pair[1] ||
      pair.some((key) => !lines.some((e) => e.id === key))
    )
      throw Error("เลือกสาขาคู่ควบสองสาขาที่ต่างกัน");
    if (a >= 0 && b >= 0) {
      checkPair(active[a], active[b], xm);
      Z[a][b] = Z[b][a] = c(0, xm);
    }
  }
  const Ypr = conditioned(Z).inverse,
    At = transpose(A),
    left = times(At, Ypr),
    Y = times(left, A);
  const I = sources.map((s) => polar(s.amp, s.angle));
  const seen = new Set([0]);
  for (let pass = 0; pass < n; pass++)
    for (const e of active)
      if (seen.has(e.from) || seen.has(e.to)) {
        seen.add(e.from);
        seen.add(e.to);
      }
  const floating = seq(n)
    .map((i) => i + 1)
    .filter((i) => !seen.has(i));
  return { A, Z, Ypr, left, Y, I, active, floating };
}
export type Assembly = ReturnType<typeof assemble>;
export function solveGrid(model: Assembly) {
  const { Y, A, Ypr, I, floating } = model;
  if (floating.length)
    throw Error(
      "บัส " + floating.join(" · ") + " ไม่มีเส้นทางถึงบัสอ้างอิง 0 จึงหาแรงดันสัมบูรณ์ไม่ได้",
    );
  const { solve, condition, inverse } = conditioned(Y);
  const { v } = solve(I),
    drop = apply(A, v),
    flow = apply(Ypr, drop),
    returned = apply(transpose(A), flow);
  const residual = distance(returned, I);
  const relative =
    residual /
    (norm(Y) * Math.max(...v.map(mag)) + Math.max(...I.map(mag)) || 1);
  if (relative > 1e-10) throw Error("ค่าคลาดเคลื่อนสัมพัทธ์สูงเกินเกณฑ์ ตรวจพารามิเตอร์");
  const S = v.map((u, i) => power(u, I[i])),
    loss = drop.map((u, i) => power(u, flow[i]));
  const supplied = S.reduce(add, c(0)),
    absorbed = loss.reduce(add, c(0));
  return {
    v,
    drop,
    flow,
    S,
    loss,
    supplied,
    absorbed,
    condition,
    inverse,
    residual,
    relative,
    balance: mag(sub(supplied, absorbed)),
  };
}
// Contributions to a particular entry, including the two cross terms of a coupled block.
export function terms(a: Assembly, i: number, j: number) {
  return a.active.flatMap((row, k) =>
    a.active.flatMap((col, l) => {
      const value = mul(mul(a.A[k][i], a.Ypr[k][l]), a.A[l][j]);
      return mag(value) > 0
        ? [{ name: row.id === col.id ? row.id : row.id + "·" + col.id, value }]
        : [];
    }),
  );
}
// Stamp by primitive group rather than by bus. A coupled pair enters in one step.
export function stamps(a: Assembly) {
  const done = new Set<number>(),
    n = a.Y.length;
  let Y = matrix(n, n);
  const steps: { label: string; Y: Matrix; delta: Matrix }[] = [];
  a.active.forEach((e, k) => {
    if (done.has(k)) return;
    const group = seq(a.active.length).filter((j) => mag(a.Ypr[k][j]) > 0);
    group.forEach((j) => done.add(j));
    const delta = matrix(n, n, (i, j) =>
      group.reduce(
        (sum, u) =>
          group.reduce(
            (s, w) => add(s, mul(mul(a.A[u][i], a.Ypr[u][w]), a.A[w][j])),
            sum,
          ),
        c(0),
      ),
    );
    Y = matrix(n, n, (i, j) => add(Y[i][j], delta[i][j]));
    steps.push({ label: group.map((j) => a.active[j].id).join("+"), Y, delta });
  });
  return steps;
}
export function modification(before: Assembly, after: Assembly) {
  const delta = difference(after.Y, before.Y);
  const first = stamps(before).at(-1)!.Y,
    last = stamps(after).at(-1)!.Y;
  return {
    delta,
    error: norm(difference(delta, difference(last, first))),
    count: delta.flat().filter((x) => mag(x) > 1e-11).length,
  };
}

export type Edge = [number, number];
export function orderGraph(
  n: number,
  edges: Edge[],
  greedy: boolean,
  first = 0,
) {
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    n > 100 ||
    !Number.isInteger(first) ||
    first < 0 ||
    first > n
  )
    throw Error("จำนวนบัสหรือลำดับเริ่มไม่ถูกต้อง");
  const active = seq(n).map((i) => i + 1),
    adj = seq(n + 1).map(() => new Set<number>());
  function join([i, j]: Edge) {
    if (!active.includes(i) || !active.includes(j) || i === j)
      throw Error("สาขาในกราฟไม่ถูกต้อง");
    adj[i].add(j);
    adj[j].add(i);
  }
  edges.forEach(join);
  const nnz = n + active.reduce((s, i) => s + adj[i].size, 0);
  function fill(i: number) {
    const peers = [...adj[i]].filter((j) => active.includes(j));
    const extra: Edge[] = [];
    peers.forEach((a, k) =>
      peers.slice(k + 1).forEach((b) => {
        if (!adj[a].has(b)) extra.push([a, b]);
      }),
    );
    return { i, degree: peers.length, extra };
  }
  const steps = [];
  let count = 0;
  while (active.length) {
    const list = active.map(fill);
    if (greedy)
      list.sort(
        (a, b) =>
          a.degree - b.degree || a.extra.length - b.extra.length || a.i - b.i,
      );
    const s = active.length === n && first ? fill(first) : list[0];
    count += s.extra.length;
    const remaining = active.filter((j) => j !== s.i);
    const prior: Edge[] = remaining.flatMap((j) =>
      remaining
        .filter((k) => k > j && adj[j].has(k))
        .map((k) => [j, k] as Edge),
    );
    steps.push({ ...s, remaining, prior, count });
    active.splice(active.indexOf(s.i), 1);
    s.extra.forEach(join);
  }
  return { steps, count, nnz, order: steps.map((s) => s.i) };
}
