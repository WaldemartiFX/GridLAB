import { finite, positive } from "../math/complex";
import { rk4, type State } from "../math/rk4";

export const smib = {
  H: 4,
  D: 0,
  pm: 0.8,
  e: 1.2,
  v: 1,
  xPre: 1.2 / 1.8,
  xFault: 8,
  xPost: 1.2 / 1.4,
  hz: 50,
  on: 0.5,
  duration: 0.15,
  end: 5,
  dt: 0.002,
};
export type Scenario = typeof smib;
export type Stage = "pre" | "fault" | "post";
export type Sample = State & { t: number; stage: Stage; pe: number };
export type Verdict =
  | "stable"
  | "lost"
  | "steady"
  | "no-equilibrium"
  | "marginal"
  | "short"
  | "outside";

export function model(p: Scenario) {
  const { H, D, pm, e, v, xPre, xFault, xPost, hz, on, duration, end, dt } = p;
  positive(H, pm, e, v, xPre, xFault, xPost, hz, end, dt);
  finite(D, on, duration);
  const clear = on + duration;
  if (D < 0 || on < 0 || duration < 0 || clear > end)
    throw Error("D และเวลาต้องไม่ติดลบ เวลาสิ้นสุดต้องครอบคลุมการตัดฟอลต์");
  const pre = (e * v) / xPre,
    fault = (e * v) / xFault,
    post = (e * v) / xPost,
    ws = 2 * Math.PI * hz;
  positive(pre, fault, post, ws);
  if (pm >= pre) throw Error("ไม่มีสมดุลเริ่มต้นที่เสถียร ต้องมี Pm < E′V/Xpre");
  if (
    end / dt > 100000 ||
    dt *
      Math.max(
        Math.sqrt((ws * Math.max(pre, post, fault)) / (2 * H)),
        D / (2 * H),
      ) >
      0.25
  )
    throw Error("ขั้นเวลาไม่เหมาะสม ลด Δt หรือจำกัดจำนวนขั้นไม่เกิน 100,000");
  const d0 = Math.asin(pm / pre),
    du = post > pm ? Math.PI - Math.asin(pm / post) : null;
  const rates =
    (max: number) =>
    ({ d, w }: State) => ({
      d: ws * w,
      w: (pm - max * Math.sin(d) - D * w) / (2 * H),
    });
  return { pre, fault, post, d0, du, clear, ws, rates };
}
type Model = ReturnType<typeof model>;
export function areas(pm: number, m: Model, dc: number) {
  if (m.du === null) throw Error("ไม่มีจุดสมดุลหลังตัดฟอลต์ที่เสถียร");
  const acc = pm * (dc - m.d0) + m.fault * (Math.cos(dc) - Math.cos(m.d0));
  const dec = m.post * (Math.cos(dc) - Math.cos(m.du)) - pm * (m.du - dc);
  return { acc, dec, margin: dec - acc };
}

// secure: even an uncleared fault turns the rotor back before δu, so no limit exists.
type Boundary = {
  cca: number | null;
  cct: number | null;
  reason: string;
  secure: boolean;
};
// Undamped outward swing only. Compare numerical kinetic energy to remaining
// post-fault potential barrier, independently of the analytical CCA.
function critical(p: Scenario, m: Model): Boundary {
  const { du, d0, pre, fault, post, ws } = m;
  const none = (reason: string, cca: number | null = null) => ({
    cca,
    cct: null,
    reason,
    secure: false,
  });
  const secure = {
    ...none(
      "เสถียรในการแกว่งครั้งแรกไม่ว่าจะตัดฟอลต์เมื่อใด เพราะโรเตอร์วกกลับเองก่อนถึง δu จึงไม่มี CCA และ CCT",
    ),
    secure: true,
  };
  if (du === null) return none("ไม่มีสมดุลหลังตัดฟอลต์ที่เสถียร");
  if (p.D !== 0) return none("คำนวณ CCA และ CCT เฉพาะกรณี D = 0");
  if (fault >= pre || fault >= post)
    return none("เกณฑ์นี้ต้องการ Pmax ขณะฟอลต์ต่ำกว่าทั้งก่อนและหลังฟอลต์");
  const initial = areas(p.pm, m, d0).dec;
  if (initial <= 1e-10) return none("ไม่มีระยะเผื่อเสถียรภาพแม้ตัดทันที");
  const cosine =
    (p.pm * (du - d0) + post * Math.cos(du) - fault * Math.cos(d0)) /
    (post - fault);
  // Clearing at once is stable here, so a root below -1 or beyond δu means no limit.
  if (cosine < -1) return secure;
  const cca = Math.acos(cosine);
  if (cca >= du) return secure;
  const rate = m.rates(fault);
  const residual = (s: State) =>
    s.d >= du ? -1 : areas(p.pm, m, s.d).dec - p.H * ws * s.w ** 2;
  let y = { d: d0, w: 0 },
    t = 0;
  const limit = p.end - p.on;
  while (t < limit) {
    const h = Math.min(p.dt, limit - t),
      next = rk4(y, h, rate);
    finite(next.d, next.w);
    if (next.w <= 0) return secure;
    if (residual(next) <= 0) {
      let lo = 0,
        hi = h;
      for (let k = 0; k < 40 && hi - lo > 1e-10; k++) {
        const mid = (lo + hi) / 2;
        if (residual(rk4(y, mid, rate)) > 0) lo = mid;
        else hi = mid;
      }
      return { cca, cct: t + (lo + hi) / 2, reason: "", secure: false };
    }
    y = next;
    t += h;
  }
  return none("ยังคร่อมราก CCT ไม่ได้ในช่วงเวลาที่กำหนด ลองเพิ่มเวลาสิ้นสุด", cca);
}

