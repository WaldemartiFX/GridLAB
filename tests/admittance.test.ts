import { expect, it } from "vitest";
import {
  type Complex,
  c,
  sub,
  add,
  mag,
  polar,
  arg,
} from "../src/math/complex";
import {
  type Matrix,
  apply,
  times,
  difference,
  norm,
  distance,
  conditioned,
  factor,
  transpose,
  elimination,
  symmetricSolve,
  reduceBuses,
  eye,
} from "../src/math/matrix";
import {
  fourBus,
  assemble,
  solveGrid,
  branch,
  coupling,
  lattice,
  modification,
  orderGraph,
  terms,
  stamps,
  norton,
  equivalentLinks,
  reverseBranch,
  type Edge,
  type Grid,
} from "../src/simulations/admittance";
const original = fourBus(),
  a = assemble(original),
  plain = assemble(fourBus(false)),
  s = solveGrid(a);
const close = (x: number, y: number, tol = 1e-11) =>
  expect(Math.abs(x - y)).toBeLessThanOrEqual(tol);
function matrixClose(x: Matrix, y: Matrix, tol = 1e-11) {
  close(norm(difference(x, y)), 0, tol);
}
const j = (a: number[][]) => a.map((row) => row.map((x) => c(0, x)));
const un = j([
  [-14.5, 8, 4, 2.5],
  [8, -17, 4, 5],
  [4, 4, -8.8, 0],
  [2.5, 5, 0, -8.3],
]);
const coupled = j([
  [-16.75, 11.75, 2.5, 2.5],
  [11.75, -19.25, 2.5, 5],
  [2.5, 2.5, -5.8, 0],
  [2.5, 5, 0, -8.3],
]);
function polarClose(v: Complex[], targets: number[][], tol = 3e-5) {
  targets.forEach(([m, t], i) => {
    close(mag(v[i]), m, tol);
    close(arg(v[i])!, t, 0.00025);
  });
}
it("7.1 · source transformation and seven passive stamps", () => {
  for (const [i, e] of [
    [2, c(1.25)],
    [3, polar(0.85, -45)],
  ] as const) {
    const z = norton(e, c(0, 1.25));
    close(mag(sub(z.current, a.I[i])), 0);
    close(z.shunt.im, -0.8);
  }
  matrixClose(plain.Y, un);
  matrixClose(stamps(plain).at(-1)!.Y, un);
  expect(stamps(plain)).toHaveLength(7);
  expect(terms(plain, 0, 1).map((t) => t.name)).toEqual(["d"]);
});
it("7.2 · mutual inverse and shared node", () => {
  const z = coupling(0.25, 0.25, 0.15);
  matrixClose(
    z.y,
    j([
      [-6.25, 3.75],
      [3.75, -6.25],
    ]),
  );
  matrixClose(
    z.Y,
    j([
      [-6.25, 3.75, 2.5],
      [3.75, -6.25, 2.5],
      [2.5, 2.5, -5],
    ]),
  );
  matrixClose(times(z.z, z.y), eye(2));
  close(coupling(0.25, 0.25, -0.15).Y[2][2].im, -20);
});
it("7.3 · independent lattice KCL for three or four terminals and both signs", () => {
  for (const shared of [true, false])
    for (const xm of [-0.15, 0, 0.15]) {
      const z = lattice(
        0.25,
        0.35,
        xm,
        shared,
        [polar(0.95, -10), polar(0.9, -20), c(1), c(0.25, -0.1)].slice(
          0,
          shared ? 3 : 4,
        ),
      );
      close(z.error, 0);
      close(mag(z.direct.reduce(add, c(0))), 0);
    }
  matrixClose(a.Y, coupled);
  matrixClose(stamps(a).at(-1)!.Y, coupled);
  expect(stamps(a)).toHaveLength(6);
  close(
    terms(a, 0, 1)
      .map((t) => t.value)
      .reduce(add, c(0)).im,
    11.75,
  );
});
it("7.4 · remove coupling or open just one member", () => {
  const x = modification(a, plain);
  matrixClose(x.delta, difference(un, coupled));
  close(x.error, 0);
  expect(x.count).toBe(9);
  const g = fourBus();
  g.lines[1].on = false;
  const h = assemble(g);
  g.xm = 0;
  matrixClose(h.Y, assemble(g).Y);
  close(h.Y[2][2].im, -4.8);
  const w = fourBus(false);
  w.lines[3].on = false;
  const d = modification(plain, assemble(w));
  expect(d.count).toBe(4);
  close(d.delta[0][1].im, -8);
});
it("7.5 · reduced incidence and A transpose times Ypr", () => {
  expect(a.A.map((r) => r.map((x) => x.re))).toEqual([
    [0, 0, 1, 0],
    [0, -1, 1, 0],
    [-1, 0, 1, 0],
    [-1, 1, 0, 0],
    [0, -1, 0, 1],
    [-1, 0, 0, 1],
    [0, 0, 0, 1],
  ]);
  matrixClose(
    a.left,
    j([
      [0, -3.75, 6.25, 8, 0, 2.5, 0],
      [0, 6.25, -3.75, -8, 5, 0, 0],
      [-0.8, -2.5, -2.5, 0, 0, 0, 0],
      [0, 0, 0, 0, -5, -2.5, -0.8],
    ]),
  );
  matrixClose(times(a.left, a.A), coupled);
  for (const l of original.lines) {
    const rev = assemble(reverseBranch(original, l.id));
    matrixClose(rev.Y, coupled);
    close(distance(s.v, solveGrid(rev).v), 0);
  }
});
const answer = [
  [0.96903, -18.4189],
  [0.96734, -18.6028],
  [0.99964, -15.3718],
  [0.94866, -20.7466],
];
it("7.6 · full inverse, voltages and residual", () => {
  const expected = j([
    [0.73128, 0.6914, 0.61323, 0.63677],
    [0.6914, 0.71966, 0.60822, 0.64178],
    [0.61323, 0.60822, 0.6989, 0.5511],
    [0.63677, 0.64178, 0.5511, 0.6989],
  ]);
  matrixClose(s.inverse, expected, 2e-5);
  matrixClose(times(a.Y, s.inverse), eye(4));
  polarClose(s.v, answer);
  close(distance(apply(s.inverse, a.I), s.v), 0);
  close(s.residual, 0);
  close(s.balance, 0);
});
it("7.7 · normalized forward steps and back substitution", () => {
  const { steps, v } = elimination(a.Y, a.I);
  [16.75, 11.00746, 3.78305, 1.43082].forEach((p, i) =>
    close(steps[i + 1].pivot!.im, -p, 0.000006),
  );
  close(steps[1].Y[1][2].im, 4.25373, 0.000006);
  close(steps[1].Y[2][3].im, 0.37313, 0.000006);
  close(steps[2].Y[2][3].im, 2.98305, 0.000006);
  close(mag(steps[3].rhs[3]), 1.35738, 0.00001);
  for (const st of steps) close(distance(apply(st.Y, v), st.rhs), 0);
  polarClose(v, answer);
});
it("7.8 · nonsequential Kron reduction, reconstruction and order invariance", () => {
  const z = reduceBuses(a.Y, a.I, [2]);
  expect(z.ids).toEqual([1, 3, 4]);
  const expected = j([
    [-9.57792, 4.02597, 5.55195],
    [4.02597, -5.47532, 0.64935],
    [5.55195, 0.64935, -7.0013],
  ]);
  matrixClose(z.Y, expected, 1.5e-5);
  const both = reduceBuses(a.Y, a.I, [2, 1]);
  matrixClose(both.Y, reduceBuses(a.Y, a.I, [1, 2]).Y);
  close(both.Y[0][1].im, 2.98305, 0.000006);
  for (const ids of [[2], [1, 2], [1, 4], [2, 1, 3], [4, 3, 2]])
    close(distance(reduceBuses(a.Y, a.I, ids).all, s.v), 0);
  const gen = reduceBuses(a.Y, a.I, [3]);
  close(gen.I[0].im, -2.5 / 5.8);
  close(gen.I[1].im, -2.5 / 5.8);
  close(distance(gen.all, s.v), 0);
});

