import {
  atPoint,
  connection,
  nextId,
  newGen,
  validate,
  type Project,
  type Tool,
  type Choice,
  type Point,
  type Node,
} from "../../simulations/gridProject";
export const tools: Record<Tool, string> = {
  select: "เลือก",
  bus: "บัส",
  gen: "เครื่องกำเนิด",
  load: "โหลด",
  line: "สายส่ง",
  transformer: "หม้อแปลง",
};
export const code = (item: Choice) =>
  ({ bus: "B", gen: "G", load: "D", line: "L", transformer: "T" })[item.kind] +
  item.id;
export const label = (item: Choice) => tools[item.kind] + " " + code(item);
export const fmt = (v: number, n = 2) =>
  Number(v.toFixed(n)).toLocaleString("en-US", { maximumFractionDigits: n });
export const choices = (p: Project): Choice[] => [
  ...p.buses.flatMap((b): Choice[] => {
    const xs: Choice[] = [{ kind: "bus", id: b.id }];
    if (b.gen) xs.push({ kind: "gen", id: b.id });
    if (b.load) xs.push({ kind: "load", id: b.id });
    return xs;
  }),
  ...p.branches.map((e) => ({ kind: e.type, id: e.id })),
];
export function freeSpace(p: Project, point: Point, except?: number) {
  return p.buses.every(
    (b) =>
      b.id === except ||
      Math.abs(point.x - b.x) > 128 ||
      Math.abs(point.y - b.y) > 120,
  );
}
export function overlaps(p: Project, pos: Point, except?: number) {
  return p.buses.some(
    (b) =>
      b.id !== except &&
      (p.buses.length > 8
        ? Math.hypot(b.x - pos.x, 1.8 * (b.y - pos.y)) < 30
        : Math.abs(b.x - pos.x) < 115 && Math.abs(b.y - pos.y) < 65),
  );
}
export function firstSpace(p: Project) {
  if (p.buses.length > 8) {
    for (let y = 110; y <= 350; y += 10)
      for (let x = 65; x <= 775; x += 15)
        if (!overlaps(p, { x, y })) return { x, y };
  }
  for (const xs of [[105, 725], [415], [260, 570]]) {
    for (const y of [125, 330])
      for (const x of xs) {
        if (freeSpace(p, { x, y })) return { x, y };
      }
  }
  for (const y of [230, 150, 300])
    for (let x = 85; x <= 770; x += 25) {
      if (
        p.buses.every(
          (b) => Math.abs(b.x - x) >= 115 || Math.abs(b.y - y) >= 65,
        )
      )
        return { x, y };
    }
  return { x: 420, y: 230 };
}
export function replaceBus(p: Project, b: Node): Project {
  return { ...p, buses: p.buses.map((x) => (x.id === b.id ? b : x)) };
}
export type Relocate = (kind: "gen" | "load", from: number, to: number) => void;
export function relocate(
  p: Project,
  kind: "gen" | "load",
  from: number,
  to: number,
) {
  const source = p.buses.find((b) => b.id === from),
    dest = p.buses.find((b) => b.id === to);
  if (!source?.[kind] || !dest) throw Error("ลากอุปกรณ์ไปวางบนบัสปลายทาง");
  if (dest[kind]) throw Error("บัสปลายทางมี" + tools[kind] + "อยู่แล้ว");
  const next = replaceBus(replaceBus(p, { ...source, [kind]: undefined }), {
    ...dest,
    [kind]: source[kind],
  });
  if (kind === "gen" && p.slack === from) next.slack = to;
  return validate(next);
}
export function place(
  p: Project,
  kind: "gen" | "load" | "bus",
  point: Point,
  id?: number,
) {
  let b = p.buses.find((x) => x.id === id);
  if (!b) {
    const pos = atPoint(point);
    if (overlaps(p, pos)) throw Error("ตำแหน่งใกล้บัสเดิมเกินไป ลองวางห่างออกไป");
    b = { id: nextId(p.buses), kv: 230, ...pos };
    p = { ...p, buses: [...p.buses, b] };
  } else if (kind === "bus") throw Error("เลือกตำแหน่งว่างสำหรับวางบัส");
  if (kind === "gen") {
    if (b.gen) throw Error("บัสนี้มีเครื่องกำเนิดไฟฟ้าแล้ว");
    p = { ...replaceBus(p, { ...b, gen: newGen() }), slack: p.slack ?? b.id };
  }
  if (kind === "load") {
    if (b.load) throw Error("บัสนี้มีโหลดแล้ว");
    p = replaceBus(p, { ...b, load: { mw: 50, mvar: 15 } });
  }
  return { project: validate(p), choice: { kind, id: b.id } };
}
export function connect(
  p: Project,
  kind: "line" | "transformer",
  from: number,
  to: number,
) {
  const e = connection(nextId(p.branches), from, to, kind);
  return {
    project: validate({ ...p, branches: [...p.branches, e] }),
    choice: { kind, id: e.id },
  };
}
export type History = { past: Project[]; now: Project; future: Project[] };
export function revise(h: History, event: Project | "undo" | "redo"): History {
  const { past, now, future } = h;
  if (event === "undo")
    return past.length
      ? {
          past: past.slice(0, -1),
          now: past[past.length - 1],
          future: [now, ...future],
        }
      : h;
  if (event === "redo")
    return future.length
      ? { past: [...past, now], now: future[0], future: future.slice(1) }
      : h;
  return { past: [...past.slice(-49), now], now: event, future: [] };
}
