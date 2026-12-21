import { finite, positive } from "../math/complex";

// P in MW, f in $/h, f' in $/MWh. The factor 1/2 follows (13.1).
export type Unit = {
  a: number;
  b: number;
  c: number;
  min: number;
  max: number;
};
export const fleet: readonly Unit[] = [
  { a: 0.008, b: 8, c: 500, min: 100, max: 625 },
  { a: 0.0096, b: 6.4, c: 400, min: 100, max: 625 },
  { a: 0.01, b: 7.9, c: 600, min: 75, max: 600 },
  { a: 0.011, b: 7.5, c: 400, min: 75, max: 500 },
];
export const pair = fleet.slice(0, 2);
export const sum = (values: number[]) => values.reduce((s, x) => s + x, 0);
function validate(u: Unit) {
  positive(u.a, u.max);
  finite(u.b, u.c, u.min);
  if (u.b < 0 || u.c < 0 || u.min < 0 || u.min >= u.max)
    throw Error("ตรวจช่วงกำลังผลิตและต้นทุนของเครื่อง");
}
export function cost(u: Unit, p: number) {
  validate(u);
  finite(p);
  if (p < 0) throw Error("กำลังผลิตต้องไม่ติดลบ");
  const hourly = ((u.a * p) / 2 + u.b) * p + u.c,
    marginal = u.a * p + u.b;
  finite(hourly, marginal);
  return { hourly, marginal, average: p > 0 ? hourly / p : null };
}
const clamp = (p: number, u: Unit) => Math.max(u.min, Math.min(p, u.max));
export function dispatch(units: readonly Unit[], demand: number) {
  finite(demand);
  if (!units.length) throw Error("ต้องมีเครื่องเดินอยู่");
  units.forEach(validate);
  const lower = sum(units.map((u) => u.min)),
    upper = sum(units.map((u) => u.max));
  if (demand < lower || demand > upper)
    throw Error("โหลดอยู่นอกช่วง " + lower + "–" + upper + " MW ของเครื่องที่เดินอยู่");
  // Total MW is linear between consecutive marginal-cost breakpoints.
  const stops = units
    .flatMap((u) => [u.a * u.min + u.b, u.a * u.max + u.b])
    .sort((a, b) => a - b);
  const output = (lambda: number) =>
    units.map((u) => clamp((lambda - u.b) / u.a, u));
  let lambda = stops[0],
    previous = lower;
  for (const stop of stops.slice(1)) {
    const total = sum(output(stop));
    if (demand <= total + 1e-10) {
      if (total > previous + 1e-12)
        lambda += ((stop - lambda) * (demand - previous)) / (total - previous);
      break;
    }
    lambda = stop;
    previous = total;
  }
  const p = output(lambda),
    residual = sum(p) - demand;
  finite(lambda, residual);
  if (Math.abs(residual) > 1e-7) throw Error("แบ่งโหลดไม่สำเร็จ โปรดตรวจพิกัด");
  const costs = p.map((v, i) => cost(units[i], v));
  const hourly = sum(costs.map((x) => x.hourly));
  return { lambda, p, costs, hourly, residual };
}

