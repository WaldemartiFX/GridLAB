import {
  type Complex as C,
  c,
  polar,
  mag,
  rad,
  mul,
  sub,
  add,
  conj,
  div,
  power,
  positive,
  finite,
} from "../math/complex";
import { type Matrix, matrix, apply, seq, factor } from "../math/matrix";

export type Kind = "Slack" | "PV" | "PQ";
export type Method = "GS" | "NR" | "FD";
type Bus = {
  kind: Kind;
  pd: number;
  qd: number;
  pg: number;
  qg: number;
  v: number;
  b: number;
};
type Line = {
  i: number;
  j: number;
  r: number;
  x: number;
  half: number;
  tap: C;
  on: boolean;
};
export type Grid = { buses: Bus[]; lines: Line[] };
export type Scenario = {
  // Optional MW/Mvar pairs at buses 1–4 override the common load multiplier.
  demands?: number[];
  load?: number;
  gen?: number;
  set?: number;
  cap?: number;
  open?: number;
  tap?: number;
  xt?: number;
  resistance?: number;
};
const sum = (v: C[]) => v.reduce(add, c(0));
const scale = (z: C, k: number) => mul(z, c(k));
const theta = (v: C) => Math.atan2(v.im, v.re);
const peak = (v: number[]) => Math.max(0, ...v.map(Math.abs));

