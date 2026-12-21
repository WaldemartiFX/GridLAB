import {
  add,
  arg,
  c,
  conj,
  div,
  finite,
  mag,
  mul,
  polar,
  positive,
  power,
  rad,
  sub,
} from "../math/complex";
import { apply, matrix, reduceBuses, seq, type Matrix } from "../math/matrix";
import { rk4, type State } from "../math/rk4";

// Tables 16.2–16.3, pu on 100 MVA. Internal nodes 1 and 2 include the transformers.
export function classicalNetwork(short = 4, xd1 = 0.067, xd2 = 0.1) {
  positive(xd1, xd2);
  if (short !== 4 && short !== 5) throw Error("เลือกตำแหน่งฟอลต์ใกล้บัส 4 หรือ 5");
  const pm = [3.5, 1.85],
    q = [0.712, 0.298],
    vt = [polar(1.03, 8.88), polar(1.02, 6.38)];
  const current = vt.map((v, i) => conj(div(c(pm[i], q[i]), v)));
  const emf = vt.map((v, i) => add(v, mul(c(0, [xd1, xd2][i]), current[i])));
  const d0 = emf.map((v) => arg(v)! * rad),
    e = emf.map(mag);
  const loads = [
    div(c(1, -0.44), c(1.018 ** 2)),
    div(c(0.5, -0.16), c(1.011 ** 2)),
  ];
  function build(tie: boolean) {
    const y = matrix(5, 5, () => c(0));
    function branch(a: number, b: number, r: number, x: number, B = 0) {
      const i = a - 1,
        j = b - 1,
        series = div(c(1), c(r, x));
      for (const [k, l] of [
        [i, j],
        [j, i],
      ]) {
        y[k][k] = add(y[k][k], add(series, c(0, B / 2)));
        y[k][l] = sub(y[k][l], series);
      }
    }
    branch(1, 4, 0, xd1 + 0.022);
    branch(2, 5, 0, xd2 + 0.04);
    branch(3, 4, 0.007, 0.04, 0.082);
    for (let k = 0; k < 2; k++) branch(3, 5, 0.008, 0.047, 0.098);
    if (tie) branch(4, 5, 0.018, 0.11, 0.226);
    loads.forEach((v, i) => (y[i + 3][i + 3] = add(y[i + 3][i + 3], v)));
    return y;
  }
  const full = build(true),
    opened = build(false);
  const grounded = full
    .filter((_, i) => i !== short - 1)
    .map((r) => r.filter((_, j) => j !== short - 1));
  const reduce = (Y: Matrix) =>
    reduceBuses(
      Y,
      Y.map(() => c(0)),
      Y.length === 5 ? [4, 5] : [4],
    ).Y;
  const pre = reduce(full),
    fault = reduce(grounded),
    post = reduce(opened);
  function electrical(Y: Matrix, angles: number[]) {
    const v = [
      polar(e[0], angles[0] / rad),
      polar(e[1], angles[1] / rad),
      c(1),
    ];
    return apply(Y, v).map((I, i) => power(v[i], I).re);
  }
  const initial = electrical(pre, d0);
  return {
    full,
    opened,
    grounded,
    pre,
    fault,
    post,
    emf,
    vt,
    e,
    pm,
    current,
    d0,
    loads,
    initial,
    electrical,
    short,
  };
}
// With bus 4 or 5 grounded and with line 4–5 isolated the two internal nodes
// have no mutual term. The common infinite bus fixes the angle reference.
export function multiSwing(ms = 225, h1 = 11.2, h2 = 8, short = 4) {
  positive(h1, h2);
  finite(ms);
  if (ms < 0 || ms > 500) throw Error("ใช้เวลาตัดฟอลต์ในช่วง 0–500 ms");
  const net = classicalNetwork(short),
    clear = ms / 1000,
    ws = 120 * Math.PI;
  const { pm, d0, e } = net;
  const h = [h1, h2];
  const law = (Y: Matrix, i: number) => {
    if (mag(Y[i][1 - i]) > 1e-10)
      throw Error("มีการเชื่อมโยงโดยตรงระหว่างเครื่อง ต้องแก้สมการร่วม");
    const pc = e[i] ** 2 * Y[i][i].re,
      K = e[i] * mag(Y[i][2]);
    const phase = K ? arg(Y[i][2])! * rad - Math.PI / 2 : 0;
    return { pc, K, phase, at: (d: number) => pc + K * Math.sin(d - phase) };
  };
  const fault = [0, 1].map((i) => law(net.fault, i)),
    post = [0, 1].map((i) => law(net.post, i));
  const barriers = post.map(({ pc, K, phase }, i) =>
    Math.abs(pm[i] - pc) < K
      ? phase + Math.PI - Math.asin((pm[i] - pc) / K)
      : null,
  );
  const state = d0.map((d) => ({ d, w: 0 }));
  const first = ["ยังไม่พบจุดวกกลับ", "ยังไม่พบจุดวกกลับ"];
  const trace: {
    t: number;
    angles: number[];
    speed: number[];
    pe: number[];
    during: boolean;
  }[] = [];
  let t = 0;
  function save() {
    const during = t < clear;
    trace.push({
      t,
      angles: state.map((y) => y.d / rad),
      speed: state.map((y) => y.w),
      pe: state.map((y, i) => (during ? fault : post)[i].at(y.d)),
      during,
    });
  }
  function stage(end: number, during: boolean) {
    const start = t;
    for (let k = 1; t < end; k++) {
      save();
      const target = start + k * 0.002 >= end - 1e-12 ? end : start + k * 0.002;
      for (const i of [0, 1]) {
        const y = state[i],
          curve = (during ? fault : post)[i];
        const next = rk4(y, target - t, (s) => ({
          d: ws * s.w,
          w: (pm[i] - curve.at(s.d)) / (2 * h[i]),
        }));
        finite(next.d, next.w);
        state[i] = next;
        const limit = barriers[i];
        if (limit === null) first[i] = "ไม่มีจุดสมดุล";
        else if (first[i] === "ยังไม่พบจุดวกกลับ") {
          if (next.d >= limit && next.w > 0) first[i] = "ข้ามมุมไม่เสถียร";
          else if (!during && y.w > 0 && next.w <= 0) first[i] = "วกกลับหลังตัด";
        }
      }
      t = target;
    }
  }
  stage(clear, true);
  stage(1, false);
  save();
  const atClear = trace.find((r) => r.t === clear)!;
  const separation = Math.max(
    ...trace.map((s) => Math.abs(s.angles[0] - s.angles[1])),
  );
  return {
    net,
    fault,
    post,
    trace,
    atClear,
    first,
    barriers,
    separation,
    clear,
  };
}