export function simulate(p: Scenario) {
  const m = model(p),
    { d0, du, clear, pre, fault, post } = m;
  const samples: Sample[] = [];
  let y = { d: d0, w: 0 },
    t = 0,
    max = d0;
  let verdict: Verdict = du === null ? "no-equilibrium" : "short";
  let faultTurn = false;
  function record(stage: Stage) {
    const pe = m[stage] * Math.sin(y.d);
    finite(pe, y.d, y.w);
    samples.push({ ...y, t, stage, pe });
    max = Math.max(max, y.d);
  }
  // Insert an exact endpoint in each stage, with right-continuous Pe at switches.
  function advance(stage: Stage, until: number) {
    const f = m.rates(m[stage]),
      start = t;
    for (let k = 1; t < until; k++) {
      record(stage);
      const nextTime = start + k * p.dt;
      const target = nextTime >= until - 1e-12 ? until : nextTime;
      if (target <= t) throw Error("ขั้นเวลาละเอียดเกินไป");
      const old = y;
      y = rk4(old, target - t, f);
      t = target;
      if (Math.abs(y.d - old.d) > Math.PI / 2)
        throw Error(
          "มุมเปลี่ยนเกิน 90° ในหนึ่งขั้น ลด Δt หรือย่นเวลาจำลองเพื่อให้เห็นรูปคลื่นหลังหลุดซิงโครไนซ์",
        );
      if (stage === "fault" && y.w < -1e-10) faultTurn = true;
      if (stage === "post" && du !== null && verdict === "short") {
        if (y.d >= du && y.w > 0) verdict = "lost";
        else if (old.w > 0 && y.w <= 0 && y.d < du) verdict = "stable";
      }
    }
  }
  advance("pre", p.on);
  advance("fault", clear);
  const dc = y.d;
  const applicable =
    du !== null &&
    p.D === 0 &&
    !faultTurn &&
    fault < pre &&
    fault < post &&
    dc >= d0 - 1e-12 &&
    dc <= du;
  const area = applicable ? areas(p.pm, m, dc) : null;
  if (du !== null) {
    if (dc >= du && y.w > 0) verdict = "lost";
    else if (faultTurn || y.w < -1e-10) verdict = "outside";
    else if (
      Math.abs(y.w) < 1e-12 &&
      Math.abs(post * Math.sin(dc) - p.pm) < 1e-11
    )
      verdict = "steady";
    else if (area && Math.abs(area.margin) < 1e-7) verdict = "marginal";
    else if (Math.abs(y.w) < 1e-12 && post * Math.sin(dc) > p.pm)
      verdict = "outside";
  }
  advance("post", p.end);
  record("post");
  const { rates, ...parameters } = m;
  return {
    samples,
    parameters,
    dc,
    max,
    area,
    verdict: verdict as Verdict,
    ...critical(p, m),
  };
}
export type Report = ReturnType<typeof simulate>;
