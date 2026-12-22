import { studyProject, type Project, type Solution } from "./gridProject";
import { branchId, type Protection } from "./relay";
import { simulate, type Run } from "./protection";
import { mag } from "../math/complex";
import { kiloamp } from "./faultNetwork";
import type { Scenario } from "./workbook";

export type Cell = number | string | null | undefined;
export type Table = { title: string; head: string[]; rows: Cell[][] };
export function display(v: Cell) {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v;
  if (!Number.isFinite(v)) return "—";
  return v !== 0 && Math.abs(v) < 0.00001
    ? v.toExponential(2)
    : String(+v.toFixed(6));
}
const largest = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
export function analyze(grid: Project) {
  const { result: r, problem, trace } = studyProject(grid);
  let fault: Run | undefined,
    issue = "";
  if (r && grid.protection) {
    try {
      fault = simulate(grid, r, grid.protection);
    } catch (e) {
      issue = (e as Error).message;
    }
  }
  const lowest = r?.buses.reduce((a, b) => (a.v <= b.v ? a : b));
  const rated =
    r?.lines.filter((l, i) => grid.branches[i].on && l.loading !== null) ?? [];
  const loading = largest(rated.map((l) => l.loading!));
  const active = grid.branches.filter((e) => e.on);
  const sweep: Table = {
    title: "การลู่เข้าของ Newton–Raphson",
    head: ["ชุด", "รอบ", "ผลต่างสูงสุด (pu)", "เปลี่ยนเป็น PQ"],
    rows: trace.frames.map((f) => [
      f.stage,
      f.iteration,
      f.state.err,
      f.switchBus ? "B" + f.switchBus : "",
    ]),
  };
  const faultStatus = !grid.protection
    ? "ไม่ได้ตั้งค่าฟอลต์"
    : !fault
      ? issue || "รอคำตอบ AC"
      : fault.cleared === null
        ? "ยังไม่แยกฟอลต์"
        : "แยกฟอลต์แล้ว";
  return {
    grid,
    r,
    problem,
    issue,
    fault,
    lowest,
    loading,
    active: active.length,
    rated: rated.length,
    sweep,
    faultStatus,
  };
}
export type Analysis = ReturnType<typeof analyze>;
type Metric = [string, number | null | undefined];
function metrics(s: Analysis): Metric[] {
  const { r, fault: f } = s;
  return [
    [
      "โหลดที่กำหนด (MW)",
      s.grid.buses.reduce((n, b) => n + (b.load?.mw ?? 0), 0),
    ],
    ["กำลังผลิต (MW)", r?.generation],
    ["กำลังสูญเสีย (MW)", r?.loss],
    ["แรงดันต่ำสุด (pu)", s.lowest?.v],
    ["แรงดันสูงสุด (pu)", r && largest(r.buses.map((b) => b.v))],
    ["ภาระสูงสุดเฉพาะสาขาที่ทราบพิกัด (%)", s.loading],
    ["บัสนอกช่วง 0.95–1.05 pu", r?.buses.filter((b) => b.alert).length],
    ["สาขาเกินพิกัด", s.rated ? r?.lines.filter((l) => l.over).length : null],
    ["ชันต์จ่ายสุทธิ (Mvar)", r?.shunt],
    ["ผลต่างสมดุล (MVA)", r?.residual],
    ["กระแสฟอลต์เริ่มต้นสูงสุด (pu)", f?.first.peak],
    ["กระแสฟอลต์เริ่มต้นสูงสุด (kA)", f && kiloamp(f.first.peak, f.first.kv)],
    ["กระแสลงดิน (pu)", f && mag(f.first.earth)],
    ["เวลาแยกฟอลต์ (s)", f?.cleared],
    ["เวลาเผื่อของรีเลย์ (s)", f?.margin.gap],
    [
      "บัสที่ขาดไฟหลังเหตุการณ์",
      f && s.grid.buses.filter((b) => !f.final.live.has(b.id)).length,
    ],
  ];
}
function inputs(p: Project) {
  const map = new Map<string, Cell>();
  map.set("บัส Slack", p.slack ? "B" + p.slack : null);
  for (const b of p.buses) {
    const id = "B" + b.id + " · ";
    map.set(id + "แรงดันฐาน (kV)", b.kv || "ไม่ระบุ");
    map.set(id + "ชันต์ที่ 1 pu (Mvar)", b.shunt ?? 0);
    if (b.load) {
      map.set(id + "โหลด (MW)", b.load.mw);
      map.set(id + "โหลด (Mvar)", b.load.mvar);
    }
    if (b.gen) {
      if (b.id !== p.slack) map.set(id + "กำหนดผลิต (MW)", b.gen.mw);
      map.set(id + "แรงดันกำหนด (pu)", b.gen.v);
      map.set(id + "จำกัด Q", b.gen.limited ? "เปิด" : "ปิด");
      map.set(id + "Q ต่ำสุด (Mvar)", b.gen.min);
      map.set(id + "Q สูงสุด (Mvar)", b.gen.max);
    }
  }
  for (const e of p.branches) {
    const id = branchId(e) + " · ";
    map.set(id + "การเชื่อมต่อ", "B" + e.from + " → B" + e.to);
    map.set(id + "สถานะ", e.on ? "ต่อใช้งาน" : "ปลด");
    for (const k of ["r", "x", "b", "tap"] as const)
      map.set(id + k.toUpperCase() + " (pu)", e[k]);
    map.set(id + "พิกัด (MVA)", e.rating || "ไม่ระบุ");
  }
  if (p.protection)
    for (const [key, v] of protectionData(p.protection).rows)
      map.set("การป้องกัน · " + key, v);
  return map;
}
function difference(
  a: number | null | undefined,
  b: number | null | undefined,
) {
  return a == null || b == null ? null : b - a;
}
const union = <T>(x: T[], y: T[]) => [...new Set([...x, ...y])];
function angle(d: number) {
  return (((d % 360) + 540) % 360) - 180;
}
type Bus = Solution["buses"][number];
function indexBuses(s: Analysis) {
  return new Map(s.r?.buses.map((b) => [b.id, b]));
}
export function compare(a: Analysis, b: Analysis) {
  const ma = metrics(a),
    mb = metrics(b);
  const summary: Table = {
    title: "ผลรวมและผลต่าง",
    head: ["ปริมาณ", "A", "B", "B − A"],
    rows: ma.flatMap(([key, v], i) => {
      const w = mb[i][1];
      if (i >= 10 && !a.grid.protection && !b.grid.protection) return [];
      return [[key, v, w, difference(v, w)]];
    }),
  };
  const left = inputs(a.grid),
    right = inputs(b.grid);
  const changes: Table = {
    title: "ข้อมูลที่เปลี่ยน",
    head: ["รายการ", "A", "B"],
    rows: union([...left.keys()], [...right.keys()])
      .filter((k) => left.get(k) !== right.get(k))
      .map((k) => [k, left.get(k), right.get(k)]),
  };
  const av = indexBuses(a),
    bv = indexBuses(b);
  const ids = union(
    a.grid.buses.map((x) => x.id),
    b.grid.buses.map((x) => x.id),
  ).sort((x, y) => x - y);
  const anchor = [a.grid.slack, ...ids].find(
    (id) => id !== null && av.has(id) && bv.has(id),
  );
  const relative = (v: Map<number, Bus>, i: number) =>
    anchor != null && v.has(i)
      ? angle(v.get(i)!.angle - v.get(anchor)!.angle)
      : null;
  const buses: Table = {
    title: "แรงดันรายบัส" + (anchor ? " · อ้างอิงมุมที่ B" + anchor : ""),
    head: [
      "บัส",
      "V A (pu)",
      "V B (pu)",
      "ΔV (pu)",
      "δ A (°)",
      "δ B (°)",
      "Δδ (°)",
    ],
    rows: ids.map((i) => {
      const x = av.get(i),
        y = bv.get(i),
        ax = relative(av, i),
        ay = relative(bv, i);
      return [
        "B" + i,
        x?.v,
        y?.v,
        difference(x?.v, y?.v),
        ax,
        ay,
        ax === null || ay === null ? null : angle(ay - ax),
      ];
    }),
  };
  const lineMap = (s: Analysis) =>
    new Map(
      s.grid.branches.map((e, i) => [
        branchId(e) + " · B" + e.from + " → B" + e.to,
        { on: e.on, flow: s.r?.lines[i] },
      ]),
    );
  const x = lineMap(a),
    y = lineMap(b);
  const branches: Table = {
    title: "การส่งกำลังรายสาขา",
    head: [
      "สาขา",
      "P ต้น A (MW)",
      "P ต้น B (MW)",
      "ΔP (MW)",
      "ภาระ A (%)",
      "ภาระ B (%)",
      "Δ จุดร้อยละ",
      "Δ สูญเสีย (MW)",
    ],
    rows: union([...x.keys()], [...y.keys()]).map((k) => {
      const l = x.get(k),
        r = y.get(k),
        u = l?.flow,
        v = r?.flow;
      const la = l?.on ? u?.loading : null,
        lb = r?.on ? v?.loading : null;
      return [
        k,
        u?.from,
        v?.from,
        difference(u?.from, v?.from),
        la,
        lb,
        difference(la, lb),
        difference(u?.loss, v?.loss),
      ];
    }),
  };
  const warnings: string[] = [];
  if (
    a.grid.study !== b.grid.study ||
    a.grid.buses.length !== b.grid.buses.length ||
    branches.rows.length !== x.size ||
    branches.rows.length !== y.size ||
    changes.rows.some((r) => String(r[0]).includes("แรงดันฐาน"))
  )
    warnings.push(
      "ผังหรือแรงดันฐานต่างกัน ตรวจว่าบัสหมายเลขเดียวกันแทนจุดเดียวกันก่อนตีความผลต่าง",
    );
  if (a.active > a.rated || b.active > b.rated)
    warnings.push(
      "เปอร์เซ็นต์ภาระและจำนวนสาขาเกินพิกัดใช้เฉพาะสาขาที่ต่ออยู่และทราบพิกัดเมื่อคำนวณสำเร็จ",
    );
  if (
    a.grid.protection?.target !== b.grid.protection?.target ||
    a.grid.protection?.kind !== b.grid.protection?.kind ||
    a.grid.protection?.percent !== b.grid.protection?.percent
  )
    warnings.push("ตำแหน่ง ชนิด หรือการตั้งค่าฟอลต์ต่างกัน ตรวจเงื่อนไขก่อนเปรียบเทียบเวลา");
  return { summary, changes, buses, branches, warnings };
}
export type Comparison = ReturnType<typeof compare>;
export function protectionData(d: Protection): Table {
  const rows: Cell[][] = [
    [
      "ฟอลต์",
      d.kind +
        " · " +
        d.target +
        (d.target.startsWith("L") ? " · " + d.percent + "%" : ""),
    ],
    ["Rf (pu)", d.r],
    ["Xf (pu)", d.x],
    ["X₁″ (pu)", d.xg],
    ["X₂ (pu)", d.x2],
    ["X₀ (pu)", d.x0],
    ["Xn (pu)", d.xn],
    ["สายส่ง Z₀/Z₁", d.ratio],
    ["เวลาเผื่อที่ต้องการ (s)", d.margin],
  ];
  [d.primary, d.backup].forEach((r, i) => {
    const k = "R" + (i + 1) + " · ";
    rows.push(
      [k + "จุดวัด", r.at],
      [k + "กระแส", r.element === "ground" ? "|3I₀|" : "เฟสสูงสุด"],
      [k + "กราฟ", r.curve],
      [k + "เริ่มทำงาน (pu)", r.pickup],
      [k + "TMS", r.tms],
      [k + "ตัดทันที (pu)", r.high || "ปิด"],
      [k + "เวลาเปิด (ms)", r.breaker],
      [k + "เบรกเกอร์", r.fail ? "ขัดข้อง" : "ปกติ"],
    );
  });
  return { title: "ค่าตั้งฟอลต์และรีเลย์", head: ["รายการ", "ค่าที่กำหนด"], rows };
}
export function events(run: Run): Table {
  const actions = {
    before: "ก่อนฟอลต์",
    fault: "เกิดฟอลต์",
    trip: "สั่งตัด",
    open: "เปิดแล้ว",
    fail: "เปิดไม่สำเร็จ",
  };
  return {
    title: "ลำดับการตัดวงจร",
    head: [
      "เวลา (s)",
      "เหตุการณ์",
      "|Ia|",
      "|Ib|",
      "|Ic|",
      "R1 (pu)",
      "R2 (pu)",
      "ยังจ่ายเข้าฟอลต์",
    ],
    rows: run.events.map((e) => [
      e.time,
      actions[e.action] + " " + e.devices.map((k) => "R" + (k + 1)).join(" / "),
      ...e.state.phaseI.map(mag),
      ...e.current,
      e.action === "before" ? "—" : e.state.feeding ? "ใช่" : "ไม่",
    ]),
  };
}
export function eventComparison(a: Analysis, b: Analysis): Table {
  const render = (s: Analysis, k: number) => {
    const f = s.fault;
    if (!f) return null;
    const event = f.events.find(
      (e) => e.action === "trip" && e.devices.includes(k),
    );
    return event ? event.time : "ไม่สั่งตัด";
  };
  return {
    title: "สถานะการป้องกัน",
    head: ["รายการ", "A", "B"],
    rows: [
      ["ผลสุดท้าย", a.faultStatus, b.faultStatus],
      ["สั่งตัด R1 (s)", render(a, 0), render(b, 0)],
      ["สั่งตัด R2 (s)", render(a, 1), render(b, 1)],
      [
        "เปิดวงจร",
        a.fault?.final.opened.join(", "),
        b.fault?.final.opened.join(", "),
      ],
      [
        "บัสที่ขาดไฟ",
        ...[a, b].map((s) =>
          s.fault
            ? s.grid.buses
                .filter((x) => !s.fault!.final.live.has(x.id))
                .map((x) => "B" + x.id)
                .join(", ") || "ไม่มี"
            : null,
        ),
      ],
    ],
  };
}
export function caption(s: Scenario) {
  return s.name + " · " + s.grid.buses.length + " บัส";
}
