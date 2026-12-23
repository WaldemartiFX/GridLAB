import {
  add,
  arg,
  c,
  div,
  finite,
  mag,
  mul,
  polar,
  positive,
  rad,
  sub,
} from "../math/complex";
import { seq } from "../math/matrix";
import { simulate, smib } from "./transientStability";

function machine(h: number, hz: number) {
  positive(h, hz);
  return 2 * Math.PI * hz;
}
function equilibrium(pm: number, K: number) {
  positive(pm, K);
  if (pm >= K) throw Error("ต้องมี Pm ต่ำกว่าเพดานกำลังส่งเพื่อเริ่มจากจุดสมดุลเสถียร");
  return Math.asin(pm / K);
}
export function rotor(
  H = 7.5,
  S = 500,
  f = 60,
  poles = 4,
  pm = 550,
  pe = 400,
  cycles = 15,
) {
  const ws = machine(H, f);
  positive(S, poles, cycles);
  finite(pm, pe);
  if (!Number.isInteger(poles / 2)) throw Error("จำนวนขั้วต้องเป็นจำนวนเต็มคู่");
  const wm = (ws * 2) / poles,
    ns = (120 * f) / poles,
    ke = H * S,
    J = (2 * ke * 1e6) / wm ** 2;
  const pa = (pm - pe) / S,
    torque = ((pm - pe) * 1e6) / wm,
    acc = (ws * pa) / (2 * H);
  const end = cycles / f;
  function at(t: number) {
    const dw = (pa * t) / (2 * H),
      angle = (acc * t * t) / 2 / rad;
    return { t, dw, angle, mech: (angle * 2) / poles, rpm: ns * (1 + dw) };
  }
  const result = at(end);
  if (Math.abs(result.dw) > 0.1)
    throw Error(
      "ความเร็วเบี่ยงเบนเกิน 10% ของความเร็วซิงโครนัส ลดระยะเวลาหรือกำลังเร่งเพื่อใช้สมมติฐานใกล้ความเร็วซิงโครนัส",
    );
  return {
    ns,
    wm,
    ke,
    J,
    pa,
    torque,
    acc,
    end,
    result,
    trace: seq(101).map((i) => at((end * i) / 100)),
  };
}
export function fromWR2(wr: number, rpm: number, s: number) {
  positive(wr, rpm, s);
  return (2.31e-10 * wr * rpm ** 2) / s;
}
export function inertia(
  s1 = 500,
  h1 = 4.8,
  s2 = 1333,
  h2 = 3.27,
  sbase = 100,
  pa1 = 50,
  pa2 = -50,
) {
  positive(s1, h1, s2, h2, sbase);
  finite(pa1, pa2);
  const energy = [s1 * h1, s2 * h2],
    h = energy.map((e) => e / sbase),
    p = [pa1 / sbase, pa2 / sbase];
  const sum = h[0] + h[1],
    reduced = (h[0] * h[1]) / sum,
    relative = (p[0] * h[1] - p[1] * h[0]) / sum;
  const acceleration = p.map((v, i) => (180 * 60 * v) / h[i]);
  return {
    energy,
    h,
    p,
    sum,
    reduced,
    relative,
    acceleration,
    dd: (180 * 60 * relative) / reduced,
    coi: (180 * 60 * (p[0] + p[1])) / sum,
  };
}
// Two equal lossless circuits. A bolted fault grounds a point on the lower one.
// Eliminating the sending bus gives Xtransfer = xg + xl + xg xl / (fraction xl).
export function parallelLine(
  pm = 1,
  xd = 0.2,
  xt = 0.1,
  xl = 0.4,
  location = 0.5,
  vt = 1,
) {
  positive(xd, xt, xl, vt);
  if (!(location > 0 && location < 1))
    throw Error("กำหนดตำแหน่งฟอลต์ภายในสายระหว่างสองบัส");
  const xext = xt + xl / 2,
    alpha = equilibrium(pm, vt / xext);
  const terminal = polar(vt, alpha / rad);
  const current = div(sub(terminal, c(1)), c(0, xext));
  const emf = add(terminal, mul(c(0, xd), current)),
    e = mag(emf),
    d0 = arg(emf)! * rad;
  const xg = xd + xt,
    xpre = xg + xl / 2,
    xpost = xg + xl,
    xfault = xpost + xg / location;
  if (!(d0 > 0 && d0 < Math.PI / 2))
    throw Error("จุดเริ่มต้นอยู่นอกช่วงมุมเสถียรของเครื่องกำเนิด");
  const pre = e / xpre,
    fault = e / xfault,
    post = e / xpost,
    acc = pm - fault * Math.sin(d0);
  return {
    terminal,
    current,
    emf,
    e,
    alpha,
    d0,
    xpre,
    xfault,
    xpost,
    pre,
    fault,
    post,
    acc,
  };
}
export function synchronizing(
  pm = 1,
  K = 2.1,
  H = 5,
  f = 60,
  perturb = 5,
  upper = false,
) {
  const ws = machine(H, f),
    low = equilibrium(pm, K);
  finite(perturb);
  const d = upper ? Math.PI - low : low,
    sp = K * Math.cos(d),
    rate = Math.sqrt((ws * Math.abs(sp)) / (2 * H));
  const fn = sp > 0 ? rate / (2 * Math.PI) : null;
  const predicted = sp * perturb * rad,
    actual = K * Math.sin(d + perturb * rad) - pm;
  const trace = seq(121).map((i) => {
    const offset = i / 2 - 30;
    return {
      offset,
      linear: sp * offset * rad,
      exact: K * Math.sin(d + offset * rad) - pm,
    };
  });
  return {
    d,
    sp,
    fn,
    period: fn === null ? null : 1 / fn,
    growth: sp < 0 ? rate : null,
    actual,
    predicted,
    trace,
  };
}
export function zeroTransfer(pm = 1, K = 2.1, H = 5, f = 60, ms = 200) {
  const ws = machine(H, f),
    d0 = equilibrium(pm, K),
    du = Math.PI - d0;
  finite(ms);
  if (ms < 0) throw Error("ระยะเวลาฟอลต์ต้องไม่ติดลบ");
  const cos = ((du - d0) * pm) / K - Math.cos(d0);
  if (Math.abs(cos) > 1) throw Error("ไม่มีรากมุมวิกฤตในโดเมนจริง");
  const cca = Math.acos(cos),
    cct = Math.sqrt((4 * H * (cca - d0)) / (ws * pm));
  const dc = d0 + (ws * pm * (ms / 1000) ** 2) / (4 * H);
  const acc = pm * (dc - d0);
  const dec =
    dc <= du ? K * (Math.cos(dc) - Math.cos(du)) - pm * (du - dc) : null;
  return {
    pm,
    pre: K,
    fault: 0,
    post: K,
    d0,
    dc,
    du,
    cca,
    cct,
    acc,
    dec,
    margin: dec === null ? null : dec - acc,
  };
}
export function transfer(
  pm = 1,
  pre = 2.1,
  fault = 0.808,
  post = 1.5,
  H = 5,
  f = 60,
  ms = 225,
) {
  positive(pre, fault, post, H, f, pm);
  finite(ms);
  if (ms < 0 || ms > 1000) throw Error("ระยะเวลาฟอลต์ต้องอยู่ในช่วง 0–1000 ms");
  if (fault >= Math.min(pre, post))
    throw Error("กรณีนี้กำหนดให้เพดานกำลังขณะฟอลต์ต่ำกว่าทั้งก่อนและหลังตัด");
  const r = simulate({
    ...smib,
    e: 1,
    pm,
    xPre: 1 / pre,
    xFault: 1 / fault,
    xPost: 1 / post,
    H,
    hz: f,
    on: 0,
    duration: ms / 1000,
    end: 1.5,
    dt: 0.002,
  });
  return {
    pm,
    ...r.parameters,
    dc: r.dc,
    cca: r.cca,
    cct: r.cct,
    acc: r.area?.acc ?? null,
    dec: r.area?.dec ?? null,
    margin: r.area?.margin ?? null,
    r,
  };
}
export function factors(H = 4, xd = 0.2, xl = 0.4, comp = 0, pm = 1, f = 60) {
  machine(H, f);
  positive(xd, xl, pm);
  if (!(comp >= 0 && comp < 1))
    throw Error("สัดส่วนชดเชยอนุกรมต้องอยู่ระหว่าง 0 ถึงน้อยกว่า 1");
  // Effective distributed X for this sensitivity study, held E' and V fixed.
  const x = xl * (1 - comp),
    xg = xd + 0.1;
  const pre = 1.05 / (xg + x / 2),
    post = 1.05 / (xg + x),
    fault = 1.05 / (3 * xg + x);
  const result = transfer(pm, pre, fault, post, H, f, 150);
  const { cct, cca, r } = result;
  if (!r.secure && (cct === null || cca === null))
    throw Error(r.reason || "ยังหาเวลาวิกฤตในช่วงที่กำหนดไม่ได้");
  // For D=0, δ(t) depends on t/√H for fixed power curves.
  const trace =
    cct === null
      ? []
      : seq(33).map((i) => ({
          h: 2 + i * 0.25,
          t: cct * Math.sqrt((2 + i * 0.25) / H),
        }));
  return {
    x,
    pre,
    post,
    fault,
    cca,
    cct,
    d0: r.parameters.d0,
    trace,
    reason: r.reason,
  };
}
export function clearingStudy(
  relay = 50,
  breaker = 5,
  H = 4,
  pm = 0.8,
  xpost = 1.2 / 1.4,
  hz = 50,
) {
  finite(relay, breaker);
  positive(hz, H, pm, xpost);
  if (relay < 0 || breaker < 0) throw Error("เวลาของรีเลย์และเบรกเกอร์ต้องไม่ติดลบ");
  const duration = relay / 1000 + breaker / hz;
  const r = simulate({
    ...smib,
    H,
    pm,
    xPost: xpost,
    hz,
    on: 0,
    duration,
    end: 2,
    dt: 0.002,
  });
  return {
    duration,
    r,
    reserve: r.cct === null ? null : r.cct - duration,
    cycles: r.cct === null ? null : (r.cct - relay / 1000) * hz,
  };
}
