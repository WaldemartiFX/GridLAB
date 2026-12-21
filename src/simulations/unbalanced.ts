import {
  type Complex as C,
  c,
  add,
  sub,
  mul,
  div,
  mag,
  polar,
  finite,
  positive,
} from "../math/complex";
import {
  matrix,
  conditioned,
  distance,
  seq,
  type Matrix,
} from "../math/matrix";
import { scale, sum, synth, lineVoltage, shift } from "./sequences";

const zero = c(0),
  one = c(1),
  j = (x: number) => c(0, x);
const neg = (x: C) => scale(x, -1);
const par = (x: C, y: C) => div(mul(x, y), add(x, y));
const pq = [0, 1, 2];
function nonnegative(...xs: number[]) {
  finite(...xs);
  if (xs.some((x) => x < 0)) throw Error("ขนาดและอิมพีแดนซ์ในแบบจำลองนี้ต้องไม่ติดลบ");
}
function busIndex(k: number) {
  if (!Number.isInteger(k) || k < 0 || k > 3) throw Error("เลือกบัส 1 ถึง 4");
}
export const kinds = ["SLG", "LL", "LLG", "3Φ"] as const;
export type FaultKind = (typeof kinds)[number];
export function bases(mva: number, kv: number) {
  positive(mva, kv);
  return {
    amp: mva / (Math.sqrt(3) * kv),
    phase: kv / Math.sqrt(3),
    ohm: kv ** 2 / mva,
  };
}
// q = 0,1,2. Zf is shared between b and c and earth for LLG.
export function shunt(kind: FaultKind, E: C, Z: C[], zf: C) {
  if (Z.length !== 3 || !kinds.includes(kind))
    throw Error("ระบุชนิดฟอลต์และอิมพีแดนซ์ทั้งสามลำดับ");
  finite(E.re, E.im);
  nonnegative(zf.re, zf.im, ...Z.flatMap((z) => [z.re, z.im]));
  positive(...Z.map(mag));
  const [z0, z1, z2] = Z,
    g = add(z0, scale(zf, 3));
  let I: C[];
  switch (kind) {
    case "SLG": {
      const i = div(E, sum([g, z1, z2]));
      I = [i, i, i];
      break;
    }
    case "LL": {
      const i = div(E, sum([z1, z2, zf]));
      I = [zero, i, neg(i)];
      break;
    }
    case "LLG": {
      const i = div(E, add(z1, par(z2, g)));
      const v = div(neg(i), add(g, z2));
      I = [mul(v, z2), i, mul(v, g)];
      break;
    }
    case "3Φ":
      I = [zero, div(E, add(z1, zf)), zero];
      break;
  }
  const V = Z.map((z, q) => sub(q === 1 ? E : zero, mul(z, I[q]))),
    currents = synth(I),
    volts = synth(V),
    lines = lineVoltage(volts),
    earth = sum(currents);
  const [ia, ib, ic] = currents,
    [va, vb, vc] = volts;
  const checks: [string, C][] =
    kind === "SLG"
      ? [
          ["Ib", ib],
          ["Ic", ic],
          ["Va − Zf Ia", sub(va, mul(zf, ia))],
        ]
      : kind === "LL"
        ? [
            ["Ia", ia],
            ["Ib + Ic", add(ib, ic)],
            ["Vbc − Zf Ib", sub(lines[1], mul(zf, ib))],
          ]
        : kind === "LLG"
          ? [
              ["Ia", ia],
              ["Vb − Vc", sub(vb, vc)],
              ["Vb − Zf Ig", sub(vb, mul(zf, earth))],
            ]
          : volts.map((v, i) => [
              "V" + "abc"[i] + " − Zf I" + "abc"[i],
              sub(v, mul(zf, currents[i])),
            ]);
  const error = Math.max(
    ...checks.map(([, v]) => mag(v)),
    mag(sub(earth, scale(I[0], 3))),
  );
  return {
    kind,
    E,
    Z,
    zf,
    I,
    V,
    currents,
    volts,
    lines,
    earth,
    checks,
    error,
    peak: Math.max(...currents.map(mag)),
  };
}
export type Fault = ReturnType<typeof shunt>;