function bus(kind: Kind, pd = 0, qd = 0, pg = 0, v = 1, b = 0): Bus {
  return { kind, pd, qd, pg, v, b, qg: 0 };
}
function link(
  i: number,
  j: number,
  r: number,
  x: number,
  half = 0,
  tap = c(1),
): Line {
  return { i, j, r, x, half, tap, on: true };
}
export function equations(kinds: Kind[]) {
  if (
    kinds.length < 2 ||
    kinds[0] !== "Slack" ||
    !kinds.slice(1).every((k) => k === "PQ" || k === "PV")
  )
    throw Error("กำหนดบัส 1 เป็น Slack เพียงบัสเดียว และระบุ PV หรือ PQ ให้บัสที่เหลือ");
  const p = seq(kinds.length).slice(1),
    q = p.filter((i) => kinds[i] === "PQ");
  return {
    p,
    q,
    size: p.length + q.length,
    rows: [...p.map((i) => "P" + (i + 1)), ...q.map((i) => "Q" + (i + 1))],
    cols: [...p.map((i) => "δ" + (i + 1)), ...q.map((i) => "V" + (i + 1))],
  };
}
// Table 9.2 gives each end's susceptance. Table 9.3 specifies rounded three-phase demands.
export function benchmark({
  demands,
  load = 100,
  gen = 318,
  set = 1.02,
  cap = 0,
  open = 0,
  tap,
  xt = 0.02,
  resistance = 1,
}: Scenario = {}): Grid {
  finite(load, gen, cap, resistance);
  positive(set, xt);
  if (
    load < 0 ||
    gen < 0 ||
    cap < 0 ||
    resistance < 0 ||
    !Number.isInteger(open) ||
    open < 0 ||
    open > 4
  )
    throw Error("ตรวจค่าโหลด กำลังผลิต ตัวเก็บประจุ และหมายเลขสาย");
  const k = load / 100;
  const buses = [
    bus("Slack", 0.5 * k, 0.3099 * k),
    bus("PQ", 1.7 * k, 1.0535 * k),
    bus("PQ", 2 * k, 1.2394 * k, 0, 1, cap / 100),
    bus("PV", 0.8 * k, 0.4958 * k, gen / 100, set),
  ];
  if (demands) {
    finite(...demands);
    if (demands.length !== 8 || demands.some((x, i) => i % 2 === 0 && x < 0))
      throw Error("ระบุโหลด P ไม่ติดลบและ Q ให้ครบทั้งสี่บัส");
    buses.forEach((b, i) => {
      b.pd = demands[2 * i] / 100;
      b.qd = demands[2 * i + 1] / 100;
    });
  }
  const lines = [
    link(0, 1, 0.01008, 0.0504, 0.05125),
    link(0, 2, 0.00744, 0.0372, 0.03875),
    link(1, 3, 0.00744, 0.0372, 0.03875),
    link(2, 3, 0.01272, 0.0636, 0.06375),
  ];
  lines.forEach((e, i) => {
    e.on = i + 1 !== open;
    e.r *= resistance;
  });
  if (tap !== undefined) {
    positive(tap);
    buses.push(buses[2]);
    buses[2] = bus("PQ");
    lines.push(link(2, 4, 0, xt, 0, c(tap)));
  }
  return { buses, lines };
}
// Fig. 9.3 Shunt j6 is at the slack only.
export function twoBus(p = 0.6, q = 0.3, u = 1): Grid {
  positive(u);
  finite(p, q);
  return {
    buses: [bus("Slack", 0, 0, 0, u, -1 / 6), bus("PQ", p, q)],
    lines: [link(0, 1, 0, 0.25)],
  };
}
export function voltageRoots(p: number, q: number, u: number) {
  positive(u);
  finite(p, q);
  const d = u * u - 4 * (q / 4 + (p / (4 * u)) ** 2);
  if (d < 0) return { d, roots: [] };
  return {
    d,
    roots: [1, -1].map((sign) =>
      c((u + sign * Math.sqrt(d)) / 2, -p / (4 * u)),
    ),
  };
}
export function stamp(e: Line) {
  if (mag(e.tap) < 1e-8 || e.x <= 0 || e.r < 0)
    throw Error("อัตราส่วนแท็ปและ X ต้องเป็นบวก R ต้องไม่ติดลบ");
  const y = div(c(1), c(e.r, e.x)),
    sh = c(0, e.half),
    t = e.tap;
  return [
    [add(scale(y, mag(t) ** 2), sh), scale(mul(conj(t), y), -1)],
    [scale(mul(t, y), -1), add(y, sh)],
  ];
}
export function admittance(g: Grid) {
  equations(g.buses.map((b) => b.kind));
  const n = g.buses.length,
    Y = matrix(n, n),
    seen = new Set([0]);
  for (const [i, b] of g.buses.entries()) {
    positive(b.v);
    finite(b.pd, b.qd, b.pg, b.qg);
    Y[i][i] = c(0, b.b);
  }
  for (const e of g.lines) {
    const ends = [e.i, e.j];
    if (
      e.i === e.j ||
      ends.some((i) => !Number.isInteger(i) || i < 0 || i >= n)
    )
      throw Error("ปลายสาขาไม่ถูกต้อง");
    if (!e.on) continue;
    const a = stamp(e);
    ends.forEach((i, k) =>
      ends.forEach((j, h) => {
        Y[i][j] = add(Y[i][j], a[k][h]);
      }),
    );
  }
  for (let k = 1; k < n; k++)
    for (const { on, i, j } of g.lines)
      if (on && (seen.has(i) || seen.has(j))) {
        seen.add(i);
        seen.add(j);
      }
  if (seen.size !== n) throw Error("มีบัสแยกจาก Slack โปรดต่อสายให้ครบ");
  return Y;
}
export function parallelTap(t: number, angle: number, p = 0.8, q = 0.6) {
  positive(t);
  finite(angle, p, q);
  const a = link(0, 1, 0, 0.1),
    b = link(0, 1, 0, 0.1, 0, polar(t, angle));
  const Y = admittance({ buses: [bus("Slack"), bus("PQ")], lines: [a, b] });
  const v2 = c(1),
    i2 = c(-p, q);
  if (mag(Y[1][0]) < 1e-10) throw Error("แอดมิตแตนซ์ถ่ายโอนหักล้างกัน");
  const v1 = div(sub(i2, Y[1][1]), Y[1][0]);
  const out = [a, b].map((e) =>
    scale(power(v2, apply(stamp(e), [v1, v2])[1]), -1),
  );
  return { Y, v1, out, err: mag(sub(sum(out), c(p, q))) };
}
export function injection(Y: Matrix, v: C[]) {
  return apply(Y, v).map((i, k) => power(v[k], i));
}
export function evaluate(g: Grid, Y: Matrix, v: C[]) {
  const spec = equations(g.buses.map((b) => b.kind)),
    S = injection(Y, v);
  const dp = spec.p.map((i) => g.buses[i].pg - g.buses[i].pd - S[i].re);
  const dq = spec.q.map((i) => g.buses[i].qg - g.buses[i].qd - S[i].im);
  const mismatch = [...dp, ...dq];
  return {
    spec,
    S,
    v,
    dp,
    dq,
    mismatch,
    err: peak(mismatch),
    kinds: g.buses.map((b) => b.kind),
  };
}
type State = ReturnType<typeof evaluate>;
// Derivative of CALCULATED power. Scale the voltage columns by local magnitude per (9.45).
export function jacobian(Y: Matrix, s: State, relative = true) {
  const {
      v,
      S,
      spec: { p, q },
    } = s,
    ids = [...p, ...q];
  return matrix(ids.length, ids.length, (r, k) => {
    const i = ids[r],
      j = ids[k],
      P = r < p.length,
      angle = k < p.length;
    const y = Y[i][j],
      a = mag(v[i]) ** 2;
    const term = power(v[i], mul(y, v[j]));
    if (angle) {
      if (i !== j) return c(P ? term.im : -term.re);
      return c(P ? -S[i].im - y.im * a : S[i].re - y.re * a);
    }
    const value =
      i === j
        ? P
          ? S[i].re + y.re * a
          : S[i].im - y.im * a
        : P
          ? term.re
          : term.im;
    return c(value / (relative ? 1 : mag(v[j])));
  });
}
// Larger real Newton systems use pivoted elimination without allocating complex
// temporaries for every multiply. Preserve the original Jacobian for teaching.
function realNewton(A: Matrix, rhs: number[]) {
  const n = A.length,
    rows = A.map((row, i) =>
      Float64Array.from([...row.map((z) => z.re), rhs[i]]),
    );
  const scale = Math.max(
    ...rows.map((row) =>
      row.subarray(0, n).reduce((a, x) => a + Math.abs(x), 0),
    ),
  );
  for (let k = 0; k < n; k++) {
    let j = k;
    for (let i = k + 1; i < n; i++)
      if (Math.abs(rows[i][k]) > Math.abs(rows[j][k])) j = i;
    if (Math.abs(rows[j][k]) <= 1e-13 * scale)
      throw Error("เมทริกซ์จาโคเบียนใกล้เอกฐาน");
    [rows[k], rows[j]] = [rows[j], rows[k]];
    const pivot = rows[k];
    for (let i = k + 1; i < n; i++) {
      const row = rows[i];
      if (row[k] === 0) continue;
      const ratio = row[k] / pivot[k];
      for (let j = k + 1; j <= n; j++) row[j] -= ratio * pivot[j];
    }
  }
  const x = Array<number>(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = rows[i][n];
    for (let j = i + 1; j < n; j++) s -= rows[i][j] * x[j];
    x[i] = s / rows[i][i];
    finite(x[i]);
  }
  return x;
}
function realSystem(A: Matrix) {
  const f = factor(A);
  return (b: number[]) => f.solve(b.map((x) => c(x))).v.map((t) => t.re);
}
function shifted(v: C, delta: number, dv: number) {
  const u = mag(v) + dv;
  if (u < 1e-5 || u > 5)
    throw Error("ก้าวคำนวณทำให้แรงดันออกนอกช่วง ลองลดโหลดหรือเปลี่ยนค่าเริ่มต้น");
  return polar(u, (theta(v) + delta) / rad);
}
type Sweep = { bus: number; q: number; raw: C; next: C };
export type Step = State & {
  J?: Matrix;
  dx?: number[];
  sweep?: Sweep[];
  halfQ?: number[];
  switched?: number;
};
function gauss(g: Grid, Y: Matrix, s: Step, alpha: number) {
  const v = s.v.slice();
  s.sweep = s.spec.p.map((i) => {
    const b = g.buses[i],
      old = v[i];
    const cross = sum(Y[i].map((y, j) => (j === i ? c(0) : mul(y, v[j]))));
    const q =
      b.kind === "PV"
        ? power(old, add(cross, mul(Y[i][i], old))).im
        : b.qg - b.qd;
    const raw = div(sub(div(c(b.pg - b.pd, -q), conj(old)), cross), Y[i][i]);
    if (mag(raw) < 1e-10) throw Error("ได้แรงดันใกล้ศูนย์ ตรวจโหลดหรือค่าเริ่มต้น");
    const next =
      b.kind === "PV"
        ? scale(raw, b.v / mag(raw))
        : add(old, scale(sub(raw, old), alpha));
    v[i] = next;
    return { bus: i, q, raw, next };
  });
  return v;
}
function newton(Y: Matrix, s: Step, relative: boolean) {
  const { p, q } = s.spec;
  s.J = jacobian(Y, s, relative);
  const dx =
    s.J.length >= 20
      ? realNewton(s.J, s.mismatch)
      : realSystem(s.J)(s.mismatch);
  s.dx = dx;
  return s.v.map((v, i) =>
    i === 0
      ? v
      : shifted(
          v,
          dx[p.indexOf(i)],
          q.includes(i)
            ? dx[p.length + q.indexOf(i)] * (relative ? mag(v) : 1)
            : 0,
        ),
  );
}
function block(Y: Matrix, ids: number[]) {
  return ids.map((i) => ids.map((j) => c(-Y[i][j].im)));
}
function decoupled(Y: Matrix, spec: State["spec"]) {
  const { p, q } = spec,
    Bp = block(Y, p),
    Bq = block(Y, q);
  const angle = realSystem(Bp),
    voltage = q.length ? realSystem(Bq) : () => [];
  return {
    Bp,
    Bq,
    step(g: Grid, s: Step) {
      const d = angle(p.map((i, k) => s.dp[k] / mag(s.v[i])));
      const half = s.v.map((v, i) => (i === 0 ? v : shifted(v, d[i - 1], 0)));
      const after = evaluate(g, Y, half);
      const qrhs = q.map((i, k) => after.dq[k] / mag(half[i]));
      const dv = voltage(qrhs);
      s.halfQ = qrhs;
      s.dx = [...d, ...dv];
      return half.map((v, i) =>
        q.includes(i) ? shifted(v, 0, dv[q.indexOf(i)]) : v,
      );
    },
  };
}