// Fixed four-hour blocks. State labels match the combinations in Table 13.6.
export const states = [
  { name: "x1", on: [0, 1, 2, 3] },
  { name: "x2", on: [0, 1, 2] },
  { name: "x3", on: [0, 1, 3] },
  { name: "x9", on: [0, 1] },
];
export const daily = [1100, 1400, 1600, 1800, 1400, 1100];
export function candidates(load: number, reserve = 0, offline4 = false) {
  finite(load, reserve);
  if (load <= 0 || reserve < 0) throw Error("ตรวจโหลดและกำลังสำรอง");
  return states.map(({ name, on }, id) => {
    const units = on.map((i) => fleet[i]),
      min = sum(units.map((u) => u.min)),
      max = sum(units.map((u) => u.max));
    const reason =
      offline4 && on.includes(3)
        ? "G4 หยุดซ่อม"
        : load < min
          ? "ต่ำกว่า Pmin"
          : load > max
            ? "เกิน Pmax"
            : load + reserve > max
              ? "สำรองไม่พอ"
              : "";
    const ed = reason ? null : dispatch(units, load);
    const p = fleet.map((_, i) => ed?.p[on.indexOf(i)] ?? 0);
    return {
      id,
      name,
      on,
      min,
      max,
      reason,
      ed,
      p,
      production: ed ? 4 * ed.hourly : null,
    };
  });
}
export function switching(
  from: number,
  to: number,
  start: number,
  stop: number,
) {
  finite(start, stop);
  if (start < 0 || stop < 0 || !states[from] || !states[to])
    throw Error("ตรวจสถานะและค่าเริ่มหรือหยุดเครื่อง");
  const a = states[from].on,
    b = states[to].on;
  return (
    start * b.filter((i) => !a.includes(i)).length +
    stop * a.filter((i) => !b.includes(i)).length
  );
}
// Reference-only inputs, in dollars per four-hour block. Never substitute
// these entries into the continuous economic dispatch or return them as MW.
const published: Record<number, (number | null)[]> = {
  1100: [45848, 45848, 44792, 45868],
  1400: [58428, 59356, 58236, null],
  1600: [70908, 68976, 67856, null],
  1800: [76472, 79184, null, null],
};
export function commitment(
  loads: readonly number[] = daily,
  start = 3000,
  stop = 1500,
  reserve = 0,
  maintenance = false,
  tabulated = false,
) {
  if (loads.length !== 6) throw Error("ต้องระบุโหลด 6 ช่วง");
  if (tabulated && loads.some((x) => !Object.hasOwn(published, x)))
    throw Error("ไม่มีต้นทุนตารางสำหรับระดับโหลดนี้");
  switching(0, 0, start, stop);
  const stages = loads.map((load, k) =>
    candidates(load, reserve, maintenance && k >= 4)
      .filter((s) => !s.reason && ((k > 0 && k < 5) || s.id === 3))
      .map((s) =>
        tabulated
          ? { ...s, production: published[load][s.id], ed: null, p: [] }
          : s,
      ),
  );
  const bad = stages.findIndex((rows) => !rows.length);
  if (bad >= 0)
    throw Error(
      "ไม่มีชุดเครื่องที่ใช้ได้ในช่วง " +
        (bad + 1) +
        " ตรวจโหลด สำรอง และสถานะบังคับต้นวันกับท้ายวัน",
    );
  type Node = (typeof stages)[number][number] & {
    total: number;
    next: number;
    change: number;
  };
  const layers: Node[][] = [];
  let arcs = 0;
  for (let k = 5; k >= 0; k--) {
    layers[k] = stages[k].map((s) => {
      if (k === 5) return { ...s, total: s.production!, next: -1, change: 0 };
      const options = layers[k + 1].map((t) => {
        arcs++;
        const change = switching(s.id, t.id, start, stop);
        return {
          ...s,
          change,
          next: t.id,
          total: s.production! + change + t.total,
        };
      });
      return options.reduce((a, b) => (a.total <= b.total ? a : b));
    });
  }
  const path: Node[] = [layers[0][0]];
  for (let k = 1; k < 6; k++)
    path.push(layers[k].find((s) => s.id === path[k - 1].next)!);
  const greedy = stages.map((rows) =>
    rows.reduce((a, b) => (a.production! <= b.production! ? a : b)),
  );
  const greedyTotal = sum(
    greedy.map(
      (s, k) =>
        s.production! +
        (k ? switching(greedy[k - 1].id, s.id, start, stop) : 0),
    ),
  );
  const production = sum(path.map((s) => s.production!)),
    changes = sum(path.map((s) => s.change)),
    total = path[0].total;
  finite(total, greedyTotal);
  return {
    layers,
    path,
    production,
    changes,
    total,
    greedy,
    greedyTotal,
    arcs,
  };
}

// Primary response is a sequence of steady states. No physical time integration.
export function droop(
  load: number,
  f: number,
  rating: number[],
  rPercent: number[],
) {
  finite(load);
  positive(f, ...rating, ...rPercent);
  if (!rating.length || rating.length !== rPercent.length)
    throw Error("ระบุพิกัดและ droop ให้ครบทุกเครื่อง");
  const response = rating.map((s, i) => s / ((rPercent[i] / 100) * f));
  const df = -load / sum(response),
    p = response.map((k) => -k * df);
  finite(df, ...p);
  if (f + df <= 0) throw Error("ความถี่นอกขอบเขตของแบบจำลอง");
  return { response, df, hz: f + df, p };
}
export function areaControl(loss = 400, gain = 0.5, biasB = -1500, area = 1) {
  finite(loss, gain, biasB);
  if (
    !Number.isInteger(area) ||
    area < 0 ||
    area > 2 ||
    loss < 0 ||
    loss > 1000 ||
    gain < 0 ||
    gain > 1 ||
    biasB > 0 ||
    biasB < -3000
  )
    throw Error("ตรวจพื้นที่ ขนาดเหตุ เกน และเครื่องหมาย Bf");
  const rating = [16000, 12000, 6400],
    r = [2, 1.25, 1],
    schedule = [0, 500, -500],
    bias = [-1200, biasB, -950];
  const shock = rating.map((_, i) => (i === area ? loss : 0));
  let reference = [0, 0, 0];
  return Array.from({ length: 21 }, (_, k) => {
    const { df, p } = droop(loss - sum(reference), 60, rating, r);
    const raised = reference.map((x, i) => x + p[i]);
    const net = raised.map((x, i) => x - shock[i]);
    const interchange = net.map((x, i) => x + schedule[i]);
    const ace = net.map((x, i) => x - 10 * bias[i] * df);
    const snapshot = { k, df, reference, p, raised, net, interchange, ace };
    reference = reference.map((x, i) => x - gain * ace[i]);
    return snapshot;
  });
}
