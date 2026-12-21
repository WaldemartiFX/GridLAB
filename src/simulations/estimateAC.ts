import {
  add,
  c,
  finite,
  mag,
  mul,
  polar,
  positive,
  power,
  rad,
  type Complex as C,
} from "../math/complex";
import { seq } from "../math/matrix";
import { admittance, stamp, type Grid } from "./powerFlow";
import { diagnose, gaussian, peak, weights } from "./estimation";

// Network and meter definitions use physical bus numbers. |V| columns follow the given order.
type Edge = [number, number, number, number?, number?]; // from, to, X, R, B/2
type Quantity = "V" | "P" | "Q";
type Meter = [Quantity, number, number?];
export function acModel(
  n: number,
  edges: Edge[],
  meters: Meter[],
  order = seq(n).map((i) => i + 1),
  shunt = 0,
) {
  if (!Number.isInteger(n) || n < 2) throw Error("ต้องมีอย่างน้อยสองบัส");
  const valid = (k: number) => Number.isInteger(k) && k >= 1 && k <= n;
  const seen = new Set<string>();
  for (const [a, b, x, r = 0, half = 0] of edges) {
    finite(x, r, half, shunt);
    if (!valid(a) || !valid(b) || a === b || !(Math.hypot(x, r) > 0))
      throw Error("ตรวจสอบปลายสายและอิมพีแดนซ์");
    const key = [Math.min(a, b), Math.max(a, b)].join("/");
    if (seen.has(key)) throw Error("แบบจำลองนี้รองรับสายเดียวระหว่างบัสแต่ละคู่");
    seen.add(key);
  }
  const grid: Grid = {
    buses: seq(n).map((i) => ({
      kind: i ? "PQ" : "Slack",
      pd: 0,
      qd: 0,
      pg: 0,
      qg: 0,
      b: i ? 0 : shunt,
      v: 1,
    })),
    lines: edges.map(([a, b, x, r = 0, half = 0]) => ({
      i: a - 1,
      j: b - 1,
      x,
      r,
      half,
      tap: c(1),
      on: true,
    })),
  };
  const Y = admittance(grid);
  if (order.length !== n || !order.every(valid) || new Set(order).size !== n)
    throw Error("ตรวจสอบลำดับขนาดแรงดันบัส");
  const rows = meters.map(([kind, a, b]) => {
    if (
      !valid(a) ||
      (b !== undefined && (!valid(b) || a === b || kind === "V"))
    )
      throw Error("ปลายทางมิเตอร์ไม่ถูกต้อง");
    const i = a - 1;
    let coeff = Y[i];
    if (b !== undefined) {
      const e = grid.lines.find(
        (l) => (l.i === i && l.j === b - 1) || (l.j === i && l.i === b - 1),
      );
      if (!e) throw Error("ไม่มีสาขาสำหรับมิเตอร์นี้");
      const y = stamp(e)[e.i === i ? 0 : 1];
      coeff = seq(n).map((j) => (j === e.i ? y[0] : j === e.j ? y[1] : c(0)));
    }
    return {
      name: kind + a + (b === undefined ? "" : "→" + b),
      kind,
      i,
      coeff,
    };
  });
  const fields = [
    ...seq(n - 1).map((i) => "δ" + (i + 2)),
    ...order.map((i) => "|V" + i + "|"),
  ];
  const flat = [...seq(n - 1).map(() => 0), ...seq(n).map(() => 1)];
  const columns = [...seq(n - 1).map((i) => i + 1), ...order.map((v) => v - 1)];
  const pattern = rows.map(({ kind, i, coeff }) =>
    columns.map((j, k) =>
      kind === "V" ? j === i && k >= n - 1 : i === j || mag(coeff[j]) > 0,
    ),
  );
  function at(x: number[]) {
    if (x.length !== 2 * n - 1) throw Error("จำนวนตัวแปรสถานะต้องเท่ากับ 2N−1");
    finite(...x);
    positive(...x.slice(n - 1));
    const unit = seq(n).map((i) => polar(1, i ? x[i - 1] / rad : 0));
    const v = unit.map((z, i) => mul(z, c(x[n - 1 + order.indexOf(i + 1)])));
    const dv = columns.map((j, k) =>
      k < n - 1 ? mul(c(0, 1), v[j]) : unit[j],
    );
    const values = rows.map(({ kind, i, coeff }) => {
      if (kind === "V")
        return {
          h: mag(v[i]),
          row: columns.map((j, k) => +(j === i && k >= n - 1)),
        };
      const I = coeff.reduce((s, y, j) => add(s, mul(y, v[j])), c(0));
      const part = (z: C) => (kind === "P" ? z.re : z.im);
      const row = columns.map((j, k) => {
        // d(V I*) = dV I* + V (dI)*, including line charging and shunt currents.
        const dI = mul(coeff[j], dv[k]);
        return part(add(i === j ? power(dv[k], I) : c(0), power(v[i], dI)));
      });
      return { h: part(power(v[i], I)), row };
    });
    return { v, h: values.map((a) => a.h), H: values.map((a) => a.row) };
  }
  return { n, grid, at, flat, fields, pattern, names: rows.map((r) => r.name) };
}
export type ACModel = ReturnType<typeof acModel>;
export function estimateAC(
  model: ACModel,
  z: number[],
  sigma: number[],
  omit: number[] = [],
  max = 50,
  tol = 1e-10,
) {
  positive(tol);
  if (
    !Number.isInteger(max) ||
    max < 1 ||
    max > 200 ||
    z.length !== model.names.length ||
    sigma.length !== z.length
  )
    throw Error("ตรวจจำนวนรอบและจำนวนค่าที่วัดได้");
  if (
    new Set(omit).size !== omit.length ||
    omit.some((i) => !Number.isInteger(i) || i < 0 || i >= z.length)
  )
    throw Error("ตรวจสอบช่องวัดที่ตัดออก");
  const ids = seq(z.length).filter((i) => !omit.includes(i));
  const data = ids.map((i) => z[i]),
    sd = ids.map((i) => sigma[i]);
  finite(...data);
  positive(...sd);
  function evaluate(x: number[]) {
    const a = model.at(x),
      H = ids.map((i) => a.H[i]),
      predicted = ids.map((i) => a.h[i]);
    const r = data.map((v, i) => v - predicted[i]);
    const w = weights(H, sd);
    const dx = w.solve(r);
    const J = r.reduce((s, v, i) => s + (v / sd[i]) ** 2, 0);
    return { x, H, predicted, J, dx, r, G: w.G, err: peak(dx) };
  }
  let step = evaluate(model.flat);
  const steps = [step];
  while (step.err > tol) {
    if (steps.length > max)
      throw Error(
        "การประมาณสถานะ AC ไม่ลู่เข้าภายใน " +
          max +
          " รอบ จึงยังใช้ผลทดสอบไคสแควร์ไม่ได้",
      );
    const x = step.x.map((v, i) => v + step.dx[i]);
    if (x.slice(model.n - 1).some((v) => v < 0.05 || v > 3))
      throw Error("แรงดันออกนอกช่วงคำนวณ 0.05–3 pu โปรดตรวจสอบค่าที่วัดและจุดเริ่มต้น");
    step = evaluate(x);
    steps.push(step);
  }
  const result = diagnose(step.H, data, sd, step.predicted);
  return {
    ...result,
    ids,
    steps,
    x: step.x,
    iterations: steps.length - 1,
    err: step.err,
    names: ids.map((i) => model.names[i]),
    fields: model.fields,
  };
}
export const two = acModel(
  2,
  [[1, 2, 0.25]],
  [
    ["V", 2],
    ["V", 1],
    ["Q", 1],
    ["P", 1, 2],
    ["Q", 2, 1],
  ],
  [2, 1],
  -1 / 6,
);
export const zTwo = [0.92, 1.02, 0.605, 0.598, 0.305];
export const sTwo = [0.01, 0.01, 0.02, 0.015, 0.02];
export function twoEstimate(z = zTwo, omit: number[] = [], sigma = sTwo) {
  return estimateAC(two, z, sigma, omit);
}
export function polarity(q = 0.305, p = 0.598, sigma = 0.02) {
  const z = [0.92, 1.02, 0.605, p, q],
    s = [0.01, 0.01, 0.02, 0.015, sigma];
  return [
    twoEstimate(z, [], s),
    twoEstimate(z, [4], s),
    twoEstimate([...z.slice(0, 4), -q], [], s),
  ];
}
export function finiteDifference(model: ACModel, x: number[], eps = 1e-6) {
  positive(eps);
  const { H, h } = model.at(x);
  const D = H.map((r) => r.slice());
  for (let j = 0; j < x.length; j++) {
    const shifted = (e: number) =>
      model.at(x.map((v, k) => (j === k ? v + e : v))).h;
    const up = shifted(eps),
      down = shifted(-eps);
    D.forEach((row, i) => (row[j] = (up[i] - down[i]) / (2 * eps)));
  }
  const error = peak(H.flatMap((row, i) => row.map((v, j) => v - D[i][j])));
  return { H, h, D, error };
}
export function jacobianCase(
  delta = -5,
  v2 = 1.02,
  resistance = 0.02,
  half = 0.015,
  full = false,
) {
  finite(delta, resistance, half);
  positive(v2);
  const edges: Edge[] = [
    [1, 4, 0.12, resistance, half],
    [1, 3, 0.08, resistance, half],
    [2, 3, 0.1, resistance, half],
    [2, 4, 0.09, resistance, half],
  ];
  const meters: Meter[] = full ? [] : [["V", 3]];
  if (full)
    for (const kind of ["V", "P", "Q"] as const)
      for (let i = 1; i <= 4; i++) meters.push([kind, i]);
  for (const kind of ["P", "Q"] as const)
    for (const reverse of [false, true])
      for (const [a, b] of edges)
        meters.push(reverse ? [kind, b, a] : [kind, a, b]);
  const m = acModel(4, edges, meters);
  const x = [delta * rad, -8 * rad, -3 * rad, 1.01, v2, 0.98, 0.99];
  const check = finiteDifference(m, x);
  return { ...m, ...check, x, links: m.pattern.flat().filter(Boolean).length };
}
export const three = acModel(
  3,
  [
    [1, 2, 0.1],
    [1, 3, 0.08],
    [2, 3, 0.05],
  ],
  [
    ["V", 1],
    ["V", 2],
    ["V", 3],
    ["P", 1],
    ["P", 2],
    ["P", 1, 3],
    ["P", 2, 3],
    ["Q", 1, 3],
    ["Q", 2, 3],
    ["P", 1, 2],
  ],
);
export function scada(
  bias = 0.2,
  s = 0.02,
  seed = 90,
  meter = 5,
  exclude = false,
) {
  positive(s);
  finite(bias);
  const truth = [-0.0101, -0.0308, 1.0109, 1.0187, 0.9804];
  const actual = three.at(truth).h;
  if (!Number.isInteger(meter) || meter < 0 || meter >= actual.length)
    throw Error("เลือกมิเตอร์ที่มีอยู่ในระบบ");
  const sigma = actual.map((_, i) => (i < 3 ? s / 3 : s));
  const rand = gaussian(seed);
  const z = actual.map(
    (v, i) => v + sigma[i] * rand() + (i === meter ? bias : 0),
  );
  const base = estimateAC(three, z, sigma);
  const suspect =
    base.reject && base.largest.length === 1 ? base.largest[0] : null;
  const next =
    exclude && suspect !== null ? estimateAC(three, z, sigma, [suspect]) : base;
  return { truth, actual, base, next, suspect, sigma, z };
}