// Four physical buses. The internal transformer taps have already been eliminated.
export function fourBuses(yy: boolean, xn = 0.05, line = 0.15, line0 = 0.5) {
  positive(line, line0);
  nonnegative(xn);
  const xg = 0.04 + 3 * xn;
  function build(q: number) {
    const Y = matrix(4, 4);
    function branch(a: number, b: number, x: number) {
      const adm = j(-1 / x);
      Y[a][a] = add(Y[a][a], adm);
      if (b >= 0) {
        Y[b][b] = add(Y[b][b], adm);
        Y[a][b] = Y[b][a] = sub(Y[a][b], adm);
      }
    }
    branch(0, -1, q ? 0.2 : xg);
    branch(3, -1, q ? 0.2 : xg);
    branch(1, 2, q ? line : line0);
    if (q || yy) {
      branch(0, 1, 0.08);
      branch(2, 3, 0.08);
    } else branch(1, -1, 0.08);
    return { Y, Z: conditioned(Y).inverse };
  }
  const normal = build(1),
    ground = build(0);
  return {
    xg,
    Z: [ground.Z, normal.Z, normal.Z],
    Y: [ground.Y, normal.Y, normal.Y],
    yy,
  };
}
const zone = (k: number) => (k === 1 || k === 2 ? 1 : 0);
export function study(
  kind: FaultKind,
  k: number,
  yy: boolean,
  E: number,
  zf: C,
  xn = 0.05,
  line = 0.15,
  line0 = 0.5,
) {
  busIndex(k);
  positive(E);
  const net = fourBuses(yy, xn, line, line0),
    Z = net.Z.map((z) => z[k][k]),
    f = shunt(kind, c(E), Z, zf);
  const buses = seq(4).map((b) => {
    const angle = yy ? 0 : (zone(b) - zone(k)) * 30;
    const V = net.Z.map((z, q) =>
      sub(q === 1 ? c(E) : zero, mul(z[b][k], f.I[q])),
    );
    const local = angle ? shift(V, angle) : V,
      phase = synth(local);
    const base = bases(100, zone(b) ? 345 : 20);
    const machine = zone(b)
      ? null
      : V.map((v, q) =>
          div(sub(q === 1 ? c(E) : zero, v), j(q ? 0.2 : net.xg)),
        );
    const source = machine
      ? synth(angle ? shift(machine, angle) : machine)
      : null;
    return { base, V, local, angle, phase, lines: lineVoltage(phase), source };
  });
  return { net, f, buses, base: buses[k].base };
}
// The contribution directed toward the fault is positive on both sides.
export function motors(
  loaded: boolean,
  mw: number,
  pf: number,
  eta: number,
  xn: number,
  rf: number,
) {
  nonnegative(mw, xn, rf);
  positive(pf, eta);
  if (pf > 1 || eta > 1) throw Error("ตัวประกอบกำลังและประสิทธิภาพต้องไม่เกิน 1");
  const load = loaded
    ? polar(mw / (7.5 * eta * pf), (-Math.acos(pf) * 180) / Math.PI)
    : zero;
  const f = shunt("SLG", one, [j(0.06 + 3 * xn), j(0.12), j(0.12)], c(rf));
  const tx = [zero, add(scale(f.I[1], 0.6), load), scale(f.I[2], 0.6)];
  const motor = f.I.map((v, q) => sub(v, tx[q]));
  const low = synth(tx),
    local = synth(motor),
    high = synth(shift(tx, 30));
  return {
    load,
    f,
    tx,
    motor,
    low,
    local,
    high,
    base: bases(7.5, 0.6),
    upper: bases(7.5, 4.16),
    error: distance(
      low.map((x, i) => add(x, local[i])),
      f.currents,
    ),
  };
}
export function tapFault(
  location: number,
  x1: number,
  x0: number,
  rf: number,
  farGround: boolean,
  zeroLocation = location,
) {
  positive(x1, x0);
  nonnegative(location, zeroLocation, rf);
  if (location > 1 || zeroLocation > 1)
    throw Error("ระบุตำแหน่งบนสายระหว่าง 0 ถึง 1");
  const left = 0.1 + x0 * zeroLocation,
    right = 0.1 + x0 * (1 - zeroLocation);
  const z0 = farGround ? (left * right) / (left + right) : left,
    z1 = 0.3 + x1 * location;
  const f = shunt("SLG", one, [j(z0), j(z1), j(z1)], c(rf));
  const right0 = farGround ? scale(f.I[0], left / (left + right)) : zero;
  const left0 = sub(f.I[0], right0);
  const fromLeft = synth([left0, f.I[1], f.I[2]]),
    fromRight = synth([right0, zero, zero]);
  const generator = synth(shift([zero, f.I[1], f.I[2]], -30));
  return {
    f,
    left,
    right: farGround ? right : null,
    left0,
    right0,
    fromLeft,
    fromRight,
    generator,
    delta: fromLeft.map((z) => scale(z, 1 / Math.sqrt(3))),
    base: bases(100, 345),
    error: distance(
      fromLeft.map((z, i) => add(z, fromRight[i])),
      f.currents,
    ),
  };
}

