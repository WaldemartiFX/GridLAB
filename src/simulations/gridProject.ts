import { arg, c, mag } from "../math/complex";
import { benchmark, solveFlow, type Grid, type Step } from "./powerFlow";
import type { Matrix } from "../math/matrix";
import { attached, checkProtection, type Protection } from "./relay";

export type Point = { x: number; y: number };
export type Generator = {
  mw: number;
  v: number;
  limited: boolean;
  min: number;
  max: number;
};
export type Demand = { mw: number; mvar: number };
export type Node = Point & {
  id: number;
  kv: number;
  shunt?: number; // Mvar injected at 1 pu. Negative for reactors.
  gen?: Generator;
  load?: Demand;
};
export type Branch = {
  id: number;
  from: number;
  to: number;
  type: "line" | "transformer";
  r: number;
  x: number;
  b: number;
  tap: number;
  rating: number;
  on: boolean;
};
export type Project = {
  version: 1;
  protection?: Protection;
  study?: "three" | "five" | "14" | "30" | "57" | "118";
  slack: number | null;
  buses: Node[];
  branches: Branch[];
};
export type Tool = "select" | "bus" | "gen" | "load" | Branch["type"];
export type Choice = { kind: Exclude<Tool, "select">; id: number };
export const base = 100;
export const bounds = { x: [62, 778], y: [110, 350] } as const;
export const limits = { buses: 120, branches: 240 };
export const newGen = (mw = 60, v = 1.02): Generator => ({
  mw,
  v,
  limited: false,
  min: -100,
  max: 100,
});
export const nextId = (xs: { id: number }[]) =>
  1 + Math.max(0, ...xs.map((b) => b.id));