// Rounded scalar equations on pp. 732–734 for reproducing Tables 16.6 and 16.7.
export function tableMachine(index: number) {
  if (![0, 1].includes(index)) throw Error("เลือกเครื่อง 1 หรือ 2");
  const H = index ? 8 : 11.2,
    initial = index ? 16.19 : 20.82,
    pm = index ? 1.85 : 3.5;
  const pa = (deg: number, during: boolean) =>
    during
      ? index
        ? 1.6955 - 5.5023 * Math.sin((deg - 0.755) * rad)
        : 3.5
      : index
        ? 1.6696 - 6.4934 * Math.sin((deg - 0.847) * rad)
        : 2.8944 - 8.3955 * Math.sin((deg - 1.664) * rad);
  return { H, initial, pa, pm };
}
export function handSwing(clearMs = 225, stepMs = 50, index = 1) {
  const { initial, H, pa } = tableMachine(index);
  positive(clearMs, stepMs);
  if (
    clearMs > 500 ||
    stepMs < 5 ||
    stepMs > 50 ||
    !Number.isInteger((2 * clearMs) / stepMs) ||
    !Number.isInteger(1000 / stepMs)
  )
    throw Error(
      "วิธีในตารางกำหนดให้เวลาตัดตรงขอบหรือกึ่งกลางขั้น และขั้นเวลาหาร 1000 ms ลงตัว",
    );
  const k = ((180 * 60) / H) * (stepMs / 1000) ** 2;
  let angle = initial,
    delta = 0;
  const trace = seq(1000 / stepMs + 1).map((i) => {
    const ms = i * stepMs;
    const before = i === 0 ? 0 : pa(angle, ms <= clearMs);
    const after = pa(angle, ms < clearMs);
    const used = (before + after) / 2;
    const row = { ms, before, after, used, change: k * used, delta, angle };
    delta += row.change;
    angle += delta;
    return row;
  });
  return { trace, k, H, initial };
}

type Method = "Euler" | "RK4";
export function integrateMachine(
  index: number,
  clearMs: number,
  stepMs: number,
  method: Method = "RK4",
  endMs = 1000,
) {
  const { H, initial, pa } = tableMachine(index);
  positive(stepMs, endMs);
  finite(clearMs);
  if (
    clearMs < 0 ||
    clearMs > endMs ||
    stepMs > 50 ||
    endMs / stepMs > 10000 ||
    endMs > 2000
  )
    throw Error("ตรวจสอบระยะจำลอง เวลาตัด และขนาดขั้นเวลา");
  let y: State = { d: initial * rad, w: 0 },
    ms = 0;
  const trace: { ms: number; angle: number; dw: number; pa: number }[] = [];
  function record() {
    trace.push({
      ms,
      angle: y.d / rad,
      dw: y.w,
      pa: pa(y.d / rad, ms < clearMs),
    });
  }
  function stage(end: number, during: boolean) {
    const rate = (s: State) => ({
      d: 120 * Math.PI * s.w,
      w: pa(s.d / rad, during) / (2 * H),
    });
    const start = ms;
    for (let i = 1; ms < end; i++) {
      record();
      const next = start + i * stepMs >= end - 1e-10 ? end : start + i * stepMs;
      const dt = (next - ms) / 1000;
      if (!(dt > 0)) throw Error("ขั้นเวลาละเอียดเกินไป");
      if (method === "Euler") {
        const r = rate(y);
        y = { d: y.d + dt * r.d, w: y.w + dt * r.w };
      } else y = rk4(y, dt, rate);
      finite(y.d, y.w);
      ms = next;
    }
  }
  stage(clearMs, true);
  stage(endMs, false);
  record();
  return trace;
}
export function convergence(clear = 225, step = 25, index = 1) {
  const run = (dt: number, method: Method = "RK4") =>
    integrateMachine(index, clear, dt, method, 750);
  const ref = run(0.25).at(-1)!.angle;
  const euler = run(step, "Euler"),
    rk = run(step),
    half = run(step / 2);
  const rows = [euler, rk, half].map((t) => ({
    value: t.at(-1)!.angle,
    error: Math.abs(t.at(-1)!.angle - ref),
    steps: t.length - 1,
  }));
  return { ref, euler, rk, half, rows };
}