export function gapImpedance(z: Matrix, line: C) {
  positive(mag(line));
  const th = sub(add(z[1][1], z[2][2]), add(z[1][2], z[2][1]));
  const diff = sub(line, th);
  return mag(diff) <= 1e-11 * Math.max(mag(line), mag(th))
    ? null
    : div(mul(line, line), diff);
}
export function broken(
  two: boolean,
  yy: boolean,
  mva: number,
  pf: number,
  line = 0.15,
  line0 = 0.5,
) {
  positive(pf, line, line0);
  nonnegative(mva);
  if (pf > 1) throw Error("ตัวประกอบกำลังต้องไม่เกิน 1");
  const iPre = polar(mva / 100, (-Math.acos(pf) * 180) / Math.PI);
  const net = fourBuses(yy, 0.05, line, line0),
    span = [j(line0), j(line), j(line)];
  const zp = net.Z.map((z, q) => gapImpedance(z, span[q])),
    [z0, z1, z2] = zp;
  if (!z1 || !z2) throw Error("วงจรตัวอย่างต้องมีทางลำดับบวกและลบ");
  const E = mul(z1, iPre);
  let drop: C[], I: C[];
  if (two) {
    const i = z0 ? div(E, sum([z1, z2, z0])) : zero;
    I = [i, i, i];
    drop = [z0 ? neg(mul(i, z0)) : neg(E), sub(E, mul(i, z1)), neg(mul(i, z2))];
  } else {
    const v = div(iPre, sum(zp.map((z) => (z ? div(one, z) : zero))));
    drop = [v, v, v];
    I = [z0 ? neg(div(v, z0)) : zero, sub(iPre, div(v, z1)), neg(div(v, z2))];
  }
  const changes = (b: number) =>
    net.Z.map((z, q) => mul(sub(z[b][1], z[b][2]), div(drop[q], span[q])));
  const v3 = changes(2),
    v2 = changes(1);
  v3[1] = add(one, v3[1]);
  v2[1] = sum([one, mul(span[1], iPre), v2[1]]);
  const currents = synth(I),
    gaps = synth(drop),
    phase = synth(v3);
  const check = two
    ? [gaps[0], currents[1], currents[2]]
    : [currents[0], gaps[1], gaps[2]];
  const err = distance(
    v2,
    v3.map((v, q) => sum([v, drop[q], mul(span[q], I[q])])),
  );
  return {
    zp,
    E,
    iPre,
    drop,
    I,
    v2,
    v3,
    currents,
    gaps,
    phase,
    base: bases(100, 345),
    error: Math.max(err, ...check.map(mag)),
  };
}
export function compare(
  e: number,
  x1: number,
  x2: number,
  x0: number,
  rf: number,
  xf: number,
) {
  positive(e, x1, x2, x0);
  nonnegative(rf, xf);
  const point = (kind: FaultKind, r: number) =>
    shunt(kind, c(e), [j(x0), j(x1), j(x2)], c(r, xf));
  const cases = kinds.map((k) => point(k, rf));
  const rows = seq(101).map((n) => [
    n / 100,
    ...kinds.map((k) => point(k, n / 100).peak),
  ]);
  return { cases, rows };
}