export function lineFlows(g: Grid, v: C[]) {
  return g.lines.map((e) => {
    const { i, j, on, tap } = e,
      a = v[i],
      b = v[j];
    const series = on ? div(sub(mul(tap, a), b), c(e.r, e.x)) : c(0);
    const from = on
      ? power(a, add(mul(conj(tap), series), mul(c(0, e.half), a)))
      : c(0);
    const to = on ? power(b, sub(mul(c(0, e.half), b), series)) : c(0);
    const loss = add(from, to);
    const heat = mag(series) ** 2;
    const charging = on ? e.half * (mag(a) ** 2 + mag(b) ** 2) : 0;
    return {
      ...e,
      series,
      from,
      to,
      loss,
      charging,
      mw: 100 * heat * e.r,
      mvar: 100 * heat * e.x,
      amps: (mag(series) * 100000) / (Math.sqrt(3) * 230),
      mva: 100 * Math.max(mag(from), mag(to)),
    };
  });
}
export function report(g: Grid, s: Step) {
  const lines = lineFlows(g, s.v);
  const generated = s.S.map((z, i) => add(z, c(g.buses[i].pd, g.buses[i].qd)));
  const demand = sum(g.buses.map((b) => c(b.pd, b.qd)));
  const total = sum(generated);
  const shunt = g.buses.reduce((a, b, i) => a + b.b * mag(s.v[i]) ** 2, 0);
  const losses = sum(lines.map((l) => l.loss));
  const balance = mag(sub(sub(total, demand), sub(losses, c(0, shunt))));
  const heat = lines.reduce((n, l) => n + l.mw, 0);
  const vmin = Math.min(...s.v.map(mag)),
    vmax = Math.max(...s.v.map(mag));
  return {
    lines,
    generated,
    total,
    demand,
    losses,
    shunt,
    balance,
    heat,
    vmin,
    vmax,
  };
}
export type Settings = {
  method?: Method;
  alpha?: number;
  max?: number;
  tol?: number;
  limits?: [number, number];
  start?: number;
  startAngle?: number;
};
export function solveFlow(
  grid: Grid,
  {
    method = "NR",
    alpha = 1.6,
    max = 80,
    tol = 1e-8,
    limits,
    start = 1,
    startAngle = 0,
  }: Settings = {},
) {
  positive(tol, start, alpha);
  finite(startAngle);
  if (
    !["NR", "GS", "FD"].includes(method) ||
    !Number.isInteger(max) ||
    max < 1 ||
    max > 250 ||
    tol >= 1 ||
    start > 3 ||
    alpha >= 2
  )
    throw Error("ตรวจวิธีคำนวณ จำนวนรอบเต็ม 1–250 และตัวเร่ง 0 < α < 2");
  const g: Grid = {
    lines: grid.lines,
    buses: grid.buses.map((b) => ({ ...b })),
  };
  const Y = admittance(g);
  const pv = g.buses.findIndex((b) => b.kind === "PV");
  if (limits) {
    finite(...limits);
    if (
      pv < 0 ||
      g.buses.filter((b) => b.kind === "PV").length !== 1 ||
      limits[0] >= limits[1]
    )
      throw Error("การจำกัด Q ต้องมี PV หนึ่งบัสและ Q ต่ำสุดน้อยกว่าค่าสูงสุด");
  }
  const relative = g.buses.length !== 2;
  let v = g.buses.map((b) =>
    b.kind === "PQ" ? polar(start, startAngle) : c(b.v),
  );
  const steps: Step[] = [];
  let converged = false,
    reason = "ครบจำนวนรอบก่อนถึงเกณฑ์",
    bound: number | undefined;
  let fd: ReturnType<typeof decoupled> | undefined;
  for (let k = 0; k <= max; k++) {
    const s: Step = evaluate(g, Y, v);
    steps.push(s);
    if (s.err <= tol) {
      // For the single controlled generator, settle PV before selecting a binding generator-Q limit.
      if (limits && bound === undefined) {
        const req = s.S[pv].im + g.buses[pv].qd;
        if (req < limits[0] - tol || req > limits[1] + tol) {
          bound = req < limits[0] ? limits[0] : limits[1];
          s.switched = bound;
          g.buses[pv].kind = "PQ";
          g.buses[pv].qg = bound;
          fd = undefined;
          // Show the new mismatch on the same voltage point. A mode change is not a sweep.
          Object.assign(s, evaluate(g, Y, v));
        }
      }
      if (s.err <= tol) {
        if (
          limits &&
          bound !== undefined &&
          (bound === limits[1]
            ? mag(v[pv]) > g.buses[pv].v + tol
            : mag(v[pv]) < g.buses[pv].v - tol)
        ) {
          reason = "ทิศแรงดันไม่สอดคล้องกับขีดจำกัด Q ตรวจจุดทำงาน";
          break;
        }
        converged = true;
        reason = "ลู่เข้าแล้ว";
        break;
      }
    }
    if (k === max) break;
    try {
      if (method === "GS") v = gauss(g, Y, s, alpha);
      else if (method === "NR") v = newton(Y, s, relative);
      else {
        fd ??= decoupled(Y, s.spec);
        v = fd.step(g, s);
      }
      if (v.some((x) => mag(x) < 1e-5 || mag(x) > 5))
        throw Error("แรงดันหลุดช่วงคำนวณ ลองปรับโหลดหรือตัวเร่ง");
    } catch (error) {
      reason = (error as Error).message;
      break;
    }
  }
  const final = steps[steps.length - 1];
  return {
    g,
    Y,
    steps,
    final,
    iterations: steps.length - 1,
    converged,
    reason,
    method,
    tol,
    bound,
    relative,
    fd,
    result: converged ? report(g, final) : undefined,
  };
}
export type Run = ReturnType<typeof solveFlow>;
export function dcFlow(g: Grid) {
  const n = g.buses.length;
  admittance(g);
  const D = matrix(n, n);
  for (const e of g.lines) {
    if (!e.on) continue;
    if (mag(sub(e.tap, c(1))) > 1e-10)
      throw Error("แบบจำลอง DC นี้ใช้แท็ปหนึ่งและไม่มีการเลื่อนเฟส");
    const b = c(1 / e.x);
    for (const [i, j] of [
      [e.i, e.j],
      [e.j, e.i],
    ]) {
      D[i][i] = add(D[i][i], b);
      D[i][j] = sub(D[i][j], b);
    }
  }
  const B = D.slice(1).map((r) => r.slice(1));
  const angles = [
    0,
    ...realSystem(B)(g.buses.slice(1).map((b) => b.pg - b.pd)),
  ];
  return {
    B,
    angles,
    mw: g.lines.map((e) =>
      e.on ? (100 * (angles[e.i] - angles[e.j])) / e.x : 0,
    ),
  };
}
export function compare(scenario: Scenario, settings: Settings) {
  const g = benchmark(scenario);
  const runs = (["GS", "NR", "FD"] as const).map((method) =>
    solveFlow(g, { ...settings, method }),
  );
  const ref = runs[1].final.v;
  const errors = runs.map((r) =>
    r.converged && runs[1].converged
      ? peak(r.final.v.map((v, i) => mag(sub(v, ref[i]))))
      : null,
  );
  return { runs, errors };
}
