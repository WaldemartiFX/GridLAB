import {
  type Complex as C,
  c,
  mag,
  add,
  sub,
  mul,
  div,
  conj,
  polar,
} from "../math/complex";
import { matrix, type Matrix } from "../math/matrix";
import { synth, scale, sum } from "./sequences";
import { shunt } from "./unbalanced";
import {
  base,
  type Project,
  type Solution,
  connection,
  newGen,
} from "./gridProject";
import { branchId, defaults, type Protection } from "./relay";

export function feeder(): Project {
  const p: Project = {
    version: 1,
    slack: 1,
    buses: [
      { id: 1, kv: 115, x: 110, y: 220, gen: newGen(0, 1) },
      { id: 2, kv: 115, x: 415, y: 220 },
      { id: 3, kv: 115, x: 730, y: 220, load: { mw: 40, mvar: 15 } },
    ],
    branches: [1, 2].map((id) => ({
      ...connection(id, id, id + 1, "line"),
      r: 0.01,
      x: 0.1,
      b: 0,
    })),
  };
  p.protection = defaults(p);
  return p;
}

const zero = c(0),
  one = c(1);
const inv = (z: C) => div(one, z);
const peak = (values: C[]) => Math.max(...values.map(mag));
export function kiloamp(pu: number, kv: number) {
  return kv > 0 ? (pu * base) / (Math.sqrt(3) * kv) : null;
}
// Pivoted complex elimination for one or two simultaneous RHS. Skip zero
// multipliers and empty entries, since most networks are sparse.
function solve(Y: Matrix, rhs: C[][]) {
  const n = Y.length,
    rows = Y.map((row, i) => row.concat(rhs.map((b) => b[i])));
  const scale = Math.max(...Y.map((r) => r.reduce((s, z) => s + mag(z), 0)));
  for (let k = 0; k < n; k++) {
    let t = k;
    for (let i = k + 1; i < n; i++)
      if (mag(rows[i][k]) > mag(rows[t][k])) t = i;
    [rows[k], rows[t]] = [rows[t], rows[k]];
    const r = rows[k];
    if (mag(r[k]) <= 1e-12 * scale)
      throw Error("เมทริกซ์ลำดับใกล้เอกฐาน ตรวจการต่อลงดินและอิมพีแดนซ์");
    for (let i = k + 1; i < n; i++) {
      const a = rows[i];
      if (!a[k].re && !a[k].im) continue;
      const ratio = div(a[k], r[k]);
      for (let j = k + 1; j < r.length; j++)
        if (r[j].re || r[j].im) a[j] = sub(a[j], mul(ratio, r[j]));
    }
  }
  return rhs.map((_, h) => {
    const x = Array<C>(n);
    for (let i = n - 1; i >= 0; i--) {
      let v = rows[i][n + h];
      for (let j = i + 1; j < n; j++)
        if (rows[i][j].re || rows[i][j].im) v = sub(v, mul(rows[i][j], x[j]));
      x[i] = div(v, rows[i][i]);
    }
    return x;
  });
}
type Link = {
  id: string;
  from: number;
  to: number;
  t: number;
  z: C;
  b1: number;
  b2: number;
  transformer: boolean;
};
function links(p: Project, a: Protection, opened: Set<string>) {
  const list: Link[] = [];
  for (const e of p.branches) {
    const id = branchId(e);
    if (!e.on || opened.has(id)) continue;
    const z = c(e.r, e.x),
      half = e.b / 2;
    const line = {
      id,
      from: e.from,
      to: e.to,
      z,
      t: e.tap,
      b1: half,
      b2: half,
      transformer: e.type === "transformer",
    };
    if (id === a.target) {
      // Bus 0 is a private internal fault node. Keep the original pi end shunts.
      const m = a.percent / 100;
      list.push(
        { ...line, to: 0, z: scale(z, m), b2: 0 },
        { ...line, from: 0, z: scale(z, 1 - m), b1: 0, id: "tail" },
      );
    } else list.push(line);
  }
  return list;
}
const abcZero = () => [zero, zero, zero];
export type Meter = {
  phase: C[];
  max: number;
  ground: number;
  bus: number;
  kv: number;
};
function meter(seq: C[], bus: number, kv: number): Meter {
  const phase = synth(seq);
  return { phase, max: peak(phase), ground: 3 * mag(seq[0]), bus, kv };
}
export function snapshot(
  p: Project,
  ac: Solution,
  a: Protection,
  opened: Set<string>,
  faulted: boolean,
) {
  const edges = links(p, a, opened);
  const buses = new Map(p.buses.map((b) => [b.id, b]));
  const sources = p.buses.filter((b) => b.gen && !opened.has("G" + b.id));
  const live = new Set(sources.map((b) => b.id));
  const adj = new Map<number, number[]>();
  for (const e of edges)
    for (const [s, t] of [
      [e.from, e.to],
      [e.to, e.from],
    ]) {
      if (!adj.has(s)) adj.set(s, []);
      adj.get(s)!.push(t);
    }
  for (const id of live)
    for (const neighbour of adj.get(id) ?? []) live.add(neighbour);
  const ids = [...live],
    n = ids.length,
    pos = new Map(ids.map((id, i) => [id, i]));
  const line = p.branches.find((e) => branchId(e) === a.target);
  const at = line ? 0 : Number(a.target.slice(1)),
    f = pos.get(at);
  const kv = buses.get(line ? line.from : at)!.kv;
  const feeding = faulted && f !== undefined;
  const solved = new Map(ac.buses.map((r) => [r.id, r]));
  const emf = new Map(
    sources.map((b) => {
      const r = solved.get(b.id)!,
        v = polar(r.v, r.angle);
      const ig = conj(div(c(r.mw / base, r.mvar / base), v));
      return [b.id, add(v, mul(c(0, a.xg), ig))];
    }),
  );
  const impedance = (e: Link, q: number) =>
    q === 0 && !e.transformer ? scale(e.z, a.ratio) : e.z;
  const gx = [a.x0 + 3 * a.xn, a.xg, a.x2];
  function build(q: number) {
    const Y = matrix(n, n),
      rhs = ids.map(() => zero),
      empty = ids.map(() => zero);
    function stamp(i: number, j: number, value: C) {
      Y[i][j] = add(Y[i][j], value);
    }
    ids.forEach((id, i) => {
      const bus = buses.get(id);
      if (!bus) return;
      const source = emf.get(id);
      if (source) {
        const y = c(0, -1 / gx[q]);
        stamp(i, i, y);
        if (q === 1) rhs[i] = mul(y, source);
      }
      if (q !== 0) {
        const v = solved.get(id)!.v;
        const load = bus.load;
        if (load)
          stamp(i, i, scale(c(load.mw, -load.mvar), 1 / (base * v * v)));
        stamp(i, i, c(0, (bus.shunt ?? 0) / base));
      }
    });
    for (const e of edges) {
      const i = pos.get(e.from),
        j = pos.get(e.to);
      if (i === undefined || j === undefined) continue;
      const y = inv(impedance(e, q)),
        t = e.t;
      stamp(i, i, add(scale(y, t * t), c(0, q ? e.b1 : 0)));
      stamp(j, j, add(y, c(0, q ? e.b2 : 0)));
      stamp(i, j, scale(y, -t));
      stamp(j, i, scale(y, -t));
    }
    if (!n || (!feeding && q !== 1)) return { Y, rhs, E: empty, Z: empty };
    const r = solve(Y, [
      ...(q === 1 ? [rhs] : []),
      ...(feeding ? [ids.map((id) => (id === at ? one : zero))] : []),
    ]);
    return {
      Y,
      rhs,
      E: q === 1 ? r[0] : empty,
      Z: feeding ? r.at(-1)! : empty,
    };
  }
  const networks = [0, 1, 2].map(build);
  const z = networks
    .map((g) => g.Z[f ?? -1] ?? zero)
    .map((z) => c(Math.abs(z.re) < 1e-12 ? 0 : z.re, z.im));
  if (feeding && z.some((s) => s.re < 0 || s.im < 0))
    throw Error(
      "อิมพีแดนซ์สมมูลติดลบ อยู่นอกขอบเขตของแบบจำลองนี้ โปรดตรวจชันต์และค่ารีแอกแตนซ์",
    );
  const E = networks[1].E[f ?? -1] ?? zero;
  const fault = feeding ? shunt(a.kind, E, z, c(a.r, a.x)) : null;
  const currents = fault?.I ?? abcZero();
  const volts = networks.map((g, q) =>
    g.E.map((v, i) => sub(v, mul(g.Z[i], currents[q]))),
  );
  let residual = fault?.error ?? 0;
  networks.forEach(({ Y, rhs }, q) =>
    Y.forEach((row, i) => {
      let sum = i === f ? currents[q] : zero;
      row.forEach((y, j) => {
        if (y.re || y.im) sum = add(sum, mul(y, volts[q][j]));
      });
      residual = Math.max(residual, mag(sub(sum, rhs[i])));
    }),
  );
  const value = (id: number, q: number) => volts[q][pos.get(id) ?? -1] ?? zero;
  const phase = (id: number) => synth([0, 1, 2].map((q) => value(id, q)));
  const busVolts = new Map(p.buses.map((b) => [b.id, phase(b.id)]));
  const meters = new Map<string, Meter>();
  for (const b of p.buses)
    if (b.gen) {
      const source = emf.get(b.id);
      meters.set(
        "G" + b.id,
        meter(
          source
            ? [0, 1, 2].map((q) =>
                div(sub(q === 1 ? source : zero, value(b.id, q)), c(0, gx[q])),
              )
            : abcZero(),
          b.id,
          b.kv,
        ),
      );
    }
  for (const branch of p.branches) {
    const id = branchId(branch),
      e = edges.find((edge) => edge.id === id);
    const v = e
      ? [0, 1, 2].map((q) => {
          const from = value(e.from, q);
          const series = div(
            sub(scale(from, e.t), value(e.to, q)),
            impedance(e, q),
          );
          return add(scale(series, e.t), mul(c(0, q ? e.b1 : 0), from));
        })
      : abcZero();
    meters.set(id, meter(v, branch.from, buses.get(branch.from)!.kv));
  }
  if (!faulted && !opened.size)
    for (const b of ac.buses)
      residual = Math.max(
        residual,
        mag(sub(value(b.id, 1), polar(b.v, b.angle))),
      );
  if (!Number.isFinite(residual) || residual > 1e-6)
    throw Error("ผลคำนวณไม่ผ่านการตรวจสมดุลกระแสหรือแรงดันเริ่มต้น");
  const phaseI = fault?.currents ?? abcZero();
  return {
    faulted,
    feeding,
    kv,
    E,
    z,
    phaseI,
    earth: sum(phaseI),
    phaseV: phase(at),
    peak: peak(phaseI),
    residual,
    meters,
    busVolts,
    live,
    opened: [...opened],
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