export function atPoint(p: Point): Point {
  const fit = (v: number, [a, b]: readonly number[]) =>
    Math.min(b, Math.max(a, Math.round(v / 5) * 5));
  return { x: fit(p.x, bounds.x), y: fit(p.y, bounds.y) };
}
export function connection(
  id: number,
  from: number,
  to: number,
  type: Branch["type"],
): Branch {
  return {
    id,
    from,
    to,
    type,
    on: true,
    r: type === "line" ? 0.012 : 0.004,
    x: type === "line" ? 0.09 : 0.06,
    b: type === "line" ? 0.02 : 0,
    tap: 1,
    rating: 150,
  };
}
export function emptyProject(): Project {
  return { version: 1, slack: null, buses: [], branches: [] };
}
export function example(): Project {
  const buses: Node[] = [
    { id: 1, x: 105, y: 130, kv: 13.8, gen: newGen(100, 1.03) },
    { id: 2, x: 380, y: 130, kv: 230 },
    { id: 3, x: 725, y: 130, kv: 230, gen: newGen(85, 1.02) },
    { id: 4, x: 380, y: 330, kv: 230, load: { mw: 45, mvar: 12 } },
    { id: 5, x: 725, y: 330, kv: 230, load: { mw: 80, mvar: 26 } },
    { id: 6, x: 105, y: 330, kv: 115, load: { mw: 65, mvar: 18 } },
  ];
  const branches = [
    [1, 2],
    [2, 3],
    [2, 4],
    [2, 5],
    [3, 5],
    [4, 5],
    [4, 6],
  ].map(([i, j], k) =>
    connection(k + 1, i, j, k === 0 || k === 6 ? "transformer" : "line"),
  );
  return { version: 1, slack: 1, buses, branches };
}
// Chapter 9 uses zero-based indices, individual end shunts and per-unit schedules.
export function fourBusProject(): Project {
  const g = benchmark();
  return {
    version: 1,
    slack: 1,
    buses: g.buses.map((b, i) => ({
      id: i + 1,
      x: i % 2 ? 665 : 175,
      y: i < 2 ? 125 : 335,
      kv: 230,
      ...(b.kind === "PQ" ? {} : { gen: newGen(b.pg * base, b.v) }),
      load: { mw: +(b.pd * base).toFixed(6), mvar: +(b.qd * base).toFixed(6) },
    })),
    branches: g.lines.map((e, i) => ({
      ...connection(i + 1, e.i + 1, e.j + 1, "line"),
      r: e.r,
      x: e.x,
      b: e.half * 2,
      rating: 300,
    })),
  };
}

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason);
}
function range(n: number, a: number, b: number, label: string) {
  check(
    Number.isFinite(n) && n >= a && n <= b,
    label + " ต้องอยู่ในช่วง " + a + " ถึง " + b,
  );
}
function checkId(id: number) {
  check(Number.isSafeInteger(id) && id > 0 && id <= 9999, "รหัสอุปกรณ์ไม่ถูกต้อง");
}
function shape(o: unknown, keys: string) {
  check(
    o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.keys(o).every((k) => keys.split(" ").includes(k)),
    "โครงสร้างข้อมูลของอุปกรณ์ไม่ถูกต้อง",
  );
}
// Incomplete drawings can be saved. Connectivity and operating constraints are checked separately.
export function validate(p: Project) {
  shape(p, "version slack buses branches study protection");
  if (p.protection !== undefined) checkProtection(p.protection);
  check(
    p.study === undefined ||
      ["three", "five", "14", "30", "57", "118"].includes(p.study),
    "ไม่พบชุดข้อมูลอ้างอิง",
  );
  check(
    p.version === 1 && Array.isArray(p.buses) && Array.isArray(p.branches),
    "ต้องใช้ไฟล์โครงข่าย GRIDLAB รุ่น 1",
  );
  check(
    p.buses.length <= limits.buses && p.branches.length <= limits.branches,
    "รองรับสูงสุด 120 บัสและ 240 สาขา",
  );
  const ids = new Set<number>();
  for (const b of p.buses) {
    shape(b, "id x y kv gen load shunt");
    checkId(b.id);
    check(!ids.has(b.id), "รหัสบัสซ้ำกัน");
    ids.add(b.id);
    range(b.x, ...bounds.x, "ตำแหน่งแนวนอน");
    range(b.y, ...bounds.y, "ตำแหน่งแนวตั้ง");
    range(b.kv, 0, 1000, "แรงดันฐาน (kV)");
    if (b.shunt !== undefined) range(b.shunt, -1000, 1000, "ชันต์ (Mvar)");
    if (b.gen !== undefined) {
      const g = b.gen;
      shape(g, "mw v limited min max");
      range(g.mw, 0, 3000, "กำลังผลิต (MW)");
      range(g.v, 0.8, 1.2, "แรงดันเครื่องกำเนิด (pu)");
      range(g.min, -3000, 3000, "Q ต่ำสุด");
      range(g.max, -3000, 3000, "Q สูงสุด");
      check(typeof g.limited === "boolean", "ตรวจการกำหนดขีดจำกัด Q");
    }
    if (b.load !== undefined) {
      shape(b.load, "mw mvar");
      range(b.load.mw, 0, 3000, "กำลังโหลด (MW)");
      range(b.load.mvar, -3000, 3000, "กำลังรีแอกทีฟ (Mvar)");
    }
  }
  check(
    p.buses.some((b) => b.gen)
      ? p.buses.some((b) => b.id === p.slack && b.gen)
      : p.slack === null,
    "ต้องกำหนดบัสอ้างอิงที่มีเครื่องกำเนิดไฟฟ้า",
  );
  const links = new Set<number>();
  for (const e of p.branches) {
    shape(e, "id from to type r x b tap rating on");
    checkId(e.id);
    check(!links.has(e.id), "รหัสสาขาซ้ำกัน");
    links.add(e.id);
    check(
      ids.has(e.from) && ids.has(e.to) && e.from !== e.to,
      "เลือกบัสต้นทางและปลายทางที่ต่างกันและมีอยู่จริง",
    );
    check(
      typeof e.on === "boolean" &&
        (e.type === "line" || e.type === "transformer"),
      "ตรวจชนิดและสถานะของสาขา",
    );
    range(e.r, 0, 2, "R (pu)");
    range(e.x, 0.0001, 3, "X (pu)");
    range(e.b, 0, 2, "B (pu)");
    range(e.tap, 0.7, 1.3, "แท็ป");
    check(
      e.type === "line" ? e.tap === 1 : e.tap === 1 || e.b === 0,
      "กำหนดแท็ปเฉพาะหม้อแปลง และกำหนด B ของหม้อแปลงได้เมื่อแท็ปเท่ากับ 1",
    );
    range(e.rating, 0, 5000, "พิกัด (MVA)");
  }
  return p;
}
export function parseProject(text: string): Project {
  check(text.length <= 100000, "ขนาดไฟล์เกิน 100 kB");
  let p;
  try {
    p = JSON.parse(text);
  } catch {
    throw Error("อ่านไฟล์ไม่ได้ กรุณาเลือกไฟล์ JSON ของ GRIDLAB");
  }
  const project = validate(p);
  check(
    !project.protection || attached(project, project.protection),
    "จุดฟอลต์หรือรีเลย์ในไฟล์ไม่ได้เชื่อมอยู่กับโครงข่าย",
  );
  return project;
}
export function removePart(p: Project, sel: Choice): Project {
  const { kind, id } = sel;
  if (kind === "line" || kind === "transformer")
    return { ...p, branches: p.branches.filter((e) => e.id !== id) };
  const buses =
    kind === "bus"
      ? p.buses.filter((b) => b.id !== id)
      : p.buses.map((b) => (b.id === id ? { ...b, [kind]: undefined } : b));
  const slack =
    buses.find((b) => b.id === p.slack && b.gen)?.id ??
    buses.find((b) => b.gen)?.id ??
    null;
  return {
    ...p,
    buses,
    slack,
    branches:
      kind === "bus"
        ? p.branches.filter((e) => e.from !== id && e.to !== id)
        : p.branches,
  };
}

