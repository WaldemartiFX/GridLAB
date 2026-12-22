import type { Project, Branch } from "./gridProject";
import type { FaultKind } from "./unbalanced";

// ABB REF601 IEC manual, §4.7.2. Ideal mathematical curves, without firmware limits.
export const curves = {
  NI: { name: "Normal inverse", k: 0.14, alpha: 0.02 },
  VI: { name: "Very inverse", k: 13.5, alpha: 1 },
  EI: { name: "Extremely inverse", k: 80, alpha: 2 },
};
export type Relay = {
  at: string;
  element: "phase" | "ground";
  curve: keyof typeof curves;
  pickup: number;
  tms: number;
  high: number; // independent instantaneous stage, zero disables it
  breaker: number; // ms
  fail: boolean;
};
export type Protection = {
  kind: FaultKind;
  target: string;
  percent: number;
  r: number;
  x: number;
  xg: number;
  x2: number;
  x0: number;
  xn: number;
  ratio: number;
  margin: number;
  primary: Relay;
  backup: Relay;
};
export const branchId = (e: Branch) => (e.type === "line" ? "L" : "T") + e.id;
export const locations = (p: Project) => [
  ...p.buses.map((b) => "B" + b.id),
  ...p.branches.filter((e) => e.on && e.type === "line").map(branchId),
];
export const meters = (p: Project) => [
  ...p.branches.filter((e) => e.on).map(branchId),
  ...p.buses.filter((b) => b.gen).map((b) => "G" + b.id),
];
export function defaults(p: Project): Protection {
  const choices = meters(p),
    edges = p.branches.filter((e) => e.on);
  const dest =
    p.buses.find(
      (b) =>
        b.load &&
        !b.gen &&
        edges.filter((e) => e.from === b.id || e.to === b.id).length === 1,
    ) ??
    p.buses.find((b) => b.load && !b.gen) ??
    p.buses.at(-1);
  const id = dest?.id;
  const near =
    edges.find((e) => e.to === id) ?? edges.find((e) => e.from === id);
  const other = near?.from === id ? near?.to : near?.from;
  const upstream =
    edges.find((e) => e !== near && e.to === other) ??
    edges.find((e) => e !== near && e.from === other);
  const first = near ? branchId(near) : choices[0];
  const second = upstream
    ? branchId(upstream)
    : choices.find((k) => k !== first);
  function device(at: string | undefined, backup: boolean): Relay {
    return {
      at: at ?? "",
      element: "phase",
      curve: "NI",
      pickup: backup ? 1 : 0.8,
      tms: backup ? 0.2 : 0.08,
      high: 0,
      breaker: 60,
      fail: false,
    };
  }
  return {
    kind: "3Φ",
    target: "B" + (id ?? 1),
    percent: 50,
    r: 0,
    x: 0,
    xg: 0.2,
    x2: 0.2,
    x0: 0.08,
    xn: 0,
    ratio: 3,
    margin: 0.2,
    primary: device(first, false),
    backup: device(second, true),
  };
}
export function attached(p: Project, a: Protection) {
  const m = meters(p);
  return (
    locations(p).includes(a.target) &&
    m.includes(a.primary.at) &&
    m.includes(a.backup.at)
  );
}
function ensure(value: unknown): asserts value {
  if (!value) throw Error("ข้อมูลการจำลองฟอลต์หรือรีเลย์ไม่ถูกต้อง");
}
function keys(obj: object, fields: string) {
  const names = fields.split(" ");
  ensure(
    obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      Object.keys(obj).length === names.length &&
      names.every((k) => Object.hasOwn(obj, k)),
  );
}
function between(v: number, a: number, b: number) {
  ensure(Number.isFinite(v) && v >= a && v <= b);
}
function checkRelay(d: Relay) {
  keys(d, "at element curve pickup tms high breaker fail");
  ensure(typeof d.at === "string" && /^[LTG][1-9]\d{0,3}$/.test(d.at));
  ensure(d.element === "ground" || d.element === "phase");
  ensure(
    typeof d.curve === "string" &&
      Object.hasOwn(curves, d.curve) &&
      typeof d.fail === "boolean",
  );
  between(d.pickup, 0.01, 100);
  between(d.tms, 0.01, 3);
  between(d.high, 0, 200);
  between(d.breaker, 1, 2000);
}
export function checkProtection(a: Protection) {
  keys(a, "kind target percent r x xg x2 x0 xn ratio margin primary backup");
  ensure(
    ["3Φ", "SLG", "LL", "LLG"].includes(a.kind) &&
      typeof a.target === "string" &&
      /^[BL][1-9]\d{0,3}$/.test(a.target),
  );
  between(a.percent, 1, 99);
  for (const z of [a.r, a.x, a.xn, a.margin]) between(z, 0, 5);
  for (const x of [a.xg, a.x2, a.x0]) between(x, 0.001, 5);
  between(a.ratio, 0.1, 15);
  checkRelay(a.primary);
  checkRelay(a.backup);
  ensure(a.primary.at !== a.backup.at);
}
export function operate(d: Relay, current: number) {
  if (!Number.isFinite(current) || current < 0)
    throw Error("กระแสรีเลย์ต้องเป็นจำนวนจริงที่ไม่ติดลบ");
  if (d.high > 0 && current >= d.high) return 0;
  const M = current / d.pickup;
  if (M <= 1) return Infinity;
  const { k, alpha } = curves[d.curve];
  return (d.tms * k) / Math.expm1(alpha * Math.log(M));
}
export function grading(a: Protection, amplitudes: number[]) {
  const t1 = operate(a.primary, amplitudes[0]),
    t2 = operate(a.backup, amplitudes[1]);
  const gap =
    Number.isFinite(t1) && Number.isFinite(t2)
      ? t2 - t1 - a.primary.breaker / 1000
      : null;
  return { t1, t2, gap, pass: gap === null ? null : gap + 1e-10 >= a.margin };
}
