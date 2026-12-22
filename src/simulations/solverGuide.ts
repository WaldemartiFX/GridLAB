import { add, c, mag, mul, power, div, rad } from "../math/complex";
import {
  base,
  type Frame,
  type Project,
  type Solution,
  type Trace,
} from "./gridProject";
import { stamp } from "./powerFlow";
import { testSystem, type Study } from "./studyCases";
import references from "./cases/reference.json";

export function contributions(p: Project, row: number, column: number) {
  const list = p.branches.flatMap((e) => {
    const ends = [e.from, e.to],
      i = ends.indexOf(row),
      j = ends.indexOf(column);
    if (!e.on || i < 0 || j < 0) return [];
    const z = c(e.r, e.x),
      y = div(c(1), z);
    const block = stamp({ ...e, i: 0, j: 1, half: e.b / 2, tap: c(e.tap) });
    return [
      {
        name:
          (e.type === "line" ? "L" : "T") +
          e.id +
          " · B" +
          e.from +
          "–B" +
          e.to,
        z,
        y,
        t: e.tap,
        half: e.b / 2,
        expression: i !== j ? "−ty" : i === 0 ? "t²y + jB/2" : "y + jB/2",
        value: block[i][j],
      },
    ];
  });
  const shunt =
    row === column ? (p.buses.find((b) => b.id === row)?.shunt ?? 0) / base : 0;
  return {
    list,
    shunt,
    total: list.reduce((s, x) => add(s, x.value), c(0, shunt)),
  };
}
export function busState(frame: Frame, i: number) {
  const { state: s, relative } = frame;
  const index = s.spec.p.indexOf(i),
    q = s.spec.q.indexOf(i);
  const dp = s.dp[index],
    dq = s.dq[q];
  const v = mag(s.v[i]),
    d = s.dx?.[index],
    dv = s.dx?.[s.spec.p.length + q];
  return {
    dp: index < 0 ? null : dp,
    dq: q < 0 ? null : dq,
    angleStep: d === undefined ? 0 : d / rad,
    voltageStep: q < 0 || dv === undefined ? 0 : dv * (relative ? v : 1),
  };
}
export function mapping(frame: Frame, ids: number[]) {
  const { p, q } = frame.state.spec;
  return {
    indices: [...p, ...q],
    rows: [...p.map((i) => "P" + ids[i]), ...q.map((i) => "Q" + ids[i])],
    cols: [
      ...p.map((i) => "δ" + ids[i]),
      ...q.map((i) => "V" + ids[i] + (frame.relative ? "/V" + ids[i] : "")),
    ],
  };
}
export function derivative(
  trace: Trace,
  frame: Frame,
  row: number,
  col: number,
) {
  const s = frame.state,
    n = s.spec.p.length,
    indices = [...s.spec.p, ...s.spec.q];
  const i = indices[row],
    j = indices[col],
    P = row < n,
    angle = col < n;
  const y = trace.Y[i][j],
    v = mag(s.v[i]),
    a = s.S[i],
    term = power(s.v[i], mul(y, s.v[j]));
  const diag = angle
    ? P
      ? "−Qᵢ − Bᵢᵢ|Vᵢ|²"
      : "Pᵢ − Gᵢᵢ|Vᵢ|²"
    : P
      ? "Pᵢ + Gᵢᵢ|Vᵢ|²"
      : "Qᵢ − Bᵢᵢ|Vᵢ|²";
  const off = angle ? (P ? "Im(W)" : "−Re(W)") : P ? "Re(W)" : "Im(W)";
  return {
    i,
    j,
    v,
    y,
    a,
    term,
    formula: i === j ? diag : off,
    divisor: angle || frame.relative ? null : mag(s.v[j]),
  };
}
function signature(p: Project) {
  return JSON.stringify([
    p.slack,
    p.buses.map((b) => [
      b.id,
      b.kv,
      b.shunt ?? 0,
      b.load?.mw,
      b.load?.mvar,
      b.gen?.mw,
      b.gen?.v,
      b.gen?.min,
      b.gen?.max,
      b.gen?.limited,
    ]),
    p.branches.map((e) => [
      e.id,
      e.from,
      e.to,
      e.type,
      e.on,
      e.r,
      e.x,
      e.b,
      e.tap,
      e.rating,
    ]),
  ]);
}
export function original(p: Project) {
  return !!p.study && signature(p) === signature(testSystem(p.study));
}
export function comparison(study: Study, result: Solution) {
  const ref = references[study];
  const anchor = ref.buses.find(([id]) => id === result.buses[0].id);
  const rows = ref.buses.map(([id, v, angle, mw, mvar]) => {
    const actual = result.buses.find((b) => b.id === id);
    const a = anchor ? angle - anchor[2] : null;
    return {
      id,
      v,
      a,
      mw,
      mvar,
      actual,
      dv: actual ? actual.v - v : null,
      da: actual && a !== null ? ((actual.angle - a + 540) % 360) - 180 : null,
    };
  });
  const peak = (d: (r: (typeof rows)[number]) => number | null) =>
    Math.max(0, ...rows.map((b) => Math.abs(d(b) ?? 0)));
  return {
    rows,
    loss: ref.loss,
    slack: ref.slack,
    vmax: peak((r) => r.dv),
    amax: anchor ? peak((r) => r.da) : null,
    compared: rows.filter((r) => r.actual).length,
  };
}