export function compile(p: Project) {
  validate(p);
  check(p.buses.length >= 2, "เพิ่มบัสอย่างน้อย 2 บัส แล้วเชื่อมด้วยสายส่งหรือหม้อแปลง");
  const slack = p.buses.find((b) => b.id === p.slack);
  check(slack, "เพิ่มเครื่องกำเนิดไฟฟ้าที่บัสหนึ่งเพื่อกำหนดบัสอ้างอิง (Slack)");
  const order = [slack, ...p.buses.filter((b) => b !== slack)];
  const pos = (id: number) => order.findIndex((b) => b.id === id);
  const active = p.branches.filter((e) => e.on);
  const reached = new Set([slack.id]);
  for (let k = 1; k < order.length; k++)
    for (const e of active) {
      if (reached.has(e.from) || reached.has(e.to)) {
        reached.add(e.from);
        reached.add(e.to);
      }
    }
  const islands = order.filter((b) => !reached.has(b.id));
  check(
    !islands.length,
    "บัส " +
      islands.map((b) => "B" + b.id).join(", ") +
      " แยกจากบัสอ้างอิง ตรวจการเชื่อมต่อหรือสาขาที่ปลดออก",
  );
  for (const b of order) {
    if (b.gen?.limited)
      check(
        b.gen.min < b.gen.max,
        "B" + b.id + " ต้องกำหนด Q ต่ำสุดให้น้อยกว่า Q สูงสุด",
      );
  }
  const grid: Grid = {
    buses: order.map((b) => ({
      kind: b === slack ? "Slack" : b.gen ? "PV" : "PQ",
      pd: (b.load?.mw ?? 0) / base,
      qd: (b.load?.mvar ?? 0) / base,
      pg: b === slack ? 0 : (b.gen?.mw ?? 0) / base,
      qg: 0,
      v: b.gen?.v ?? 1,
      b: (b.shunt ?? 0) / base,
    })),
    lines: p.branches.map((e) => {
      const i = pos(e.from),
        j = pos(e.to);
      check(
        !e.on ||
          e.type === "transformer" ||
          !order[i].kv ||
          !order[j].kv ||
          order[i].kv === order[j].kv,
        "สาย L" + e.id + " เชื่อมบัสต่างระดับแรงดัน ให้ใช้หม้อแปลงหรือแก้แรงดันฐาน",
      );
      return { i, j, r: e.r, x: e.x, half: e.b / 2, tap: c(e.tap), on: e.on };
    }),
  };
  return { order, grid };
}
export type Frame = {
  stage: number;
  iteration: number;
  state: Omit<Step, "J">;
  relative: boolean;
  switchBus?: number;
};
export type Trace = { frames: Frame[]; ids: number[]; Y: Matrix };
export function solveProject(p: Project, trace?: Trace) {
  const { order, grid } = compile(p);
  const warnings: string[] = [];
  // Activate one binding PV limit per solve. Do not accept an inconsistent final active set.
  const limited = new Map<number, "min" | "max">();
  for (let cycle = 0; cycle < order.length; cycle++) {
    const r = solveFlow(grid, { tol: 1e-9, max: 35 });
    if (trace) {
      trace.ids = order.map((n) => n.id);
      trace.Y = r.Y;
      // Reconstruct the selected Jacobian on demand, keeping history linear in bus count.
      r.steps.forEach(({ J: _, ...state }, iteration) =>
        trace.frames.push({
          stage: cycle + 1,
          iteration,
          state,
          relative: r.relative,
        }),
      );
    }
    const out = r.result;
    check(out, "หาคำตอบไม่ได้ · " + r.reason + " ลองลดโหลดหรือตรวจค่าอิมพีแดนซ์");
    const change = order.findIndex((b, i) => {
      const g = b.gen,
        q = out.generated[i].im * base;
      return (
        i > 0 &&
        g?.limited &&
        grid.buses[i].kind === "PV" &&
        (q < g.min - 1e-6 || q > g.max + 1e-6)
      );
    });
    if (change >= 0) {
      if (trace)
        trace.frames[trace.frames.length - 1].switchBus = order[change].id;
      const gen = order[change].gen!,
        end = out.generated[change].im * base < gen.min ? "min" : "max";
      limited.set(change, end);
      Object.assign(grid.buses[change], { kind: "PQ", qg: gen[end] / base });
      continue;
    }
    const buses = order.map((b, i) => {
      const v = mag(r.final.v[i]),
        angle = arg(r.final.v[i])!,
        gen = b.gen;
      const mw = gen ? out.generated[i].re * base : 0,
        mvar = gen ? out.generated[i].im * base : 0;
      const low = v < 0.95 - 1e-9,
        high = v > 1.05 + 1e-9;
      const limit = limited.get(i);
      if (limit && gen) {
        check(
          limit === "max" ? v <= gen.v + 1e-7 : v >= gen.v - 1e-7,
          "ทิศทางการเปลี่ยนแรงดันที่ B" +
            b.id +
            " ไม่สอดคล้องกับขีดจำกัด Q โปรดตรวจจุดเดินเครื่อง",
        );
        warnings.push("B" + b.id + " ถึงขีดจำกัด Q เปลี่ยนจาก PV เป็น PQ");
      }
      if (low || high)
        warnings.push(
          "B" +
            b.id +
            " แรงดัน" +
            (low ? "ต่ำ" : "สูง") +
            "กว่าเกณฑ์ (" +
            v.toFixed(3) +
            " pu)",
        );
      if (!i && mw < -1e-5)
        warnings.push(
          "บัสอ้างอิงรับกำลังไฟฟ้าจริงจากระบบ " + (-mw).toFixed(2) + " MW",
        );
      if (
        !i &&
        gen?.limited &&
        (mvar < gen.min - 1e-6 || mvar > gen.max + 1e-6)
      )
        warnings.push("กำลังรีแอกทีฟที่บัสอ้างอิงอยู่นอกขีดจำกัด");
      return {
        id: b.id,
        v,
        angle,
        kv: b.kv ? v * b.kv : null,
        mw,
        mvar,
        kind: r.g.buses[i].kind,
        alert: low || high,
        limit,
      };
    });
    const lines = out.lines.map((l, i) => {
      const e = p.branches[i],
        loading = e.rating ? (l.mva / e.rating) * 100 : null,
        over = loading !== null && loading > 100 + 1e-7;
      if (over)
        warnings.push(
          (e.type === "line" ? "สายส่ง L" : "หม้อแปลง T") +
            e.id +
            " รับภาระเกินพิกัด (" +
            loading!.toFixed(1) +
            "%)",
        );
      return {
        id: e.id,
        from: l.from.re * base,
        to: l.to.re * base,
        qFrom: l.from.im * base,
        qTo: l.to.im * base,
        loss: l.loss.re * base,
        mva: l.mva,
        loading,
        over,
      };
    });
    const generation = buses.reduce((s, b) => s + b.mw, 0),
      demand = out.demand.re * base,
      loss = out.losses.re * base;
    const reactive = buses.reduce((s, b) => s + b.mvar, 0);
    const residual = Math.hypot(
      generation - demand - loss,
      reactive - (out.demand.im + out.losses.im - out.shunt) * base,
    );
    check(residual < 2e-6, "สมดุลกำลังไฟฟ้าไม่ผ่านเกณฑ์ กรุณาตรวจข้อมูลระบบ");
    return {
      buses,
      lines,
      warnings,
      generation,
      demand,
      loss,
      residual,
      shunt: out.shunt * base,
      err: r.final.err,
      iterations: r.iterations,
      rounds: cycle + 1,
    };
  }
  throw Error("ตรวจสอบขีดจำกัดกำลังรีแอกทีฟของเครื่องกำเนิดไฟฟ้า");
}
export type Solution = ReturnType<typeof solveProject>;
export function studyProject(p: Project) {
  const trace: Trace = { frames: [], ids: [], Y: [] };
  try {
    return { result: solveProject(p, trace), problem: "", trace };
  } catch (err) {
    return { problem: (err as Error).message, result: undefined, trace };
  }
}
export type Flow = Solution["lines"][number];
export function direction(f: Flow) {
  const a = f.from > 1e-6,
    b = f.to > 1e-6;
  return a && b ? "both" : a ? "forward" : b ? "reverse" : "idle";
}