it("reconstructs the terminal matrix from the displayed equivalent shunts and series links", () => {
  for (const r of [0, 0.02]) {
    const g = fourBus();
    g.lines[3].r = r;
    const { Y, I } = assemble(g);
    for (const ids of [[2], [2, 1], [3], [4, 1, 2]]) {
      const z = reduceBuses(Y, I, ids);
      const links = equivalentLinks(z.Y);
      const rebuilt = z.Y.map((row) => row.map(() => c(0)));
      for (const { from, to, y } of links) {
        const i = from - 1,
          j = to - 1;
        rebuilt[i][i] = add(rebuilt[i][i], y);
        if (to) {
          rebuilt[j][j] = add(rebuilt[j][j], y);
          rebuilt[i][j] = sub(rebuilt[i][j], y);
          rebuilt[j][i] = sub(rebuilt[j][i], y);
        }
      }
      matrixClose(rebuilt, z.Y);
    }
  }
});
it("7.9 · Crout factors for two different source vectors", () => {
  const f = factor(a.Y, false),
    b = assemble(fourBus(true, true));
  matrixClose(times(f.L, f.U), coupled);
  f.U.forEach((row, i) => close(row[i].re, 1));
  close(f.U[2][3].re, -0.78853, 6e-6);
  const old = f.solve(a.I),
    next = f.solve(b.I);
  expect(distance(old.v, next.v)).toBeGreaterThan(0.05);
  close(next.w[2].re, 0.26434, 5e-6);
  polarClose(next.v, [
    [0.96324, -11.4388],
    [0.96118, -11.5551],
    [0.99904, -9.5257],
    [0.938, -12.9163],
  ]);
  close(distance(next.v, solveGrid(b).v), 0);
});
it("7.10 · unit upper transpose times D times unit upper", () => {
  const f = factor(a.Y, false),
    b = assemble(fourBus(true, true)),
    t = symmetricSolve(f, b.I);
  close(mag(t.u[3]), 1.3421, 0.000005);
  close(arg(t.u[3])!, -102.9164, 0.00005);
  close(distance(t.v, solveGrid(b).v), 0);
  close(distance(t.w, f.solve(b.I).w), 0);
});
it("complex symmetric but non-Hermitian network satisfies phasor balance", () => {
  const g = fourBus();
  g.lines[3].r = 0.02;
  const z = assemble(g),
    state = solveGrid(z),
    f = factor(z.Y, false);
  matrixClose(transpose(z.Y), z.Y);
  close(distance(symmetricSolve(f, z.I).v, state.v), 0);
  close(state.absorbed.re, 0.000016003019902, 1e-14);
  close(state.supplied.re, 0.02 * mag(state.flow[3]) ** 2);
  close(state.balance, 0);
  close(distance(apply(z.Z, state.flow), state.drop), 0);
  close(distance(reduceBuses(z.Y, z.I, [2, 3]).all, state.v), 0);
});
const simple: Grid = {
  n: 2,
  lines: [
    branch("a", 1, 0, 0, 2),
    branch("b", 2, 1, 0, 1),
    branch("c", 2, 1, 0, 1),
  ],
  pair: ["a", "b"],
  xm: 0,
  sources: [
    { amp: 0, angle: 0 },
    { amp: 1, angle: 0 },
  ],
};
it("two parallel resistors with reference and a 1 A source on unit bases", () => {
  const h = assemble(simple),
    t = solveGrid(h);
  close(distance(t.v, [c(2), c(2.5)]), 0);
  close(t.absorbed.re, 2.5);
  close(reduceBuses(h.Y, h.I, [1]).Y[0][0].re, 0.4);
  const u = solveGrid(assemble(reverseBranch(simple, "a")));
  close(distance(u.v, t.v), 0);
  close(u.flow[0].re, -1);
});
it("B.1 · minimum-degree tie break and explicit choice of pivot", () => {
  const e: Edge[] = [
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [2, 5],
    [4, 5],
  ];
  const auto = orderGraph(5, e, true),
    serial = orderGraph(5, e, false);
  expect(auto.order).toEqual([3, 2, 1, 4, 5]);
  expect(auto.count).toBe(0);
  expect(serial.steps[0].extra).toHaveLength(4);
  expect(serial.nnz).toBe(17);
  expect(orderGraph(5, e, true, 1).count).toBe(4);
  expect(
    orderGraph(
      4,
      [
        [1, 2],
        [1, 3],
        [1, 4],
      ],
      false,
    ).count,
  ).toBe(3);
});
it("B.2 · ten-node example needs one extra graph branch", () => {
  const e: Edge[] = [
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [1, 6],
    [2, 7],
    [3, 7],
    [6, 7],
    [7, 8],
    [4, 9],
    [4, 10],
    [9, 10],
  ];
  expect(orderGraph(10, e, true).count).toBe(1);
});
it("pivot interchange recovers a unique solution despite a zero first diagonal", () => {
  const q = [
      [c(0), c(1)],
      [c(1), c(2)],
    ],
    u = conditioned(q);
  expect(u.perm).toEqual([1, 0]);
  matrixClose(times(u.L, u.U), [q[1], q[0]]);
  close(distance(u.solve([c(1), c(5)]).v, [c(3), c(1)]), 0);
  expect(() => factor(q, false)).toThrow(/พิวอต/);
  expect(() => reduceBuses(q, [c(0), c(0)], [1])).toThrow(/พิวอต/);
});
it("detects floating islands and cancellation even in a referenced network", () => {
  const g = fourBus();
  g.lines[0].on = g.lines[6].on = false;
  expect(assemble(g).floating).toEqual([1, 2, 3, 4]);
  expect(() => solveGrid(assemble(g))).toThrow(/อ้างอิง/);
  const cancelled = {
    ...simple,
    lines: [branch("a", 1, 0, 1), branch("b", 1, 0, -1), branch("c", 2, 1, 1)],
  };
  expect(assemble(cancelled).floating).toHaveLength(0);
  expect(() => solveGrid(assemble(cancelled))).toThrow(/พิวอต/);
});
it("guards malformed topology, invalid coupling, units and conditioning", () => {
  for (const fn of [
    () => assemble({ ...simple, lines: [branch("a", 1, 1, 1)] }),
    () => assemble({ ...simple, lines: [branch("a", 1, 3, 1)] }),
    () => assemble({ ...simple, lines: [branch("a", 0, 1, 0)] }),
    () => assemble({ ...simple, lines: [] }),
    () => assemble({ ...simple, lines: [branch("a", 0, 1, NaN)] }),
    () => coupling(0.25, 0.25, 0.25),
    () => coupling(0.25, 0.25, -0.26),
    () =>
      conditioned([
        [c(1), c(0)],
        [c(0), c(1e-11)],
      ]),
    () => conditioned([[c(1), c(0)]]),
    () => reduceBuses(a.Y, a.I, [1, 1]),
    () => reduceBuses(a.Y, a.I, [1, 2, 3, 4]),
    () => orderGraph(3, [[1, 2]], true, 1.5),
  ])
    expect(fn).toThrow();
});
